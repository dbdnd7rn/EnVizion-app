import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  supportContactIssue, supportContactLimit, supportMessageLimit, supportRequestText, supportStatusLabel,
} from "../src/supportRequestHelpers.ts";

test("reply details are required only for the channel that needs them", () => {
  assert.equal(supportContactIssue("In-app inbox", ""), "");
  assert.equal(supportContactIssue("WhatsApp", "+265 (0) 999-123-456"), "");
  assert.equal(supportContactIssue("Email", "care@example.com"), "");
  for (const value of ["", "12345", "call me 0999123456"]) assert.notEqual(supportContactIssue("WhatsApp", value), "", value);
  for (const value of ["", "care@", "care example.com"]) assert.notEqual(supportContactIssue("Email", value), "", value);
});

test("the number or address travels with the request, within the 1200 character limit", () => {
  assert.equal(supportRequestText("  Help please ", "In-app inbox", "ignored"), "Help please");
  assert.equal(supportRequestText("Help", "WhatsApp", " +265999123456 "), "Help\n\nReply by WhatsApp: +265999123456");
  const longest = supportRequestText("a".repeat(5000), "WhatsApp", "1".repeat(500));
  assert.ok(longest.length <= 1200 && supportMessageLimit + supportContactLimit < 1200);
});

test("every request status has a plain label", () => {
  assert.deepEqual(["submitted", "in_review", "responded", "closed"].map(supportStatusLabel),
    ["Submitted", "In review", "Response available", "Closed"]);
});

test("the request page keeps emergency guidance and shows no internal wording", () => {
  const source = readFileSync(new URL("../src/screens/ConversationScreens.tsx", import.meta.url), "utf8");
  const page = source.slice(source.indexOf("export function HandoffScreen()"), source.indexOf("export function TeamConversationScreen()"));
  assert.match(page, /n\.navigate\("Emergency"\)/);
  assert.match(page, /n\.replace\("TeamConversation"\)/);
  assert.match(page, /fontSize: 16,/);
  assert.doesNotMatch(source, /staff workspace is connected/);
});
