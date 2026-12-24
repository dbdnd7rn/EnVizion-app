// What caregivers type when they do not know a medical name. A word leads to guides that talk about it.
// It never says what the cause is, and possible emergencies always come before any guide.
import { learningSafety } from "./assistant/tutorIntent.ts";
import { normalizeCareToolSearch } from "./careToolSearch.ts";

/** "condition:", "topic:" or "specialist:" plus the id used by Learn search, most relevant first. */
const everydayWords: [words: RegExp, targets: string[]][] = [
  [/\b(high blood pressure|blood pressure|hypertension|bp)\b/, ["condition:heart", "condition:kidney", "condition:stroke", "specialist:1"]],
  [/\bheart attack\b/, ["condition:heart", "specialist:1"]],
  [/\b(forget\w*|forgot\w*|remember\w*|memory|confus\w*|wander\w*|gets? lost|getting lost|repeat\w*|same question)\b/, ["condition:dementia", "condition:alzheimers", "specialist:4"]],
  [/\b(angry|anger|aggress\w*|agitat\w*|mood|sundown\w*)\b/, ["condition:dementia", "condition:alzheimers"]],
  [/\b(bath\w*|shower\w*|wash|washing|dressing|toilet\w*|incontinen\w*)\b/, ["condition:dementia", "topic:home-care"]],
  [/\b(shak\w*|tremor\w*|trembl\w*|stiff\w*|freez\w*|slow (moving|walking))\b/, ["condition:parkinsons", "condition:diabetes", "specialist:4"]],
  [/\b(fall|falls|fell|falling|balance|unsteady|trip\w*)\b/, ["condition:parkinsons", "condition:stroke", "topic:home-care"]],
  [/\b(cough\w*|wheez\w*|mucus|phlegm|inhaler\w*|puffer\w*|oxygen|smok\w*|lungs?)\b/, ["condition:copd", "specialist:6"]],
  [/\b(breath\w*|short of breath|winded)\b/, ["condition:copd", "condition:heart", "specialist:6"]],
  [/\b(swell\w*|swollen|puffy|ankles?|water retention|fluid)\b/, ["condition:heart", "condition:kidney", "condition:renal-failure"]],
  [/\b(tired\w*|fatigue\w*|exhausted|no energy|weak|weakness)\b/, ["condition:heart", "condition:kidney", "condition:copd"]],
  [/\b(pee|peeing|urin\w*|weeing)\b/, ["condition:kidney", "condition:diabetes", "specialist:3"]],
  [/\b(sugar|thirsty|thirst|insulin|feet|foot|toes?)\b/, ["condition:diabetes", "specialist:5"]],
  [/\b(swallow\w*|speech|talking|speaking|aphasia)\b/, ["condition:stroke", "condition:parkinsons", "condition:dementia"]],
  [/\b(diet|food|foods|eat|eating|meals?|salt|cooking)\b/, ["condition:diabetes", "condition:kidney", "condition:heart"]],
  [/\b(sleep\w*|insomnia|night ?time)\b/, ["condition:alzheimers", "condition:parkinsons"]],
  [/\b(pills?|tablets?|drugs?|medicines?|medications?|meds|dose|pharmacy)\b/, ["topic:medications"]],
  [/\b(doctors? visit|check ?up|appointments?|hospital)\b/, ["topic:appointments", "specialist:0"]],
  [/\b(arthritis|joints?|lupus|gout)\b/, ["specialist:7"]],
  [/\b(cancer|chemo\w*|anemia|anaemia|leukemia|tumou?r)\b/, ["specialist:2"]],
  [/\b(thyroid|hormones?)\b/, ["specialist:5"]],
];
/** Signs taught in B.E. F.A.S.T. and heart lessons, so the matching guide sits under the emergency advice. */
const strokeSign = /\b(droop\w*|slur\w*|(weak|numb|limp) (arms?|legs?|side|face)|(arms?|legs?|side|face) (is |are )?(weak|numb|limp))\b/;
const chestSign = /\bchest\b/;
const danger = /\b(chest (pain|pains|pressure|tightness)|(tight|pain in|pain in the) chest|heart attack|(cant|cannot|can not|not|stopped|trouble|difficulty|hard to|struggling to) breath(e|ing)?|chok\w*|(blue|gr[ae]y) (lips?|face|fingers?)|fac(e|ial) (is )?(droop\w*|numb\w*|weak\w*)|droop\w*|(weak|numb|limp) (arms?|legs?|side|face)|(arms?|legs?|side) (is |are )?(weak|numb|limp)|slur\w*|(cant|cannot|suddenly) (speak|talk|move|see)|sudden\w*|unconscious|passed out|pass(ing)? out|faint\w*|collaps\w*|(wont|cant|not) wak\w*|unresponsive|seizures?|convulsions?|fits|bleeding|overdos\w*|coughing (up )?blood)\b/;
/** Names of conditions that the tutor's stricter rules treat as a possible live emergency. */
const conditionName = /^(warning |mini ?)?(stroke|strokes|tia)( signs| symptoms| recovery)?$/;

export type EverydayHelp = { emergency?: string; targets: string[] };
export function everydayHelp(query: string): EverydayHelp {
  const text = normalizeCareToolSearch(query.replace(/[’'‘`]/g, ""));
  if (!text) return { targets: [] };
  const targets = [...new Set(everydayWords.filter(([words]) => words.test(text)).flatMap(([, ids]) => ids))].slice(0, 5);
  const related = strokeSign.test(text) ? ["condition:stroke", "condition:tia"] : chestSign.test(text) ? ["condition:heart"] : targets;
  const safety = conditionName.test(text) ? undefined : learningSafety(text);
  if (/\b(suicid\w*|kill myself|end my life|self harm|hurt myself|want to die)\b/.test(text)) return { emergency: safety?.reply, targets: [] };
  if (danger.test(text) || safety?.resource?.destination === "Emergency")
    return { emergency: "If this is happening now, call your local emergency number right away. Do not wait for the app.", targets: related };
  return { targets };
}
