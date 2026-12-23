import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  loadCareContinuityData,
  type CareContinuityData,
} from "../careContinuity";
import {
  buildCareContinuityTimeline,
  type CareContinuityEvent,
  type CareContinuityEventKind,
} from "../careContinuityHelpers";
import {
  buildCareCoverageBridge,
} from "../careCoverageBridgeHelpers";
import { useCarePresence } from "../CarePresenceProvider";
import {
  loadCareTeam,
  type CareTeamRoster,
} from "../careTeam";
import { supabase } from "../supabase";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { useCare } from "../store";
import { friendlyDateTime, inSentence, lengthOfTime } from "../friendlyDates";
import {
  Empty,
  GroupTitle,
  Initial,
  LinkButton,
  List,
  ListRow,
  Loading,
  RowIcon,
  Segments,
  Summary,
  Tag,
} from "../components/CareKit";
import { Button, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

type TimelineFilter = "all" | "handoffs" | "shifts" | "notes";

const emptyData: CareContinuityData = {
  sessions: [],
  notes: [],
  handoffs: [],
  acknowledgements: [],
  attendance: [],
  shifts: [],
};

function eventIcon(kind: CareContinuityEventKind) {
  if (kind === "session_started") return "play-circle-outline";
  if (kind === "session_ended") return "stop-circle-outline";
  if (kind === "shift_note") return "create-outline";
  if (kind === "handoff_created") return "swap-horizontal-outline";
  if (kind === "handoff_acknowledged") return "checkmark-done-outline";
  if (kind === "attendance_checkin") return "log-in-outline";
  return "log-out-outline";
}

function eventMatchesFilter(
  event: CareContinuityEvent,
  filter: TimelineFilter,
) {
  if (filter === "all") return true;
  if (filter === "notes") return event.kind === "shift_note";
  if (filter === "handoffs") {
    return (
      event.kind === "handoff_created" ||
      event.kind === "handoff_acknowledged"
    );
  }
  return (
    event.kind === "session_started" ||
    event.kind === "session_ended" ||
    event.kind === "attendance_checkin" ||
    event.kind === "attendance_checkout"
  );
}

export function CareContinuityScreen() {
  const n = useNav();
  const { state } = useCare();
  const { livePresence, setActivity } = useCarePresence();
  const careRecipientId = state.careRecipientId;

  const [data, setData] = useState<CareContinuityData>(emptyData);
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [filter, setFilter] = useState<TimelineFilter>("all");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [shown, setShown] = useState(8);
  const [clock, setClock] = useState(() => Date.now());

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setData(emptyData);
      setRoster(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [continuity, team] = await Promise.all([
        loadCareContinuityData(careRecipientId),
        loadCareTeam(careRecipientId),
      ]);
      setData(continuity);
      setRoster(team);
      markLoaded();
    } catch {
      markFailed();
    } finally {
      setLoading(false);
    }
  }, [careRecipientId, markFailed, markLoaded]);

  useEffect(() => {
    setActivity({
      mode: "coordination",
      screenKey: "continuity",
      sessionId: null,
    });

    return () => {
      setActivity({
        mode: "workspace",
        screenKey: "care_workspace",
        sessionId: null,
      });
    };
  }, [setActivity]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!careRecipientId) return;

    const tables = [
      "caregiver_shift_sessions",
      "caregiver_shift_session_notes",
      "care_shift_handoffs",
      "care_shift_handoff_acknowledgements",
      "care_shift_attendance",
      "care_shifts",
      "care_recipient_members",
    ];

    let channel = supabase.channel("care-continuity:" + careRecipientId);
    for (const table of tables) {
      channel = channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          filter: "care_recipient_id=eq." + careRecipientId,
        },
        () => void refresh(),
      );
    }
    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [careRecipientId, refresh]);

  const members = useMemo(
    () => roster?.members.filter((member) => member.status === "active") ?? [],
    [roster],
  );

  const memberMap = useMemo(
    () => new Map(members.map((member) => [member.userId, member])),
    [members],
  );

  function memberName(userId: string | null) {
    if (!userId) return "Care team";
    const member = memberMap.get(userId);
    if (!member) return "Caregiver";
    return member.isCurrentUser ? "Me" : member.displayName || "Caregiver";
  }

  const events = useMemo(
    () => buildCareContinuityTimeline(data),
    [data],
  );

  const filteredEvents = useMemo(
    () => events.filter((event) => eventMatchesFilter(event, filter)).slice(0, 100),
    [events, filter],
  );

  const activeSessions = useMemo(
    () => data.sessions.filter((session) => !session.endedAt),
    [data.sessions],
  );

  const acknowledgementByHandoff = useMemo(
    () =>
      new Map(
        data.acknowledgements.map((acknowledgement) => [
          acknowledgement.handoffId,
          acknowledgement,
        ]),
      ),
    [data.acknowledgements],
  );

  const pendingTakeovers = useMemo(
    () =>
      data.handoffs.filter(
        (handoff) =>
          handoff.requiresAcknowledgement &&
          !acknowledgementByHandoff.has(handoff.id),
      ),
    [acknowledgementByHandoff, data.handoffs],
  );

  const visiblePresence = useMemo(
    () =>
      [...livePresence].sort((a, b) => {
        if (a.mode === "on_shift" && b.mode !== "on_shift") return -1;
        if (a.mode !== "on_shift" && b.mode === "on_shift") return 1;
        return new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime();
      }),
    [livePresence],
  );

  const coverageBridge = useMemo(
    () =>
      buildCareCoverageBridge({
        sessions: data.sessions,
        attendance: data.attendance,
        shifts: data.shifts,
        handoffs: data.handoffs,
        acknowledgements: data.acknowledgements,
        now: new Date(clock),
      }),
    [clock, data],
  );

  if (!careRecipientId) {
    return (
      <Page>
        <Summary
          title="Choose who you care for first"
          detail="This page belongs to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="the care team"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  const canChange = state.accessRole !== "viewer" && state.accessRole !== "patient";
  const bridge = coverageBridge;
  const current = bridge.currentCaregiverId ? memberName(bridge.currentCaregiverId) : null;
  const confirmed =
    Boolean(bridge.currentSession) || bridge.currentCoverageSource === "attendance";
  const next = bridge.nextShift;
  const isAre = current === "Me" ? "You are" : `${current} is`;
  const warning =
    bridge.state === "gap_ahead"
      ? `No one is planned for ${lengthOfTime(bridge.gapMinutes)} after this shift`
      : bridge.state === "no_next_shift"
        ? "No one is planned after this shift"
        : bridge.state === "uncovered_now" && !next
          ? "No one is planned next"
          : undefined;
  const needsSomeone =
    bridge.state === "gap_ahead" ||
    bridge.state === "uncovered_now" ||
    bridge.state === "no_next_shift";

  // Say nothing about who is here until the first answer has arrived.
  if (loading && !roster) {
    return (
      <Page>
        <Summary
          title="Who is here now"
          detail={state.careRecipientName ? `Caring for ${state.careRecipientName}` : undefined}
        />
        <Loading>Checking who is here…</Loading>
      </Page>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={
          current && confirmed
            ? `${isAre} here now`
            : current
              ? `${current === "Me" ? "You" : current} should be here now`
              : "No one has checked in"
        }
        alert={
          warning ?? (current && !confirmed
            ? `${current === "Me" ? "You have" : `${current} has`} not checked in yet`
            : undefined)
        }
        detail={state.careRecipientName ? `Caring for ${state.careRecipientName}` : undefined}
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      <List>
        <ListRow
          left={current ? <Initial name={current} /> : <RowIcon name="person-outline" />}
          title={`Now: ${current ?? "no one"}`}
          detail={
            bridge.currentCoverageEndsAt
              ? `Until ${inSentence(friendlyDateTime(bridge.currentCoverageEndsAt))}`
              : undefined
          }
          right={current && confirmed ? <Tag tone="good">Here</Tag> : undefined}
        />
        <ListRow
          left={next ? <Initial name={memberName(next.caregiverId)} /> : <RowIcon name="person-outline" />}
          title={`Next: ${next ? memberName(next.caregiverId) : "no one yet"}`}
          detail={
            next
              ? `${friendlyDateTime(next.startsAt)}${
                  bridge.minutesUntilNext !== null
                    ? ` (in ${lengthOfTime(bridge.minutesUntilNext)})`
                    : ""
                }`
              : undefined
          }
        />
      </List>

      {bridge.state === "overlap_ahead" && (
        <Txt>Two people are planned together for {lengthOfTime(bridge.overlapMinutes)}.</Txt>
      )}

      {needsSomeone && canChange ? (
        <>
          <Button
            title="Ask for help"
            icon="megaphone-outline"
            onPress={() =>
              n.navigate("CareCoverageRequests", {
                startsAt:
                  bridge.state === "gap_ahead"
                    ? bridge.currentCoverageEndsAt ?? undefined
                    : new Date(clock).toISOString(),
                endsAt: next?.startsAt,
              })
            }
          />
          <LinkButton
            title="Change the schedule"
            icon="calendar-outline"
            onPress={() => n.navigate("CareSchedule")}
          />
        </>
      ) : null}

      {pendingTakeovers.length > 0 && (
        <>
          <GroupTitle>Waiting for someone to take over</GroupTitle>
          <List>
            {pendingTakeovers.slice(0, 10).map((handoff) => (
              <ListRow
                key={handoff.id}
                left={<Initial name={memberName(handoff.createdBy)} />}
                title={`${memberName(handoff.createdBy).replace(/^Me$/, "You")} left a note for ${
                  handoff.handoffTo ? memberName(handoff.handoffTo).replace(/^Me$/, "you") : "the care team"
                }`}
                detail={handoff.note || handoff.shiftLabel}
                alert={
                  handoff.id === bridge.pendingHandoff?.id &&
                  bridge.handoffMatchesNextCaregiver === false
                    ? "This is not the person planned next"
                    : undefined
                }
                onPress={() => n.navigate("CareShiftBoard")}
              />
            ))}
          </List>
        </>
      )}

      {activeSessions.length > 1 && (
        <>
          <GroupTitle>Everyone on shift</GroupTitle>
          <List>
            {activeSessions.map((session) => (
              <ListRow
                key={session.id}
                left={<Initial name={memberName(session.caregiverId)} />}
                title={memberName(session.caregiverId)}
                detail={`Since ${inSentence(friendlyDateTime(session.startedAt))}`}
              />
            ))}
          </List>
        </>
      )}

      <GroupTitle>Using the app now</GroupTitle>
      {visiblePresence.length ? (
        <List>
          {visiblePresence.map((item) => (
            <ListRow
              key={item.userId}
              left={<Initial name={memberName(item.userId)} />}
              title={memberName(item.userId)}
              detail={`Last seen ${inSentence(friendlyDateTime(item.lastSeenAt))}`}
              right={item.mode === "on_shift" ? <Tag tone="good">On shift</Tag> : undefined}
            />
          ))}
        </List>
      ) : (
        <Txt>No one else has the app open right now.</Txt>
      )}
      <Txt style={S.small}>
        Having the app open does not mean someone is in the room.
      </Txt>

      <GroupTitle>What happened</GroupTitle>
      <Segments
        options={[
          { value: "all", label: "All" },
          { value: "shifts", label: "Shifts" },
          { value: "handoffs", label: "Takeovers" },
          { value: "notes", label: "Notes" },
        ]}
        value={filter}
        onChange={(value) => {
          setFilter(value);
          setShown(8);
        }}
      />
      {filteredEvents.length ? (
        <List>
          {filteredEvents.slice(0, shown).map((event) => (
            <ListRow
              key={event.id}
              left={<RowIcon name={eventIcon(event.kind)} />}
              title={event.title}
              detail={[
                `${memberName(event.actorUserId)}${
                  event.secondaryUserId ? ` to ${memberName(event.secondaryUserId).replace(/^Me$/, "me")}` : ""
                } · ${friendlyDateTime(event.at)}`,
                event.detail,
              ]
                .filter(Boolean)
                .join("\n")}
            />
          ))}
        </List>
      ) : (
        <Empty
          title="Nothing here yet."
          detail="Shifts, notes and takeovers will show here."
        />
      )}
      {filteredEvents.length > shown && (
        <LinkButton title="Show more" onPress={() => setShown((value) => value + 20)} />
      )}

      <List>
        {canChange && (
          <ListRow left={<RowIcon name="heart-outline" />} title="My shift" onPress={() => n.navigate("OnShiftCaregiver")} />
        )}
        <ListRow left={<RowIcon name="people-outline" />} title="Today’s shifts" onPress={() => n.navigate("CareShiftBoard")} />
        <ListRow left={<RowIcon name="calendar-outline" />} title="See the schedule" onPress={() => n.navigate("CareSchedule")} />
      </List>
    </Page>
  );
}
