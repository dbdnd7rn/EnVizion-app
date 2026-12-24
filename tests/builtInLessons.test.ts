import test from "node:test";
import assert from "node:assert/strict";
import { answerLearningRequest, parseLearningRequest, type LearningGuide } from "../src/assistant/conditionLearning.ts";
import { specialtyIds, titleFor } from "../src/assistant/tutorTopics.ts";
import { conditionTopics, otherReferences, referencesForCondition } from "../src/conditionReferences.ts";
import { actionZones, beFastSigns } from "../src/learnPresentation.ts";
import { BUILT_IN_LABEL, builtInSections, learnStepSections } from "../src/lessons/builtInLessons.ts";
import { lessonQuizzes } from "../src/lessons/lessonQuizzes.ts";

const conditions = conditionTopics.map(topic => topic.id);
const subjects = [...conditions, ...specialtyIds];
function ask(question: string, context?: any, records: LearningGuide[] = []) {
  const request = parseLearningRequest(question, context);
  assert.ok(request, question);
  return answerLearningRequest(request, records).learning;
}

test("every subject teaches the basics, tests, treatment, tracking and advocacy without a published guide", () => {
  for (const id of subjects) {
    const sections = builtInSections(id);
    assert.ok(sections.length >= 7, id);
    assert.equal(new Set(sections.map(s => s.title)).size, sections.length, id + " has a repeated heading");
    for (const s of sections) {
      assert.ok(s.title.trim() && s.body.length >= 40 && s.body.length <= 700, id + " / " + s.title);
      // No doses or personal targets belong in general lessons.
      assert.doesNotMatch(s.body, /\d+\s?(mg|mcg|ml|units?|litres?|liters?|lpm)\b/i, id + " / " + s.title);
      assert.doesNotMatch(s.title + s.body, /clinically (reviewed|approved)|Dr\.? Delphine/i);
    }
    for (const q of ["Learn about " + titleFor(id), "What should I track?", "Treatment", "Tests", "Advocacy"]) {
      const tutor = ask(q, { id, mode: "overview" }).tutor!;
      assert.equal(tutor.context.id, id, q);
      assert.equal(tutor.source, BUILT_IN_LABEL, id + " / " + q);
      assert.doesNotMatch(tutor.text, /couldn.t find/);
    }
  }
  assert.deepEqual(conditions.filter(id => !learnStepSections(id).length), []);
  for (const id of ["stroke", "tia"]) assert.equal(beFastSigns(learnStepSections(id)).length, 6);
  for (const id of ["heart", "copd"]) assert.equal(actionZones(learnStepSections(id)).length, 3);
});

test("everyday questions reach the section that answers them", () => {
  for (const [question, id, title] of [
    ["What is spirometry?", "copd", "Spirometry"], ["How do I use an inhaler?", "copd", "Inhalers", "copd"],
    ["Oxygen safety", "copd", "Daily support and oxygen safety"], ["Can COPD be cured?", "copd", "Treatment options"],
    ["What is ejection fraction?", "heart", "Echocardiogram and ejection fraction"], ["Heart failure diet", "heart", "Salt, fluids and food"],
    ["Signs of low blood sugar", "diabetes", "Low blood glucose"], ["What can a diabetic eat?", "diabetes", "Food and meals"],
    ["What tests diagnose diabetes?", "diabetes", "Tests and diagnosis"], ["What are the stages of kidney disease?", "kidney", "Stages of kidney disease"],
    ["Which medicines are bad for kidneys?", "kidney", "Medicines to check first"], ["What is a kidney transplant?", "renal-failure", "Kidney transplant"],
    ["What is peritoneal dialysis?", "dialysis", "Peritoneal dialysis"], ["How do I care for the fistula?", "dialysis", "Access care at home"],
    ["What is aphasia?", "stroke", "Speech and communication"], ["How do we prevent another stroke?", "stroke", "Preventing another stroke"],
    ["What tests are done after a TIA?", "tia", "Tests after a TIA"], ["How do I bathe someone with dementia?", "dementia", "Bathing and dressing"],
    ["What is sundowning?", "dementia", "Evenings and sleep"], ["Stages of Alzheimer's", "alzheimers", "Stages of Alzheimer’s"],
    ["What is freezing of gait?", "parkinsons", "Freezing and walking"], ["What is a CBC?", "hematology-oncology", "Complete blood count (CBC)"],
    ["What is lupus?", "rheumatology", "Lupus"], ["What does a neurologist do?", "neurology", "What a neurologist does"],
  ]) {
    const { tutor } = ask(question);
    assert.equal(tutor!.context.id, id, question);
    assert.equal(tutor!.title, title, question);
  }
  const lesson = ask("Learn about dementia").tutor!.context;
  assert.equal(ask("How do I bathe her?", lesson).tutor!.title, "Bathing and dressing");
  assert.equal(ask("What can she eat?", lesson).tutor!.title, "Eating and drinking");
  assert.match(ask("What is the best football team?", lesson).tutor!.text, /couldn.t find/);
});

test("a published guide answers first and a built-in lesson only fills its gaps", () => {
  const published: LearningGuide = { id: "dementia", title: "Dementia", category: "Condition guide", description: "", status: "published", version: 2,
    sections: [{ title: "What is dementia?", body: "Reviewed introduction." }, { title: "Repeated questions", body: "Reviewed advice." }] };
  const first = ask("What is dementia?", undefined, [published]);
  assert.equal(first.tutor!.text, "Reviewed introduction.");
  assert.match(first.tutor!.source!, /Published guide: Dementia · version 2/);
  assert.equal(first.guideId, "dementia");
  assert.equal(ask("Why repeated questions in dementia?", undefined, [published]).tutor!.text, "Reviewed advice.");
  const gap = ask("How do I bathe someone with dementia?", undefined, [published]);
  assert.equal(gap.tutor!.source, BUILT_IN_LABEL);
  assert.equal(gap.guideId, undefined);
  // Next and previous stay in the lesson on screen.
  assert.equal(ask("Next lesson", gap.tutor!.context, [published]).tutor!.source, BUILT_IN_LABEL);
  assert.match(ask("Next lesson", first.tutor!.context, [published]).tutor!.source!, /Published guide/);
});

test("practice questions are complete and mark the right answer", () => {
  assert.deepEqual(Object.keys(lessonQuizzes).sort(), conditions.slice().sort());
  for (const id of conditions) {
    let context: any = { id, mode: "overview" };
    const seen = new Set<string>();
    for (let i = 0; i < lessonQuizzes[id].length; i++) {
      const { tutor } = ask("Quiz me", context);
      const row = lessonQuizzes[id].find(q => q[0] === tutor!.quiz!.prompt)!;
      assert.equal(tutor!.quiz!.options[tutor!.quiz!.correct], row[1]);
      assert.equal(tutor!.quiz!.reason, row[3]);
      seen.add(row[0]);
      context = tutor!.context;
    }
    assert.equal(seen.size, lessonQuizzes[id].length, id);
  }
});

test("the guide source is not listed again under another spelling", () => {
  const tia = otherReferences(referencesForCondition("tia"), "https://www.stroke.org/en/about-stroke/types-of-stroke/tia-transient-ischemic-attack");
  assert.equal(tia.length, referencesForCondition("tia").length - 1);
  assert.ok(tia.every(item => !/tia-transient-ischemic-attack/i.test(item.url)));
  assert.equal(otherReferences([{ label: "a", url: "https://a.org/x" }, { label: "b", url: "https://a.org/X/" }]).length, 1);
});
