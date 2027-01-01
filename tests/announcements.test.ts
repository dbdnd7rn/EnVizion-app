import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { notificationDestination } from "../src/notificationPresentation.ts";

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const migration = read("supabase/migrations/20270101013500_admin_announcements.sql");
const screen = read("src/screens/SendNotificationScreen.tsx");
const dispatch = read("supabase/functions/push-dispatch/index.ts");
const native = read("src/nativePush.ts");
const offer = read("src/pushOffer.ts");

test("only an active administrator can send, and the server decides", () => {
  assert.match(migration, /not private\.is_active_admin\(\)/);
  assert.match(migration, /service_session_is_active/);
  assert.match(migration, /revoke all on function private\.send_announcement\(uuid, text, text\) from public, anon/);
  assert.match(migration, /revoke all on public\.announcements from public, anon, authenticated/);
  assert.match(screen, /membership\.role !== "admin"/);
  assert.match(read("src/screens/StaffScreens.tsx"), /\{admin && \(\s*<AdminGroup title="Everyone">/);
});

test("one send reaches every account once and is confirmed first", () => {
  assert.match(migration, /from auth\.users u\s+where u\.deleted_at is null/);
  assert.match(migration, /on conflict \(id\) do nothing/);
  assert.match(screen, /<AdminConfirm question="Send this to everyone/);
  assert.match(screen, /onConfirm=\{\(\) => void send\(\)\}/);
});

test("the message opens in place for every role", () => {
  for (const role of ["owner", "caregiver", "patient", "viewer", "staff"] as const)
    for (const audience of ["caregiver", "staff"] as const)
      assert.equal(notificationDestination({ audience, kind: "announcement", entityType: "announcement", entityId: "1", readAt: null }, role), null);
});

test("phones show it as an alert on a channel the app creates", () => {
  assert.match(dispatch, /notification\.kind === "announcement" \? "announcements" : "care-updates"/);
  assert.match(native, /setNotificationChannelAsync\("announcements"/);
  assert.match(native, /AndroidImportance\.HIGH/);
});

test("people are asked once, can say no, and signing out stops alerts on that phone", () => {
  assert.match(offer, /getItem\(offeredKey\(userId\)\)\) return;/);
  assert.match(offer, /result\.status === "enabled" \|\| result\.status === "denied"/);
  assert.match(read("src/screens/NotificationSettingsScreen.tsx"), /rememberPushChoice\(data\.session\.user\.id\)/);
  assert.match(read("src/auth.tsx"), /forgetThisPhone\(\)[\s\S]{0,80}await supabase\.auth\.signOut\(\);/);
});
