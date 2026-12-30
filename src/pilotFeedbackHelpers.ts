export type PilotFeedbackCategory = "bug" | "experience" | "suggestion";

const topics: Record<PilotFeedbackCategory, string> = {
  bug: "Bug",
  experience: "Experience",
  suggestion: "Suggestion",
};

/**
 * The topic the team sees in its Inbox. The staff Feedback page lists enrolled testers only,
 * so a Family Member outside the pilot writes to the Inbox, bugs included.
 * Null means the technical queue, where testers' bugs go instead.
 */
export function feedbackTopic(category: PilotFeedbackCategory, inPilot: boolean): string | null {
  if (!inPilot) return "Family feedback · " + topics[category];
  return category === "bug" ? null : "Pilot feedback · " + topics[category];
}
