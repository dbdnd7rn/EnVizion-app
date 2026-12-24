import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { answerLearningRequest, parseLearningRequest, type LearningGuide } from "../src/assistant/conditionLearning.ts";
import { learningSafety, type LessonContext } from "../src/assistant/tutorIntent.ts";
import { specialtyIds, titleFor, tutorReferences } from "../src/assistant/tutorTopics.ts";
import { readLessonDraft } from "../src/assistant/lessonImport.ts";
import { conditionTopics, safeReference } from "../src/conditionReferences.ts";
import { profileRequestGate } from "../src/assistant/profileRequestGate.ts";

function fixture(id: string): LearningGuide {
  return {
    id, title: titleFor(id), status: "published", version: 3, description: "Synthetic test guide",
    category: specialtyIds.includes(id) ? "Specialist guide" : "Condition guide",
    sections: ["Overview", "Common symptoms", "Causes and triggers", "Tests and evaluation", "Treatment", "Daily care", "What to track", "Warning signs", "Caregiver advocacy"].map(title => ({ title, body: id + " example for " + title + "." })),
  };
}
const ids = [...conditionTopics.map(t => t.id), ...specialtyIds];
const bank = ids.map(fixture);
function ask(s: string, lesson?: LessonContext, data = bank) {
  const request = parseLearningRequest(s, lesson);
  assert.ok(request, s);
  const result = answerLearningRequest(request, data);
  assert.equal(result.action, null);
  assert.ok(result.learning.tutor);
  return result.learning.tutor;
}
const context: LessonContext = { id: "copd", mode: "overview", part: 0, version: 3 };

test("all eleven subjects and eight team roles open from menu labels, with valid actions and sources", () => {
  assert.equal(new Set(ids).size, 19);
  const menus = [ask("Choose a topic"), ask("Explore specialists")];
  assert.deepEqual(menus.flatMap(m => m.choices ?? []).sort(), ids.slice().sort());
  for (const id of ids) {
    const prompt = "Learn about " + titleFor(id);
    const card = ask(prompt);
    assert.equal(card.context.id, id, prompt);
    assert.match(card.source!, /version 3/);
    assert.equal(card.title, "Overview", prompt);
    assert.equal(ask("Quick quiz",card.context).quiz?.options.length, 2);
    assert.ok(ask("Questions for my doctor about " + titleFor(id),card.context).text.includes("?"));
    assert.ok(tutorReferences(id).length > 0);
    for (const r of tutorReferences(id)) assert.equal(r.url, safeReference(r.url));
    for (const q of ["Next lesson","Show an example","What should I track?","Trusted sources","Quick quiz"]) {
      assert.equal(ask(q,card.context).context.id,id, q + " / " + id);
    }
  }
});

test("lesson follow-ups retain the topic, change on an explicit new subject, and choose whole relevant sections", () => {
  const guide = fixture("copd");
  guide.sections.push({ title: "Spirometry", body: "Reviewed test description." });
  const card = ask("What is spirometry?", undefined, [guide]);
  assert.equal(card.text, "Reviewed test description.");
  assert.equal(ask("What causes it?", card.context).title, "Causes and triggers");
  assert.equal(ask("Which tests are used?", card.context).title, "Tests and evaluation");
  assert.equal(ask("How can I help my mother with COPD?", card.context).title, "Daily care");
  const kidney = ask("What about CKD?", card.context);
  assert.equal(kidney.context.id, "kidney");
  assert.equal(ask("What should I track?", kidney.context).text, "kidney example for What to track.");
  assert.equal(ask("What about kidney failure?", kidney.context).context.id, "renal-failure");
  assert.equal(ask("How does dialysis work?", kidney.context).context.id, "dialysis");
  assert.equal(ask("Who treats diabetes?",context).title,"Endocrinology");
  assert.match(ask("What is the difference between dementia and Alzheimer’s?").text, /dementia example.*\n\n.*\n.*alzheimers example/);
  assert.match(ask("Why is the sky blue?", context).text,/couldn’t find/);
});

test("published action zones and all six stroke signs group into interactive lessons", () => {
  const copd = fixture("copd");
  copd.sections.push(...["Red","Yellow","Green"].map(zone => ({ title: zone + " zone", body: zone + " section." })));
  const zones = ask("Explain COPD action zones", undefined, [copd]).group;
  assert.equal(zones?.kind,"zones");
  if (zones?.kind === "zones") assert.deepEqual(zones.zones.map(z => z.zone),["green","yellow","red"]);
  for (const id of ["stroke","tia"]) {
    const g = fixture(id);
    g.sections.push(...["Balance","Eyes","Face","Arm","Speech","Time"].map(title => ({ title, body:"Test." })));
    const c = ask("B.E. F.A.S.T.", {id,mode:"overview"}, [g]);
    assert.equal(c.context.id,id);
    assert.equal(c.group?.kind,"beFast");
    // An incomplete published set is never shown as the full sequence. The complete built-in one is used.
    g.sections.pop();
    const fallback = ask("B.E. F.A.S.T.",{id,mode:"overview"},[g]);
    assert.equal(fallback.group?.kind,"beFast");
    if (fallback.group?.kind === "beFast") assert.ok(fallback.group.signs.every(sign => sign.body !== "Test."));
    assert.doesNotMatch(fallback.source!, /Published guide/);
  }
});

test("controls never use another subject, a stale version, unpublished content, or an unsafe URL", () => {
  const g = fixture("copd");
  g.url = "javascript:alert(1)";
  const current = ask("Next lesson",context,[g]);
  assert.equal(current.title,"Common symptoms");
  assert.equal(ask("Previous lesson",current.context,[g]).title,"Overview");
  assert.equal(ask("Next lesson",current.context,[{...g,version:4}]).title,"Overview");
  assert.ok(!JSON.stringify(ask("Trusted sources", context,[g])).includes("javascript:"));
  for (const status of ["approved","clinical_review","draft",""]) {
    const hidden = {...g, status, sections:[{title:"Never display",body:"PRIVATE TEXT"}]};
    for (const q of ["Next lesson", "Quick quiz", "What are the symptoms?", "Show a diagram","Trusted sources"]) {
      const result = ask(q,context,[hidden,fixture("heart")]);
      assert.doesNotMatch(JSON.stringify(result), /PRIVATE TEXT|Never display|heart example/);
      assert.doesNotMatch(result.source ?? "", /Published guide/);
    }
  }
  assert.equal(ask("What to track?",context,[]).title,"What to track");
  assert.ok(ask("Quick quiz",context,[]).quiz);
});

test("emergencies and personal treatment requests take priority over lessons and profile shortcuts", () => {
  for (const prompt of ["Tell me about COPD, she can’t breathe","My mum is having a stroke","TIA","stroke","Dad passed out","He has slurred speech but it went away","His face is drooping","My father has blue lips","I want to hurt myself", "My mom suddenly cannot move her arm", "Show my notes, she has chest pain"]) {
    assert.equal(learningSafety(prompt)?.resource?.destination,"Emergency",prompt);
    assert.equal(parseLearningRequest(prompt,context),null,prompt);
    assert.equal(profileRequestGate(prompt,{careRecipientId:null,includeCareData:false,lesson:context}),"ready");
  }
  for (const q of ["How much oxygen should I use?", "Can I increase her insulin?", "Should I stop my meds?", "Do I have COPD?", "His oxygen is 80%", "BP is 220/130","What dose should I give?", "How many units of insulin?"]) {
    assert.equal(learningSafety(q)?.resource?.destination,"CareContacts",q);
    assert.equal(parseLearningRequest(q,context),null);
  }
  for (const q of ["What is a stroke?", "Learn about TIA","How do I help after a stroke?", "What causes COPD?"]) assert.ok(parseLearningRequest(q),q);
});

test("profile access, reminders and unrelated app actions are not hijacked by the previous lesson", () => {
  for (const q of ["Show my care tasks","Set a reminder for COPD","Write a care note","Show my appointments", "Show care trends", "Show my saved notes"]) {
    assert.equal(parseLearningRequest(q,context), null, q);
    assert.equal(profileRequestGate(q,{includeCareData:false,careRecipientId:"profile",lesson:context}), "enable-profile",q);
  }
  for (const q of ["How do I change my profile?", "Hey", "Cancel", "Yes", "What can you do?", "2027-10-12", "12:30"]) {
    assert.equal(parseLearningRequest(q,context),null,q);
    assert.equal(learningSafety(q),undefined,q);
  }
  assert.equal(profileRequestGate("What should I track?",{includeCareData:false,careRecipientId:null,lesson:context}),"ready");
});

test("review import only stages validated sections and a URL for the matching draft", () => {
  const g = {...fixture("copd"),status:"draft",url:"https://example.org/guide",role:"admin"};
  assert.deepEqual(readLessonDraft(JSON.stringify(g),g), {sections:g.sections,url:g.url});
  assert.throws(()=>readLessonDraft(JSON.stringify(g),fixture("copd")));
  for(const patch of [{id:"heart"},{status:"published"},{url:"http://example.org"},{sections:[]},{sections:[{title:"",body:"x"}]},{category:"General"}])
    assert.throws(()=>readLessonDraft(JSON.stringify({...g,...patch}),g));
  const editor=readFileSync(new URL("../src/screens/StaffClinicalContentScreens.tsx",import.meta.url),"utf8");
  assert.match(editor,/item\.status === "draft".*!haveUnsaved && fieldEditable/);
  assert.match(editor,/readLessonDraft\(paste, item\)/);
});

test("handles common names for tests and appropriate specialist questions", () => {
  for (const [question,id] of [
    ["What is spirometry?", "copd"], ["How is a breathing test done?", "copd"],
    ["What is A1C?", "diabetes"], ["How does dialysis work?", "dialysis"],
    ["What is a CBC?", "hematology-oncology"], ["Explain an EEG","neurology"],
    ["What is eGFR?","kidney"], ["Why is TIA dangerous?", "tia"],
    ["What does a cardiologist do?", "cardiology"], ["What is CRP?", "rheumatology"],
  ]) assert.equal(parseLearningRequest(question)?.id,id,question);
  assert.equal(learningSafety("He has a fever during chemotherapy")?.resource?.destination, "CareContacts");
});
