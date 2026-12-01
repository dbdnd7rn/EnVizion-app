import { topicById, referencesForCondition, questionsForCondition, safeReference } from "../conditionReferences.ts";
// Bounded education lookup. Only explicit educational requests enter this flow.
export type LearningGuide = { id: string; title: string; category: string; description: string; status: string; version: number; sections: { title: string; body: string }[]; url?: string };
export type LearningLink = { guideId?: string; topicId?: string };
export type LearningAnswer = { reply: string; action: null; learning: LearningLink; suggestions: string[] };
type Mode = "overview" | "questions" | "references";
type Request = { mode: Mode; topic: string } | { mode: "menu" };

const normalize = (value: string) => value.toLowerCase().replace(/[’']/g, "").replace(/[‐‑–—-]/g, " ").replace(/\s+/g, " ").trim();
const topics = [
  { label: "COPD", aliases: ["copd", "chronic obstructive pulmonary disease", "living with copd"], match: /\bcopd\b|chronic obstructive pulmonary disease/i },
  { label: "CHF", aliases: ["chf", "heart failure", "congestive heart failure", "understanding heart failure"], match: /\bchf\b|heart failure/i },
  { label: "Diabetes", aliases: ["diabetes"], match: /diabetes/i },
  { label: "Type 1 diabetes", aliases: ["type 1 diabetes"], match: /type[ -]?1 diabetes/i },
  { label: "Type 2 diabetes", aliases: ["type 2 diabetes"], match: /type[ -]?2 diabetes/i },
  { label: "Kidney disease", aliases: ["kidney disease", "kidney health"], match: /kidney|renal/i },
  { label: "Renal failure", aliases: ["kidney failure", "renal failure"], match: /kidney failure|renal failure/i },
  { label: "Dialysis", aliases: ["dialysis", "renal failure and dialysis"], match: /dialysis/i },
  { label: "Stroke", aliases: ["stroke", "stroke recovery", "after a stroke or tia", "stroke and tia"], match: /\bstroke\b/i },
  { label: "TIA", aliases: ["tia", "transient ischemic attack"], match: /\btia\b|transient ischemic attack/i },
  { label: "Dementia", aliases: ["dementia"], match: /dementia/i },
  { label: "Alzheimer’s disease", aliases: ["alzheimers", "alzheimers disease", "alzheimer disease"], match: /alzheimer/i },
  { label: "Memory care", aliases: ["memory care", "memory and neurological care", "memory & neurological care"], match: /memory/i },
  { label: "Parkinson’s disease", aliases: ["parkinsons", "parkinsons disease", "parkinson disease"], match: /parkinson/i },
];
function topicFor(value: string) { return topics.find(t => t.aliases.includes(normalize(value))); }
function catalogId(label: string): string | undefined {
  const key = normalize(label);
  const ids: Record<string,string> = {"copd":"copd","chf":"heart","diabetes":"diabetes","kidney disease":"kidney","renal failure":"renal-failure","dialysis":"dialysis","stroke":"stroke","tia":"tia","dementia":"dementia","alzheimers disease":"alzheimers","parkinsons disease":"parkinsons","memory care":"dementia"};
  return ids[key];
}

export function learningPromptForGuide(guide: Pick<LearningGuide, "id" | "title">) {
  const catalog = topicById(guide.id);
  if (catalog) {
    const exact = topics.find(t => catalogId(t.label) === catalog.id);
    if (exact) return "Learn about " + exact.label;
  }
  const explicit = topicFor(guide.title) ?? topicFor(guide.id);
  const inferred = topics.find(t => t.match.test(guide.title + " " + guide.id));
  return explicit || inferred ? "Learn about " + (explicit ?? inferred)!.label : "Browse condition guides";
}

export function parseLearningRequest(message: string): Request | null {
  const text = normalize(message).replace(/[?!.]+$/, "").trim();
  if (/^(learn about health conditions|browse condition guides|show disease guides|learn about diseases|condition education)$/.test(text)) return { mode: "menu" };
  const patterns: [Mode, RegExp][] = [
    ["questions", /^(?:questions (?:to ask|for) (?:my |our |the )?(?:doctor|clinician|healthcare provider|care team) (?:about|for)|questions (?:about|for)|what (?:questions )?should (?:i|we) ask (?:my |our |the )?(?:doctor|clinician|healthcare provider|care team) about) (.+)$/],
    ["references", /^(?:references (?:for|about)|resources (?:for|about)|trusted (?:references|resources) (?:for|about)|where can i learn (?:more )?about) (.+)$/],
    ["overview", /^(?:learn (?:more )?about|tell me about|explain|what is|what are|what does) (.+?)(?: mean)?$/],
  ];
  for (const [mode, pattern] of patterns) {
    const match = text.match(pattern);
    if (match && topicFor(match[1])) return { mode, topic: match[1] };
  }
  // Bare stroke/TIA may describe an emergency; require explicit education wording.
  if (topicFor(text) && !/\bstroke\b|\btia\b|transient ischemic attack/.test(text)) return { mode: "overview", topic: text };
  return null; // symptoms, diagnosis, treatment and open-ended clinical requests remain with the existing assistant.
}

const questionSection = (s: LearningGuide["sections"][number]) => /question|prepare|next visit|bring your notes|contact plan/i.test(s.title) || s.body.includes("?");
const disclaimer = "For education only. Ask your healthcare provider about individual care; this assistant cannot assess symptoms, diagnose or recommend treatment.";
const response = (reply: string, learning: LearningLink = {}, suggestions: string[] = []): LearningAnswer => ({ reply, action: null, learning, suggestions });

export function answerLearningRequest(request: Request, records: LearningGuide[]): LearningAnswer {
  // Independent publication check: never show drafts, even if a caller supplies them.
  const guides = records.filter(g => g.status === "published" && g.category === "Condition guide");
  if (request.mode === "menu") {
    if (!guides.length) return response("No published condition guides are available right now. Please check the learning library.");
    const labels = topics.filter(t => guides.some(g => t.match.test(g.title + " " + g.id))).map(t => t.label);
    return response("Choose a published learning guide:\n\n" + guides.map(g => "• " + g.title).join("\n") + "\n\n" + disclaimer, {}, labels.slice(0, 3).map(label => "Learn about " + label));
  }
  const topic = topicFor(request.topic);
  if (!topic) return response("I could not match that request to a condition. Browse the published learning library.");
  // Prefer explicit titles, then the related published condition guide. Never infer a
  // specific diagnosis from a broader guide: its actual title remains visible.
  const matches = guides.filter(g => topic.match.test(g.title + " " + g.id));
  const requested = normalize(request.topic);
  const exact = matches.find(g => normalize(g.title) === requested || normalize(g.id) === requested);
  const guide = exact ?? (matches.length === 1 ? matches[0] : undefined);
  const catalog = catalogId(topic.label);
  const external = catalog ? referencesForCondition(catalog) : [];
  const starters = catalog ? questionsForCondition(catalog) : [];
  const listReferences = external.map(r => "• " + r.label + "\n" + r.url).join("\n");
  if (!guide) {
    if (matches.length) return response("There is more than one related published guide. Open Learn & Support to choose the right one:\n" + matches.map(g => "• " + g.title).join("\n"), {}, ["Browse condition guides"]);
    const intro = "I couldn't find a published guide for " + topic.label + " yet. I won't substitute an unreviewed clinical answer.";
    const content = request.mode === "questions" && starters.length
      ? "\n\nConversation starters for your clinician:\n" + starters.map(q => "• " + q).join("\n")
      : listReferences ? "\n\nIndependent educational references:\n" + listReferences : "";
    return response(intro + content + "\n\n" + disclaimer, catalog ? {topicId: catalog} : {}, ["Browse condition guides"]);
  }
  const source = "Published guide: " + guide.title + " · version " + guide.version;
  const label = topic.label;
  const suggestions = ["Learn about " + label, "Questions for my doctor about " + label, "References for " + label].filter(s => s !== (request.mode === "overview" ? "Learn about " + label : request.mode === "questions" ? "Questions for my doctor about " + label : "References for " + label));
  let body: string;
  if (request.mode === "references") {
    const url = safeReference(guide.url);
    body = (url ? "Published guide reference:\n" + url : "No source link is attached to the published guide.") + (listReferences ? "\n\nAdditional external resources:\n" + listReferences : "") + "\nOpen the guide to follow the links.";
  } else {
    const selected = request.mode === "questions" ? guide.sections.filter(questionSection) : guide.sections.filter(s => !questionSection(s));
    // Whole approved sections only. Do not truncate a medical instruction mid-sentence.
    const excerpts: string[] = [];
    let length = 0;
    for (const section of selected) {
      const block = section.title + "\n" + section.body;
      if (length + block.length > 2200) break;
      excerpts.push(block);
      length += block.length + 2;
    }
    body = excerpts.length ? excerpts.join("\n\n") + (excerpts.length < selected.length ? "\n\nOpen the full guide for more." : "")
      : "Open the full published guide for the available education and questions. I don't have a short reviewed excerpt for this request.";
    if (request.mode === "questions" && starters.length) body += "\n\nAdditional conversation starters:\n" + starters.map(q => "• " + q).join("\n");
  }
  return response(source + "\n\n" + body + "\n\n" + disclaimer, { guideId: guide.id }, suggestions);
}
