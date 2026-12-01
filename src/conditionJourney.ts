import type { TrackerKind } from "./domain";
export const focusAreas = [
  { id: "heart", title: "Heart health", icon: "heart-outline", tint: "#F9E7ED", match: /\bheart\b|\bchf\b|cardiac/i },
  { id: "lung", title: "Lung health (COPD)", icon: "fitness-outline", tint: "#E6EFFA", match: /copd|pulmon|lung|asthma/i },
  { id: "neuro", title: "Neurological care", icon: "flower-outline", tint: "#EEE7FA", match: /stroke|\btia\b|memory|dementia|alzheimer|parkinson|neuro/i },
  { id: "kidney", title: "Kidney health", icon: "water-outline", tint: "#FBE9E7", match: /kidney|renal|dialysis/i },
  { id: "diabetes", title: "Diabetes", icon: "medical-outline", tint: "#E4F3EC", match: /diabet|glucose/i },
] as const;
export type FocusId = typeof focusAreas[number]["id"];
export type GuideIdentity = { id: string; title: string };
export const focusForGuide = (guide: GuideIdentity) => focusAreas.find(a => a.match.test(guide.id + " " + guide.title));
export const matchesFocus = (guide: GuideIdentity, focus: FocusId[]) =>
  !focus.length || focusAreas.some(a => focus.includes(a.id) && a.match.test(guide.id + " " + guide.title));

export function observationPrompt(guide: GuideIdentity) {
  const focus = focusForGuide(guide)?.id;
  return focus === "lung" ? { title: "Today’s breathing", question: "How is their breathing today compared with usual?", subject: "Breathing" }
    : focus === "heart" ? { title: "Today’s heart health", question: "How is their overall comfort and activity compared with usual?", subject: "Overall comfort and activity" }
    : focus === "neuro" ? { title: "Today’s neurological care", question: "How are their daily function and comfort compared with usual?", subject: "Daily function and comfort" }
    : focus === "kidney" ? { title: "Today’s kidney care", question: "How is their overall wellbeing compared with usual?", subject: "Overall wellbeing" }
    : focus === "diabetes" ? { title: "Today’s diabetes care", question: "How is their overall wellbeing compared with usual?", subject: "Overall wellbeing" }
    : { title: "Today’s observation", question: "How are they today compared with usual?", subject: "General wellbeing" };
}
export const observationChoices = ["Better than usual", "Usual / no change", "Worse than usual", "Not sure"] as const;
export type ObservationChoice = typeof observationChoices[number];
export const conditionTag = (guideId: string) => "condition:" + guideId;

export function conditionTrackers(guide: GuideIdentity): TrackerKind[] {
  switch (focusForGuide(guide)?.id) {
    case "heart": return ["CHF symptoms", "Vitals"];
    case "diabetes": return ["Blood sugar", "Vitals"];
    case "neuro": return ["Behavior & memory", "Vitals"];
    default: return ["Vitals"];
  }
}
export const isQuestionSection = (section: {title:string;body:string}) =>
  /question|prepare|next visit|bring your notes|contact plan/i.test(section.title) || section.body.includes("?");
