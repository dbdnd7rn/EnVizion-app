import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CareAccessDenied, readCareSession, sameCareScope } from "../src/careSession.ts";
import type { CareProfile, CareSnapshot } from "../src/backend.ts";
import type { CareInvitation } from "../src/careTeam.ts";

const profile: CareProfile = {
  careRecipientId: "one", careRecipientName: "Fixture", name: "Test",
  accessRole: "owner", careMode: "advocate", relationship: "Parent", faith: false, careSpaces: [],
};
const snapshot = { ...profile, entries: [] } as CareSnapshot;

function fixture() {
  const events: string[] = [];
  const options: Parameters<typeof readCareSession>[0] = {
    previous: null,
    profile: async () => { events.push("profile"); return profile; },
    invitations: async () => { events.push("invitations"); return []; },
    records: async (selected) => {
      assert.equal(selected, profile);
      events.push("records");
      return snapshot;
    },
    onAccess: (same) => events.push(same ? "resume" : "hold"),
    isCurrent: () => true,
  };
  return { events, options };
}

test("entry resolves the profile and invitations together, then loads exactly one snapshot", async () => {
  const { events, options } = fixture();
  const result = readCareSession(options);
  assert.deepEqual(events, ["profile", "invitations"]);
  assert.equal((await result)?.snapshot, snapshot);
  assert.deepEqual(events, ["profile", "invitations", "hold", "records"]);
});

test("only the same authorized profile and role can resume before the records finish", async () => {
  const { events, options } = fixture();
  const started = Promise.withResolvers<void>();
  const pending = Promise.withResolvers<CareSnapshot>();
  const result = readCareSession({
    ...options, previous: profile, invitations: undefined,
    records: () => { started.resolve(); return pending.promise; },
  });
  await started.promise;
  assert.deepEqual(events, ["profile", "resume"]);
  pending.resolve(snapshot);
  assert.equal((await result)?.snapshot, snapshot);
  assert.equal(sameCareScope(null, profile), false);
  assert.equal(sameCareScope({ ...profile, careRecipientId: "other" }, profile), false);
  assert.equal(sameCareScope(profile, { ...profile, accessRole: "viewer" }), false);
});

test("pending invitations come first and an absent profile never reuses old records", async () => {
  const { events, options } = fixture();
  const invite = { careRecipientId: "two", role: "patient" } as CareInvitation;
  assert.deepEqual(await readCareSession({ ...options, invitations: async () => [invite] }),
    { invite, snapshot: null });
  assert.deepEqual(await readCareSession({ ...options, previous: profile, profile: async () => null }),
    { invite: null, snapshot: null });
  assert.ok(!events.includes("records") && !events.includes("resume"));
});

test("an unavailable profile does not send returning accounts into new-user onboarding", async () => {
  const { events, options } = fixture();
  await assert.rejects(readCareSession({ ...options, profile: async () => { throw new Error("offline"); } }), /offline/);
  assert.deepEqual(events, ["invitations"]);
  await assert.rejects(readCareSession({
    ...options, previous: profile, records: async () => { throw new CareAccessDenied(); },
  }), CareAccessDenied);
});

test("superseded requests cannot open a profile or replace a more recent snapshot", async () => {
  const { options, events } = fixture();
  assert.equal(await readCareSession({ ...options, isCurrent: () => false }), null);
  assert.ok(!events.includes("records"));
  let current = true;
  assert.equal(await readCareSession({
    ...options, isCurrent: () => current,
    records: async () => { current = false; return snapshot; },
  }), null);
});

test("returning users start on Main and the onboarding screen never triggers a mount refresh", () => {
  const app = readFileSync("App.tsx", "utf8");
  const screens = readFileSync("src/screens/SupportScreens.tsx", "utf8");
  const onboarding = screens.slice(screens.indexOf("export function OnboardingScreen"), screens.indexOf("async function respondToInvite"));
  assert.match(app, /initialRouteName=\{state\.hydrated \? "Main" : "Onboarding"\}/);
  assert.match(app, /verifiedAccount !== session\.user\.id/);
  assert.match(app, /ProfileAvatarProvider key=\{session\.user\.id\}/);
  assert.doesNotMatch(onboarding, /useEffect|refresh\(\)|loadSavedOnboarding/);
  assert.doesNotMatch(screens, /Loading your care profile/);
});
