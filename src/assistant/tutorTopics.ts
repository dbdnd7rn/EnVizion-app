import { referencesForCondition, type Reference } from "../conditionReferences.ts";
import { specialists } from "../content.ts";
import { learnCategories } from "../learnPresentation.ts";

// A navigation index and fictional examples of factual notes. Clinical answers
// are selected separately from the published guide for the exact subject.
export const subjects = [
  { id: "copd", label: "COPD", match: /\b(copd|chronic obstructive pulmonary disease|emphysema|chronic bronchitis)\b/,
    note: "After breakfast, Jo paused twice walking to the kitchen. Yesterday Jo walked there without a break." },
  { id: "heart", label: "Heart failure", match: /\b(chf|heart failure|congestive cardiac failure)\b/,
    note: "Sam’s shoes fit this morning. By evening, Sam said they felt tight around both ankles." },
  { id: "diabetes", label: "Diabetes", match: /\b(diabet(es|ic)|t[12]d|blood (sugar|glucose))\b/,
    note: "The log shows the reading, the time and whether it was taken before or after lunch." },
  { id: "kidney", label: "Kidney disease", match: /\b(ckd|kidney (disease|health)|chronic renal disease)\b/,
    note: "The kidney team asked for a blood pressure log. Each entry includes the date and time." },
  { id: "renal-failure", label: "Kidney failure", match: /\b((renal|kidney) failure|esrd|eskd|end stage (renal|kidney) disease)\b/,
    note: "Before lunch, Chris rested halfway through getting dressed. Yesterday Chris dressed without stopping." },
  { id: "dialysis", label: "Dialysis", match: /\b((ha?emo)?dialysis|peritoneal dialysis)\b/,
    note: "After Monday’s session, Jo rested until noon. On Wednesday, Jo rested until 2 pm." },
  { id: "stroke", label: "Stroke", match: /\bstroke\b/,
    note: "During speech practice, Alex pointed to a picture to show which drink they wanted." },
  { id: "tia", label: "TIA", match: /\b(tia|transient ischa?emic attack|mini ?stroke|warning stroke)\b/,
    note: "After the emergency evaluation, we wrote down when the changes began, how long they lasted and who saw them." },
  { id: "dementia", label: "Dementia", match: /\b(dementia|memory care)\b/,
    note: "Jo asked when lunch was three times this morning. Pointing to the kitchen calendar helped." },
  { id: "alzheimers", label: "Alzheimer’s", match: /\balzheimers?\b/,
    note: "Lee chose a shirt when offered two options. Yesterday the full wardrobe seemed overwhelming." },
  { id: "parkinsons", label: "Parkinson’s", match: /\bparkinsons?\b/,
    note: "At 8 am, buttoning a shirt took about ten minutes. At noon the same task took five minutes." },
];
export const specialtyMatchers = [
  /\b(primary care|family (physician|doctor)|care coordination|coordinate care)\b/,
  /\b(cardiolog\w*|heart specialist)\b/,
  /\b(oncolog\w*|ha?ematolog\w*|cancer specialist|blood specialist)\b/,
  /\b(nephrolog\w*|(kidney|renal) specialist)\b/,
  /\b(neurolog(y|ist)s?|brain specialist)\b/,
  /\b(endocrinolog\w*|hormone specialist|diabetes specialist)\b/,
  /\b(pulmonolog\w*|(lung|respiratory) specialist)\b/,
  /\b(rheumatolog\w*|arthritis specialist)\b/,
];
export const specialtyIds = ["primary-care", "cardiology", "hematology-oncology", "nephrology", "neurology", "endocrinology", "pulmonology", "rheumatology"];
export const specialistIndex = (id: string) => specialtyIds.indexOf(id);
export const specialistFor = (id: string) => learnCategories.find(c => c.topicIds.includes(id))?.specialistIndex;
export const subjectFor = (id: string) => subjects.find(s => s.id === id);
export const titleFor = (id: string) => subjectFor(id)?.label ?? specialists[specialistIndex(id)]?.[0];

const nhlbi = "https://www.nhlbi.nih.gov/health/";
const niddk = "https://www.niddk.nih.gov/health-information/";
const kidney = niddk + "kidney-disease/";
const alz = "https://www.alz.org/alzheimers-dementia/";
const ref = (label: string, url: string): Reference => ({ label, url });
const memoryTests = ref("Alzheimer’s Association · tests", alz + "diagnosis/medical_tests");
const dialysis = ref("NIDDK · hemodialysis", kidney + "kidney-failure/hemodialysis");
const testedLinks: Record<string, Reference[]> = {
  copd: [
    ref("NHLBI · COPD basics", nhlbi + "copd"),
    ref("American Lung Association · oxygen safety", "https://www.lung.org/lung-health-diseases/lung-procedures-and-tests/oxygen-therapy/using-oxygen-safely"),
    ref("NHLBI · symptoms and flare-ups", nhlbi + "copd/symptoms"),
    ref("NHLBI · spirometry and tests", nhlbi + "copd/diagnosis"),
    ref("American Lung Association · breathing exercises", "https://www.lung.org/lung-health-diseases/wellness/breathing-exercises"),
  ],
  heart: [ref("NHLBI · heart failure", nhlbi + "heart-failure"), ref("NHLBI · tests and echo", nhlbi + "heart-failure/diagnosis"), ref("NHLBI · daily care", nhlbi + "heart-failure/living-with")],
  diabetes: [ref("NIDDK · types of diabetes", niddk + "diabetes/overview/what-is-diabetes"), ref("NIDDK · daily care", niddk + "diabetes/overview/managing-diabetes"), ref("NIDDK · A1C test", niddk + "diagnostic-tests/a1c-test"), ref("CDC · low blood sugar", "https://www.cdc.gov/diabetes/about/low-blood-sugar-hypoglycemia.html")],
  kidney: [ref("NIDDK · chronic kidney disease", kidney + "chronic-kidney-disease-ckd"), ref("NIDDK · filtration and urine tests", kidney + "chronic-kidney-disease-ckd/tests-diagnosis")],
  "renal-failure": [ref("NIDDK · kidney failure", kidney + "kidney-failure/what-is-kidney-failure"), dialysis],
  dialysis: [dialysis, ref("NIDDK · peritoneal dialysis", kidney + "kidney-failure/peritoneal-dialysis"), ref("National Kidney Foundation · access care", "https://www.kidney.org/kidney-topics/hemodialysis-access")],
  stroke: [ref("NHLBI · stroke recovery", nhlbi + "stroke/recovery"), ref("NHLBI · stroke tests", nhlbi + "stroke/diagnosis")],
  tia: [ref("American Stroke Association · TIA", "https://www.stroke.org/en/about-stroke/types-of-stroke/tia-transient-ischemic-attack")],
  dementia: [ref("Alzheimer’s Association · dementia", alz + "what-is-dementia"), memoryTests],
  alzheimers: [ref("Alzheimer’s Association · daily routines", "https://www.alz.org/help-support/caregiving/daily-care/daily-care-plan"), memoryTests],
  parkinsons: [ref("MedlinePlus · Parkinson’s disease", "https://medlineplus.gov/parkinsonsdisease.html"), ref("Parkinson’s Foundation · overview", "https://www.parkinson.org/library/fact-sheets/about-parkinsons")],
  "primary-care": [ref("MedlinePlus · primary care", "https://medlineplus.gov/ency/article/001939.htm")],
  rheumatology: [ref("American College of Rheumatology · specialist role", "https://rheumatology.org/rheumatologist")],
  "hematology-oncology": [ref("National Cancer Institute · tests", "https://www.cancer.gov/about-cancer/diagnosis-staging/diagnosis"), ref("CDC · fever during chemotherapy", "https://www.cdc.gov/cancer-preventing-infections/patients/fever.html")],
};
export function tutorReferences(id: string) {
  const related = learnCategories.find(c => c.specialistIndex === specialistIndex(id))?.topicIds[0];
  const key = related ?? id;
  return [...(testedLinks[key] ?? []), ...referencesForCondition(key)]
    .filter((r, index, all) => all.findIndex(x => x.url.toLowerCase() === r.url.toLowerCase()) === index);
}
