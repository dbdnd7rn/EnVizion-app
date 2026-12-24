// Public reference links only. This directory is not a source of EnVizion
// clinical content, nor a substitute for the staff publication workflow.
export type Reference = { label: string; url: string };
export type ConditionTopic = { id: string; title: string; icon: string; keywords: string; references: Reference[]; questions: string[] };
const ref = (label: string, url: string): Reference => ({label,url});
const strokeLinks = [
  ref("American Stroke Association · warning signs & video", "https://www.stroke.org/en/about-stroke/stroke-symptoms"),
  ref("American Stroke Association · B.E. F.A.S.T. interactive learning", "https://www.stroke.org/en/be-fast-experience/"),
  ref("American Stroke Association · stroke and TIA fact sheet", "https://www.stroke.org/en/help-and-support/resource-library/lets-talk-about-Stroke/Stroke-tia-and-warning-signs"),
];
const memoryLinks = [
  ref("Alzheimer’s Association · Alzheimer’s and dementia", "https://www.alz.org/alzheimers-dementia"),
  ref("Alzheimer’s Association · caregiver health", "https://www.alz.org/help-support/caregiving/caregiver-health"),
];
export const conditionTopics: ConditionTopic[] = [
  { id:"copd", title:"COPD", icon:"fitness-outline", keywords:"chronic obstructive pulmonary disease lung breathing pulmonology",
    references:[ref("American Lung Association · COPD action plan", "https://www.lung.org/lung-health-diseases/lung-disease-lookup/copd/living-with-copd/copd-management-tools"), ref("NHLBI · COPD treatment education", "https://www.nhlbi.nih.gov/health/copd/treatment")],
    questions:["Could you explain their usual breathing baseline?", "Which inhalers are for daily use and which are for quick relief?", "Can we review their written action plan and oxygen instructions?", "Who should we contact when their breathing changes?"] },
  { id:"heart", title:"Congestive heart failure (CHF)", icon:"heart-outline", keywords:"heart cardiac cardiology heart failure",
    references:[ref("American Heart Association · questions to ask your doctor", "https://www.heart.org/en/health-topics/heart-failure/heart-failure-tools-resources/heart-failure-questions-to-ask-your-doctor"), ref("American Heart Association · caregiver support", "https://www.heart.org/en/health-topics/heart-failure/living-with-heart-failure-and-managing-advanced-hf/help-for-heart-failure-caregivers/")],
    questions:["What type of heart failure are we managing?", "Which changes and measurements should we record?", "Could you write down the individual medication, fluid and activity instructions?", "Which changes require a call to your team?"] },
  { id:"diabetes", title:"Diabetes", icon:"medical-outline", keywords:"blood glucose sugar endocrinology",
    references:[ref("NIDDK · diabetes education", "https://www.niddk.nih.gov/health-information/diabetes")],
    questions:["What is the individual glucose monitoring plan?", "Can we review their prescribed sick-day and low-glucose instructions?", "How should we organize medicines around their routine?", "Which follow-up checks are needed?"] },
  { id:"kidney", title:"Kidney disease", icon:"water-outline", keywords:"chronic kidney health ckd renal nephrology",
    references:[ref("NIDDK · kidney disease", "https://www.niddk.nih.gov/health-information/kidney-disease"), ref("National Kidney Foundation · CKD stages", "https://www.kidney.org/kidney-topics/stages-chronic-kidney-disease-ckd")],
    questions:["How would you describe their current kidney function?", "Which test results should we bring to visits?", "What individualized food, fluid and medication instructions should we follow?", "Who should we call about changes?"] },
  { id:"renal-failure", title:"Renal failure (kidney failure)", icon:"water-outline", keywords:"renal kidney failure nephrology",
    references:[ref("National Kidney Foundation · kidney failure", "https://www.kidney.org/kidney-topics/stage-g5-chronic-kidney-disease-ckd")],
    questions:["What is the cause and expected course of their kidney failure?", "What treatment options should we discuss?", "Which medication or diet instructions need clarification?", "What follow-up and contact plan should we keep at home?"] },
  { id:"dialysis", title:"Dialysis", icon:"water-outline", keywords:"kidney renal hemodialysis peritoneal dialysis",
    references:[ref("National Kidney Foundation · hemodialysis", "https://www.kidney.org/kidney-topics/hemodialysis"),ref("National Kidney Foundation · dialysis education", "https://www.kidney.org/key-points-about-dialysis-kidney-failure")],
    questions:["What is their prescribed dialysis schedule?", "Can you demonstrate the access care instructions?", "Who do we contact if a session is missed or there is an access concern?", "What observations should we record between treatments?"] },
  { id:"stroke", title:"Stroke", icon:"pulse-outline", keywords:"neurological care recovery cerebrovascular",
    references:strokeLinks, questions:["What is known about the cause of the stroke?", "Which rehabilitation goals should we discuss?", "What is the prescribed prevention and follow-up plan?", "Can we review the emergency warning signs together?"] },
  { id:"tia", title:"Transient ischemic attack (TIA)", icon:"pulse-outline", keywords:"warning stroke mini stroke neurological",
    references:[ref("American Stroke Association · TIA", "https://www.stroke.org/en/about-Stroke/types-of-Stroke/tia-transient-ischemic-attack"),...strokeLinks],
    questions:["What was learned from the emergency evaluation?", "What follow-up tests and prevention plan are recommended?", "Which medicines and follow-up instructions should we clarify?", "Can we review the emergency warning signs together?"] },
  { id:"dementia", title:"Dementia", icon:"flower-outline", keywords:"memory cognitive neurological care",
    references:memoryLinks, questions:["What is the diagnosis and expected course?", "Which changes in daily function should we record?", "What safety and caregiver support resources do you recommend?", "How should we respond to sudden changes?"] },
  { id:"alzheimers", title:"Alzheimer’s disease", icon:"flower-outline", keywords:"alzheimer memory cognition dementia neurological",
    references:[ref("Alzheimer’s Association · what is Alzheimer’s?", "https://www.alz.org/alzheimers-dementia/what-is-alzheimers"),...memoryLinks],
    questions:["What changes should we expect over time?", "Which daily routines and safety measures should we discuss?", "How should we plan for future care together?", "What caregiver education and respite resources are available?"] },
  { id:"parkinsons", title:"Parkinson’s disease", icon:"flower-outline", keywords:"movement tremor neurological care",
    references:[ref("Parkinson’s Foundation · care partner resources", "https://www.parkinson.org/resources-support/carepartners/resources"),ref("Parkinson’s Foundation · care partner learning program", "https://education.parkinson.org/community-education/carepartner")],
    questions:["Can we review the medication schedule with you?", "Which movement or daily-function changes should we record?", "Would a rehabilitation or swallowing assessment be helpful?", "What home safety and caregiver support should we discuss?"] },
];
export function topicById(id: string) {
  return conditionTopics.find(topic => topic.id === id);
}
export function safeReference(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password ? url : undefined;
  } catch { return undefined; }
}
export function referencesForCondition(id: string): Reference[] {
  if (id === "memory") return memoryLinks;
  return topicById(id)?.references ?? [];
}
const samePage = (url: string) => url.toLowerCase().replace(/\/+$/, "");
/** Each page once, without the guide's own source. Capital letters or a final slash do not make a new page. */
export function otherReferences(references: Reference[], source?: string): Reference[] {
  const seen = new Set(source ? [samePage(source)] : []);
  return references.filter(({ url }) => !seen.has(samePage(url)) && seen.add(samePage(url)));
}
export function questionsForCondition(id: string): string[] {
  if (id === "memory") return topicById("dementia")!.questions;
  return topicById(id)?.questions ?? [];
}
