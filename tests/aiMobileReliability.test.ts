import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keyboardOverlap } from "../src/keyboardOverlap.ts";
import { toolkitReply } from "../supabase/functions/care-ai/toolkit.ts";

const client = readFileSync(new URL("../src/assistant/careAI.ts", import.meta.url), "utf8");
const screen = readFileSync(new URL("../src/screens/EnVizionAIScreen.tsx", import.meta.url), "utf8");

test("built-in AI greeting runs without a network call or profile data", () => {
  const response = toolkitReply("Hello", [], {
    includeCareData: false,
    canDraft: false,
    timezone: "Africa/Blantyre",
    now: new Date("2026-10-20T08:00:00Z"),
    records: {},
  });
  assert.ok(response.reply.trim().length > 8);
  assert.equal(response.action, null);
  assert.equal(response.trends, undefined);
  assert.match(client, /if \(!input\.includeCareData\)/);
  assert.match(client, /toolkitReply\(message/);
  assert.match(client, /includeCareData: false/);
  assert.match(client, /canDraft: false/);
  assert.match(client, /action: null/);
});

test("authorized live-profile reads remain server-only and bounded in time", () => {
  assert.match(client, /if \(input\.includeCareData && !input\.careRecipientId\)/);
  assert.match(client, /supabase\.functions\.invoke\("care-ai"/);
  assert.match(client, /controller\.signal/);
  assert.match(client, /Promise\.race/);
  assert.match(client, /15000/);
  assert.match(client, /validateCareTrends/);
  assert.match(client, /validateAssistantDraft/);
  assert.match(client, /Live care information/);
});

test("iOS AI composer is moved above the keyboard with frame events", () => {
  assert.match(screen, /keyboardWillChangeFrame/);
  assert.match(screen, /keyboardWillShow/);
  assert.match(screen, /keyboardDidShow/);
  assert.match(screen, /keyboardWillHide/);
  assert.match(screen, /keyboardDidHide/);
  assert.match(screen, /Dimensions\.get\("screen"\)\.height - screenY/);
  assert.match(screen, /paddingBottom: keyboardInset/);
  assert.match(screen, /automaticallyAdjustKeyboardInsets=\{false\}/);
  assert.match(screen, /window\.visualViewport/);
  assert.match(screen, /keyboardOverlap\(bottom, frame\.screenY, frame\.height\)/);
  assert.doesNotMatch(screen, /<KeyboardAvoidingView/);
  assert.match(screen, /accessibilityLabel="Message EnVizion AI"/);
  assert.match(screen, /accessibilityLabel="Send to EnVizion AI"/);
});

test("consent, explicit-save safeguards and new-conversation controls remain", () => {
  for (const term of [
    /careDataAllowed/, /const includeCareData = explicitlyApprovedProfile \|\| careDataAllowed/,
    /Check before saving/, /Confirm & save/,
    /createCareReminder\(/, /createCareCommunication\(/,
    /requestId\.current \+= 1/, /type: "conversation-clear"/,
  ]) assert.match(screen, term);
});

test("keyboard padding compensates only for the part still hidden after resize", () => {
  assert.equal(keyboardOverlap(800, 510, 290), 290);
  assert.equal(keyboardOverlap(510, 510, 290), 0);
  assert.equal(keyboardOverlap(510.3, 510, 290), 0);
  assert.equal(keyboardOverlap(580, 510, 290), 70);
  assert.equal(keyboardOverlap(850, 510, 290), 290);
  assert.equal(keyboardOverlap(NaN, 510, 290), 0);
});
