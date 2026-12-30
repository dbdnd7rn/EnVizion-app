# EnVizion Life — condition guide draft review (v2)

**Editorial status: DRAFT — not clinically reviewed or approved; not visible to caregivers.**

Prepared 2026-12-23 for qualified clinical review, for adult family/informal caregivers. Each section is short enough to present individually. Review all medical claims, emergency advice, localization, reading level and planned visual descriptions before marking a guide approved. Do not substitute these drafts for the individual's professional treatment instructions.

## Publication audit

Stroke was observed in the live application displaying “EnVizion guide awaiting publication.” This only establishes the absence of a published Stroke record visible to that caregiver session; it does not distinguish an existing draft, an approved-but-unpublished record or a missing record. The EnVizion Life Supabase project was not accessible to the connected account, so the remaining ten live publication statuses are **unverified**. Do not infer that they are unpublished.

| Condition | Slug | Draft sections | Live publication status |
|---|---|---:|---|
| Stroke recovery and warning signs | `stroke` | 11 | Not visible as published (live UI observation) |
| Transient ischemic attack (TIA) | `tia` | 9 | Unverified |
| Congestive heart failure (CHF) | `heart` | 7 | Unverified |
| Living with COPD | `copd` | 6 | Unverified |
| Diabetes | `diabetes` | 6 | Unverified |
| Kidney disease | `kidney` | 5 | Unverified |
| Renal failure (kidney failure) | `renal-failure` | 5 | Unverified |
| Dialysis caregiver guide | `dialysis` | 6 | Unverified |
| Dementia | `dementia` | 6 | Unverified |
| Alzheimer’s disease | `alzheimers` | 6 | Unverified |
| Parkinson’s disease | `parkinsons` | 6 | Unverified |

## How to use this package

1. Confirm you are in the **EnVizion Life** project, not VAC HMS or any other tenant. The clinical_content table is the authoritative source for publication status. Run a read-only check of slug, title, status, version, reviewed_at, approved_at and published_at for the eleven IDs.
2. Match draft candidates by exact slug. If the record is already published, keep it untouched; compare the existing approved wording with this draft and use the authorized version/revision process only when the clinical owner asks. If a draft exists, review and save revised sections through the clinical content editor rather than overwriting existing work. If no record exists, have authorized staff create a draft through the approved creation/import process.
3. Copy only schema-supported fields (slug, title, category, description, icon, read_time, sections as title/body and source_url) into the authorized draft workflow. References, section_sources, and visual_review are reviewer-only metadata; this is not a migration and is never imported automatically. Retain references in review notes as appropriate.
4. Review and submit via the clinical content workflow. Only authorized clinical reviewers can approve after checking content. Publish only after their documented approval. Never use database privilege or code changes to bypass the publication gate.
5. Confirm both caregiver Learn and the assistant load only the published version; verify the two-step workflow, warning signs, sources and emergency button. Verify source-link availability and visual labeling before publication. The draft intentionally contains no universal medication doses, insulin calculations or fluid/oxygen targets.

## Lesson and visual review

The existing renderer can present all six B.E. F.A.S.T. sections as interactive cards and the three action zones as a color-coded guide; remaining visual concepts are proposed **not-yet-built** illustrations. Existing artwork remains unchanged. All clinical and illustration content requires review.

---

## Stroke recovery and warning signs (`stroke`)

Understand stroke, recognize emergency symptoms and support recovery at home.

### What is a stroke?

A stroke happens when part of the brain loses its blood supply because a vessel is blocked, or when a vessel bursts and bleeding harms brain tissue. Different brain areas control different abilities, so the effects vary. Stroke is a medical emergency.

*Sources: [American Stroke Association — types of stroke](https://www.stroke.org/en/about-stroke/types-of-stroke).*

### How stroke can affect daily life

A stroke survivor may experience weakness on one side, difficulty walking, changes in speech, memory or vision, and trouble swallowing. Recovery is different for every person; rehabilitation may help them regain skills or learn new ways to manage daily tasks.

*Sources: [American Stroke Association — caregiver recovery guidance](https://www.stroke.org/en/help-and-support/for-family-caregivers/15-things-caregivers-Should-know-after-a-loved-one-has-had-a-stroke); [American Stroke Association — swallowing difficulties after stroke](https://www.stroke.org/en/about-stroke/effects-of-stroke/physical-effects/dysphagia).*

### B — Balance

Sudden difficulty walking, loss of balance or unusual dizziness can be a warning sign.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

### E — Eyes

A sudden change in vision, including loss of vision or double vision, needs emergency attention.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

### F — Face

One side of the face may suddenly droop or feel numb. A smile may become uneven.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

### A — Arms

Sudden weakness or numbness in an arm, especially on one side, is a warning sign.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

### S — Speech

Sudden slurred speech, difficulty speaking or difficulty understanding speech can indicate stroke.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

### T — Time

If even one sudden stroke warning sign appears, call local emergency services immediately. Note when symptoms began or when the person was last known well. Do not wait for symptoms to disappear.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms); [American Stroke Association — transient ischemic attack](https://www.stroke.org/en/about-stroke/types-of-stroke/tia-transient-ischemic-attack).*

### Daily caregiving

Follow the individual rehabilitation and medication instructions. Keep walkways clear, offer the level of help recommended by the therapist, and give the person time to do tasks independently where safe. Follow the swallowing specialist's food and drink recommendations rather than changing textures yourself.

*Sources: [American Stroke Association — caregiver recovery guidance](https://www.stroke.org/en/help-and-support/for-family-caregivers/15-things-caregivers-Should-know-after-a-loved-one-has-had-a-stroke); [American Stroke Association — swallowing difficulties after stroke](https://www.stroke.org/en/about-stroke/effects-of-stroke/physical-effects/dysphagia).*

### Recognize a change from baseline

Notice new or worsening movement, speech, balance, swallowing, mood or ability to complete tasks. Record everyday changes in Track, but never use a check-in to decide whether sudden stroke symptoms are safe. Sudden new stroke signs require emergency help.

*Sources: [American Stroke Association — caregiver recovery guidance](https://www.stroke.org/en/help-and-support/for-family-caregivers/15-things-caregivers-Should-know-after-a-loved-one-has-had-a-stroke); [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

### Other emergency warning signs

Sudden severe headache without an obvious cause, sudden numbness, or sudden confusion can also be stroke warning signs. Do not assume that stroke is just a person's usual disability or wait for an appointment.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

**Visual review:**
- B.E. F.A.S.T. — existing renderer (review wording): All six sections use the existing interactive cards.
- Blocked blood vessel versus bleeding — proposed concept: Two labeled conceptual brain-vessel illustrations; do not imply a home diagnosis.

**Reviewer sign-off:** Name: __________  Date: __________  Decision: __________  Notes: __________

---

## Transient ischemic attack (TIA) (`tia`)

Understand why temporary stroke-like symptoms require emergency assessment.

### What is a TIA?

A transient ischemic attack is a temporary interruption of blood flow to the brain. Its symptoms can resemble a stroke and may resolve, but a caregiver cannot safely distinguish TIA from stroke at home.

*Sources: [American Stroke Association — transient ischemic attack](https://www.stroke.org/en/about-stroke/types-of-stroke/tia-transient-ischemic-attack); [American Stroke Association — types of stroke](https://www.stroke.org/en/about-stroke/types-of-stroke).*

### Why it is urgent

TIA can be a warning of future stroke. Even if symptoms have completely disappeared, urgent medical evaluation is needed. Do not wait for a routine visit or use an app check-in to decide what happened.

*Sources: [American Stroke Association — transient ischemic attack](https://www.stroke.org/en/about-stroke/types-of-stroke/tia-transient-ischemic-attack).*

### B — Balance

Sudden difficulty walking, loss of balance or unusual dizziness can be a warning sign.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

### E — Eyes

A sudden change in vision, including loss of vision or double vision, needs emergency attention.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

### F — Face

One side of the face may suddenly droop or feel numb. A smile may become uneven.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

### A — Arms

Sudden weakness or numbness in an arm, especially on one side, is a warning sign.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

### S — Speech

Sudden slurred speech, difficulty speaking or difficulty understanding speech can indicate stroke.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

### T — Time

If even one sudden stroke warning sign appears, call local emergency services immediately. Note when symptoms began or when the person was last known well. Do not wait for symptoms to disappear.

*Sources: [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms); [American Stroke Association — transient ischemic attack](https://www.stroke.org/en/about-stroke/types-of-stroke/tia-transient-ischemic-attack).*

### After emergency evaluation

Support the treatment and follow-up instructions given by the healthcare team. Keep an accurate medication list and note any new symptoms. Never start or stop blood-thinning medications based on this lesson.

*Sources: [American Stroke Association — transient ischemic attack](https://www.stroke.org/en/about-stroke/types-of-stroke/tia-transient-ischemic-attack); [American Stroke Association — caregiver recovery guidance](https://www.stroke.org/en/help-and-support/for-family-caregivers/15-things-caregivers-Should-know-after-a-loved-one-has-had-a-stroke).*

**Visual review:**
- B.E. F.A.S.T. — existing renderer (review wording): Use the same warning signs but emphasize symptoms resolving does not make TIA safe.

**Reviewer sign-off:** Name: __________  Date: __________  Decision: __________  Notes: __________

---

## Congestive heart failure (CHF) (`heart`)

Understand congestive heart failure, everyday changes and when to get help.

### What is heart failure?

Heart failure means the heart cannot fill or pump well enough to meet the body's needs. It does not mean the heart has stopped. Congestive heart failure includes fluid buildup, which may cause swelling or breathlessness.

*Sources: [American Heart Association — what is heart failure](https://www.heart.org/en/health-topics/heart-failure/what-is-heart-failure); [American Heart Association — types of heart failure](https://www.heart.org/en/health-topics/heart-failure/what-is-heart-failure/types-of-heart-failure/).*

### Why symptoms occur

When circulation is affected, a person may tire more easily. Fluid collecting in the lungs can make breathing harder, while fluid in body tissues can lead to swollen ankles, legs or abdomen and weight changes.

*Sources: [American Heart Association — heart failure signs and symptoms](https://www.heart.org/en/health-topics/heart-failure/warning-signs-of-heart-failure); [American Heart Association — types of heart failure](https://www.heart.org/en/health-topics/heart-failure/what-is-heart-failure/types-of-heart-failure/).*

### Daily caregiving

Help the person follow their prescribed medications and the healthcare team's individualized activity, salt and fluid guidance. Do not impose generic fluid limits or adjust water pills without professional instructions. Support rest and suitable activities as advised.

*Sources: [American Heart Association — what is heart failure](https://www.heart.org/en/health-topics/heart-failure/what-is-heart-failure); [American Heart Association — physical changes to report](https://www.heart.org/en/health-topics/heart-failure/living-with-heart-failure-and-managing-advanced-hf/physical-changes-to-report-for-heart-failure).*

### What caregivers can observe

If the care plan requests it, record weight consistently, swelling, breathing changes, sleep, blood pressure or pulse. Ask the clinician which changes warrant a call; targets differ for each person.

*Sources: [American Heart Association — heart failure signs and symptoms](https://www.heart.org/en/health-topics/heart-failure/warning-signs-of-heart-failure); [American Heart Association — physical changes to report](https://www.heart.org/en/health-topics/heart-failure/living-with-heart-failure-and-managing-advanced-hf/physical-changes-to-report-for-heart-failure).*

### Green zone — Usual baseline

Breathing, energy and swelling are similar to the person's usual condition.

Continue the individualized care plan and routine observations.

This does not guarantee that the person is medically safe.

*Sources: [American Heart Association — heart failure signs and symptoms](https://www.heart.org/en/health-topics/heart-failure/warning-signs-of-heart-failure); [American Heart Association — physical changes to report](https://www.heart.org/en/health-topics/heart-failure/living-with-heart-failure-and-managing-advanced-hf/physical-changes-to-report-for-heart-failure).*

### Yellow zone — Contact the care team

New or increasing swelling, breathlessness during activity or when lying down, unusual fatigue or unexpected weight changes need prompt advice.

Use the person's clinician-agreed instructions and report the change.

If symptoms are sudden or severe, get emergency help instead.

*Sources: [American Heart Association — heart failure signs and symptoms](https://www.heart.org/en/health-topics/heart-failure/warning-signs-of-heart-failure); [American Heart Association — physical changes to report](https://www.heart.org/en/health-topics/heart-failure/living-with-heart-failure-and-managing-advanced-hf/physical-changes-to-report-for-heart-failure).*

### Red zone — Emergency help

Severe breathlessness at rest, chest pain, collapse, or sudden severe symptoms can be an emergency.

Call local emergency services immediately. Do not wait for the app or a routine appointment.

*Sources: [American Heart Association — heart failure signs and symptoms](https://www.heart.org/en/health-topics/heart-failure/warning-signs-of-heart-failure); [American Heart Association — types of heart failure](https://www.heart.org/en/health-topics/heart-failure/what-is-heart-failure/types-of-heart-failure/).*

**Visual review:**
- Heart failure action zones — existing renderer (review wording): Reviewer checks red/yellow wording and individualized thresholds.
- Heart and fluid buildup — proposed concept: Heart pumping blood; separately show lungs and ankles as possible fluid buildup locations.

**Reviewer sign-off:** Name: __________  Date: __________  Decision: __________  Notes: __________

---

## Living with COPD (`copd`)

Learn how COPD affects breathing and how to recognize worsening symptoms.

### What is COPD?

Chronic obstructive pulmonary disease (COPD) is a long-term lung condition that makes airflow difficult. Airways may become narrowed or inflamed, and air sacs may be damaged. Symptoms and treatment needs differ from person to person.

*Sources: [NHLBI — COPD treatment](https://www.nhlbi.nih.gov/health/copd/treatment); [NHLBI — COPD symptoms and when to seek help](https://www.nhlbi.nih.gov/health/copd/symptoms).*

### What caregivers may notice

A persistent cough, mucus, wheezing, breathlessness and tiring with usual tasks can occur. Knowing the person's usual breathing pattern and activity level helps identify changes worth reporting.

*Sources: [NHLBI — COPD symptoms and when to seek help](https://www.nhlbi.nih.gov/health/copd/symptoms); [NHLBI — COPD at home](https://www.nhlbi.nih.gov/health/copd/living-with).*

### Daily support and oxygen safety

Encourage prescribed medicines and inhaler use as trained by the care team. Keep smoke and other lung irritants away. Follow the prescribed oxygen rate and equipment instructions; oxygen increases fire risk, so avoid flames and smoking nearby.

*Sources: [NHLBI — COPD at home](https://www.nhlbi.nih.gov/health/copd/living-with); [NHLBI — COPD treatment](https://www.nhlbi.nih.gov/health/copd/treatment); [NHLBI — lung treatments and oxygen safety](https://www.nhlbi.nih.gov/health/lung-treatments).*

### Green zone — Usual baseline

Breathing, cough, mucus and usual activities are close to the person's baseline.

Follow the prescribed treatment and activity plan.

Rehabilitation and self-management support may be recommended by the care team.

*Sources: [NHLBI — COPD at home](https://www.nhlbi.nih.gov/health/copd/living-with); [NHLBI — COPD symptoms and when to seek help](https://www.nhlbi.nih.gov/health/copd/symptoms).*

### Yellow zone — Contact the care team

New difficulty breathing, increased cough, changes in mucus or fever may signal a flare-up.

Contact the healthcare provider promptly and follow the individual action plan.

Do not change oxygen or medicine doses without instructions.

*Sources: [NHLBI — COPD symptoms and when to seek help](https://www.nhlbi.nih.gov/health/copd/symptoms); [NHLBI — COPD treatment](https://www.nhlbi.nih.gov/health/copd/treatment).*

### Red zone — Emergency help

Call local emergency services if the person has severe difficulty breathing or speaking, blue or gray lips, unusual reduced alertness, or prescribed emergency treatment is not helping.

Do not wait to record an observation before seeking help.

*Sources: [NHLBI — COPD symptoms and when to seek help](https://www.nhlbi.nih.gov/health/copd/symptoms).*

**Visual review:**
- COPD action zones — existing renderer (review wording): Not a diagnostic tool or a universal oxygen threshold.
- Airway and air sac changes — proposed concept: Compare open and narrowed airways, with a separate simplified air-sac panel.

**Reviewer sign-off:** Name: __________  Date: __________  Decision: __________  Notes: __________

---

## Diabetes (`diabetes`)

Understand glucose, insulin, caregiving routines and urgent symptoms.

### What is diabetes?

Glucose is a type of sugar the body uses for energy. Insulin helps glucose move out of the bloodstream into cells. Diabetes develops when the body makes too little insulin or cannot use it effectively, so glucose can build up in the blood.

*Sources: [CDC — diabetes basics](https://www.cdc.gov/diabetes/about/).*

### Type 1 and type 2

In type 1 diabetes, the body makes little or no insulin and prescribed insulin is essential. In type 2 diabetes, the body does not respond well to insulin and may later make too little. Treatments are individualized; do not assume everyone uses the same medicine.

*Sources: [CDC — diabetes basics](https://www.cdc.gov/diabetes/about/); [NIDDK — managing diabetes](https://www.niddk.nih.gov/health-information/diabetes/overview/managing-diabetes).*

### Daily caregiving

Follow the person's prescribed medication, glucose monitoring, meal and activity instructions. Note the time, value and unit of glucose readings, along with symptoms if requested. Help the person keep appointments and check feet and skin as advised.

*Sources: [NIDDK — managing diabetes](https://www.niddk.nih.gov/health-information/diabetes/overview/managing-diabetes).*

### Low blood glucose

Shaking, sweating, dizziness, unusual hunger, confusion or weakness can occur when glucose is too low. Follow the person's clinician-approved low-glucose plan if they are awake and can swallow. If unconscious, seizing, unable to swallow safely or severely confused, call emergency services; do not give anything by mouth. Use prescribed rescue medicine only if trained and directed.

*Sources: [NIDDK — low blood glucose](https://www.niddk.nih.gov/health-information/diabetes/overview/preventing-problems/low-blood-glucose-hypoglycemia); [NIDDK — managing diabetes](https://www.niddk.nih.gov/health-information/diabetes/overview/managing-diabetes).*

### High glucose and urgent changes

Persistent high glucose can cause problems. Severe illness with vomiting, inability to keep fluids down, fruity-smelling breath or difficulty breathing can indicate a dangerous complication such as diabetic ketoacidosis. Seek emergency care. Follow the individualized sick-day plan for other changes; never use the app to calculate insulin doses.

*Sources: [CDC — diabetic ketoacidosis](https://www.cdc.gov/diabetes/about/diabetic-ketoacidosis.html); [NIDDK — managing diabetes](https://www.niddk.nih.gov/health-information/diabetes/overview/managing-diabetes).*

### Understanding common records

A finger-stick meter or continuous glucose monitor provides readings. A1C is a lab result reflecting average glucose over recent months. Ask the care team which readings and personal targets matter; numbers alone do not establish a diagnosis or determine dosing.

*Sources: [NIDDK — managing diabetes](https://www.niddk.nih.gov/health-information/diabetes/overview/managing-diabetes).*

**Visual review:**
- Glucose and insulin — proposed concept: Show glucose in blood, insulin-assisted movement into a cell, and reduced insulin action. Not a dosing diagram.
- Low versus high glucose awareness — proposed concept: Separate side-by-side warning cards; clinician verifies wording, no universal thresholds.

**Reviewer sign-off:** Name: __________  Date: __________  Decision: __________  Notes: __________

---

## Kidney disease (`kidney`)

Understand chronic kidney disease and safe daily support.

### What do kidneys do?

The kidneys filter the blood, remove waste and extra water, and help balance minerals and blood pressure. Chronic kidney disease (CKD) means the kidneys are damaged or do not filter normally over time.

*Sources: [NIDDK — chronic kidney disease](https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/what-is-chronic-kidney-disease); [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure).*

### Why monitoring matters

Early kidney disease may have no obvious symptoms. Blood and urine tests help the healthcare team monitor kidney function. The eGFR estimates filtration, while urine albumin testing can reveal protein leakage.

*Sources: [NIDDK — chronic kidney disease](https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/what-is-chronic-kidney-disease); [NIDDK — managing chronic kidney disease](https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/managing).*

### Daily caregiving

Help the person take medications as prescribed and attend kidney-care appointments. Ask the care team before using over-the-counter medicines, supplements or herbal products. Food, salt, potassium and fluid guidance depend on test results and treatment; follow an individualized plan rather than a generic kidney diet.

*Sources: [NIDDK — managing chronic kidney disease](https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/managing); [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure).*

### What caregivers can observe

Report changes in urination, swelling, appetite, energy or nausea to the kidney team, especially if symptoms are new or worsening. Record blood pressure or weight only as directed. A lack of symptoms does not show that kidney function is normal.

*Sources: [NIDDK — chronic kidney disease](https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/what-is-chronic-kidney-disease); [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure); [NIDDK — managing chronic kidney disease](https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/managing).*

### When to seek help

Contact the care team promptly for concerning new symptoms or a marked change in urine output. Severe breathing difficulty, chest pain, collapse or sudden confusion need emergency medical help. Do not delay while tracking symptoms.

*Sources: [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure); [NHS — sudden confusion](https://www.nhs.uk/symptoms/confusion/).*

**Visual review:**
- Kidney filtering — proposed concept: Show kidneys receiving blood, filtered blood returning, and urine going to bladder; simplified rather than anatomical at scale.

**Reviewer sign-off:** Name: __________  Date: __________  Decision: __________  Notes: __________

---

## Renal failure (kidney failure) (`renal-failure`)

Learn what kidney failure means and how to support the kidney care team.

### What is kidney failure?

Kidney failure means the kidneys cannot do enough of their usual work. Wastes and extra fluid may accumulate and mineral levels may become unsafe. Kidney failure can follow advanced chronic disease or occur rapidly in acute kidney injury; only professionals can assess the cause.

*Sources: [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure).*

### Treatment options

Depending on the cause, kidney function and the person's goals, treatment may include dialysis, kidney transplantation or supportive kidney care. The healthcare team explains the benefits, risks and options. The caregiver does not choose treatment based on symptoms alone.

*Sources: [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure).*

### Daily caregiving

Support the agreed medication and follow-up routine. Ask the kidney team for individualized food and fluid recommendations because needs depend on lab results and treatment. Do not change medicines, fluid intake or dialysis schedules on your own.

*Sources: [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure); [NIDDK — managing chronic kidney disease](https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/managing).*

### Changes to report

New or worsening swelling, changes in urination, reduced appetite, nausea, tiredness or increasing breathlessness should be reported promptly. Severe breathlessness, chest pain, collapse or new severe confusion require emergency care.

*Sources: [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure); [NHS — sudden confusion](https://www.nhs.uk/symptoms/confusion/).*

### What Track is for

Use Track to note how the person's usual comfort and daily function change. Readings and symptoms can help professionals understand the situation, but this tool cannot estimate kidney function or replace blood tests and clinical assessment.

*Sources: [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure); [NIDDK — managing chronic kidney disease](https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/managing).*

**Visual review:**
- Reduced kidney filtering — proposed concept: A conceptual healthy-vs-reduced-filtration comparison showing waste and fluid accumulation; no quantitative prognosis.

**Reviewer sign-off:** Name: __________  Date: __________  Decision: __________  Notes: __________

---

## Dialysis caregiver guide (`dialysis`)

Understand dialysis methods, everyday support and treatment warning signs.

### What is dialysis?

Dialysis removes some waste and extra fluid when kidneys cannot do enough. It also helps manage blood mineral balance. Dialysis does not replace every kidney function or cure the underlying disease.

*Sources: [NIDDK — hemodialysis](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/hemodialysis); [NIDDK — peritoneal dialysis](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/peritoneal-dialysis); [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure).*

### Two common methods

Hemodialysis filters blood through a machine and returns it to the body. Peritoneal dialysis uses fluid and the lining inside the abdomen to remove waste and fluid. Each person has a prescribed schedule and access method.

*Sources: [NIDDK — hemodialysis](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/hemodialysis); [NIDDK — peritoneal dialysis](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/peritoneal-dialysis).*

### Daily support

Support treatment attendance, prescribed medication and the dialysis team's food/fluid instructions. Keep the contact numbers for the dialysis team available. Only perform equipment or access care if trained and instructed; do not adjust machine settings or skip a session.

*Sources: [NIDDK — hemodialysis](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/hemodialysis); [NIDDK — peritoneal dialysis](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/peritoneal-dialysis); [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure).*

### Protecting the access

A vascular access carries blood during hemodialysis; a catheter may be used for peritoneal dialysis. Follow the team's hygiene and access-care instructions. Report signs of infection or changes in the access promptly. For home dialysis, use only the technique you were trained to use.

*Sources: [NIDDK — hemodialysis](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/hemodialysis); [NIDDK — peritoneal dialysis](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/peritoneal-dialysis).*

### When dialysis problems need help

Contact the dialysis team urgently if there is fever, redness, swelling, drainage or pain around the access, or cloudy drained peritoneal fluid. Severe breathlessness, serious uncontrolled bleeding, collapse or severe illness require emergency help.

*Sources: [NIDDK — hemodialysis](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/hemodialysis); [NIDDK — peritoneal dialysis](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/peritoneal-dialysis); [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure).*

### Observing daily function

Note changes in comfort, swelling, appetite, energy or symptoms after treatments. If requested, record weight and blood pressure as instructed. An app note does not replace contacting the dialysis unit when a problem occurs.

*Sources: [NIDDK — hemodialysis](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/hemodialysis); [NIDDK — what is kidney failure](https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/what-is-kidney-failure).*

**Visual review:**
- Hemodialysis versus peritoneal dialysis — proposed concept: Two conceptual panels, no procedural steps or needle placement instructions.

**Reviewer sign-off:** Name: __________  Date: __________  Decision: __________  Notes: __________

---

## Dementia (`dementia`)

Understand dementia and support communication, routine, safety and dignity.

### What is dementia?

Dementia is a group of symptoms that affect memory, thinking, communication and daily function. It has several possible causes, including Alzheimer’s disease and vascular dementia. Dementia is not an inevitable part of normal aging.

*Sources: [Alzheimer’s Association — dementia versus Alzheimer’s disease](https://www.alz.org/alzheimers-dementia/difference-between-dementia-and-alzheimer-s).*

### What may change

A person may have a harder time remembering information, finding words, completing familiar tasks or navigating places. Behavior and abilities may vary. A healthcare professional can assess new or worsening concerns.

*Sources: [Alzheimer’s Association — dementia versus Alzheimer’s disease](https://www.alz.org/alzheimers-dementia/difference-between-dementia-and-alzheimer-s); [Alzheimer’s Association — communication](https://www.alz.org/help-support/caregiving/daily-care/communications).*

### Communication with dignity

Speak directly to the person in a calm voice. Use short phrases and one question at a time. Give time to respond, offer choices, and reassure instead of arguing or repeatedly correcting. Include the person in decisions as much as possible.

*Sources: [Alzheimer’s Association — communication](https://www.alz.org/help-support/caregiving/daily-care/communications).*

### Daily support and home safety

Try familiar, flexible routines, meaningful activities and adequate rest. Reduce clutter, improve lighting and discuss supervision or wandering concerns with the care team. Support safe independence instead of assuming the person cannot participate.

*Sources: [Alzheimer’s Association — daily care routines](https://www.alz.org/help-support/caregiving/daily-care/daily-care-plan); [National Institute on Aging — Alzheimer’s home safety](https://www.nia.nih.gov/health/safety/home-safety-checklist-alzheimers-disease).*

### Recognize distress

Agitation or changes in behavior may reflect discomfort, pain, tiredness, unmet needs or environmental stress. Note what happened beforehand and seek advice for persistent or concerning changes. Do not use restraint or sedation on the basis of this lesson.

*Sources: [National Institute on Aging — Alzheimer’s behavior changes](https://www.nia.nih.gov/alzheimers/publication/caring-person-ad/understanding-how-ad-changes-people-challenges-and-coping).*

### Sudden changes are different

Sudden confusion, new weakness, severe illness or a sudden change in alertness should not be assumed to be dementia. Seek immediate medical help for sudden confusion or other acute warning signs.

*Sources: [NHS — sudden confusion](https://www.nhs.uk/symptoms/confusion/); [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms).*

**Visual review:**
- Supportive communication and routines — proposed concept: Show caregiver at eye level, one visual cue, a simple familiar routine and a well-lit uncluttered room.

**Reviewer sign-off:** Name: __________  Date: __________  Decision: __________  Notes: __________

---

## Alzheimer’s disease (`alzheimers`)

Learn about Alzheimer’s disease and ways to support changing abilities over time.

### What is Alzheimer’s disease?

Alzheimer’s is a progressive brain disease and a common cause of dementia. It can affect memory, language, judgment and everyday skills. Alzheimer’s disease is not the same as all dementia, and each person's progression is different.

*Sources: [Alzheimer’s Association — dementia versus Alzheimer’s disease](https://www.alz.org/alzheimers-dementia/difference-between-dementia-and-alzheimer-s).*

### Early and later changes

Changes may begin with forgetfulness or difficulty learning new information. Over time, a person may need more help with familiar tasks, communication, eating or personal care. Treat the person with respect and encourage capabilities that remain.

*Sources: [Alzheimer’s Association — dementia versus Alzheimer’s disease](https://www.alz.org/alzheimers-dementia/difference-between-dementia-and-alzheimer-s); [Alzheimer’s Association — communication](https://www.alz.org/help-support/caregiving/daily-care/communications).*

### Helpful routines

Use predictable but flexible daily routines. Offer familiar activities, allow rest, and avoid rushing. Break tasks into manageable steps and use a calm environment to reduce frustration.

*Sources: [Alzheimer’s Association — daily care routines](https://www.alz.org/help-support/caregiving/daily-care/daily-care-plan); [Alzheimer’s Association — communication](https://www.alz.org/help-support/caregiving/daily-care/communications).*

### Safer care at home

Improve lighting, remove tripping hazards, address risks around appliances and medications, and discuss wandering or supervision concerns with the healthcare team. Revisit safety needs as abilities change.

*Sources: [National Institute on Aging — Alzheimer’s home safety](https://www.nia.nih.gov/health/safety/home-safety-checklist-alzheimers-disease).*

### Understanding behavior changes

Fear, frustration, restlessness and sleep changes can occur. Look for discomfort or unmet needs, calmly reassure the person and contact the care team for persistent problems. Sudden confusion or a rapid change in alertness is not something to assume is part of gradual Alzheimer's progression; seek urgent medical help.

*Sources: [National Institute on Aging — Alzheimer’s behavior changes](https://www.nia.nih.gov/alzheimers/publication/caring-person-ad/understanding-how-ad-changes-people-challenges-and-coping); [NHS — sudden confusion](https://www.nhs.uk/symptoms/confusion/).*

### Support for caregivers

Caregiving can be demanding. Ask trusted people and the healthcare team about respite and caregiver education. Record everyday changes in memory, mood, sleep, function or safety to share when appropriate.

*Sources: [Alzheimer’s Association — daily care routines](https://www.alz.org/help-support/caregiving/daily-care/daily-care-plan); [National Institute on Aging — Alzheimer’s behavior changes](https://www.nia.nih.gov/alzheimers/publication/caring-person-ad/understanding-how-ad-changes-people-challenges-and-coping).*

**Visual review:**
- A familiar day — proposed concept: A morning-to-evening routine with accessible labels, examples rather than prescriptive schedule.

**Reviewer sign-off:** Name: __________  Date: __________  Decision: __________  Notes: __________

---

## Parkinson’s disease (`parkinsons`)

Understand Parkinson’s movement and non-movement symptoms and the caregiver’s role.

### What is Parkinson’s disease?

Parkinson’s is a progressive disorder of the brain that affects nerve cells involved in movement, including dopamine-producing cells. Symptoms can affect much more than movement and vary from person to person.

*Sources: [Parkinson’s Foundation — what is Parkinson’s](https://www.parkinson.org/understanding-parkinsons/what-is-parkinsons).*

### Movement and non-movement changes

Slow movement, stiffness, tremor and balance problems can occur. People may also experience sleep difficulties, constipation, mood changes or problems with thinking. Not everyone has tremor or the same progression.

*Sources: [Parkinson’s Foundation — what is Parkinson’s](https://www.parkinson.org/understanding-parkinsons/what-is-parkinsons).*

### Daily mobility and medication support

Offer the type of mobility assistance recommended by the professional care team, reduce fall hazards and allow enough time for movement. Help keep prescribed Parkinson’s medicines on their individual schedule; do not stop or change doses without clinical guidance.

*Sources: [Parkinson’s Foundation — care partner resources](https://www.parkinson.org/resources-support/carepartners/resources); [Parkinson’s Foundation — hospital care initiative](https://www.parkinson.org/resources-support/professionals/our-care-strategy/hospital-care-initiative); [National Institute on Aging — Alzheimer’s home safety](https://www.nia.nih.gov/health/safety/home-safety-checklist-alzheimers-disease).*

### Speech and swallowing

Parkinson’s may affect speaking and swallowing muscles. Encourage communication at the person's own pace. Report coughing during meals, repeated choking, or new speech or swallowing difficulty to the care team. Follow professional swallowing recommendations; breathing difficulty from choking requires emergency help.

*Sources: [Parkinson’s Foundation — speech and swallowing](https://www.parkinson.org/understanding-parkinsons/non-movement-symptoms/speech-swallowing).*

### What caregivers can observe

Note changes in mobility, balance, falls, sleep, mood, ability to eat and daily function. If requested, record the timing of symptoms relative to prescribed medication; let the clinician interpret patterns.

*Sources: [Parkinson’s Foundation — what is Parkinson’s](https://www.parkinson.org/understanding-parkinsons/what-is-parkinsons); [Parkinson’s Foundation — care partner resources](https://www.parkinson.org/resources-support/carepartners/resources); [Parkinson’s Foundation — speech and swallowing](https://www.parkinson.org/understanding-parkinsons/non-movement-symptoms/speech-swallowing).*

### When to seek help

Contact the care team about persistent new or worsening symptoms, falls, or swallowing difficulties. Sudden stroke-like symptoms, sudden confusion, severe breathing difficulty or collapse need emergency help; do not assume they are usual Parkinson’s symptoms.

*Sources: [Parkinson’s Foundation — speech and swallowing](https://www.parkinson.org/understanding-parkinsons/non-movement-symptoms/speech-swallowing); [American Stroke Association — stroke warning signs](https://www.stroke.org/en/about-stroke/stroke-symptoms); [NHS — sudden confusion](https://www.nhs.uk/symptoms/confusion/).*

**Visual review:**
- Movement and non-movement changes — proposed concept: Separate walking/hand movement cues from sleep, mood, and swallowing; avoid depicting tremor as universal.

**Reviewer sign-off:** Name: __________  Date: __________  Decision: __________  Notes: __________

