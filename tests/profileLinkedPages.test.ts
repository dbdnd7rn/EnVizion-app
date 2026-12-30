import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const load = (name: string) => readFileSync(
  new URL("../src/screens/" + name, import.meta.url),
  "utf8",
);
const pages = [
  "CareCoordinationInboxScreen.tsx",
  "PrivacyDataScreen.tsx",
  "PilotFeedbackScreen.tsx",
  "AccessibilityScreen.tsx",
];

test("all profile-linked pages use isolated glass components, not app-wide restyling", () => {
  for (const page of pages.slice(1)) {
    const source = load(page);
    assert.match(source, /from "\.\/ProfileLinkedUI"/, page);
    assert.match(source, /<Page[ >]/, page);
    assert.match(source, /<Heading/, page);
    assert.doesNotMatch(source, /accessibilityLabel="Go back"/, page);
  }
});

test("coordination redesign retains scheduling, ownership and workflow actions", () => {
  const screen = load(pages[0]);
  for (const functionName of [
    "syncCoordinationConflicts",
    "loadCoordinationWorkflow",
    "assignCoordinationConflict",
    "snoozeCoordinationConflict",
    "resolveCoordinationConflict",
    "reopenCoordinationConflict",
    "addCoordinationComment",
    "currentActionableConflicts",
  ]) assert.ok(screen.includes(functionName), functionName);
  assert.match(screen, /plan for the next 7 days/);
  assert.match(screen, /conflict\.priority === "time_sensitive"/);
  assert.match(screen, /The caregivers sort it out/);
});

test("privacy redesign preserves secure session, exports, and explicit deletion safeguards", () => {
  const screen = load(pages[1]);
  for (const functionName of [
    "requestPasswordReset",
    "signOutOtherDevices",
    "exportAccountData",
    "exportCareRecipientData",
    "deleteCareRecipientData",
    "deleteOwnAccount",
    "submitTechnicalDiagnostic",
  ]) assert.ok(screen.includes(functionName), functionName);
  assert.match(screen, /\{isOwner && hasCareProfile && \(\s*<DeleteCard/);
  assert.match(screen, /everyone on the care team[^<]*cannot be undone/);
  assert.match(screen, /without your name/);
  assert.match(screen, /renewal is stopped first/);
  assert.match(screen, /Delete any care profiles you own before/);
  assert.match(screen, /<Page notice=\{message\}/);
  assert.match(screen, /careConfirmation !== state\.careRecipientName/);
  assert.match(screen, /deleteWord !== "DELETE"/);
  assert.match(screen, /deleteEmail\.trim\(\)/);
  assert.match(screen, /secureTextEntry/);
});

test("feedback redesign retains consent checks, required fields and submission", () => {
  const screen = load(pages[2]);
  assert.match(screen, /submitPilotFeedback/);
  assert.match(screen, /loadPilotConsentState/);
  assert.match(screen, /consent\.status !== "exited"/);
  assert.match(screen, /!summary\.trim\(\)/);
  assert.match(screen, /!detail\.trim\(\)/);
  assert.match(screen, /For feedback, not emergencies/);
});

test("accessibility redesign reads real system preferences", () => {
  const screen = load(pages[3]);
  assert.match(screen, /AccessibilityInfo\.isReduceMotionEnabled/);
  assert.match(screen, /AccessibilityInfo\.isScreenReaderEnabled/);
  assert.match(screen, /PixelRatio\.getFontScale/);
  assert.match(screen, /MINIMUM_TOUCH_TARGET/);
  assert.match(screen, /onPress=\{\(\) => void refresh\(\)\}/);
});

test("profile-linked UI retains accessible labels, keyboard insets and reduced motion", () => {
  const screen = load("ProfileLinkedUI.tsx");
  // These pages scroll inside the shared Page, which owns the keyboard behaviour.
  assert.match(screen, /<BasePage/);
  const sharedPage = readFileSync(new URL("../src/ui.tsx", import.meta.url), "utf8");
  assert.match(sharedPage, /automaticallyAdjustKeyboardInsets/);
  assert.match(sharedPage, /keyboardShouldPersistTaps="handled"/);
  assert.match(screen, /isReduceMotionEnabled/);
  assert.match(screen, /accessibilityRole="header"/);
  assert.match(screen, /accessibilityRole="button"/);
  assert.match(screen, /minHeight: 54/);
});
