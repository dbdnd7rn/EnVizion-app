import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { needsDocumentReview } from "../src/documentReview.ts";

const sql = (file: string) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const migration = (file: string) => sql("supabase/migrations/" + file + ".sql");
const fixture = () => sql("tests/fixtures/handoverDatabase.sql");

test("pilot templates cannot be published incomplete or rewritten after acceptance", async () => {
  const db = new PGlite();
  try {
    await db.exec(fixture());
    await db.exec(`create table public.program_documents(
      document_type text, title text, body_markdown text, version int, status text, unique(document_type,version)
    ); insert into program_documents values('privacy_notice','Existing draft','Keep this text',2,'draft');`);
    await db.exec(migration("20261230203500_pilot_document_drafts"));
    const records = await db.query<any>("select * from program_documents order by document_type");
    assert.equal(records.rows.length,3);
    assert.equal(records.rows[1].body_markdown, "Keep this text");
    assert.ok(records.rows.every(d=>d.status==="draft"));
    for(const d of records.rows.filter(d => d.version === 1)) {
      assert.ok(needsDocumentReview(d.title, d.body_markdown));
      await assert.rejects(db.query("update program_documents set status='published' where document_type=$1",[d.document_type]), /review_complete/);
    }
    assert.ok(needsDocumentReview("Pending [[", "Hi"));
    assert.ok(needsDocumentReview("","Hi"));
    assert.equal(needsDocumentReview("Test title","Reviewed text"),false);
    await db.exec("update program_documents set body_markdown='Reviewed text',status='published'");
    await assert.rejects(db.exec("update program_documents set title='stale edit'"),/new draft/);
    await db.exec("update program_documents set status='retired'");
    await assert.rejects(db.exec("update program_documents set body_markdown='changed'"),/new draft/);
  } finally { await db.close(); }
});

test("all four roles use team chat, with direct rooms private and revocation immediate", async () => {
  const db = new PGlite();
  const ids = [1,2,3,4,5,6].map(n=>"00000000-0000-0000-0000-00000000000"+n);
  const [owner,caregiver,patient,viewer,other,recipient] = ids;
  const as = (id:string) => db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
  const people = async () => (await db.query("select * from public.chat_team_people($1)",[recipient])).rows.length;
  try {
    await db.exec(fixture());
    await db.exec(`create table profiles(id uuid primary key,full_name text,avatar_url text);
      create function private.can_view_care_recipient(uuid) returns boolean language sql as 'select false';`);
    const chat = migration("20261020094740_add_care_team_chat");
    await db.exec(chat.slice(0,chat.indexOf("create function private.chat_before_message_insert")));
    const family = migration("20261104144000_restrict_family_raw_data");
    await db.exec(family.slice(family.indexOf("create or replace function private.chat_is_member")));
    await db.exec(migration("20261230203600_isolate_chat_actions"));
    await db.query("insert into auth.users values ($1),($2),($3),($4),($5)",ids.slice(0,5));
    await db.query("insert into care_recipients(id,owner_id) values ($1,$2)",[recipient,owner]);
    await db.query(`insert into care_recipient_members(care_recipient_id,user_id,role,status) values
      ($1,$2,'caregiver','active'),($1,$3,'patient','active'),($1,$4,'viewer','active')`,[recipient,caregiver,patient,viewer]);
    await db.exec("set role anon");
    await assert.rejects(people(),/permission denied/);
    await db.exec("reset role; set role authenticated");
    await as(owner);
    const group = (await db.query<any>("select chat_open_conversation($1) id",[recipient])).rows[0].id;
    const direct = (await db.query<any>("select chat_open_conversation($1,$2) id",[recipient,caregiver])).rows[0].id;
    for (const actor of [owner,caregiver,patient,viewer]) {
      await as(actor);
      assert.equal(await people(),4);
      await db.query("select chat_mark_read($1),chat_signal_typing($1)",[group]);
      if (actor===owner || actor===caregiver) await db.query("select chat_mark_read($1)",[direct]);
      else await assert.rejects(db.query("select chat_mark_read($1)",[direct]),/Access denied/);
    }
    await db.exec("reset role; update care_recipient_members set status='revoked' where role='viewer'; set role authenticated");
    for(const actor of [viewer,other]) {
      await as(actor);
      assert.equal(await people(),0);
      await assert.rejects(db.query("select chat_mark_read($1)",[group]),/Access denied/);
      await assert.rejects(db.query("select chat_signal_typing($1)",[group]),/Access denied/);
      await assert.rejects(db.query("select chat_open_conversation($1)",[recipient]),/access required/);
    }
  } finally { await db.close(); }
});
