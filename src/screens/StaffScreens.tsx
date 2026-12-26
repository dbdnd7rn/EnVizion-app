import React, { useCallback, useEffect, useRef, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuth } from "../auth";
import { loadManagedClinicalContent } from "../clinicalContent";
import {
  AdminButton, AdminConfirm, AdminEmpty, AdminField, AdminGroup, AdminLink, AdminLoad, AdminNote,
  AdminPage, AdminRow, AdminSegments, T, ago, plural, useAdminData,
} from "../components/AdminCalm";
import { QuietHillsArt } from "../components/QuietHillsArt";
import type { RootStack } from "../navigation";
import { TabPanel } from "../navigationMotion";
import { NotificationBell } from "../notifications";
import { loadPilotOperations, loadPilotSummary } from "../pilot";
import { ProfileAvatar } from "../profileAvatar";
import {
  getStaffMembership, loadStaffDashboard, loadStaffSupportThread, sendStaffReply,
  updateCoachingRequestStatus, updateSupportRequestStatus,
  type StaffCoachingRequest, type StaffMembership, type StaffSupportRequest,
} from "../staff";
import { supabase } from "../supabase";
import { artworkBackdrop, themeAction, themeForeground, themeSurface } from "../themeColors";
import { Brand, C, Icon } from "../ui";
import { useNav } from "./MainScreens";

const PAPER = "#FFFDFC";
const coachingOpen = (item: StaffCoachingRequest) => !["completed", "cancelled"].includes(item.status);
const coachingWaiting = (item: StaffCoachingRequest) => item.status === "submitted" || item.status === "in_review";

/** Refreshes when a request changes, without claiming to be live when it is not. */
function useStaffUpdates(name: string, member: StaffMembership | null | undefined, refresh: () => Promise<void>) {
  const userId = member?.userId;
  const role = member?.role;
  useFocusEffect(useCallback(() => {
    if (!userId) return;
    let alive = true;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const queueRefresh = () => {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => { if (alive) void refresh(); }, 550);
    };
    let channel = supabase
      .channel(`staff-${name}-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "support_requests" }, queueRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "support_messages" }, queueRefresh);
    if (role !== "support") {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table: "coaching_requests" }, queueRefresh);
    }
    channel.subscribe();
    return () => {
      alive = false;
      if (debounce) clearTimeout(debounce);
      void supabase.removeChannel(channel);
    };
  }, [name, userId, role, refresh]));
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

/** The sun from the quiet-moment page, holding the one number that matters. */
function WaitingSun({ count }: { count: number }) {
  const { width } = useWindowDimensions();
  const heroWidth = Math.min(width, 640);
  const size = 136;
  const top = 14;
  const height = top + size + 66;
  const rise = 60;
  return (
    <View style={{ height, marginHorizontal: -20, alignItems: "center", paddingTop: top }}>
      <View style={{ position: "absolute", top: -rise, width: heroWidth, height: height + rise }}>
        <QuietHillsArt width={heroWidth} height={height + rise} page={PAPER} paper={C.paper} sunY={rise + top + size / 2} sunRadius={size / 2} />
      </View>
      <View accessible accessibilityLabel={count ? `${count} waiting` : "Nothing waiting"} style={{
        width: size, height: size, borderRadius: size / 2, borderWidth: 4, alignItems: "center", justifyContent: "center",
        borderColor: artworkBackdrop("#FFFFFF", "#574570"), backgroundColor: artworkBackdrop("#FFEFC9", "#362B47"),
      }}>
        {count ? (
          <>
            <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: "Lora_500Medium", fontSize: 48, lineHeight: 56, color: C.ink }}>{count}</Text>
            <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: "DMSans_500Medium", fontSize: 14, lineHeight: 18, marginTop: -3, color: themeForeground("#5F5872") }}>waiting</Text>
          </>
        ) : <Icon name="checkmark" size={46} color={C.purple} />}
      </View>
    </View>
  );
}

function AccessRestricted() {
  const { signOut } = useAuth();
  return (
    <AdminPage back={false} title="Staff access required." body="Your account is signed in, but it is not an active EnVizion Life staff account. An administrator can turn staff access on.">
      <AdminButton title="Sign out" quiet onPress={() => void signOut()} />
    </AdminPage>
  );
}

/** Today: who is waiting, one button to help them, then anything else that needs a decision. */
export function StaffWorkspaceScreen() {
  const n = useNav();
  const { data, loading, failed, refresh } = useAdminData(async () => {
    const member = await getStaffMembership();
    if (!member) return { member, support: [], coaching: [], also: null, partial: false };
    const admin = member.role === "admin";
    const [dashboard, pilot, operations, content] = await Promise.all([
      loadStaffDashboard(),
      // The rest of the day still opens if one of these cannot be checked.
      admin ? loadPilotSummary().catch(() => undefined) : null,
      admin ? loadPilotOperations().catch(() => undefined) : null,
      admin ? loadManagedClinicalContent().catch(() => undefined) : null,
    ]);
    return {
      member, ...dashboard,
      also: { pilot, operations, content },
      partial: [pilot, operations, content].includes(undefined),
    };
  });
  useStaffUpdates("today", data?.member, refresh);

  if (!data) return <AdminPage back={false}><Brand height={52} /><AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /></AdminPage>;
  const member = data.member;
  if (!member) return <AccessRestricted />;

  const messages = data.support.filter((item) => item.needsReply).length;
  const coaching = data.coaching.filter(coachingWaiting).length;
  const waiting = messages + coaching;
  const guides = data.also?.content?.items ?? [];
  const inReview = guides.filter((item) => item.status === "clinical_review").length;
  const approved = guides.filter((item) => item.status === "approved").length;
  const ready = data.also?.pilot?.readyForActivation ?? 0;
  const stuck = data.also?.pilot?.stalledParticipants ?? 0;
  const problems = data.also?.operations?.openDiagnostics ?? 0;

  return (
    <AdminPage back={false}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 2, zIndex: 1 }}>
        <Brand height={48} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <NotificationBell onPress={() => n.navigate("Notifications")} />
          <ProfileAvatar name={member.displayName} size={43} />
        </View>
      </View>

      <View style={{ alignItems: "center", gap: 5, zIndex: 1 }}>
        <Text accessibilityRole="header" style={[T.title(), { textAlign: "center" }]}>{greeting()},{"\n"}{member.displayName.split(" ")[0]}.</Text>
        <Text style={[T.body(), { textAlign: "center" }]}>
          {!waiting ? "Nobody is waiting for you."
            : [messages && plural(messages, "message"), coaching && plural(coaching, "coaching request")].filter(Boolean).join(" and ") + " to answer."}
        </Text>
      </View>
      <WaitingSun count={waiting} />
      <View style={{ alignSelf: "center", minWidth: 220 }}>
        <AdminButton title="Open inbox" quiet={!waiting}
          onPress={() => n.navigate("StaffWorkspace", { screen: "StaffInbox", params: { section: messages || !coaching ? "messages" : "coaching" } })} />
      </View>

      <AdminGroup title="Also today">
        {ready > 0 && <AdminRow title="Ready to start the pilot" detail="Waiting for your go-ahead" count={ready} onPress={() => n.navigate("StaffWorkspace", { screen: "StaffPeople" })} />}
        {stuck > 0 && <AdminRow title="Stuck for 3 days or more" detail="A call or message may help" count={stuck} onPress={() => n.navigate("StaffWorkspace", { screen: "StaffPeople" })} />}
        {inReview > 0 && <AdminRow title="Guides to review" count={inReview} onPress={() => n.navigate("StaffWorkspace", { screen: "StaffGuides", params: { filter: "clinical_review" } })} />}
        {approved > 0 && <AdminRow title="Guides ready to publish" count={approved} onPress={() => n.navigate("StaffWorkspace", { screen: "StaffGuides", params: { filter: "approved" } })} />}
        {problems > 0 && <AdminRow title="App problems reported" count={problems} onPress={() => n.navigate("AppHealth")} />}
      </AdminGroup>
      {data.partial && <AdminNote>Some of today’s list could not be checked. Come back in a moment.</AdminNote>}
    </AdminPage>
  );
}

const nextCoaching: Partial<Record<StaffCoachingRequest["status"], { title: string; to: StaffCoachingRequest["status"] }>> = {
  submitted: { title: "Start arranging", to: "in_review" },
  in_review: { title: "Mark as scheduled", to: "scheduled" },
  scheduled: { title: "Mark as done", to: "completed" },
};
const coachingLabel: Record<StaffCoachingRequest["status"], string> = {
  submitted: "New", in_review: "Arranging", scheduled: "Scheduled", completed: "Done", cancelled: "Cancelled",
};

type InboxSection = "messages" | "coaching";
export function StaffInboxScreen({ route }: { route?: { params?: { section?: InboxSection } } }) {
  const n = useNav();
  const asked = route?.params?.section;
  const [section, setSection] = useState<InboxSection>(asked ?? "messages");
  const [showClosed, setShowClosed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  useEffect(() => { if (asked) setSection(asked); }, [asked, route?.params]);
  const { data, loading, failed, message, setMessage, busy, refresh, run } = useAdminData(async () => {
    const [member, dashboard] = await Promise.all([getStaffMembership(), loadStaffDashboard()]);
    return { member, ...dashboard };
  });
  useStaffUpdates("inbox", data?.member, refresh);

  const canCoach = Boolean(data?.member && data.member.role !== "support");
  const showMessages = section === "messages" || !canCoach;
  const newest = (a: string, b: string) => Date.parse(b) - Date.parse(a);
  const support = (data?.support ?? [])
    .filter((item) => (item.status === "closed") === showClosed)
    .sort((a, b) => Number(Boolean(b.needsReply)) - Number(Boolean(a.needsReply)) || newest(a.lastAt ?? a.createdAt, b.lastAt ?? b.createdAt));
  const coaching = (data?.coaching ?? [])
    .filter((item) => coachingOpen(item) !== showClosed)
    .sort((a, b) => Number(coachingWaiting(b)) - Number(coachingWaiting(a)) || newest(a.createdAt, b.createdAt));

  return (
    <AdminPage back={false} title="Inbox" message={message} onDismiss={() => setMessage("")}>
      {!data ? <AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /> : (
        <>
          {canCoach && (
            <AdminSegments value={section} onChange={setSection}
              options={[{ key: "messages", label: "Messages" }, { key: "coaching", label: "Coaching" }]} />
          )}
          <TabPanel value={section + showClosed} style={{ gap: 12 }}>
            {showMessages ? (support.length ? (
              <AdminGroup>
                {support.map((item) => (
                  <AdminRow key={item.id} person={item.caregiverName} title={item.caregiverName} dot={item.needsReply}
                    detail={item.lastMessage?.trim() || item.topic} note={ago(item.lastAt ?? item.createdAt)}
                    onPress={() => n.navigate("StaffSupportThread", { requestId: item.id })} />
                ))}
              </AdminGroup>
            ) : <AdminEmpty title={showClosed ? "No closed messages" : "All caught up"} body={showClosed ? undefined : "New messages from caregivers appear here."} />)
              : (coaching.length ? (
                <AdminGroup>
                  {coaching.map((item) => {
                    const next = nextCoaching[item.status];
                    return (
                      <AdminRow key={item.id} person={item.caregiverName} title={item.caregiverName} dot={item.status === "submitted"}
                        detail={item.topic} note={coachingLabel[item.status]} open={open === item.id}
                        onPress={() => { setCancelling(null); setOpen(open === item.id ? null : item.id); }}>
                        {Boolean(item.message.trim()) && <Text style={[T.body(), { color: C.ink }]}>{item.message}</Text>}
                        <AdminNote>Caring for {item.careRecipientName}. Sent {new Date(item.createdAt).toLocaleDateString()}.</AdminNote>
                        {next && <AdminButton title={next.title} disabled={busy !== null}
                          onPress={() => void run(item.id, () => updateCoachingRequestStatus(item.id, next.to), `Moved to ${coachingLabel[next.to].toLowerCase()}.`)} />}
                        {coachingOpen(item) && (cancelling === item.id ? (
                          <AdminConfirm danger question={`Cancel ${item.caregiverName}’s coaching request?`} confirm="Cancel it" disabled={busy !== null}
                            onCancel={() => setCancelling(null)}
                            onConfirm={() => { setCancelling(null); void run(item.id, () => updateCoachingRequestStatus(item.id, "cancelled"), "Request cancelled."); }} />
                        ) : <AdminLink title="Cancel request" danger disabled={busy !== null} onPress={() => setCancelling(item.id)} />)}
                      </AdminRow>
                    );
                  })}
                </AdminGroup>
              ) : <AdminEmpty title={showClosed ? "No past requests" : "No coaching requests"} body={showClosed ? undefined : "New requests appear here."} />)}
          </TabPanel>
          <AdminLink title={showClosed ? "Back to open" : showMessages ? "See closed messages" : "See past requests"} onPress={() => { setOpen(null); setShowClosed(!showClosed); }} />
        </>
      )}
    </AdminPage>
  );
}

export function StaffSupportThreadScreen({ route }: NativeStackScreenProps<RootStack, "StaffSupportThread">) {
  const [reply, setReply] = useState("");
  const { data: thread, loading, failed, message, setMessage, busy, refresh, run } =
    useAdminData(() => loadStaffSupportThread(route.params.requestId));
  // Keep a half-written reply when the same screen shows another request.
  const requestId = useRef(route.params.requestId);
  useEffect(() => {
    if (requestId.current === route.params.requestId) return;
    requestId.current = route.params.requestId;
    setReply("");
    void refresh();
  }, [refresh, route.params.requestId]);

  if (!thread) return <AdminPage><AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /></AdminPage>;
  const request = thread.request;
  const closed = request.status === "closed";
  const setStatus = (status: StaffSupportRequest["status"], done: string) =>
    void run("status", () => updateSupportRequestStatus(request.id, status), done);
  const bubbles = [
    { id: "request", staff: false, body: request.context, createdAt: request.createdAt },
    ...thread.messages.map((item) => ({ id: item.id, staff: item.senderType === "staff", body: item.body, createdAt: item.createdAt })),
  ];

  return (
    <AdminPage title={request.caregiverName} body={`${request.topic}. Caring for ${request.careRecipientName}.`}
      right={<AdminLink title={closed ? "Reopen" : "Close"} disabled={busy !== null}
        onPress={() => setStatus(closed ? "in_review" : "closed", closed ? "Conversation reopened." : "Conversation closed.")} />}
      message={message} onDismiss={() => setMessage("")}>
      <View style={{ gap: 14 }}>
        {bubbles.map((item) => (
          <View key={item.id} style={{ maxWidth: "86%", gap: 4, alignSelf: item.staff ? "flex-end" : "flex-start" }}>
            <View style={{
              paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20,
              borderBottomRightRadius: item.staff ? 6 : 20, borderBottomLeftRadius: item.staff ? 20 : 6,
              backgroundColor: item.staff ? themeAction("#7B37A6") : themeSurface("#F3ECF9"),
            }}>
              <Text accessibilityLabel={`${item.staff ? "Staff" : request.caregiverName}: ${item.body}`}
                style={{ fontFamily: "DMSans_400Regular", fontSize: 16, lineHeight: 23, color: item.staff ? "#FFFFFF" : C.ink }}>{item.body}</Text>
            </View>
            <Text style={[T.small(), { fontSize: 12.5, textAlign: item.staff ? "right" : "left" }]}>{item.staff ? "EnVizion team, " : ""}{ago(item.createdAt)}</Text>
          </View>
        ))}
      </View>
      {closed ? <AdminNote>This conversation is closed. Reopen it to reply.</AdminNote> : (
        <View style={{ gap: 12 }}>
          {request.preferredChannel !== "In-app inbox" && <AdminNote>{request.caregiverName.split(" ")[0]} asked for an answer on {request.preferredChannel}.</AdminNote>}
          <AdminField label="Your reply" value={reply} onChange={setReply} multiline />
          <AdminButton title={busy === "reply" ? "Sending…" : "Send"} disabled={busy !== null || !reply.trim()}
            onPress={() => void run("reply", () => sendStaffReply(request.id, reply), "Reply sent.").then((sent) => { if (sent) setReply(""); })} />
          <AdminNote>Replies are support, not medical care or emergency help.</AdminNote>
        </View>
      )}
    </AdminPage>
  );
}

/** Everything that is not needed every day, in plain groups. */
export function StaffMoreScreen() {
  const n = useNav();
  const { signOut } = useAuth();
  const [leaving, setLeaving] = useState(false);
  const { data: member, loading, failed, refresh } = useAdminData(getStaffMembership);
  if (!member) return <AdminPage back={false} title="More"><AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /></AdminPage>;
  const admin = member.role === "admin";
  return (
    <AdminPage back={false} title="More">
      {admin && (
        <AdminGroup title="Pilot">
          <AdminRow title="Results" detail="How far people have come" onPress={() => n.navigate("PilotIntelligence")} />
          <AdminRow title="Launch" detail="Checks and sign-off before going live" onPress={() => n.navigate("LaunchCenter")} />
          <AdminRow title="Feedback" detail="What testers tell us" onPress={() => n.navigate("PilotFeedbackAdmin")} />
          <AdminRow title="Documents" detail="Privacy, consent and terms" onPress={() => n.navigate("ProgramDocuments")} />
        </AdminGroup>
      )}
      {admin && (
        <AdminGroup title="Safety">
          <AdminRow title="App health" detail="Errors and failed deliveries" onPress={() => n.navigate("AppHealth")} />
          <AdminRow title="Access reviews" detail="Who can see each care profile" onPress={() => n.navigate("AccessGovernanceAdmin")} />
          <AdminRow title="Admin activity" detail="What administrators changed" onPress={() => n.navigate("AdminActivity")} />
        </AdminGroup>
      )}
      <AdminGroup title="You">
        <AdminRow title="Notifications" detail="Alerts and quiet hours" onPress={() => n.navigate("NotificationSettings")} />
        <AdminRow title="Sign out" detail={member.displayName} onPress={() => setLeaving(true)} />
      </AdminGroup>
      {leaving && <AdminConfirm question="Sign out of EnVizion Life staff?" confirm="Sign out" onCancel={() => setLeaving(false)} onConfirm={() => void signOut()} />}
    </AdminPage>
  );
}
