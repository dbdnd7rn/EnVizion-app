// Plain-language basics for the everyday topics under More topics. General education, not a clinical review record.
import type { LearnCategoryMeta, LearnSection } from "../learnPresentation.ts";

const s = (title: string, body: string): LearnSection => ({ title, body });

export const everydayLessons: Record<string, LearnSection[]> = {
  medications: [
    s("Keep one list", "Write down every medicine, vitamin and cream the person uses. Add how much, what time and what it is for. Take the list to every visit."),
    s("Make it easy to remember", "Give medicines at the same time each day. A pill box, a phone reminder or a note by the kettle can help. Ask the pharmacist before crushing or splitting a tablet."),
    s("If a dose is missed", "Do not give a double dose to catch up. Check the leaflet or call the pharmacist to ask what to do."),
    s("When to ask for help", "Call the doctor or pharmacist about new dizziness, a rash, more confusion, or before adding anything new. If someone may have taken too much, or has trouble breathing, call for emergency help."),
  ],
  symptoms: [
    s("Start with what is normal", "Notice how the person usually eats, sleeps, walks, breathes and talks. Knowing a normal day makes a change easier to spot."),
    s("Write down what you see", "Say what changed, when it began and how long it lasted. “Stopped twice on the stairs this morning” helps more than “not well”."),
  ],
  "home-care": [
    s("Make the home safer", "Clear loose rugs and cords. Add good lights and a night light. Put grab bars by the toilet and shower. Keep everyday things within easy reach."),
    s("Keep a simple routine", "Regular times for meals, washing, medicine and rest make the day calmer. Do one thing at a time and leave extra time."),
    s("Let them do what they can", "Help with the hard part, not the whole task. Offer two choices, such as the blue shirt or the green one. It protects their dignity and strength."),
    s("Look after yourself too", "Ask family or friends for one clear job, such as Tuesday lunch. Take breaks. If you are worn out, tell a doctor or nurse. You matter as well."),
  ],
  appointments: [
    s("Before you go", "Write your top three questions, with the most important one first. Pack the medicine list, recent test results and your notes about what changed."),
    s("During the visit", "Say the biggest worry early. Ask them to explain any word you do not know. It helps to repeat the plan back: “So we should…?”"),
    s("Before you leave", "Ask what happens next, who to call with questions, and what should make you call sooner. Ask for it in writing."),
  ],
};

/** On the Symptoms page: plain signs that lead to a guide. They help people find information, not a cause. */
export const noticing: { title: string; hint: string; guide?: string; area?: LearnCategoryMeta["id"] }[] = [
  { title: "Forgetting or confusion", hint: "Memory guides", area: "neuro" },
  { title: "Coughing or getting out of breath", hint: "Lung guide", guide: "copd" },
  { title: "Swelling, or very tired", hint: "Heart guide", guide: "heart" },
  { title: "Shaking, stiffness or falls", hint: "Parkinson’s guide", guide: "parkinsons" },
  { title: "Very thirsty, or sugar changes", hint: "Diabetes guide", guide: "diabetes" },
  { title: "Changes in passing urine", hint: "Kidney guides", area: "kidney" },
];
