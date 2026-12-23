import { safeReference } from "../conditionReferences.ts";
import { specialistIndex, subjectFor } from "./tutorTopics.ts";
import type { LearnSection } from "../learnPresentation.ts";

// A paste into an existing draft is just a local edit. Never accept role,
// approval, id, version, or other record metadata as a patch.
export function readLessonDraft(text: string, target: { id: string; category: string; status: string }) {
  const category = subjectFor(target.id) ? "Condition guide" : specialistIndex(target.id) >= 0 ? "Specialist guide" : undefined;
  if (!category || target.status !== "draft" || target.category !== category)
    throw new Error("Choose the matching editable draft first.");
  if (text.length > 60000) throw new Error("Paste one lesson at a time.");
  let data;
  try { data = JSON.parse(text); }
  catch { throw new Error("Paste the complete text copied from the lesson review."); }
  if (!data || data.status !== "draft" || data.id !== target.id || data.category !== category)
    throw new Error("This lesson does not match the open draft.");
  if (!Array.isArray(data.sections) || !data.sections.length || data.sections.length > 32)
    throw new Error("Expected between 1 and 32 sections.");
  const sections: LearnSection[] = data.sections.map((part: LearnSection) => {
    if (typeof part?.title !== "string" || !part.title.trim() || part.title.length > 150 ||
        typeof part.body !== "string" || !part.body.trim() || part.body.length > 2200)
      throw new Error("A section is incomplete or too long. Check the lesson text.");
    return { title: part.title.trim(), body: part.body.trim() };
  });
  const url = typeof data.url === "string" && safeReference(data.url);
  if (!url) throw new Error("The lesson needs an HTTPS source link.");
  return { sections, url };
}
