import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { learnSearchIndex, searchLearnHelp } from "../src/learnSearch.ts";
import { conditionTopics } from "../src/conditionReferences.ts";
import { specialistNames, specialists } from "../src/content.ts";
import { everydayTopics, learnCategory } from "../src/learnPresentation.ts";
import { everydayLessons, noticing } from "../src/lessons/everydayLessons.ts";

const index = learnSearchIndex([], conditionTopics);
const search = (query: string) => searchLearnHelp(index, query);
const ids = (query: string) => search(query).items.map((item) => item.id);

test("everyday words lead to guides that talk about them, without an alarm", () => {
  for (const [query, id] of [
    ["forgetting things", "dementia"], ["forgetful", "alzheimers"], ["confused", "dementia"], ["shaking", "parkinsons"], ["shaky hands", "parkinsons"],
    ["cough", "copd"], ["short of breath", "copd"], ["swollen legs", "heart"], ["swelling", "kidney"], ["falling", "parkinsons"],
    ["oxygen", "copd"], ["inhaler", "copd"], ["insulin", "diabetes"], ["sugar", "diabetes"], ["high blood pressure", "heart"],
    ["bathing", "dementia"], ["tired", "heart"], ["smoking", "copd"], ["pills", "medications"], ["diet", "diabetes"],
    ["arthritis", "7"], ["cancer", "2"], ["heart doctor", "1"], ["kidney doctor", "3"], ["blood pressure pills", "medications"],
  ]) {
    assert.ok(ids(query).includes(id), query + " -> " + ids(query));
    assert.equal(search(query).emergency, undefined, query);
  }
  assert.ok(!ids("high blood pressure").includes("diabetes"));
  assert.ok(search("cough").everyday);
});

test("possible emergencies show emergency help before any guide", () => {
  for (const query of ["chest pain", "heart attack", "can't breathe", "can’t breathe", "trouble breathing", "weak arm", "arm is numb", "face drooping",
    "slurred speech", "sudden confusion", "passed out", "fainting", "won't wake up", "seizure", "choking", "blue lips", "overdose", "bleeding"]) {
    assert.match(search(query).emergency ?? "", /emergency number right away/, query);
  }
  assert.equal(ids("weak arm")[0], "stroke");
  assert.equal(ids("chest pain")[0], "heart");
  assert.ok(search("I want to die").emergency);
  assert.deepEqual(search("I want to die").items, []);
});

test("condition names, typing and nonsense behave as before", () => {
  for (const query of ["stroke", "TIA", "mini stroke", "dementia", "stroke recovery", "kidney", "", "zzzz"]) assert.equal(search(query).emergency, undefined, query);
  assert.equal(ids("stroke")[0], "stroke");
  assert.equal(ids("mini stroke")[0], "tia");
  assert.deepEqual(ids("zzzz"), []);
  const everything = search("memory").items.map((item) => item.key);
  assert.equal(new Set(everything).size, everything.length);
});

test("the search screen puts emergency help first and hands the question on", () => {
  const screen = readFileSync(new URL("../src/components/LearnSearch.tsx", import.meta.url), "utf8");
  assert.ok(screen.indexOf("Get emergency help") < screen.indexOf("groupLearnResults(items).map"));
  assert.match(screen, /They can’t tell you the cause/);
  assert.match(screen, /onAssistant\(typed\)/);
});

test("every everyday topic teaches something, and every sign leads to a real place", () => {
  for (const topic of everydayTopics) {
    assert.ok(everydayLessons[topic.id].length >= 2, topic.id);
    for (const s of everydayLessons[topic.id]) assert.doesNotMatch(s.body, /\d+\s?(mg|ml|units?)\b/i);
  }
  for (const item of noticing) assert.ok(item.guide ? conditionTopics.some((t) => t.id === item.guide) : learnCategory(item.area), item.title);
});

test("each specialist has an everyday name", () => {
  assert.equal(specialistNames.length, specialists.length);
  for (const { plain, role } of specialistNames) assert.ok(/doctor$/.test(plain) && role);
});
