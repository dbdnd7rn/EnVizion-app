import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (file: string) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const main = read("src/screens/MainScreens.tsx");
const support = read("src/screens/SupportScreens.tsx");
const library = main.slice(main.indexOf("export function LibraryScreen()"), main.indexOf("export function SupportScreen()"));
const guide = support.slice(support.indexOf("export function GuideScreen("), support.indexOf("export function CoachingScreen("));
test("learning screens use published records rather than static draft content", () => {
  assert.match(library, /await loadPublishedGuides\(\)/);
  assert.match(guide, /loadPublishedGuide\(route.params.id\)/);
  assert.match(guide, /This guide is not published yet/);
  assert.match(library, /conditions\.map\(guideTile\)/);
  assert.match(library, /<ConditionArtwork/);
  assert.match(guide, /<OrganPanel/);
  assert.match(read("src/components/LearnSteps.tsx"), /<ConditionArtwork/);
});
test("Learn and each guide expose the existing assistant and references", () => {
  for (const screen of [library, guide]) assert.match(screen, /n\.navigate\("Assistant"(?:,|\))/);
  for (const screen of [read("src/screens/LearnMoreScreen.tsx"), guide]) assert.match(screen, /n\.navigate\("Resources"\)/);
  assert.match(read("src/screens/LearnMoreScreen.tsx"), /n\.navigate\("DoctorVisitCompanion"\)/);
  assert.doesNotMatch(guide, /n\.navigate\("DoctorVisitCompanion"|Questions to ask your healthcare provider|More planning tools/);
  assert.match(guide, /questionSections\.map/);
  assert.match(guide, /openReference\(sourceUrl\)/);
  assert.match(guide, /setSavedResource\(g.id, nextSaved\)/);
  assert.match(guide, /printResource\(/);
});
