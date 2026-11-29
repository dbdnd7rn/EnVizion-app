import assert from "node:assert/strict";
import { test } from "node:test";
import { CARE_TOUR, FAMILY_TOUR, PATIENT_TOUR, STAFF_TOUR, visibleTourRect } from "../src/guidedTourSteps.ts";
test("role tours only reference their own navigation", () => {
  assert.deepEqual([...new Set(CARE_TOUR.map(s => s.tab))], ["Home","Toolkit","Library","Support"]);
  assert.deepEqual(PATIENT_TOUR.map(s => s.tab), ["PatientHome","PatientCare","PatientTeam","PatientProfile"]);
  assert.deepEqual(FAMILY_TOUR.map(s => s.tab), ["FamilyHome","FamilyUpdates","FamilyChat","FamilyHelp"]);
  assert.ok(STAFF_TOUR.every(s => s.tab === undefined));
  for (const steps of [CARE_TOUR, PATIENT_TOUR, FAMILY_TOUR, STAFF_TOUR]) assert.equal(new Set(steps.map(s=>s.target)).size, steps.length);
});
test("spotlight rejects missing and offscreen bounds and clamps padding", () => {
  assert.equal(visibleTourRect({x:0,y:0,width:0,height:0},400,800),null);
  assert.equal(visibleTourRect({x:0,y:790,width:40,height:20},400,800),null);
  assert.deepEqual(visibleTourRect({x:3,y:4,width:30,height:20},400,800),{x:0,y:0,width:39,height:30});
  assert.equal(visibleTourRect({x:NaN,y:0,width:10,height:10},400,800),null);
});