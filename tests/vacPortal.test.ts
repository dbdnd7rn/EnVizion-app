import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { PORTAL_ORIGIN, readPortalHash } from "../src/portalEntryHelpers.ts";
import { adminEntryUrl } from "../supabase/functions/vac-portal/entry.ts";
import { createVacConnector, PortalError } from "../supabase/functions/vac-portal/vac-connector.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const code = "a".repeat(56);

test("a portal code only counts inside the portal's frame", () => {
  assert.deepEqual(readPortalHash(`#vac-portal=${code}`, true), { active: true, token: code });
  assert.deepEqual(readPortalHash(`#vac-portal=${code}`, false), { active: false, token: null });
  assert.deepEqual(readPortalHash("#vac-portal", true), { active: true, token: null });
  for (const hash of ["", "#", "#access_token=x", "#vac-portals=" + code]) {
    assert.equal(readPortalHash(hash, true).active, false, hash);
  }
  for (const bad of ["<script>", "%E0%A4%A", "short"]) {
    assert.equal(readPortalHash(`#vac-portal=${bad}`, true).token, null, bad);
  }
});

test("only the VAC portal may frame the app, and it is the site the app answers", () => {
  const policy = JSON.parse(read("../serve.json")).headers[0].headers
    .find((header: { key: string }) => header.key === "Content-Security-Policy").value;
  assert.equal(policy, `frame-ancestors 'self' ${PORTAL_ORIGIN}`);
});

test("the portal sign-in is never stored and never signs out other devices", () => {
  assert.match(read("../src/supabase.ts"), /storage: inPortal \? portalStorage/);
  assert.doesNotMatch(read("../src/portalEntry.ts"), /localStorage|sessionStorage|AsyncStorage/);
  assert.match(read("../src/auth.tsx"), /if \(inPortal\) \{[\s\S]{0,140}signOut\(\{ scope: "local" \}\);\s+return;/);
});

function fakeAdmin(users: Record<string, unknown>[], staff = users.map((user) => user.id), linkUser?: unknown) {
  const calls: string[] = [];
  return {
    calls,
    from: () => ({ select: () => ({ eq: async () => ({ data: staff.map((user_id) => ({ user_id })), error: null }) }) }),
    auth: { admin: {
      getUserById: async (id: string) => ({ data: { user: users.find((user) => user.id === id) ?? null }, error: null }),
      generateLink: async ({ email }: { email: string }) => {
        calls.push(email);
        return { data: { user: linkUser ?? users.find((user) => user.email === email), properties: { hashed_token: code } }, error: null };
      },
    } },
  // deno-lint-ignore no-explicit-any
  } as any;
}
const boss = { id: "1", email: "boss@envizion.test", email_confirmed_at: "2026-01-01" };

test("active staff get a one-time address; nobody else does", async () => {
  const url = new URL(await adminEntryUrl(fakeAdmin([boss]), " Boss@EnVizion.test "));
  assert.equal(url.protocol, "https:");
  assert.equal(url.search, "");
  assert.equal(url.hash, `#vac-portal=${code}`);

  const caregiver = { ...boss, id: "2", email: "caregiver@envizion.test" };
  for (const [admin, email] of [
    [fakeAdmin([boss, caregiver], ["1"]), caregiver.email],
    [fakeAdmin([boss]), "stranger@envizion.test"],
    [fakeAdmin([{ ...boss, email_confirmed_at: null }]), boss.email],
    [fakeAdmin([{ ...boss, banned_until: "2999-01-01" }]), boss.email],
    [fakeAdmin([boss]), undefined],
    [fakeAdmin([boss]), { email: boss.email }],
  ]) {
    await assert.rejects(adminEntryUrl(admin, email), PortalError);
    // generateLink creates accounts for unknown emails, so it must not be reached.
    assert.deepEqual(admin.calls, []);
  }
  await assert.rejects(adminEntryUrl(fakeAdmin([boss], ["1"], { id: "9" }), boss.email), /did not match/);
});

test("the server function refuses anything the portal did not sign just now", async () => {
  let opened = 0;
  const make = (key?: string) => createVacConnector({ key, open: async () => { opened += 1; return "https://x.test/"; } });
  const body = JSON.stringify({ action: "open", actor: { id: "1", email: boss.email, role: "client" } });
  const ask = (handler: ReturnType<typeof make>, key: string, age = 0, sent = body) => {
    const at = String(Math.floor(Date.now() / 1000) - age);
    return handler(new Request("https://x.test/", { method: "POST", body: sent, headers: {
      "x-vac-timestamp": at, "x-vac-signature": createHmac("sha256", key).update(`${at}.${body}`).digest("hex"),
    } }));
  };
  assert.equal((await ask(make(undefined), "")).status, 401);
  assert.equal((await ask(make(""), "")).status, 401);
  assert.equal((await ask(make("right"), "wrong")).status, 401);
  assert.equal((await ask(make("right"), "right", 400)).status, 401);
  assert.equal((await ask(make("right"), "right", 0, body.replace("boss", "evil"))).status, 401);
  assert.equal((await ask(make("right"), "right", 90)).status, 400);
  assert.equal(opened, 0);
  assert.equal((await ask(make("right"), "right")).status, 200);
  assert.equal(opened, 1);
});
