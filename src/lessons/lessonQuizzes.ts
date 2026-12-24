// Short practice questions on the built-in lessons: [question, right answer, other answer, why].
export type LessonQuiz = [question: string, right: string, other: string, why: string];

export const lessonQuizzes: Record<string, LessonQuiz[]> = {
  copd: [
    ["What does spirometry measure?", "How much air a person can blow out, and how fast", "How much oxygen is in the room", "Spirometry is the main breathing test for COPD."],
    ["Why must flames and smoking stay away from home oxygen?", "Oxygen makes fires start and spread more easily", "Smoke uses up the oxygen in the tank", "Oxygen raises fire risk, so keep flames and smoking well away."],
    ["Mucus is darker and breathing is harder than usual. What fits best?", "Follow the action plan and call the care team promptly", "Wait for the next routine visit", "These can be early signs of a flare-up. Severe trouble breathing is an emergency."],
  ],
  heart: [
    ["What does heart failure mean?", "The heart cannot fill or pump well enough", "The heart has stopped beating", "The heart is still beating, but it is not keeping up with the body’s needs."],
    ["Why might the team ask for daily weights?", "A rise can be a sign of fluid building up", "To set a calorie target", "Weight can change before swelling is easy to see."],
    ["What does an ejection fraction describe?", "The share of blood the main chamber pumps out with each beat", "The number of heartbeats in a minute", "It is usually estimated with an echocardiogram."],
  ],
  diabetes: [
    ["What does A1C show?", "Average blood glucose over about three months", "Blood glucose at this moment", "A meter shows one moment. A1C shows the longer picture."],
    ["Someone with low glucose cannot swallow safely. What comes first?", "Call emergency services and give nothing by mouth", "Give them juice quickly", "Food or drink could cause choking. Use a prescribed rescue medicine only if you are trained."],
    ["Why check the feet every day?", "Diabetes can reduce feeling, so sores may go unnoticed", "It lowers blood glucose", "Finding a sore early helps prevent serious problems."],
  ],
  kidney: [
    ["What does eGFR estimate?", "How well the kidneys filter blood", "How much water a person drinks", "A lower eGFR means less filtering."],
    ["Before giving a new pain reliever, what is the safest step?", "Ask the pharmacist or kidney team", "Choose the strongest one", "Some common pain relievers can harm the kidneys."],
    ["Does having no symptoms mean the kidneys are fine?", "No, early kidney disease often has no symptoms", "Yes, symptoms always come first", "Blood and urine tests find it earlier."],
  ],
  "renal-failure": [
    ["Which is a treatment choice to discuss?", "Dialysis, a transplant or supportive care", "Dialysis only", "The best choice depends on health and the person’s goals."],
    ["After a kidney transplant, what is usually needed?", "Lifelong medicine to prevent rejection", "No further checkups", "Regular follow-up helps protect the new kidney."],
  ],
  dialysis: [
    ["The usual buzzing over a fistula has gone. What should happen?", "Tell the dialysis team straight away", "Wait for the next session", "It can mean blood is not flowing well through the access."],
    ["Drained peritoneal fluid looks cloudy. What does this suggest?", "A possible infection that needs urgent advice", "The treatment is working well", "Cloudy fluid, belly pain or fever can be signs of infection."],
    ["What should you do if a session is missed?", "Call the dialysis unit right away", "Double the next session at home", "Fluid, potassium and waste can build up quickly."],
  ],
  stroke: [
    ["What does the T in B.E. F.A.S.T. remind you to do?", "Note the time and call emergency services", "Take a temperature", "Treatment depends on how quickly the person gets help."],
    ["Stroke signs disappear after ten minutes. What now?", "Still call emergency services", "Rest and see how tomorrow goes", "It may be a TIA, which can warn of a stroke."],
    ["A person with aphasia is searching for a word. What helps?", "Give time and offer pictures or yes or no questions", "Speak louder and faster", "Aphasia affects language, not intelligence or hearing."],
  ],
  tia: [
    ["Can you tell a TIA from a stroke at home?", "No, treat both as an emergency", "Yes, if the signs are mild", "The early signs are the same."],
    ["Which detail helps the team most?", "When it started and how long it lasted", "What was eaten the day before", "Timing helps them find the cause and plan care."],
  ],
  dementia: [
    ["The same question comes up again and again. What helps?", "Answer calmly, then guide to an activity", "Remind them they already asked", "They may not remember, and may need reassurance."],
    ["Confusion appears suddenly over hours. What should you do?", "Seek urgent medical help", "Assume the dementia is worse", "Sudden confusion can be a sign of illness that needs treatment."],
    ["Is dementia a normal part of aging?", "No, it is caused by diseases that affect the brain", "Yes, everyone gets it", "Age raises the risk, but it is not inevitable."],
  ],
  alzheimers: [
    ["Which question is easier to answer?", "“The blue shirt or the green one?”", "“What do you want to wear today?”", "Two choices are easier than an open question."],
    ["How are Alzheimer’s and dementia related?", "Alzheimer’s is one cause of dementia", "They are two names for the same thing", "Dementia describes symptoms. Alzheimer’s is the most common cause."],
  ],
  parkinsons: [
    ["Someone freezes while walking. What helps?", "Pause, shift weight and step to a count", "Pull them forward", "Pulling can cause a fall. A cue can restart movement."],
    ["Why does medicine timing matter?", "Symptoms can return as a dose wears off", "It changes the taste", "Keep to the person’s own schedule and tell hospital staff."],
    ["Does everyone with Parkinson’s have a tremor?", "No, symptoms differ from person to person", "Yes, always", "Slowness, stiffness and balance problems are also common."],
  ],
};
