import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { loadCareAgendaData, type CareAgendaData } from "../careAgenda";
import {
  detectCoordinationConflicts,
  type CoordinationConflict,
  type CoordinationConflictKind,
} from "../careCoordinationConflicts";
import {
  addCoordinationComment,
  assignCoordinationConflict,
  loadCoordinationWorkflow,
  reopenCoordinationConflict,
  resolveCoordinationConflict,
  snoozeCoordinationConflict,
  syncCoordinationConflicts,
  type CoordinationWorkflowData,
} from "../careCoordinationWorkflow";
import {
  coordinationHandlingLabel,
  coordinationHistoryActionLabel,
  currentActionableConflicts,
  currentSnoozedConflicts,
  effectiveCoordinationStatus,
  resolutionMap,
} from "../careCoordinationWorkflowHelpers";
import { loadCareSchedule } from "../careSchedule";
import {
  loadCareTeam,
  type CareTeamRoster,
} from "../careTeam";
import { supabase } from "../supabase";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { useCare } from "../store";
import { useCarePresence } from "../CarePresenceProvider";
import { friendlyDateTime, friendlyDay, inSentence, localDay } from "../friendlyDates";
import {
  Empty,
  FormPart,
  FormTitle,
  GroupTitle,
  Initial,
  LinkButton,
  List,
  ListRow,
  Loading,
  MoreOptions,
  PeopleChoices,
  RowIcon,
  Summary,
} from "../components/CareKit";
import { Button, C, Field, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

function horizon(now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return {
    start,
    end,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

function conflictIcon(kind: CoordinationConflictKind) {
  if (kind === "shift_overlap") return "copy-outline";
  if (kind === "appointment_double_booking") return "calendar-outline";
  if (kind === "task_without_coverage") return "shield-outline";
  if (kind === "follow_up_collision") return "chatbubbles-outline";
  if (kind === "long_scheduled_day") return "time-outline";
  return "person-remove-outline";
}

/** What the button that fixes the problem should say. */
const fixLabels: Record<CoordinationConflict["fixTarget"], string> = {
  CareSchedule: "Fix it in the schedule",
  Appointments: "Fix it in doctor visits",
  CareTasks: "Fix it in care tasks",
  CareCommunicationLog: "Fix it in calls and messages",
};

function tomorrowMorning() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return date;
}

export function CareCoordinationInboxScreen() {
  const n = useNav();
  const { state } = useCare();
  const { setActivity } = useCarePresence();
  const careRecipientId = state.careRecipientId;
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";

  useEffect(() => {
    setActivity({
      mode: "coordination",
      screenKey: "coordination_inbox",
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

  const [agenda, setAgenda] = useState<CareAgendaData>({
    appointments: [],
    tasks: [],
    shifts: [],
    handoffs: [],
    followUps: [],
  });
  const [schedule, setSchedule] = useState<Awaited<
    ReturnType<typeof loadCareSchedule>
  > | null>(null);
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [workflow, setWorkflow] = useState<CoordinationWorkflowData>({
    resolutions: [],
    comments: [],
    history: [],
  });
  const [selectedWorkflowKey, setSelectedWorkflowKey] = useState<string | null>(
    null,
  );
  const [commentDraft, setCommentDraft] = useState("");
  const [openResolvedId, setOpenResolvedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [workflowBusy, setWorkflowBusy] = useState(false);
  const [message, setMessage] = useState("");

  const range = useMemo(() => horizon(), []);

  const { markLoaded, markFailed, loaded, blocked, stale } = useLoadStatus(
    careRecipientId,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const [agendaRows, scheduleRows, team] = await Promise.all([
        loadCareAgendaData({
          careRecipientId,
          rangeStartIso: range.startIso,
          rangeEndIso: range.endIso,
        }),
        loadCareSchedule(careRecipientId),
        loadCareTeam(careRecipientId),
      ]);

      const detected = detectCoordinationConflicts({
        agenda: agendaRows,
        shifts: scheduleRows.shifts,
        availability: scheduleRows.availability,
        rangeStart: range.startIso,
        rangeEnd: range.endIso,
      });

      if (!readOnly) {
        await syncCoordinationConflicts(careRecipientId, detected);
      }

      const workflowRows = await loadCoordinationWorkflow(careRecipientId);

      setAgenda(agendaRows);
      setSchedule(scheduleRows);
      setRoster(team);
      setWorkflow(workflowRows);
      markLoaded();
    } catch {
      markFailed();
    } finally {
      setLoading(false);
    }
  }, [careRecipientId, range.endIso, range.startIso, readOnly, markFailed, markLoaded]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!careRecipientId) return;

    const channel = supabase
      .channel(`care-coordination-inbox:${careRecipientId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_tasks",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_shifts",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "caregiver_availability",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_communications",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "appointments",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_coordination_resolutions",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_coordination_comments",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_coordination_history",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [careRecipientId, refresh]);

  const memberMap = useMemo(
    () =>
      new Map(
        (roster?.members ?? []).map((member) => [member.userId, member]),
      ),
    [roster],
  );

  const assignableMembers = useMemo(
    () =>
      (roster?.members ?? []).filter(
        (member) =>
          member.status === "active" &&
          (member.role === "owner" || member.role === "caregiver"),
      ),
    [roster],
  );

  function caregiverName(userId: string | null) {
    if (!userId) return "The care team";
    const member = memberMap.get(userId);
    if (!member) return "Caregiver";
    return member.isCurrentUser ? "You" : member.displayName || "Caregiver";
  }

  const conflicts = useMemo(
    () =>
      schedule
        ? detectCoordinationConflicts({
            agenda,
            shifts: schedule.shifts,
            availability: schedule.availability,
            rangeStart: range.startIso,
            rangeEnd: range.endIso,
          })
        : [],
    [agenda, range.endIso, range.startIso, schedule],
  );

  const conflictMap = useMemo(
    () => new Map(conflicts.map((conflict) => [conflict.id, conflict])),
    [conflicts],
  );
  const resolutionsByConflict = useMemo(
    () => resolutionMap(workflow.resolutions),
    [workflow.resolutions],
  );

  const actionable = useMemo(
    () => currentActionableConflicts(conflicts, workflow.resolutions),
    [conflicts, workflow.resolutions],
  );
  const snoozed = useMemo(
    () => currentSnoozedConflicts(conflicts, workflow.resolutions),
    [conflicts, workflow.resolutions],
  );
  const urgent = actionable.filter((conflict) => conflict.priority === "time_sensitive");
  const later = actionable.filter((conflict) => conflict.priority === "review");

  const resolvedHistory = useMemo(
    () =>
      workflow.resolutions
        .filter(
          (row) => row.status === "resolved",
        )
        .sort(
          (a, b) =>
            new Date(b.resolvedAt ?? b.updatedAt).getTime() -
            new Date(a.resolvedAt ?? a.updatedAt).getTime(),
        )
        .slice(0, 12),
    [workflow.resolutions],
  );

  const selectedConflict = selectedWorkflowKey
    ? conflictMap.get(selectedWorkflowKey) ?? null
    : null;
  const selectedResolution = selectedWorkflowKey
    ? resolutionsByConflict.get(selectedWorkflowKey) ?? null
    : null;
  const selectedComments = selectedWorkflowKey
    ? workflow.comments.filter(
        (comment) => comment.conflictKey === selectedWorkflowKey,
      )
    : [];
  const selectedHistory = selectedWorkflowKey
    ? workflow.history.filter(
        (event) => event.conflictKey === selectedWorkflowKey,
      )
    : [];

  function openWorkflow(conflict: CoordinationConflict) {
    setSelectedWorkflowKey(conflict.id);
    setCommentDraft("");
    setMessage("");
  }

  function closeWorkflow() {
    setSelectedWorkflowKey(null);
    setCommentDraft("");
  }

  async function runWorkflowAction(
    action: () => Promise<unknown>,
    success: string,
  ) {
    if (readOnly || workflowBusy) return false;
    setWorkflowBusy(true);
    setMessage("");
    try {
      await action();
      await refresh();
      setMessage(success);
      return true;
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save this change.",
      );
      return false;
    } finally {
      setWorkflowBusy(false);
    }
  }

  async function assignSelected(userId: string | null) {
    if (!careRecipientId || !selectedConflict) return;
    await runWorkflowAction(
      () =>
        assignCoordinationConflict(
          careRecipientId,
          selectedConflict,
          userId,
        ),
      userId
        ? `${caregiverName(userId)} will sort it out.`
        : "No one is on it now.",
    );
  }

  async function snoozeSelected(until: Date) {
    if (!careRecipientId || !selectedConflict) return;
    const saved = await runWorkflowAction(
      () =>
        snoozeCoordinationConflict(careRecipientId, selectedConflict, until),
      `Put away until ${inSentence(friendlyDateTime(until.toISOString()))}.`,
    );
    if (saved) closeWorkflow();
  }

  async function resolveSelected() {
    if (!careRecipientId || !selectedConflict) return;
    const saved = await runWorkflowAction(
      () => resolveCoordinationConflict(careRecipientId, selectedConflict),
      "Sorted out. Well done.",
    );
    if (saved) closeWorkflow();
  }

  async function reopenSelected() {
    if (!careRecipientId || !selectedConflict) return;
    await runWorkflowAction(
      () => reopenCoordinationConflict(careRecipientId, selectedConflict),
      "It is back on the list.",
    );
  }

  async function commentSelected() {
    if (!careRecipientId || !selectedConflict || !commentDraft.trim()) return;
    const body = commentDraft;
    const saved = await runWorkflowAction(
      () => addCoordinationComment(careRecipientId, selectedConflict, body),
      "Message added.",
    );
    // Keep the words if they were not saved.
    if (saved) setCommentDraft("");
  }

  function historyRows(conflictKey: string) {
    const events = workflow.history.filter((event) => event.conflictKey === conflictKey);
    if (!events.length) return <Txt>Nothing has happened yet.</Txt>;
    return (
      <List>
        {events
          .slice()
          .reverse()
          .slice(0, 12)
          .map((event) => (
            <ListRow
              key={event.id}
              title={`${coordinationHistoryActionLabel(event.action)}${
                event.action === "assigned" && event.assignedTo
                  ? ` to ${caregiverName(event.assignedTo).replace(/^You$/, "you")}`
                  : ""
              }`}
              detail={`${
                event.actorUserId ? caregiverName(event.actorUserId) : "Someone who left the team"
              } · ${friendlyDateTime(event.createdAt)}`}
            />
          ))}
      </List>
    );
  }

  if (!careRecipientId) {
    return (
      <Page>
        <Summary
          title="Choose who you care for first"
          detail="We check the plan of the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="the things to sort out"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  if (selectedConflict) {
    const status = effectiveCoordinationStatus(selectedResolution);
    const setAside =
      selectedResolution?.status === "snoozed" &&
      selectedResolution.snoozedUntil &&
      new Date(selectedResolution.snoozedUntil).getTime() > Date.now();
    return (
      <Page
        resetKey={selectedConflict.id}
        notice={message}
        onDismissNotice={() => setMessage("")}
      >
        <FormTitle title={selectedConflict.title} onClose={closeWorkflow} />
        <Text style={[S.body, { fontSize: 16, color: C.ink }]}>{selectedConflict.detail}</Text>
        {selectedConflict.caregiverId && (
          <Txt>This is about {caregiverName(selectedConflict.caregiverId).replace(/^You$/, "you")}.</Txt>
        )}
        {setAside && (
          <Txt>
            Put away until {inSentence(friendlyDateTime(selectedResolution!.snoozedUntil!))}.
          </Txt>
        )}

        {readOnly ? (
          <Txt>{coordinationHandlingLabel(selectedResolution, caregiverName)}.</Txt>
        ) : (
          <>
            {status !== "resolved" && (
              <Button
                title={fixLabels[selectedConflict.fixTarget]}
                onPress={() => n.navigate(selectedConflict.fixTarget)}
              />
            )}
            <FormPart title="Who will sort it out?">
              <PeopleChoices
                people={assignableMembers.map((member) => ({
                  id: member.userId,
                  name: member.isCurrentUser ? "Me" : member.displayName || "Caregiver",
                }))}
                value={selectedResolution?.assignedTo ?? null}
                anyone="No one yet"
                disabled={workflowBusy}
                onChange={(userId) => void assignSelected(userId)}
              />
            </FormPart>
            {status === "resolved" ? (
              <LinkButton
                title="It is not sorted out yet"
                icon="refresh-outline"
                disabled={workflowBusy}
                onPress={() => void reopenSelected()}
              />
            ) : (
              <>
                <LinkButton
                  title="It is sorted out"
                  icon="checkmark"
                  disabled={workflowBusy}
                  onPress={() => void resolveSelected()}
                />
                <FormPart title="Not now?">
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    <LinkButton
                      title="In 2 hours"
                      icon="time-outline"
                      disabled={workflowBusy}
                      onPress={() =>
                        void snoozeSelected(new Date(Date.now() + 2 * 60 * 60_000))
                      }
                    />
                    <LinkButton
                      title="Tomorrow, 9:00 AM"
                      icon="alarm-outline"
                      disabled={workflowBusy}
                      onPress={() => void snoozeSelected(tomorrowMorning())}
                    />
                  </View>
                </FormPart>
              </>
            )}
          </>
        )}

        <GroupTitle>Messages about this</GroupTitle>
        {selectedComments.length ? (
          <List>
            {selectedComments.map((comment) => {
              const who = comment.authorUserId
                ? caregiverName(comment.authorUserId)
                : "Someone who left the team";
              return (
                <ListRow
                  key={comment.id}
                  left={<Initial name={who} />}
                  title={comment.body}
                  detail={`${who} · ${friendlyDateTime(comment.createdAt)}`}
                />
              );
            })}
          </List>
        ) : (
          <Txt>No messages yet.</Txt>
        )}
        {!readOnly && (
          <>
            <Field
              label="Write to the care team"
              value={commentDraft}
              onChange={setCommentDraft}
              multiline
            />
            <LinkButton
              title={workflowBusy ? "Saving…" : "Send message"}
              icon="chatbubble-outline"
              disabled={workflowBusy || !commentDraft.trim()}
              onPress={() => void commentSelected()}
            />
          </>
        )}
        <MoreOptions title="What happened so far">
          {historyRows(selectedConflict.id)}
        </MoreOptions>
      </Page>
    );
  }

  function conflictRow(conflict: CoordinationConflict) {
    const resolution = resolutionsByConflict.get(conflict.id) ?? null;
    const comments = workflow.comments.filter(
      (comment) => comment.conflictKey === conflict.id,
    ).length;
    return (
      <ListRow
        key={conflict.id}
        left={<RowIcon name={conflictIcon(conflict.kind)} />}
        title={conflict.title}
        detail={[
          conflict.kind === "long_scheduled_day"
            ? friendlyDay(localDay(new Date(conflict.startsAt)))
            : friendlyDateTime(conflict.startsAt),
          resolution?.assignedTo ? coordinationHandlingLabel(resolution, caregiverName) : "",
          comments ? `${comments} ${comments === 1 ? "message" : "messages"}` : "",
        ]
          .filter(Boolean)
          .join(" · ")}
        onPress={() => openWorkflow(conflict)}
      />
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={
          !loaded
            ? "Checking the next 7 days"
            : actionable.length
              ? `${actionable.length} ${actionable.length === 1 ? "thing" : "things"} to sort out`
              : "Nothing to sort out"
        }
        alert={
          urgent.length
            ? `${urgent.length} ${urgent.length === 1 ? "needs" : "need"} you soon`
            : undefined
        }
        detail="We look for problems in the plan for the next 7 days."
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {!loaded ? (
        <Loading>Checking the plan…</Loading>
      ) : !actionable.length ? (
        <Empty title="Everything looks good." detail="If two things clash, or no one is there for a task, it shows here." />
      ) : (
        <>
          {urgent.length > 0 && (
            <>
              <GroupTitle tone="late">Soon</GroupTitle>
              <List tone="late">{urgent.map(conflictRow)}</List>
            </>
          )}
          {later.length > 0 && (
            <>
              <GroupTitle>When you have time</GroupTitle>
              <List>{later.map(conflictRow)}</List>
            </>
          )}
        </>
      )}

      {readOnly && <Txt>You can read this. The caregivers sort it out.</Txt>}

      {snoozed.length > 0 && (
        <>
          <GroupTitle>Put away for later</GroupTitle>
          <List>
            {snoozed.map((conflict) => {
              const until = resolutionsByConflict.get(conflict.id)?.snoozedUntil;
              return (
                <ListRow
                  key={conflict.id}
                  left={<RowIcon name="time-outline" />}
                  title={conflict.title}
                  detail={until ? `Until ${inSentence(friendlyDateTime(until))}` : undefined}
                  onPress={() => openWorkflow(conflict)}
                />
              );
            })}
          </List>
        </>
      )}

      {resolvedHistory.length > 0 && (
        <MoreOptions title={`Sorted out (${resolvedHistory.length})`}>
          <List>
            {resolvedHistory.map((resolution) => {
              const current = conflictMap.get(resolution.conflictKey);
              const expanded = openResolvedId === resolution.id;
              return (
                <ListRow
                  key={resolution.id}
                  left={<RowIcon name="checkmark" />}
                  title={current?.title ?? resolution.conflictTitle}
                  detail={`${
                    resolution.resolvedBy ? `${caregiverName(resolution.resolvedBy)} · ` : ""
                  }${friendlyDateTime(resolution.resolvedAt ?? resolution.updatedAt)}`}
                  expanded={current ? undefined : expanded}
                  onPress={() =>
                    current
                      ? openWorkflow(current)
                      : setOpenResolvedId(expanded ? null : resolution.id)
                  }
                >
                  {current ? null : historyRows(resolution.conflictKey)}
                </ListRow>
              );
            })}
          </List>
        </MoreOptions>
      )}

      <List>
        <ListRow
          left={<RowIcon name="calendar-outline" />}
          title="Care calendar"
          onPress={() => n.navigate("CareCalendar")}
        />
      </List>

      <Text style={S.small}>
        This only checks the plan. In an emergency, call your local emergency number.
      </Text>
    </Page>
  );
}
