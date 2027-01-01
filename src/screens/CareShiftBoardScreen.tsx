import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import {
  completeCareTask,
  currentCareTaskUserId,
  loadCareTaskCompletions,
  loadCareTasks,
  type CareTask,
  type CareTaskCompletion,
} from "../careTasks";
import {
  loadCareTeam,
  type CareTeamMember,
  type CareTeamRoster,
} from "../careTeam";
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
  handoffAppointmentSnapshot,
  handoffBriefingCounts,
  handoffCommunicationActivity,
  handoffCoordinationActivity,
  handoffFollowUps,
  handoffMedicationActivity,
  handoffWindowStart,
} from "../shiftBriefingHelpers";
import {
  acceptCareShiftHandoff,
  createCareShiftHandoff,
  loadCareShiftHandoffAcknowledgements,
  loadCareShiftHandoffs,
  loadHandoffMedicationRecords,
  openTasksForShift,
  reassignCareTask,
  todayCompletions,
  type CareShiftHandoff,
  type CareShiftHandoffAcknowledgement,
} from "../shiftBoard";
import {
  latestAcceptableHandoff,
} from "../shiftTakeoverHelpers";
import {
  shiftBoardCounts,
  shiftSnapshotCompletion,
  shiftSnapshotTask,
  shiftTaskBucket,
} from "../shiftBoardHelpers";
import {
  loadCareSchedule,
  type CareShift,
  type CaregiverAvailability,
} from "../careSchedule";
import { uncoveredUpcomingTasks } from "../careScheduleHelpers";
import {
  loadShiftAttendance,
  type CareShiftAttendance,
} from "../shiftAttendance";
import {
  actualCoverageNow,
  attendanceForShift,
} from "../shiftAttendanceHelpers";
import { supabase } from "../supabase";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { useCare } from "../store";
import { useCarePresence } from "../CarePresenceProvider";
import {
  friendlyDateTime,
  friendlyRange,
  friendlyTime,
  inSentence,
  localDay,
} from "../friendlyDates";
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
  Segments,
  Summary,
  Tag,
  Tick,
} from "../components/CareKit";
import { Button, C, Field, Page, S, Txt } from "../ui";
import { useNav } from "../useNav";

function defaultShiftLabel() {
  const hour = new Date().getHours();
  if (hour < 12) return "Morning shift";
  if (hour < 18) return "Afternoon shift";
  return "Evening shift";
}

export function CareShiftBoardScreen() {
  const n = useNav();
  const { state } = useCare();
  const { setActivity } = useCarePresence();
  const careRecipientId = state.careRecipientId;
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";

  useEffect(() => {
    setActivity({
      mode: "handoff_review",
      screenKey: "shift_board",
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

  const [tasks, setTasks] = useState<CareTask[]>([]);
  const [completions, setCompletions] = useState<CareTaskCompletion[]>([]);
  const [handoffs, setHandoffs] = useState<CareShiftHandoff[]>([]);
  const [acknowledgements, setAcknowledgements] = useState<
    CareShiftHandoffAcknowledgement[]
  >([]);
  const [shifts, setShifts] = useState<CareShift[]>([]);
  const [availability, setAvailability] = useState<CaregiverAvailability[]>([]);
  const [attendance, setAttendance] = useState<CareShiftAttendance[]>([]);
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [agenda, setAgenda] = useState<CareAgendaData>({
    appointments: [],
    tasks: [],
    shifts: [],
    handoffs: [],
    followUps: [],
  });
  const [communications, setCommunications] = useState<CareCommunication[]>([]);
  const [handoffMedicationRecords, setHandoffMedicationRecords] = useState(
    state.medicationRecords,
  );
  const [workflow, setWorkflow] = useState<CoordinationWorkflowData>({
    resolutions: [],
    comments: [],
    history: [],
  });
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [reassigningId, setReassigningId] = useState<string | null>(null);

  const [handoffOpen, setHandoffOpen] = useState(false);
  const [handoffTo, setHandoffTo] = useState<string | null>(null);
  const [shiftLabel, setShiftLabel] = useState(defaultShiftLabel());
  const [handoffNote, setHandoffNote] = useState("");
  const [takeoverNote, setTakeoverNote] = useState("");
  const [activeTab, setActiveTab] = useState<"today" | "completed" | "handoffs">("today");
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [expandedHandoffId, setExpandedHandoffId] = useState<string | null>(null);

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setTasks([]);
      setCompletions([]);
      setHandoffs([]);
      setAcknowledgements([]);
      setShifts([]);
      setAvailability([]);
      setAttendance([]);
      setAgenda({
        appointments: [],
        tasks: [],
        shifts: [],
        handoffs: [],
        followUps: [],
      });
      setCommunications([]);
      setHandoffMedicationRecords([]);
      setWorkflow({ resolutions: [], comments: [], history: [] });
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const userId = await currentCareTaskUserId();
      const rangeStart = new Date();
      rangeStart.setHours(0, 0, 0, 0);
      const rangeEnd = new Date(rangeStart);
      rangeEnd.setDate(rangeEnd.getDate() + 7);

      const [
        taskRows,
        completionRows,
        team,
        handoffRows,
        acknowledgementRows,
        schedule,
        attendanceRows,
        agendaRows,
        communicationRows,
        medicationRows,
        workflowRows,
      ] = await Promise.all([
        loadCareTasks(careRecipientId),
        loadCareTaskCompletions(careRecipientId),
        loadCareTeam(careRecipientId),
        loadCareShiftHandoffs(careRecipientId),
        loadCareShiftHandoffAcknowledgements(careRecipientId),
        loadCareSchedule(careRecipientId),
        loadShiftAttendance(careRecipientId),
        loadCareAgendaData({
          careRecipientId,
          rangeStartIso: rangeStart.toISOString(),
          rangeEndIso: rangeEnd.toISOString(),
        }),
        loadCareCommunications(careRecipientId),
        loadHandoffMedicationRecords(careRecipientId),
        loadCoordinationWorkflow(careRecipientId),
      ]);

      setCurrentUserId(userId);
      setTasks(taskRows);
      setCompletions(completionRows);
      setRoster(team);
      setHandoffs(handoffRows);
      setAcknowledgements(acknowledgementRows);
      setShifts(schedule.shifts);
      setAvailability(schedule.availability);
      setAttendance(attendanceRows);
      setAgenda(agendaRows);
      setCommunications(communicationRows);
      setHandoffMedicationRecords(medicationRows);
      setWorkflow(workflowRows);
      markLoaded();
    } catch {
      markFailed();
    } finally {
      setLoading(false);
    }
  }, [careRecipientId, markFailed, markLoaded]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!careRecipientId) return;

    const channel = supabase
      .channel(`care-shift-board:${careRecipientId}`)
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
          table: "care_task_completions",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_shift_handoffs",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_shift_handoff_acknowledgements",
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
          table: "care_shift_attendance",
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
          table: "medication_records",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [careRecipientId, refresh]);

  const members = useMemo(() => {
    const rows =
      roster?.members.filter(
        (member) =>
          member.status === "active" &&
          (member.role === "owner" || member.role === "caregiver"),
      ) ?? [];

    if (
      currentUserId &&
      state.accessRole !== "viewer" &&
        state.accessRole !== "patient" &&
      !rows.some((member) => member.userId === currentUserId)
    ) {
      return [
        {
          userId: currentUserId,
          displayName: state.name || "Me",
          email: "",
          role: state.accessRole,
          status: "active",
          invitedAt: null,
          acceptedAt: null,
          revokedAt: null,
          isCurrentUser: true,
        } as CareTeamMember,
        ...rows,
      ];
    }

    return rows;
  }, [currentUserId, roster, state.accessRole, state.name]);

  const memberMap = useMemo(
    () => new Map((roster?.members ?? members).map((item) => [item.userId, item])),
    [members, roster],
  );

  const taskMap = useMemo(
    () => new Map(tasks.map((task) => [task.id, task])),
    [tasks],
  );

  const openTasks = useMemo(
    () =>
      openTasksForShift(tasks).sort(
        (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime(),
      ),
    [tasks],
  );

  const todaysCompletions = useMemo(
    () => todayCompletions(completions),
    [completions],
  );

  const counts = useMemo(
    () => shiftBoardCounts(tasks, completions, currentUserId),
    [completions, currentUserId, tasks],
  );

  const actualCoverage = useMemo(
    () => actualCoverageNow(shifts, attendance),
    [attendance, shifts],
  );
  const coverageGaps = useMemo(
    () => uncoveredUpcomingTasks(tasks, shifts),
    [shifts, tasks],
  );

  const coordinationConflicts = useMemo(() => {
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
    () =>
      currentActionableConflicts(
        coordinationConflicts,
        workflow.resolutions,
      ),
    [coordinationConflicts, workflow.resolutions],
  );

  const nextAppointment = useMemo(
    () => nextDashboardAppointment(agenda.appointments),
    [agenda.appointments],
  );

  const briefingWindowStart = useMemo(
    () => handoffWindowStart(handoffs),
    [handoffs],
  );

  const medicationActivitySnapshot = useMemo(
    () =>
      handoffMedicationActivity(
        handoffMedicationRecords,
        briefingWindowStart,
      ),
    [briefingWindowStart, handoffMedicationRecords],
  );

  const communicationSnapshot = useMemo(
    () =>
      handoffCommunicationActivity(
        communications,
        briefingWindowStart,
      ),
    [briefingWindowStart, communications],
  );

  const coordinationSnapshot = useMemo(
    () => handoffCoordinationActivity(actionableCoordination),
    [actionableCoordination],
  );

  const nextAppointmentSnapshot = useMemo(
    () => handoffAppointmentSnapshot(nextAppointment),
    [nextAppointment],
  );

  const followUpSnapshot = useMemo(
    () => handoffFollowUps(communications),
    [communications],
  );

  const briefingCounts = useMemo(
    () =>
      handoffBriefingCounts({
        openTasks,
        completedTasks: todaysCompletions,
        medications: medicationActivitySnapshot,
        communications: communicationSnapshot,
        coordination: coordinationSnapshot,
        followUps: followUpSnapshot,
        nextAppointment: nextAppointmentSnapshot,
      }),
    [
      communicationSnapshot,
      coordinationSnapshot,
      followUpSnapshot,
      medicationActivitySnapshot,
      nextAppointmentSnapshot,
      openTasks,
      todaysCompletions,
    ],
  );

  const acknowledgementMap = useMemo(
    () =>
      new Map(
        acknowledgements.map((acknowledgement) => [
          acknowledgement.handoffId,
          acknowledgement,
        ]),
      ),
    [acknowledgements],
  );

  const pendingTakeover = useMemo(
    () =>
      latestAcceptableHandoff({
        handoffs,
        acknowledgements,
        currentUserId,
        readOnly,
      }),
    [acknowledgements, currentUserId, handoffs, readOnly],
  );

  /** Checked in already, so taking over adds the last note to a running shift. */
  const checkedIn = attendance.some(
    (item) =>
      item.caregiverId === currentUserId &&
      item.status === "active" &&
      !item.checkedOutAt,
  );

  const coverage = useMemo(() => {
    const rows = members.map((member) => {
      const assigned = openTasks.filter(
        (task) => task.assignedTo === member.userId,
      );
      return {
        member,
        open: assigned.length,
        overdue: assigned.filter(
          (task) => shiftTaskBucket(task) === "overdue",
        ).length,
        dueToday: assigned.filter((task) => {
          const bucket = shiftTaskBucket(task);
          return bucket === "due_soon" || bucket === "later_today";
        }).length,
      };
    });

    const unassigned = openTasks.filter((task) => !task.assignedTo);
    return {
      rows,
      unassigned: {
        open: unassigned.length,
        overdue: unassigned.filter(
          (task) => shiftTaskBucket(task) === "overdue",
        ).length,
      },
    };
  }, [members, openTasks]);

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

  async function complete(task: CareTask) {
    if (!careRecipientId || readOnly || busyId) return;

    setBusyId(task.id);
    setMessage("");
    try {
      await completeCareTask(careRecipientId, task.id, "");
      await refresh();
      setMessage(
        task.recurrence === "none"
          ? "Task done."
          : "Done. The next one is already on the list.",
      );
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

  async function reassign(taskId: string, userId: string | null) {
    if (!careRecipientId || readOnly || busyId) return;

    setBusyId(taskId);
    setMessage("");
    try {
      await reassignCareTask(careRecipientId, taskId, userId);
      setReassigningId(null);
      await refresh();
      setMessage(
        userId
          ? `${memberName(userId).replace(/^Me$/, "You")} will do it.`
          : "Anyone can do it now.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not change who does this.",
      );
    } finally {
      setBusyId(null);
    }
  }

  function openHandoff() {
    setShiftLabel(defaultShiftLabel());
    setHandoffNote("");
    setHandoffTo(null);
    setHandoffOpen(true);
    setMessage("");
  }

  async function saveHandoff() {
    if (!careRecipientId || readOnly || busyId) return;

    setBusyId("handoff");
    setMessage("");
    try {
      const openSnapshot = openTasks.map((task) =>
        shiftSnapshotTask(task, recordedName(task.assignedTo)),
      );
      const completedSnapshot = todaysCompletions.map((completion) =>
        shiftSnapshotCompletion(
          completion,
          taskMap.get(completion.taskId)?.title || "Care task",
          recordedName(completion.completedBy),
        ),
      );

      await createCareShiftHandoff({
        careRecipientId,
        handoffTo,
        shiftLabel,
        note: handoffNote,
        openTaskSnapshot: openSnapshot,
        completedTaskSnapshot: completedSnapshot,
        briefingWindowStart,
        medicationActivitySnapshot,
        communicationSnapshot,
        coordinationSnapshot,
        nextAppointmentSnapshot,
        followUpSnapshot,
      });

      setHandoffOpen(false);
      setHandoffNote("");
      setHandoffTo(null);
      await refresh();
      setMessage("Your note is ready for the next caregiver.");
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

  async function acceptTakeover(flagConcern = false) {
    if (
      !careRecipientId ||
      !pendingTakeover ||
      readOnly ||
      busyId
    ) {
      return;
    }

    setBusyId(`takeover:${pendingTakeover.id}`);
    setMessage("");
    try {
      const acknowledgement = await acceptCareShiftHandoff({
        careRecipientId,
        handoffId: pendingTakeover.id,
        note: takeoverNote,
        concernFlagged: flagConcern,
        concernText: flagConcern ? takeoverNote : "",
        reviewedUrgentItems: true,
      });

      setTakeoverNote("");
      await refresh();
      setMessage(
        flagConcern
          ? checkedIn
            ? "You have taken over. Your worry is saved for the care team to see."
            : "Your shift has started. Your worry is saved for the care team to see."
          : checkedIn
            ? "Thank you. You have taken over."
            : `Your shift started at ${friendlyTime(acknowledgement.acceptedAt)}.`,
      );
      n.navigate("OnShiftCaregiver");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not start your shift.",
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
          detail="Shifts belong to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="today’s shifts"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  if (handoffOpen && !readOnly) {
    return (
      <Page resetKey="handoff" notice={message} onDismissNotice={() => setMessage("")}>
        <FormTitle title="Note for the next caregiver" onClose={() => setHandoffOpen(false)} />
        <Field
          label="What should they know?"
          value={handoffNote}
          onChange={(value) => setHandoffNote(value.slice(0, 4000))}
          multiline
        />
        <FormPart title="Who is it for?">
          <PeopleChoices
            people={members.map((member) => ({
              id: member.userId,
              name: memberName(member.userId),
            }))}
            value={handoffTo}
            anyone="Anyone"
            disabled={busyId === "handoff"}
            onChange={setHandoffTo}
          />
        </FormPart>
        <MoreOptions>
          <Field
            label="Name of the shift"
            value={shiftLabel}
            onChange={(value) => setShiftLabel(value.slice(0, 120))}
          />
        </MoreOptions>
        <Txt>
          They will also see {briefingCounts.openTasks}{" "}
          {briefingCounts.openTasks === 1 ? "task" : "tasks"} to do,{" "}
          {briefingCounts.completedTasks} done today, and the latest medicine and call records.
        </Txt>
        <Button
          title={busyId === "handoff" ? "Sending…" : "Send note"}
          disabled={busyId === "handoff" || !shiftLabel.trim()}
          onPress={() => void saveHandoff()}
        />
      </Page>
    );
  }

  const today = localDay(new Date());
  const todaysShifts = shifts
    .filter(
      (shift) =>
        shift.status === "scheduled" &&
        localDay(new Date(shift.startsAt)) <= today &&
        localDay(new Date(new Date(shift.endsAt).getTime() - 1)) >= today,
    )
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const nothingPlanned = !openTasks.length && !shifts.length;

  // Everything that needs a person, in one short list instead of several cards.
  const attention = [
    ...actualCoverage.missingCheckIn.map((shift) => ({
      key: `late:${shift.id}`,
      title: `${memberName(shift.caregiverId).replace(/^Me$/, "You")} ${
        shift.caregiverId === currentUserId ? "have" : "has"
      } not checked in`,
      detail: `Shift from ${friendlyRange(shift.startsAt, shift.endsAt)}`,
      open: () => n.navigate("CareSchedule"),
    })),
    ...(coverageGaps.length
      ? [
          {
            key: "gaps",
            title:
              coverageGaps.length === 1
                ? "1 task has no one there to do it"
                : `${coverageGaps.length} tasks have no one there to do them`,
            detail: "In the next 7 days",
            open: () => n.navigate("CareSchedule"),
          },
        ]
      : []),
    ...(actionableCoordination.length
      ? [
          {
            key: "sort",
            title: `${actionableCoordination.length} ${actionableCoordination.length === 1 ? "thing" : "things"} to sort out`,
            detail: actionableCoordination[0].title,
            open: () => n.navigate("CareCoordinationInbox"),
          },
        ]
      : []),
  ];

  function taskRow(task: CareTask) {
    const late = shiftTaskBucket(task) === "overdue";
    const expanded = openTaskId === task.id;
    const who = memberName(task.assignedTo);
    return (
      <ListRow
        key={task.id}
        left={
          readOnly ? (
            <Initial name={who} />
          ) : (
            <Tick
              label={`Mark ${task.title} as done`}
              selected={expanded}
              onPress={() => {
                setReassigningId(null);
                setOpenTaskId(expanded ? null : task.id);
              }}
            />
          )
        }
        title={task.title}
        detail={late ? who : `${friendlyDateTime(task.dueAt)} · ${who}`}
        alert={late ? `Was due ${inSentence(friendlyDateTime(task.dueAt))}` : undefined}
        expanded={expanded}
        onPress={() => {
          setReassigningId(null);
          setOpenTaskId(expanded ? null : task.id);
        }}
      >
        {Boolean(task.details) && (
          <Text style={[S.body, { color: C.ink }]}>{task.details}</Text>
        )}
        {readOnly ? null : reassigningId === task.id ? (
          <FormPart title="Who will do it?">
            <PeopleChoices
              people={members.map((member) => ({
                id: member.userId,
                name: memberName(member.userId),
              }))}
              value={task.assignedTo}
              anyone="Anyone"
              disabled={Boolean(busyId)}
              onChange={(userId) => void reassign(task.id, userId)}
            />
          </FormPart>
        ) : (
          <>
            <Button
              title={busyId === task.id ? "Saving…" : "Yes, it’s done"}
              icon="checkmark"
              disabled={Boolean(busyId)}
              onPress={() => void complete(task)}
            />
            <LinkButton
              title="Give it to someone else"
              icon="swap-horizontal-outline"
              disabled={Boolean(busyId)}
              onPress={() => setReassigningId(task.id)}
            />
          </>
        )}
      </ListRow>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={
          loading && !roster
            ? "Today’s shifts"
            : attention.length || counts.overdue
              ? "Some things need you"
              : nothingPlanned
                ? "Nothing planned yet"
                : "All good right now"
        }
        alert={
          counts.overdue
            ? `${counts.overdue} ${counts.overdue === 1 ? "task is" : "tasks are"} late`
            : undefined
        }
        detail={[
          state.careRecipientName ? `Caring for ${state.careRecipientName}` : "",
          loading && !roster ? "" : `${todaysCompletions.length} done today`,
        ]
          .filter(Boolean)
          .join(" · ")}
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {pendingTakeover && (
        <List>
          <View style={{ padding: 16, gap: 12 }}>
            <View style={[S.row, { gap: 12 }]}>
              <Initial name={memberName(pendingTakeover.createdBy)} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[S.h2, { fontSize: 18 }]}>Ready to take over?</Text>
                <Txt>
                  {memberName(pendingTakeover.createdBy)} finished{" "}
                  {inSentence(friendlyDateTime(pendingTakeover.createdAt))}
                </Txt>
              </View>
            </View>
            {Boolean(pendingTakeover.note) && (
              <Text style={[S.body, { color: C.ink }]}>“{pendingTakeover.note}”</Text>
            )}
            <Txt>
              {[
                `${pendingTakeover.openTaskSnapshot.length} not done`,
                pendingTakeover.medicationActivitySnapshot.length
                  ? `${pendingTakeover.medicationActivitySnapshot.length} medicine records`
                  : "",
                pendingTakeover.communicationSnapshot.length
                  ? `${pendingTakeover.communicationSnapshot.length} calls or messages`
                  : "",
                pendingTakeover.coordinationSnapshot.length
                  ? `${pendingTakeover.coordinationSnapshot.length} to sort out`
                  : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </Txt>
            <Field
              label="Anything you are worried about? (you can skip this)"
              value={takeoverNote}
              onChange={(value) => setTakeoverNote(value.slice(0, 2000))}
              multiline
            />
            <Button
              title={busyId === `takeover:${pendingTakeover.id}` ? checkedIn ? "Saving…" : "Starting…" : checkedIn ? "I have read this" : "Start my shift"}
              disabled={Boolean(busyId)}
              onPress={() => void acceptTakeover(false)}
            />
            {Boolean(takeoverNote.trim()) && (
              <LinkButton
                title={checkedIn ? "Take over, and mark my note as a worry" : "Start, and mark my note as a worry"}
                icon="flag-outline"
                disabled={Boolean(busyId)}
                onPress={() => void acceptTakeover(true)}
              />
            )}
          </View>
        </List>
      )}

      {attention.length > 0 && (
        <List tone="late">
          {attention.map((item) => (
            <ListRow
              key={item.key}
              left={<RowIcon name="alert-circle-outline" />}
              title={item.title}
              detail={item.detail}
              onPress={item.open}
            />
          ))}
        </List>
      )}

      <Segments
        options={[
          { value: "today", label: "Today" },
          { value: "completed", label: "Done" },
          { value: "handoffs", label: "Notes" },
        ]}
        value={activeTab}
        onChange={setActiveTab}
      />

      {loading && !roster ? (
        <Loading>Getting today’s shifts…</Loading>
      ) : activeTab === "today" ? (
        <>
          <GroupTitle>Who is on</GroupTitle>
          {todaysShifts.length ? (
            <List>
              {todaysShifts.map((shift) => {
                const item = attendanceForShift(shift.id, attendance);
                const who = memberName(shift.caregiverId);
                return (
                  <ListRow
                    key={shift.id}
                    left={<Initial name={who} />}
                    title={who}
                    detail={friendlyRange(shift.startsAt, shift.endsAt)}
                    right={
                      item ? (
                        <Tag tone={item.checkedOutAt ? "plain" : "good"}>
                          {item.checkedOutAt ? "Finished" : "Here now"}
                        </Tag>
                      ) : undefined
                    }
                    onPress={() => n.navigate("CareSchedule")}
                  />
                );
              })}
            </List>
          ) : (
            <>
              <Empty title="No shifts today." detail="Add shifts in the schedule so everyone knows who is coming." />
              <LinkButton title="See the schedule" icon="calendar-outline" onPress={() => n.navigate("CareSchedule")} />
            </>
          )}
          <LinkButton
            title="See who is here now and who is next"
            icon="git-compare-outline"
            onPress={() => n.navigate("CareContinuity")}
          />
          <GroupTitle>To do</GroupTitle>
          {openTasks.length ? (
            <List>{openTasks.slice(0, 5).map(taskRow)}</List>
          ) : (
            <Empty title="Nothing to do right now." />
          )}
          {openTasks.length > 5 && (
            <LinkButton title={`See all ${openTasks.length} tasks`} onPress={() => n.navigate("CareTasks")} />
          )}
          {coverage.rows.length > 1 && openTasks.length > 0 && (
            <MoreOptions title="Who has what to do">
              <List>
                {coverage.rows.map(({ member, open, overdue }) => (
                  <ListRow
                    key={member.userId}
                    left={<Initial name={memberName(member.userId)} />}
                    title={memberName(member.userId)}
                    detail={`${open} ${open === 1 ? "task" : "tasks"}`}
                    alert={overdue ? `${overdue} late` : undefined}
                  />
                ))}
                {coverage.unassigned.open > 0 && (
                  <ListRow
                    left={<RowIcon name="people-outline" />}
                    title="Anyone"
                    detail={`${coverage.unassigned.open} ${coverage.unassigned.open === 1 ? "task" : "tasks"}`}
                    alert={coverage.unassigned.overdue ? `${coverage.unassigned.overdue} late` : undefined}
                  />
                )}
              </List>
            </MoreOptions>
          )}
        </>
      ) : activeTab === "completed" ? (
        todaysCompletions.length ? (
          <List>
            {todaysCompletions.slice(0, 20).map((completion) => (
              <ListRow
                key={completion.id}
                left={<RowIcon name="checkmark" />}
                title={taskMap.get(completion.taskId)?.title || "Care task"}
                detail={[
                  `${memberName(completion.completedBy)} · ${friendlyTime(completion.completedAt)}`,
                  completion.note,
                ]
                  .filter(Boolean)
                  .join("\n")}
              />
            ))}
          </List>
        ) : (
          <Empty title="Nothing done yet today." detail="Tasks show here when someone marks them done." />
        )
      ) : handoffs.length ? (
        <List>
          {handoffs.slice(0, 12).map((handoff) => {
            const taken = acknowledgementMap.get(handoff.id);
            const expanded = expandedHandoffId === handoff.id;
            return (
              <ListRow
                key={handoff.id}
                left={<Initial name={memberName(handoff.createdBy)} />}
                title={`From ${memberName(handoff.createdBy).replace(/^Me$/, "me")}${
                  handoff.handoffTo
                    ? ` to ${memberName(handoff.handoffTo).replace(/^Me$/, "me")}`
                    : ""
                }`}
                detail={`${friendlyDateTime(handoff.createdAt)} · ${handoff.shiftLabel}`}
                right={
                  handoff.requiresAcknowledgement ? (
                    <Tag tone={taken ? "good" : "warn"}>{taken ? "Taken over" : "Waiting"}</Tag>
                  ) : undefined
                }
                expanded={expanded}
                onPress={() => setExpandedHandoffId(expanded ? null : handoff.id)}
              >
                {Boolean(handoff.note) && (
                  <Text style={[S.body, { color: C.ink }]}>{handoff.note}</Text>
                )}
                {taken && (
                  <Txt>
                    {memberName(taken.acceptedBy).replace(/^Me$/, "You")} took over{" "}
                    {inSentence(friendlyDateTime(taken.acceptedAt))}.
                    {taken.note ? ` “${taken.note}”` : ""}
                  </Txt>
                )}
                <Txt>
                  {handoff.completedTaskSnapshot.length} done, {handoff.openTaskSnapshot.length} not done
                </Txt>
                {handoff.openTaskSnapshot.slice(0, 5).map((item, index) => (
                  <Txt key={String(item.id ?? index)}>
                    Not done: {String(item.title ?? "Care task")} ({String(item.assigneeName ?? "Anyone")})
                  </Txt>
                ))}
                {handoff.communicationSnapshot.slice(0, 3).map((item) => (
                  <Txt key={item.id}>Call or message: {item.summary}</Txt>
                ))}
                {handoff.coordinationSnapshot.slice(0, 3).map((item) => (
                  <Txt key={item.id}>To sort out: {item.title}</Txt>
                ))}
                {handoff.nextAppointmentSnapshot && (
                  <Txt>
                    Next visit: {handoff.nextAppointmentSnapshot.title},{" "}
                    {inSentence(friendlyDateTime(handoff.nextAppointmentSnapshot.startsAt))}
                  </Txt>
                )}
              </ListRow>
            );
          })}
        </List>
      ) : (
        <Empty title="No notes yet." detail="When a caregiver finishes, their note for the next person shows here." />
      )}

      {readOnly ? (
        <Txt>You can see today here. The caregivers make the changes.</Txt>
      ) : (
        <Button
          title="Write a note for the next caregiver"
          icon="create-outline"
          onPress={openHandoff}
        />
      )}
    </Page>
  );
}
