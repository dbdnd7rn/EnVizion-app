import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { neverAnswered, pageMayShow, SHORT_BREAK_MS, trackBreaks } from "../src/returnToApp.ts";
import { withStartupTimeout } from "../src/startupTimeout.ts";

const MINUTE = 60_000;
const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

/** Someone using the app, with a clock the test controls. */
function person() {
  let time = Date.UTC(2026, 11, 31);
  const breaks = trackBreaks(() => time);
  return {
    breaks,
    wait(ms: number) { time += ms; },
    open() { assert.equal(breaks.start(false), false); breaks.passed(); },
    /** Leaves, comes back, and says whether the page stays up while access is checked. */
    away(ms: number) { breaks.inUse(); time += ms; return breaks.start(breaks.wasShort()); },
  };
}

test("coming back after a short break keeps the page up, and a long one waits for the check", () => {
  const { open, away, breaks } = person();
  open();
  for (const ms of [0, 5_000, 10 * MINUTE, SHORT_BREAK_MS - 1]) {
    assert.equal(away(ms), true, `${ms} ms away`);
    breaks.passed();
  }
  assert.equal(away(SHORT_BREAK_MS), false);
  breaks.passed();
  assert.equal(away(MINUTE), true);
});

test("time spent using the app is not time away", () => {
  const { open, away, wait } = person();
  open();
  wait(5 * 60 * MINUTE);
  assert.equal(away(MINUTE), true);
});

test("a page that is still waiting for a check cannot be opened by leaving and coming back", () => {
  const first = person();
  assert.equal(first.breaks.start(false), false);
  assert.equal(first.away(1_000), false);

  const long = person();
  long.open();
  assert.equal(long.away(SHORT_BREAK_MS), false);
  assert.equal(long.away(1_000), false);
  // A retry left over from before must wait as well.
  assert.equal(long.breaks.start(true), false);
  long.breaks.passed();
  assert.equal(long.away(1_000), true);
});

test("after a refusal nothing opens until a check passes", () => {
  const { open, away, breaks } = person();
  open();
  assert.equal(away(MINUTE), true);
  breaks.refused();
  assert.equal(away(MINUTE), false);
  breaks.passed();
  assert.equal(away(MINUTE), true);
});

test("staying offline cannot stretch a break, and a clock moved back is not trusted", () => {
  const { open, away, breaks } = person();
  open();
  assert.equal(away(20 * MINUTE), true);
  breaks.unsure();
  assert.equal(away(9 * MINUTE), true);
  breaks.unsure();
  assert.equal(away(2 * MINUTE), false);

  const other = person();
  other.open();
  assert.equal(other.away(-MINUTE), false);
});

test("a page shows only when care access was confirmed since it last had to wait", () => {
  // Opening the app: nothing shows until this check's own access answer.
  assert.equal(pageMayShow(null, { id: 1, since: 1 }), false);
  assert.equal(pageMayShow(1, { id: 1, since: 1 }), true);
  // Short breaks: the page stays up, even if the last answer never arrived.
  assert.equal(pageMayShow(1, { id: 2, since: 1 }), true);
  assert.equal(pageMayShow(1, { id: 3, since: 1 }), true);
  // A long break: older answers no longer count, not even through a later short break.
  assert.equal(pageMayShow(3, { id: 4, since: 4 }), false);
  assert.equal(pageMayShow(3, { id: 5, since: 4 }), false);
  assert.equal(pageMayShow(5, { id: 5, since: 4 }), true);
  // While consent itself is waiting, or access has changed, nothing shows.
  assert.equal(pageMayShow(5, null), false);
  assert.equal(pageMayShow(null, { id: 6, since: 4 }), false);
});

function errorsFrom(fetch: typeof globalThis.fetch) {
  const client = createClient("https://example.supabase.co", "key", {
    global: { fetch }, auth: { persistSession: false, autoRefreshToken: false },
  });
  return Promise.all([
    client.from("pilot_enrollments").select("status").retry(false),
    client.rpc("care_accessible_profile_cards"),
    client.auth.getUser("header.payload.signature"),
  ]).then((answers) => answers.map(({ error }) => error));
}

test("only a lost connection counts as no answer", async () => {
  // How a phone and a browser each report a connection that is gone.
  for (const lost of [new Error("fetch failed: Unable to resolve host"), new TypeError("Failed to fetch")]) {
    for (const error of await errorsFrom(async () => { throw lost; })) {
      assert.ok(error);
      assert.equal(neverAnswered(error), true, JSON.stringify(error));
    }
  }
  await assert.rejects(withStartupTimeout(new Promise(() => {}), 1, "late"), neverAnswered);
});

test("anything the server says closes the page as before", async () => {
  for (const [status, body] of [
    [401, { code: "PGRST301", message: "JWT expired" }],
    [403, { code: "42501", message: "permission denied for table pilot_enrollments" }],
    [403, { code: 403, error_code: "session_not_found", msg: "Session does not exist" }],
    [400, { message: "bad request" }],
  ] as const) {
    for (const error of await errorsFrom(async () => Response.json(body, { status }))) {
      assert.ok(error);
      assert.equal(neverAnswered(error), false, JSON.stringify(error));
    }
  }
  for (const error of [new Error("Your account changed. Please sign in again."), null, undefined, "offline", {}]) {
    assert.equal(neverAnswered(error), false);
  }
  await assert.rejects(withStartupTimeout(Promise.reject(new Error("refused")), 1_000, "late"),
    (error) => !neverAnswered(error));
});

test("a lost connection keeps the page only on the way back into the app", () => {
  const store = read("src/store.tsx");
  assert.match(store, /<WorkspaceCover checking=\{!mayShow\}>/);
  assert.match(store, /const mayShow = pageMayShow\(verified, consent\);/);
  assert.match(store, /if \(returning && !answered && showing\.current && neverAnswered\(error\)\) noAnswer\(\);\s*else if \(!sameAccess \|\| error instanceof CareAccessDenied\) \{/);
  // Saving, retrying or switching to someone else's profile is not a return.
  assert.match(store, /const refresh = useCallback\(\(handoverRecipient\?: string\) => load\(false, handoverRecipient\), \[load\]\);/);
  assert.match(store, /const reopen = useCallback\(\(\) => load\(true\), \[load\]\);/);
  assert.equal(store.match(/undefined, true\)/g)?.length, 1);
  assert.match(read("App.tsx"), /\{\(unanswered \|\| syncStatus === "stale"\) && \(/);
});
