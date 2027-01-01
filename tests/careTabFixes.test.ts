import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCarePlanTime } from "../src/carePlanHelpers.ts";
import { buildCareTimeline } from "../src/insights.ts";
import { medicationLines } from "../src/medications.ts";
import { buildOnShiftActivityTimeline } from "../src/onShiftActivityHelpers.ts";
import { handoffMedicationActivity } from "../src/shiftBriefingHelpers.ts";

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const medication = { id: "m1", name: "Lisinopril", instructions: "With water", time: "8:00 AM" };
const skipped = { id: "r1", medication, recordedAt: "2027-01-01T08:00:00.000Z", notTaken: true as const };

test("the database allows every medicine outcome the app can send", () => {
  const outcomes = read("src/medicationManagement.ts").match(/type MedicationOutcome = ([^;]+);/)![1]
    .split("|").map((value) => value.trim().replaceAll('"', ""));
  const rule = read("supabase/migrations/20270101025000_medication_record_outcomes.sql");
  for (const outcome of [...outcomes, "corrected"]) assert.ok(rule.includes(`'${outcome}'`), outcome);
});

test("a dose recorded as not taken is never described as taken", () => {
  assert.equal(buildCareTimeline([], [skipped])[0].subtitle, "Medication entry recorded as not taken");
  const lines = medicationLines([medication], [skipped]).join("\n");
  assert.match(lines, /Recorded as not taken/);
  assert.doesNotMatch(lines, /Recorded as taken/);
  assert.equal(handoffMedicationActivity([skipped], "2027-01-01T00:00:00.000Z")[0].notTaken, true);
  const shift = buildOnShiftActivityTimeline({
    session: { id: "s1", startedAt: "2027-01-01T07:00:00.000Z" },
    notes: [], taskCompletions: [], tasks: [], communications: [], medicationRecords: [skipped],
  });
  assert.ok(shift.some((item) => item.title === "Lisinopril not taken"));
});

test("both loaders read the outcome of each dose", () => {
  for (const file of ["src/backend.ts", "src/shiftBoard.ts"]) {
    assert.match(read(file), /medication_id, status, recorded_at, corrected_at/);
    assert.match(read(file), /row\.status === "not_taken"/);
  }
});

test("routine times are understood or refused, never guessed", () => {
  for (const [typed, saved] of [["", ""], ["18:30", "18:30"], ["8:05", "08:05"], ["6pm", "18:00"],
    ["6:30 PM", "18:30"], ["6:30 a.m.", "06:30"], ["12 am", "00:00"], ["12pm", "12:00"]]) {
    assert.equal(parseCarePlanTime(typed), saved, typed);
  }
  for (const typed of ["6", "25:00", "18:75", "13pm", "0am", "after lunch"]) {
    assert.equal(parseCarePlanTime(typed), null, typed);
  }
});

test("Hospital to home leaves the back button to the page header", () => {
  assert.doesNotMatch(read("src/screens/HospitalToHomeScreen.tsx"), /accessibilityLabel="Go back"/);
});
