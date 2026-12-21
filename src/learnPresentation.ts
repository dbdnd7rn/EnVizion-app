// Presentation helpers for the Learn module. They only arrange published
// clinical content; they never add, infer or replace medical wording.
import { focusForGuide, type FocusId } from "./conditionJourney.ts";

export type LearnSection = { title: string; body: string };
type GuideLike = { id: string; title: string; category?: string; sections?: LearnSection[] };

export type LearnCategoryMeta = {
  id: FocusId;
  title: string;
  short: string;
  conditions: string;
  tint: string;
  accent: string;
  artworkKey: string;
  specialistIndex: number;
  specialistRole: string;
  topicIds: string[];
};

// specialistIndex points into `specialists` in content.ts.
export const learnCategories: LearnCategoryMeta[] = [
  { id: "neuro", short: "Brain", title: "Brain & neurological health", conditions: "Stroke · TIA · Dementia · Alzheimer’s · Parkinson’s",
    tint: "#F3ECF9", accent: "#74328F", artworkKey: "neuro", specialistIndex: 4, specialistRole: "Neurologist",
    topicIds: ["stroke", "tia", "dementia", "alzheimers", "parkinsons"] },
  { id: "heart", short: "Heart", title: "Heart health", conditions: "Congestive heart failure",
    tint: "#FFF0F1", accent: "#A93A56", artworkKey: "heart", specialistIndex: 1, specialistRole: "Cardiologist",
    topicIds: ["heart"] },
  { id: "lung", short: "Lungs", title: "Lung & respiratory health", conditions: "COPD",
    tint: "#EEF3FB", accent: "#31587D", artworkKey: "copd", specialistIndex: 6, specialistRole: "Pulmonologist",
    topicIds: ["copd"] },
  { id: "kidney", short: "Kidney", title: "Kidney health", conditions: "Kidney disease · renal failure · dialysis",
    tint: "#FFF3DE", accent: "#93631D", artworkKey: "kidney", specialistIndex: 3, specialistRole: "Nephrologist",
    topicIds: ["kidney", "renal-failure", "dialysis"] },
  { id: "diabetes", short: "Diabetes", title: "Diabetes & metabolic health", conditions: "Diabetes",
    tint: "#EAF4EF", accent: "#1C6E50", artworkKey: "diabetes", specialistIndex: 5, specialistRole: "Endocrinologist",
    topicIds: ["diabetes"] },
];

export const learnCategory = (id: FocusId | string | undefined) =>
  learnCategories.find((category) => category.id === id);

export const categoryForGuide = (guide: { id: string; title: string }) =>
  learnCategory(focusForGuide(guide)?.id);

export function guideCountByCategory(guides: GuideLike[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const guide of guides) {
    if (guide.category && guide.category !== "Condition guide") continue;
    const id = focusForGuide(guide)?.id;
    if (id) counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

/** Splits a published section body into display points without changing wording. */
export function splitPoints(body: string): string[] {
  return body
    .split(/\r?\n|•/)
    .map((line) => line.replace(/^[\s*\-–—]+/, "").trim())
    .filter(Boolean);
}

export type ZoneId = "green" | "yellow" | "red";
export type ActionZone = { zone: ZoneId; label: string; points: string[]; section: LearnSection };
const ZONE_TITLE = /^\s*(green|yellow|red)\s+zone\b\s*(?:[:—–\-·|]\s*)?(.*)$/i;
const ZONE_ORDER: ZoneId[] = ["green", "yellow", "red"];

/** Published sections titled “Green zone…”, “Yellow zone…”, “Red zone…”. */
export function actionZones(sections: LearnSection[]): ActionZone[] {
  const zones: ActionZone[] = [];
  for (const section of sections) {
    const match = section.title.match(ZONE_TITLE);
    if (!match) continue;
    const zone = match[1].toLowerCase() as ZoneId;
    if (zones.some((item) => item.zone === zone)) continue;
    zones.push({ zone, label: match[2].trim(), points: splitPoints(section.body), section });
  }
  // A single stray “red zone” heading is not an action guide.
  return zones.length >= 2 ? zones.sort((a, b) => ZONE_ORDER.indexOf(a.zone) - ZONE_ORDER.indexOf(b.zone)) : [];
}

export type BeFastSign = { letter: string; word: string; body: string; section: LearnSection };
const BEFAST: [string, string, string][] = [
  ["B", "Balance", "Balance"], ["E", "Eyes", "Eyes?"], ["F", "Face", "Face"],
  ["A", "Arms", "Arms?"], ["S", "Speech", "Speech"], ["T", "Time", "Time"],
];

/** All six published B.E. F.A.S.T. sections, or an empty list. */
export function beFastSigns(sections: LearnSection[]): BeFastSign[] {
  const signs: BeFastSign[] = [];
  for (const [letter, word, pattern] of BEFAST) {
    const title = new RegExp(`^\\s*(?:${letter}\\s*(?:[:—–\\-.·|]|is for)\\s*)?${pattern}\\b`, "i");
    const section = sections.find((item) => title.test(item.title));
    if (!section) return [];
    signs.push({ letter, word, body: section.body, section });
  }
  return signs;
}

/** Splits learning sections into special layouts and ordinary cards, without dropping any. */
export function learningLayout(sections: LearnSection[]) {
  const zones = actionZones(sections);
  const beFast = beFastSigns(sections);
  const used = new Set<LearnSection>([...zones.map((z) => z.section), ...beFast.map((s) => s.section)]);
  return { zones, beFast, cards: sections.filter((section) => !used.has(section)) };
}

export function featuredGuides(guides: GuideLike[]) {
  const withSections = guides.filter((guide) => Array.isArray(guide.sections));
  return {
    zones: withSections.find((guide) => actionZones(guide.sections!).length > 0),
    beFast: withSections.find((guide) => beFastSigns(guide.sections!).length === 6),
  };
}

/** Prompts in the forms parseLearningRequest already understands. */
export function assistantPromptsFor(topicLabel: string) {
  return [
    { label: "Explain in simple terms", prompt: "Explain " + topicLabel },
    { label: "Questions for my doctor", prompt: "What should I ask my doctor about " + topicLabel },
    { label: "Trusted resources", prompt: "Trusted resources for " + topicLabel },
  ];
}
