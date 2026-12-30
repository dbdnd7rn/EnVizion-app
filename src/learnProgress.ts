// Where a caregiver stopped reading, so Learn can carry on from the same page.
// It holds the guide and page only, never answers, readings or anything about the person receiving care.
import type { learningParts } from "./learnPresentation.ts";

type Part = ReturnType<typeof learningParts>[number];
export type LearnPlace = {
  id: string;
  title: string;
  step: "Learn" | "Track";
  part: number;
  total: number;
  /** The page's heading, so an edited guide still opens on the right page. */
  heading: string;
  at: number;
};
export type LearnPlaces = Record<string, LearnPlace>;
const MAX_PLACES = 12;

export const partHeading = (part?: Part) => !part ? "" : part.kind === "section" ? part.section.title : part.kind;

/** Page 1 is a fresh start, so only later pages are worth coming back to. */
export function rememberPart(places: LearnPlaces, guide: { id: string; title: string }, parts: Part[], part: number, at: number): LearnPlaces {
  if (part <= 0 || part >= parts.length) return forgetPlace(places, guide.id);
  return keep(places, { id: guide.id, title: guide.title, step: "Learn", part, total: parts.length, heading: partHeading(parts[part]), at });
}
export function rememberTrack(places: LearnPlaces, guide: { id: string; title: string }, total: number, at: number): LearnPlaces {
  return keep(places, { id: guide.id, title: guide.title, step: "Track", part: 0, total, heading: "", at });
}
export function forgetPlace(places: LearnPlaces, id: string): LearnPlaces {
  const { [id]: _removed, ...rest } = places;
  return rest;
}
/** Finishing step 2 ends the guide for someone who read their way there. Opening Track on its own keeps their page. */
export function finishTrack(places: LearnPlaces, id: string): LearnPlaces {
  return places[id]?.step === "Track" ? forgetPlace(places, id) : places;
}
function keep(places: LearnPlaces, place: LearnPlace): LearnPlaces {
  return Object.fromEntries(Object.values({ ...places, [place.id]: place }).sort((a, b) => b.at - a.at).slice(0, MAX_PLACES).map((p) => [p.id, p]));
}

/** The page to open on. The heading wins, because parts can move when a guide is updated. */
export function resumePart(place: LearnPlace | undefined, parts: Part[]): number {
  if (!place || place.step !== "Learn" || !parts.length) return 0;
  const found = parts.findIndex((part) => partHeading(part) === place.heading);
  return found >= 0 ? found : Math.min(place.part, parts.length - 1);
}
export const latestPlace = (places: LearnPlaces): LearnPlace | undefined => Object.values(places).sort((a, b) => b.at - a.at)[0];
export const placeHint = (place: LearnPlace) => place.step === "Track" ? "Step 2: Track" : "Page " + (place.part + 1) + " of " + place.total;

/** Saved text can be old or damaged. Anything unexpected is dropped instead of breaking Learn. */
export function readPlaces(raw: string | null): LearnPlaces {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value as Record<string, Partial<LearnPlace>>).filter(([id, p]) =>
      !!p && !!id && id.length <= 160 && p.id === id && typeof p.title === "string" && (p.step === "Learn" || p.step === "Track") && typeof p.heading === "string"
      && Number.isInteger(p.part) && p.part! >= 0 && Number.isInteger(p.total) && p.total! > p.part! && Number.isFinite(p.at))
      .sort(([, a], [, b]) => b.at! - a.at!).slice(0, MAX_PLACES)) as LearnPlaces;
  } catch {
    return {};
  }
}
