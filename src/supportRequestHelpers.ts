export type SupportChannel = "In-app inbox" | "WhatsApp" | "Email";

// Requests hold 1200 characters. The rest is kept free for the reply details added below.
export const supportMessageLimit = 1100;
export const supportContactLimit = 70;

/** Returns what is wrong with the reply details, or an empty string. */
export function supportContactIssue(channel: SupportChannel, contact: string): string {
  const value = contact.trim();
  if (channel === "WhatsApp" && (value.replace(/\D/g, "").length < 7 || /[^\d\s()+.-]/.test(value))) {
    return "Add your WhatsApp number, with the country code.";
  }
  if (channel === "Email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Add an email address we can reply to.";
  return "";
}

/** Staff see only the request text, so the number or address to reply to has to travel with it. */
export function supportRequestText(message: string, channel: SupportChannel, contact: string): string {
  const body = message.trim().slice(0, supportMessageLimit);
  return channel === "In-app inbox" ? body : `${body}\n\nReply by ${channel}: ${contact.trim().slice(0, supportContactLimit)}`;
}

export function supportStatusLabel(status: string): string {
  return status === "closed" ? "Closed"
    : status === "responded" ? "Response available"
    : status === "in_review" ? "In review"
    : "Submitted";
}
