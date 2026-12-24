import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lessonLines, sceneFor } from "../src/lessonScenes.ts";
import { learningParts } from "../src/learnPresentation.ts";
import { conditionTopics } from "../src/conditionReferences.ts";
import { learnStepSections } from "../src/lessons/builtInLessons.ts";

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const art = read("src/components/LessonScene.tsx");
const card = read("src/components/LessonCard.tsx");

test("a lesson is split into lines without adding, dropping or changing a word", () => {
  for (const topic of conditionTopics) {
    for (const section of learnStepSections(topic.id)) {
      const lines = lessonLines(section.body);
      assert.equal(lines.map((line) => line.text).join(" "), section.body.replace(/\s*\n\s*/g, " "), topic.id + " / " + section.title);
    }
  }
  assert.deepEqual(lessonLines(""), []);
});

test("urgent and do-not lines stand out, and ordinary lines do not", () => {
  const tones = (body: string) => lessonLines(body).map((line) => line.tone);
  assert.deepEqual(tones("Dialysis removes waste. Stroke is a medical emergency. Do not skip a session. Keep the numbers ready."), ["lead", "urgent", "avoid", "plain"]);
  assert.deepEqual(tones("If unconscious, call emergency services; do not give anything by mouth."), ["urgent"]);
  assert.deepEqual(tones("Never start or stop medicines based on this lesson."), ["avoid"]);
  assert.deepEqual(tones("An app note does not replace contacting the unit."), ["lead"]);
});

test("every lesson has its own drawing, and unknown lessons fall back to the organ", () => {
  for (const topic of conditionTopics) {
    const scenes = learningParts(learnStepSections(topic.id)).flatMap((part) => part.kind === "section" ? [sceneFor(topic.id, part.section.title)] : []);
    assert.equal(new Set(scenes).size, scenes.length, topic.id + " repeats a drawing");
    assert.equal(scenes[0], "organ", topic.id);
    for (const scene of scenes) if (scene !== "organ") assert.ok(art.includes('case "' + scene + '"'), scene);
  }
  assert.equal(sceneFor("heart", "What caregivers can observe"), "scale");
  assert.equal(sceneFor("kidney", "What caregivers can observe"), "notice");
  assert.equal(sceneFor("stroke", "A new topic"), "organ");
});

test("drawings are decorative, carry no words and leave the meaning to the text", () => {
  assert.match(art, /accessibilityElementsHidden importantForAccessibility="no-hide-descendants"/);
  assert.doesNotMatch(art, /<Text|SvgText|TSpan/);
  assert.match(card, /accessibilityRole="header"/);
  assert.match(card, /accessibilityRole="progressbar"/);
  assert.match(read("src/components/LearnBlocks.tsx"), /<SignScene letter=\{current\.letter\}/);
});
