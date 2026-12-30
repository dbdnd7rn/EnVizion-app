import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { finishTrack, forgetPlace, latestPlace, placeHint, readPlaces, rememberPart, rememberTrack, resumePart, type LearnPlaces } from "../src/learnProgress.ts";
import { learningParts } from "../src/learnPresentation.ts";
import { learnStepSections } from "../src/lessons/builtInLessons.ts";

const heart = { id: "heart", title: "Heart failure" };
const parts = learningParts(learnStepSections("heart"));
const source = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("a caregiver comes back to the page they left, for every condition and page", () => {
  for (const id of ["heart", "copd", "stroke", "tia", "dementia", "dialysis"]) {
    const pages = learningParts(learnStepSections(id));
    for (let page = 1; page < pages.length; page++) {
      const saved = readPlaces(JSON.stringify(rememberPart({}, { id, title: id }, pages, page, 1)));
      assert.equal(resumePart(saved[id], pages), page, id + " page " + (page + 1));
    }
  }
  assert.equal(resumePart(undefined, parts), 0);
});

test("going back to page 1, or finishing, leaves nothing to continue", () => {
  const reading = rememberPart({}, heart, parts, 2, 1);
  assert.equal(placeHint(reading.heart), "Page 3 of " + parts.length);
  assert.deepEqual(rememberPart(reading, heart, parts, 0, 2), {});
  assert.deepEqual(forgetPlace(reading, "heart"), {});
  assert.equal(rememberPart({}, heart, parts, 99, 1).heart, undefined);
});

test("the newest guide is offered first and step 2 is remembered", () => {
  let places: LearnPlaces = rememberPart({}, heart, parts, 2, 10);
  places = rememberPart(places, { id: "copd", title: "COPD" }, learningParts(learnStepSections("copd")), 1, 20);
  assert.equal(latestPlace(places)!.id, "copd");
  places = rememberTrack(places, heart, parts.length, 30);
  assert.equal(latestPlace(places)!.id, "heart");
  assert.equal(placeHint(places.heart), "Step 2: Track");
  assert.equal(resumePart(places.heart, parts), 0);
  for (let i = 0; i < 30; i++) places = rememberTrack(places, { id: "g" + i, title: "g" }, 1, 100 + i);
  assert.equal(Object.keys(places).length, 12);
});

test("finishing Track keeps the page of someone who is still reading", () => {
  const reading = rememberPart({}, heart, parts, 3, 1);
  assert.equal(resumePart(finishTrack(reading, "heart").heart, parts), 3);
  assert.deepEqual(finishTrack(rememberTrack(reading, heart, parts.length, 2), "heart"), {});
  assert.deepEqual(finishTrack({}, "heart"), {});
  const guide = source("src/screens/SupportScreens.tsx");
  assert.match(guide, /const finishTracking = \(\) => progress\.update\(places => finishTrack\(places, g\.id\)\);/);
});

test("an updated guide opens on the same lesson, and never past its end", () => {
  const saved = rememberPart({}, heart, parts, 2, 1).heart;
  assert.equal(resumePart(saved, [...parts].reverse()), parts.length - 3);
  assert.equal(resumePart({ ...saved, heading: "Removed lesson", part: 9 }, parts), parts.length - 1);
  assert.equal(resumePart(saved, []), 0);
});

test("damaged storage is ignored", () => {
  for (const raw of [null, "", "nope", "[]", "null", '{"heart":null}', '{"heart":{"id":"copd"}}', '{"heart":{"id":"heart","title":"x","step":"Learn","part":-1,"total":5,"heading":"","at":1}}'])
    assert.deepEqual(readPlaces(raw), {}, String(raw));
});

test("the place is kept per account, and Learn offers continue and start over", () => {
  const store = source("src/useLearnProgress.ts");
  assert.match(store, /"envizion\.learn-progress\.v1\." \+ userId/);
  assert.match(store, /snapshot\.userId !== userId/);
  assert.match(source("src/screens/MainScreens.tsx"), /<ContinueLearning place=\{place\}/);
  const guide = source("src/screens/SupportScreens.tsx");
  assert.match(guide, /Start this guide over/);
  assert.match(guide, /rememberPart\(places, g, parts, next, Date\.now\(\)\)/);
});
