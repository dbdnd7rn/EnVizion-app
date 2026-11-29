import assert from "node:assert/strict";
import { test } from "node:test";
import { FEATURE_GUIDES, getFeatureGuide, featureTarget } from "../src/featureTourCatalog.ts";
test("feature catalog is broad and uses unique scoped targets", () => {
  assert.ok(Object.keys(FEATURE_GUIDES).length >= 40);
  for (const [route, guide] of Object.entries(FEATURE_GUIDES)) {
    assert.ok(guide.steps.length > 0 && guide.steps.length <= 6);
    assert.equal(new Set(guide.steps.map(step => featureTarget(route,step.target))).size, guide.steps.length);
    assert.ok(guide.steps.every(step => step.body.length > 10));
  }
  assert.equal(getFeatureGuide("Onboarding"), undefined);
  assert.equal(getFeatureGuide("Main"), undefined);
  assert.equal(getFeatureGuide("constructor"), undefined);
});
test("emergency and clinical guides do not describe changing treatment", () => {
  assert.match(FEATURE_GUIDES.Emergency.steps[0].body, /not a substitute for emergency services/);
  assert.match(FEATURE_GUIDES.Medications.steps[1].body, /does not change a prescription/);
  assert.match(FEATURE_GUIDES.Assistant.steps[2].body, /Do not use the assistant for diagnosis/);
});