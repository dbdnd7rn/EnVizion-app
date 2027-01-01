import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { screensFor } from "./appScreens";
import { useAuth } from "./auth";
import { useConsentRevision, useReturnCheck } from "./PilotConsentGate";
import { CareAccessDenied, readCareSession, type CareScope } from "./careSession";
import { StartupMark, WorkspaceCover } from "./WorkspaceCover";
import { neverAnswered, pageMayShow } from "./returnToApp";
import { Brand, Button, Heading, Page } from "./ui";
import type { Appointment, Entry } from "./domain";
import { loadCareData, loadCareProfile, type CareMode, type CareSnapshot } from "./backend";
import { loadPendingCareInvitations, type CareInvitation, type CareRole, type CareSpace } from "./careTeam";
import type { CareSyncStatus } from "./careResilience";
import {
  conversationReducer,
  initialConversation,
  type ConversationState,
  type ConversationAction,
} from "./assistant/model";
import {
  correctMedicationRecord,
  type Medication,
  type MedicationRecord,
} from "./medications";
type State = {
  conversation: ConversationState;
  name: string;
  relationship: string;
  faith: boolean;
  careRecipientId: string | null;
  careRecipientName: string;
  accessRole: CareRole;
  careSpaces: CareSpace[];
  careMode: CareMode;
  entries: Entry[];
  medications: Medication[];
  meds: Record<string, boolean>;
  medicationRecords: MedicationRecord[];
  transition: number[];
  questions: string[];
  saved: string[];
  coaching: string | null;
  appointment: Appointment;
  appointmentId: string | null;
  questionIds: string[];
  hydrated: boolean;
};
type Action =
  | ConversationAction
  | { type: "hydrate-care"; snapshot: CareSnapshot }
  | { type: "appointment"; appointment: Appointment; appointmentId?: string | null }
  | { type: "remove-question"; index: number }
  | {
      type: "profile";
      name: string;
      relationship: string;
      faith: boolean;
      careMode?: CareMode;
    }
  | {
      type: "entry";
      entry: Entry;
    }
  | {
      type: "record-med";
      record: MedicationRecord;
    }
  | { type: "correct-med"; id: string; at: string }
  | { type: "edit-med"; medication: Medication }
  | { type: "remove-med"; id: string }
  | {
      type: "add-med";
      medication: Medication;
    }
  | {
      type: "transition";
      index: number;
    }
  | {
      type: "question";
      text: string;
      id?: string;
      appointmentId?: string | null;
    }
  | {
      type: "bookmark";
      id: string;
    }
  | {
      type: "coaching";
      topic: string;
    }
  | {
      type: "reset";
    };
const initial: State = {
  conversation: initialConversation,
  name: "",
  relationship: "A loved one",
  faith: false,
  careRecipientId: null,
  careRecipientName: "",
  accessRole: "viewer",
  careSpaces: [],
  careMode: "advocate",
  entries: [],
  medications: [],
  meds: {},
  medicationRecords: [],
  transition: [],
  questions: [],
  questionIds: [],
  saved: [],
  coaching: null,
  appointment: {
    title: "Next appointment",
    date: "",
    time: "",
    location: "",
    notes: "",
  },
  appointmentId: null,
  hydrated: false,
};
function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "hydrate-care":
      return {
        ...(state.careRecipientId === action.snapshot.careRecipientId &&
          state.accessRole === action.snapshot.accessRole ? state : initial),
        ...action.snapshot,
        meds: Object.fromEntries(
          action.snapshot.medications.map((m) => [
            m.id,
            action.snapshot.medicationRecords.some(
              (r) => r.medication.id === m.id && !r.correctedAt && !r.notTaken,
            ),
          ]),
        ),
        hydrated: true,
      };
    case "conversation-turn":
    case "support-request":
    case "support-message":
    case "support-resolve":
    case "conversation-clear":
      return {
        ...state,
        conversation: conversationReducer(state.conversation, action),
      };
    case "appointment":
      return {
        ...state,
        appointment: action.appointment,
        appointmentId:
          action.appointmentId === undefined
            ? state.appointmentId
            : action.appointmentId,
      };
    case "remove-question":
      return {
        ...state,
        questions: state.questions.filter((_, index) => index !== action.index),
        questionIds: state.questionIds.filter((_, index) => index !== action.index),
      };
    case "profile":
      return {
        ...state,
        name: action.name.trim() || "Caregiver",
        relationship: action.relationship,
        faith: action.faith,
        careMode: action.careMode ?? state.careMode,
      };
    case "entry":
      return { ...state, entries: [action.entry, ...state.entries.filter(item => item.id !== action.entry.id)] };
    case "record-med":
      return {
        ...state,
        meds: action.record.notTaken ? state.meds : { ...state.meds, [action.record.medication.id]: true },
        medicationRecords: [action.record, ...state.medicationRecords],
      };
    case "correct-med": {
      const records = correctMedicationRecord(
        state.medicationRecords,
        action.id,
        action.at,
      );
      return {
        ...state,
        medicationRecords: records,
        meds: Object.fromEntries(
          state.medications.map((m) => [
            m.id,
            records.some((r) => r.medication.id === m.id && !r.correctedAt && !r.notTaken),
          ]),
        ),
      };
    }
    case "edit-med":
      return {
        ...state,
        medications: state.medications.map((m) =>
          m.id === action.medication.id ? action.medication : m,
        ),
      };
    case "add-med":
      return {
        ...state,
        medications: [...state.medications, action.medication],
      };
    case "remove-med": {
      const { [action.id]: _removed, ...remainingMeds } = state.meds;
      return {
        ...state,
        medications: state.medications.filter((m) => m.id !== action.id),
        meds: remainingMeds,
      };
    }
    case "transition":
      return {
        ...state,
        transition: state.transition.includes(action.index)
          ? state.transition.filter((i) => i !== action.index)
          : [...state.transition, action.index],
      };
    case "question":
      return {
        ...state,
        questions: [...state.questions, action.text],
        questionIds: [...state.questionIds, action.id ?? ""],
        appointmentId:
          action.appointmentId === undefined
            ? state.appointmentId
            : action.appointmentId,
      };
    case "bookmark":
      return {
        ...state,
        saved: state.saved.includes(action.id)
          ? state.saved.filter((id) => id !== action.id)
          : [...state.saved, action.id],
      };
    case "coaching":
      return { ...state, coaching: action.topic };
    case "reset":
      return initial;
  }
}
const Context = createContext<{
  state: State;
  dispatch: React.Dispatch<Action>;
  refresh: (handoverRecipient?: string) => Promise<void>;
  openHandover: boolean;
  reopen: () => Promise<void>;
  initialInvite: CareInvitation | null;
  loading: boolean;
  syncStatus: CareSyncStatus;
  lastSyncedAt: string | null;
  syncError: string;
} | null>(null);

export function CareProvider({ children }: { children: React.ReactNode }) {
  const [state, apply] = useReducer(reducer, initial);
  const edits = useRef(0);
  const dispatch = useCallback((action: Action) => {
    edits.current++;
    apply(action);
  }, []);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<CareSyncStatus>("loading");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState("");

  const { user, signOut } = useAuth();
  const userId = user?.id;
  const fallbackName = String(user?.user_metadata?.full_name ?? "");
  const consent = useConsentRevision();
  const { noAnswer } = useReturnCheck();
  const [verified, setVerified] = useState<number | null>(null);
  const mayShow = pageMayShow(verified, consent);
  const showing = useRef(false);
  showing.current = mayShow;
  const [initialInvite, setInitialInvite] = useState<CareInvitation | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [openHandover, setOpenHandover] = useState(false);
  const revision = useRef<number | null>(null);
  const loadedAccess = useRef<CareScope | null>(null);
  const serial = useRef(0);

  const load = useCallback(async (checkInvitations: boolean, handoverRecipient?: string, returning = false) => {
    const checked = revision.current;
    if (!userId || checked === null) return;
    const request = ++serial.current;
    const editVersion = edits.current;
    const latest = () => request === serial.current;
    let answered = false;
    let sameAccess = false;
    setBlocked(false);
    if (!loadedAccess.current) setLoading(true);
    try {
      const result = await readCareSession({
        previous: loadedAccess.current,
        profile: () => loadCareProfile(userId, fallbackName),
        invitations: checkInvitations ? loadPendingCareInvitations : undefined,
        records: (profile) => {
          void screensFor(profile.accessRole)[0].preload().catch(() => {});
          return loadCareData(userId, profile);
        },
        isCurrent: latest,
        onAccess(same) {
          answered = true;
          sameAccess = same;
          if (same) setVerified(checked);
          else if (loadedAccess.current) setVerified(null);
        },
      });
      if (!latest() || !result) return;

      const { snapshot, invite } = result;
      // A save made while the refresh was in flight is newer than the
      // snapshot. Keep it visible until the next refresh.
      if (sameAccess && editVersion !== edits.current) return;

      setOpenHandover(Boolean(snapshot && snapshot.careRecipientId === handoverRecipient &&
        (snapshot.accessRole === "owner" || snapshot.accessRole === "caregiver")));
      if (snapshot) {
        loadedAccess.current = { careRecipientId: snapshot.careRecipientId, accessRole: snapshot.accessRole };
        apply({ type: "hydrate-care", snapshot });
        setLastSyncedAt(new Date().toISOString());
      } else {
        loadedAccess.current = null;
        apply({ type: "reset" });
        setLastSyncedAt(null);
      }
      setInitialInvite(invite);
      setVerified(checked);
      setSyncError("");
      setSyncStatus("synced");
    } catch (error) {
      if (!latest()) return;
      setSyncError(error instanceof Error ? error.message : "Live care data could not be refreshed.");
      setSyncStatus("stale");
      // Coming back without a connection keeps the page and asks again. Only a return may:
      // a refresh after switching to someone else must not leave the last person's page up.
      if (returning && !answered && showing.current && neverAnswered(error)) noAnswer();
      else if (!sameAccess || error instanceof CareAccessDenied) {
        loadedAccess.current = null;
        apply({ type: "reset" });
        setVerified(null);
        setInitialInvite(null);
        setLastSyncedAt(null);
        setBlocked(true);
      }
    } finally {
      if (latest()) setLoading(false);
    }
  }, [userId, fallbackName, noAnswer]);

  const refresh = useCallback((handoverRecipient?: string) => load(false, handoverRecipient), [load]);
  const reopen = useCallback(() => load(true), [load]);

  useEffect(() => {
    revision.current = consent && consent.id;
    if (consent !== null) void load(!loadedAccess.current, undefined, true);
    return () => {
      revision.current = null;
      serial.current++;
    };
  }, [consent, load]);

  // A new object here would redraw every open screen, so only make one when something changed.
  const value = useMemo(() => ({
    state, dispatch, refresh, reopen, openHandover, initialInvite, loading, syncStatus, lastSyncedAt, syncError,
  }), [state, dispatch, refresh, reopen, openHandover, initialInvite, loading, syncStatus, lastSyncedAt, syncError]);

  if (blocked) {
    return (
      <Page>
        <Brand />
        <Heading title="We couldn't open your care profile."
          body="Check your connection or confirm your access, then try again." />
        <Button title="Try again" onPress={() => void reopen()} />
        <Button title="Sign out" secondary onPress={() => void signOut()} />
      </Page>
    );
  }
  if (verified === null && !state.hydrated) return <StartupMark />;

  return (
    <WorkspaceCover checking={!mayShow}>
      <Context.Provider value={value}>
        {children}
      </Context.Provider>
    </WorkspaceCover>
  );
}
/** For pages the staff workspace shares. Staff have no care profile open. */
export const useCareIfOpen = () => useContext(Context);
export function useCare() {
  const c = useContext(Context);
  if (!c) throw new Error("Missing CareProvider");
  return c;
}
