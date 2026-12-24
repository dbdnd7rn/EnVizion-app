// Everyday words that point to one lesson section. A cue only applies when the subject has that section,
// so the same word can lead to a different section for each condition. More specific cues come first.
import { builtInSections } from "./builtInLessons.ts";

const cues: [words: RegExp, heading: RegExp][] = [
  [/\b(hypoglyc\w*|low (blood )?(sugar|glucose)|glucagon)\b/, /^Low blood glucose/],
  [/\b(hyperglyc\w*|high (blood )?(sugar|glucose)|ketoacidosis|dka)\b/, /^High glucose/],
  [/\b(sick days?|when (he|she|they) (is|are) (sick|ill))\b/, /^Sick days/],
  [/\b(a1c|hba1c)\b/, /^A1C/],
  [/\binsulin\b/, /^Insulin basics/],
  [/\b(foot|feet|toes)\b/, /^Foot and skin/],
  [/\boxygen\b/, /^Daily support and oxygen safety/],
  [/\b(ejection|echo\w*)\b/, /^Echocardiogram/],
  [/\bbnp\b/, /^BNP/],
  [/\b(weigh|weighing|weight|scales?)\b/, /^Weight and swelling/],
  [/\b(swell\w*|swollen|ankles?|fluid build ?up)\b/, /^Why symptoms occur/],
  [/\b(infect\w*|peritonitis|cloudy)\b/, /^When dialysis problems/],
  [/\b(miss|missed|misses|missing|skip|skipped)\b/, /^If a session is missed/],
  [/\b(side effects?|cramps?)\b/, /^Side effects of treatment/],
  [/\b(care for|caring for|look after|clean|protect|check)\b.*\b(fistula|graft|access)\b|\baccess care\b/, /^Access care/],
  [/\b(fistula|graft|catheter|access)\b/, /^Fistula/],
  [/\bperitoneal\b/, /^Peritoneal dialysis/],
  [/\bha?emodialysis\b/, /^Hemodialysis/],
  [/\btransplant\w*\b/, /^Kidney transplant/],
  [/\b(conservative|supportive|without dialysis|no dialysis)\b/, /^Supportive kidney care/],
  [/\b(ibuprofen|naproxen|nsaids?|pain ?(killers?|relievers?)|over the counter|supplements?|herbal|(bad|safe|harmful|avoid)\b.*\b(medicines?|medications?)|(medicines?|medications?)\b.*\b(bad|harm\w*|avoid))\b/, /^Medicines to check/],
  [/\b(uacr|albumin\w*|protein in (the )?urine)\b/, /^Urine albumin/],
  [/\b(egfr|gfr|creatinine)\b/, /^eGFR/],
  [/\bstages?\b/, /^Stages/],
  [/\b(inhalers?|puffers?)\b/, /^Inhalers/],
  [/\bspirometr\w*\b/, /^Spirometry/],
  [/\b(flare ?ups?|exacerbations?|triggers?)\b/, /^Flare-ups/],
  [/\b(pursed|breathing exercises?|breathing techniques?)\b/, /^Breathing exercises/],
  [/\b(save|saving|conserve) energy\b/, /^Saving energy/],
  [/\b(prevent\w*|avoid|stop) (another|a second|a|future|more) strokes?\b/, /^(Preventing another stroke|Treatment and prevention)/],
  [/\b(aphasia|find\w* words)\b/, /^Speech and communication/],
  [/\b(swallow\w*)\b/, /^(Eating and swallowing|Speech and swallowing|Eating and drinking)/],
  [/\b(depress\w*|mood|crying|cries|emotion\w*|anxiety|anxious)\b/, /^(Mood|Recognize distress|Understanding behavior)/],
  [/\b(hallucinat\w*|seeing things)\b/, /^(Mood, sleep and thinking|Types of dementia|Understanding behavior)/],
  [/\b(agitat\w*|aggress\w*|angry|anger|behaviou?rs?|upset|restless\w*)\b/, /^(Recognize distress|Understanding behavior)/],
  [/\b(freez\w*|frozen|stuck)\b/, /^Freezing/],
  [/\b(wear\w* off|medicine tim\w*|medication tim\w*|on time)\b/, /^Medicine timing/],
  [/\b(falls?|falling)\b/, /^Preventing falls/],
  [/\b(wander\w*|gets? lost|getting lost)\b/, /^Wandering/],
  [/\b(sundown\w*|evenings?|sleep\w*|at night|night ?time)\b/, /^(Evenings and sleep|Mood, sleep)/],
  [/\b(bath|bathe|bathing|bathed|shower\w*|dress|dressing|undress\w*)\b/, /^Bathing/],
  [/\b(repeat\w*|same question)\b/, /^Repeated questions/],
  [/\b(home safety|safe\w* (at|in the) home|make (the )?home safe\w*)\b/, /^(Daily support and home safety|Safer care at home|Preventing falls)/],
  [/\b(talk\w*|communicat\w*|speak to|speak with)\b/, /^(Communication with dignity|Daily care and communication|Speech)/],
  [/\b(respite|take a break|burn ?out|burned out)\b/, /^(Support for caregivers|Caregiver advocacy)/],
  [/\b(diets?|eat|eats|eating|foods?|meals?|salt|sodium|nutrition|cook\w*|drink|drinks|drinking|fluids?|potassium)\b/, /^(Salt, fluids|Food|Eating)/],
  [/\b(forget\w*|forgot\w*|memory|remember\w*)\b/, /^(What may change|Common symptoms|Mood, sleep)/],
  [/\b(exercis\w*|active|activity)\b/, /^(Breathing exercises|Treatment and rehabilitation|Treatment options)/],
  [/\b(types?|kinds?|forms?)\b/, /^(Types|Type 1|Emphysema|Two common methods)/],
  [/\b(cure|cured|cures|curable|go away)\b/, /^Treatment/],
  [/\brehab\w*\b/, /^(Pulmonary rehabilitation|Treatment and rehabilitation)/],
];

// The plain section for each common kind of question.
const usual: Record<string, RegExp> = {
  symptoms: /^((Common|Early|TIA) symptoms|What caregivers may notice|What may change)/,
  causes: /^(Types and causes|Causes)/,
  tests: /^(Tests|Stroke tests)/,
  treatment: /^Treatment/,
  care: /^Daily (care|support|mobility)/,
  track: /^What to track/,
  advocate: /^Caregiver advocacy/,
  warning: /^(When to (seek|contact)|When dialysis|Changes to report|Sudden changes|High glucose and urgent|Understanding behavior)/,
};
const has = (id: string, heading: RegExp) => builtInSections(id).some(section => heading.test(section.title));
const skip = new Set(["next", "previous", "simple", "visual", "quiz", "questions", "references", "example", "zones", "signs", "team", "menu", "specialties"]);

/** The section heading a question is really about, when everyday words make that clear. */
export function lessonCue(id: string, query: string, mode = "search"): RegExp | undefined {
  if (skip.has(mode)) return undefined;
  return cues.find(([words, heading]) => words.test(query) && has(id, heading))?.[1];
}
export function usualHeading(id: string, mode: string): RegExp | undefined {
  const heading = Object.hasOwn(usual, mode) ? usual[mode] : undefined;
  return heading && has(id, heading) ? heading : undefined;
}
