import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  actionZones, beFastSigns, learningLayout, splitPoints, featuredGuides,
  guideCountByCategory, learnCategories, assistantPromptsFor, categoryForGuide,
} from "../src/learnPresentation.ts";
import { focusAreas } from "../src/conditionJourney.ts";
import { specialists } from "../src/content.ts";
import { parseLearningRequest } from "../src/assistant/conditionLearning.ts";

const s = (title: string, body = "Published wording.") => ({ title, body });

test("every focus area has one Learn category with a real specialist", () => {
  assert.deepEqual(learnCategories.map((c) => c.id).sort(), focusAreas.map((a) => a.id).sort());
  const roles: Record<string, string> = { neuro: "Neurology", heart: "Cardiology", lung: "Pulmonology", kidney: "Nephrology", diabetes: "Endocrinology" };
  for (const category of learnCategories) assert.equal(specialists[category.specialistIndex][0], roles[category.id]);
  assert.equal(categoryForGuide({ id: "copd", title: "Living with COPD" })?.id, "lung");
});

test("action zones come only from published zone sections, in safe order", () => {
  const zones = actionZones([s("Red zone — Emergency", "Line one\nLine two"), s("Overview"), s("Green zone: Doing well")]);
  assert.deepEqual(zones.map((z) => z.zone), ["green", "red"]);
  assert.equal(zones[0].label, "Doing well");
  assert.deepEqual(zones[1].points, ["Line one", "Line two"]);
  assert.deepEqual(actionZones([s("Red zone"), s("Overview")]), [], "a single zone is not a guide");
  assert.deepEqual(actionZones([s("Ozone safety"), s("Zones of care")]), []);
});

test("B.E. F.A.S.T. needs all six published signs", () => {
  const six = ["B — Balance", "E — Eyes", "F: Face", "A - Arms", "S is for Speech", "Time"].map((t) => s(t));
  assert.deepEqual(beFastSigns(six).map((x) => x.letter).join(""), "BEFAST");
  assert.deepEqual(beFastSigns(six.slice(0, 5)), []);
});

test("layout keeps every published section exactly once", () => {
  const sections = [s("Overview"), s("Green zone"), s("Yellow zone"), s("Questions to ask")];
  const layout = learningLayout(sections);
  assert.equal(layout.zones.length, 2);
  assert.deepEqual(layout.cards.map((c) => c.title), ["Overview", "Questions to ask"]);
  assert.deepEqual(splitPoints("• One\n- Two\n\nThree"), ["One", "Two", "Three"]);
});

test("featured guides and counts only use published records supplied", () => {
  const guides = [
    { id: "copd", title: "Living with COPD", category: "Condition guide", sections: [s("Green zone"), s("Red zone")] },
    { id: "stroke", title: "Stroke", category: "Condition guide", sections: [s("Overview")] },
    { id: "rights", title: "Your voice matters", category: "Patient rights", sections: [] },
  ];
  assert.equal(featuredGuides(guides).zones?.id, "copd");
  assert.equal(featuredGuides(guides).beFast, undefined);
  assert.deepEqual(guideCountByCategory(guides), { lung: 1, neuro: 1 });
});

test("assistant prompt chips use phrasings the learning parser accepts", () => {
  for (const label of ["COPD", "stroke", "dementia", "diabetes"]) {
    for (const item of assistantPromptsFor(label)) assert.ok(parseLearningRequest(item.prompt), item.prompt);
  }
});

test("Learn screens render published records through the new layout", () => {
  const main = readFileSync(new URL("../src/screens/MainScreens.tsx", import.meta.url), "utf8");
  const support = readFileSync(new URL("../src/screens/SupportScreens.tsx", import.meta.url), "utf8");
  const category = readFileSync(new URL("../src/screens/LearnCategoryScreen.tsx", import.meta.url), "utf8");
  const app = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
  const library = main.slice(main.indexOf("export function LibraryScreen()"), main.indexOf("export function SupportScreen()"));
  const guide = support.slice(support.indexOf("export function GuideScreen("), support.indexOf("/** These guides"));
  assert.match(library, /n\.navigate\("LearnCategory", \{ focus: category\.id \}\)/);
  assert.match(library, /<Brand height=\{40\} \/>/);
  assert.match(library, /accessibilityRole="tablist" accessibilityLabel="What would you like to focus on\?"/);
  assert.match(guide, /learningLayout\(learningSections\)/);
  assert.match(guide, /<ActionZoneCards/);
  assert.match(guide, /<BeFastLearning/);
  assert.match(category, /await loadPublishedGuides\(\)/);
  assert.match(category, /matchesFocus\(guide, \[focus\]\)/);
  assert.match(app, /name="LearnCategory"/);
  assert.match(app, /themedScreen\(LearnCategoryScreen\)/);
});
