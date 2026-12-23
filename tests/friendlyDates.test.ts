import test from "node:test";
import assert from "node:assert/strict";
import {
  addDays, endDayFor, friendlyDay, inSentence, nextHour, timeFromParts, timeParts,
} from "../src/friendlyDates.ts";

const now = new Date(2026, 11, 31, 23, 20);

test("days near today are named in plain words", () => {
  assert.equal(friendlyDay("2026-12-31", now), "Today");
  assert.equal(friendlyDay("2027-01-01", now), "Tomorrow");
  assert.equal(friendlyDay("2026-12-30", now), "Yesterday");
  assert.doesNotMatch(friendlyDay("2027-01-05", now), /2027/);
  assert.match(friendlyDay("2027-12-05", now), /2027/);
  assert.equal(friendlyDay("", now), "Choose a day");
  assert.equal(inSentence("Today, 6:00 AM"), "today, 6:00 AM");
});

test("a night shift ends the next day and a day shift does not", () => {
  assert.equal(endDayFor("2026-12-31", "19:00", "06:30"), "2027-01-01");
  assert.equal(endDayFor("2026-12-31", "08:00", "16:00"), "2026-12-31");
  assert.equal(endDayFor("2026-12-31", "08:00", "08:00"), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});

test("a new time starts on the next full hour, even past midnight", () => {
  assert.deepEqual(nextHour(now), { day: "2027-01-01", time: "00:00" });
});

test("the tap clock turns AM and PM into the stored time and back", () => {
  assert.equal(timeFromParts(12, 0, false), "00:00");
  assert.equal(timeFromParts(12, 30, true), "12:30");
  assert.equal(timeFromParts(7, 5, true), "19:05");
  for (const time of ["00:00", "00:45", "11:59", "12:00", "15:07", "23:55"]) {
    const { hour, minute, afternoon } = timeParts(time);
    assert.equal(timeFromParts(hour, minute, afternoon), time);
  }
});
