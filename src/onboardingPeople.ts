export type CarePerson = "mum" | "dad" | "partner" | "other" | "self";

/** `relationship` is the text saved on the care profile. "Myself" also marks a self-care account. */
export const carePeople: { id: CarePerson; label: string; relationship: string; nameQuestion: string }[] = [
  { id: "mum", label: "Mum", relationship: "My mum", nameQuestion: "Lovely! What's your mum's name?" },
  { id: "dad", label: "Dad", relationship: "My dad", nameQuestion: "Lovely! What's your dad's name?" },
  { id: "partner", label: "My partner", relationship: "My partner", nameQuestion: "Lovely! What's your partner's name?" },
  { id: "other", label: "Someone else", relationship: "A loved one", nameQuestion: "Lovely! What's their name?" },
  { id: "self", label: "Me", relationship: "Myself", nameQuestion: "Good for you! What should we call you?" },
];

/** The first name from a sign-up form or Google account, or "" when there is none. */
export function firstNameOf(metadata: Record<string, unknown> | undefined): string {
  const full = metadata?.full_name ?? metadata?.name;
  return typeof full === "string" ? full.trim().split(/\s+/)[0] : "";
}

/** "You're here caring for your mum", from the saved "My mum". */
export function caringFor(relationship: string): string {
  return relationship.toLowerCase().replace(/^my /, "your ");
}
