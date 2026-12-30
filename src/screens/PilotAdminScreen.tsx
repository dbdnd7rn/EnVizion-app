import { needsDocumentReview } from "../documentReview";
import React, { useState } from "react";
import { Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  AdminButton, AdminCheck, AdminChoices, AdminConfirm, AdminEmpty, AdminField, AdminGroup, AdminLink, AdminLoad, AdminNote,
  AdminPage, AdminRow, AdminSearch, AdminSegments, T, ago, plural, useAdminData, words,
} from "../components/AdminCalm";
import { launchReadiness } from "../launchReadiness";
import type { RootStack } from "../navigation";
import { TabPanel } from "../navigationMotion";
import {
  closeoutPilotParticipant, invitePilotParticipant, loadPilotAdminAudit, loadPilotFeedback, loadPilotOperations,
  loadPilotParticipants, loadPilotSummary, loadProgramDocuments, publishProgramDocument, resolvePilotDiagnostic,
  retireProgramDocument, saveProgramDocument, updatePilotFeedback, updatePilotParticipant,
  type PilotOnboardingStage, type PilotParticipant, type ProgramDocument, type ProgramDocumentType,
} from "../pilot";
import { pilotOnboardingProgress, pilotOnboardingSteps } from "../pilotOnboardingHelpers";
import { getStaffMembership, loadStaffAdminAudit } from "../staff";
import { C } from "../ui";
import { useNav } from "../useNav";
import { StaffList } from "./StaffManagementScreen";

async function requireAdmin() {
  const membership = await getStaffMembership();
  if (!membership || membership.role !== "admin") throw new Error("Administrator access required.");
}
const adminOnly = <D,>(load: () => Promise<D>) => async () => { await requireAdmin(); return load(); };

const stageWords: Record<PilotOnboardingStage, string> = {
  invitation_pending: "Has not accepted the invitation",
  first_sign_in_pending: "Has not signed in yet",
  documents_pending: "Needs to accept the documents",
  role_pending: "Needs a care role",
  ready_for_activation: "Ready to start",
  active_ready: "In the pilot",
  paused_ready: "Paused",
  exited: "Left the pilot",
};
function stageOf(person: PilotParticipant) {
  if (person.completion?.outcome === "completed") return "Finished the pilot";
  if (person.status === "paused") return "Paused";
  return stageWords[person.onboardingStage];
}

/** People: pilot participants and staff in one place. Whoever needs a decision comes first. */
export function PilotAdminScreen() {
  const n = useNav();
  const [tab, setTab] = useState<"participants" | "staff">("participants");
  const [search, setSearch] = useState("");
  const [note, setNote] = useState("");
  const { data: participants, loading, failed, refresh } = useAdminData(adminOnly(loadPilotParticipants));
  const query = search.trim().toLowerCase();
  const found = (participants ?? []).filter((person) => !query || [person.displayName, person.email, person.cohort].some((value) => (value ?? "").toLowerCase().includes(query)));
  const ready = found.filter((person) => person.readyForActivation && person.status !== "active" && person.status !== "exited");
  const stuck = found.filter((person) => person.stalled && !ready.includes(person));
  const active = found.filter((person) => person.status === "active" && !stuck.includes(person));
  const left = found.filter((person) => person.status === "exited");
  const joining = found.filter((person) => ![...ready, ...stuck, ...active, ...left].includes(person));

  const rows = (people: PilotParticipant[], needs = false) => people.map((person) => {
    const progress = pilotOnboardingProgress(person);
    return (
      <AdminRow key={person.userId} person={person.displayName} title={person.displayName} dot={needs}
        detail={person.stalled ? `${stageOf(person)}, for ${Math.floor(person.stalledHours / 24)} days` : stageOf(person)}
        note={person.status === "exited" || person.status === "active" ? undefined : `${progress.complete} of ${progress.total}`}
        onPress={() => n.navigate("PilotParticipant", { userId: person.userId })} />
    );
  });

  return (
    <AdminPage back={false} title="People" message={note} onDismiss={() => setNote("")}>
      <AdminSegments value={tab} onChange={(next) => { setTab(next); setSearch(""); }}
        options={[{ key: "participants", label: "Pilot" }, { key: "staff", label: "Staff" }]} />
      <TabPanel value={tab} style={{ gap: 20 }}>
        <AdminSearch value={search} onChange={setSearch} placeholder="Find a person" />
        {tab === "staff" ? <StaffList search={search} onMessage={setNote} /> : !participants ? (
          <AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} />
        ) : !found.length ? <AdminNote>{query ? "Nobody matches that search." : "Nobody has been invited yet."}</AdminNote> : (
          <>
            <AdminGroup title="Needs you">{rows([...ready, ...stuck], true)}</AdminGroup>
            <AdminGroup title="Joining">{rows(joining)}</AdminGroup>
            <AdminGroup title="In the pilot">{rows(active)}</AdminGroup>
            <AdminGroup title="Finished or left">{rows(left)}</AdminGroup>
          </>
        )}
        <AdminButton title={tab === "staff" ? "Invite staff" : "Invite to the pilot"} onPress={() => n.navigate(tab === "staff" ? "StaffInvite" : "PilotInvite")} />
      </TabPanel>
    </AdminPage>
  );
}

export function PilotInviteScreen() {
  const n = useNav();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cohort, setCohort] = useState("Pilot 1");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState("");
  async function invite() {
    setBusy(true);
    setMessage("");
    try {
      await requireAdmin();
      const result = await invitePilotParticipant({ email: email.trim(), displayName: name.trim(), cohort: cohort.trim() });
      setSent(result.invitationEmailSent ? `We emailed an invitation to ${email.trim()}.` : "They already had an account, so we added them to the pilot.");
      setName("");
      setEmail("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We could not invite this person.");
    } finally {
      setBusy(false);
    }
  }
  if (sent) return (
    <AdminPage title="They’re invited." body={sent}>
      <AdminButton title="Back to people" onPress={() => n.goBack()} />
      <AdminLink title="Invite someone else" onPress={() => setSent("")} />
    </AdminPage>
  );
  return (
    <AdminPage title="Invite to the pilot" body="They join as invited. You start them once their steps are done." message={message} onDismiss={() => setMessage("")}>
      <AdminField label="Name" value={name} onChange={setName} />
      <AdminField label="Email" value={email} onChange={setEmail} email />
      <AdminField label="Group" value={cohort} onChange={setCohort} />
      <AdminButton title={busy ? "Sending…" : "Send invitation"} disabled={busy || !email.trim()} onPress={() => void invite()} />
    </AdminPage>
  );
}

/** One person: their steps, one next action, and the rest behind "More". */
export function PilotParticipantScreen({ route }: NativeStackScreenProps<RootStack, "PilotParticipant">) {
  const [more, setMore] = useState(false);
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState<"withdraw" | "complete" | null>(null);
  const { data: participants, loading, failed, message, setMessage, busy, refresh, run } = useAdminData(adminOnly(loadPilotParticipants));
  const participant = participants?.find((person) => person.userId === route.params.userId);
  if (!participant) return (
    <AdminPage><AdminLoad loading={loading} failed={failed || (participants ? "This person is no longer in the pilot list." : "")} onRetry={() => void refresh()} /></AdminPage>
  );

  const first = participant.displayName.split(" ")[0];
  const exited = participant.status === "exited";
  const steps = pilotOnboardingSteps(participant);
  const current = steps.find((step) => !step.complete)?.id;
  const { documents, roles, validation } = participant;
  const labels = {
    invitation: "Accepted the invitation", sign_in: "Signed in", documents: "Accepted the documents",
    role: "Has a care role", activation: "Started the pilot",
  };
  const help = {
    invitation: `Waiting for ${first} to open the email.`,
    sign_in: `Waiting for ${first} to sign in.`,
    documents: documents.publishedRequiredTypesComplete
      ? `${documents.accepted} of ${documents.required} accepted. Outstanding: ${documents.outstanding.map((item) => item.title).join(", ") || "none"}.`
      : "Publish the privacy notice, consent and terms first.",
    role: "Their Primary Advocate gives this through the care team. It cannot be set from here.",
    activation: participant.readyForActivation ? "Ready when you are." : "Opens when the steps above are done.",
  };
  const setStatus = (status: "active" | "paused", done: string) => void run("status",
    () => updatePilotParticipant({ userId: participant.userId, status, cohort: participant.cohort }), done);
  const close = (outcome: "completed" | "withdrawn", done: string) => {
    setConfirming(null);
    void run("closeout", () => closeoutPilotParticipant({ userId: participant.userId, outcome, note }), done);
  };
  // The server lists blockers; show any that the steps do not already explain.
  const blockers = !current || current === "activation" ? participant.activationBlockers : [];

  return (
    <AdminPage title={participant.displayName} body={`${participant.email}${participant.cohort ? `. ${participant.cohort}` : ""}`} message={message} onDismiss={() => setMessage("")}>
      {exited ? (
        <AdminGroup>
          <AdminRow title={stageOf(participant)} detail={participant.completion?.note || undefined} lines={8}
            note={participant.completion ? new Date(participant.completion.createdAt).toLocaleDateString() : undefined} />
        </AdminGroup>
      ) : (
        <>
          <View style={{ gap: 15, paddingVertical: 4 }}>
            {steps.map((step) => (
              <AdminCheck key={step.id} done={step.complete} detail={step.id === current ? help[step.id] : undefined}>{labels[step.id]}</AdminCheck>
            ))}
          </View>
          {participant.stalled && <AdminNote>Automatic reminders are on. {first} gets one at most every 3 days.</AdminNote>}
          {blockers.map((blocker) => <AdminNote key={blocker}>{blocker}</AdminNote>)}
          {participant.status === "active"
            ? <AdminButton title="Pause" quiet disabled={busy !== null} onPress={() => setStatus("paused", `${first} is paused.`)} />
            : <AdminButton title={participant.status === "paused" ? "Resume" : `Start ${first}’s pilot`} disabled={busy !== null || !participant.readyForActivation}
                onPress={() => setStatus("active", `${first} is in the pilot.`)} />}
          <AdminGroup>
            <AdminRow title="More" detail="Roles, finishing and leaving" open={more} onPress={() => { setConfirming(null); setMore(!more); }}>
              <AdminNote>
                Care roles: Primary Advocate {roles.owner}, Co-Caregiver {roles.caregiver}, Care Recipient {roles.patient}, Family Member {roles.viewer}. Checks passed: {validation.passedRuns}.
              </AdminNote>
              {participant.status === "invited" && <AdminLink title="Pause this invitation" disabled={busy !== null} onPress={() => setStatus("paused", `${first} is paused.`)} />}
              <AdminField label="Closing note (optional)" value={note} onChange={setNote} multiline />
              {confirming ? (
                <AdminConfirm danger={confirming === "withdraw"} disabled={busy !== null} onCancel={() => setConfirming(null)}
                  question={confirming === "withdraw" ? `Remove ${first} from the pilot? They will be recorded as withdrawn.` : `Mark ${first}’s pilot as finished?`}
                  confirm={confirming === "withdraw" ? "Remove" : "Finish"}
                  onConfirm={() => confirming === "withdraw" ? close("withdrawn", `${first} has left the pilot.`) : close("completed", `${first} finished the pilot.`)} />
              ) : (
                <>
                  <AdminButton title="Mark as finished" quiet disabled={busy !== null || !validation.canCompletePilot} onPress={() => setConfirming("complete")} />
                  {!validation.canCompletePilot && <AdminNote>Finishing opens after they pass the launch checks.</AdminNote>}
                  <AdminLink title="Remove from the pilot" danger disabled={busy !== null} onPress={() => setConfirming("withdraw")} />
                </>
              )}
            </AdminRow>
          </AdminGroup>
        </>
      )}
    </AdminPage>
  );
}

const isCurrent = (item: ProgramDocument) =>
  item.status === "published" && (!item.effectiveAt || Date.parse(item.effectiveAt) <= Date.now());

/** App health: one plain answer, then the problems behind it. */
export function AppHealthScreen() {
  const [open, setOpen] = useState<string | null>(null);
  const { data, loading, failed, message, setMessage, busy, refresh, run } = useAdminData(adminOnly(async () => {
    const [summary, operations, documents] = await Promise.all([loadPilotSummary(), loadPilotOperations(), loadProgramDocuments()]);
    return { summary, operations, documents };
  }));
  if (!data) return <AdminPage title="App health"><AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /></AdminPage>;
  const { summary, operations, documents } = data;
  const currentDocuments = documents.filter(isCurrent);
  const readiness = launchReadiness({
    pilot: summary, operations,
    publishedRequiredDocuments: currentDocuments.length,
    publishedRequiredDocumentTypes: currentDocuments.map((item) => item.documentType),
  });
  const reports = operations.recentDiagnostics.slice(0, 10);
  const tone = (count: number) => (count ? "bad" : "plain") as "bad" | "plain";
  return (
    <AdminPage message={message} onDismiss={() => setMessage("")}
      title={readiness.level === "ready" ? "Pilot operations look good." : readiness.level === "blocked" ? "Some things need fixing." : "A few things to check."}
      body={readiness.level === "ready" ? "See Launch for device checks and final approval." : undefined}>
      {readiness.issues.length > 0 && <AdminGroup>{readiness.issues.map((issue) => <AdminRow key={issue} title={issue} />)}</AdminGroup>}
      <AdminGroup title="Last 24 hours">
        <AdminRow title="Notifications that failed" count={operations.pushDeliveryErrors24h} tone={tone(operations.pushDeliveryErrors24h)} />
        <AdminRow title="Care packets that failed" count={operations.failedPacketExports24h} tone={tone(operations.failedPacketExports24h)} />
        <AdminRow title="Messages waiting over a day" count={operations.staleSupportRequests} tone={tone(operations.staleSupportRequests)} />
      </AdminGroup>
      <AdminGroup title="Reported problems">
        {reports.map((report) => {
          const key = "report-" + report.id;
          const details = Object.entries(report.details).filter(([, value]) => value !== null && value !== "").slice(0, 4);
          return (
            <AdminRow key={key} title={report.summary} dot={report.status === "open"} detail={`${report.displayName}, ${ago(report.createdAt)}`}
              note={words(report.status)} tone={report.status === "resolved" ? "good" : "plain"} open={open === key} onPress={() => setOpen(open === key ? null : key)}>
              <AdminNote>
                {words(report.area)}. {report.platform || "Unknown device"}{report.appVersion ? `, version ${report.appVersion}` : ""}.
                {details.map(([name, value]) => ` ${words(name)}: ${String(value)}.`).join("")}
              </AdminNote>
              {report.status !== "resolved" && <AdminButton title="Mark as fixed" quiet disabled={busy !== null}
                onPress={() => void run(key, () => resolvePilotDiagnostic(report.id), "Marked as fixed.")} />}
            </AdminRow>
          );
        })}
        {!reports.length && <AdminRow title="No problems reported" />}
      </AdminGroup>
      <AdminNote>This page does not expose medications, observations, appointments or messages. It is a working checklist, not a safety or legal certificate.</AdminNote>
    </AdminPage>
  );
}

export function PilotFeedbackAdminScreen() {
  const [open, setOpen] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const { data: feedback, loading, failed, message, setMessage, busy, refresh, run } = useAdminData(adminOnly(loadPilotFeedback));
  const isDone = (status: string) => status === "closed" || status === "resolved";
  const shown = (feedback ?? []).filter((item) => isDone(item.status) === done).slice(0, 30);
  return (
    <AdminPage title="Feedback" message={message} onDismiss={() => setMessage("")}>
      {!feedback ? <AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /> : (
        <>
          {shown.length ? (
            <AdminGroup>
              {shown.map((item) => {
                const key = item.source + item.id;
                const bug = item.source === "diagnostic";
                const reviewing = item.status === "reviewed" || item.status === "in_review";
                return (
                  <AdminRow key={key} title={item.summary} dot={!done && !reviewing} detail={`${item.displayName}, ${ago(item.createdAt)}`}
                    note={bug ? "Bug" : words(item.category)} open={open === key} onPress={() => setOpen(open === key ? null : key)}>
                    {Boolean(item.detail) && <Text style={[T.body(), { color: C.ink }]}>{item.detail}</Text>}
                    {Boolean(item.platform || item.appVersion) && <AdminNote>{[item.platform, item.appVersion && `version ${item.appVersion}`].filter(Boolean).join(", ")}</AdminNote>}
                    {!done && <AdminButton title="Done" disabled={busy !== null}
                      onPress={() => void run(key, () => updatePilotFeedback({ feedbackId: item.id, source: item.source, status: bug ? "resolved" : "closed" }), "Feedback closed.")} />}
                    {!done && !reviewing && <AdminLink title="Mark as being looked at" disabled={busy !== null}
                      onPress={() => void run(key, () => updatePilotFeedback({ feedbackId: item.id, source: item.source, status: bug ? "reviewed" : "in_review" }), "Marked as being looked at.")} />}
                  </AdminRow>
                );
              })}
            </AdminGroup>
          ) : <AdminEmpty title={done ? "Nothing here yet" : "No new feedback"} body={done ? undefined : "What testers send appears here."} />}
          <AdminLink title={done ? "Back to open" : "See finished feedback"} onPress={() => { setOpen(null); setDone(!done); }} />
        </>
      )}
    </AdminPage>
  );
}

const documentLabels: Record<ProgramDocumentType, string> = {
  privacy_notice: "Privacy notice", pilot_consent: "Pilot consent", terms_of_use: "Terms of use",
};
const documentTypes = Object.keys(documentLabels) as ProgramDocumentType[];

/** The three documents people must accept, with drafts and publishing. */
export function ProgramDocumentsScreen() {
  const [open, setOpen] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [older, setOlder] = useState(false);
  const [editor, setEditor] = useState<{ documentId: string | null; documentType: ProgramDocumentType; title: string; body: string } | null>(null);
  const { data: documents, loading, failed, message, setMessage, busy, refresh, run } = useAdminData(adminOnly(loadProgramDocuments));

  if (editor) return (
    <AdminPage back={false} title={editor.documentId ? "Edit draft" : "New draft"} body="Saving does not publish it." message={message} onDismiss={() => setMessage("")}>
      <AdminChoices label="Document type" disabled={busy !== null || editor.documentId !== null} isOn={(key) => key === editor.documentType}
        options={documentTypes.map((key) => ({ key, label: documentLabels[key] }))} onPress={(documentType) => setEditor({ ...editor, documentType })} />
      <AdminField label="Title" value={editor.title} onChange={(title) => setEditor({ ...editor, title })} />
      <AdminField label="Text" value={editor.body} onChange={(body) => setEditor({ ...editor, body })} multiline />
      <AdminButton title={busy ? "Saving…" : "Save draft"} disabled={busy !== null || !editor.title.trim() || !editor.body.trim()}
        onPress={() => void run("save", async () => { await saveProgramDocument({ ...editor, title: editor.title.trim(), body: editor.body.trim() }); }, "Draft saved.").then((saved) => { if (saved) setEditor(null); })} />
      <AdminLink title="Cancel" disabled={busy !== null} onPress={() => setEditor(null)} />
      {needsDocumentReview(editor.title, editor.body) && <AdminNote>Complete the title and text. Replace every [[review prompt]] with confirmed details before publishing.</AdminNote>}
      <AdminNote>Have the right clinical, privacy and legal people read it before you publish.</AdminNote>
    </AdminPage>
  );

  const row = (item: ProgramDocument) => (
    <AdminRow key={item.id} title={documentLabels[item.documentType]} detail={`${item.title}, version ${item.version}`}
      note={item.status === "published" ? (isCurrent(item) ? "Live" : "Starts later") : words(item.status)} tone={isCurrent(item) ? "good" : item.status === "draft" ? "warn" : "plain"}
      open={open === item.id} onPress={() => { setConfirming(null); setOpen(open === item.id ? null : item.id); }}>
      <Text selectable style={T.body()}>{item.body}</Text>
      {item.effectiveAt && <AdminNote>Live from {new Date(item.effectiveAt).toLocaleDateString()}.</AdminNote>}
      {confirming === item.id ? (
        <AdminConfirm danger={item.status === "published"} disabled={busy !== null} onCancel={() => setConfirming(null)}
          question={item.status === "draft" ? "Has the responsible reviewer approved this exact version? Publishing asks everyone in the pilot to accept it." : "Take this down? Invited or active pilot members cannot enter until a new version is published."}
          confirm={item.status === "draft" ? "Publish" : "Take down"}
          onConfirm={() => { setConfirming(null); void run(item.id, () => item.status === "draft" ? publishProgramDocument(item.id) : retireProgramDocument(item.id), item.status === "draft" ? "Published." : "Taken down."); }} />
      ) : item.status === "draft" ? (
        <>
          {needsDocumentReview(item.title, item.body)
            ? <AdminNote>Review needed. Edit this draft and replace the text in double brackets before publishing.</AdminNote>
            : <AdminButton title="Publish" disabled={busy !== null} onPress={() => setConfirming(item.id)} />}
          <AdminLink title="Edit draft" disabled={busy !== null} onPress={() => setEditor({ documentId: item.id, documentType: item.documentType, title: item.title, body: item.body })} />
        </>
      ) : item.status === "published" ? <AdminLink title="Take down" danger disabled={busy !== null} onPress={() => setConfirming(item.id)} /> : null}
    </AdminRow>
  );
  const missing = documentTypes.filter((type) => !documents?.some((item) => item.documentType === type && isCurrent(item)));
  const retired = (documents ?? []).filter((item) => item.status === "retired");
  return (
    <AdminPage title="Documents" message={message} onDismiss={() => setMessage("")}
      body={!documents ? undefined : missing.length ? "People cannot start the pilot until all three are live." : "All three are live."}>
      {!documents ? <AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /> : (
        <>
          <AdminGroup>
            {documents.filter((item) => item.status !== "retired").map(row)}
            {missing.filter((type) => !documents.some((item) => item.documentType === type && item.status !== "retired"))
              .map((type) => <AdminRow key={type} title={documentLabels[type]} note="Missing" tone="bad" />)}
          </AdminGroup>
          <AdminButton title="Write a new draft" quiet onPress={() => setEditor({ documentId: null, documentType: missing[0] ?? "privacy_notice", title: "", body: "" })} />
          {retired.length > 0 && <AdminLink title={older ? "Hide old versions" : `See ${plural(retired.length, "old version")}`} onPress={() => setOlder(!older)} />}
          {older && <AdminGroup>{retired.map(row)}</AdminGroup>}
        </>
      )}
    </AdminPage>
  );
}

/** Staff and pilot changes in one list, newest first. */
export function AdminActivityScreen() {
  const { data, loading, failed, refresh } = useAdminData(adminOnly(async () => {
    const [pilot, staff] = await Promise.all([loadPilotAdminAudit(), loadStaffAdminAudit()]);
    return [...pilot.slice(0, 20), ...staff.map((entry) => ({ ...entry, action: "staff_" + entry.action }))]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }));
  return (
    <AdminPage title="Admin activity" body="Every change is recorded.">
      {!data ? <AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /> : !data.length ? <AdminNote>No changes yet.</AdminNote> : (
        <AdminGroup>
          {data.map((entry) => (
            <AdminRow key={entry.id} title={words(entry.action)} note={ago(entry.createdAt)} lines={3}
              detail={Object.entries(entry.details).filter(([, value]) => value !== null && value !== "" && typeof value !== "object").slice(0, 3).map(([key, value]) => `${words(key)}: ${String(value)}`).join(", ")} />
          ))}
        </AdminGroup>
      )}
    </AdminPage>
  );
}
