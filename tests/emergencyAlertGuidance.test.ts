import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emergencyProfileCompleteness } from "../src/emergencyCenterHelpers.ts";
import {
  emergencyPreparednessItems,
  emergencyWarningSigns,
  safeEmergencyDialNumber,
  strokeBEFAST,
} from "../src/emergencyGuidanceHelpers.ts";

const screen = readFileSync(new URL("../src/screens/EmergencyCenterScreen.tsx", import.meta.url), "utf8");
const guide = readFileSync(new URL("../src/screens/EmergencyGuidanceModal.tsx", import.meta.url), "utf8");

function emptyCare() {
  return {
    profile: null,
    recipient: { displayName: "Test profile", emergencyContactName: "", emergencyContactPhone: "" },
    contacts: [], keyDocuments: [], medications: [], latestReconciliation: null,
    transitionPlan: null, transitionFollowUps: [],
  } as any;
}

test("emergency preparedness reflects the same six truthful real-data checks as the visible 0/6 indicator", () => {
  const empty = emptyCare();
  const checks = emergencyPreparednessItems(empty);
  assert.equal(checks.length,6);
  assert.deepEqual(checks.map(x=>x.key),[
    "emergency_number","primary_contact","allergies",
    "conditions","medication_review","key_documents",
  ]);
  assert.ok(checks.every(x=>!x.complete));
  assert.deepEqual(emergencyProfileCompleteness(empty),{completed:0,total:6});
  empty.profile = {
    localEmergencyNumber:"123", allergies:"Penicillin",
    importantConditions:"Hypertension",
  };
  empty.recipient = {
    displayName:"Test profile",emergencyContactName:"Test relative",emergencyContactPhone:"123456",
  };
  empty.latestReconciliation = { id:"review1" };
  empty.keyDocuments = [{ id:"document1" }];
  assert.ok(emergencyPreparednessItems(empty).every(x=>x.complete));
  assert.deepEqual(emergencyProfileCompleteness(empty),{completed:6,total:6});
  empty.profile.allergies="   ";
  assert.equal(emergencyProfileCompleteness(empty).completed,5);
});

test("saved phone numbers are displayed only if dialable; unknown country/service codes are never invented", () => {
  assert.equal(safeEmergencyDialNumber(" 911 "),"911");
  assert.equal(safeEmergencyDialNumber("+265 123 456 789"),"+265123456789");
  assert.equal(safeEmergencyDialNumber("(123) 456-7890"),"1234567890");
  assert.equal(safeEmergencyDialNumber(""),null);
  assert.equal(safeEmergencyDialNumber("emergency"),null);
  assert.equal(safeEmergencyDialNumber("12"),null);
  assert.equal(safeEmergencyDialNumber("*123#"),null);
  assert.equal(safeEmergencyDialNumber("123;456"),null);
});

test("urgent guidance has recognized warning signs and the complete B.E.F.A.S.T. reference",()=>{
  assert.ok(emergencyWarningSigns.some(x=>/breath/i.test(x.title)));
  assert.ok(emergencyWarningSigns.some(x=>/chest/i.test(x.title)));
  assert.ok(emergencyWarningSigns.some(x=>/unresponsive/i.test(x.title)));
  assert.deepEqual(strokeBEFAST.map(x=>x.letter),["B","E","F","A","S","T"]);
  assert.match(strokeBEFAST.find(x=>x.letter==="T")?.detail??"",/emergency services/);
});

test("Emergency alert always opens guidance and never invokes phone calls/editing implicitly",()=>{
  assert.match(screen,/accessibilityLabel="Emergency alert"/);
  assert.match(screen,/onPress=\{\(\) => setEmergencyGuideOpen\(true\)\}/);
  assert.match(screen,/<EmergencyGuidanceModal/);
  assert.match(screen,/visible=\{emergencyGuideOpen\}/);
  assert.match(screen,/canEdit=\{!readOnly\}/);
  assert.match(screen,/onViewContacts=\{\(\) => \{/);
  assert.doesNotMatch(screen,/callNumber\(emergencyNumber\)/);
  assert.match(guide,/<Modal[\s\S]*?visible=\{visible\}/);
  assert.match(guide,/onRequestClose=\{onClose\}/);
  assert.match(guide,/accessibilityLabel="Close emergency guidance"/);
  assert.match(guide,/if \(!dialNumber\) return/);
  assert.match(guide,/await Linking\.openURL\("tel:" \+ dialNumber\)/);
  assert.match(guide,/onPress=\{\(\) => void openPhoneDialer\(\)\}/);
  assert.match(guide,/No valid emergency service number is saved/);
  assert.match(guide,/\{canEdit && \(/);
  assert.match(guide,/EnVizion does not automatically alert or dispatch emergency responders/);
});

test("read-only family and patient users can open safety guidance with no saved emergency number",()=>{
  assert.match(screen,/state\.accessRole === "viewer" \|\| state\.accessRole === "patient"/);
  assert.match(screen,/onPress=\{\(\) => setEmergencyGuideOpen\(true\)\}/);
  assert.match(guide,/visible: boolean/);
  assert.match(guide,/canEdit: boolean/);
  assert.match(guide,/onViewContacts: \(\) => void/);
  assert.match(guide,/Contact local emergency services directly now/);
  assert.match(guide,/Use the emergency number for your location from a trusted source/);
});

test("the heartbeat line is lit only by essentials that are really recorded",()=>{
  assert.match(screen,/emergencyPreparednessItems\(data\)/);
  assert.match(screen,/item\.key === key && item\.complete/);
  assert.match(screen,/alive=\{live \? ready\("medication_review"\)/);
  assert.match(screen,/alive=\{live \? ready\("key_documents"\)/);
  assert.match(screen,/alive=\{Boolean\(shown\.localEmergencyNumber\)\}/);
  assert.match(screen,/alive=\{Boolean\(shown\.emergencyContactName && shown\.emergencyContactPhone\)\}/);
  for (const key of ["medication_review","emergency_number","key_documents"])
    assert.ok(screen.includes(`openPreparednessItem("${key}")`), key);
  // The page itself stays short, so the guidance it opens has to say this.
  assert.match(readFileSync(new URL("../src/screens/EmergencyGuidanceModal.tsx",import.meta.url),"utf8"),
    /does not automatically alert or dispatch emergency responders/);
});

test("the essentials checklist and the review status stay available, including not reviewed yet",()=>{
  assert.match(screen,/preparednessItems\.map\(\(item\) =>/);
  assert.match(screen,/onPress=\{\(\) => openPreparednessItem\(item\.key\)\}/);
  assert.match(screen,/does not mean there is no medical need/);
  assert.match(screen,/\{live && \(\s*<View style=\{\{\s*borderWidth: 1\.5[\s\S]{0,400}emergencyReviewLabel\(data\.profile\?\.lastReviewedAt\)/);
});

test("the ID card front shows allergies, blood type and code status without any taps",()=>{
  const front = screen.slice(screen.indexOf("Emergency ID<"), screen.indexOf("Turn over for QR code"));
  assert.match(front,/<BloodDrop value=\{shown\.bloodType\}/);
  assert.match(front,/Code status: \{codeStatusText\}/);
  assert.match(front,/shown\.allergies \|\|/);
  assert.doesNotMatch(front,/numberOfLines=\{1\}/);
});

test("the QR side of the card is for editors with live records, and works without motion",()=>{
  assert.match(screen,/cardBack && live && !readOnly \?/);
  assert.match(screen,/if \(reducedMotion\) \{\s*setCardBack/);
  assert.match(screen,/if \(!finished\) return;/);
  assert.match(screen,/setCardBack\(false\)/);
  assert.match(screen,/color="#1E1730"\s+backgroundColor="#FFFFFF"\s+quietZone=\{12\}/);
});

test("information that failed to load is never listed as not added, and a snapshot cannot be edited",()=>{
  assert.match(screen,/live && careRecipientId \? buildEmergencyOfflineSummary\(careRecipientId, data\) : null/);
  assert.match(screen,/setLoadIssue\(\s*accessDenied/);
  assert.match(screen,/title="Try again"/);
  assert.equal(screen.split("locked={!live}").length - 1, 7);
  assert.equal(screen.split("locked={!live || readOnly}").length - 1, 1);
  assert.equal(screen.split("disabled={!live}").length - 1, 3);
});

test("the existing Emergency Vault, authorization, offline safety, QR and review remain unchanged",()=>{
  assert.match(screen,/loadEmergencyCenterData\(recipientId\)/);
  assert.match(screen,/saveEmergencyProfile\(\{/);
  assert.match(screen,/emergencyScope\(userId, careRecipientId\)/);
  assert.match(screen,/isCurrentEmergencyRequest\(/);
  assert.match(screen,/emergencyAccessWasDenied\(error\)/);
  assert.match(screen,/cacheEmergencyOfflineSummary\(recipientId, next, accountId\)/);
  assert.match(screen,/buildEmergencyOnePageHtml\(criticalSummary\)/);
  assert.match(screen,/await revokeEmergencyShareLink\(shareId\)/);
  assert.match(screen,/title=\{busy \? "Saving review…" : "Confirm information reviewed"\}/);
});

test("Emergency help uses the Learn red, yellow and green, and still says in words that the signs need a call",()=>{
  assert.match(guide,/import \{ zoneStyle \} from "\.\.\/zoneColors"/);
  assert.deepEqual([...guide.matchAll(/<ZoneCard zone="(\w+)"/g)].map(x=>x[1]),["red","yellow","yellow","green"]);
  assert.match(guide,/<CallNow>Call emergency services for any of these<\/CallNow>/);
  assert.match(guide,/<CallNow>Call emergency services right away<\/CallNow>/);
});
