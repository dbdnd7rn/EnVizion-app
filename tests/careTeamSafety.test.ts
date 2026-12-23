import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const screen = (name: string) =>
  readFileSync(new URL(`../src/screens/${name}Screen.tsx`, import.meta.url), "utf8");

test("serious one-tap changes ask for confirmation before they are sent", () => {
  const actions: Array<[string, string]> = [
    ["CareTeam", "await revokeCareTeamAccess("],
    ["CareTeam", "await updateCareTeamRole("],
    ["CareTasks", "await cancelCareTask("],
    ["CareSchedule", "await cancelCareShift("],
    ["CareSchedule", "await deleteCaregiverAvailability("],
    ["CareSchedule", "await deleteCaregiverAvailabilityRule("],
    ["CareCoverageRequests", "await cancelCareCoverageRequest("],
    ["CareCoverageRequirements", "await deleteCareCoverageRequirement("],
    ["FamilyCommunication", "await deleteFamilyUpdate("],
    ["CareTeamChat", "await chatDelete("],
  ];
  for (const [name, call] of actions) {
    const source = screen(name);
    const at = source.indexOf(call);
    assert.ok(at > 0, `${name} should still call ${call}`);
    assert.match(
      source.slice(Math.max(0, at - 900), at),
      /await confirmAction\([\s\S]*if \(!confirmed\) return;/,
      `${name}: ${call} must be confirmed first`,
    );
  }
});

test("care screens never show empty results as good news after a failed load", () => {
  for (const name of [
    "CareTeam", "CareShiftBoard", "OnShiftCaregiver", "CareContinuity", "CareCoverageRequirements",
    "WeeklyCoveragePlan", "SmartCoveragePlanner", "CareCoverageRequests", "CareSchedule",
    "CareCoordinationInbox", "CareTasks", "CareCalendar", "FamilyCommunication", "CareCommunicationLog",
  ]) {
    const source = screen(name);
    assert.match(source, /markFailed\(\);/, name);
    assert.match(source, /if \(blocked\) \{\s*return \(\s*<LoadFailed/, name);
    assert.match(source, /\{stale && <StaleNotice/, name);
  }
});
