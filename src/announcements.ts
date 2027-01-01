import { supabase } from "./supabase";

export const ANNOUNCEMENT_TITLE_MAX = 80;
export const ANNOUNCEMENT_BODY_MAX = 500;

export type Announcement = { id: string; title: string; body: string; recipientCount: number; createdAt: string };

export async function loadAnnouncements(): Promise<Announcement[]> {
  const { data, error } = await supabase.from("announcements")
    .select("id, title, body, recipient_count, created_at")
    .order("created_at", { ascending: false }).limit(20);
  if (error) throw new Error("We could not load earlier notifications.");
  return (data ?? []).map((row) => ({
    id: row.id, title: row.title, body: row.body, recipientCount: row.recipient_count, createdAt: row.created_at,
  }));
}

/** Sends to everyone with an account and returns how many people that was. */
export async function sendAnnouncement(input: { requestId: string; title: string; body: string }): Promise<number> {
  const { data, error } = await supabase.rpc("send_announcement", {
    p_request_id: input.requestId, p_title: input.title.trim(), p_body: input.body.trim(),
  });
  if (error) throw new Error(error.message || "We could not send this notification.");
  return Number(data ?? 0);
}

/** Identifies one send, so a second tap or a retry never sends it twice. */
export function newRequestId(): string {
  const native = globalThis.crypto?.randomUUID?.bind(globalThis.crypto);
  if (native) return native();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (slot) => {
    const value = Math.floor(Math.random() * 16);
    return (slot === "x" ? value : (value & 3) | 8).toString(16);
  });
}
