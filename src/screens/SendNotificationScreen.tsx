import React, { useState } from "react";
import { View } from "react-native";
import {
  ANNOUNCEMENT_BODY_MAX, ANNOUNCEMENT_TITLE_MAX, loadAnnouncements, newRequestId, sendAnnouncement,
} from "../announcements";
import {
  AdminButton, AdminConfirm, AdminField, AdminGroup, AdminLoad, AdminNote, AdminPage, AdminRow, ago, plural, useAdminData,
} from "../components/AdminCalm";
import { getStaffMembership } from "../staff";

async function loadPage() {
  const membership = await getStaffMembership();
  if (!membership || membership.role !== "admin") throw new Error("Administrator access required.");
  return loadAnnouncements();
}

/** One message to everyone with an account: write it, see it, confirm, send. */
export function SendNotificationScreen() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [requestId, setRequestId] = useState(newRequestId);
  const [confirming, setConfirming] = useState(false);
  const { data: sent, loading, failed, message, setMessage, busy, refresh, run } = useAdminData(loadPage);

  const cleanTitle = title.trim();
  const cleanBody = body.trim();
  const tooLong = cleanTitle.length > ANNOUNCEMENT_TITLE_MAX || cleanBody.length > ANNOUNCEMENT_BODY_MAX;
  const ready = Boolean(cleanTitle && cleanBody) && !tooLong;
  const sending = busy === "send";

  // A changed message is a new send, and it has to be confirmed again.
  const edit = (change: (value: string) => void) => (value: string) => {
    change(value);
    setConfirming(false);
    setRequestId(newRequestId());
  };

  async function send() {
    const done = await run("send", async () => {
      const count = await sendAnnouncement({ requestId, title: cleanTitle, body: cleanBody });
      return `Sent to ${plural(count, "person", "people")}.`;
    });
    setConfirming(false);
    if (!done) return;
    setTitle("");
    setBody("");
    setRequestId(newRequestId());
  }

  return (
    <AdminPage title="Send a notification" body="It goes to everyone with an account." message={message} onDismiss={() => setMessage("")}>
      {!sent ? <AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /> : (
        <>
          <View style={{ gap: 16 }}>
            <AdminField label="Title" value={title} onChange={edit(setTitle)} editable={!sending}
              hint={`${cleanTitle.length} of ${ANNOUNCEMENT_TITLE_MAX}`} />
            <AdminField label="Message" value={body} onChange={edit(setBody)} editable={!sending} multiline
              hint={`${cleanBody.length} of ${ANNOUNCEMENT_BODY_MAX}. It can show on a locked phone, so leave out names and health details.`} />
          </View>
          {ready && <AdminGroup title="How it will look"><AdminRow title={cleanTitle} detail={cleanBody} lines={20} note="now" /></AdminGroup>}
          {confirming ? (
            <AdminConfirm question="Send this to everyone with an account? You cannot take it back." confirm={sending ? "Sending…" : "Send now"}
              disabled={sending} onCancel={() => setConfirming(false)} onConfirm={() => void send()} />
          ) : <AdminButton title="Send to everyone" disabled={!ready || busy !== null} onPress={() => setConfirming(true)} />}
          {sent.length > 0 && (
            <AdminGroup title="Sent before">
              {sent.map((item) => (
                <AdminRow key={item.id} title={item.title} detail={`${item.body}\nSent to ${plural(item.recipientCount, "person", "people")}`} lines={4} note={ago(item.createdAt)} />
              ))}
            </AdminGroup>
          )}
          {!sent.length && <AdminNote>Nothing has been sent yet.</AdminNote>}
        </>
      )}
    </AdminPage>
  );
}
