import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { loadCareAgendaData, type CareAgendaData } from "../careAgenda";
import {
  loadCareCommunications,
  type CareCommunication,
} from "../careCommunications";
import { detectCoordinationConflicts } from "../careCoordinationConflicts";
import {
  loadCoordinationWorkflow,
  type CoordinationWorkflowData,
} from "../careCoordinationWorkflow";
import { currentActionableConflicts } from "../careCoordinationWorkflowHelpers";
import { nextDashboardAppointment } from "../careDashboardHelpers";
import {
  loadCareSchedule,
  type CareShift,
  type CaregiverAvailability,
} from "../careSchedule";
import {
  completeCareTask,
  currentCareTaskUserId,
  loadCareTaskCompletions,
  loadCareTasks,
  type CareTask,
  type CareTaskCompletion,
} from "../careTasks";
import {
  claimCareTask,
  loadCareTaskAssignments,
  respondCareTaskAssignment,
} from "../careTaskAssignments";
import {
  latestTaskAssignments,
  pendingAssignmentForUser,
  type CareTaskAssignment,
} from "../careTaskAssignmentHelpers";
import {
  loadCareTeam,
  type CareTeamRoster,
} from "../careTeam";
import {
  handoffAppointmentSnapshot,
  handoffCommunicationActivity,
  handoffCoordinationActivity,
  handoffFollowUps,
  handoffMedicationActivity,
} from "../shiftBriefingHelpers";
import {
  loadHandoffMedicationRecords,
} from "../shiftBoard";
import {
  shiftSnapshotCompletion,
  shiftSnapshotTask,
  shiftTaskBucket,
} from "../shiftBoardHelpers";
import {
  loadShiftAttendance,
  type CareShiftAttendance,
} from "../shiftAttendance";
import {
  addCaregiverShiftSessionNote,
  finishOnShiftWithHandoff,
  loadActiveCaregiverShiftSession,
  loadCaregiverShiftSessionNotes,
  type CaregiverShiftSession,
  type CaregiverShiftSessionNote,
} from "../onShiftCaregiver";
import {
  onShiftCompletions,
  onShiftDurationLabel,
  onShiftElapsedMinutes,
  onShiftResponsibilities,
} from "../onShiftHelpers";
import {
  buildOnShiftActivityTimeline,
  type OnShiftActivity,
} from "../onShiftActivityHelpers";
import type { MedicationRecord } from "../medications";
import { supabase } from "../supabase";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { useCare } from "../store";
import { useCarePresence } from "../CarePresenceProvider";
import { friendlyDateTime, friendlyTime, inSentence } from "../friendlyDates";
import {
  Empty,
  FormPart,
  FormTitle,
  GroupTitle,
  LinkButton,
  List,
  ListRow,
  Loading,
  MoreOptions,
  PeopleChoices,
  RowIcon,
  Summary,
  Tick,
  YesNo,
} from "../components/CareKit";
import { Button, C, Field, Icon, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

function defaultShiftLabel() {
  const hour = new Date().getHours();
  if (hour < 12) return "Morning shift";
  if (hour < 18) return "Afternoon shift";
  return "Evening shift";
}

export function OnShiftCaregiverScreen() {
  const n = useNav();
  const { state } = useCare();
  const { setActivity } = useCarePresence();
  const careRecipientId = state.careRecipientId;
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";

  const [session, setSession] = useState<CaregiverShiftSession | null>(null);
  const [notes, setNotes] = useState<CaregiverShiftSessionNote[]>([]);
  const [tasks, setTasks] = useState<CareTask[]>([]);
  const [completions, setCompletions] = useState<CareTaskCompletion[]>([]);
  const [assignments, setAssignments] = useState<CareTaskAssignment[]>([]);
  const [shifts, setShifts] = useState<CareShift[]>([]);
  const [availability, setAvailability] = useState<CaregiverAvailability[]>([]);
  const [attendance, setAttendance] = useState<CareShiftAttendance[]>([]);
  const [agenda, setAgenda] = useState<CareAgendaData>({
    appointments: [],
    tasks: [],
    shifts: [],
    handoffs: [],
    followUps: [],
  });
  const [communications, setCommunications] = useState<CareCommunication[]>([]);
  const [medicationRecords, setMedicationRecords] = useState<MedicationRecord[]>([]);
  const [workflow, setWorkflow] = useState<CoordinationWorkflowData>({
    resolutions: [],
    comments: [],
    history: [],
  });
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [quickNote, setQuickNote] = useState("");
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [shown, setShown] = useState(6);

  const [ending, setEnding] = useState(false);
  const [reviewedUrgentCloseout, setReviewedUrgentCloseout] = useState(false);
  const [handoffTo, setHandoffTo] = useState<string | null>(null);
  const [shiftLabel, setShiftLabel] = useState(defaultShiftLabel());
  const [endNote, setEndNote] = useState("");

  useEffect(() => {
    setActivity({
      mode: session ? "on_shift" : "workspace",
      screenKey: "on_shift",
      sessionId: session?.id ?? null,
    });

    return () => {
      setActivity({
        mode: "workspace",
        screenKey: "care_workspace",
        sessionId: null,
      });
    };
  }, [session?.id, setActivity]);

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId || readOnly) {
      setSession(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const [userId, activeSession] = await Promise.all([
        currentCareTaskUserId(),
        loadActiveCaregiverShiftSession(careRecipientId),
      ]);

      setCurrentUserId(userId);
      setSession(activeSession);

      if (!activeSession) {
        setNotes([]);
        setAssignments([]);
        markLoaded();
        setLoading(false);
        return;
      }

      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);

      const [
        taskRows,
        completionRows,
        assignmentRows,
        schedule,
        attendanceRows,
        agendaRows,
        communicationRows,
        medicationRows,
        workflowRows,
        team,
        noteRows,
      ] = await Promise.all([
        loadCareTasks(careRecipientId),
        loadCareTaskCompletions(careRecipientId),
        loadCareTaskAssignments(careRecipientId),
        loadCareSchedule(careRecipientId),
        loadShiftAttendance(careRecipientId),
        loadCareAgendaData({
          careRecipientId,
          rangeStartIso: start.toISOString(),
          rangeEndIso: end.toISOString(),
        }),
        loadCareCommunications(careRecipientId),
        loadHandoffMedicationRecords(careRecipientId),
        loadCoordinationWorkflow(careRecipientId),
        loadCareTeam(careRecipientId),
        loadCaregiverShiftSessionNotes(careRecipientId, activeSession.id),
      ]);

      setTasks(taskRows);
      setCompletions(completionRows);
      setAssignments(assignmentRows);
      setShifts(schedule.shifts);
      setAvailability(schedule.availability);
      setAttendance(attendanceRows);
      setAgenda(agendaRows);
      setCommunications(communicationRows);
      setMedicationRecords(medicationRows);
      setWorkflow(workflowRows);
      setRoster(team);
      setNotes(noteRows);
      markLoaded();
    } catch {
      markFailed();
    } finally {
      setLoading(false);
    }
  }, [careRecipientId, readOnly, markFailed, markLoaded]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!careRecipientId || readOnly) return;

    const refreshTables = [
      "caregiver_shift_sessions",
      "caregiver_shift_session_notes",
      "care_tasks",
      "care_task_completions",
      "care_task_assignments",
      "care_shifts",
      "care_shift_attendance",
      "care_communications",
      "care_coordination_resolutions",
      "appointments",
      "medication_records",
    ];

    let channel = supabase.channel(`on-shift:${careRecipientId}`);
    for (const table of refreshTables) {
      channel = channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      );
    }
    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [careRecipientId, readOnly, refresh]);

  const members = useMemo(
    () =>
      roster?.members.filter(
        (member) =>
          member.status === "active" &&
          (member.role === "owner" || member.role === "caregiver"),
      ) ?? [],
    [roster],
  );

  const memberMap = useMemo(
    () => new Map(members.map((member) => [member.userId, member])),
    [members],
  );

  function memberName(userId: string | null) {
    if (!userId) return "Anyone";
    const member = memberMap.get(userId);
    if (!member) return "Caregiver";
    return member.isCurrentUser ? "Me" : member.displayName || "Caregiver";
  }

  /** The name to save in a note that other people will read. */
  function recordedName(userId: string | null) {
    if (!userId) return "Anyone";
    return memberMap.get(userId)?.displayName || "Caregiver";
  }

  const responsibilities = useMemo(
    () => onShiftResponsibilities(tasks, currentUserId),
    [currentUserId, tasks],
  );

  const latestAssignmentByTask = useMemo(
    () => latestTaskAssignments(assignments),
    [assignments],
  );

  const pendingMine = useMemo(
    () =>
      tasks.filter((task) =>
        pendingAssignmentForUser(
          latestAssignmentByTask.get(task.id),
          currentUserId,
        ),
      ),
    [currentUserId, latestAssignmentByTask, tasks],
  );

  const shiftCompletions = useMemo(
    () => (session ? onShiftCompletions(completions, session) : []),
    [completions, session],
  );

  const activityTimeline = useMemo(
    () =>
      session
        ? buildOnShiftActivityTimeline({
            session,
            notes,
            taskCompletions: completions,
            tasks,
            medicationRecords,
            communications,
          })
        : [],
    [communications, completions, medicationRecords, notes, session, tasks],
  );

  const conflicts = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);

    return detectCoordinationConflicts({
      agenda,
      shifts,
      availability,
      rangeStart: start.toISOString(),
      rangeEnd: end.toISOString(),
    });
  }, [agenda, availability, shifts]);

  const actionableCoordination = useMemo(
    () => currentActionableConflicts(conflicts, workflow.resolutions),
    [conflicts, workflow.resolutions],
  );

  const nextAppointment = useMemo(
    () => nextDashboardAppointment(agenda.appointments),
    [agenda.appointments],
  );

  const medicationSnapshot = useMemo(
    () =>
      session
        ? handoffMedicationActivity(medicationRecords, session.startedAt)
        : [],
    [medicationRecords, session],
  );

  const communicationSnapshot = useMemo(
    () =>
      session
        ? handoffCommunicationActivity(communications, session.startedAt)
        : [],
    [communications, session],
  );

  const coordinationSnapshot = useMemo(
    () => handoffCoordinationActivity(actionableCoordination),
    [actionableCoordination],
  );

  const followUps = useMemo(
    () => handoffFollowUps(communications),
    [communications],
  );

  const nextAppointmentSnapshot = useMemo(
    () => handoffAppointmentSnapshot(nextAppointment),
    [nextAppointment],
  );

  async function respondToAssignment(
    assignment: CareTaskAssignment,
    response: "accepted" | "declined",
  ) {
    if (!careRecipientId || readOnly || busyId) return;

    setBusyId(`assignment-${assignment.id}`);
    setMessage("");
    try {
      await respondCareTaskAssignment({
        assignmentId: assignment.id,
        response,
      });
      await refresh();
      setMessage(
        response === "accepted"
          ? "Thank you. This task is yours."
          : "Okay. The task is open for someone else to take.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save your answer.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function claim(task: CareTask) {
    if (!careRecipientId || readOnly || busyId || task.assignedTo) return;

    setBusyId(`claim-${task.id}`);
    setMessage("");
    try {
      await claimCareTask(careRecipientId, task.id);
      await refresh();
      setMessage("This task is now yours.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not give you this task.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function complete(task: CareTask) {
    if (!careRecipientId || !session || readOnly || busyId) return;

    setBusyId(task.id);
    setMessage("");
    try {
      await completeCareTask(careRecipientId, task.id, "Completed during active caregiver shift.");
      await refresh();
      setMessage(`Done: ${task.title}`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not complete this task.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function addQuickNote() {
    if (!careRecipientId || !session || readOnly || busyId) return;

    setBusyId("quick-note");
    setMessage("");
    try {
      await addCaregiverShiftSessionNote({
        careRecipientId,
        sessionId: session.id,
        body: quickNote,
      });
      setQuickNote("");
      await refresh();
      setMessage("Note saved.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save this note.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function endShift() {
    if (!session || !careRecipientId || readOnly || busyId) return;

    setBusyId("end-shift");
    setMessage("");

    try {
      const taskMap = new Map(tasks.map((task) => [task.id, task]));
      const openSnapshot = tasks
        .filter((task) => task.status === "open")
        .map((task) => shiftSnapshotTask(task, recordedName(task.assignedTo)));
      const completedSnapshot = shiftCompletions.map((completion) =>
        shiftSnapshotCompletion(
          completion,
          taskMap.get(completion.taskId)?.title || "Care task",
          recordedName(completion.completedBy),
        ),
      );

      const result = await finishOnShiftWithHandoff({
        sessionId: session.id,
        handoffTo,
        shiftLabel,
        note: endNote,
        openTaskSnapshot: openSnapshot,
        completedTaskSnapshot: completedSnapshot,
        briefingWindowStart: session.startedAt,
        medicationActivitySnapshot: medicationSnapshot,
        communicationSnapshot,
        coordinationSnapshot,
        nextAppointmentSnapshot,
        followUpSnapshot: followUps,
      });

      setEnding(false);
      setReviewedUrgentCloseout(false);
      setEndNote("");
      setHandoffTo(null);
      setMessage(
        `Your shift ended at ${friendlyTime(result.endedAt)}. Your note is ready for the next caregiver.`,
      );
      await refresh();
      n.navigate("CareShiftBoard");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not end this shift.",
      );
    } finally {
      setBusyId(null);
    }
  }

  if (!careRecipientId) {
    return (
      <Page>
        <Summary
          title="Choose who you care for first"
          detail="A shift belongs to the person you are caring for."
        />
      </Page>
    );
  }

  if (readOnly) {
    return (
      <Page>
        <Summary
          title="This page is for caregivers"
          detail="You can see who is on shift and what is planned today."
        />
        <Button title="See today’s shifts" onPress={() => n.navigate("CareShiftBoard")} />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="your shift"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  if (loading && !session) {
    return (
      <Page>
        <Summary title="My shift" />
        <Loading>Getting your shift…</Loading>
      </Page>
    );
  }

  if (!session) {
    return (
      <Page notice={message} onDismissNotice={() => setMessage("")}>
        <Summary
          title="You are not on shift"
          detail="Your shift starts here when you take over from the last caregiver."
        />
        <Button
          title="Take over a shift"
          onPress={() => n.navigate("CareShiftBoard")}
        />
        <List>
          <ListRow
            left={<RowIcon name="calendar-outline" />}
            title="Check in for a planned shift"
            detail="Open the schedule and tap “I’m here”"
            onPress={() => n.navigate("CareSchedule")}
          />
          <ListRow
            left={<RowIcon name="checkbox-outline" />}
            title="Care tasks"
            detail="You can do tasks without being on shift"
            onPress={() => n.navigate("CareTasks")}
          />
        </List>
      </Page>
    );
  }

  const urgent = responsibilities.urgent;
  const openCount = tasks.filter((task) => task.status === "open").length;

  if (ending) {
    const mustReview = urgent.length > 0 && (!reviewedUrgentCloseout || !endNote.trim());
    return (
      <Page resetKey="ending" notice={message} onDismissNotice={() => setMessage("")}>
        <FormTitle
          title="End my shift"
          onClose={() => {
            setReviewedUrgentCloseout(false);
            setEnding(false);
          }}
        />
        {urgent.length > 0 && (
          <List tone="late">
            <View style={{ padding: 16, gap: 10 }}>
              <Text style={[S.h3, { color: C.rose }]}>
                {urgent.length === 1 ? "This is still not done" : `These ${urgent.length} are still not done`}
              </Text>
              {urgent.slice(0, 5).map((task) => (
                <Text key={task.id} style={[S.body, { color: C.ink }]}>
                  {task.title} (due {inSentence(friendlyDateTime(task.dueAt))})
                </Text>
              ))}
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: reviewedUrgentCloseout }}
                disabled={busyId === "end-shift"}
                onPress={() => setReviewedUrgentCloseout((value) => !value)}
                style={[S.row, { minHeight: 48 }]}
              >
                <Icon
                  name={reviewedUrgentCloseout ? "checkmark-circle" : "ellipse-outline"}
                  color={reviewedUrgentCloseout ? C.purple : C.muted}
                  size={26}
                />
                <Text style={[S.h3, { flex: 1 }]}>
                  I know, and I will tell the next caregiver below
                </Text>
              </Pressable>
            </View>
          </List>
        )}
        <Field
          label="What should the next caregiver know?"
          value={endNote}
          onChange={(value) => setEndNote(value.slice(0, 4000))}
          multiline
        />
        <FormPart title="Who takes over?">
          <PeopleChoices
            people={members
              .filter((member) => member.userId !== currentUserId)
              .map((member) => ({
                id: member.userId,
                name: member.displayName || "Caregiver",
              }))}
            value={handoffTo}
            anyone="Anyone"
            disabled={busyId === "end-shift"}
            onChange={setHandoffTo}
          />
        </FormPart>
        <MoreOptions>
          <Field
            label="Name of the shift"
            value={shiftLabel}
            onChange={(value) => setShiftLabel(value.slice(0, 160))}
          />
        </MoreOptions>
        <Txt>
          The next caregiver will also see {openCount} {openCount === 1 ? "task" : "tasks"} to do,{" "}
          {shiftCompletions.length} done, and your medicine and call records from this shift.
        </Txt>
        <Button
          title={busyId === "end-shift" ? "Ending…" : "End my shift"}
          disabled={Boolean(busyId) || mustReview}
          onPress={() => void endShift()}
        />
        {mustReview && (
          <Txt>Tick the box above and write a note to end your shift.</Txt>
        )}
      </Page>
    );
  }

  const todo = [...urgent, ...responsibilities.mine, ...responsibilities.shared].filter(
    (task, index, rows) =>
      rows.findIndex((row) => row.id === task.id) === index &&
      !pendingMine.some((pending) => pending.id === task.id),
  );
  const lateTasks = todo.filter((task) => shiftTaskBucket(task) === "overdue").length;

  function taskRow(task: CareTask) {
    const late = shiftTaskBucket(task) === "overdue";
    const expanded = openTaskId === task.id;
    return (
      <ListRow
        key={task.id}
        left={
          <Tick
            label={`Mark ${task.title} as done`}
            selected={expanded}
            onPress={() => setOpenTaskId(expanded ? null : task.id)}
          />
        }
        title={task.title}
        detail={
          late
            ? memberName(task.assignedTo)
            : `${friendlyDateTime(task.dueAt)} · ${memberName(task.assignedTo)}`
        }
        alert={late ? `Was due ${inSentence(friendlyDateTime(task.dueAt))}` : undefined}
        expanded={expanded}
        onPress={() => setOpenTaskId(expanded ? null : task.id)}
      >
        {Boolean(task.details) && (
          <Text style={[S.body, { color: C.ink }]}>{task.details}</Text>
        )}
        <Button
          title={busyId === task.id ? "Saving…" : "Yes, it’s done"}
          icon="checkmark"
          disabled={Boolean(busyId)}
          onPress={() => void complete(task)}
        />
        {!task.assignedTo && (
          <LinkButton
            title="Not yet, but I’ll do it"
            icon="hand-left-outline"
            disabled={Boolean(busyId)}
            onPress={() => void claim(task)}
          />
        )}
      </ListRow>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={`You are caring for ${state.careRecipientName || "your person"}`}
        alert={lateTasks ? `${lateTasks} ${lateTasks === 1 ? "task is" : "tasks are"} late` : undefined}
        detail={`Since ${inSentence(friendlyDateTime(session.startedAt))} (${onShiftDurationLabel(onShiftElapsedMinutes(session))})`}
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {pendingMine.length > 0 && (
        <>
          <GroupTitle>You were asked to do this</GroupTitle>
          <List>
            {pendingMine.slice(0, 6).map((task) => {
              const assignment = latestAssignmentByTask.get(task.id)!;
              return (
                <ListRow
                  key={task.id}
                  left={<RowIcon name="help" />}
                  title={task.title}
                  detail={friendlyDateTime(task.dueAt)}
                >
                  <YesNo
                    yes="Yes, I will"
                    no="I can’t"
                    disabled={Boolean(busyId)}
                    onYes={() => void respondToAssignment(assignment, "accepted")}
                    onNo={() => void respondToAssignment(assignment, "declined")}
                  />
                </ListRow>
              );
            })}
          </List>
        </>
      )}

      <GroupTitle>To do</GroupTitle>
      {todo.length ? (
        <List>{todo.slice(0, 12).map(taskRow)}</List>
      ) : (
        <Empty title="Nothing to do right now." />
      )}

      <GroupTitle>Write it down</GroupTitle>
      <List>
        <ListRow left={<RowIcon name="pulse-outline" />} title="Health reading" detail="Such as blood pressure" onPress={() => n.navigate("Tracker", { kind: "Vitals" })} />
        <ListRow
          left={<RowIcon name="medical-outline" />}
          title="Medicine"
          detail={
            medicationSnapshot.length
              ? `${medicationSnapshot.length} written down this shift`
              : "None written down this shift"
          }
          onPress={() => n.navigate("Medications")}
        />
        <ListRow
          left={<RowIcon name="call-outline" />}
          title="Call or message"
          detail={
            followUps.length
              ? `${followUps.length} to follow up`
              : "With a doctor, clinic or insurance"
          }
          onPress={() => n.navigate("CareCommunicationLog")}
        />
      </List>
      <Field
        label="Quick note"
        value={quickNote}
        onChange={(value) => setQuickNote(value.slice(0, 2000))}
        multiline
      />
      {Boolean(quickNote.trim()) && (
        <Button
          title={busyId === "quick-note" ? "Saving…" : "Save note"}
          secondary
          disabled={Boolean(busyId)}
          onPress={() => void addQuickNote()}
        />
      )}

      <GroupTitle>Good to know</GroupTitle>
      <List>
        <ListRow
          left={<RowIcon name="calendar-outline" />}
          title={nextAppointmentSnapshot?.title ?? "No appointment this week"}
          detail={
            nextAppointmentSnapshot
              ? [friendlyDateTime(nextAppointmentSnapshot.startsAt), nextAppointmentSnapshot.location]
                  .filter(Boolean)
                  .join(" · ")
              : undefined
          }
          onPress={() => n.navigate("Appointments")}
        />
        {actionableCoordination.length > 0 && (
          <ListRow
            left={<RowIcon name="alert-circle-outline" />}
            title={`${actionableCoordination.length} ${actionableCoordination.length === 1 ? "thing" : "things"} to sort out`}
            detail={coordinationSnapshot[0]?.title}
            onPress={() => n.navigate("CareCoordinationInbox")}
          />
        )}
        <ListRow
          left={<RowIcon name="medkit-outline" />}
          title="Emergency help"
          onPress={() => n.navigate("Emergency")}
        />
      </List>

      <GroupTitle>This shift so far</GroupTitle>
      <List>
        {activityTimeline.slice(0, shown).map((item: OnShiftActivity) => (
          <ListRow
            key={item.id}
            title={item.title}
            detail={[friendlyTime(item.occurredAt), item.detail].filter(Boolean).join(" · ")}
          />
        ))}
      </List>
      {activityTimeline.length > shown && (
        <LinkButton title="Show more" onPress={() => setShown((value) => value + 20)} />
      )}

      <Button
        title="End my shift"
        icon="log-out-outline"
        onPress={() => {
          setShiftLabel(defaultShiftLabel());
          setEndNote("");
          setHandoffTo(null);
          setReviewedUrgentCloseout(false);
          setEnding(true);
        }}
      />
    </Page>
  );
}
