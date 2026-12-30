import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { feedbackTopic } from "../src/pilotFeedbackHelpers.ts";

const family = readFileSync(new URL("../src/screens/FamilyExperience.tsx", import.meta.url), "utf8");
const profile = readFileSync(new URL("../src/screens/FamilyProfileScreen.tsx", import.meta.url), "utf8");
const app = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
const navigation = readFileSync(new URL("../src/navigation.ts", import.meta.url), "utf8");
const avatar = readFileSync(new URL("../src/profileAvatar.tsx", import.meta.url), "utf8");

test("the family home avatar opens profile rather than signing out", () => {
  const home = family.slice(family.indexOf("export function FamilyHomeScreen"), family.indexOf("function FamilyReportCard"));
  assert.match(home, /accessibilityLabel="Open your family profile"/);
  assert.match(home, /onPress=\{\(\)=>n\.navigate\("FamilyProfile"\)\}/);
  assert.doesNotMatch(home, /signOut\(/);
});

test("family navigation keeps personal settings in its own restricted stack branch", () => {
  assert.match(navigation, /FamilyProfile: undefined/);
  const branch = app.slice(app.indexOf('state.accessRole === "patient" ? (', app.indexOf('function SignedInNavigation')), app.indexOf("</Stack.Navigator>", app.indexOf('function SignedInNavigation')));
  assert.match(branch, /name="FamilyProfile"/);
  assert.match(branch, /name="PrivacyData"/);
  assert.match(branch, /name="Accessibility"/);
  assert.match(branch, /name="NotificationSettings"/);
  assert.match(branch, /name="PilotFeedback"/);
  assert.doesNotMatch(branch, /name="CarePlan"/);
  assert.doesNotMatch(branch, /name="Medications"/);
});

test("family profile reuses the secure avatar store and offers personal settings", () => {
  assert.match(profile, /useProfileAvatar/);
  assert.match(profile, /<ProfileAvatar/);
  assert.match(profile, /pickAndUpload\(/);
  assert.match(profile, /remove\(\)/);
  assert.match(profile, /Family Member/);
  assert.match(profile, /user\?\.email/);
  for (const item of ["Account, privacy & data", "Accessibility & display", "Notification preferences", "Send feedback", "Sign out"]) {
    assert.ok(profile.includes(item), item);
  }
  assert.match(avatar, /storage\.from\(BUCKET\)\.upload/);
  assert.match(avatar, /\.upsert\(\{ id: userId, avatar_url: nextPath \}/);
  assert.doesNotMatch(profile, /CareTeamScreen|CarePlanScreen|MedicationManagementScreen/);
});

test("pilot validation is reachable by all four roles without adding private tools to family accounts", () => {
  const patient = readFileSync(new URL("../src/screens/PatientExperience.tsx", import.meta.url), "utf8");
  const staff = readFileSync(new URL("../src/screens/ProfileDashboardScreen.tsx", import.meta.url), "utf8");
  const [caregiver, restricted] = app.split('state.accessRole === "patient" ? (');
  const [recipient, family] = restricted.split("</Stack.Navigator>")[0].split(") : (");
  for (const branch of [caregiver,recipient,family]) {
    assert.match(branch, /name="LaunchValidation"/);
    assert.match(branch, /name="PilotFeedback"/);
  }
  for (const page of [patient,profile,staff]) {
    assert.match(page,/useActivePilot\(\)/);
    assert.match(page,/"LaunchValidation"/);
  }
  assert.match(recipient,/name="CareDocuments"/);
  assert.match(recipient,/name="Emergency"/);
  assert.doesNotMatch(family,/name="(CarePacket|CareDocuments|Emergency)"/);
});

test("every family member can send feedback, while pilot checks stay with active pilot members", () => {
  const start = profile.indexOf("const settings = [");
  const settings = profile.slice(start, profile.indexOf("return (", start));
  const pilotOnly = settings.slice(settings.indexOf("...(activePilot ?"), settings.indexOf("as const : [])"));
  assert.match(pilotOnly, /"LaunchValidation"/);
  assert.doesNotMatch(pilotOnly, /"PilotFeedback"/);
  assert.match(settings, /title: "Send feedback"[\s\S]*route: "PilotFeedback"/);

  const form = readFileSync(new URL("../src/screens/PilotFeedbackScreen.tsx", import.meta.url), "utf8");
  assert.match(form, /const family = state\.accessRole === "viewer"/);
  assert.match(form, /const eligible = inPilot \|\| \(family && \(consent !== null \|\| consentError\)\)/);
});

test("family feedback reaches the team Inbox, and testers' feedback stays where staff look for it", () => {
  for (const [category, label] of [["bug", "Bug"], ["experience", "Experience"], ["suggestion", "Suggestion"]] as const) {
    assert.equal(feedbackTopic(category, false), "Family feedback · " + label);
  }
  assert.equal(feedbackTopic("bug", true), null);
  assert.equal(feedbackTopic("experience", true), "Pilot feedback · Experience");
  assert.equal(feedbackTopic("suggestion", true), "Pilot feedback · Suggestion");
  // The database lets only people who can edit a care profile name it, so nobody else may attach one.
  const send = readFileSync(new URL("../src/pilotFeedback.ts", import.meta.url), "utf8");
  assert.match(send, /care_recipient_id: input\.editsCareProfile \? input\.careRecipientId \?\? null : null/);
});
