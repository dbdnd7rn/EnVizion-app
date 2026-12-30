import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(new URL("../src/screens/CareContactsScreen.tsx", import.meta.url), "utf8");

test("care contacts uses the shared care pieces, with one add button", () => {
  assert.match(page, /from "\.\.\/components\/CareKit"/);
  assert.equal((page.match(/onPress=\{openAdd\}/g) ?? []).length, 1);
  assert.doesNotMatch(page, /DirectoryCategoryTile|ACTIVE CARE PROFILE/);
});

test("deleting a care contact asks first", () => {
  assert.match(page, /await confirmAction\([\s\S]*?if \(!confirmed\) return;[\s\S]*?deleteCareContact/);
});

test("care contacts never calls an unloaded list empty", () => {
  assert.match(page, /if \(blocked\)/);
  assert.match(page, /\{!loaded \? \(\s*<Loading>/);
  assert.match(page, /serial !== request\.current/);
});
