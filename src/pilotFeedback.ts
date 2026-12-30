import { Platform } from "react-native";
import { submitTechnicalDiagnostic } from "./diagnostics";
import { feedbackTopic, type PilotFeedbackCategory } from "./pilotFeedbackHelpers";
import { supabase } from "./supabase";

export type { PilotFeedbackCategory } from "./pilotFeedbackHelpers";

export async function submitPilotFeedback(input: {
  category: PilotFeedbackCategory;
  summary: string;
  detail: string;
  careRecipientId?: string | null;
  inPilot: boolean;
  /** Only people who can edit a care profile may name it on a support request. The database refuses anyone else. */
  editsCareProfile: boolean;
}) {
  const summary = input.summary.trim();
  const detail = input.detail.trim();

  if (!summary || !detail) {
    throw new Error("Add a short summary and a little detail before sending.");
  }

  const topic = feedbackTopic(input.category, input.inPilot);

  if (!topic) {
    return submitTechnicalDiagnostic({
      careRecipientId: input.careRecipientId ?? null,
      area: "pilot_feedback_bug",
      summary,
      details: {
        feedback: detail,
        source: "pilot_feedback",
        platform: Platform.OS,
      },
    });
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) throw new Error("Please sign in again.");

  const { data, error } = await supabase
    .from("support_requests")
    .insert({
      user_id: user.id,
      care_recipient_id: input.editsCareProfile ? input.careRecipientId ?? null : null,
      topic,
      context: summary + "\n\n" + detail,
      preferred_channel: "In-app inbox",
      include_assistant_context: false,
      status: "submitted",
    })
    .select("id, created_at")
    .single();

  if (error) throw error;

  return {
    id: String(data.id),
    createdAt: String(data.created_at),
  };
}
