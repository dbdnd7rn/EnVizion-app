import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  actionZones, areaConditions, beFastSigns, everydayTopics, learningLayout, learningParts, splitPoints, featuredGuides,
  learnCategories, learnCategory, assistantPromptsFor, categoryForGuide, conditionShortName,
} from "../src/learnPresentation.ts";
import { focusAreas } from "../src/conditionJourney.ts";
import { conditionTopics } from "../src/conditionReferences.ts";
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

test("featured guides only use published records supplied", () => {
  const guides = [
    { id: "copd", title: "Living with COPD", category: "Condition guide", sections: [s("Green zone"), s("Red zone")] },
    { id: "stroke", title: "Stroke", category: "Condition guide", sections: [s("Overview")] },
    { id: "rights", title: "Your voice matters", category: "Patient rights", sections: [] },
  ];
  assert.equal(featuredGuides(guides).zones?.id, "copd");
  assert.equal(featuredGuides(guides).beFast, undefined);
});

test("a guide is read one part at a time, in published order, with nothing lost", () => {
  const sections = [
    s("Overview"), s("Green zone"), s("Yellow zone"), s("Living well"), s("Red zone"),
    ...["Balance", "Eyes", "Face", "Arms", "Speech", "Time"].map((t) => s(t)), s("Resources"),
  ];
  const parts = learningParts(sections);
  assert.deepEqual(parts.map((part) => part.kind), ["section", "zones", "section", "beFast", "section"]);
  const seen = parts.flatMap((part) => part.kind === "section" ? [part.section]
    : part.kind === "zones" ? part.zones.map((zone) => zone.section) : part.signs.map((sign) => sign.section));
  assert.equal(seen.length, sections.length);
  assert.equal(new Set(seen).size, sections.length);
  assert.deepEqual(learningParts([]), []);
});

test("every condition in the brief is reachable from exactly one area", () => {
  const reachable = learnCategories.flatMap((category) => areaConditions([], conditionTopics, category).map((item) => item.id));
  assert.deepEqual([...reachable].sort(), ["alzheimers", "copd", "dementia", "diabetes", "dialysis", "heart", "kidney", "parkinsons", "renal-failure", "stroke", "tia"]);
  assert.deepEqual(areaConditions([], conditionTopics, learnCategory("neuro")!).map((item) => item.id), ["stroke", "tia", "dementia", "alzheimers", "parkinsons"]);
});

test("a published guide replaces its catalog topic and keeps its place in the list", () => {
  const guide = { id: "dementia", title: "Caring for someone with dementia", icon: "book-outline", readTime: "6 min", category: "Condition guide" };
  const items = areaConditions([guide], conditionTopics, learnCategory("neuro")!);
  assert.deepEqual(items.map((item) => item.id), ["stroke", "tia", "dementia", "alzheimers", "parkinsons"]);
  assert.equal(items[2].title, guide.title);
  const other = areaConditions([{ ...guide, id: "rights", category: "Patient rights" }], conditionTopics, learnCategory("neuro")!);
  assert.ok(!other.some((item) => item.id === "rights"));
});

test("assistant prompt chips use phrasings the learning parser accepts", () => {
  for (const label of ["COPD", "stroke", "dementia", "diabetes"]) {
    for (const item of assistantPromptsFor(label)) assert.ok(parseLearningRequest(item.prompt), item.prompt);
  }
});

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const main = read("src/screens/MainScreens.tsx");
const support = read("src/screens/SupportScreens.tsx");
const category = read("src/screens/LearnCategoryScreen.tsx");
const more = read("src/screens/LearnMoreScreen.tsx");
const app = read("App.tsx");
const library = main.slice(main.indexOf("export function LibraryScreen()"), main.indexOf("export function SupportScreen()"));
const guideScreen = support.slice(support.indexOf("export function GuideScreen("), support.indexOf("/** These guides"));

test("Learn asks one question per screen: area, then condition, then step", () => {
  assert.match(library, /learnCategories\.map\(category => tile\(/);
  assert.match(library, /n\.navigate\("LearnCategory", \{ focus: category\.id \}\)/);
  assert.match(library, /options\.length === 1\) n\.navigate\("Guide", \{ id: options\[0\]\.id \}\)/);
  assert.match(library, /n\.navigate\("LearnMore"\)/);
  assert.match(library, /<Brand height=\{40\} \/>/);
  assert.match(category, /await loadPublishedGuides\(\)/);
  assert.match(category, /areaConditions\(guides, conditionTopics, category\)/);
  assert.match(app, /themedScreen\(LearnCategoryScreen\)/);
  assert.match(app, /themedScreen\(LearnMoreScreen\)/);
});

test("choosing a condition shows its own drawing and what to do next, without leaving the page", () => {
  for (const area of learnCategories) {
    for (const item of areaConditions([], conditionTopics, area)) assert.ok(conditionShortName(item).length <= 14 || area.topicIds.length === 1, item.id);
  }
  assert.equal(conditionShortName({ id: "new-guide", title: "A new guide" }), "A new guide");
  assert.match(category, /<ConditionPicker conditions=\{conditions\} selectedId=\{selected\.id\}/);
  assert.match(category, /<OrganPanel id=\{selected\.id\}[^>]* detailed/);
  assert.match(category, /n\.navigate\("Guide", \{ id: selected\.id, step: "Learn" \}\)/);
  assert.match(category, /n\.navigate\("Guide", \{ id: selected\.id, step: "Track" \}\)/);
  assert.doesNotMatch(category, /title="Plan"|"CarePlan"/);
  assert.match(category, /n\.navigate\("Specialist", \{ index: category\.specialistIndex \}\)/);
  const art = read("src/components/ConditionArtwork.tsx");
  for (const id of [...learnCategory("neuro")!.topicIds, "renal-failure", "dialysis"]) assert.ok(art.includes('detail === "' + id + '"'), id);
});

test("the tab bar above Learn choices is the same as the main one", () => {
  const bar = read("src/components/MainTabBar.tsx");
  for (const tab of ["Home", "Toolkit", "Library", "Support"]) {
    assert.ok(bar.includes('name: "' + tab + '"'), tab);
    assert.ok(app.includes('name="' + tab + '"'), tab);
  }
  assert.match(app, /tabBarStyle: mainTabBarStyle\(dark\)/);
  assert.match(bar, /n\.popTo\("Main", \{ screen: tab\.name \}\)/);
  assert.match(category, /<MainTabBar active="Library" \/>/);
});

test("the guide moves Learn, Track, Finish as separate screens with emergency help on each", () => {
  assert.match(guideScreen, /learningParts\(learningSections\)/);
  assert.match(guideScreen, /<ActionZoneCards/);
  assert.match(guideScreen, /<BeFastLearning/);
  // navigate() to the same route only swaps params, which would break the back button between steps.
  assert.match(guideScreen, /n\.push\("Guide", \{ id: g\.id, step \}\)/);
  assert.match(support, /const guideStages = \["Learn","Track"\] as const/);
  assert.match(guideScreen, /Two short steps, one at a time/);
  assert.match(guideScreen, /total=\{guideStages.length\}/);
  assert.match(guideScreen, /Next step: Track[\s\S]*unsaved \? "Skip without saving" : "Finish"/);
  assert.match(guideScreen, /onPress=\{\(\) => n.popTo\("Main", \{ screen: "Library" \}\)\}/);
  assert.match(guideScreen, /!guideStages.some\(\(step\) => step === route.params.step\)/);
  assert.doesNotMatch(guideScreen, /Next step: Plan|stage === "Plan"|goTo\("Plan"\)|Three short steps|More planning tools/);
  assert.match(read("src/navigation.ts"), /step\?: "Learn" \| "Track";/);
  assert.equal((guideScreen.match(/<EmergencyLink /g) ?? []).length, 2);
});

test("everyday topics and support stay reachable under More topics", () => {
  assert.deepEqual(everydayTopics.map((topic) => topic.title), ["Medications", "Symptoms", "Home care", "Appointments"]);
  for (const route of ["Specialists", "DoctorVisitCompanion", "Resources", "Assistant"]) {
    assert.ok(more.includes('n.navigate("' + route + '")'), route);
  }
  for (const topic of everydayTopics) assert.ok(app.includes('name="' + topic.route + '"'), topic.route);
});

test("every font the app asks for is loaded", () => {
  const files = (readdirSync(new URL("../src", import.meta.url), { recursive: true }) as string[]).filter((file) => /\.tsx?$/.test(file));
  const used = new Set([app, ...files.map((file) => read("src/" + file))].flatMap((text) => text.match(/\b(?:DMSans|Lora)_\d{3}[A-Za-z]+(?:_Italic)?/g) ?? []));
  const loaded = app.slice(app.indexOf("useFonts({"), app.indexOf("})", app.indexOf("useFonts({")));
  assert.ok(used.size > 3);
  for (const font of used) assert.ok(loaded.includes(font), font + " is used but never loaded");
});
