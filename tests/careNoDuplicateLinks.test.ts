import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const app = read("App.tsx");

// Pages load separately, so the list of which file holds which page is in appScreens.ts.
const screens = read("src/appScreens.ts");
const loaders = new Map([...screens.matchAll(/const (\w+) = \(\) => import\("\.\/(screens\/\w+)"\)/g)].map((match) => [match[1], match[2]]));
const files = new Map<string, string>();
for (const [, name, path, loader] of screens.matchAll(/export const (\w+) = lazyScreen\((?:\(\) => import\("\.\/(screens\/\w+)"\)|(\w+)),/g)) {
  files.set(name, `src/${path ?? loaders.get(loader)}.tsx`);
}
const pages = new Map<string, string>();
for (const [, route, component] of app.matchAll(/name="(\w+)"\s+component=\{themedScreen\((\w+)\)\}/g)) {
  const file = files.get(component);
  if (file && !pages.has(route)) pages.set(route, file);
}

function opens(route: string) {
  return new Set([...read(pages.get(route)!).matchAll(/navigate\(\s*"(\w+)"/g)].map((match) => match[1]));
}

// Each of these had a button for a tool that already has its own place in Care.
const repeats: Record<string, string[]> = {
  CareAnalytics: ["CareShiftBoard"],
  CareCalendar: ["Notifications"],
  CareCoordinationInbox: ["CareCalendar"],
  CareCoverageRequests: ["CareSchedule", "CareContinuity", "CoverageInsights"],
  CareCoverageRequirements: ["SmartCoveragePlanner"],
  CareSchedule: ["CareShiftBoard"],
  CareShiftBoard: ["CareAnalytics"],
  CareTasks: ["CareShiftBoard"],
  SmartCoveragePlanner: ["WeeklyCoveragePlan", "CareSchedule"],
  WeeklyCoveragePlan: ["CareSchedule", "SmartCoveragePlanner"],
  CoverageForecast: ["WeeklyCoveragePlan", "NotificationSettings"],
  CoverageInsights: ["WeeklyCoveragePlan", "CareCoverageRequests", "CoverageForecast"],
  CarePlan: ["Medications", "Appointments"],
  Transition: ["Medications", "CarePlan", "CareDocuments", "CareContacts"],
  Summary: ["CarePacket"],
  Insights: ["Appointments", "Transition"],
  OnShiftCaregiver: ["CareTasks"],
};

test("care pages do not repeat tools that have their own place", () => {
  for (const [route, targets] of Object.entries(repeats)) {
    assert.ok(pages.has(route), `${route} is a page`);
    const found = opens(route);
    for (const target of targets) assert.ok(!found.has(target), `${route} should not open ${target}`);
  }
});

test("every care page can still be opened from the Care tab", () => {
  const main = read("src/screens/MainScreens.tsx");
  const care = main.slice(main.indexOf("export function ToolkitScreen()"), main.indexOf("function LearnHeroGraphic()"));
  // Tools marked `inside` are not listed, so they must be reached through the page that holds them.
  const listed = [...care.matchAll(/\{\s*title: "[^"]+",(?:(?!onPress)[\s\S])*?onPress: \(\) => n\.navigate\("(\w+)"/g)]
    .filter((match) => !/\binside: /.test(match[0]))
    .map((match) => match[1]);
  const reached = new Set(listed);
  const queue = [...reached];
  while (queue.length) {
    const route = queue.pop()!;
    if (!pages.has(route)) continue;
    for (const next of opens(route)) if (!reached.has(next)) { reached.add(next); queue.push(next); }
  }
  for (const route of [
    "CarePlan", "Medications", "Appointments", "DoctorVisitCompanion", "CareContacts", "Emergency",
    "CareShiftBoard", "OnShiftCaregiver", "CareTasks", "CareCalendar", "CareSchedule", "CareTeam",
    "CareTeamChat", "FamilyCommunication", "CareContinuity", "CareCoordinationInbox",
    "CareCoverageRequirements", "WeeklyCoveragePlan", "SmartCoveragePlanner", "CareCoverageRequests",
    "CareAnalytics", "CareCommunicationLog", "CoverageForecast", "CoverageInsights",
    "CareDocuments", "CarePacket", "Transition", "Summary", "Insights",
  ]) assert.ok(reached.has(route), `${route} can be reached`);
});
