import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
const staff = readFileSync(new URL("../src/screens/StaffScreens.tsx", import.meta.url), "utf8");
const screenStart = app.indexOf("function StaffSignedInApp(");
const screenEnd = app.indexOf("function AuthGate(", screenStart);
const staffStack = app.slice(screenStart, screenEnd);

test("staff workspace provides profile-photo context before rendering avatar", () => {
  assert.ok(screenStart >= 0 && screenEnd > screenStart, "staff app exists");
  assert.match(staff, /<ProfileAvatar\b/);
  assert.match(staffStack, /<ProfileAvatarProvider>/);
  assert.match(staffStack, /<\/ProfileAvatarProvider>/);
  assert.ok(
    staffStack.indexOf("<ProfileAvatarProvider>") <
    staffStack.indexOf("<StaffStack.Navigator"),
    "provider must wrap all staff screens",
  );
});

test("staff render failures show recovery actions rather than white screen", () => {
  assert.match(app, /class StaffWorkspaceErrorBoundary extends React\.Component/);
  assert.match(staffStack, /<StaffWorkspaceErrorBoundary /);
  assert.match(app, /The staff workspace couldn't open/);
  assert.match(app, /Try opening again/);
  assert.match(app, /Sign out of staff workspace/);
});

test("staff can open their notifications without a care profile", () => {
  const screen = readFileSync(new URL("../src/screens/NotificationsScreen.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(screen, /\buseCare\(\)/);
  assert.match(screen, /useCareIfOpen\(\)/);
  // Every other page in the staff workspace must also do without the care profile.
  const staff = app.slice(app.indexOf("<StaffStack.Navigator"), app.indexOf("</StaffStack.Navigator>"));
  const files = readFileSync(new URL("../src/appScreens.ts", import.meta.url), "utf8");
  const loaders = new Map([...files.matchAll(/const (\w+) = \(\) => import\("\.\/(screens\/\w+)"\)/g)].map((match) => [match[1], match[2]]));
  const pages = [...staff.matchAll(/themedScreen\((\w+)\)/g)].map((match) => match[1]).filter((name) => name !== "StaffWorkspaceTabs");
  assert.ok(pages.length > 10);
  for (const page of pages) {
    const found = new RegExp(`export const ${page} = lazyScreen\\((?:\\(\\) => import\\("\\.\\/(screens\\/\\w+)"\\)|(\\w+)),`).exec(files);
    const file = found?.[1] ?? loaders.get(found?.[2] ?? "");
    assert.ok(file, page);
    assert.doesNotMatch(readFileSync(new URL(`../src/${file}.tsx`, import.meta.url), "utf8"), /\buseCare\(\)/, page);
  }
});
