import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuth } from "../auth";
import { loadManagedClinicalContent } from "../clinicalContent";
import {
  AdminButton, AdminConfirm, AdminEmpty, AdminField, AdminGroup, AdminLink, AdminLoad, AdminNote,
  AdminPage, AdminRow, AdminSegments, T, ago, plural, useAdminData,
} from "../components/AdminCalm";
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
import { useNav } from "../useNav";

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

// Bold blocks keep their color in both themes; only the page and list behind them change.
const block = { ink: "#1B1030", white: "#FFFFFF", purple: "#5B2482", red: "#D4283A", yellow: "#FFD25E", lilac: "#DFCBF0", coral: "#FFC4BB" };
const faces = [block.yellow, "#E9D9F5", "#FF9C8F", "#CFE3FF"];
const sheet = () => artworkBackdrop("#FFFFFF", "#21142D");
const bold = (size: number, color: string) => ({ fontFamily: "DMSans_700Bold", fontSize: size, lineHeight: Math.round(size * 1.14), letterSpacing: -size * 0.03, color });

type Waiting = { id: string; name: string; text: string; since: string; open: () => void };

function waitWords(iso: string) {
  const minutes = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 60 * 24) return Math.floor(minutes / 60) === 1 ? "1 hour" : `${Math.floor(minutes / 60)} hrs`;
  return Math.floor(minutes / 1440) === 1 ? "1 day" : `${Math.floor(minutes / 1440)} days`;
}

function Face({ name, index, size, ring }: { name: string; index: number; size: number; ring?: string }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{
      width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: faces[index % faces.length],
      ...(ring ? { borderWidth: 3, borderColor: ring, marginLeft: index ? -10 : 0 } : null),
    }}>
      <Text maxFontSizeMultiplier={1.1} style={{ fontFamily: "DMSans_700Bold", fontSize: Math.round(size * 0.32), color: block.ink }}>{letters}</Text>
    </View>
  );
}

const pressed = (style: object) => ({ pressed: down }: { pressed: boolean }) => ({ ...style, opacity: down ? 0.85 : 1, transform: [{ scale: down ? 0.985 : 1 }] });

/** The one block that matters most: how many people are waiting. */
function WaitingBlock({ people, onPress }: { people: Waiting[]; onPress: () => void }) {
  const count = people.length;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      accessibilityLabel={count ? `${count === 1 ? "1 person is" : `${count} people are`} waiting. Open inbox` : "Nobody is waiting. Open inbox"}
      style={pressed({ minHeight: 232, borderRadius: 34, padding: 24, justifyContent: "space-between", backgroundColor: block.purple })}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        {count ? <Text maxFontSizeMultiplier={1.1} style={{ fontFamily: "DMSans_700Bold", fontSize: 136, lineHeight: 136, letterSpacing: -7, marginTop: -10, marginLeft: -4, color: "#FFFFFF" }}>{count}</Text>
          : <Icon name="checkmark-circle" size={92} color={block.yellow} />}
        <View style={{ flexDirection: "row", paddingTop: 2 }}>
          {people.slice(0, 3).map((person, index) => <Face key={person.id} name={person.name} index={index} size={50} ring={block.purple} />)}
        </View>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
        <Text style={[bold(24, "#FFFFFF"), { flex: 1, lineHeight: 29 }]}>{count ? (count === 1 ? "person is\nwaiting" : "people are\nwaiting") : "All caught up"}</Text>
        <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: block.white, alignItems: "center", justifyContent: "center" }}>
          <View style={{ transform: [{ rotate: "-45deg" }] }}><Icon name="arrow-forward" size={27} color={block.purple} /></View>
        </View>
      </View>
    </Pressable>
  );
}

function QuickAction({ title, icon, main = false, disabled = false, onPress }: { title: string; icon: string; main?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed: down }) => ({ flex: 1, alignItems: "center", gap: 7, opacity: disabled ? 0.4 : down ? 0.7 : 1 })}>
      <View style={{ width: 62, height: 62, borderRadius: 31, alignItems: "center", justifyContent: "center", backgroundColor: main ? block.red : sheet() }}>
        <Icon name={icon} size={25} color={main ? "#FFFFFF" : C.ink} />
      </View>
      <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: C.ink }}>{title}</Text>
    </Pressable>
  );
}

type SmallTile = { key: string; count: number; label: string; color: string; onPress: () => void };
function CountTile({ tile }: { tile: SmallTile }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${tile.count} ${tile.label.replace("\n", " ")}`} onPress={tile.onPress}
      style={pressed({ flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: 92, borderRadius: 28, paddingHorizontal: 17, flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: tile.color })}>
      <Text maxFontSizeMultiplier={1.2} style={bold(36, block.ink)}>{tile.count}</Text>
      <Text maxFontSizeMultiplier={1.3} style={{ flex: 1, fontFamily: "DMSans_600SemiBold", fontSize: 14.5, lineHeight: 18.5, color: block.ink }}>{tile.label}</Text>
    </Pressable>
  );
}

/** Color blocks fill the width whatever is there: nothing is drawn for a zero. */
function Blocks({ longest, tiles, children }: { longest?: Waiting; tiles: SmallTile[]; children?: React.ReactNode }) {
  const beside = longest ? tiles.slice(0, 2) : [];
  const rest = tiles.slice(beside.length);
  const pairs = Array.from({ length: Math.ceil(rest.length / 2) }, (_, index) => rest.slice(index * 2, index * 2 + 2));
  return (
    <>
      {longest && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Longest wait: ${longest.name}, ${waitWords(longest.since)}`} onPress={longest.open}
            style={pressed({ flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: beside.length === 2 ? 194 : 132, borderRadius: 30, padding: 18, justifyContent: "space-between", backgroundColor: block.red })}>
            <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 15, lineHeight: 20, color: "#FFFFFF" }}>Longest wait</Text>
            <View>
              <Text maxFontSizeMultiplier={1.15} numberOfLines={1} adjustsFontSizeToFit style={bold(40, "#FFFFFF")}>{waitWords(longest.since)}</Text>
              <Text numberOfLines={1} style={{ marginTop: 3, fontFamily: "DMSans_600SemiBold", fontSize: 16.5, lineHeight: 22, color: "#FFFFFF" }}>{longest.name}</Text>
            </View>
          </Pressable>
          {beside.length > 0 && <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, gap: 10 }}>{beside.map((tile) => <CountTile key={tile.key} tile={tile} />)}</View>}
        </View>
      )}
      {children}
      {pairs.length > 0 && (
        <View style={{ gap: 10 }}>
          {pairs.map((pair) => <View key={pair[0].key} style={{ flexDirection: "row", gap: 10 }}>{pair.map((tile) => <CountTile key={tile.key} tile={tile} />)}</View>)}
        </View>
      )}
    </>
  );
}

function NextUp({ people, onAll }: { people: Waiting[]; onAll: () => void }) {
  if (!people.length) return null;
  const line = artworkBackdrop("#F0E9F5", "#3A2B4A");
  return (
    <View style={{ borderRadius: 32, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 6, backgroundColor: sheet() }}>
      <Text accessibilityRole="header" style={bold(21, C.ink)}>Next up</Text>
      {people.slice(0, 4).map((person, index) => (
        <Pressable key={person.id} accessibilityRole="button" accessibilityLabel={`${person.name}, waiting ${waitWords(person.since)}. ${person.text}`} onPress={person.open}
          style={({ pressed: down }) => ({ minHeight: 74, flexDirection: "row", alignItems: "center", gap: 14, borderTopWidth: index ? 1 : 0, borderTopColor: line, opacity: down ? 0.65 : 1 })}>
          <Face name={person.name} index={index} size={48} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: "DMSans_600SemiBold", fontSize: 16.5, lineHeight: 22, color: C.ink }}>{person.name}</Text>
            <Text numberOfLines={1} style={T.small()}>{person.text}</Text>
          </View>
          <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14.5, color: Date.now() - Date.parse(person.since) > 3600e3 ? artworkBackdrop("#B81F33", "#FF9C8F") : themeForeground("#6C6580") }}>{ago(person.since)}</Text>
        </Pressable>
      ))}
      {people.length > 4 && <AdminLink title={`See all ${people.length}`} onPress={onAll} />}
    </View>
  );
}

/** New requests per day for the last seven days, today in red. */
function ThisWeek({ dates }: { dates: string[] }) {
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + index);
    return { name: day.toLocaleDateString(undefined, { weekday: "narrow" }), count: dates.filter((iso) => new Date(iso).toDateString() === day.toDateString()).length };
  });
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const most = Math.max(1, ...days.map((day) => day.count));
  return (
    <View accessible accessibilityLabel={`${plural(total, "new request")} in the last 7 days`}
      style={{ borderRadius: 30, paddingHorizontal: 22, paddingVertical: 18, flexDirection: "row", justifyContent: "space-between", backgroundColor: sheet() }}>
      <View style={{ justifyContent: "space-between" }}>
        <Text style={T.small()}>This week</Text>
        <View>
          <Text maxFontSizeMultiplier={1.2} style={bold(34, C.ink)}>{total}</Text>
          <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14.5, color: C.ink }}>{total === 1 ? "new request" : "new requests"}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 7 }}>
        {days.map((day, index) => (
          <View key={index} style={{ alignItems: "center", gap: 6 }}>
            <View style={{ width: 18, height: 18 + Math.round((day.count / most) * 50), borderRadius: 9, backgroundColor: index === 6 ? block.red : artworkBackdrop("#D9C8E6", "#5A4370") }} />
            <Text maxFontSizeMultiplier={1.1} style={{ fontFamily: "DMSans_400Regular", fontSize: 13, color: themeForeground("#6C6580") }}>{day.name}</Text>
          </View>
        ))}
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

/** Today: color blocks for what needs a decision, longest wait first. */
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

  const inbox = (section: InboxSection) => n.navigate("StaffWorkspace", { screen: "StaffInbox", params: { section } });
  const people = () => n.navigate("StaffWorkspace", { screen: "StaffPeople" });
  const messages = data.support.filter((item) => item.needsReply);
  const waiting: Waiting[] = [
    ...messages.map((item) => ({
      id: item.id, name: item.caregiverName, text: item.lastMessage?.trim() || item.topic, since: item.waitingSince ?? item.createdAt,
      open: () => n.navigate("StaffSupportThread", { requestId: item.id }),
    })),
    ...data.coaching.filter(coachingWaiting).map((item) => ({
      id: item.id, name: item.caregiverName, text: `Coaching: ${item.topic}`, since: item.createdAt, open: () => inbox("coaching"),
    })),
  ].sort((a, b) => Date.parse(a.since) - Date.parse(b.since));
  const guides = data.also?.content?.items ?? [];
  const guidesIn = (filter: "clinical_review" | "approved") => () => n.navigate("StaffWorkspace", { screen: "StaffGuides", params: { filter } });
  const tiles: SmallTile[] = [
    { key: "ready", count: data.also?.pilot?.readyForActivation ?? 0, label: "ready to\nstart", color: block.yellow, onPress: people },
    { key: "review", count: guides.filter((item) => item.status === "clinical_review").length, label: "to review", color: block.lilac, onPress: guidesIn("clinical_review") },
    { key: "stuck", count: data.also?.pilot?.stalledParticipants ?? 0, label: "stuck for\n3 days", color: block.coral, onPress: people },
    { key: "publish", count: guides.filter((item) => item.status === "approved").length, label: "to publish", color: block.lilac, onPress: guidesIn("approved") },
    { key: "problems", count: data.also?.operations?.openDiagnostics ?? 0, label: "app\nproblem", color: block.coral, onPress: () => n.navigate("AppHealth") },
  ].filter((tile) => tile.count > 0)
    .map((tile) => ({ ...tile, label: tile.key === "review" || tile.key === "publish" ? `${tile.count === 1 ? "guide" : "guides"}\n${tile.label}` : tile.key === "problems" && tile.count > 1 ? "app\nproblems" : tile.label }));

  return (
    <AdminPage back={false} background={artworkBackdrop("#EFE8F4", "#120A1A")}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingTop: 10, marginBottom: -4 }}>
        <Text accessibilityRole="header" numberOfLines={1} style={[bold(31, C.ink), { flex: 1 }]}>Hi {member.displayName.split(" ")[0]}</Text>
        <NotificationBell background={sheet()} onPress={() => n.navigate("Notifications")} />
        <ProfileAvatar name={member.displayName} size={43} />
      </View>
      <WaitingBlock people={waiting} onPress={() => inbox(messages.length || !waiting.length ? "messages" : "coaching")} />
      {member.role === "admin" && (
        <View style={{ flexDirection: "row" }}>
          <QuickAction main title="Answer" icon="arrow-undo" disabled={!waiting.length} onPress={() => waiting[0]?.open()} />
          <QuickAction title="Invite" icon="add" onPress={() => n.navigate("PilotInvite")} />
          <QuickAction title="Coaching" icon="call-outline" onPress={() => inbox("coaching")} />
          <QuickAction title="Results" icon="stats-chart" onPress={() => n.navigate("PilotIntelligence")} />
        </View>
      )}
      <Blocks longest={waiting[0]} tiles={tiles}>
        <NextUp people={waiting} onAll={() => inbox("messages")} />
      </Blocks>
      {data.partial && <AdminNote>Some of today’s blocks could not be checked. Come back in a moment.</AdminNote>}
      <ThisWeek dates={[...data.support, ...data.coaching].map((item) => item.createdAt)} />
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
        <AdminGroup title="Everyone">
          <AdminRow title="Send a notification" detail="One message to everyone with an account" onPress={() => n.navigate("SendNotification")} />
        </AdminGroup>
      )}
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
