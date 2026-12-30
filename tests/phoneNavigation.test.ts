import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hidesPhoneNavigation } from "../src/phoneNavigation.ts";

const source = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const app = source("App.tsx");

test("every tab in every role hides the phone's buttons, so there is only one bar", () => {
  const tabs = [...app.matchAll(/<(?:Tab|StaffTab)\.Screen\s+name="(\w+)"/g)].map((match) => match[1]);
  assert.equal(tabs.length, 17);
  for (const tab of tabs) assert.equal(hidesPhoneNavigation(tab, false), true, tab);
});

test("the opening and sign-in pages, chats and lessons are full screen", () => {
  assert.equal(hidesPhoneNavigation(null, false), true);
  for (const page of ["Assistant", "CareTeamChat", "Guide", "LearnCategory", "Onboarding"]) {
    assert.equal(hidesPhoneNavigation(page, false), true, page);
  }
});

test("Emergency, forms and settings keep the phone's buttons", () => {
  for (const page of ["Emergency", "Medications", "Tracker", "CareCalendar", "Plans", "Accessibility", "PrivacyData"]) {
    assert.equal(hidesPhoneNavigation(page, false), false, page);
  }
});

test("a screen reader keeps the phone's buttons everywhere", () => {
  for (const page of [null, "Home", "Assistant"]) assert.equal(hidesPhoneNavigation(page, true), false);
});

test("both navigators report their page, and the app starts with the bar already hidden", () => {
  assert.equal((app.match(/<NavigationContainer[^>]*\{\.\.\.phoneNavigation\}/g) ?? []).length, 2);
  assert.match(app, /<PhoneNavigationBar dark=\{dark\} \/>/);
  const plugin = JSON.parse(source("app.json")).expo.plugins
    .find((entry: unknown) => Array.isArray(entry) && entry[0] === "expo-navigation-bar");
  assert.equal(plugin[1].hidden, true);
});
