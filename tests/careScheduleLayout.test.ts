import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const screen = readFileSync(new URL("../src/screens/CareScheduleScreen.tsx", import.meta.url), "utf8");

test("the schedule keeps shifts, free times and swaps one tap away", () => {
  for (const view of ["shifts", "times", "swaps"]) {
    assert.ok(screen.includes(`value: "${view}"`), view);
  }
  assert.match(screen, /<WeekStrip/);
  assert.match(screen, /Add a shift/);
  assert.match(screen, /Past shifts/);
});

test("shift and free time forms use tap pickers, never typed dates or time zones", () => {
  assert.match(screen, /<PeriodFields/);
  assert.match(screen, /<WeekdayChoices/);
  assert.match(screen, /<TimeField/);
  assert.doesNotMatch(screen, /YYYY-MM-DD|HH:MM|IANA/);
});

test("scheduling, live data, permissions and real attendance actions are preserved", () => {
  for (const token of [
    "loadCareSchedule", "loadCareTeam", "loadCareTasks", "loadShiftAttendance",
    "actualCoverageNow", "uncoveredUpcomingTasks", "upcomingScheduledShifts",
    "createCareShift", "cancelCareShift", "startShiftAttendance", "endShiftAttendance",
    "createCaregiverAvailabilityRule", "deleteCaregiverAvailabilityRule",
    "createCaregiverAvailability", "deleteCaregiverAvailability",
    "requestCareShiftSwap", "respondToCareShiftSwap",
    "state.accessRole === \"viewer\"", "state.accessRole === \"patient\"",
  ]) assert.ok(screen.includes(token), token);
  assert.match(screen, /coverageGaps\.length/);
  assert.match(screen, /recurringAvailability\.length/);
  assert.match(screen, /futureAvailability\.length/);
});

test("advanced coordination navigation is discoverable without duplicate primary buttons", () => {
  for (const link of [
    "CareShiftBoard", "CareAnalytics", "CareCoverageRequirements",
    "WeeklyCoveragePlan", "SmartCoveragePlanner", "CareCoverageRequests",
  ]) assert.ok(screen.includes(`n.navigate("${link}")`), link);
  assert.match(screen, /More planning tools/);
});
