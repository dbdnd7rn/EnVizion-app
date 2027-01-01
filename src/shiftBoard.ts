import { supabase } from "./supabase";
import { latestAcceptableHandoff } from "./shiftTakeoverHelpers";
import type { CareTask, CareTaskCompletion } from "./careTasks";
import type { Medication, MedicationRecord } from "./medications";
import type {
  HandoffAppointmentSnapshot,
  HandoffCommunicationSnapshot,
  HandoffCoordinationSnapshot,
  HandoffFollowUpSnapshot,
  HandoffMedicationSnapshot,
} from "./shiftBriefingHelpers";

export type CareShiftHandoffAcknowledgement = {
  id: string;
  careRecipientId: string;
  handoffId: string;
  acceptedBy: string | null;
  note: string;
  concernFlagged: boolean;
  concernText: string;
  reviewedUrgentItems: boolean;
  acceptedAt: string;
  createdAt: string;
};

export type CareShiftHandoff = {
  id: string;
  careRecipientId: string;
  createdBy: string | null;
  handoffTo: string | null;
  shiftLabel: string;
  note: string;
  openTaskSnapshot: Array<Record<string, unknown>>;
  completedTaskSnapshot: Array<Record<string, unknown>>;
  briefingVersion: number;
  requiresAcknowledgement: boolean;
  briefingWindowStart: string | null;
  medicationActivitySnapshot: HandoffMedicationSnapshot[];
  communicationSnapshot: HandoffCommunicationSnapshot[];
  coordinationSnapshot: HandoffCoordinationSnapshot[];
  nextAppointmentSnapshot: HandoffAppointmentSnapshot | null;
  followUpSnapshot: HandoffFollowUpSnapshot[];
  carePlanSnapshot: Array<Record<string, unknown>>;
  transitionSnapshot: Record<string, unknown> | null;
  medicationReconciliationSnapshot: Record<string, unknown> | null;
  createdAt: string;
};

function mapHandoff(row: any): CareShiftHandoff {
  return {
    id: row.id,
    careRecipientId: row.care_recipient_id,
    createdBy: row.created_by ?? null,
    handoffTo: row.handoff_to ?? null,
    shiftLabel: row.shift_label,
    note: row.note ?? "",
    openTaskSnapshot: Array.isArray(row.open_task_snapshot)
      ? row.open_task_snapshot
      : [],
    completedTaskSnapshot: Array.isArray(row.completed_task_snapshot)
      ? row.completed_task_snapshot
      : [],
    briefingVersion: Number(row.briefing_version ?? 1),
    requiresAcknowledgement: Boolean(row.requires_acknowledgement),
    briefingWindowStart: row.briefing_window_start ?? null,
    medicationActivitySnapshot: Array.isArray(row.medication_activity_snapshot)
      ? row.medication_activity_snapshot
      : [],
    communicationSnapshot: Array.isArray(row.communication_snapshot)
      ? row.communication_snapshot
      : [],
    coordinationSnapshot: Array.isArray(row.coordination_snapshot)
      ? row.coordination_snapshot
      : [],
    nextAppointmentSnapshot:
      row.next_appointment_snapshot &&
      typeof row.next_appointment_snapshot === "object"
        ? row.next_appointment_snapshot
        : null,
    followUpSnapshot: Array.isArray(row.follow_up_snapshot)
      ? row.follow_up_snapshot
      : [],
    carePlanSnapshot: Array.isArray(row.care_plan_snapshot)
      ? row.care_plan_snapshot
      : [],
    transitionSnapshot:
      row.transition_snapshot && typeof row.transition_snapshot === "object"
        ? row.transition_snapshot
        : null,
    medicationReconciliationSnapshot:
      row.medication_reconciliation_snapshot &&
      typeof row.medication_reconciliation_snapshot === "object"
        ? row.medication_reconciliation_snapshot
        : null,
    createdAt: row.created_at,
  };
}

export async function loadCareShiftHandoffs(careRecipientId: string) {
  const { data, error } = await supabase
    .from("care_shift_handoffs")
    .select(
      "id, care_recipient_id, created_by, handoff_to, shift_label, note, open_task_snapshot, completed_task_snapshot, briefing_version, requires_acknowledgement, briefing_window_start, medication_activity_snapshot, communication_snapshot, coordination_snapshot, next_appointment_snapshot, follow_up_snapshot, care_plan_snapshot, transition_snapshot, medication_reconciliation_snapshot, created_at",
    )
    .eq("care_recipient_id", careRecipientId)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) throw error;
  return (data ?? []).map(mapHandoff);
}

export async function loadCareShiftHandoffAcknowledgements(
  careRecipientId: string,
): Promise<CareShiftHandoffAcknowledgement[]> {
  const { data, error } = await supabase
    .from("care_shift_handoff_acknowledgements")
    .select(
      "id, care_recipient_id, handoff_id, accepted_by, note, concern_flagged, concern_text, reviewed_urgent_items, accepted_at, created_at",
    )
    .eq("care_recipient_id", careRecipientId)
    .order("accepted_at", { ascending: false })
    .limit(60);

  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    careRecipientId: row.care_recipient_id,
    handoffId: row.handoff_id,
    acceptedBy: row.accepted_by ?? null,
    note: row.note ?? "",
    concernFlagged: Boolean(row.concern_flagged),
    concernText: row.concern_text ?? "",
    reviewedUrgentItems:
      row.reviewed_urgent_items === undefined
        ? true
        : Boolean(row.reviewed_urgent_items),
    acceptedAt: row.accepted_at,
    createdAt: row.created_at,
  }));
}

/** True when the last caregiver left a note this person can still take over. */
export async function hasNoteToTakeOver(
  careRecipientId: string,
  currentUserId: string | null,
) {
  try {
    const [handoffs, acknowledgements] = await Promise.all([
      loadCareShiftHandoffs(careRecipientId),
      loadCareShiftHandoffAcknowledgements(careRecipientId),
    ]);
    return Boolean(
      latestAcceptableHandoff({
        handoffs,
        acknowledgements,
        currentUserId,
        readOnly: false,
      }),
    );
  } catch {
    // The check-in is already saved, so a failed look-up must not undo it.
    return false;
  }
}

export async function acceptCareShiftHandoff(input: {
  careRecipientId: string;
  handoffId: string;
  note: string;
  concernFlagged?: boolean;
  concernText?: string;
  reviewedUrgentItems?: boolean;
}): Promise<CareShiftHandoffAcknowledgement> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) throw new Error("Please sign in again.");

  const { data, error } = await supabase
    .from("care_shift_handoff_acknowledgements")
    .insert({
      care_recipient_id: input.careRecipientId,
      handoff_id: input.handoffId,
      accepted_by: user.id,
      note: input.note.trim().slice(0, 2000) || null,
      concern_flagged: Boolean(input.concernFlagged),
      concern_text: input.concernFlagged
        ? input.concernText?.trim().slice(0, 2000) || input.note.trim().slice(0, 2000) || null
        : null,
      reviewed_urgent_items:
        input.reviewedUrgentItems === undefined
          ? true
          : Boolean(input.reviewedUrgentItems),
    })
    .select(
      "id, care_recipient_id, handoff_id, accepted_by, note, concern_flagged, concern_text, reviewed_urgent_items, accepted_at, created_at",
    )
    .single();

  if (error) {
    if (String(error.code) === "23505") {
      throw new Error("This handoff has already been accepted.");
    }
    throw error;
  }

  return {
    id: data.id,
    careRecipientId: data.care_recipient_id,
    handoffId: data.handoff_id,
    acceptedBy: data.accepted_by ?? null,
    note: data.note ?? "",
    concernFlagged: Boolean(data.concern_flagged),
    concernText: data.concern_text ?? "",
    reviewedUrgentItems:
      data.reviewed_urgent_items === undefined
        ? true
        : Boolean(data.reviewed_urgent_items),
    acceptedAt: data.accepted_at,
    createdAt: data.created_at,
  };
}

export async function createCareShiftHandoff(input: {
  careRecipientId: string;
  handoffTo: string | null;
  shiftLabel: string;
  note: string;
  openTaskSnapshot: Array<Record<string, unknown>>;
  completedTaskSnapshot: Array<Record<string, unknown>>;
  briefingWindowStart: string;
  medicationActivitySnapshot: HandoffMedicationSnapshot[];
  communicationSnapshot: HandoffCommunicationSnapshot[];
  coordinationSnapshot: HandoffCoordinationSnapshot[];
  nextAppointmentSnapshot: HandoffAppointmentSnapshot | null;
  followUpSnapshot: HandoffFollowUpSnapshot[];
}) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) throw new Error("Please sign in again.");

  const { data, error } = await supabase
    .from("care_shift_handoffs")
    .insert({
      care_recipient_id: input.careRecipientId,
      created_by: user.id,
      handoff_to: input.handoffTo,
      shift_label: input.shiftLabel.trim() || "Caregiver handoff",
      note: input.note.trim() || null,
      open_task_snapshot: input.openTaskSnapshot,
      completed_task_snapshot: input.completedTaskSnapshot,
      briefing_version: 2,
      requires_acknowledgement: true,
      briefing_window_start: input.briefingWindowStart,
      medication_activity_snapshot: input.medicationActivitySnapshot,
      communication_snapshot: input.communicationSnapshot,
      coordination_snapshot: input.coordinationSnapshot,
      next_appointment_snapshot: input.nextAppointmentSnapshot,
      follow_up_snapshot: input.followUpSnapshot,
    })
    .select(
      "id, care_recipient_id, created_by, handoff_to, shift_label, note, open_task_snapshot, completed_task_snapshot, briefing_version, requires_acknowledgement, briefing_window_start, medication_activity_snapshot, communication_snapshot, coordination_snapshot, next_appointment_snapshot, follow_up_snapshot, care_plan_snapshot, transition_snapshot, medication_reconciliation_snapshot, created_at",
    )
    .single();

  if (error) throw error;
  return mapHandoff(data);
}

export async function loadHandoffMedicationRecords(
  careRecipientId: string,
): Promise<MedicationRecord[]> {
  const [medicationsResult, recordsResult] = await Promise.all([
    supabase
      .from("medications")
      .select("id, name, instructions, time_label")
      .eq("care_recipient_id", careRecipientId),
    supabase
      .from("medication_records")
      .select("id, medication_id, recorded_at, corrected_at")
      .eq("care_recipient_id", careRecipientId)
      .order("recorded_at", { ascending: false })
      .limit(250),
  ]);

  if (medicationsResult.error) throw medicationsResult.error;
  if (recordsResult.error) throw recordsResult.error;

  const medicationById = new Map<string, Medication>(
    (medicationsResult.data ?? []).map((row) => [
      row.id,
      {
        id: row.id,
        name: row.name,
        instructions: row.instructions ?? "",
        time: row.time_label ?? "",
      },
    ]),
  );

  return (recordsResult.data ?? [])
    .map((row) => {
      const medication = medicationById.get(row.medication_id);
      if (!medication) return null;

      return {
        id: row.id,
        medication,
        recordedAt: row.recorded_at,
        ...(row.corrected_at ? { correctedAt: row.corrected_at } : {}),
      };
    })
    .filter((row): row is MedicationRecord => Boolean(row));
}

export async function reassignCareTask(
  careRecipientId: string,
  taskId: string,
  assignedTo: string | null,
) {
  const { error } = await supabase
    .from("care_tasks")
    .update({
      assigned_to: assignedTo,
      updated_at: new Date().toISOString(),
    })
    .eq("id", taskId)
    .eq("care_recipient_id", careRecipientId)
    .eq("status", "open");

  if (error) throw error;
}

export function openTasksForShift(tasks: CareTask[]) {
  return tasks.filter((task) => task.status === "open");
}

export function todayCompletions(
  completions: CareTaskCompletion[],
  now = new Date(),
) {
  return completions.filter((item) => {
    const value = new Date(item.completedAt);
    return (
      value.getFullYear() === now.getFullYear() &&
      value.getMonth() === now.getMonth() &&
      value.getDate() === now.getDate()
    );
  });
}
