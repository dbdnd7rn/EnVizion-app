import { supabase } from "./supabase";
import type { StaffMembership } from "./staff";
import { missingPilotDocumentTypes } from "./pilotConsentSafety.ts";

export type PilotStatus = "invited" | "active" | "paused" | "exited";
export type ProgramDocumentType =
  | "privacy_notice"
  | "pilot_consent"
  | "terms_of_use";
export type ProgramDocumentStatus = "draft" | "published" | "retired";

export type ProgramDocument = {
  id: string;
  documentType: ProgramDocumentType;
  title: string;
  version: number;
  body: string;
  status: ProgramDocumentStatus;
  effectiveAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PilotOnboardingStage =
  | "invitation_pending"
  | "first_sign_in_pending"
  | "documents_pending"
  | "role_pending"
  | "ready_for_activation"
  | "active_ready"
  | "paused_ready"
  | "exited";

export type PilotParticipant = {
  userId: string;
  email: string;
  displayName: string;
  status: PilotStatus;
  cohort: string;
  enrolledAt: string | null;
  exitedAt: string | null;
  createdAt: string;
  updatedAt: string;
  invitation: {
    authInvitedAt: string | null;
    emailConfirmedAt: string | null;
    lastSignInAt: string | null;
    accountConfirmed: boolean;
    signedIn: boolean;
  };
  documents: {
    required: number;
    accepted: number;
    complete: boolean;
    publishedRequiredTypesComplete: boolean;
    missingRequiredTypes: ProgramDocumentType[];
    outstanding: Array<{
      id: string;
      documentType: ProgramDocumentType;
      title: string;
      version: number;
    }>;
  };
  roles: {
    owner: number;
    caregiver: number;
    patient: number;
    viewer: number;
    careProfileCount: number;
    ready: boolean;
  };
  consentComplete: boolean;
  careProfileCount: number;
  onboardingStage: PilotOnboardingStage;
  activationBlockers: string[];
  readyForActivation: boolean;
  launchTestingReady: boolean;
  stalled: boolean;
  stalledHours: number;
  stageStartedAt: string | null;
  nextAction: string;
  validation: {
    passedRuns: number;
    canCompletePilot: boolean;
  };
  completion: {
    id: string;
    outcome: "completed" | "withdrawn";
    passedValidationRuns: number;
    note: string;
    createdAt: string;
  } | null;
};

export type PilotSummary = {
  totalAccounts: number;
  invitedPilot: number;
  activePilot: number;
  pausedPilot: number;
  exitedPilot: number;
  activeConsentComplete: number;
  currentRequiredDocuments: number;
  careProfiles: number;
  openSupport: number;
  activeCoaching: number;
  readyForActivation: number;
  activeLaunchReady: number;
  onboardingBlocked: number;
  stalledParticipants: number;
};

export type PilotCohortProgress = {
  cohort: string;
  total: number;
  invited: number;
  active: number;
  paused: number;
  exited: number;
  readyForActivation: number;
  launchReady: number;
  stalled: number;
  consentComplete: number;
  passedValidation: number;
  completed: number;
};

export type PilotFeedbackItem = {
  id: string;
  source: "support" | "diagnostic";
  userId: string;
  displayName: string;
  category: string;
  summary: string;
  detail: string;
  status: string;
  platform: string;
  appVersion: string;
  createdAt: string;
  updatedAt: string;
};

export type PilotAdminAudit = {
  id: string;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
};

export type PilotDiagnosticReport = {
  id: string;
  userId: string;
  displayName: string;
  area: string;
  summary: string;
  details: Record<string, unknown>;
  platform: string;
  appVersion: string;
  status: "open" | "reviewed" | "resolved";
  reviewedAt: string | null;
  createdAt: string;
};

export type PilotOperationsSummary = {
  openDiagnostics: number;
  failedPacketExports24h: number;
  staleSupportRequests: number;
  pushDeliveryErrors24h: number;
  recentDiagnostics: PilotDiagnosticReport[];
};

export type PilotConsentState = {
  enrolled: boolean;
  status: PilotStatus | null;
  outstanding: ProgramDocument[];
  missingRequiredTypes: ProgramDocumentType[];
};

async function invokePilotAdmin<T>(
  body: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke("pilot-admin", {
    body,
  });

  if (error) throw error;
  if (data?.error) {
    const blockers = Array.isArray(data.blockers)
      ? ": " + data.blockers.join("; ")
      : "";
    throw new Error(String(data.error) + blockers);
  }
  return data as T;
}

export async function claimInitialAdminIfAllowed(): Promise<StaffMembership | null> {
  const { data, error } = await supabase.functions.invoke("pilot-admin", {
    body: { action: "claim_initial_admin" },
  });

  if (error || !data?.claimed || !data.membership) return null;

  return {
    userId: String(data.membership.userId),
    displayName: String(data.membership.displayName),
    role: "admin",
  };
}

export async function loadPilotConsentState(expectedUserId?: string): Promise<PilotConsentState> {
  // On resume we already know which account to check. Start both network
  // reads together, but only use enrollment after the server confirms identity.
  const enrollmentFor = (id: string) => supabase
    .from("pilot_enrollments")
    .select("status")
    .eq("user_id", id)
    .maybeSingle();
  const [{ data: { user }, error: userError }, result] = await Promise.all([
    supabase.auth.getUser(),
    expectedUserId ? enrollmentFor(expectedUserId) : null,
  ]);
  if (userError || !user) {
    throw userError ?? new Error("We could not verify your account. Sign in again.");
  }
  if (expectedUserId && expectedUserId !== user.id) {
    throw new Error("Your account changed. Please sign in again.");
  }
  const { data: enrollment, error: enrollmentError } = result ?? await enrollmentFor(user.id);
  if (enrollmentError) throw enrollmentError;
  if (!enrollment) {
    return { enrolled: false, status: null, outstanding: [], missingRequiredTypes: [] };
  }

  const status = enrollment.status as PilotStatus;
  if (!["invited", "active"].includes(status)) {
    return { enrolled: true, status, outstanding: [], missingRequiredTypes: [] };
  }

  const now = new Date().toISOString();
  const [{ data: documents, error: documentError }, { data: accepted, error: acceptedError }] =
    await Promise.all([
      supabase
        .from("program_documents")
        .select(
          "id, document_type, title, version, body_markdown, status, effective_at, published_at, created_at, updated_at",
        )
        .eq("status", "published")
        .or(`effective_at.is.null,effective_at.lte.${now}`)
        .order("document_type", { ascending: true }),
      supabase
        .from("user_document_acceptances")
        .select("document_id")
        .eq("user_id", user.id),
    ]);

  if (documentError) throw documentError;
  if (acceptedError) throw acceptedError;

  const acceptedIds = new Set((accepted ?? []).map((row) => row.document_id));

  return {
    enrolled: true,
    status,
    missingRequiredTypes: missingPilotDocumentTypes(
      (documents ?? []).map((row) => String(row.document_type)),
    ),
    outstanding: (documents ?? [])
      .filter((row) => !acceptedIds.has(row.id))
      .map((row) => ({
        id: row.id,
        documentType: row.document_type as ProgramDocumentType,
        title: row.title,
        version: row.version,
        body: row.body_markdown,
        status: row.status as ProgramDocumentStatus,
        effectiveAt: row.effective_at,
        publishedAt: row.published_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
  };
}

export async function acceptProgramDocument(documentId: string) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) throw new Error("Please sign in again.");

  const { error } = await supabase
    .from("user_document_acceptances")
    .insert({
      user_id: user.id,
      document_id: documentId,
    });

  if (error && error.code !== "23505") throw error;
}

export async function loadPilotSummary(): Promise<PilotSummary> {
  const result = await invokePilotAdmin<{ summary: PilotSummary }>({
    action: "summary",
  });
  return result.summary;
}

export async function loadPilotCohortProgress(): Promise<PilotCohortProgress[]> {
  const result = await invokePilotAdmin<{
    summary: PilotSummary;
    cohorts: PilotCohortProgress[];
  }>({
    action: "summary",
  });
  return result.cohorts ?? [];
}

export async function loadPilotParticipants(): Promise<PilotParticipant[]> {
  const result = await invokePilotAdmin<{ participants: PilotParticipant[] }>({
    action: "list_participants",
  });
  return result.participants ?? [];
}

export async function invitePilotParticipant(input: {
  email: string;
  displayName: string;
  cohort: string;
}) {
  return invokePilotAdmin<{
    ok: boolean;
    invitationEmailSent: boolean;
    userId: string;
  }>({
    action: "invite_participant",
    email: input.email,
    displayName: input.displayName,
    cohort: input.cohort,
  });
}

export async function updatePilotParticipant(input: {
  userId: string;
  status: PilotStatus;
  cohort: string;
}) {
  await invokePilotAdmin({
    action: "update_participant",
    userId: input.userId,
    status: input.status,
    cohort: input.cohort,
  });
}

export async function loadPilotFeedback(): Promise<PilotFeedbackItem[]> {
  const result = await invokePilotAdmin<{ feedback: PilotFeedbackItem[] }>({
    action: "list_pilot_feedback",
  });
  return result.feedback ?? [];
}

export async function updatePilotFeedback(input: {
  feedbackId: string;
  source: "support" | "diagnostic";
  status: string;
}) {
  await invokePilotAdmin({
    action: "update_pilot_feedback",
    feedbackId: input.feedbackId,
    source: input.source,
    status: input.status,
  });
}

export async function closeoutPilotParticipant(input: {
  userId: string;
  outcome: "completed" | "withdrawn";
  note?: string;
}) {
  await invokePilotAdmin({
    action: "closeout_participant",
    userId: input.userId,
    outcome: input.outcome,
    note: input.note ?? "",
  });
}

export async function loadProgramDocuments(): Promise<ProgramDocument[]> {
  const result = await invokePilotAdmin<{ documents: ProgramDocument[] }>({
    action: "list_documents",
  });
  return result.documents ?? [];
}

export async function saveProgramDocument(input: {
  documentId?: string | null;
  documentType: ProgramDocumentType;
  title: string;
  body: string;
}) {
  return invokePilotAdmin<{ ok: boolean; documentId: string }>({
    action: "save_document",
    documentId: input.documentId ?? "",
    documentType: input.documentType,
    title: input.title,
    body: input.body,
  });
}

export async function publishProgramDocument(documentId: string) {
  await invokePilotAdmin({
    action: "publish_document",
    documentId,
  });
}

export async function retireProgramDocument(documentId: string) {
  await invokePilotAdmin({
    action: "retire_document",
    documentId,
  });
}

export async function loadPilotOperations(): Promise<PilotOperationsSummary> {
  const result = await invokePilotAdmin<{ operations: PilotOperationsSummary }>({
    action: "operations",
  });
  return result.operations;
}

export async function resolvePilotDiagnostic(diagnosticId: string) {
  await invokePilotAdmin({
    action: "resolve_diagnostic",
    diagnosticId,
  });
}

export async function loadPilotAdminAudit(): Promise<PilotAdminAudit[]> {
  const result = await invokePilotAdmin<{ audit: PilotAdminAudit[] }>({
    action: "audit",
  });
  return result.audit ?? [];
}
