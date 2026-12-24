// Built-in general education, so Learn and the tutor can teach before (and alongside) published guides.
// A published guide always comes first. These lessons are never described as clinically reviewed.
import type { LearnSection } from "../learnPresentation.ts";
import { coreLessons } from "./coreLessons.ts";
import { moreLessons } from "./moreLessons.ts";

/** Published guides start at version 1, so 0 marks a built-in lesson in the conversation context. */
export const BUILT_IN_VERSION = 0;
export const BUILT_IN_LABEL = "EnVizion lesson · general education, not personal medical advice";

/** The short set shown one part at a time in the Learn step. */
export const learnStepSections = (id: string): LearnSection[] => (Object.hasOwn(coreLessons, id) ? coreLessons[id] : []);

/** Everything the tutor can teach on one subject. */
export function builtInSections(id: string): LearnSection[] {
  return [...learnStepSections(id), ...(Object.hasOwn(moreLessons, id) ? moreLessons[id] : [])];
}
