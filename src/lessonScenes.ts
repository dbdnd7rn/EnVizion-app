// Chooses a drawing and a layout for one published lesson. It only arranges the
// approved wording: every sentence is shown once, in order, exactly as written.
export type SceneName =
  | "organ" | "dailyLife" | "together" | "notice" | "fluid" | "scale" | "breath" | "oxygen" | "twoTypes"
  | "low" | "high" | "records" | "labs" | "call" | "choices" | "track" | "filters" | "calendar" | "clean"
  | "changes" | "talk" | "home" | "feelings" | "sudden" | "timeline" | "routine" | "support" | "movement"
  | "medicineTime" | "speech" | "clock" | "medicineList";

const rules: [RegExp, SceneName][] = [
  [/^what (is|are|do)\b(?!.*track)/i, "organ"],
  [/track is for/i, "track"],
  [/affect daily life/i, "dailyLife"],
  [/why it is urgent/i, "clock"],
  [/after emergency/i, "medicineList"],
  [/why symptoms/i, "fluid"],
  [/oxygen/i, "oxygen"],
  [/caregivers may notice/i, "breath"],
  [/type 1/i, "twoTypes"],
  [/low blood/i, "low"],
  [/high (blood )?glucose/i, "high"],
  [/common records/i, "records"],
  [/monitoring matters/i, "labs"],
  [/treatment options/i, "choices"],
  [/common methods/i, "filters"],
  [/protecting the access/i, "clean"],
  [/communication/i, "talk"],
  [/speech/i, "speech"],
  [/safety|safer/i, "home"],
  [/distress|behavior/i, "feelings"],
  [/sudden|emergency/i, "sudden"],
  [/early and later/i, "timeline"],
  [/routine/i, "routine"],
  [/support for caregivers/i, "support"],
  [/may change/i, "changes"],
  [/mobility|medication/i, "medicineTime"],
  [/movement/i, "movement"],
  [/seek help|need help|to report/i, "call"],
  [/daily support/i, "calendar"],
  [/daily caregiving/i, "together"],
  [/observ|baseline|notice/i, "notice"],
];

/** The drawing for a lesson. Anything new falls back to the condition's own organ. */
export function sceneFor(topicId: string, title: string): SceneName {
  const match = rules.find(([pattern]) => pattern.test(title))?.[1] ?? "organ";
  return match === "notice" && topicId === "heart" ? "scale" : match;
}

export type LessonLine = { text: string; tone: "lead" | "plain" | "avoid" | "urgent" };

const URGENT = /\b(emergency (services|help|care|attention|medical help)|medical emergency|immediate medical help|urgent medical (help|evaluation))\b/i;

/** Splits a lesson into short lines without changing a word. */
export function lessonLines(body: string): LessonLine[] {
  return body
    .split(/\r?\n+/)
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[A-Z“"])/))
    .map((line) => line.trim())
    .filter(Boolean)
    .map((text, index) => ({
      text,
      tone: URGENT.test(text) ? "urgent" : /^(do not|never)\b/i.test(text) ? "avoid" : index === 0 ? "lead" : "plain",
    }));
}
