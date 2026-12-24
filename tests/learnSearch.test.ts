import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { groupLearnResults, highlightTitle, learnSearchIndex, learnSearchSuggestions, searchLearn } from "../src/learnSearch.ts";
import { conditionTopics } from "../src/conditionReferences.ts";

const index = learnSearchIndex([], conditionTopics);
const ids = (query: string) => searchLearn(index, query).items.map((item) => item.id);

test("every suggested search finds something before any guide is published", () => {
  for (const term of learnSearchSuggestions) {
    const result = searchLearn(index, term);
    assert.ok(result.exact && result.items.length > 0, term);
  }
});

test("the best match comes first, and typing part of a word is enough", () => {
  assert.equal(ids("stroke")[0], "stroke");
  assert.ok(ids("stroke").includes("tia"));
  assert.equal(ids("mini stroke")[0], "tia");
  assert.equal(ids("diab")[0], "diabetes");
  assert.equal(ids("what is dementia")[0], "dementia");
  assert.equal(ids("CHF")[0], "heart");
});

test("common misspellings still find the condition", () => {
  for (const [typed, id] of [["alzhiemers", "alzheimers"], ["alzheimer's", "alzheimers"], ["alzheimer’s", "alzheimers"],
    ["parkinsons", "parkinsons"], ["parkisons", "parkinsons"], ["diabetis", "diabetes"], ["demensia", "dementia"],
    ["dialisis", "dialysis"], ["stoke", "stroke"], ["kidneys", "kidney"]]) {
    assert.ok(ids(typed).includes(id), typed);
    assert.ok(searchLearn(index, typed).exact, typed);
  }
});

test("a correctly typed word never brings in lookalike words", () => {
  // "heart" is one letter from the start of "health", which appears in every area name.
  assert.deepEqual(searchLearn(index, "heart").items.map((item) => item.title), ["Congestive heart failure (CHF)", "Heart doctor"]);
});

test("partial matches are labelled as close, and nonsense finds nothing", () => {
  assert.equal(searchLearn(index, "memory loss").exact, false);
  assert.ok(ids("memory loss").includes("dementia"));
  assert.deepEqual(searchLearn(index, "zzzz"), { items: [], exact: false });
  assert.deepEqual(searchLearn(index, "   "), { items: [], exact: true });
});

test("published guides replace catalog topics, and specialists and everyday care are included", () => {
  const guides = [
    { id: "copd", title: "Living with COPD", icon: "book-outline", category: "Condition guide", description: "", readTime: "6 min" },
    { id: "rights", title: "Your voice matters", icon: "book-outline", category: "Patient rights", description: "Speaking up at visits" },
  ];
  const mixed = learnSearchIndex(guides, conditionTopics);
  assert.equal(mixed.filter((item) => item.kind === "condition" && item.id === "copd").length, 1);
  assert.equal(searchLearn(mixed, "breathing").items[0].title, "Living with COPD");
  assert.equal(searchLearn(mixed, "speaking").items[0].id, "rights");
  assert.equal(new Set(mixed.map((item) => item.key)).size, mixed.length);
  const kinds = groupLearnResults(searchLearn(mixed, "kidney").items).map((group) => group.title);
  assert.deepEqual(kinds, ["Conditions", "Specialists"]);
  assert.equal(searchLearn(mixed, "cardiologist").items[0].title, "Heart doctor");
  assert.equal(searchLearn(mixed, "cardiology").items[0].title, "Heart doctor");
  assert.equal(searchLearn(mixed, "medication").items[0].kind, "topic");
});

test("highlighting never changes the title", () => {
  for (const [title, query] of [["Kidney disease", "kid"], ["Alzheimer’s disease", "alz dis"], ["COPD", "x"], ["Stroke", ""]]) {
    assert.equal(highlightTitle(title, query).map((part) => part.text).join(""), title);
  }
  assert.deepEqual(highlightTitle("Kidney disease", "kid")[0], { text: "Kid", hit: true });
  assert.ok(!highlightTitle("Kidney disease", "ease").some((part) => part.hit), "only the start of a word is highlighted");
});

test("the search field cannot trigger the iPhone page zoom or a square browser outline", () => {
  const screen = readFileSync(new URL("../src/components/LearnSearch.tsx", import.meta.url), "utf8");
  const field = screen.slice(screen.indexOf("<TextInput ref"), screen.indexOf("}} />", screen.indexOf("<TextInput ref")));
  const size = Number(field.match(/fontSize: (\d+)/)?.[1]);
  assert.ok(size >= 16);
  assert.match(field, /outlineStyle: "none"/);
  assert.match(screen, /accessibilityLabel="Clear search"/);
});
