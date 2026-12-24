import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { conditionTopics, topicById, referencesForCondition, questionsForCondition, safeReference } from "../src/conditionReferences.ts";
import { focusForGuide, matchesFocus, conditionTrackers, conditionTag, observationPrompt, observationChoices } from "../src/conditionJourney.ts";
import { answerLearningRequest, parseLearningRequest } from "../src/assistant/conditionLearning.ts";
const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
test("all eleven proposal condition topics have real external learning and editable visit prompts", () => {
  assert.equal(conditionTopics.length, 11);
  assert.equal(new Set(conditionTopics.map(t => t.id)).size, 11);
  for (const topic of conditionTopics) {
    assert.ok(focusForGuide(topic), topic.id);
    assert.ok(topic.references.length, topic.id);
    assert.ok(topic.questions.length >= 3, topic.id);
    for (const reference of topic.references) assert.equal(safeReference(reference.url), reference.url);
  }
  assert.equal(safeReference("javascript:alert(1)"),undefined);
  assert.equal(safeReference("https://someone:secret@example.org"),undefined);
  assert.equal(safeReference("http://example.org"),undefined);
  assert.ok(referencesForCondition("stroke").some(r => r.url.includes("be-fast-experience")));
  assert.ok(questionsForCondition("copd").some(q => q.includes("inhalers")));
});
test("focus selection and condition observation choices never infer a diagnosis", () => {
  const copd = topicById("copd")!;
  assert.equal(focusForGuide(copd)?.id, "lung");
  assert.equal(matchesFocus(copd, ["heart"]), false);
  assert.equal(matchesFocus(copd, ["heart","lung"]), true);
  assert.equal(matchesFocus(copd, []), true);
  assert.equal(observationPrompt(copd).title, "Today’s breathing");
  assert.deepEqual(observationChoices, ["Better than usual","Usual / no change","Worse than usual","Not sure"]);
  assert.deepEqual(conditionTrackers(copd), ["Vitals"]);
  assert.equal(conditionTag("copd"), "condition:copd");
});
test("assistant provides independent references without impersonating unpublished clinical content", () => {
  const query = parseLearningRequest("What should I ask my doctor about COPD?");
  assert.ok(query);
  const result = answerLearningRequest(query!, []);
  assert.equal(result.learning.guideId, undefined);
  assert.equal(result.learning.topicId, "copd");
  assert.equal(result.action, null);
  assert.match(result.reply, /Conversation starters/);
  assert.doesNotMatch(result.reply, /Published guide|clinically reviewed/i);
  assert.equal(parseLearningRequest("I cannot breathe and have COPD"), null);
});
test("condition guides use two stages and scoped persistent observation APIs", () => {
  const guide = read("src/screens/SupportScreens.tsx");
  const library = read("src/screens/MainScreens.tsx");
  const tracker = read("src/components/ConditionObservation.tsx");
  const api = read("src/careCommunications.ts");
  const visit = read("src/screens/DoctorVisitCompanionScreen.tsx");
  assert.match(library,/What would you like to focus on/);
  assert.match(library,/learnSearchIndex\(guides, conditionTopics\)/);
  assert.match(guide,/\["Learn","Track"\]/);
  assert.match(guide,/ConditionObservation key=\{g.id/);
  assert.match(guide,/EnVizion guide awaiting publication/);
  // Built-in education never replaces a published guide or wears its review badge.
  assert.match(guide,/const builtIn = guide \? \[\] : learnStepSections\(g\.id\)/);
  assert.match(guide,/const reviewed = !!guide && \(/);
  // The last lesson is the last part, with sources tucked into one row.
  assert.match(guide,/const lastPart = current >= parts\.length - 1/);
  assert.doesNotMatch(guide,/parts\.length \+ 1/);
  assert.match(guide,/<MoreOptions title="Read from trusted sources"/);
  assert.match(guide,/general education based on trusted health organizations/);
  assert.match(guide,/!!guide && <MoreOptions title="Save or print this guide"/);
  assert.match(guide,/unsaved \? "Skip without saving" : "Finish"/);
  assert.doesNotMatch(guide,/stage === "Plan"|goTo\("Plan"\)|learningQuestion: question/);
  assert.match(visit,/setNewQuestion\(learningQuestion\.slice/);
  assert.match(tracker,/createCareCommunication\(recipient/);
  assert.match(tracker,/state\.accessRole === "owner" \|\| state\.accessRole === "caregiver"/);
  assert.match(api,/loadConditionObservations[\s\S]*?\.eq\("care_recipient_id", careRecipientId\)[\s\S]*?\.eq\("tag", tag\)/);
});
