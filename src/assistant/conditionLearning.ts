import { questionsForCondition, safeReference, type Reference } from "../conditionReferences.ts";
import { specialists } from "../content.ts";
import { availableDoctorVisitSuggestions, doctorVisitSpecialtyOptions } from "../doctorVisitQuestionSuggestions.ts";
import { learningParts, type LearnPart, type LearnSection } from "../learnPresentation.ts";
import { clean, intents, parseTutor, terms, type Intent, type LessonContext, type Request } from "./tutorIntent.ts";
import { BUILT_IN_LABEL, BUILT_IN_VERSION, builtInSections } from "../lessons/builtInLessons.ts";
import { lessonCue, usualHeading } from "../lessons/lessonCues.ts";
import { lessonQuizzes } from "../lessons/lessonQuizzes.ts";
import { subjects, subjectFor, specialistFor, specialistIndex, specialtyIds, titleFor, tutorReferences } from "./tutorTopics.ts";

export type LearningGuide = {
  id: string; title: string; category: string; description: string; status: string;
  version: number; sections: LearnSection[]; url?: string;
};
export type TutorCard = {
  context: LessonContext;
  title: string;
  text: string;
  source?: string;
  links?: Reference[];
  group?: Exclude<LearnPart, { kind: "section" }>;
  chapters?: number;
  choices?: string[];
  quiz?: { prompt: string; options: string[]; correct: number; reason: string };
};
export type LearningLink = { guideId?: string; topicId?: string; tutor?: TutorCard };
export type LearningAnswer = { reply: string; action: null; learning: LearningLink; suggestions: string[] };
export const parseLearningRequest = parseTutor;
export function learningPromptForGuide(guide: Pick<LearningGuide, "id" | "title">) {
  const label = titleFor(guide.id);
  if (label) return "Learn about " + label;
  const hits = subjects.filter(s => s.match.test(clean(guide.title)));
  return hits.length === 1 ? "Learn about " + hits[0].label : "Browse condition guides";
}

const aliases: Partial<Record<Intent, RegExp>> = {
  overview: /\b(overview|basics|what is|what happens|what does|understand|introduction|meaning|in brief)\b/,
  care: /\b(daily|home|communication|routine|caregiv\w*|support|safety|living with|care at home|care tips|help)\b/,
  treatment: /\b(treatment|rehab\w*|management|recovery|therap\w*|medication|medicines|procedures?|care options|inhalers)\b/,
  causes: /\b(causes?|risks?|triggers?|prevention|why|prevent)\b/,
  tests: /\b(tests?|labs?|diagnos\w*|screening|evaluation|assessment|examination|scans?|spirometry|imaging)\b/,
  symptoms: /\b(notice|symptoms?|common signs|what changes|recognizing|changes to watch)\b/,
  warning: /\b(emergency|red zone|urgent|contact|call|warning|help now|seek help|red flags)\b/,
  track: /\b(observe|observations?|baseline|tracking|track|monitor\w*|keep notes|record|log|notice)\b/,
  advocate: /\b(advoca\w*|speak up|coordinate|respite|care coordination)\b/,
  team: /\b(specialist|team|role)\b/,
};
const questionHeading = /^(?:.*\bquestions (?:for|to|you|caregivers)|questions$|prepare for|your next visit|what to ask|bring your notes)/i;
const isQuestion = (p: LearnPart) => p.kind === "section" && questionHeading.test(p.section.title);
const heading = (p: LearnPart) => p.kind === "section" ? p.section.title : p.kind === "zones" ? "Action zones" : "B.E. F.A.S.T.";
const body = (p: LearnPart) => p.kind === "section" ? p.section.body :
  (p.kind === "zones" ? p.zones : p.signs).map(x => x.section.title + "\n" + x.section.body).join("\n\n");

const generalWords = /^(done|general|alway|usual|typical|care|about|after|before|disease|condition|possible|well|lung|heart|kidney|brain|provider|clinician|daily|home|medical|life|sign|symptom|type|cause|change|test|treat|use|call|watch|track|someone|step|check|everyday|happen|work|patient|caregiver|good|person|people|commonly|patient|stage|lead|need|understand|better|help|affected|should|doe|basic|dail|example|first|teach|keep|problem|support|plan|mean|make|the|different|day|manage)$/;
const meaningful = (keywords: string[] = []) => keywords.filter(w => !generalWords.test(w));

// Only complete sections may be returned, never a fragment or a rewrite. A question about a test
// should get its explanation, not an appointment question mentioning that test.
function choosePart(parts: LearnPart[], request: Request) {
  const { mode, part, keywords = [] } = request;
  if (mode === "next" || mode === "previous") {
    return Math.min(parts.length - 1, Math.max(0, (part ?? (mode === "next" ? -1 : 1)) + (mode === "next" ? 1 : -1)));
  }
  if (mode === "simple" || mode === "visual") return part ?? 0;
  if (mode === "zones" || mode === "signs") return parts.findIndex(p => p.kind === (mode === "zones" ? "zones" : "beFast"));
  if (mode === "questions") return parts.findIndex(isQuestion);
  if (mode === "symptoms" && parts.some(p => p.kind === "beFast")) return parts.findIndex(p => p.kind === "beFast");
  if (mode === "warning") {
    const grouped = parts.findIndex(p => p.kind !== "section");
    if (grouped >= 0) return grouped;
  }
  const intent = aliases[mode];
  const weights = meaningful(keywords);
  let best = -1, high = 0;
  parts.forEach((p,i) => {
    if (isQuestion(p)) return;
    const name = clean(heading(p)), content = clean(body(p));
    const titleTerms = terms(name), contentTerms = terms(content);
    let score = intent?.test(name) ? 7 : intent?.test(content) ? 2 : 0;
    if (mode === "warning" && /^when to contact/.test(name)) score += 6;
    if (mode === "care" && /^(daily care|home care)/.test(name)) score += 5;
    if (mode === "treatment" && /^treatment/.test(name)) score += 4;
    if (mode === "overview" && !i) score += 2;
    if (mode === "search" && p.kind !== "section") score -= 2;
    let matched = 0;
    for (const w of weights) {
      if (titleTerms.includes(w)) { score += 12; matched++; }
      else if (contentTerms.includes(w)) { score += 5; matched++; }
    }
    if (weights.length && (mode === "overview" || mode === "causes" || mode === "search") &&
        (matched === 0 || (mode === "causes" && matched < Math.min(weights.length, 2)))) return;
    if (score > high) { high = score; best = i; }
  });
  if (best < 0 && mode === "overview" && !weights.length) return parts.findIndex(p => !isQuestion(p));
  return best;
}

function recordFor(id: string, records: LearningGuide[]) {
  const condition = !!subjectFor(id);
  const candidates = records.filter(g => condition ? g.category === "Condition guide" : g.category === "Specialist guide");
  const exact = candidates.find(g => g.id === id);
  if (exact || !condition) return exact;
  const named = candidates.filter(g => !titleFor(g.id) && clean(g.title) === clean(titleFor(id)));
  return named.length === 1 ? named[0] : undefined;
}
/** Built-in general education for the same subject. It never carries a published status or a review claim. */
function builtInFor(id: string): LearningGuide | undefined {
  const sections = builtInSections(id);
  return sections.length ? { id, title: titleFor(id) ?? id, category: "Built-in lesson", description: "", status: "built-in", version: BUILT_IN_VERSION, sections } : undefined;
}
const partsOf = (guide?: LearningGuide) => learningParts((guide?.sections ?? []).filter(s => s.title.trim() && s.body.trim()));
/** The published guide answers first. A built-in lesson fills in what it does not cover. */
function lessonFor(id: string, live: LearningGuide[], request: Request) {
  const published = recordFor(id, live), builtIn = builtInFor(id);
  if (!published || !builtIn) return published ?? builtIn;
  if (["next", "previous", "simple", "quiz"].includes(request.mode)) return request.version === BUILT_IN_VERSION ? builtIn : published;
  if (["questions", "references", "example"].includes(request.mode)) return published;
  // A question about one precise thing goes to the section on it. The published wording still wins if it has one.
  const cue = lessonCue(id, request.query ?? "", request.mode);
  if (cue && !published.sections.some(s => cue.test(s.title))) return builtIn;
  const at = (g: LearningGuide) => choosePart(partsOf(g), { ...request, part: request.version === g.version ? request.part : undefined });
  return at(published) < 0 && at(builtIn) >= 0 ? builtIn : published;
}
/** True when the question names something beyond its general intent, such as "causes of wandering". */
const specific = (request: Request) => meaningful(request.keywords).length > 0;
const isBuiltIn = (g?: LearningGuide) => g?.version === BUILT_IN_VERSION;
const contact = "Use the person’s own care plan. For individual advice, ask their healthcare team.";
const sources = (id: string, g?: LearningGuide) => {
  const url = safeReference(g?.url);
  return [...(url ? [{ label: "Guide source · " + new URL(url).hostname.replace(/^www\./,""), url }] : []), ...tutorReferences(id)]
    .filter((item,i,all) => safeReference(item.url) && all.findIndex(r => r.url === item.url) === i);
};
function buildAnswer(card: TutorCard, guide?: LearningGuide, suggestions: string[] = []): LearningAnswer {
  const { id, mode } = card.context;
  const full = [
    card.source, card.title, card.text, card.group && body(card.group),
    mode === "references" && card.links?.map(r => r.label + "\n" + r.url).join("\n"),
    card.quiz?.prompt, ...(card.quiz?.options ?? []), contact,
  ].filter(Boolean).join("\n\n");
  return {
    reply: full, action: null, suggestions,
    learning: { ...(guide && !isBuiltIn(guide) ? { guideId: guide.id } : subjectFor(id) ? { topicId: id } : {}), tutor: card },
  };
}
function localPractice(id: string): TutorCard["quiz"] {
  const subject = subjectFor(id);
  const index = specialistIndex(id);
  const correct = subject ? subjects.indexOf(subject) % 2 : index % 2;
  const other = (index + 2) % specialists.length;
  const options = subject ? [subject.note, "It was a difficult day. Things were different."] : [specialists[index][1], specialists[other][1]];
  return {
    prompt: subject ? "Which example gives the team a clearer picture?" : "What is the focus of this team?",
    options: correct ? options.reverse() : options, correct,
    reason: subject ? "A useful note gives a time and a specific observation, without guessing a diagnosis." : specialists[index][2],
  };
}

export function answerLearningRequest(request: Request, records: LearningGuide[], offline = false): LearningAnswer {
  // Publication is enforced again even if a caller accidentally passes managed records.
  const live = records.filter(g => g.status === "published");
  const { id, mode } = request;
  const context: LessonContext = { id, mode };
  if (mode === "menu" || mode === "specialties" || !titleFor(id)) {
    const team = mode === "specialties";
    const published = live.filter(g => g.category === "Condition guide").map(g => g.title);
    const result = buildAnswer({ context, title: team ? "Meet your care team" : "What would you like to learn?",
      text: team ? "Choose a specialist to explore their role." : "Choose a topic or type a question. You can ask for a picture, an example or a quick quiz.",
      choices: team ? specialtyIds : subjects.map(s => s.id) }, undefined, [team ? "Choose a topic" : "Explore specialists"]);
    if (published.length) result.reply += "\n" + published.join("\n");
    return result;
  }
  const guide = lessonFor(id, live, request);
  const title = titleFor(id);
  const index = specialistIndex(id);
  const links = sources(id, guide);
  const parts = partsOf(guide);
  const part = request.version === guide?.version ? request.part : undefined;
  const cue = lessonCue(id, request.query ?? "", mode) ?? (isBuiltIn(guide) && (mode === "track" || !specific(request)) ? usualHeading(id, mode) : undefined);
  const cued = cue ? parts.findIndex(p => p.kind === "section" && cue.test(p.section.title)) : -1;
  const at = cued >= 0 ? cued : choosePart(parts, { ...request, part });
  const selected = parts[at];
  const source = isBuiltIn(guide) ? BUILT_IN_LABEL : guide ? "Published guide: " + guide.title + " · version " + guide.version : undefined;
  const page = (n: number) => ({ ...context, part: n, version: guide?.version });
  const resume = { ...context, part: guide ? part : request.part, version: guide?.version ?? request.version };
  const label = id === "heart" ? "CHF" : title;
  const questions = index >= 0 ? availableDoctorVisitSuggestions(doctorVisitSpecialtyOptions[index], []).map(s => s.question) : questionsForCondition(id);
  const prompt = "Questions for my doctor about " + label;
  const defaults = [prompt, "Quick quiz", "Trusted sources"];
  const unavailable = offline ? "The published library is offline." : "I couldn't find a published guide for " + title + " yet.";
  const nav = (n: number) => [...(n + 1 < parts.length ? ["Next lesson"] : []), ...(n > 0 ? ["Previous lesson"] : []), ...defaults].slice(0, 3);
  if (request.compare) {
    const other = recordFor(request.compare, live) ?? builtInFor(request.compare);
    const a = parts[choosePart(parts, { id, mode: "overview" })];
    const bs = partsOf(other);
    const b = bs[choosePart(bs, { id: request.compare, mode: "overview" })];
    const both = a?.kind === "section" && b?.kind === "section" && body(a).length + body(b).length <= 2200;
    return buildAnswer({ context, title: title + " and " + titleFor(request.compare),
      text: both ? title + "\n" + body(a) + "\n\n" + titleFor(request.compare) + "\n" + body(b) : "I don’t have short introductions for both topics to compare. You can explore each separately.",
      source: both ? [...new Set([source, isBuiltIn(other) ? BUILT_IN_LABEL : "Published guide: " + other?.title + " · version " + other?.version])].join(" · ") : undefined,
      choices: [id, request.compare], links: [...links.slice(0,1), ...sources(request.compare,other).slice(0,1)] });
  }
  if (mode === "references") return buildAnswer({ context: resume, title: "Trusted sources", text: "Open a source to explore " + title + " in more depth.", links }, guide, [prompt, "Quick quiz"]);
  if (mode === "quiz") {
    // Use a complete published passage. Distractors are headings only, so
    // there is no fabricated clinical advice among the answer choices.
    const choices = parts.filter(p => p.kind === "section" && !isQuestion(p) && !/warning|urgent|emergency/i.test(heading(p)) && body(p).length <= 480);
    const which = choices.length ? ((part ?? -1) + 1) % choices.length : 0;
    const target = choices[which];
    let quiz = localPractice(id);
    const written = isBuiltIn(guide) ? lessonQuizzes[id] : undefined;
    if (written) {
      const n = ((request.part ?? -1) + 1) % written.length;
      const [prompt, right, other, reason] = written[n], correct = (n + subjects.findIndex(s => s.id === id)) % 2;
      return buildAnswer({ context: page(n), title: "Quick quiz", text: "", source,
        quiz: { prompt, options: correct ? [other, right] : [right, other], correct, reason } }, guide, ["Quiz me again", "Show an example", "Choose a topic"]);
    }
    if (choices.length >= 2) {
      const correct = which % 2;
      const options = [heading(target), heading(choices[(which + 1) % choices.length])];
      quiz = { prompt: body(target) + "\n\nWhich topic does this describe?", options: correct ? options.reverse() : options, correct, reason: "The passage comes from “" + heading(target) + "”." };
    }
    return buildAnswer({ context: page(choices.length >= 2 ? parts.indexOf(target) : part ?? 0), title: "Quick quiz", text: "", quiz, source: choices.length >= 2 ? source : undefined }, guide, ["Show an example", "Choose a topic"]);
  }
  if (mode === "example") return buildAnswer({ context: resume, title: "A practice example",
    text: subjectFor(id)?.note ?? specialists[index][2], source: "Practice only · no care record is used or saved" }, guide, ["What should I track?", prompt, "Quick quiz"]);
  if (mode === "questions") {
    const quote = selected && body(selected).length <= 1200 ? body(selected) + "\n\n" : "";
    return buildAnswer({ context: resume, title: "Questions for the care team", source: quote ? source : undefined,
      text: (!guide && index < 0 ? unavailable + "\n\n" : "") + quote + "Conversation starters\n" + questions.map(q => "• " + q).join("\n\n") }, guide, ["What should I track?", "Quick quiz", "Trusted sources"]);
  }
  // Offer the source closest to the section on screen, or the first one.
  const relevant = (name: string) => {
    const wanted = terms(name);
    const score = (r: Reference) => terms(r.label).filter(w => wanted.includes(w)).length;
    return links.map((r, i) => ({ r, i })).sort((a, b) => score(b.r) - score(a.r) || a.i - b.i).map(x => x.r);
  };
  const who = index >= 0 ? index : specialistFor(id);
  if ((mode === "team" || (index >= 0 && !selected && (mode === "overview" || mode === "care" || mode === "simple" || mode === "visual"))) && who !== undefined) {
    const [role, focus, tip] = specialists[who];
    return buildAnswer({ context, title: role, text: focus + ".\n\n" + tip,
      source: "EnVizion · Care team directory", links: links.slice(0,1) }, guide, defaults);
  }
  if (selected) {
    if (body(selected).length > 2200) return buildAnswer({ context: page(at), title, source,
      text: "I don't have a short reviewed excerpt for this request. Open the guide for the whole section." }, guide, nav(at));
    return buildAnswer({ context: page(at), title: heading(selected), source, chapters: parts.length,
      text: selected.kind === "section" ? (mode === "simple"
        ? body(selected).replace(/([.!?]) +(?=[A-Z])/g, "$1\n\n") : body(selected)) : "",
      ...(selected.kind !== "section" ? { group: selected } : {}),
      links: relevant(heading(selected)).slice(0,1) }, guide, nav(at));
  }
  const refScore = (r: Reference) => (request.keywords ?? []).filter(w => terms(r.label).includes(w)).length * 2 +
    Number((aliases[mode] ?? intents[mode as keyof typeof intents])?.test(clean(r.label)) ?? false);
  links.sort((a,b) => refScore(b) - refScore(a));
  const tip = mode === "track" ? subjectFor(id)?.note : undefined;
  const directoryTip = who !== undefined ? specialists[who][2] : "";
  const promptIndex = mode === "treatment" ? 1 : mode === "warning" ? questions.length-1 : 0;
  return buildAnswer({
    context: resume, title, links: links.slice(0,2),
    text: (guide ? "I couldn’t find that in the " + title + " lessons." : index >= 0 ? "That detail isn’t in the specialist directory." : unavailable)
      + "\n\n" + (tip ? "Here’s an example of a factual note.\n" + tip : (guide ? "" : directoryTip + "\n\n") + "One useful question for the team is “" + questions[promptIndex] + "”"),
  }, guide, defaults);
}
