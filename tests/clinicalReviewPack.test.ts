import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { conditionTopics, safeReference } from "../src/conditionReferences.ts";
import { isQuestionSection } from "../src/conditionJourney.ts";
import { learningParts, actionZones, beFastSigns } from "../src/learnPresentation.ts";

type Section = { title: string; body: string };
type Candidate = {
  slug: string;
  title: string;
  category: string;
  status: string;
  sections: Section[];
  source_url: string;
  references: { id: string; label: string; url: string }[];
  section_sources: { title: string; reference_ids: string[] }[];
  visual_review: { type: string; name: string; note: string }[];
};
const pack = JSON.parse(readFileSync(new URL("../docs/clinical-review/condition-guides-v2.json", import.meta.url), "utf8")) as { format: string; status: string; guides: Candidate[] };

test("editorial review package covers every catalog condition exactly once and remains draft-only", () => {
  assert.equal(pack.status, "draft");
  assert.deepEqual(pack.guides.map(g => g.slug).sort(), conditionTopics.map(t => t.id).sort());
  for (const guide of pack.guides) {
    assert.equal(guide.status, "draft", guide.slug);
    assert.equal(guide.category, "Condition guide");
    assert.ok(guide.title.trim());
    assert.ok(guide.sections.length >= 5, guide.slug);
    assert.equal(safeReference(guide.source_url), guide.source_url);
    assert.ok(guide.references.some(r => r.url === guide.source_url));
    assert.ok(guide.visual_review.length >= 1);
  }
});

test("each lesson includes traceable sources and renders exactly once in the two-step Learn flow", () => {
  for (const guide of pack.guides) {
    assert.equal(new Set(guide.sections.map(s => s.title)).size, guide.sections.length, guide.slug);
    assert.equal(guide.sections.length, guide.section_sources.length, guide.slug);
    const ids = new Set(guide.references.map(r => r.id));
    assert.equal(ids.size, guide.references.length, guide.slug);
    for (const ref of guide.references) assert.equal(safeReference(ref.url), ref.url);
    guide.sections.forEach((section, i) => {
      assert.ok(section.title.trim() && section.body.trim(), guide.slug);
      assert.equal(isQuestionSection(section), false, guide.slug + ": " + section.title);
      const mapping = guide.section_sources[i];
      assert.equal(mapping.title, section.title);
      assert.ok(mapping.reference_ids.length > 0);
      assert.ok(mapping.reference_ids.every(id => ids.has(id)));
    });
    const rendered = learningParts(guide.sections).flatMap(part =>
      part.kind === "section" ? [part.section] :
      part.kind === "zones" ? part.zones.map(z => z.section) :
      part.signs.map(s => s.section));
    assert.equal(rendered.length, guide.sections.length, guide.slug);
    assert.equal(new Set(rendered).size, guide.sections.length, guide.slug);
  }
});

test("stroke and TIA activate all six existing B.E. F.A.S.T. signs; COPD and CHF activate all action zones", () => {
  for (const slug of ["stroke", "tia"]) {
    const guide = pack.guides.find(g => g.slug === slug)!;
    assert.equal(beFastSigns(guide.sections).map(s => s.letter).join(""), "BEFAST");
  }
  for (const slug of ["copd", "heart"]) {
    const guide = pack.guides.find(g => g.slug === slug)!;
    assert.deepEqual(actionZones(guide.sections).map(z => z.zone), ["green", "yellow", "red"]);
  }
});
