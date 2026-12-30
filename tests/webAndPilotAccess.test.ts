import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import * as nodeModule from "node:module";
import { PGlite } from "@electric-sql/pglite";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const id = (n: number) => "00000000-0000-4000-8000-00000000000" + n;
const [OWNER, CAREGIVER, PATIENT, FAMILY, STRANGER, STAFF, RECIPIENT] = [1, 2, 3, 4, 5, 6, 7].map(id);

/** Every server function the app calls, except the one only phones use. */
function functionsTheWebAppCalls() {
  const names = new Set<string>();
  for (const file of readdirSync(new URL("src/", root), { recursive: true }) as string[]) {
    if (!/\.tsx?$/.test(file)) continue;
    for (const [, name] of read("src/" + file).matchAll(/functions\.invoke(?:<[^(]*>)?\(\s*"([a-z-]+)"/g)) names.add(name);
  }
  names.delete("device-registration");
  return [...names].sort();
}

test("a web browser may call every server function the web app uses", async () => {
  const names = functionsTheWebAppCalls().filter((name) => existsSync(new URL(`supabase/functions/${name}/index.ts`, root)));
  for (const name of ["document-vault", "care-packet", "doctor-visit-summary", "doctor-visit-transcribe", "task-assignment"]) {
    assert.ok(names.includes(name), name);
  }
  for (const name of names) {
    const handlerFile = `supabase/functions/${name}/handler.ts`;
    if (existsSync(new URL(handlerFile, root))) {
      assert.match(read(handlerFile), /"OPTIONS"/, name);
      continue;
    }
    let handler!: (request: Request) => Promise<Response>;
    const source = read(`supabase/functions/${name}/index.ts`).replace(/^import [\s\S]*?;$/gm, "");
    new Function("createClient", "Deno", (nodeModule as any).stripTypeScriptTypes(source))(
      () => ({}), { env: { get: () => "" }, serve: (run: typeof handler) => { handler = run; } });
    // Browsers ask first, and read an answer (an error too) only if it says they may.
    const ask = await handler(new Request("https://functions.test", { method: "OPTIONS", headers: { Origin: "https://app.test" } }));
    assert.equal(ask.status, 200, name);
    for (const header of ["authorization", "apikey", "content-type", "x-client-info"]) {
      assert.match(ask.headers.get("access-control-allow-headers") ?? "", new RegExp(header), name);
    }
    const refused = await handler(new Request("https://functions.test", { method: "POST", body: "{}" }));
    assert.ok(refused.status >= 400, name + " still needs a signed-in person");
    for (const answer of [ask, refused]) assert.equal(answer.headers.get("access-control-allow-origin"), "*", name);
  }
});

test("enrolled testers can read and accept the pilot documents, and co-caregivers can write to the team", async () => {
  const db = new PGlite();
  const as = async <T>(user: string, run: () => Promise<T>) => {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
    await db.exec("set role authenticated");
    try { return await run(); } finally { await db.exec("reset role"); }
  };
  const [PUBLISHED, DRAFT] = [id(8), id(9)];
  const documents = (user: string) => as(user, async () =>
    (await db.query<{ id: string }>("select id from program_documents order by id")).rows.map((row) => row.id));
  const accept = (user: string, document: string) => as(user, () =>
    db.query("insert into user_document_acceptances values ($1, $2)", [user, document]));
  const write = (table: string, user: string, recipient: string | null, sender = user) => as(user, () =>
    db.query(`insert into ${table}(user_id, care_recipient_id) values ($1, $2)`, [sender, recipient]));
  try {
    await db.exec(read("tests/fixtures/handoverDatabase.sql"));
    const roles = read("supabase/migrations/20261003220500_keep_invited_care_recipient_read_only.sql");
    await db.exec(roles.slice(0, roles.indexOf("$$;") + 3));
    // The live rules this migration changes, as they were.
    await db.exec(`
      create table staff_members(user_id uuid, active boolean);
      create function private.is_active_staff() returns boolean language sql stable security definer set search_path to '' as
        $$ select exists (select 1 from public.staff_members s where s.user_id = (select auth.uid()) and s.active = true) $$;
      revoke all on function private.is_active_staff() from public;
      create table program_documents(id uuid primary key, status text, effective_at timestamptz);
      create table user_document_acceptances(user_id uuid, document_id uuid);
      create table support_requests(user_id uuid, care_recipient_id uuid);
      create table coaching_requests(user_id uuid, care_recipient_id uuid);
      alter table program_documents enable row level security;
      alter table user_document_acceptances enable row level security;
      alter table support_requests enable row level security;
      alter table coaching_requests enable row level security;
      create policy program_documents_published_select on program_documents for select to authenticated
        using (status = 'published' or private.is_active_staff());
      create policy user_document_acceptances_insert_own on user_document_acceptances for insert to authenticated
        with check ((select auth.uid()) = user_id and exists (select 1 from program_documents d
          where d.id = document_id and d.status = 'published' and (d.effective_at is null or d.effective_at <= now())));
      grant select, insert on all tables in schema public to authenticated;
      grant execute on function private.can_edit_care_recipient(uuid) to authenticated;`);
    for (const table of ["support_requests", "coaching_requests"]) {
      await db.exec(`create policy ${table}_insert_own on ${table} for insert to authenticated
        with check ((select auth.uid()) = user_id and (care_recipient_id is null or exists (
          select 1 from care_recipients r where r.id = care_recipient_id and r.owner_id = (select auth.uid()))));`);
    }
    await db.query("insert into auth.users select unnest($1::uuid[])", [[OWNER, CAREGIVER, PATIENT, FAMILY, STRANGER, STAFF]]);
    await db.query("insert into staff_members values ($1, true)", [STAFF]);
    await db.query("insert into program_documents values ($1, 'published', null), ($2, 'draft', null)", [PUBLISHED, DRAFT]);
    await db.query("insert into care_recipients(id, owner_id) values ($1, $2)", [RECIPIENT, OWNER]);
    await db.query(`insert into care_recipient_members(care_recipient_id, user_id, role, status) values
      ($1,$2,'caregiver','active'),($1,$3,'patient','active'),($1,$4,'viewer','active')`, [RECIPIENT, CAREGIVER, PATIENT, FAMILY]);

    await assert.rejects(documents(FAMILY), /permission denied for function is_active_staff/);
    await assert.rejects(accept(FAMILY, PUBLISHED), /permission denied/);
    await assert.rejects(write("support_requests", CAREGIVER, RECIPIENT), /row-level security/);

    await db.exec(read("supabase/migrations/20261230222000_pilot_consent_and_cocaregiver_requests.sql"));

    for (const user of [OWNER, CAREGIVER, PATIENT, FAMILY]) {
      assert.deepEqual(await documents(user), [PUBLISHED], "testers never see drafts");
      await accept(user, PUBLISHED);
      await assert.rejects(accept(user, DRAFT), /row-level security/);
    }
    assert.deepEqual(await documents(STAFF), [PUBLISHED, DRAFT]);
    await assert.rejects(as(OWNER, () => db.query("insert into user_document_acceptances values ($1, $2)", [FAMILY, PUBLISHED])), /row-level security/);

    for (const table of ["support_requests", "coaching_requests"]) {
      for (const user of [OWNER, CAREGIVER]) await write(table, user, RECIPIENT);
      for (const user of [PATIENT, FAMILY, STRANGER]) {
        await write(table, user, null);
        await assert.rejects(write(table, user, RECIPIENT), /row-level security/, table);
      }
      await assert.rejects(write(table, CAREGIVER, null, OWNER), /row-level security/, "nobody writes as someone else");
    }
    await db.query("update care_recipient_members set status = 'revoked' where user_id = $1", [CAREGIVER]);
    await assert.rejects(write("support_requests", CAREGIVER, RECIPIENT), /row-level security/);
  } finally {
    await db.close();
  }
});
