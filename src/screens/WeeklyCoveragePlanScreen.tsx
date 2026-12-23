import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import {
  loadCareCoverageRequestCommandCenter,
  loadCareCoverageRequests,
  type CareCoverageCommandParticipant,
  type CareCoverageRequest,
  type CareCoverageRequestResponse,
} from "../careCoverageRequests";
import {
  loadCareCoverageRequirementOccurrences,
  type CareCoverageRequirementOccurrence,
} from "../careCoverageRequirements";
import { coverageBackupFitLabel } from "../careCoverageMatchingHelpers";
import {
  loadCareSchedule,
  type CareShift,
  type CaregiverAvailability,
  type CaregiverAvailabilityRule,
} from "../careSchedule";
import { loadCareTeam, type CareTeamRoster } from "../careTeam";
import {
  buildSmartCoveragePlan,
  type SmartCoverageNeed,
} from "../smartCoveragePlannerHelpers";
import { localDateTimeToIso, reminderLocalParts } from "../reminderHelpers";
import { detectedTimezone } from "../reminders";
import { supabase } from "../supabase";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { useCare } from "../store";
import {
  currentWeeklyCoverageUserId,
  loadWeeklyCoveragePlans,
  loadWeeklyCoverageReassignmentCandidates,
  publishWeeklyCoveragePlan,
  reassignWeeklyCoverageSlot,
  releaseWeeklyCoverageSlotToBackups,
  respondWeeklyCoverageSlot,
  saveWeeklyCoveragePlanDraft,
  type CareWeeklyCoveragePlan,
  type CareWeeklyCoverageSlot,
  type WeeklyCoverageReassignmentCandidate,
} from "../weeklyCoveragePlan";
import {
  addLocalDateDays,
  defaultWeeklyApprovalDeadlineIso,
  localMondayDate,
  weeklyApprovalNudgeState,
  weeklyCoverageControlSummary,
  weeklyCoverageDraftSlots,
  weeklyCoverageNeeds,
  weeklyCoverageWindow,
} from "../weeklyCoveragePlanHelpers";
import { confirmAction } from "../confirmAction";
import {
  friendlyDateTime,
  friendlyDay,
  friendlyRange,
  inSentence,
  localDay,
} from "../friendlyDates";
import {
  Actions,
  Choices,
  DayField,
  Empty,
  FormPart,
  GroupTitle,
  Initial,
  LinkButton,
  List,
  ListRow,
  Loading,
  MoreOptions,
  RowIcon,
  Segments,
  Side,
  Summary,
  Tag,
  TimeField,
  YesNo,
} from "../components/CareKit";
import { Button, C, Field, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

function slotKey(input: {
  sourceType?: string;
  source?: string;
  sourceId: string;
  startsAt: string;
  endsAt: string;
}) {
  return [
    input.sourceType ?? input.source ?? "",
    input.sourceId,
    input.startsAt,
    input.endsAt,
  ].join("|");
}

const slotStatus: Record<
  CareWeeklyCoverageSlot["status"],
  { text: string; tone: "plain" | "good" | "warn" | "late" }
> = {
  proposed: { text: "Not sent", tone: "plain" },
  pending: { text: "Waiting", tone: "warn" },
  accepted: { text: "Said yes", tone: "good" },
  declined: { text: "Said no", tone: "late" },
  open_coverage: { text: "Needs someone", tone: "late" },
  cancelled: { text: "Cancelled", tone: "plain" },
};

function planForWeek(
  plans: CareWeeklyCoveragePlan[],
  weekStart: string,
) {
  const rows = plans.filter((plan) => plan.weekStart === weekStart);
  const order: Record<CareWeeklyCoveragePlan["status"], number> = {
    draft: 0,
    published: 1,
    closed: 2,
    cancelled: 3,
  };
  return [...rows].sort(
    (a, b) => order[a.status] - order[b.status],
  )[0] ?? null;
}

export function WeeklyCoveragePlanScreen() {
  const n = useNav();
  const { state } = useCare();
  const careRecipientId = state.careRecipientId;
  const owner = state.accessRole === "owner";
  const viewer =
    state.accessRole === "viewer" || state.accessRole === "patient";

  const [weekOffset, setWeekOffset] = useState(0);
  const [requests, setRequests] = useState<CareCoverageRequest[]>([]);
  const [responses, setResponses] = useState<CareCoverageRequestResponse[]>([]);
  const [commandCenterByRequest, setCommandCenterByRequest] = useState<
    Record<string, CareCoverageCommandParticipant[]>
  >({});
  const [occurrences, setOccurrences] = useState<
    CareCoverageRequirementOccurrence[]
  >([]);
  const [availability, setAvailability] = useState<CaregiverAvailability[]>([]);
  const [recurringAvailability, setRecurringAvailability] = useState<
    CaregiverAvailabilityRule[]
  >([]);
  const [shifts, setShifts] = useState<CareShift[]>([]);
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [plans, setPlans] = useState<CareWeeklyCoveragePlan[]>([]);
  const [slots, setSlots] = useState<CareWeeklyCoverageSlot[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Record<string, string | null>>({});
  const [planNote, setPlanNote] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [deadlineTime, setDeadlineTime] = useState("");
  const [responseNotes, setResponseNotes] = useState<Record<string, string>>({});
  const [reassignSlotId, setReassignSlotId] = useState<string | null>(null);
  const [reassignCandidates, setReassignCandidates] = useState<
    WeeklyCoverageReassignmentCandidate[]
  >([]);
  const [reassignLoading, setReassignLoading] = useState(false);
  const [pendingReleaseId, setPendingReleaseId] = useState<string | null>(null);
  const [releaseNotes, setReleaseNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [clockMs, setClockMs] = useState(() => Date.now());

  const currentMonday = useMemo(() => localMondayDate(new Date()), []);
  const weekStart = useMemo(
    () => addLocalDateDays(currentMonday, weekOffset * 7),
    [currentMonday, weekOffset],
  );
  const window = useMemo(
    () => weeklyCoverageWindow(weekStart),
    [weekStart],
  );
  const timezone = useMemo(() => detectedTimezone(), []);

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId && `${careRecipientId}:${weekStart}`,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const occurrenceEnd = new Date(
        new Date(window.endsAt).getTime() + 24 * 60 * 60_000,
      ).toISOString();

      const [coverage, schedule, team, weekly, userId, requirementRows] =
        await Promise.all([
          loadCareCoverageRequests(careRecipientId),
          loadCareSchedule(careRecipientId),
          loadCareTeam(careRecipientId),
          loadWeeklyCoveragePlans(careRecipientId),
          currentWeeklyCoverageUserId(),
          loadCareCoverageRequirementOccurrences({
            careRecipientId,
            startsAt: window.startsAt,
            endsAt: occurrenceEnd,
          }),
        ]);

      let nextCommandCenters: Record<
        string,
        CareCoverageCommandParticipant[]
      > = {};

      if (owner) {
        const activePlan = planForWeek(weekly.plans, weekStart);
        const requestIds = Array.from(
          new Set(
            weekly.slots
              .filter(
                (slot) =>
                  slot.planId === activePlan?.id && slot.coverageRequestId,
              )
              .map((slot) => slot.coverageRequestId)
              .filter((id): id is string => Boolean(id)),
          ),
        );

        const commandEntries = await Promise.all(
          requestIds.map(async (requestId) => {
            try {
              const rows =
                await loadCareCoverageRequestCommandCenter(requestId);
              return [requestId, rows] as const;
            } catch {
              return [requestId, []] as const;
            }
          }),
        );

        nextCommandCenters = Object.fromEntries(commandEntries);
      }

      setRequests(coverage.requests);
      setResponses(coverage.responses);
      setCommandCenterByRequest(nextCommandCenters);
      setAvailability(schedule.availability);
      setRecurringAvailability(schedule.recurringAvailability);
      setShifts(schedule.shifts);
      setRoster(team);
      setPlans(weekly.plans);
      setSlots(weekly.slots);
      setCurrentUserId(userId);
      setOccurrences(requirementRows);
      markLoaded();
    } catch {
      markFailed();
    } finally {
      setLoading(false);
    }
  }, [careRecipientId, owner, weekStart, window.endsAt, window.startsAt, markFailed, markLoaded]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!careRecipientId) return;

    const tables = [
      "care_weekly_coverage_plans",
      "care_weekly_coverage_slots",
      "care_coverage_requests",
      "care_coverage_request_responses",
      "care_coverage_requirements",
      "caregiver_availability",
      "caregiver_availability_rules",
      "care_shifts",
      "care_recipient_members",
    ];

    const channel = tables.reduce(
      (current, table) =>
        current.on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table,
            filter: "care_recipient_id=eq." + careRecipientId,
          },
          () => void refresh(),
        ),
      supabase.channel(
        "weekly-coverage-plan:" + careRecipientId + ":" + weekStart,
      ),
    );

    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [careRecipientId, refresh, weekStart]);

  const selectedPlan = useMemo(
    () => planForWeek(plans, weekStart),
    [plans, weekStart],
  );
  const selectedPlanSlots = useMemo(
    () =>
      selectedPlan
        ? slots
            .filter((slot) => slot.planId === selectedPlan.id)
            .sort(
              (a, b) =>
                new Date(a.startsAt).getTime() -
                new Date(b.startsAt).getTime(),
            )
        : [],
    [selectedPlan, slots],
  );

  useEffect(() => {
    setClockMs(Date.now());
    const timer = setInterval(() => setClockMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const approvalNudgeState = useMemo(
    () =>
      weeklyApprovalNudgeState(
        selectedPlan?.approvalDeadlineAt ?? null,
        new Date(clockMs),
      ),
    [clockMs, selectedPlan?.approvalDeadlineAt],
  );

  const planningStart = useMemo(() => {
    const start = new Date(window.startsAt);
    const now = new Date();
    return now.getTime() > start.getTime() && weekOffset === 0 ? now : start;
  }, [weekOffset, window.startsAt]);

  const generatedPlan = useMemo(
    () =>
      buildSmartCoveragePlan({
        requests,
        responses,
        requirementOccurrences: occurrences,
        tasks: [],
        members: roster?.members ?? [],
        availability,
        recurringAvailability,
        shifts,
        now: planningStart,
        horizonDays: 8,
      }),
    [
      availability,
      occurrences,
      planningStart,
      recurringAvailability,
      requests,
      responses,
      roster,
      shifts,
    ],
  );

  const planningNeeds = useMemo(
    () =>
      weeklyCoverageNeeds(
        generatedPlan,
        window.startsAt,
        window.endsAt,
      ),
    [generatedPlan, window.endsAt, window.startsAt],
  );

  const weekBegins = new Date(window.startsAt).getTime();
  const weekEnds = new Date(window.endsAt).getTime();
  const nothingSetUp = ![...occurrences, ...requests].some(
    (item) =>
      new Date(item.startsAt).getTime() < weekEnds &&
      new Date(item.endsAt).getTime() > weekBegins,
  );

  useEffect(() => {
    if (selectedPlan && selectedPlan.status !== "draft") return;

    const persistedByKey = new Map(
      selectedPlanSlots.map((slot) => [slotKey(slot), slot]),
    );
    const next: Record<string, string | null> = {};

    for (const need of planningNeeds) {
      const persisted = persistedByKey.get(slotKey(need));
      next[need.id] = persisted
        ? persisted.caregiverId
        : need.recommendedUserId;
    }

    setSelected(next);
    setPlanNote(selectedPlan?.note ?? "");

    const deadlineIso =
      selectedPlan?.approvalDeadlineAt ??
      defaultWeeklyApprovalDeadlineIso(planningNeeds);
    const deadlineParts = deadlineIso
      ? reminderLocalParts(deadlineIso)
      : { date: "", time: "" };
    setDeadlineDate(deadlineParts.date);
    setDeadlineTime(deadlineParts.time);
  }, [
    planningNeeds,
    selectedPlan?.approvalDeadlineAt,
    selectedPlan?.id,
    selectedPlan?.status,
    selectedPlanSlots,
  ]);

  const memberMap = useMemo(
    () =>
      new Map(
        (roster?.members ?? []).map((member) => [
          member.userId,
          member,
        ]),
      ),
    [roster],
  );

  function nameOf(userId: string | null) {
    const member = userId ? memberMap.get(userId) : null;
    if (!member) return "No one yet";
    return member.isCurrentUser ? "Me" : member.displayName || "Caregiver";
  }

  const requestMap = useMemo(
    () => new Map(requests.map((request) => [request.id, request])),
    [requests],
  );

  const controlSummary = useMemo(
    () => weeklyCoverageControlSummary(selectedPlanSlots),
    [selectedPlanSlots],
  );

  const readyCount = planningNeeds.filter((need) => {
    const caregiverId = Object.prototype.hasOwnProperty.call(selected, need.id)
      ? selected[need.id]
      : need.recommendedUserId;
    return Boolean(
      caregiverId &&
        need.candidates.some(
          (candidate) =>
            candidate.userId === caregiverId && candidate.assignable,
        ),
    );
  }).length;

  const unassignedCount = planningNeeds.length - readyCount;

  function approvalDeadlineForDraft(
    draftSlots: ReturnType<typeof weeklyCoverageDraftSlots>,
  ) {
    const assignedForApproval = draftSlots.filter(
      (slot) =>
        Boolean(slot.caregiverId) &&
        slot.caregiverId !== currentUserId,
    );

    if (!assignedForApproval.length) {
      return { value: null as string | null, error: "" };
    }

    const value = localDateTimeToIso(deadlineDate, deadlineTime);
    if (!value) {
      return {
        value: null as string | null,
        error:"Choose the day and time people must answer by.",
      };
    }

    const deadlineMs = new Date(value).getTime();
    const nowMs = Date.now();
    if (!Number.isFinite(deadlineMs) || deadlineMs <= nowMs) {
      return {
        value: null as string | null,
        error: "The time to answer by has already passed. Choose a later one.",
      };
    }

    const boundaries = assignedForApproval
      .map((slot) => {
        const startsAt = new Date(slot.startsAt).getTime();
        const endsAt = new Date(slot.endsAt).getTime();
        if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt)) return NaN;
        return startsAt > nowMs ? startsAt : endsAt;
      })
      .filter(Number.isFinite);

    const earliestBoundary = boundaries.length
      ? Math.min(...boundaries)
      : NaN;

    if (
      Number.isFinite(earliestBoundary) &&
      deadlineMs >= earliestBoundary
    ) {
      return {
        value: null as string | null,
        error:"People must answer before the first shift starts. Choose an earlier time.",
      };
    }

    return { value, error: "" };
  }

  async function saveDraft() {
    if (!careRecipientId || !owner || busy || !planningNeeds.length) return;

    const draftSlots = weeklyCoverageDraftSlots(
      planningNeeds,
      selected,
    );
    const deadline = approvalDeadlineForDraft(draftSlots);
    if (deadline.error) {
      setMessage(deadline.error);
      return;
    }

    setBusy("save");
    setMessage("");
    try {
      await saveWeeklyCoveragePlanDraft({
        careRecipientId,
        weekStart,
        timezone,
        note: planNote,
        approvalDeadlineAt: deadline.value,
        slots: draftSlots,
      });
      await refresh();
      setMessage(
        "Saved. No one has been told yet.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save the plan.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function publishPlan() {
    if (
      !careRecipientId ||
      !owner ||
      !planningNeeds.length ||
      (selectedPlan && selectedPlan.status !== "draft") ||
      busy
    ) {
      return;
    }

    const draftSlots = weeklyCoverageDraftSlots(
      planningNeeds,
      selected,
    );
    const deadline = approvalDeadlineForDraft(draftSlots);
    if (deadline.error) {
      setMessage(deadline.error);
      return;
    }

    const confirmed = await confirmAction({
      title: "Send this plan?",
      message: unassignedCount
        ? `The people you chose will be asked to say yes or no. The care team will be asked for help with the ${unassignedCount === 1 ? "time" : `${unassignedCount} times`} without a person.`
        : "The people you chose will be asked to say yes or no.",
      confirmLabel: "Yes, send it",
      cancelLabel: "Not yet",
    });
    if (!confirmed) return;

    setBusy("publish");
    setMessage("");
    try {
      const planId = await saveWeeklyCoveragePlanDraft({
        careRecipientId,
        weekStart,
        timezone,
        note: planNote,
        approvalDeadlineAt: deadline.value,
        slots: draftSlots,
      });
      await publishWeeklyCoveragePlan(planId);
      await refresh();
      setMessage(
        "Plan sent. The app will remind anyone who has not answered.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not send the plan.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function openReassignment(slot: CareWeeklyCoverageSlot) {
    if (!owner || slot.status !== "pending" || reassignLoading || busy) return;

    if (reassignSlotId === slot.id) {
      setReassignSlotId(null);
      setReassignCandidates([]);
      return;
    }

    setReassignSlotId(slot.id);
    setReassignCandidates([]);
    setReassignLoading(true);
    setMessage("");

    try {
      const candidates = await loadWeeklyCoverageReassignmentCandidates(
        slot.id,
      );
      setReassignCandidates(candidates);
      if (!candidates.length) {
        setMessage(
          "No one else has said they are free for this whole time.",
        );
      }
    } catch (error) {
      setReassignSlotId(null);
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not check who else is free.",
      );
    } finally {
      setReassignLoading(false);
    }
  }

  async function reassign(
    slot: CareWeeklyCoverageSlot,
    candidate: WeeklyCoverageReassignmentCandidate,
  ) {
    if (!owner || busy || slot.status !== "pending") return;

    const confirmed = await confirmAction({
      title: `Ask ${candidate.displayName} instead?`,
      message: `${nameOf(slot.caregiverId)} will no longer be asked for this shift. ${candidate.displayName} must answer by the same time.`,
      confirmLabel: `Yes, ask ${candidate.displayName}`,
      cancelLabel: "Go back",
    });
    if (!confirmed) return;

    setBusy("reassign:" + slot.id);
    setMessage("");

    try {
      await reassignWeeklyCoverageSlot({
        slotId: slot.id,
        caregiverId: candidate.userId,
      });
      setReassignSlotId(null);
      setReassignCandidates([]);
      await refresh();
      setMessage(
        `${candidate.displayName} has been asked.`,
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not change the person.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function releaseToBackups(slot: CareWeeklyCoverageSlot) {
    if (!owner || busy || slot.status !== "pending") return;

    if (pendingReleaseId !== slot.id) {
      setPendingReleaseId(slot.id);
      setReassignSlotId(null);
      setReassignCandidates([]);
      return;
    }

    setBusy("release:" + slot.id);
    setMessage("");

    try {
      await releaseWeeklyCoverageSlotToBackups({
        slotId: slot.id,
        note: releaseNotes[slot.id] ?? "",
      });
      setPendingReleaseId(null);
      setReleaseNotes((current) => {
        const next = { ...current };
        delete next[slot.id];
        return next;
      });
      await refresh();
      setMessage(
        "The care team has been asked for help with this shift.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not ask the care team.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function respond(
    slot: CareWeeklyCoverageSlot,
    response: "accepted" | "declined",
  ) {
    if (busy || slot.caregiverId !== currentUserId) return;

    if (response === "declined") {
      const confirmed = await confirmAction({
        title: "Say no to this shift?",
        message: "The rest of the care team will be asked to take it.",
        confirmLabel: "Yes, I can’t do it",
        cancelLabel: "Go back",
      });
      if (!confirmed) return;
    }

    setBusy("response:" + slot.id);
    setMessage("");
    try {
      await respondWeeklyCoverageSlot({
        slotId: slot.id,
        response,
        note: responseNotes[slot.id] ?? "",
      });
      await refresh();
      setMessage(
        response === "accepted"
          ? "Thank you. The shift is yours and it is on the schedule."
          : "Okay. The care team will be asked to take it.",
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
          detail="The weekly plan belongs to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="the weekly plan"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  const sent = selectedPlan && selectedPlan.status !== "draft" ? selectedPlan : null;
  const when = (item: { startsAt: string; endsAt: string }) =>
    `${friendlyDay(localDay(new Date(item.startsAt)))}, ${friendlyRange(item.startsAt, item.endsAt)}`;
  const needsHelp = controlSummary.declined + controlSummary.openCoverage;

  function slotRow(slot: CareWeeklyCoverageSlot) {
    const mine =
      slot.status === "pending" && slot.caregiverId === currentUserId && !viewer;
    const request = slot.coverageRequestId
      ? requestMap.get(slot.coverageRequestId) ?? null
      : null;
    const asked = slot.coverageRequestId
      ? commandCenterByRequest[slot.coverageRequestId] ?? []
      : [];
    const status =
      request?.status === "filled"
        ? ({ text: "Has someone", tone: "good" } as const)
        : slotStatus[slot.status];
    const releasing = pendingReleaseId === slot.id;
    const choosing = reassignSlotId === slot.id;
    const deadlineOver =
      approvalNudgeState?.stage === "expired" ||
      Boolean(sent?.approvalDeadlineProcessedAt);
    const reminder = slot.approvalNudge1hAt ?? slot.approvalNudge6hAt;

    return (
      <ListRow
        key={slot.id}
        left={<Initial name={nameOf(slot.caregiverId)} />}
        title={when(slot)}
        detail={[nameOf(slot.caregiverId), slot.label].filter(Boolean).join(" · ")}
        right={<Tag tone={status.tone}>{status.text}</Tag>}
        expanded={mine || openId === slot.id}
        onPress={() => {
          setPendingReleaseId(null);
          setReassignSlotId(null);
          setOpenId(openId === slot.id ? null : slot.id);
        }}
      >
        {mine && (
          <>
            <Text style={S.h3}>Can you take this shift?</Text>
            {sent?.approvalDeadlineAt && (
              <Txt>
                Please answer by {inSentence(friendlyDateTime(sent.approvalDeadlineAt))}. After
                that, the care team is asked instead.
              </Txt>
            )}
            <Field
              label="Add a note if you want to"
              value={responseNotes[slot.id] ?? ""}
              onChange={(value) =>
                setResponseNotes((current) => ({
                  ...current,
                  [slot.id]: value.slice(0, 2000),
                }))
              }
              multiline
            />
            <YesNo
              yes={busy === "response:" + slot.id ? "Saving…" : "Yes, I will"}
              no="I can’t"
              disabled={Boolean(busy)}
              onYes={() => void respond(slot, "accepted")}
              onNo={() => void respond(slot, "declined")}
            />
          </>
        )}

        {Boolean(slot.responseNote) && !slot.ownerReleasedAt && (
          <Text style={[S.body, { color: C.ink }]}>“{slot.responseNote}”</Text>
        )}
        {slot.ownerReleasedAt && (
          <Txt>
            You asked the care team {inSentence(friendlyDateTime(slot.ownerReleasedAt))}.
            {slot.ownerReleaseNote ? ` “${slot.ownerReleaseNote}”` : ""}
          </Txt>
        )}
        {slot.timedOutAt && (
          <Txt>No answer in time ({inSentence(friendlyDateTime(slot.timedOutAt))}).</Txt>
        )}

        {owner && slot.status === "pending" && (
          releasing ? (
            <>
              <Text style={S.h3}>Ask the whole care team now?</Text>
              <Txt>{nameOf(slot.caregiverId)} will no longer be asked for this shift.</Txt>
              <Field
                label="Add a note if you want to"
                value={releaseNotes[slot.id] ?? ""}
                onChange={(value) =>
                  setReleaseNotes((current) => ({
                    ...current,
                    [slot.id]: value.slice(0, 500),
                  }))
                }
                multiline
              />
              <Button
                title={busy === "release:" + slot.id ? "Asking…" : "Yes, ask everyone"}
                disabled={Boolean(busy)}
                onPress={() => void releaseToBackups(slot)}
              />
              <LinkButton
                title="Go back"
                disabled={Boolean(busy)}
                onPress={() => setPendingReleaseId(null)}
              />
            </>
          ) : (
            <>
              <Txt>
                {reminder
                  ? `Reminded ${inSentence(friendlyDateTime(reminder))}.`
                  : "The app sends a reminder 6 hours and 1 hour before the time to answer."}
              </Txt>
              {choosing &&
                (reassignLoading ? (
                  <Txt>Checking who is free…</Txt>
                ) : (
                  reassignCandidates.length > 0 && (
                    <FormPart title="Who should be asked instead?">
                      <Actions>
                        {reassignCandidates.map((candidate) => (
                          <LinkButton
                            key={candidate.userId}
                            title={candidate.displayName}
                            disabled={Boolean(busy)}
                            onPress={() => void reassign(slot, candidate)}
                          />
                        ))}
                      </Actions>
                    </FormPart>
                  )
                ))}
              <Actions>
                {!choosing && (
                  <LinkButton
                    title="Ask someone else"
                    icon="swap-horizontal-outline"
                    disabled={Boolean(busy) || reassignLoading}
                    onPress={() => void openReassignment(slot)}
                  />
                )}
                <LinkButton
                  title="Ask everyone now"
                  icon="megaphone-outline"
                  disabled={Boolean(busy) || deadlineOver}
                  onPress={() => void releaseToBackups(slot)}
                />
              </Actions>
            </>
          )
        )}

        {owner && request && asked.length > 0 && (
          <FormPart title="Who was asked">
            {asked.map((person) => (
              <View key={person.userId} style={{ gap: 3 }}>
                <View style={[S.row, { gap: 10 }]}>
                  <Initial name={person.displayName} size={34} />
                  <Text style={[S.h3, { flex: 1 }]}>{person.displayName}</Text>
                  <Tag
                    tone={
                      person.isClaimed || person.response === "accepted"
                        ? "good"
                        : person.response === "declined"
                          ? "late"
                          : "plain"
                    }
                  >
                    {person.isClaimed
                      ? "Took it"
                      : person.response === "accepted"
                        ? "Said yes"
                        : person.response === "declined"
                          ? "Said no"
                          : "No answer yet"}
                  </Tag>
                </View>
                {(person.claimedAt || person.respondedAt || person.firstNotifiedAt) && (
                  <Txt>
                    {person.claimedAt || person.respondedAt
                      ? `Answered ${inSentence(friendlyDateTime((person.claimedAt || person.respondedAt)!))}`
                      : `Asked ${inSentence(friendlyDateTime(person.firstNotifiedAt!))}${
                          person.notificationCount > 1
                            ? `, ${person.notificationCount} messages sent`
                            : ""
                        }`}
                  </Txt>
                )}
                {Boolean(person.responseNote) && <Txt>“{person.responseNote}”</Txt>}
              </View>
            ))}
          </FormPart>
        )}

        {(slot.status === "declined" || slot.status === "open_coverage") && (
          <Actions>
            <LinkButton
              title="See the request"
              icon="megaphone-outline"
              onPress={() => n.navigate("CareCoverageRequests")}
            />
          </Actions>
        )}
      </ListRow>
    );
  }

  function needRow(need: SmartCoverageNeed) {
    const selectedId = Object.prototype.hasOwnProperty.call(selected, need.id)
      ? selected[need.id]
      : need.recommendedUserId;
    const free = need.candidates.filter((item) => item.assignable).slice(0, 6);
    const names = free.map((item) => ({
      value: item.userId,
      label: `${item.isCurrentUser ? "Me" : item.displayName}${item.fit === "preferred" ? " (best time)" : ""}`,
    }));

    return (
      <View key={need.id} style={{ padding: 16, gap: 10 }}>
        <View style={{ gap: 2 }}>
          <Text style={S.h3}>{when(need)}</Text>
          <Txt>{need.label}</Txt>
          {Boolean(need.note) && <Txt>{need.note}</Txt>}
        </View>
        {owner ? (
          <Choices
            options={[...names, { value: "", label: free.length ? "Ask everyone" : "No one is free, ask everyone" }]}
            value={selectedId ?? ""}
            disabled={Boolean(busy)}
            onChange={(id) =>
              setSelected((current) => ({ ...current, [need.id]: id || null }))
            }
          />
        ) : (
          <Txt>
            {free.length
              ? `Free at this time: ${names.map((item) => item.label).join(", ")}`
              : "No one has said they are free at this time."}
          </Txt>
        )}
      </View>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={
          loading && !roster
            ? "Weekly plan"
            : sent
              ? controlSummary.pending
                ? `Waiting for ${controlSummary.pending} ${controlSummary.pending === 1 ? "answer" : "answers"}`
                : sent.status === "cancelled"
                  ? "This plan was cancelled"
                  : needsHelp && sent.status !== "closed"
                    ? `${needsHelp} ${needsHelp === 1 ? "shift needs" : "shifts need"} someone`
                    : "This week is sorted"
              : planningNeeds.length
                ? `${planningNeeds.length} ${planningNeeds.length === 1 ? "time needs" : "times need"} someone`
                : nothingSetUp
                  ? "Nothing to plan yet"
                  : "This week is sorted"
        }
        detail={`${friendlyDay(weekStart)} to ${inSentence(friendlyDay(addLocalDateDays(weekStart, 6)))}`}
      />

      <Segments
        options={[
          { value: "0", label: "This week" },
          { value: "1", label: "Next week" },
        ]}
        value={weekOffset === 1 ? "1" : "0"}
        onChange={(value) => setWeekOffset(Number(value))}
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {!owner && (
        <Txt>
          {viewer
            ? "You can see the plan here. The caregivers make the changes."
            : "The main caregiver makes the plan. You will be asked here when a shift is for you."}
        </Txt>
      )}

      {loading && !roster ? (
        <Loading>Getting this week ready…</Loading>
      ) : sent ? (
        <>
          {Boolean(sent.note) && (
            <Text style={[S.body, { color: C.ink }]}>{sent.note}</Text>
          )}
          {sent.status === "published" && sent.approvalDeadlineAt && controlSummary.pending > 0 && (
            <Txt>
              {approvalNudgeState?.stage === "expired"
                ? "The time to answer has passed."
                : `People have until ${inSentence(friendlyDateTime(sent.approvalDeadlineAt))} to answer.`}
            </Txt>
          )}
          <List>{selectedPlanSlots.map(slotRow)}</List>
          <Txt>
            {[
              `${controlSummary.accepted} said yes`,
              needsHelp ? `${needsHelp} went to the care team` : "",
              controlSummary.timedOut ? `${controlSummary.timedOut} had no answer in time` : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </Txt>
        </>
      ) : nothingSetUp ? (
        <>
          <Empty
            title="Tell the app when someone must be there."
            detail="Then you can choose a person for each time of the week."
          />
          {!viewer && (
            <Button
              title="Add a time"
              icon="add"
              onPress={() => n.navigate("CareCoverageRequirements")}
            />
          )}
        </>
      ) : !planningNeeds.length ? (
        <Empty
          title="Someone is planned for every time."
          detail="There is nothing to send for this week."
        />
      ) : (
        <>
          {owner && <GroupTitle>Who should come?</GroupTitle>}
          <List>{planningNeeds.map(needRow)}</List>
          {owner && (
            <>
              {readyCount > 0 && (
                <FormPart title="Answer by">
                  <Side>
                    <DayField value={deadlineDate} onChange={setDeadlineDate} />
                    <TimeField value={deadlineTime} onChange={setDeadlineTime} />
                  </Side>
                  <Txt>If someone does not answer by then, the care team is asked instead.</Txt>
                </FormPart>
              )}
              <MoreOptions title="Add a note" open={Boolean(selectedPlan?.note)}>
                <Field
                  label="Note for everyone"
                  value={planNote}
                  onChange={(value) => setPlanNote(value.slice(0, 2000))}
                  multiline
                />
              </MoreOptions>
              <Button
                title={busy === "publish" ? "Sending…" : "Send the plan"}
                icon="send-outline"
                disabled={Boolean(busy)}
                onPress={() => void publishPlan()}
              />
              <LinkButton
                title={
                  busy === "save"
                    ? "Saving…"
                    : selectedPlan
                      ? "Save changes, send later"
                      : "Save it and send later"
                }
                disabled={Boolean(busy)}
                onPress={() => void saveDraft()}
              />
            </>
          )}
        </>
      )}

      <List>
        <ListRow left={<RowIcon name="calendar-outline" />} title="See the schedule" onPress={() => n.navigate("CareSchedule")} />
        <ListRow left={<RowIcon name="repeat-outline" />} title="Times that need someone" onPress={() => n.navigate("CareCoverageRequirements")} />
        <ListRow left={<RowIcon name="sparkles-outline" />} title="Find someone for a gap" onPress={() => n.navigate("SmartCoveragePlanner")} />
        {owner && (
          <ListRow left={<RowIcon name="bar-chart-outline" />} title="How well shifts were filled" onPress={() => n.navigate("CoverageInsights")} />
        )}
      </List>
      <Txt style={S.small}>
        This is a plan. It cannot tell you for certain that someone is there.
      </Txt>
    </Page>
  );
}
