import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const auth = readFileSync(new URL("../src/auth.tsx", import.meta.url), "utf8");

test("the welcome photo credit is on the sign-in pages, not the welcome page", () => {
  const start = auth.indexOf("const welcome = (");
  const end = auth.indexOf("if (wide) {", start);
  assert.ok(start > 0 && end > start);
  assert.doesNotMatch(auth.slice(start, end), /Travel Nevada/);
  // The licence requires the credit for as long as the photo is used.
  if (auth.includes("login-hands.jpg")) {
    assert.match(auth, /Welcome photo: Travel Nevada, CC BY 2\.0/);
    assert.match(auth, /openURL\(WELCOME_PHOTO_CREDIT\)/);
  }
});
