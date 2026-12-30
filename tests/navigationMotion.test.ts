import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tabIndicatorLayout } from "../src/tabIndicatorLayout.ts";

const source = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const app = source("App.tsx");
const motion = source("src/navigationMotion.tsx");

test("the bottom marker centers on every tab using the actual bar width", () => {
  for (const width of [320, 375, 390, 480]) {
    const mark = tabIndicatorLayout(width, 4, 0, undefined, 34)!;
    for (let index = 0; index < 4; index++) {
      assert.equal(mark.start + mark.stride * index + mark.width / 2, width * (index + 0.5) / 4);
    }
  }
});

test("segmented controls respect gaps, single-option staff access and hidden screens", () => {
  assert.deepEqual(tabIndicatorLayout(302, 3, 4), { start: 0, width: 98, stride: 102 });
  assert.deepEqual(tabIndicatorLayout(302, 1, 4), { start: 0, width: 302, stride: 0 });
  assert.equal(tabIndicatorLayout(0, 4), null);
  assert.equal(tabIndicatorLayout(320, 0), null);
});

test("the Learn ring follows evenly spaced icons including on small phones", () => {
  assert.deepEqual(tabIndicatorLayout(350, 5, 0, 62, 56), { start: 3, width: 56, stride: 72 });
  assert.deepEqual(tabIndicatorLayout(280, 5, 0, 62, 56), { start: 0, width: 56, stride: 56 });
});

test("both stacks and all four tab bars use their respective transitions", () => {
  assert.equal((app.match(/\.\.\.stackMotion/g) ?? []).length, 2);
  assert.equal((app.match(/\.\.\.motion,/g) ?? []).length, 4);
  assert.match(motion, /state\.routes\[state\.index\]\.key/);
  assert.match(motion, /useIsFocused\(\)/);
  assert.match(motion, /animation: reduced \? "none" : "fade"/);
  assert.doesNotMatch(motion, /"shift"|translateY/);
  assert.match(motion, /tabBarBackground: .*<BottomIndicator/);
  assert.match(motion, /if \(!active \|\| reduced \|\| !changed\)/);
  assert.match(motion, /if \(reduced \|\| !measured\)/);
});

test("inline tab controls and panels use the same movement and fade helpers", () => {
  assert.match(source("src/components/CareKit.tsx"), /<TabIndicator/);
  assert.match(source("src/screens/CareShiftBoardScreen.tsx"), /<Segments/);
  for (const name of ["FamilyExperience"]) {
    const screen = source("src/screens/" + name + ".tsx");
    assert.match(screen, /<TabIndicator /, name);
    assert.match(screen, /<TabPanel value=/, name);
  }
  assert.match(source("src/components/AdminGlassUi.tsx"), /<TabIndicator /);
  assert.match(source("src/components/AdminCalm.tsx"), /<TabIndicator /);
  assert.match(source("src/screens/StaffScreens.tsx"), /<TabPanel value=/);
  for (const name of ["PilotAdminScreen", "NotificationSettingsScreen"]) {
    assert.match(source("src/screens/" + name + ".tsx"), /<TabPanel value=\{tab\}/, name);
  }
  // Learn steps are separate screens, so only the parts inside one step fade in place.
  assert.match(source("src/screens/SupportScreens.tsx"), /<TabPanel value=\{current\}>/);
  const signs = source("src/components/LearnBlocks.tsx");
  assert.match(signs, /<TabIndicator /);
  assert.match(signs, /<TabPanel value=\{index\}/);
});
