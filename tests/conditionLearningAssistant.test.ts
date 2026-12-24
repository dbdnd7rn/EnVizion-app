import test from "node:test";
import assert from "node:assert/strict";
import { parseLearningRequest, answerLearningRequest, learningPromptForGuide, type LearningGuide } from "../src/assistant/conditionLearning.ts";
import { profileRequestGate } from "../src/assistant/profileRequestGate.ts";

const published: LearningGuide = {
  id: "copd", title: "Living with COPD", category: "Condition guide", status: "published",
  version: 3, description: "Synthetic test fixture",
  sections: [{title:"Overview", body:"Published overview fixture."}, {title:"Questions to ask", body:"What is our written care plan?"}],
  url:"https://example.org/copd",
};
const draft = {...published, id:"parkinsons", title:"Parkinson’s disease", status:"draft"};
const memory = {...published, id:"memory", title:"Memory & neurological care"};
const request = (s: string) => { const r = parseLearningRequest(s); assert.ok(r); return r; };

test("recognizes explicit educational intents, including stroke, without treating urgent or personal requests as educational", () => {
  for (const s of ["What is COPD?", "Tell me about CHF", "Questions for my doctor about diabetes", "What questions should I ask my doctor about COPD?", "References for stroke", "Learn about Parkinson’s disease", "Browse condition guides", "What is TIA?"]) assert.ok(parseLearningRequest(s), s);
  for (const s of ["stroke", "TIA", "I think I'm having a stroke", "I can't breathe", "COPD and I can't breathe", "Should I stop my medicine?", "Do I have COPD?", "Tell me about COPD and how much oxygen to use", "Set a reminder for my appointment", "Show my care tasks"]) assert.equal(parseLearningRequest(s), null, s);
  assert.equal(profileRequestGate("Questions for my doctor about COPD", {careRecipientId:null,includeCareData:false}), "ready");
});
test("answers quote actual published sections and attach the original guide, not a generated diagnosis", () => {
  const r = answerLearningRequest(request("Learn about COPD"), [published,draft]);
  assert.equal(r.learning.guideId, "copd");
  assert.match(r.reply, /Published guide: Living with COPD · version 3/);
  assert.match(r.reply, /Published overview fixture/);
  assert.doesNotMatch(r.reply, /What is our written care plan/);
  assert.equal(r.action, null);
  assert.ok(r.suggestions.includes("Questions for my doctor about COPD"));
  const q = answerLearningRequest(request("Questions for my doctor about COPD"), [published]);
  assert.match(q.reply, /What is our written care plan/);
  const ref = answerLearningRequest(request("References for COPD"), [published]);
  assert.match(ref.reply, /https:\/\/example.org\/copd/);
});
test("unpublished or unrelated guides never substitute for the requested disease", () => {
  const r = answerLearningRequest(request("Learn about Parkinson’s disease"), [published,draft]);
  assert.equal(r.learning.guideId, undefined);
  // The built-in lesson for the same disease answers, and says what it is.
  assert.equal(r.learning.tutor?.context.id, "parkinsons");
  assert.match(r.reply, /general education/);
  assert.doesNotMatch(r.reply, /Published guide/);
  for (const section of draft.sections) assert.ok(!r.reply.includes(section.body));
  const d = answerLearningRequest(request("Learn about Alzheimer’s disease"), [memory]);
  assert.equal(d.learning.guideId, undefined);
  const menu = answerLearningRequest(request("Browse condition guides"), [published,draft]);
  assert.match(menu.reply, /Living with COPD/);
  assert.doesNotMatch(menu.reply, /Parkinson/);
});
test("long sections are not partially quoted and context prompt comes from published guide label", () => {
  const large = {...published, sections:[{title:"Overview",body:"x".repeat(3000)}]};
  const r = answerLearningRequest(request("COPD"),[large]);
  assert.match(r.reply,/don't have a short reviewed excerpt/);
  assert.doesNotMatch(r.reply,/xxxxx/);
  assert.equal(learningPromptForGuide(published), "Learn about COPD");
});
