import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const app = read("App.tsx");
const staffApp = app.slice(app.indexOf("function StaffWorkspaceTabs("), app.indexOf("function AuthGate("));

test("every page an admin screen opens exists on the staff side", () => {
  // Launch Center was once registered only for caregivers, so its button did nothing.
  const registered = new Set([...staffApp.matchAll(/name="(\w+)"/g)].map((match) => match[1]));
  const screens = ["StaffScreens", "StaffManagementScreen", "PilotAdminScreen", "PilotIntelligenceScreen", "AccessGovernanceAdminScreen", "LaunchCenterScreen", "StaffClinicalContentScreens"];
  assert.ok(readdirSync(new URL("../src/screens", import.meta.url)).length > 0);
  for (const name of screens) {
    const source = read("src/screens/" + name + ".tsx");
    for (const [, inside] of source.matchAll(/navigate\(([^)]*)\)/g)) {
      for (const [, route] of inside.matchAll(/(?:^|screen: |\? |: )"([A-Z]\w+)"/g)) assert.ok(registered.has(route), `${name} opens ${route}`);
    }
  }
});

test("each staff role sees only the tabs it can use", () => {
  assert.match(staffApp, /role === "admin" && <StaffTab\.Screen name="StaffPeople"/);
  assert.match(staffApp, /role !== "support" && <StaffTab\.Screen name="StaffGuides"/);
});

test("a caregiver follow-up counts as waiting even after staff replied once", () => {
  const staff = read("src/staff.ts");
  assert.match(staff, /latest\.get\(row\.id\)\?\.sender_type !== "staff"/);
  assert.match(read("src/screens/StaffScreens.tsx"), /filter\(\(item\) => item\.needsReply\)/);
});
