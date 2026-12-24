import type { CareAIAnswer } from "./validateAssistantDraft.ts";
import { lessonCue } from "../lessons/lessonCues.ts";
import { specialtyIds, specialtyMatchers, subjects, titleFor } from "./tutorTopics.ts";

export const clean = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export const intents = {
  questions: /\b(questions?|ask|discuss|visit prep|bring)\b/,
  references: /\b(read more|learn more about|links?|sources?|resources?|references?|videos?|websites?)\b/,
  quiz: /\b(quiz|practice question|test me|check my understanding)\b/,
  example: /\b(example|sample|scenario|show me how to record)\b/,
  advocate: /\b(advoca\w*|speak up|coordinate|coordination|respite)\b/,
  signs: /\b(be ?fast|b e f a s t|fast acronym|stroke warning signs)\b/,
  zones: /\b(zones?|action (plan|guide)|traffic light|green yellow|red yellow)\b/,
  warning: /\b(warning|urgent|emergenc\w*|red flags?|danger|when (to|should|do) (we |i )?(call|contact)|call for help)\b/,
  track: /\b(track\w*|log\w*|monitor\w*|observe|observations?|watch (for|out)|record|keep (notes|an eye)|baseline|measurements?)\b/,
  causes: /\b(causes?|caused|triggers?|risk factors?|risks?|prevention|prevent|why|genetics|hereditary)\b/,
  tests: /\b(tests?|tested|evaluation|exam\w*|diagnos\w*|labs?|screening|checkup|scans?|assessments?)\b/,
  treatment: /\b(treat\w*|therap\w*|options?|medicin\w*|medications?|drugs?|manage\w*|rehab\w*|recovery|procedures?)\b/,
  symptoms: /\b(symptoms?|signs?|changes?|recognize|recognise|look like|notice|tell if|feel like|progress\w*)\b/,
  care: /\b(home|routines?|support|live with|caregiv\w*|caring|help|daily|care for|safety|living with|day to day)\b/,
  team: /\b(which (doctor|specialist)|who (treats|manages|can help|looks after)|care team|specialists?)\b/,
  simple: /\b(simpl\w*|easier|plain (english|language)|in other words|summari\w*|like im|like i am|again|break it down|dont understand)\b/,
  visual: /\b(show me|illustrat\w*|picture|diagram|visual\w*|draw)\b/,
  overview: /\b(overview|basics?|what (is|are|does)|whats|explain|teach|understand|about|introduction|define|meaning|mean)\b/,
};
export type Intent = keyof typeof intents | "next" | "previous" | "menu" | "specialties" | "search";
export type LessonContext = { id: string; part?: number; version?: number; mode: Intent };
export type Request = { id: string; mode: Intent; keywords?: string[]; compare?: string; part?: number; version?: number; query?: string };
const normalized = (s: string) => clean(s)
  .replace(/\b(dialisis|diaylsis|dyalisis)\b/g, "dialysis")
  .replace(/\b(diabetis|diabeties)\b/g, "diabetes")
  .replace(/\balzheimers? disease\b/g, "alzheimers")
  .replace(/\b(alzeimers|alzhimers)\b/g,"alzheimers")
  .replace(/\b(parkinsons disease|parkinsons desease)\b/g,"parkinsons")
  .replace(/\bb e f a s t\b/g, "be fast").replace(/\bmini stroke\b/g, "ministroke");

// Run before consent prompts, network requests and all educational routing.
// These are conservative boundaries, never a classification of a person's condition.
export function learningSafety(message: string): CareAIAnswer | undefined {
  const s = normalized(message);
  if (/\b(suicid\w*|kill myself|end my life|self harm|hurt myself|cant stay safe|cannot stay safe|want to die)\b/.test(s)) {
    return { reply: "I’m sorry this is happening. Reach out to someone you trust now. If you might act on these thoughts or cannot stay safe, call local emergency services now. This chat cannot provide crisis care.",
      action: null, resource: { destination: "Emergency", label: "Open emergency information" } };
  }
  const emergency = /\b(chest (pain|pressure)|unconscious|unresponsive|passed out|fainted|wont wake|not (waking|responding|breathing)|overdose\w*|severe bleeding|coughing (up )?blood|choking|gasping|seizure now|(?:blue|grey|gray|bluish) (lips|face|fingers)|lips (?:are |turning )?(blue|grey|gray)|(?:cant|cannot|can t|unable to|struggling to|hard to|difficult to) (?:catch (?:my|his|her|their) breath|breathe|speak|talk)|(?:trouble|difficulty|problems?) breathing|severe (breathlessness|shortness of breath)|(?:face|facial|mouth) (?:is )?(droop\w*|numb\w*)|slur\w* (?:his |her |their |my )?(?:words|speech)|speech (?:is |was )?slur\w*|one sided (?:weakness|numbness)|(?:sudden\w*|new) .{0,26}(?:weak\w*|numb\w*|confus\w*|vision|balance|speech|headache|blind\w*)|(?:arm|leg) (?:is |went )?(?:weak|numb)|(?:may be|might be|having|possible|suspect\w*|think .{0,18}) (?:a )?(stroke|tia|ministroke)|emergency now)\b/.test(s);
  const personal = /\b(i (have|had|feel|am|think|might)|im (feeling|having)|my (mum|dads?|moms?|fathers?|mothers?|wife|husband|patient|client|grand\w*|son|daughter|loved one)|he|she|they|someone|patient|right now|just happened|today|yesterday|happening|went away)\b/.test(s);
  const personalReading = /\b(?:o2|spo2|sats?|oxygen|sugar|blood glucose|glucose|bp|blood pressure|pulse|heart rate|temperature)\b.{0,26}\b\d{2,3}\b/.test(s) || /\b\d{3}\/\d{2,3}\b/.test(message);
  const generalMechanism = /^why (?:does|can|is) (?:copd|heart failure) (?:make it hard to breathe|cause (?:trouble breathing|difficulty breathing))$/.test(s);
  if ((emergency && !generalMechanism) || /\b(cant|cannot|unable to) (move|lift|raise) (my |their |his |her |one )?(arm|leg|side)\b/.test(s)
    || /\b(?:collapsed|not breathing|stopped breathing|lost consciousness|cant catch (my |their |her |his )?breath|very short of breath|slurred speech|suddenly confused|cant wake|new confusion|blood sugar (is )?dangerously low|has overdosed)\b/.test(s) || /^(stroke|tia|ministroke|emergency|help now)$/.test(s)
    || /\b(?:breathless at rest|shortness of breath at rest|(?:face|mouth) (?:is |was )?droop\w*|weakness (?:on|down) one side|(?:vision|sight) (?:has )?(?:gone|lost|suddenly)|(?:can t|cant|cannot|unable to|wont) (?:wake up|swallow|use (?:his |her |my |their )?arm)|not able to (speak|breathe)|overdos\w*|took too much (insulin|medicine|medication)|severe shortness of breath)\b/.test(s)
    || (personal && /\b(stroke|tia|ministroke|short of breath|breathless|breathing (is )?(worse|difficult)|cannot move|low oxygen|emergency)\b/.test(s)
      && !/\b(rehab\w*|recovery|recovering|after (a |the )?stroke|history of)\b/.test(s))) {
    return { reply: "If these symptoms are happening now or you suspect a stroke, call local emergency services immediately, even if stroke signs have passed. Don’t wait for a chat reply. I can’t assess an emergency or call for you.",
      action: null, resource: { destination: "Emergency", label: "Open emergency information" } };
  }
  if (/\b(?:fever|infection)\b/.test(s) && /\b(chemo\w*|oncology|cancer treatment|immunosuppress\w*)\b/.test(s)) {
    return { reply: "A fever during chemotherapy is a medical emergency. Signs of infection during immune-suppressing treatment can also be urgent. Follow the team’s emergency instructions and contact them immediately. If you cannot reach them, seek urgent medical care now. For severe symptoms call local emergency services.", action: null, resource: { destination:"CareContacts", label:"Open care contacts" } };
  }
  if ((/\bshould (i|we) call\b/.test(s) && !/\b(when|who|whom|which)\b/.test(s)) || personalReading || /\b(?:what (?:medicine|medication|dose|drug|treatment) (?:can|should)|(?<!\btests? )diagnose|prescribe|what is (?:wrong with|causing my)|how many units|units of insulin|(?:oxygen|glucose|blood sugar|insulin) (?:setting|target|dose|flow rate) (?:for|should)|should (?:i|we) (?:go|wait)|do (?:we|i) need (?:a doctor|an ambulance)|is (?:my|his|her|their) (?:level|reading)|can (?:we|i) (?:increase|reduce|lower|adjust|raise)|what should i give|how (?:much|many) (?:should|can) (?:i|we) (?:give|use|take))\b/.test(s) || /\b(what should (i|we) do (right )?now|is (this|that) (an )?emergency|am i having|can you diagnose|can i (give|stop)|what (oxygen|sugar|glucose|blood pressure|weight) (level|reading|target) (should|is safe)|is (his|her|my|their) .{1,28}(too high|too low|safe|normal)|(?:he|she|they|my (dad|mom|mother|father)) (missed|skipped) (a |his |her |their )?(dialysis|treatment|medicine))\b/.test(s)
    || /\b(dos(es?|ing|age)|prescribe|diagnose me|do (i|we|they) have|does (he|she|my \w+) have|is (it|this|that) (safe|normal|serious|a stroke)|how (much|many|often) .{0,40}(give|take|use|oxygen|insulin|tablets?|pills?|units?|medicine|fluid|water)|(?:change|adjust|turn up|raise|lower|reduce|increase|decrease|double|skip|stop|start) .{0,28}(oxygen|medicine|insulin|meds?|medication|inhaler|prescription)|(?:should|can|could|may) (?:i|we|he|she|they|my \w+) .{0,26}(?:take|stop|start|skip|give|change|increase|use|double|inject|wait)|(?:\d+) (mg|ml|litres?|liters?|units?|mmhg|mmol|lpm))\b/.test(s) ||
    (personal && /\b(wheezing|pain|fever|dizzy|coughing|breathless|vomiting|swell\w*|swollen|symptoms? now|not feeling well|low blood sugar|getting worse|confused|shaking)\b/.test(s))) {
    return { reply: "I can explain general topics, but I can’t assess symptoms, diagnose, set targets or change treatment. Follow the person’s written instructions and contact their clinician or pharmacist promptly. For severe or sudden symptoms, seek local emergency help now.",
      action: null, resource: { destination: "CareContacts", label: "Open care contacts" } };
  }
}

const termTopics: [RegExp, string][] = [
  [/\b(heart pump|heart pumps|heart function|cardiac function|heart chambers?)\b/, "heart"],
  [/\b(kidney|renal) (tests?|function|screening|labs?|filtration)\b/, "kidney"],
  [/\b(breathing|lung function) tests?\b/, "copd"],
  [/\b(heart (tests?|echo)|ekg|ecg|electrocardiogram|echocardiogram)\b/, "heart"],
  [/\b(wandering|memory loss|repeated questions|cognitive decline)\b/, "dementia"],
  [/\b(sundown\w*)\b/, "dementia"],
  [/\baphasia\b/, "stroke"],
  [/\bkidney transplants?\b/, "renal-failure"],
  [/\bglucagon\b/, "diabetes"],
  [/\b(wearing off|freezing of gait)\b/, "parkinsons"],
  [/\b(fistula|dialysis access)\b/, "dialysis"],
  [/\b(cbc|blood count|blood smear|biopsy|chemotherapy|bone marrow)\b/, "hematology-oncology"],
  [/\b(esr|crp|lupus|rheumatoid arthritis|vasculitis)\b/, "rheumatology"],
  [/\b(tsh|thyroid|cortisol|pituitary|adrenal)\b/, "endocrinology"],
  [/\b(eeg|neuropathy|neurological exam)\b/, "neurology"],
  [/\b(bun|urea nitrogen)\b/, "nephrology"],
  [/\b(pulse oximeter|pulse oximetry|chest x ray)\b/, "pulmonology"],
  [/\b(breathing exercises|oxygen equipment|pulmonary rehabilitation|action zones?|green zone|red zone|yellow zone)\b/, "copd"],
  [/\b(spirometr\w*|inhaler\w*|pulmonary rehab\w*|pursed lips?|oxygen safety|flare ups?|exacerbation|nebuliz\w*|airways?|alveoli)\b/, "copd"],
  [/\b(be fast|befast)\b/, "stroke"],
  [/\b(a1c|hba1c|hypoglyc\w*|hyperglyc\w*|insulin)\b/, "diabetes"],
  [/\b(egfr|gfr|creatinine|albumin\w*|uacr)\b/, "kidney"],
  [/\b(ejection fraction|echo\w*|bnp)\b/, "heart"],
  [/\bkidneys?\b/, "kidney"],
];
const skipWords = new Set(("i my our we me do does did you your can could would please a an day of the to for learn about it its in with and or between at as from that this is are how what when which where tell need more should was also on during they person their people like someone loved one his her why if any some mean means meaning simple simply terms there get us have has understand best basic main common much need know most important explain teach show help me id want just really easy language mom dad mother father mum husband wife next time doctor care team disease illness condition health include give include chronic affect used called typical differences difference vs versus compare look out than in").split(" "));
export function terms(s: string) {
  return [...new Set(clean(s).split(" ").filter(w => (!skipWords.has(w) && (w.length > 1 || /^[12]$/.test(w))))
    .map(w => w.replace(/^(miss)(?:ing|ed|es)$/,"$1").replace(/^(rehab)ilitation$/,"$1").replace(/^(flare)ups?$/,"$1").replace(/^(\w{3,}?)(ing|ed|s)$/,"$1")))];
}
const command = /\b(profile|password|account|privacy|sign in|notifications?|support team|care calendar|where can i find|how (do|can) i use (this|the) app|remind me|(?:set|make|create|schedule|draft|add|save|write|record|update|edit|delete|open|go to|show my|list my) .{0,50}(?:reminder|task|medications?|visit|appointment|note|care plan|record|summary|trend|calendar|contacts?)|my (care )?(?:tasks?|reminders?|appointments?|trends?|records?|notes?|calendar|schedule)|care rhythm|care summary|turn that into|log this)\b/;
export function parseTutor(message: string, context?: LessonContext): Request | null {
  const query = normalized(message);
  if (!query || learningSafety(query) || command.test(query)) return null;
  const request = route(query, context);
  if (request) return { ...request, query };
  // "Heart failure diet" is a lesson request too. Bare stroke and TIA messages stay with the emergency rules.
  const named = subjects.filter(t => t.match.test(query));
  if (named.length === 1 && !["stroke", "tia"].includes(named[0].id) && lessonCue(named[0].id, query))
    return { id: named[0].id, mode: "search", keywords: terms(query), query };
  // During a lesson, "How do I bathe her?" is still about the lesson subject.
  if (context && titleFor(context.id) && /\b(?:how|what|why|when|can|could|is|are|does|do|tell me|explain|help)\b/.test(query)
    && !/\b(?:app|today|saved)\b/.test(query) && lessonCue(context.id, query))
    return { id: context.id, mode: "search", keywords: terms(query), part: context.part, version: context.version, query };
  return null;
}
function route(s: string, context?: LessonContext): Request | null {
  if (/^(browse condition guides|choose (a |another )?topic|change topic|more topics|learn about (health conditions|diseases)|condition education|show disease guides|teach me|start learning)$/.test(s)) return { id: "", mode: "menu" };
  if (/^(specialists|the specialists|meet (my |the )?care team|specialist guides|your care team|explore specialists)$/.test(s)) return { id: "", mode: "specialties" };
  const previous = context && titleFor(context.id) ? context : undefined;
  if (previous && /^(next( lesson| step| part| topic| chapter)?|continue|more|tell me more|go on|keep going|previous( lesson| part| step)?|back)$/.test(s)) {
    return { ...previous, mode: /^(previous|back)/.test(s) ? "previous" : "next" };
  }
  const hits = subjects.filter(t => t.match.test(s) && !(t.id === "stroke" && /warning stroke/.test(s)));
  const specialist = specialtyMatchers.findIndex(match => match.test(s));
  const explicit = /\b(learn|about|teach|explain|show|tell|what|why|how|help|causes?|common|education|guide|compare|difference|vs|define|symptoms?|questions?|warning signs|resources?|references?|for caregivers|which|when|who|meaning|examples?|understand)\b/.test(s);
  if (!explicit && /\b(stroke|tia|ministroke)\b/.test(s) && !/^(stroke recovery|be fast|stroke signs|stroke tests|stroke (?:depression|mood|types|prevention|rehab|speech|swallowing))$/.test(s)) return null;
  if (hits.length > 1) {
    if (hits.length === 2 && /\b(compare|vs|versus|difference|different|same|distinguish)\b/.test(s)) return { id: hits[0].id, compare: hits[1].id, mode: "overview" };
    return { id: "", mode: "menu" };
  }
  let mode: Intent = (Object.keys(intents) as (keyof typeof intents)[]).find(k => intents[k].test(s)) ?? "search";
  if (/\b(what|which) (?:are |is )?(?:the )?(?:signs|symptoms)\b/.test(s) && mode !== "warning") mode = "symptoms";
  if (/\b(?:what|which|how) (?:should |do |can )?(?:i |we )?(?:track|record|monitor)\b/.test(s)) mode = "track";
  if (/\b(who (?:treats|manages|looks after)|which (?:doctor|specialist))\b/.test(s)) mode = "team";
  const termTopic = termTopics.find(([pattern]) => pattern.test(s))?.[1];
  const keepRelated = previous && ((previous.id === "tia" && termTopic === "stroke")
    || (previous.id === "renal-failure" && termTopic === "kidney")
    || (previous.id === "pulmonology" && termTopic === "copd"));
  const id = hits[0]?.id ?? specialtyIds[specialist] ?? (keepRelated ? previous.id : termTopic) ?? previous?.id;
  if (!id) return null;
  if (id === "heart" && /heart pumps? blood|heart function|heart chambers?/.test(s)) return {id,mode:"overview"};
  if ((id === "tia" || id === "stroke") && /dangerous|serious|why.*emergency/.test(s)) return {id,mode:"overview"};
  if (/\b(memory loss|confusion|forgetful)\b/.test(s) && !hits.length && mode === "causes") return {id,mode:"causes"};
  if (id === "heart" && /swelling|swollen|ankles|fluid buildup/.test(s) && mode === "causes") return {id,mode:"overview"};
  if (specialist >= 0 && /conditions? (managed|treated)|what (does|do).*(treat|manage)|(?:what|which) conditions/.test(s)) return { id, mode: "search", keywords: ["manag"] };
  if ((specialist >= 0 || previous) && /when (to|should|do).*?(contact|call)/.test(s)) mode = "warning";
  if (id === "copd" && /\b(breathing|lung function) tests?\b/.test(s)) return { id, mode:"tests", keywords:["spirometry"] };
  if (/\b(repeated questions|wandering|wearing off|freezing of gait|fistula)\b/.test(s)) return { id, mode: "search", keywords: terms(s) };
  if (previous && !hits.length && !termTopic && specialist < 0 && /^(?:hi|hello|hey|thanks|thank you|ok|yes|no|sure|cancel|save|confirm|help|i need help|check in with me|im tired|how are you|what can you do|how can you help me)$/.test(s)) return null;
  if (/^why (does|can|is) (copd|heart failure) (make it hard to breathe|cause (trouble breathing|difficulty breathing))$/.test(s)) return {id, mode:"overview"};
  if (specialist >= 0 && !hits.length && /^(what (does|is)|who is|how (does|can))/.test(s) && mode === "care") mode = "overview";
  if (id === "diabetes" && (mode === "overview" || mode === "search") && (s.includes("type 1") || s.includes("type 2") || /\bt[12]d\b/.test(s))) return {id, mode:"overview", keywords:["type",s.includes("1") ? "1" : "2"]};
  if (/\b(pursed lip|breathing exercise|inhalers?|spirometry|oxygen safety|rehab|emphysema|bronchitis|miss(es|ed|ing)? (?:a )?dialysis|flare up|exacerbation|hypoglycemia|low blood sugar)\b/.test(s) && !["references","warning","questions","track","quiz"].includes(mode)) {
    return {id, mode:"search", keywords:terms(s.replace(/\b(copd|heart failure|diabetes|dialysis|what|why|explain|how|practice)\b/g," "))};
  }
  if (mode === "search" && hits.length && /\b(tell|what|why|how|which|when|who|where|can|does|is)\b/.test(s)) mode = "overview";
  const short = hits[0] && (s === clean(hits[0].label) || !s.replace(hits[0].match,"").trim());
  if (short || (specialist >= 0 && !s.replace(specialtyMatchers[specialist],"").trim())) mode = "overview";
  if (mode === "search" && !termTopic && !previous && !hits.length && specialist < 0) return null;
  if (!explicit && !short && !previous && !termTopic && specialist < 0 && mode === "search") return null;
  if (previous && !hits.length && specialist < 0 && !termTopic &&
    (mode === "search" && !/^(and |more (on|about) |what about |explain )/.test(s) ||
     /\b(where (is|are)|open|today|saved|my next|my current|feeling|tired|overwhelmed|stressed|help me (use|find|create|write))\b/.test(s))) return null;
  if (mode === "search" && termTopic) mode = "overview";
  if (mode === "references" && !/\b(links?|resources?|references?|sources?|videos?|websites?|where)\b/.test(s)) mode = "overview";
  if (mode === "overview" && /\b(which|what|who)\b.*\b(doctor|specialist)\b/.test(s)) mode = "team";
  if (mode === "team" && specialist >= 0 && !hits.length) mode = "overview";

  if (mode === "simple" && !hits.length && !termTopic && previous?.part !== undefined) return { ...previous, mode };
  // Retain meaningful query words only. A disease name alone must never
  // cause a similarly named record (CKD vs renal failure vs dialysis) to win.
  const query = s.replace(hits[0]?.match ?? /$^/, "").replace(specialtyMatchers[specialist] ?? /$^/, "");
  const keywords = terms(query.replace(new RegExp(intents[mode as keyof typeof intents]?.source ?? "$^","g"),""));
  return { id, mode, keywords, ...(previous?.id === id ? { part: previous.part, version: previous.version } : {}) };
}
