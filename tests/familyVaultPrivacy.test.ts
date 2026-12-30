import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as nodeModule from "node:module";
import { PGlite } from "@electric-sql/pglite";

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const migration = (name: string) => read("supabase/migrations/" + name + ".sql");
const [OWNER, CAREGIVER, PATIENT, FAMILY, FORMER, STRANGER, RECIPIENT, DOCUMENT] =
  [1, 2, 3, 4, 5, 6, 7, 8].map((n) => "00000000-0000-4000-8000-00000000000" + n);

/** Runs the vault function's own source against in-memory tables. No network, no real files. */
function vault(documentStatus = "ready") {
  const member = (user_id: string, role: string, status = "active") => ({ care_recipient_id: RECIPIENT, user_id, role, status });
  const tables: Record<string, any[]> = {
    care_recipients: [{ id: RECIPIENT, owner_id: OWNER, display_name: "Mary", care_group_id: null }],
    care_recipient_members: [member(CAREGIVER, "caregiver"), member(PATIENT, "patient"), member(FAMILY, "viewer"), member(FORMER, "caregiver", "revoked")],
    care_group_members: [],
    care_documents: [{ id: DOCUMENT, care_recipient_id: RECIPIENT, uploaded_by: CAREGIVER, storage_path: RECIPIENT + "/" + DOCUMENT + "/plan.pdf",
      original_name: "plan.pdf", display_name: "Advance directive", mime_type: "application/pdf", size_bytes: 10, status: documentStatus }],
    care_audit_events: [], notifications: [],
  };
  const links: string[] = [];
  const from = (table: string) => {
    let rows = tables[table];
    let patch: object | null = null;
    const answer = (data: unknown) => Promise.resolve({ data, error: null });
    const query: any = {
      select: () => query,
      eq: (key: string, value: unknown) => { rows = rows.filter((row) => row[key] === value); return query; },
      in: (key: string, values: unknown[]) => { rows = rows.filter((row) => values.includes(row[key])); return query; },
      update: (values: object) => { patch = values; return query; },
      insert: (added: unknown) => { tables[table].push(...[added].flat()); return answer(null); },
      maybeSingle: () => answer(rows[0] ?? null),
      single: () => answer(Object.assign(rows[0], patch)),
      then: (resolve: any, reject: any) => answer(rows).then(resolve, reject),
    };
    return query;
  };
  const claims = (token: string) => JSON.parse(atob(token.split(".")[1]));
  const client = {
    from,
    rpc: async () => ({ data: true, error: null }),
    auth: { getUser: async (token: string) => ({ data: { user: { id: claims(token).sub } }, error: null }) },
    storage: { from: () => ({
      createSignedUrl: async (path: string) => { links.push(path); return { data: { signedUrl: "https://files.test/" + path }, error: null }; },
      list: async () => ({ data: [{ name: "plan.pdf", metadata: { size: 10 } }], error: null }),
    }) },
  };
  let handler!: (request: Request) => Promise<Response>;
  const source = read("supabase/functions/document-vault/index.ts").replace(/^import .*$/gm, "");
  new Function("createClient", "Deno", (nodeModule as any).stripTypeScriptTypes(source))(
    () => client, { env: { get: () => "test" }, serve: (run: typeof handler) => { handler = run; } });
  const call = async (user: string, body: object) => {
    const token = "x." + btoa(JSON.stringify({ sub: user, session_id: "session" })) + ".x";
    const response = await handler(new Request("https://vault.test", { method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify(body) }));
    return { status: response.status, body: await response.json() };
  };
  return { call, links, tables };
}

test("a family member cannot open or download a vault file, even with its ID", async () => {
  for (const mode of ["preview", "download"]) {
    for (const user of [FAMILY, FORMER, STRANGER]) {
      const { call, links, tables } = vault();
      const result = await call(user, { action: "open", documentId: DOCUMENT, mode });
      assert.equal(result.status, 403);
      assert.deepEqual(result.body, { error: "Document access denied." });
      assert.deepEqual(links, [], "no link is created");
      assert.deepEqual(tables.care_audit_events, []);
    }
    for (const user of [OWNER, CAREGIVER, PATIENT]) {
      const { call, links } = vault();
      const result = await call(user, { action: "open", documentId: DOCUMENT, mode });
      assert.equal(result.status, 200);
      assert.match(result.body.url, /plan\.pdf$/);
      assert.equal(links.length, 1);
    }
  }
});

test("a new vault file alerts only the people who can open it", async () => {
  const { call, tables } = vault("pending");
  const result = await call(CAREGIVER, { action: "finalize_upload", documentId: DOCUMENT });
  assert.equal(result.status, 200);
  assert.deepEqual(tables.notifications.map((row) => row.user_id).sort(), [OWNER, PATIENT]);
  assert.ok(tables.notifications.every((row) => row.entity_type === "care_document" && row.entity_id === DOCUMENT));
});

test("vault alerts already sent are hidden from family members and people who left", async () => {
  const between = (sql: string, start: string, end: string) => {
    const from = sql.indexOf(start), to = sql.indexOf(end, from);
    assert.ok(from >= 0 && to > from, start);
    return sql.slice(from, to);
  };
  const db = new PGlite();
  try {
    await db.exec(read("tests/fixtures/handoverDatabase.sql"));
    await db.exec(`
      create table care_documents(id uuid primary key, care_recipient_id uuid, status text);
      create table care_family_updates(id uuid, care_recipient_id uuid);
      create table family_care_reports(id uuid, care_recipient_id uuid, published boolean);
      create table family_help_offers(id uuid, care_recipient_id uuid, created_by uuid);
      create table chat_conversations(id uuid);
      create table appointments(id uuid, care_recipient_id uuid, shared_with_family boolean);
      alter table notifications enable row level security;
      create policy notifications_select_own on notifications for select to authenticated using ((select auth.uid()) = user_id);`);
    const roles = migration("20261003220500_keep_invited_care_recipient_read_only");
    await db.exec(between(roles, "create or replace function private.can_edit_care_recipient", "$$;") + "$$;");
    await db.exec(between(migration("20261104143500_family_safe_read_apis"), "create or replace function private.is_active_family_viewer", "$$;") + "$$;");
    await db.exec(between(migration("20261104144000_restrict_family_raw_data"), "create or replace function private.can_view_raw_care_recipient", "$$;") + "$$;");
    const sharing = migration("20261104151000_family_sharing_notifications");
    await db.exec(between(sharing, "create or replace function private.notification_can_view_shared_appointment", "revoke all"));
    await db.exec(between(sharing, "drop policy if exists notifications_care_event_current_access", "comment on function"));
    await db.exec(`grant select on all tables in schema public to authenticated;
      alter table care_documents enable row level security;
      create policy care_documents_select_shared on care_documents for select to authenticated
        using (status = 'ready' and private.can_view_raw_care_recipient(care_recipient_id));`);

    await db.query("insert into auth.users select unnest($1::uuid[])", [[OWNER, CAREGIVER, PATIENT, FAMILY, FORMER, STRANGER]]);
    await db.query("insert into care_recipients(id, owner_id) values ($1, $2)", [RECIPIENT, OWNER]);
    await db.query(`insert into care_recipient_members(care_recipient_id, user_id, role, status) values
      ($1,$2,'caregiver','active'),($1,$3,'patient','active'),($1,$4,'viewer','active'),($1,$5,'caregiver','revoked')`,
      [RECIPIENT, CAREGIVER, PATIENT, FAMILY, FORMER]);
    await db.query("insert into care_documents values ($1, $2, 'ready')", [DOCUMENT, RECIPIENT]);
    await db.query("insert into care_family_updates values ($1, $2)", [STRANGER, RECIPIENT]);
    for (const user of [OWNER, CAREGIVER, PATIENT, FAMILY, FORMER]) {
      await db.query(`insert into notifications(user_id, body, entity_type, entity_id) values
        ($1,'Advance directive was added to Mary.','care_document',$2),($1,'Update','care_family_update',$3),($1,'Reminder','care_reminder',$2)`,
        [user, DOCUMENT, STRANGER]);
    }
    const seen = async (user: string) => {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
      await db.exec("set role authenticated");
      const { rows } = await db.query<{ entity_type: string }>("select entity_type from notifications order by entity_type");
      await db.exec("reset role");
      return rows.map((row) => row.entity_type);
    };

    assert.ok((await seen(FAMILY)).includes("care_document"), "the gap this closes");
    await db.exec(migration("20261230220500_private_vault_alerts"));
    for (const user of [OWNER, CAREGIVER, PATIENT]) {
      assert.deepEqual(await seen(user), ["care_document", "care_family_update", "care_reminder"]);
    }
    assert.deepEqual(await seen(FAMILY), ["care_family_update", "care_reminder"]);
    assert.deepEqual(await seen(FORMER), ["care_reminder"]);
    await db.query("update care_recipient_members set role='viewer' where user_id=$1", [CAREGIVER]);
    assert.ok(!(await seen(CAREGIVER)).includes("care_document"), "a caregiver who becomes a family member");
  } finally {
    await db.close();
  }
});
