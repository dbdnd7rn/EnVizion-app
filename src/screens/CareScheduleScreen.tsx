import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import {
  availabilityStatusLabels,
  availabilityStatuses,
  cancelCareShift,
  createCareShift,
  createCaregiverAvailability,
  createCaregiverAvailabilityRule,
  deleteCaregiverAvailability,
  deleteCaregiverAvailabilityRule,
  loadCareSchedule,
  requestCareShiftSwap,
  respondToCareShiftSwap,
  type AvailabilityStatus,
  type CareShift,
  type CareShiftSwapRequest,
  type CaregiverAvailability,
  type CaregiverAvailabilityRule,
} from "../careSchedule";
import {
  shiftAvailabilityFit,
  uncoveredUpcomingTasks,
  upcomingScheduledShifts,
} from "../careScheduleHelpers";
import {
  currentCareTaskUserId,
  loadCareTasks,
  type CareTask,
} from "../careTasks";
import {
  loadCareTeam,
  type CareTeamMember,
  type CareTeamRoster,
} from "../careTeam";
import {
  detectedTimezone,
  localDateTimeToIso,
} from "../reminders";
import { supabase } from "../supabase";
import {
  endShiftAttendance,
  loadShiftAttendance,
  startShiftAttendance,
  type CareShiftAttendance,
} from "../shiftAttendance";
import {
  actualCoverageNow,
  attendanceDurationMinutes,
  attendanceForShift,
  shiftAttendanceState,
} from "../shiftAttendanceHelpers";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { confirmAction } from "../confirmAction";
import { useCare } from "../store";
import { doctorVisitTimeLabel } from "../doctorVisitDateTimeHelpers";
import {
  addDays,
  endDayFor,
  friendlyDateTime,
  friendlyDay,
  friendlyRange,
  friendlyTime,
  inSentence,
  localDay,
  nextHour,
} from "../friendlyDates";
import {
  Choices,
  DayField,
  EndDayField,
  FormPart,
  FormTitle,
  GroupTitle,
  Initial,
  LinkButton,
  List,
  ListRow,
  MoreOptions,
  PeopleChoices,
  PeriodFields,
  RowIcon,
  Segments,
  Side,
  Summary,
  Tag,
  TimeField,
  WeekStrip,
  WeekdayChoices,
} from "../components/CareKit";
import { Button, C, Card, Field, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

type WindowDraft = {
  caregiverId: string | null;
  status: AvailabilityStatus;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  note: string;
};

type RecurringRuleDraft = {
  caregiverId: string | null;
  status: AvailabilityStatus;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  timezone: string;
  effectiveFrom: string;
  effectiveUntil: string;
  note: string;
};

type ShiftDraft = {
  caregiverId: string | null;
  label: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  note: string;
};

const defaultShiftLabel = "Caregiver shift";

function defaultWindow() {
  const start = nextHour();
  const end = nextHour(new Date(Date.now() + 4 * 60 * 60_000));
  return {
    startDate: start.day,
    startTime: start.time,
    endDate: end.day,
    endTime: end.time,
  };
}

function blankWindow(caregiverId: string | null): WindowDraft {
  const value = defaultWindow();
  return {
    caregiverId,
    status: "available",
    ...value,
    note: "",
  };
}

function blankRecurringRule(caregiverId: string | null): RecurringRuleDraft {
  const today = localDay(new Date());
  return {
    caregiverId,
    status: "available",
    daysOfWeek: [1, 2, 3, 4, 5],
    startTime: "18:00",
    endTime: "22:00",
    timezone: detectedTimezone(),
    effectiveFrom: today,
    effectiveUntil: "",
    note: "",
  };
}

const recurringWeekdays = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 7, label: "Sun" },
] as const;

function recurringDaysLabel(days: number[]) {
  const normalized = [...new Set(days)].sort((a, b) => a - b);
  if (
    normalized.length === 5 &&
    normalized.every((day, index) => day === index + 1)
  ) {
    return "Mon–Fri";
  }
  if (
    normalized.length === 2 &&
    normalized[0] === 6 &&
    normalized[1] === 7
  ) {
    return "Weekends";
  }
  if (normalized.length === 7) return "Every day";
  return recurringWeekdays
    .filter((item) => normalized.includes(item.day))
    .map((item) => item.label)
    .join(", ");
}

function blankShift(caregiverId: string | null): ShiftDraft {
  const value = defaultWindow();
  return {
    caregiverId,
    label: defaultShiftLabel,
    ...value,
    note: "",
  };
}

const availabilityTone = {
  available: "good",
  preferred: "good",
  unavailable: "late",
} as const;

const swapStatusCopy: Record<CareShiftSwapRequest["status"], string> = {
  open: "Waiting",
  accepted: "Yes",
  declined: "No",
  cancelled: "Taken back",
};

function attendanceCopy(state: ReturnType<typeof shiftAttendanceState>) {
  if (state === "active" || state === "active_late") {
    return { text: "Here now", tone: "good" } as const;
  }
  if (state === "completed") return { text: "Finished", tone: "plain" } as const;
  return null;
}

function lengthOf(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return [
    hours ? `${hours} ${hours === 1 ? "hour" : "hours"}` : "",
    rest || !hours ? `${rest} min` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** A shift that began before today is listed under today. */
function firstDay(shift: CareShift) {
  const start = localDay(new Date(shift.startsAt));
  const today = localDay(new Date());
  return start < today ? today : start;
}

function isOnDay(shift: CareShift, day: string) {
  const lastMoment = new Date(new Date(shift.endsAt).getTime() - 1);
  return localDay(new Date(shift.startsAt)) <= day && localDay(lastMoment) >= day;
}

export function CareScheduleScreen() {
  const n = useNav();
  const { state } = useCare();
  const careRecipientId = state.careRecipientId;
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";
  const owner = state.accessRole === "owner";

  const [availability, setAvailability] = useState<CaregiverAvailability[]>([]);
  const [recurringAvailability, setRecurringAvailability] = useState<
    CaregiverAvailabilityRule[]
  >([]);
  const [shifts, setShifts] = useState<CareShift[]>([]);
  const [swaps, setSwaps] = useState<CareShiftSwapRequest[]>([]);
  const [tasks, setTasks] = useState<CareTask[]>([]);
  const [attendance, setAttendance] = useState<CareShiftAttendance[]>([]);
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [view, setView] = useState<"shifts" | "times" | "swaps">("shifts");
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [openShiftId, setOpenShiftId] = useState<string | null>(null);
  const [openTimeId, setOpenTimeId] = useState<string | null>(null);
  const [gapsOpen, setGapsOpen] = useState(false);
  const [timesForm, setTimesForm] = useState<"weekly" | "once" | null>(null);
  const [shiftFormOpen, setShiftFormOpen] = useState(false);
  const [availabilityDraft, setAvailabilityDraft] =
    useState<WindowDraft>(blankWindow(null));
  const [recurringDraft, setRecurringDraft] =
    useState<RecurringRuleDraft>(blankRecurringRule(null));
  const [shiftDraft, setShiftDraft] = useState<ShiftDraft>(blankShift(null));

  const [swapShift, setSwapShift] = useState<CareShift | null>(null);
  const [swapTo, setSwapTo] = useState<string | null>(null);
  const [swapMessage, setSwapMessage] = useState("");
  const [checkoutAttendance, setCheckoutAttendance] =
    useState<CareShiftAttendance | null>(null);
  const [checkoutNote, setCheckoutNote] = useState("");

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const userId = await currentCareTaskUserId();
      const [schedule, team, taskRows, attendanceRows] = await Promise.all([
        loadCareSchedule(careRecipientId),
        loadCareTeam(careRecipientId),
        loadCareTasks(careRecipientId),
        loadShiftAttendance(careRecipientId),
      ]);

      setCurrentUserId(userId);
      setAvailability(schedule.availability);
      setRecurringAvailability(schedule.recurringAvailability);
      setShifts(schedule.shifts);
      setSwaps(schedule.swaps);
      setAttendance(attendanceRows);
      setRoster(team);

      const defaultCaregiver =
        state.accessRole === "owner"
          ? team.members.find(
              (member) =>
                member.status === "active" &&
                (member.role === "owner" || member.role === "caregiver"),
            )?.userId ?? userId
          : userId;

      setAvailabilityDraft((draft) =>
        draft.caregiverId
          ? draft
          : { ...draft, caregiverId: defaultCaregiver },
      );
      setRecurringDraft((draft) =>
        draft.caregiverId
          ? draft
          : { ...draft, caregiverId: defaultCaregiver },
      );
      setShiftDraft((draft) =>
        draft.caregiverId
          ? draft
          : { ...draft, caregiverId: defaultCaregiver },
      );
      setTasks(taskRows);
      markLoaded();
    } catch {
      markFailed();
    } finally {
      setLoading(false);
    }
  }, [careRecipientId, state.accessRole, markFailed, markLoaded]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!careRecipientId) return;

    const channel = supabase
      .channel(`care-schedule:${careRecipientId}`)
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
          table: "caregiver_availability_rules",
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
          table: "care_shift_swap_requests",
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
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [careRecipientId, refresh]);

  const members = useMemo(() => {
    const active =
      roster?.members.filter(
        (member) =>
          member.status === "active" &&
          (member.role === "owner" || member.role === "caregiver"),
      ) ?? [];

    if (
      currentUserId &&
      state.accessRole !== "viewer" &&
        state.accessRole !== "patient" &&
      !active.some((member) => member.userId === currentUserId)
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
        ...active,
      ];
    }

    return active;
  }, [currentUserId, roster, state.accessRole, state.name]);

  const memberMap = useMemo(
    () => new Map((roster?.members ?? members).map((item) => [item.userId, item])),
    [members, roster],
  );

  const shiftMap = useMemo(
    () => new Map(shifts.map((shift) => [shift.id, shift])),
    [shifts],
  );

  const upcomingShifts = useMemo(
    () => upcomingScheduledShifts(shifts),
    [shifts],
  );

  const actualCoverage = useMemo(
    () => actualCoverageNow(shifts, attendance),
    [attendance, shifts],
  );

  const coverageGaps = useMemo(
    () => uncoveredUpcomingTasks(tasks, shifts),
    [shifts, tasks],
  );

  const futureAvailability = useMemo(
    () =>
      availability
        .filter((item) => new Date(item.endsAt).getTime() >= Date.now())
        .sort(
          (a, b) =>
            new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
        ),
    [availability],
  );

  function memberName(userId: string | null) {
    if (!userId) return "Caregiver";
    const member = memberMap.get(userId);
    if (!member) return "Caregiver";
    return member.isCurrentUser ? "Me" : member.displayName || "Caregiver";
  }

  function editableCaregivers() {
    if (owner) return members;
    return members.filter((member) => member.userId === currentUserId);
  }

  function parseWindow(
    startDate: string,
    startTime: string,
    endDate: string,
    endTime: string,
  ) {
    const timezone = detectedTimezone();
    const startsAt = localDateTimeToIso(startDate, startTime);
    const endsAt = localDateTimeToIso(endDate, endTime);
    if (!startsAt || !endsAt) {
      throw new Error("That time does not exist on that day. Choose another time.");
    }
    if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      throw new Error("The end time must be after the start time.");
    }
    return { startsAt, endsAt, timezone };
  }

  async function saveAvailability() {
    if (!careRecipientId || readOnly || !availabilityDraft.caregiverId) return;

    setBusy("availability");
    setMessage("");
    try {
      const parsed = parseWindow(
        availabilityDraft.startDate,
        availabilityDraft.startTime,
        availabilityDraft.endDate,
        availabilityDraft.endTime,
      );
      await createCaregiverAvailability({
        careRecipientId,
        caregiverId: availabilityDraft.caregiverId,
        startsAt: parsed.startsAt,
        endsAt: parsed.endsAt,
        status: availabilityDraft.status,
        note: availabilityDraft.note,
      });
      setTimesForm(null);
      setAvailabilityDraft(blankWindow(currentUserId));
      await refresh();
      setMessage("Time saved.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not save this time.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function saveRecurringAvailability() {
    if (!careRecipientId || readOnly || !recurringDraft.caregiverId) return;

    setBusy("recurring-availability");
    setMessage("");
    try {
      const days = [...new Set(recurringDraft.daysOfWeek)].sort(
        (a, b) => a - b,
      );
      if (!days.length) {
        throw new Error("Choose at least one day.");
      }

      const timeAnchor = "2026-01-15";
      const startCheck = localDateTimeToIso(timeAnchor, recurringDraft.startTime);
      const endCheck = localDateTimeToIso(timeAnchor, recurringDraft.endTime);
      if (!startCheck || !endCheck) {
        throw new Error("Choose a start and an end time.");
      }
      if (recurringDraft.startTime === recurringDraft.endTime) {
        throw new Error("The start and end cannot be the same time.");
      }

      const fromCheck = localDateTimeToIso(
        recurringDraft.effectiveFrom,
        "12:00",
      );
      if (!fromCheck) {
        throw new Error("Choose the first day.");
      }

      if (recurringDraft.effectiveUntil) {
        const untilCheck = localDateTimeToIso(
          recurringDraft.effectiveUntil,
          "12:00",
        );
        if (!untilCheck) {
          throw new Error("Choose the last day again.");
        }
        if (
          new Date(untilCheck).getTime() < new Date(fromCheck).getTime()
        ) {
          throw new Error("The last day cannot be before the first day.");
        }
      }

      await createCaregiverAvailabilityRule({
        careRecipientId,
        caregiverId: recurringDraft.caregiverId,
        daysOfWeek: days,
        startLocalTime: recurringDraft.startTime,
        endLocalTime: recurringDraft.endTime,
        timezone: recurringDraft.timezone.trim() || detectedTimezone(),
        status: recurringDraft.status,
        effectiveFrom: recurringDraft.effectiveFrom,
        effectiveUntil: recurringDraft.effectiveUntil.trim() || null,
        note: recurringDraft.note,
      });

      setTimesForm(null);
      setRecurringDraft(blankRecurringRule(currentUserId));
      await refresh();
      setMessage("Time saved. It repeats every week.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save this time.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function removeRecurringAvailability(
    rule: CaregiverAvailabilityRule,
  ) {
    if (!careRecipientId || readOnly || busy) return;
    const confirmed = await confirmAction({
      title: "Remove this weekly time?",
      message: `This time for ${memberName(rule.caregiverId).replace(/^Me$/, "you")} will be removed from every week. Shifts already scheduled will stay.`,
      confirmLabel: "Yes, remove it",
      cancelLabel: "Keep it",
    });
    if (!confirmed) return;
    setBusy(`recurring:${rule.id}`);
    setMessage("");
    try {
      await deleteCaregiverAvailabilityRule(careRecipientId, rule.id);
      await refresh();
      setMessage("Time removed.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not remove that time.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function saveShift() {
    if (!careRecipientId || readOnly || !shiftDraft.caregiverId) return;

    setBusy("shift");
    setMessage("");
    try {
      const parsed = parseWindow(
        shiftDraft.startDate,
        shiftDraft.startTime,
        shiftDraft.endDate,
        shiftDraft.endTime,
      );
      await createCareShift({
        careRecipientId,
        caregiverId: shiftDraft.caregiverId,
        label: shiftDraft.label,
        startsAt: parsed.startsAt,
        endsAt: parsed.endsAt,
        note: shiftDraft.note,
      });
      setShiftFormOpen(false);
      setShiftDraft(blankShift(currentUserId));
      await refresh();
      setMessage("Shift added.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not add the shift.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function removeAvailability(item: CaregiverAvailability) {
    if (!careRecipientId || readOnly || busy) return;
    const confirmed = await confirmAction({
      title: "Remove this time?",
      message: `This time for ${memberName(item.caregiverId).replace(/^Me$/, "you")} will be removed. Shifts already scheduled will stay.`,
      confirmLabel: "Yes, remove it",
      cancelLabel: "Keep it",
    });
    if (!confirmed) return;
    setBusy(item.id);
    setMessage("");
    try {
      await deleteCaregiverAvailability(careRecipientId, item.id);
      await refresh();
      setMessage("Time removed.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not remove that time.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function cancelShift(shift: CareShift) {
    if (!careRecipientId || readOnly || busy) return;
    const confirmed = await confirmAction({
      title: "Cancel this shift?",
      message: `${memberName(shift.caregiverId).replace(/^Me$/, "You")} will no longer be on the schedule for ${new Date(shift.startsAt).toLocaleString([], { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. Someone else may need to cover that time.`,
      confirmLabel: "Yes, cancel the shift",
      cancelLabel: "Keep the shift",
    });
    if (!confirmed) return;
    setBusy(shift.id);
    setMessage("");
    try {
      await cancelCareShift(careRecipientId, shift.id);
      await refresh();
      setMessage("Shift cancelled.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not cancel that shift.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function startShift(shift: CareShift) {
    if (!careRecipientId || busy || shift.caregiverId !== currentUserId) return;
    setBusy(`checkin:${shift.id}`);
    setMessage("");
    try {
      const row = await startShiftAttendance({
        careRecipientId,
        shiftId: shift.id,
        note: "",
      });
      await refresh();
      setMessage(
        row.lateMinutes > 0
          ? `You are checked in, ${lengthOf(row.lateMinutes)} after the start time.`
          : "You are checked in. Your shift has started.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not start this shift.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function endShift() {
    if (!careRecipientId || !checkoutAttendance || busy) return;
    setBusy(`checkout:${checkoutAttendance.id}`);
    setMessage("");
    try {
      await endShiftAttendance({
        careRecipientId,
        attendanceId: checkoutAttendance.id,
        note: checkoutNote,
      });
      setCheckoutAttendance(null);
      setCheckoutNote("");
      await refresh();
      setMessage(
        "Your shift has ended. Your note is ready for the next caregiver.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not end this shift.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function submitSwap() {
    if (!careRecipientId || !swapShift || !swapTo || busy) return;
    setBusy("swap");
    setMessage("");
    try {
      await requestCareShiftSwap({
        careRecipientId,
        shiftId: swapShift.id,
        requestedTo: swapTo,
        message: swapMessage,
      });
      setSwapShift(null);
      setSwapTo(null);
      setSwapMessage("");
      await refresh();
      setMessage("Your request was sent.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not send your request.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function respond(
    swap: CareShiftSwapRequest,
    status: "accepted" | "declined" | "cancelled",
  ) {
    if (!careRecipientId || busy) return;
    setBusy(swap.id);
    setMessage("");
    try {
      await respondToCareShiftSwap(careRecipientId, swap.id, status, "");
      await refresh();
      setMessage(
        status === "accepted"
          ? "Thank you. The shift is now yours."
          : status === "declined"
            ? "Okay. You said no to this shift."
            : "You took back your request.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save your answer.",
      );
    } finally {
      setBusy(null);
    }
  }

  if (!careRecipientId) {
    return (
      <Page>
        <Summary
          title="Choose who you care for first"
          detail="The schedule belongs to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="the schedule"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  const people = editableCaregivers().map((member) => ({
    id: member.userId,
    name: memberName(member.userId),
  }));
  const whoPicker = (
    value: string | null,
    onChange: (caregiverId: string | null) => void,
  ) =>
    people.length > 1 && (
      <FormPart title="Who?">
        <PeopleChoices
          people={people}
          value={value}
          disabled={Boolean(busy)}
          onChange={onChange}
        />
      </FormPart>
    );

  if (shiftFormOpen && !readOnly) {
    return (
      <Page resetKey="shift" notice={message} onDismissNotice={() => setMessage("")}>
        <FormTitle title="Add a shift" onClose={() => setShiftFormOpen(false)} />
        {whoPicker(shiftDraft.caregiverId, (caregiverId) =>
          setShiftDraft((draft) => ({ ...draft, caregiverId })),
        )}
        <PeriodFields
          value={shiftDraft}
          onChange={(period) =>
            setShiftDraft((draft) => ({ ...draft, ...period }))
          }
        />
        <MoreOptions title="Add notes or more details">
          <Field
            label="Notes for this shift"
            value={shiftDraft.note}
            onChange={(value) =>
              setShiftDraft((draft) => ({ ...draft, note: value.slice(0, 2000) }))
            }
            multiline
          />
          <Field
            label="Name of the shift"
            value={shiftDraft.label}
            onChange={(label) => setShiftDraft((draft) => ({ ...draft, label }))}
          />
          <EndDayField
            value={shiftDraft}
            onChange={(period) =>
              setShiftDraft((draft) => ({ ...draft, ...period }))
            }
          />
        </MoreOptions>
        <Button
          title={busy === "shift" ? "Saving…" : "Save shift"}
          disabled={busy === "shift" || !shiftDraft.caregiverId}
          onPress={() => void saveShift()}
        />
      </Page>
    );
  }

  if (timesForm && !readOnly) {
    const weekly = timesForm === "weekly";
    const saving = busy === "availability" || busy === "recurring-availability";
    const caregiverId = weekly
      ? recurringDraft.caregiverId
      : availabilityDraft.caregiverId;
    return (
      <Page resetKey="times" notice={message} onDismissNotice={() => setMessage("")}>
        <FormTitle title="Add a time" onClose={() => setTimesForm(null)} />
        <Segments
          options={[
            { value: "weekly", label: "Every week" },
            { value: "once", label: "Just once" },
          ]}
          value={timesForm}
          onChange={setTimesForm}
        />
        {whoPicker(caregiverId, (id) => {
          setRecurringDraft((draft) => ({ ...draft, caregiverId: id }));
          setAvailabilityDraft((draft) => ({ ...draft, caregiverId: id }));
        })}
        <FormPart title="Can they help at this time?">
          <Choices
            options={availabilityStatuses.map((status) => ({
              value: status,
              label: availabilityStatusLabels[status],
            }))}
            value={weekly ? recurringDraft.status : availabilityDraft.status}
            onChange={(status) => {
              setRecurringDraft((draft) => ({ ...draft, status }));
              setAvailabilityDraft((draft) => ({ ...draft, status }));
            }}
          />
        </FormPart>
        {weekly ? (
          <>
            <FormPart title="Which days?">
              <WeekdayChoices
                value={recurringDraft.daysOfWeek}
                onChange={(daysOfWeek) =>
                  setRecurringDraft((draft) => ({ ...draft, daysOfWeek }))
                }
              />
            </FormPart>
            <FormPart title="What time?">
              <Side>
                <TimeField
                  label="From"
                  value={recurringDraft.startTime}
                  onChange={(startTime) =>
                    setRecurringDraft((draft) => ({ ...draft, startTime }))
                  }
                />
                <TimeField
                  label="Until"
                  value={recurringDraft.endTime}
                  onChange={(endTime) =>
                    setRecurringDraft((draft) => ({ ...draft, endTime }))
                  }
                />
              </Side>
              {recurringDraft.endTime < recurringDraft.startTime && (
                <Txt>This ends the next day.</Txt>
              )}
            </FormPart>
            <MoreOptions title="Add notes or more details">
              <Field
                label="Notes"
                value={recurringDraft.note}
                onChange={(value) =>
                  setRecurringDraft((draft) => ({
                    ...draft,
                    note: value.slice(0, 1000),
                  }))
                }
                multiline
              />
              <FormPart title="From which day, and until when?">
                <Side>
                  <DayField
                    label="First day"
                    value={recurringDraft.effectiveFrom}
                    onChange={(effectiveFrom) =>
                      setRecurringDraft((draft) => ({ ...draft, effectiveFrom }))
                    }
                  />
                  <DayField
                    label="Last day"
                    emptyLabel="No end"
                    value={recurringDraft.effectiveUntil}
                    onChange={(effectiveUntil) =>
                      setRecurringDraft((draft) => ({ ...draft, effectiveUntil }))
                    }
                  />
                </Side>
                {Boolean(recurringDraft.effectiveUntil) && (
                  <LinkButton
                    title="Remove the last day"
                    onPress={() =>
                      setRecurringDraft((draft) => ({
                        ...draft,
                        effectiveUntil: "",
                      }))
                    }
                  />
                )}
              </FormPart>
            </MoreOptions>
          </>
        ) : (
          <>
            <PeriodFields
              value={availabilityDraft}
              onChange={(period) =>
                setAvailabilityDraft((draft) => ({ ...draft, ...period }))
              }
            />
            <MoreOptions title="Add notes or more details">
              <Field
                label="Notes"
                value={availabilityDraft.note}
                onChange={(value) =>
                  setAvailabilityDraft((draft) => ({
                    ...draft,
                    note: value.slice(0, 1000),
                  }))
                }
                multiline
              />
              <EndDayField
                value={availabilityDraft}
                onChange={(period) =>
                  setAvailabilityDraft((draft) => ({ ...draft, ...period }))
                }
              />
            </MoreOptions>
          </>
        )}
        <Button
          title={saving ? "Saving…" : "Save"}
          disabled={
            saving ||
            !caregiverId ||
            (weekly && !recurringDraft.daysOfWeek.length)
          }
          onPress={() =>
            void (weekly ? saveRecurringAvailability() : saveAvailability())
          }
        />
      </Page>
    );
  }

  const today = localDay(new Date());
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = addDays(today, index);
    return { day, shifts: upcomingShifts.filter((shift) => isOnDay(shift, day)) };
  });
  const shiftGroups = (pickedDay
    ? week.filter((item) => item.day === pickedDay)
    : [...new Set(upcomingShifts.map(firstDay))].map((day) => ({
        day,
        shifts: upcomingShifts.filter((shift) => firstDay(shift) === day),
      }))
  ).filter((item) => item.shifts.length);

  const names = (rows: CareShift[]) =>
    rows.map((shift) => memberName(shift.caregiverId).replace(/^Me$/, "You"));
  const here = names(actualCoverage.checkedInNow);
  const expected = names(actualCoverage.missingCheckIn);
  const nowTitle = here.length
    ? `${here.join(" and ")} ${here.length > 1 || here[0] === "You" ? "are" : "is"} on shift now`
    : expected.length
      ? `${expected.join(" and ")} should be on shift now`
      : "No one is on shift now";
  const openSwaps = swaps.filter((swap) => swap.status === "open");
  const oldSwaps = swaps.filter((swap) => swap.status !== "open").slice(0, 20);
  const swapsForMe = openSwaps.filter(
    (swap) => swap.requestedTo === currentUserId,
  ).length;

  function openShiftForm(day?: string) {
    setMessage("");
    if (day) {
      setShiftDraft((draft) => ({
        ...draft,
        startDate: day,
        endDate: endDayFor(day, draft.startTime, draft.endTime),
      }));
    }
    setShiftFormOpen(true);
  }

  function shiftRow(shift: CareShift) {
    const fit = shiftAvailabilityFit(shift, availability, recurringAvailability);
    const item = attendanceForShift(shift.id, attendance);
    const attendanceState = shiftAttendanceState(shift, item);
    const mine = shift.caregiverId === currentUserId;
    const canManage = !readOnly && (owner || mine);
    const canSwap =
      !item && mine && members.some((member) => member.userId !== currentUserId);
    const canStart =
      !item &&
      mine &&
      (attendanceState === "ready" || attendanceState === "late_no_checkin");
    const canEnd = item?.status === "active" && item.caregiverId === currentUserId;
    const ending = canEnd && checkoutAttendance?.shiftId === shift.id;
    const swapping = canSwap && swapShift?.id === shift.id;
    const status = attendanceCopy(attendanceState);

    return (
      <ListRow
        key={shift.id}
        left={<Initial name={memberName(shift.caregiverId)} />}
        title={memberName(shift.caregiverId)}
        detail={friendlyRange(shift.startsAt, shift.endsAt)}
        alert={
          attendanceState === "late_no_checkin"
            ? mine
              ? "You have not checked in yet"
              : "Has not checked in yet"
            : fit === "conflict"
              ? mine
                ? "You said you cannot help at this time"
                : "Said they cannot help at this time"
              : undefined
        }
        right={status ? <Tag tone={status.tone}>{status.text}</Tag> : undefined}
        expanded={openShiftId === shift.id || canStart || canEnd}
        onPress={() => {
          setSwapShift(null);
          setCheckoutAttendance(null);
          setOpenShiftId(openShiftId === shift.id ? null : shift.id);
        }}
      >
        {ending && item ? (
          <>
            <Field
              label="What should the next caregiver know?"
              value={checkoutNote}
              onChange={(value) => setCheckoutNote(value.slice(0, 2000))}
              multiline
            />
            <Button
              title={busy === `checkout:${item.id}` ? "Ending…" : "End my shift"}
              disabled={Boolean(busy)}
              onPress={() => void endShift()}
            />
            <LinkButton
              title="Not yet"
              disabled={Boolean(busy)}
              onPress={() => setCheckoutAttendance(null)}
            />
          </>
        ) : swapping ? (
          <>
            <FormPart title="Who should take it?">
              <PeopleChoices
                people={members
                  .filter((member) => member.userId !== currentUserId)
                  .map((member) => ({
                    id: member.userId,
                    name: memberName(member.userId),
                  }))}
                value={swapTo}
                disabled={busy === "swap"}
                onChange={setSwapTo}
              />
            </FormPart>
            <Field
              label="Add a message if you want to"
              value={swapMessage}
              onChange={(value) => setSwapMessage(value.slice(0, 1200))}
              multiline
            />
            <Button
              title={busy === "swap" ? "Sending…" : "Ask them"}
              disabled={busy === "swap" || !swapTo}
              onPress={() => void submitSwap()}
            />
            <LinkButton
              title="Go back"
              disabled={busy === "swap"}
              onPress={() => setSwapShift(null)}
            />
          </>
        ) : (
          <>
            {canStart && (
              <Button
                title={busy === `checkin:${shift.id}` ? "Starting…" : "I’m here, start my shift"}
                icon="checkmark"
                disabled={Boolean(busy)}
                onPress={() => void startShift(shift)}
              />
            )}
            {canEnd && item && (
              <Button
                title="End my shift"
                icon="log-out-outline"
                disabled={Boolean(busy)}
                onPress={() => {
                  setCheckoutAttendance(item);
                  setCheckoutNote("");
                }}
              />
            )}
            {shift.label !== defaultShiftLabel && (
              <Text style={S.h3}>{shift.label}</Text>
            )}
            {Boolean(shift.note) && (
              <Text style={[S.body, { color: C.ink }]}>{shift.note}</Text>
            )}
            <Txt>
              {item
                ? `Arrived ${friendlyDateTime(item.checkedInAt)}${
                    item.lateMinutes ? `, ${lengthOf(item.lateMinutes)} late` : ""
                  }${item.checkedOutAt ? `. Left ${friendlyDateTime(item.checkedOutAt)}` : ""}`
                : fit === "conflict"
                  ? "Choose another person or another time for this shift."
                  : fit === "unspecified"
                    ? `${mine ? "You have" : "They have"} not said if this is a free time.`
                    : `${mine ? "You" : "They"} said this is a free time.`}
            </Txt>
            {canManage && !item && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {canSwap && (
                  <LinkButton
                    title="Ask someone to take it"
                    icon="swap-horizontal-outline"
                    disabled={Boolean(busy)}
                    onPress={() => {
                      setSwapShift(shift);
                      setSwapTo(null);
                      setSwapMessage("");
                    }}
                  />
                )}
                <LinkButton
                  title={busy === shift.id ? "Cancelling…" : "Cancel shift"}
                  tone="late"
                  disabled={Boolean(busy)}
                  onPress={() => void cancelShift(shift)}
                />
              </View>
            )}
          </>
        )}
      </ListRow>
    );
  }

  function swapRow(swap: CareShiftSwapRequest) {
    const shift = shiftMap.get(swap.shiftId);
    const incoming = swap.status === "open" && swap.requestedTo === currentUserId;
    const outgoing = swap.status === "open" && swap.requestedBy === currentUserId;
    return (
      <ListRow
        key={swap.id}
        left={<Initial name={memberName(swap.requestedBy)} />}
        title={
          incoming
            ? `${memberName(swap.requestedBy)} asks you to take a shift`
            : `${memberName(swap.requestedBy)} asked ${memberName(swap.requestedTo).replace(/^Me$/, "you")}`
        }
        detail={
          shift
            ? `${friendlyDay(localDay(new Date(shift.startsAt)))}, ${friendlyRange(shift.startsAt, shift.endsAt)}`
            : undefined
        }
        right={
          swap.status === "open" ? undefined : (
            <Tag tone={swap.status === "accepted" ? "good" : "plain"}>
              {swapStatusCopy[swap.status]}
            </Tag>
          )
        }
      >
        {swap.message || incoming || outgoing ? (
          <>
            {Boolean(swap.message) && (
              <Text style={[S.body, { color: C.ink }]}>“{swap.message}”</Text>
            )}
            {incoming && (
              <View style={{ flexDirection: "row", gap: 9 }}>
                <View style={{ flex: 1 }}>
                  <Button
                    title={busy === swap.id ? "Saving…" : "Yes, I will"}
                    disabled={Boolean(busy)}
                    onPress={() => void respond(swap, "accepted")}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    title="I can’t"
                    secondary
                    disabled={Boolean(busy)}
                    onPress={() => void respond(swap, "declined")}
                  />
                </View>
              </View>
            )}
            {outgoing && (
              <View style={{ flexDirection: "row" }}>
                <LinkButton
                  title={busy === swap.id ? "Saving…" : "Take back my request"}
                  tone="late"
                  disabled={Boolean(busy)}
                  onPress={() => void respond(swap, "cancelled")}
                />
              </View>
            )}
          </>
        ) : null}
      </ListRow>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={
          loading && !shifts.length
            ? "Schedule"
            : nowTitle
        }
        alert={
          !expected.length
            ? undefined
            : expected.length === 1
              ? `${expected[0]} ${expected[0] === "You" ? "have" : "has"} not checked in yet`
              : `Not checked in yet: ${expected.join(", ")}`
        }
        detail={state.careRecipientName ? `Caring for ${state.careRecipientName}` : undefined}
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {readOnly && (
        <Txt>You can see the schedule here. The caregivers make the changes.</Txt>
      )}

      <Segments
        options={[
          { value: "shifts", label: "Shifts" },
          { value: "times", label: "Free times" },
          { value: "swaps", label: swapsForMe ? `Swaps (${swapsForMe})` : "Swaps" },
        ]}
        value={view}
        onChange={setView}
      />

      {loading && !shifts.length && !roster ? (
        <Card>
          <ActivityIndicator color={C.purple} />
          <Txt>Getting the schedule…</Txt>
        </Card>
      ) : view === "shifts" ? (
        <>
          <WeekStrip
            days={week.map((item) => ({
              day: item.day,
              planned: item.shifts.length > 0,
            }))}
            value={pickedDay}
            onChange={setPickedDay}
          />
          {!readOnly && (
            <Button
              title={pickedDay ? `Add a shift for ${inSentence(friendlyDay(pickedDay))}` : "Add a shift"}
              icon="add"
              onPress={() => openShiftForm(pickedDay ?? undefined)}
            />
          )}
          {shiftGroups.length ? (
            shiftGroups.map((group) => (
              <React.Fragment key={group.day}>
                <GroupTitle>{friendlyDay(group.day)}</GroupTitle>
                <List>{group.shifts.map(shiftRow)}</List>
              </React.Fragment>
            ))
          ) : (
            <Card>
              <Text style={S.h3}>
                {pickedDay
                  ? `No one is planned for ${inSentence(friendlyDay(pickedDay))}.`
                  : "No shifts in the next 7 days."}
              </Text>
              <Txt>
                {readOnly
                  ? "Shifts will show here when a caregiver adds them."
                  : "Add a shift so everyone knows who is coming."}
              </Txt>
            </Card>
          )}

          {coverageGaps.length > 0 && (
            <List tone="late">
              <ListRow
                left={<RowIcon name="alert-circle-outline" />}
                title={
                  coverageGaps.length === 1
                    ? "1 task has no one there to do it"
                    : `${coverageGaps.length} tasks have no one there to do them`
                }
                detail="In the next 7 days"
                expanded={gapsOpen}
                onPress={() => setGapsOpen((value) => !value)}
              >
                {coverageGaps.slice(0, 12).map((task) => (
                  <View key={task.id}>
                    <Text style={S.h3}>{task.title}</Text>
                    <Txt>
                      {friendlyDateTime(task.dueAt)}
                      {task.assignedTo ? ` · ${memberName(task.assignedTo)}` : ""}
                    </Txt>
                  </View>
                ))}
              </ListRow>
            </List>
          )}

          <MoreOptions title="Past shifts">
            {attendance.length ? (
              <List>
                {attendance.slice(0, 20).map((item) => (
                  <ListRow
                    key={item.id}
                    left={<Initial name={memberName(item.caregiverId)} />}
                    title={memberName(item.caregiverId)}
                    detail={`${friendlyDay(localDay(new Date(item.checkedInAt)))}, ${
                      item.checkedOutAt
                        ? friendlyRange(item.checkedInAt, item.checkedOutAt)
                        : `since ${friendlyTime(item.checkedInAt)}`
                    }`}
                    right={
                      item.lateMinutes ? (
                        <Tag tone="warn">{lengthOf(item.lateMinutes)} late</Tag>
                      ) : undefined
                    }
                  >
                    <Txt>
                      {lengthOf(attendanceDurationMinutes(item))} in total.
                      {item.checkOutNote ? ` “${item.checkOutNote}”` : ""}
                    </Txt>
                  </ListRow>
                ))}
              </List>
            ) : (
              <Txt>When someone starts and ends a shift, it will show here.</Txt>
            )}
          </MoreOptions>
        </>
      ) : view === "times" ? (
        <>
          <Txt>Times people said they can or cannot help.</Txt>
          {!readOnly && (
            <Button
              title="Add a time"
              icon="add"
              onPress={() => {
                setMessage("");
                setTimesForm("weekly");
              }}
            />
          )}
          {recurringAvailability.length > 0 && (
            <>
              <GroupTitle>Every week</GroupTitle>
              <List>
                {recurringAvailability.map((rule) => (
                  <ListRow
                    key={rule.id}
                    left={<Initial name={memberName(rule.caregiverId)} />}
                    title={memberName(rule.caregiverId)}
                    detail={`${recurringDaysLabel(rule.daysOfWeek)}, ${doctorVisitTimeLabel(rule.startLocalTime.slice(0, 5))} to ${doctorVisitTimeLabel(rule.endLocalTime.slice(0, 5))}${rule.endLocalTime < rule.startLocalTime ? " next day" : ""}`}
                    right={<Tag tone={availabilityTone[rule.status]}>{availabilityStatusLabels[rule.status]}</Tag>}
                    expanded={openTimeId === rule.id}
                    onPress={() => setOpenTimeId(openTimeId === rule.id ? null : rule.id)}
                  >
                    <Txt>
                      {rule.effectiveUntil
                        ? `From ${friendlyDay(rule.effectiveFrom)} until ${friendlyDay(rule.effectiveUntil)}`
                        : `Since ${friendlyDay(rule.effectiveFrom)}, with no end`}
                      {rule.timezone !== detectedTimezone() ? `. These times are for ${rule.timezone.replace(/^.*\//, "").replace(/_/g, " ")}` : ""}
                    </Txt>
                    {Boolean(rule.note) && (
                      <Text style={[S.body, { color: C.ink }]}>{rule.note}</Text>
                    )}
                    {!readOnly && (owner || rule.caregiverId === currentUserId) && (
                      <View style={{ flexDirection: "row" }}>
                        <LinkButton
                          title={busy === `recurring:${rule.id}` ? "Removing…" : "Remove"}
                          tone="late"
                          disabled={Boolean(busy)}
                          onPress={() => void removeRecurringAvailability(rule)}
                        />
                      </View>
                    )}
                  </ListRow>
                ))}
              </List>
            </>
          )}
          {futureAvailability.length > 0 && (
            <>
              <GroupTitle>Just once</GroupTitle>
              <List>
                {futureAvailability.slice(0, 30).map((item) => (
                  <ListRow
                    key={item.id}
                    left={<Initial name={memberName(item.caregiverId)} />}
                    title={memberName(item.caregiverId)}
                    detail={`${friendlyDay(localDay(new Date(item.startsAt)))}, ${friendlyRange(item.startsAt, item.endsAt)}`}
                    right={<Tag tone={availabilityTone[item.status]}>{availabilityStatusLabels[item.status]}</Tag>}
                    expanded={openTimeId === item.id}
                    onPress={() => setOpenTimeId(openTimeId === item.id ? null : item.id)}
                  >
                    <Text style={[S.body, { color: C.ink }]}>{item.note || "No notes."}</Text>
                    {!readOnly && (owner || item.caregiverId === currentUserId) && (
                      <View style={{ flexDirection: "row" }}>
                        <LinkButton
                          title={busy === item.id ? "Removing…" : "Remove"}
                          tone="late"
                          disabled={Boolean(busy)}
                          onPress={() => void removeAvailability(item)}
                        />
                      </View>
                    )}
                  </ListRow>
                ))}
              </List>
            </>
          )}
          {!recurringAvailability.length && !futureAvailability.length && (
            <Card>
              <Text style={S.h3}>No free times yet.</Text>
              <Txt>
                When people add the times they can help, it is easier to choose
                who takes a shift.
              </Txt>
            </Card>
          )}
        </>
      ) : (
        <>
          {openSwaps.length ? (
            <List>{openSwaps.map(swapRow)}</List>
          ) : (
            <Card>
              <Text style={S.h3}>No one is asking to swap.</Text>
              <Txt>
                To ask someone to take your shift, open the shift and tap “Ask
                someone to take it”.
              </Txt>
            </Card>
          )}
          {oldSwaps.length > 0 && (
            <>
              <GroupTitle>Before</GroupTitle>
              <List>{oldSwaps.map(swapRow)}</List>
            </>
          )}
        </>
      )}

      <MoreOptions title="More planning tools">
        <List>
          <ListRow left={<RowIcon name="people-outline" />} title="Today’s shifts" detail="Who is here and what is next" onPress={() => n.navigate("CareShiftBoard")} />
          <ListRow left={<RowIcon name="megaphone-outline" />} title="Ask for help with a shift" detail="Send a request to the care team" onPress={() => n.navigate("CareCoverageRequests")} />
          <ListRow left={<RowIcon name="repeat-outline" />} title="Times that always need someone" detail="Such as every night" onPress={() => n.navigate("CareCoverageRequirements")} />
          <ListRow left={<RowIcon name="sparkles-outline" />} title="Find someone for a gap" detail="Suggestions for empty times" onPress={() => n.navigate("SmartCoveragePlanner")} />
          <ListRow left={<RowIcon name="checkmark-done-outline" />} title="Plan next week" detail="Check and approve the week" onPress={() => n.navigate("WeeklyCoveragePlan")} />
          <ListRow left={<RowIcon name="bar-chart-outline" />} title="How the week went" detail="Hours, tasks and late arrivals" onPress={() => n.navigate("CareAnalytics")} />
        </List>
      </MoreOptions>
      <Txt style={S.small}>
        This is a plan. It cannot tell you for certain that someone is there.
      </Txt>
    </Page>
  );
}
