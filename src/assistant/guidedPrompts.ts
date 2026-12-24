/**
 * Plain wording and tap-to-answer replies for the toolkit's guided questions.
 * The toolkit finds its place in a draft by its own exact wording, so messages keep that wording
 * in the conversation and in history. Only what the caregiver sees on screen changes.
 */
const TITLE = "What should the reminder say?";
const DATE = "What date is the reminder for? Use YYYY-MM-DD, today, or tomorrow.";
const TIME = "What time is the reminder for? Use HH:MM in 24-hour time, or include AM/PM (for example, 9 AM).";
const NOTE = "What would you like to record in the care note? Write the facts in your own words.";
const REMINDER_READY = "Your reminder draft is ready for ";
const NOTE_READY = "I've prepared your own words as a care-note draft.";

export function plainReply(text: string): string {
  if (text.startsWith(DATE)) {
    return (text.includes("have passed") ? "That time has already passed. What day should it be?" : "What day is it for?") +
      " You can also type a date, like 2027-01-15.";
  }
  if (text.startsWith(TIME)) return "And what time? You can also type one, like 2:30 PM.";
  if (text.startsWith(REMINDER_READY)) return "Your reminder is ready. Change anything that needs it.";
  if (text.startsWith(NOTE_READY)) return "I've kept your own words. Check the note before saving.";
  return text;
}

export const asksForNote = (text = "") => text.startsWith(NOTE);

export function quickReplies(text: string, answered = "", now = new Date()): string[] {
  if (text.startsWith(TITLE)) return ["Call the clinic", "Refill request", "Family update"];
  if (text.startsWith(DATE)) return ["Today", "Tomorrow"];
  if (text.startsWith(TIME)) {
    // Do not offer a time that has already gone by today.
    const earliest = /\btoday\b/i.test(answered) ? now.getHours() + 1 : 0;
    return [[9, "9 AM"], [13, "1 PM"], [18, "6 PM"]]
      .filter(([hour]) => Number(hour) >= earliest).map(([, label]) => String(label));
  }
  return [];
}

/** "Rosa's", "James'", or "your" when the person is looking at their own profile. */
export function profileOwner(name: string, isPatient: boolean): string {
  if (isPatient) return "your";
  const trimmed = name.trim();
  return trimmed ? trimmed + (/s$/i.test(trimmed) ? "'" : "'s") : "this person's";
}
