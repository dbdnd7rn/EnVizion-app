import test from "node:test";
import assert from "node:assert/strict";
import { toolkitReply } from "../supabase/functions/care-ai/toolkit.ts";
import { asksForNote, plainReply, profileOwner, quickReplies } from "../src/assistant/guidedPrompts.ts";

const now = new Date("2026-12-24T06:00:00Z");
const context = { includeCareData: true, canDraft: true, timezone: "Africa/Blantyre", now, records: {} };
type Turn = { role: "user" | "assistant"; content: string };

function talk(...messages: string[]) {
  const history: Turn[] = [];
  let reply = toolkitReply(messages[0], history, context);
  for (const [index, content] of messages.entries()) {
    if (index) reply = toolkitReply(content, history, context);
    history.push({ role: "user", content }, { role: "assistant", content: reply.reply });
  }
  return reply;
}

test("every tappable answer moves a reminder to the next question", () => {
  const first = talk("Set a reminder");
  const titles = quickReplies(first.reply);
  assert.equal(titles.length, 3);
  for (const title of titles) {
    const day = talk("Set a reminder", title);
    assert.match(plainReply(day.reply), /^What day is it for\?/);
    assert.deepEqual(quickReplies(day.reply), ["Today", "Tomorrow"]);
    const time = talk("Set a reminder", title, "Tomorrow");
    assert.match(plainReply(time.reply), /^And what time\?/);
    for (const hour of quickReplies(time.reply, "Tomorrow")) {
      const draft = talk("Set a reminder", title, "Tomorrow", hour);
      assert.equal(draft.action?.type, "create_reminder", `${title}, ${hour}`);
      assert.equal(draft.action?.type === "create_reminder" && draft.action.title, title);
      assert.equal(plainReply(draft.reply), "Your reminder is ready. Change anything that needs it.");
    }
  }
});

test("times that have passed today are not offered, and a typed one is explained", () => {
  const { reply } = talk("Set a reminder", "Call the clinic", "Today");
  assert.deepEqual(quickReplies(reply, "Today", new Date(2026, 11, 24, 10, 15)), ["1 PM", "6 PM"]);
  assert.deepEqual(quickReplies(reply, "Today", new Date(2026, 11, 24, 20, 0)), []);
  assert.match(plainReply(talk("Set a reminder", "Call the clinic", "Today", "7 AM").reply), /already passed/);
});

test("a care note keeps the caregiver's own words", () => {
  assert.ok(asksForNote(talk("Write a care note").reply));
  const draft = talk("Write a care note", "Mum ate lunch and walked in the garden.");
  assert.equal(draft.action?.type === "add_care_note" && draft.action.notes, "Mum ate lunch and walked in the garden.");
  assert.match(plainReply(draft.reply), /your own words/);
});

test("a check-in asks first, then answers what the caregiver says", () => {
  const first = talk("Check in with me");
  assert.match(first.reply, /How are you feeling today\?$/);
  assert.deepEqual(first.suggestions, ["I'm doing well", "I'm feeling overwhelmed"]);
  assert.match(talk("Check in with me", "I'm feeling overwhelmed").reply, /^Caregiving can take a lot out of you/);
  assert.match(talk("Check in with me", "I'm doing well").reply, /^Glad to hear it/);
});

test("safety and general replies are never reworded", () => {
  for (const message of ["I have chest pain", "How much insulin should she take?", "Hello", "Where are my care contacts?"]) {
    const { reply } = talk(message);
    assert.equal(plainReply(reply), reply);
    assert.deepEqual(quickReplies(reply), []);
  }
});

test("the profile's owner reads naturally", () => {
  assert.equal(profileOwner("Grace", false), "Grace's");
  assert.equal(profileOwner("James ", false), "James'");
  assert.equal(profileOwner("Rosa", true), "your");
  assert.equal(profileOwner("", false), "this person's");
});
