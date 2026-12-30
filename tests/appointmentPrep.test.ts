import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../src/screens/CareScreens.tsx", import.meta.url), "utf8");
const screen = source.slice(
  source.indexOf("export function AppointmentScreen()"),
  source.indexOf("export function TransitionScreen()"),
);

test("appointment prep picks the day and time by tapping, never by typing a format", () => {
  assert.match(screen, /<DayField/);
  assert.match(screen, /<TimeField/);
  assert.doesNotMatch(screen, /YYYY|HH:MM|24-hour/);
});

test("appointment prep never says sharing is off before it has checked", () => {
  assert.match(screen, /useState<boolean \| null>\(null\)/);
  assert.match(screen, /sharedWithFamily === null\s*\?\s*"Not checked yet"/);
});

test("a visit that has passed is not shown as the next one", () => {
  assert.match(screen, /visit\.date < today/);
  assert.match(screen, /That visit has passed/);
});

test("taking a question off the list asks first", () => {
  assert.match(screen, /await confirmAction\([\s\S]*?if \(!confirmed\) return;[\s\S]*?removeAppointmentQuestion/);
});
