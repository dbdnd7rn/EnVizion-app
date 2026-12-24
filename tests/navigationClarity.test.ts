import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const main = readFileSync(new URL("../src/screens/MainScreens.tsx", import.meta.url), "utf8");
const profile = readFileSync(new URL("../src/screens/ProfileDashboardScreen.tsx", import.meta.url), "utf8");
const app = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
const learnMore = readFileSync(new URL("../src/screens/LearnMoreScreen.tsx", import.meta.url), "utf8");
const careTeam = readFileSync(new URL("../src/screens/CareTeamScreen.tsx", import.meta.url), "utf8");

function section(start: string, end: string) {
  const from = main.indexOf(start);
  const to = main.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from, `Could not find ${start}`);
  return main.slice(from, to);
}

const home = section("export function HomeScreen()", "export function ToolkitScreen()");
const care = section("export function ToolkitScreen()", "function LearnHeroGraphic()");
const learn = section("export function LibraryScreen()", "export function SupportScreen()");
const support = main.slice(main.indexOf("export function SupportScreen()"));

test("Account contains settings, not a second care-tool directory", () => {
  assert.match(profile, /Account & preferences/);
  assert.doesNotMatch(profile, /navigationItems\.map/);
  assert.doesNotMatch(profile, /route: "CareTeam"/);
  assert.doesNotMatch(profile, /route: "CareTasks"/);
  assert.doesNotMatch(profile, /route: "CareCoordinationInbox"/);
});

test("Care directory has one canonical entry per care feature", () => {
  const required = [
    "CareTeam", "CarePlan", "Medications", "CareCalendar",
    "CareTasks", "CareSchedule", "CareContacts",
    "CareCoordinationInbox", "Transition",
  ];
  for (const route of required) {
    const matches = care.match(new RegExp('onPress: \\(\\) => n\\.navigate\\("' + route + '"', "g")) ?? [];
    assert.equal(matches.length, 1, `${route} should have one directory entry`);
  }
});

test("Care tab does not repeat category links in suggested or quick lists", () => {
  assert.doesNotMatch(care, /personalizedItems\.map/);
  assert.doesNotMatch(care, /title="Today"\s+subtitle="Tasks & handoffs"/);
  assert.match(care, /findCareTools/);
  assert.match(care, /<ToolGroup/);
  assert.match(care, /scope === "pinned"/);
});

test("Care directory opens four categories with real tool counts and a way back", () => {
  const categories = [...care.matchAll(/title: "([^"]+)",\s+blurb: "/g)].map((match) => match[1]);
  assert.deepEqual(categories, ["Daily care", "Plan & prepare", "Care team", "Documents"]);
  assert.match(care, /<CareCategoryGrid/);
  assert.match(care, /count: items\.filter\(\(item\) => !item\.inside\)\.length/);
  assert.match(care, /onBack=\{\(\) => setOpenCategory\(null\)\}/);
  assert.equal((care.match(/accessibilityLabel="Emergency and warning signs"/g) ?? []).length, 1);
  assert.doesNotMatch(care, /All care tools/);

  const documents = care.slice(care.indexOf('title: "Documents"'));
  for (const route of ["CareDocuments", "CarePacket", "Transition"]) {
    assert.ok(documents.includes(`n.navigate("${route}")`), `${route} belongs in Documents`);
  }
});

test("educational navigation has a single home under Learn", () => {
  assert.doesNotMatch(care, /n\.navigate\("Specialists"\)/);
  assert.doesNotMatch(learn, /n\.navigate\("Specialists"\)/);
  assert.match(learn, /n\.navigate\("LearnMore"\)/);
  assert.match(learnMore, /n\.navigate\("Specialists"\)/);
  assert.doesNotMatch(learn, /Medication basics/);
  assert.match(learn, /popular\.map\(\(guide/);
});

test("Support no longer duplicates clinical care tools", () => {
  assert.doesNotMatch(support, /n\.navigate\("Transition"\)/);
  assert.doesNotMatch(support, /n\.navigate\("Specialists"\)/);
  assert.match(support, /n\.navigate\("Assistant"\)/);
  assert.match(support, /n\.navigate\("Coaching"\)/);
  assert.match(support, /n\.navigate\("Wellness"\)/);
});

test("Support check-in leads to real destinations and makes no live-availability claim", () => {
  for (const route of ["Handoff", "TeamConversation"]) {
    assert.ok(support.includes(`n.navigate("${route}")`), `${route} is reachable from Support`);
  }
  assert.equal((support.match(/n\.navigate\("Assistant"\)/g) ?? []).length, 1);
  // The check-in always leads to the Assistant; the advocate has one button, in the card below it.
  assert.match(support, />Talk to EnVizion Virtual Assistant</);
  assert.equal((support.match(/n\.navigate\("Handoff"\)/g) ?? []).length, 1);
  assert.doesNotMatch(support, /online now/i);
});

test("Home has contextual shortcuts without re-listing care and support", () => {
  assert.doesNotMatch(home, /n\.navigate\("Assistant"\)/);
  assert.doesNotMatch(home, /n\.navigate\("DoctorVisitCompanion"\)/);
  assert.doesNotMatch(home, /title="Family coordination"/);
  assert.match(home, /\{logged && \(/);
  assert.match(home, /\{!logged && \(/);
  assert.match(home, /n\.navigate\("Main", \{ screen: "Toolkit" \}\)/);
});

test("custom Care Plan header and Care Team expose a single back/profile route", () => {
  assert.match(app, /options=\{\{ title: "Daily care plan", headerShown: false \}\}/);
  assert.equal((careTeam.match(/n\.navigate\("Profile"\)/g) ?? []).length, 1);
});

test("Care team lists eight tools and every other one opens from the tool that holds it", () => {
  const team = care.slice(care.indexOf('title: "Care team",\n      blurb'), care.indexOf('title: "Documents",\n      blurb'));
  const tools = [...team.matchAll(/label: "([^"]+)",\s+(section|inside): "([^"]+)"[\s\S]*?navigate\("([^"]+)"\)/g)]
    .map(([, label, kind, place, route]) => ({ label, kind, place, route }));
  const listed = tools.filter((tool) => tool.kind === "section");
  const tucked = tools.filter((tool) => tool.kind === "inside");
  assert.deepEqual(listed.map((tool) => tool.label), [
    "Today’s shifts", "My shift", "Care tasks", "Care calendar",
    "Schedule", "Care team", "Team chat", "Family updates",
  ]);
  assert.equal(tucked.length, 8);
  for (const tool of tucked) {
    const holder = listed.find((item) => item.label === tool.place);
    assert.ok(holder, `${tool.place} is on the list`);
    const page = readFileSync(new URL(`../src/screens/${holder.route}Screen.tsx`, import.meta.url), "utf8");
    assert.ok(page.includes(`n.navigate("${tool.route}")`), `${tool.place} opens ${tool.label}`);
  }
});
