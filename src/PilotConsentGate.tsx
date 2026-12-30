import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Text } from "react-native";
import { useAuth } from "./auth";
import { StartupMark, WorkspaceCover } from "./WorkspaceCover";
import { withStartupTimeout } from "./startupTimeout";
import { takeStartup } from "./startupPrefetch";
import { neverAnswered, trackBreaks, type AccessCheck } from "./returnToApp";
import {
  acceptProgramDocument,
  loadPilotConsentState,
  type PilotConsentState,
  type ProgramDocument,
} from "./pilot";
import { Brand, Button, C, Card, Heading, Page, S, Txt } from "./ui";
import { pilotConsentMayProceed, pilotDocumentLabels } from "./pilotConsentSafety";

function actionLabel(document: ProgramDocument) {
  if (document.documentType === "pilot_consent") {
    return "I consent to participate";
  }
  if (document.documentType === "terms_of_use") {
    return "Accept and continue";
  }
  return "Acknowledge and continue";
}

// Each successful check starts one new care-access check, even on a
// fast background/foreground cycle batched into one React render.
const ActivePilot = React.createContext(false);
export const useActivePilot = () => React.useContext(ActivePilot);
const ConsentRevision = React.createContext<AccessCheck | null>(null);
export const useConsentRevision = () => React.useContext(ConsentRevision);

/** For a page that stayed up while its check got no answer: say so, and keep asking. */
const ReturnCheck = React.createContext({ unanswered: false, askAgain: () => {}, noAnswer: () => {} });
export const useReturnCheck = () => React.useContext(ReturnCheck);
const ASK_AGAIN_MS = 15_000;

export function PilotConsentGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const { signOut, user } = useAuth();
  const userId = user?.id;
  const [state, setState] = useState<PilotConsentState | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [message, setMessage] = useState("");
  const requestSerialRef = useRef(0);
  const [revision, setRevision] = useState<AccessCheck>({ id: 0, since: 0 });
  const [missed, setMissed] = useState(0);
  const [breaks] = useState(() => trackBreaks());

  const noAnswer = useCallback(() => {
    breaks.unsure();
    setMissed((count) => count + 1);
  }, [breaks]);

  /** `quietly` leaves an open page up while the check runs behind it. */
  const refresh = useCallback(async (quietly = false) => {
    const serial = ++requestSerialRef.current;
    const pageStays = breaks.start(quietly);
    if (!pageStays) {
      setLoading(true);
      setMissed(0);
    }
    setMessage("");
    try {
      const next = await withStartupTimeout(
        userId ? takeStartup("consent:" + userId, () => loadPilotConsentState(userId)) : loadPilotConsentState(), 10000, "Could not confirm consent in time. Please try again.",
      );
      if (serial !== requestSerialRef.current) return;
      breaks.passed();
      setState(next);
      setRevision((last) => ({ id: serial, since: pageStays ? last.since : serial }));
      setMissed(0);
    } catch (error) {
      if (serial !== requestSerialRef.current) return;
      if (pageStays && neverAnswered(error)) return noAnswer();
      breaks.refused();
      setMissed(0);
      setState(null);
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not verify the current pilot participation documents.",
      );
    } finally {
      if (serial === requestSerialRef.current) setLoading(false);
    }
  }, [breaks, noAnswer, userId]);

  useEffect(() => {
    void refresh();
    // A new required document may have been published while the app was away, so
    // consent is rechecked on every return. Only a long break waits for the answer.
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener("change", (next) => {
      if (previous === next) return;
      if (previous === "active") breaks.inUse();
      previous = next;
      if (next === "active") void refresh(breaks.wasShort());
    });
    return () => {
      subscription.remove();
      requestSerialRef.current += 1;
    };
  }, [breaks, refresh]);

  useEffect(() => {
    if (!missed) return;
    const again = setTimeout(() => void refresh(true), ASK_AGAIN_MS);
    return () => clearTimeout(again);
  }, [missed, refresh]);

  const unanswered = missed > 0;
  const returnCheck = useMemo(() => ({
    unanswered, noAnswer,
    askAgain() { breaks.inUse(); void refresh(true); },
  }), [breaks, unanswered, noAnswer, refresh]);

  if (state && pilotConsentMayProceed(state)) {
    return (
      <WorkspaceCover checking={loading}>
        <ConsentRevision.Provider value={loading ? null : revision}>
          <ReturnCheck.Provider value={returnCheck}>
            <ActivePilot.Provider value={state.enrolled && state.status === "active"}>
              {children}
            </ActivePilot.Provider>
          </ReturnCheck.Provider>
        </ConsentRevision.Provider>
      </WorkspaceCover>
    );
  }

  if (loading) return <StartupMark />;

  if (!state) {
    return (
      <Page>
        <Brand />
        <Heading
          eyebrow="PILOT PARTICIPATION"
          title="We could not verify your current consent status."
          body="For privacy, EnVizion Life will not open the pilot workspace until this check succeeds."
        />
        <Card style={{ backgroundColor: C.redBg }}>
          <Text accessibilityRole="alert" style={[S.body, { color: C.rose }]}>
            {message || "Please check your connection and try again."}
          </Text>
        </Card>
        <Button title="Try again" onPress={() => void refresh()} />
        <Button title="Sign out" secondary onPress={() => void signOut()} />
      </Page>
    );
  }

  const document = state.outstanding[0];
  if (!document && state.missingRequiredTypes.length > 0) {
    return (
      <Page>
        <Brand />
        <Heading
          eyebrow="PILOT PARTICIPATION"
          title="Your pilot documents are not ready yet."
          body="The administrator must publish every required participation document before your pilot workspace can open. No consent has been assumed."
        />
        <Card style={{ backgroundColor: C.redBg }}>
          <Text accessibilityRole="alert" style={S.body}>
            Required documents still awaiting publication:
          </Text>
          {state.missingRequiredTypes.map((type) => (
            <Txt key={type} style={S.small}>• {pilotDocumentLabels[type]}</Txt>
          ))}
        </Card>
        <Button title="Check again" onPress={() => void refresh()} />
        <Button title="Sign out" secondary onPress={() => void signOut()} />
        <Txt style={S.small}>
          Contact your EnVizion Life pilot coordinator. Your care records have not been changed.
        </Txt>
      </Page>
    );
  }
  // A required document can be reviewed and accepted even when another
  // required document is pending publication; the gate remains closed until
  // every current version is available and accepted.
  if (!document) return (
    <Page>
      <Brand />
      <Heading eyebrow="PILOT PARTICIPATION" title="Consent verification is incomplete." />
      <Button title="Check again" onPress={() => void refresh()} />
      <Button title="Sign out" secondary onPress={() => void signOut()} />
    </Page>
  );

  async function accept() {
    setAccepting(true);
    setMessage("");
    try {
      await acceptProgramDocument(document.id);
      await refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not record your response.",
      );
    } finally {
      setAccepting(false);
    }
  }

  return (
    <Page>
      <Brand />
      <Heading
        eyebrow="PILOT PARTICIPATION"
        title={document.title}
        body={`Version ${document.version} · Review this current EnVizion Life document before continuing.`}
      />

      <Card style={{ backgroundColor: C.lavender }}>
        <Text style={S.eyebrow}>
          {document.documentType.replaceAll("_", " ").toUpperCase()}
        </Text>
        {document.effectiveAt && (
          <Txt style={S.small}>
            Effective {new Date(document.effectiveAt).toLocaleDateString()}
          </Txt>
        )}
      </Card>

      <Card>
        <Text
          selectable
          style={[S.body, { lineHeight: 24 }]}
        >
          {document.body}
        </Text>
      </Card>

      {Boolean(message) && (
        <Text accessibilityRole="alert" style={[S.body, { color: C.rose }]}>
          {message}
        </Text>
      )}

      <Button
        title={accepting ? "Recording your response…" : actionLabel(document)}
        disabled={accepting}
        icon="checkmark-circle-outline"
        onPress={() => void accept()}
      />
      <Button
        title="Sign out"
        secondary
        disabled={accepting}
        onPress={() => void signOut()}
      />

      <Txt style={S.small}>
        Your acceptance is recorded with the exact published document version.
        If EnVizion Life publishes a new required version later, you will be
        asked to review that version separately.
      </Txt>
    </Page>
  );
}
