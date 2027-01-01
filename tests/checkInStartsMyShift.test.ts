import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, test } from "node:test";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const sql = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const migration = "supabase/migrations/20270101020000_check_in_starts_my_shift.sql";
const owner = "00000000-0000-4000-8000-000000000001";
const helper = "00000000-0000-4000-8000-000000000002";
const recipient = "10000000-0000-4000-8000-000000000001";
let db: PGlite;

/** Runs one request the way the app does: signed in, with row security on. */
async function as<T = any>(user: string, query: string, params: unknown[] = []): Promise<T[]> {
  await db.exec(`set local role authenticated; set local request.jwt.claim.sub='${user}'`);
  const result = await db.query<T>(query, params);
  await db.exec("reset role");
  return result.rows;
}
async function refused(user: string, query: string, params: unknown[], pattern: RegExp) {
  await db.exec("savepoint attempt");
  await assert.rejects(as(user, query, params), pattern);
  await db.exec("rollback to savepoint attempt; reset role");
}
const all = async (query: string, params: unknown[] = []) => (await db.query<any>(query, params)).rows;
async function plan(user: string, start: string, end: string) {
  return (await all(
    `insert into care_shifts(care_recipient_id,caregiver_id,created_by,label,starts_at,ends_at)
     values($1,$2,$3,'Planned',now()+$4::interval,now()+$5::interval) returning id`,
    [recipient, user, owner, start, end]))[0].id as string;
}
const checkIn = async (user: string, shift: string) => (await as(user,
  `insert into care_shift_attendance(care_recipient_id,shift_id,caregiver_id) values($1,$2,$3) returning *`,
  [recipient, shift, user]))[0];
const checkOut = async (user: string, id: string, note: string | null = "All calm") => (await as(user,
  `update care_shift_attendance set checked_out_at=now(),attendance_status='completed',check_out_note=$2 where id=$1 returning *`,
  [id, note]))[0];
const onShift = (user: string) => as(user,
  `select * from caregiver_shift_sessions where caregiver_id=$1 and ended_at is null`, [user]);
const ACCEPT = `insert into care_shift_handoff_acknowledgements(care_recipient_id,handoff_id,accepted_by) values($1,$2,$3) returning *`;
const finish = (user: string, session: string) => as(user,
  `select * from finish_on_shift_with_handoff($1,null,'Shift','Ended from My shift','[]','[]',now(),'[]','[]','[]',null,'[]')`, [session]);

describe("Checking in starts My shift", () => {
  before(async () => {
    db = new PGlite();
    await db.exec(sql("tests/fixtures/shiftDatabase.sql"));
    await db.exec(sql(migration));
    await db.exec(sql(migration)); // Safe to run twice.
  });
  after(async () => { await db?.close(); });
  beforeEach(async () => {
    await db.exec("begin");
    await db.query("insert into auth.users values ($1),($2)", [owner, helper]);
    await db.query("insert into care_recipients(id,owner_id,care_group_id,display_name) values($1,$2,gen_random_uuid(),'Synthetic')", [recipient, owner]);
  });
  afterEach(async () => { await db.exec("rollback"); });
  const addHelper = () => db.query(
    `insert into care_recipient_members(care_recipient_id,user_id,role,status,accepted_at) values($1,$2,'caregiver','active',now())`,
    [recipient, helper]);

  test("check-in starts the shift and notes can be added", async () => {
    await addHelper();
    const attendance = await checkIn(helper, await plan(helper, "-5 minutes", "4 hours"));
    const [session] = await onShift(helper);
    assert.equal(session.source_attendance_id, attendance.id);
    assert.equal((await as(helper,
      `insert into caregiver_shift_session_notes(care_recipient_id,session_id,created_by,body) values($1,$2,$3,'Ate well') returning id`,
      [recipient, session.id, helper])).length, 1);
  });

  test("check-out ends My shift and the next caregiver can take over", async () => {
    await addHelper();
    const medicine = (await all(`insert into medications(care_recipient_id,name) values($1,'Tablet') returning id`, [recipient]))[0].id;
    const attendance = await checkIn(helper, await plan(helper, "-5 minutes", "4 hours"));
    await db.query(`insert into medication_records(medication_id,care_recipient_id,status,recorded_at) values($1,$2,(select coalesce((regexp_match(pg_get_constraintdef(oid),'''([a-z_ ]+)''::text','i'))[1],'given') from pg_constraint where conrelid='medication_records'::regclass and contype='c' limit 1),now())`, [medicine, recipient]);
    await checkOut(helper, attendance.id);
    assert.equal((await onShift(helper)).length, 0);
    const handoffs = await all("select * from care_shift_handoffs");
    assert.equal(handoffs.length, 1);
    assert.equal(handoffs[0].requires_acknowledgement, true);
    assert.equal(handoffs[0].note, "All calm");
    assert.equal(handoffs[0].medication_activity_snapshot[0].medicationName, "Tablet");
    await refused(helper, ACCEPT, [recipient, handoffs[0].id, helper], /cannot accept their own/);
    await as(owner, ACCEPT, [recipient, handoffs[0].id, owner]);
    assert.equal((await onShift(owner))[0].source_handoff_id, handoffs[0].id);
  });

  test("someone who checked in first can still accept the last note, once", async () => {
    await addHelper();
    const first = await checkIn(helper, await plan(helper, "-5 minutes", "4 hours"));
    await checkIn(owner, await plan(owner, "10 minutes", "6 hours"));
    await checkOut(helper, first.id);
    const [handoff] = await all("select id from care_shift_handoffs");
    await as(owner, ACCEPT, [recipient, handoff.id, owner]);
    const sessions = await onShift(owner);
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0].source_handoff_id, handoff.id);
    const another = (await all(
      `insert into care_shift_handoffs(care_recipient_id,created_by,requires_acknowledgement) values($1,$2,true) returning id`,
      [recipient, helper]))[0].id;
    await refused(owner, ACCEPT, [recipient, another, owner], /End your current caregiver shift/);
  });

  test("ending from My shift also checks out, with one note only", async () => {
    await addHelper();
    const shift = await plan(helper, "-5 minutes", "4 hours");
    await checkIn(helper, shift);
    await finish(helper, (await onShift(helper))[0].id);
    const [attendance] = await all("select * from care_shift_attendance");
    const handoffs = await all("select * from care_shift_handoffs");
    assert.equal(attendance.attendance_status, "completed");
    assert.equal(handoffs.length, 1);
    assert.equal(attendance.automatic_handoff_id, handoffs[0].id);
    assert.equal((await all("select status from care_shifts where id=$1", [shift]))[0].status, "completed");
  });

  test("taking over first, then checking in, keeps one shift", async () => {
    await addHelper();
    const handoff = (await all(
      `insert into care_shift_handoffs(care_recipient_id,created_by,requires_acknowledgement) values($1,$2,true) returning id`,
      [recipient, owner]))[0].id;
    await as(helper, ACCEPT, [recipient, handoff, helper]);
    const attendance = await checkIn(helper, await plan(helper, "-5 minutes", "4 hours"));
    assert.equal((await onShift(helper)).length, 1);
    await checkOut(helper, attendance.id);
    assert.equal((await onShift(helper)).length, 0);
  });

  test("a caregiver caring alone can start and end without waiting for anyone", async () => {
    const attendance = await checkIn(owner, await plan(owner, "-5 minutes", "4 hours"));
    assert.equal((await onShift(owner)).length, 1);
    await checkOut(owner, attendance.id, null);
    assert.equal((await onShift(owner)).length, 0);
    assert.equal((await all("select requires_acknowledgement r from care_shift_handoffs"))[0].r, false);
  });

  test("back-to-back shifts stay on shift until the last one ends", async () => {
    await addHelper();
    const first = await checkIn(helper, await plan(helper, "-4 hours", "5 minutes"));
    const second = await checkIn(helper, await plan(helper, "5 minutes", "4 hours"));
    await checkOut(helper, first.id);
    assert.equal((await onShift(helper)).length, 1);
    await checkOut(helper, second.id);
    assert.equal((await onShift(helper)).length, 0);
  });

  test("where a shift came from cannot be rewritten", async () => {
    await addHelper();
    await checkIn(helper, await plan(helper, "-5 minutes", "4 hours"));
    await db.exec("savepoint attempt");
    await assert.rejects(db.query(`update caregiver_shift_sessions set source_attendance_id=null, source_handoff_id=gen_random_uuid()`), /immutable/);
    await db.exec("rollback to savepoint attempt");
    await refused(helper, `update caregiver_shift_sessions set source_attendance_id=null`, [], /permission denied/);
  });
});
