import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { shareUserChecks } from "../src/sharedUserCheck.ts";
import { takeStartup, warmStartup } from "../src/startupPrefetch.ts";

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const signedIn = { data: { user: { id: "one" } } };

function checks(answers: Array<() => Promise<{ data: { user: unknown } }>>) {
  let time = 0, calls = 0;
  const shared = shareUserChecks(() => answers[Math.min(calls++, answers.length - 1)](), { now: () => time });
  return { shared, calls: () => calls, wait: (ms: number) => { time += ms; } };
}

test("loaders that ask who is signed in together share one request", async () => {
  const { shared, calls, wait } = checks([async () => signedIn]);
  await Promise.all([shared.check("token"), shared.check("token"), shared.check("token")]);
  wait(30_000);
  await shared.check("token");
  assert.equal(calls(), 1);
  wait(31_000);
  await shared.check("token");
  assert.equal(calls(), 2);
});

test("another account, a new token or returning to the app always checks again", async () => {
  const { shared, calls } = checks([async () => signedIn]);
  await shared.check("token");
  await shared.check("other token");
  shared.forget();
  await shared.check("other token");
  assert.equal(calls(), 3);
  const client = read("src/supabase.ts");
  assert.match(client, /AppState\.addEventListener\("change", userChecks\.forget\)/);
  assert.match(client, /onAuthStateChange/);
});

test("a refused or failed account check is never reused", async () => {
  const { shared, calls } = checks([
    async () => ({ data: { user: null } }),
    async () => { throw new Error("offline"); },
    async () => signedIn,
  ]);
  assert.equal((await shared.check("token")).data.user, null);
  await assert.rejects(shared.check("token"), /offline/);
  assert.equal(await shared.check("token"), signedIn);
  assert.equal(calls(), 3);
});

test("trying again is not stuck behind a request that went quiet", async () => {
  const { shared, wait } = checks([() => new Promise(() => {}), async () => signedIn]);
  void shared.check("token");
  wait(5_000);
  assert.equal(await shared.check("token"), signedIn);
});

test("an early startup check is used once, and a failed one gets a normal try", async () => {
  let calls = 0;
  const load = async () => ++calls;
  warmStartup("a", load);
  warmStartup("a", load);
  assert.equal(await takeStartup("a", load), 1);
  assert.equal(await takeStartup("a", load), 2);
  warmStartup("b", async () => { throw new Error("offline"); });
  assert.equal(await takeStartup("b", async () => "second try"), "second try");
  await assert.rejects(takeStartup("c", async () => { throw new Error("offline"); }), /offline/);
});

test("the slow invitation service is only asked when the member's own row shows an invitation", () => {
  const team = read("src/careTeam.ts");
  const load = team.slice(team.indexOf("export async function loadPendingCareInvitations"), team.indexOf("export async function respondToCareInvitation"));
  assert.match(load, /\.eq\("user_id", session\.user\.id\)\s*\.eq\("status", "invited"\)/);
  // An error must fall through to the service, never hide an invitation.
  assert.match(load, /if \(!error && data\.length === 0\) return \[\];/);
  assert.ok(load.indexOf("invokeCareTeam") > load.indexOf("return [];"));
});

test("pages stay out of the first download", () => {
  for (const file of ["App.tsx", "src/auth.tsx", "src/store.tsx", "src/ui.tsx"]) {
    assert.doesNotMatch(read(file), /from "\.\/(src\/)?screens\//, file);
  }
  const screens = read("src/appScreens.ts");
  assert.doesNotMatch(screens, /^import .*screens\//m);
  assert.match(screens, /return \[HomeScreen, EmergencyCenterScreen,/);
  assert.match(read("src/ui.tsx"), /from "@expo\/vector-icons\/Ionicons"/);
});

test("endless decoration never runs from JavaScript on the web", () => {
  const files = (readdirSync(new URL("../src", import.meta.url), { recursive: true }) as string[]).filter((file) => /\.tsx$/.test(file));
  const looping = files.filter((file) => /Animated\.loop\(/.test(read("src/" + file))).map((file) => file.replaceAll("\\", "/"));
  // ConversationScreens keeps its loops in the retired assistant screen, which the app no longer opens.
  assert.deepEqual(looping.sort(), ["loopMotion.tsx", "screens/ConversationScreens.tsx"]);
  assert.match(read("src/loopMotion.tsx"), /Platform\.OS === "web" \? WebLoop : NativeLoop/);
  assert.doesNotMatch(read("src/appScreens.ts"), /\bAssistantScreen\b/);
});
