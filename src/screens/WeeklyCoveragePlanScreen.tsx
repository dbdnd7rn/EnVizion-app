import { themeForeground, themeSurface } from "../themeColors";
import { themeBackground } from "../themeColors";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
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
  coverageEscalationLabel,
  coverageEscalationStage,
  coverageWindowCountdownLabel,
} from "../careCoverageRequestHelpers";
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
  weeklyCoverageResponseCounts,
  weeklyCoverageWindow,
} from "../weeklyCoveragePlanHelpers";
import {
  Button,
  C,
  Card,
  Field,
  Heading,
  Icon,
  Page,
  S,
  Section,
  Txt,
} from "../ui";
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

function planStatusLabel(status: CareWeeklyCoveragePlan["status"]) {
  if (status === "draft") return "Draft";
  if (status === "published") return "Waiting on responses";
  if (status === "closed") return "Coverage resolved";
  return "Cancelled";
}

function planStatusBackground(status: CareWeeklyCoveragePlan["status"]) {
  if (status === "closed") return "#EAF4EF";
  if (status === "published") return "#FFF1E5";
  if (status === "cancelled") return C.redBg;
  return C.lavender;
}

function slotStatusLabel(status: CareWeeklyCoverageSlot["status"]) {
  if (status === "proposed") return "Draft";
  if (status === "pending") return "Awaiting response";
  if (status === "accepted") return "Accepted";
  if (status === "declined") return "Declined · Open Coverage";
  if (status === "open_coverage") return "Open Coverage";
  return "Cancelled";
}

function slotStatusBackground(status: CareWeeklyCoverageSlot["status"]) {
  if (status === "accepted") return "#EAF4EF";
  if (status === "pending" || status === "open_coverage") return "#FFF1E5";
  if (status === "declined" || status === "cancelled") return C.redBg;
  return C.lavender;
}

function slotStatusColor(status: CareWeeklyCoverageSlot["status"]) {
  if (status === "accepted") return "#2D7656";
  if (status === "declined" || status === "cancelled") return C.rose;
  if (status === "pending" || status === "open_coverage") return "#A65F20";
  return C.deep;
}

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
  const [pendingDeclineId, setPendingDeclineId] = useState<string | null>(null);
  const [reassignSlotId, setReassignSlotId] = useState<string | null>(null);
  const [reassignCandidates, setReassignCandidates] = useState<
    WeeklyCoverageReassignmentCandidate[]
  >([]);
  const [reassignLoading, setReassignLoading] = useState(false);
  const [pendingReassignKey, setPendingReassignKey] = useState<string | null>(
    null,
  );
  const [pendingReleaseId, setPendingReleaseId] = useState<string | null>(null);
  const [releaseNotes, setReleaseNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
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

  const requestMap = useMemo(
    () => new Map(requests.map((request) => [request.id, request])),
    [requests],
  );

  const responseCounts = useMemo(
    () =>
      weeklyCoverageResponseCounts(
        selectedPlanSlots.map((slot) => slot.status),
      ),
    [selectedPlanSlots],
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
        error:
          "Add a valid caregiver response deadline using YYYY-MM-DD and HH:MM.",
      };
    }

    const deadlineMs = new Date(value).getTime();
    const nowMs = Date.now();
    if (!Number.isFinite(deadlineMs) || deadlineMs <= nowMs) {
      return {
        value: null as string | null,
        error: "Caregiver response deadline must be in the future.",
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
        error:
          "Set the approval deadline before the earliest assigned coverage window needs resolution.",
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
        "Weekly draft saved. Review the assignments, then publish when the family is ready.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save the weekly coverage draft.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function publishPlan() {
    if (
      !careRecipientId ||
      !owner ||
      !selectedPlan ||
      selectedPlan.status !== "draft" ||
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
        "Weekly plan published. Pending caregivers will get automatic 6-hour and 1-hour reminders before unanswered slots move to Open Coverage.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not publish the weekly coverage plan.",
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
      setPendingReassignKey(null);
      return;
    }

    setReassignSlotId(slot.id);
    setReassignCandidates([]);
    setPendingReassignKey(null);
    setReassignLoading(true);
    setMessage("");

    try {
      const candidates = await loadWeeklyCoverageReassignmentCandidates(
        slot.id,
      );
      setReassignCandidates(candidates);
      if (!candidates.length) {
        setMessage(
          "No other caregiver currently has recorded availability for this entire slot.",
        );
      }
    } catch (error) {
      setReassignSlotId(null);
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not load safe reassignment options.",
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

    const key = slot.id + ":" + candidate.userId;
    if (pendingReassignKey !== key) {
      setPendingReassignKey(key);
      setMessage(
        "Tap Confirm reassignment to move this pending approval to " +
          candidate.displayName +
          ".",
      );
      return;
    }

    setBusy("reassign:" + slot.id);
    setMessage("");

    try {
      await reassignWeeklyCoverageSlot({
        slotId: slot.id,
        caregiverId: candidate.userId,
      });
      setReassignSlotId(null);
      setReassignCandidates([]);
      setPendingReassignKey(null);
      await refresh();
      setMessage(
        "Coverage reassigned. The previous caregiver was released and the new caregiver was notified with the same deadline.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not reassign this weekly coverage slot.",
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
      setPendingReassignKey(null);
      setMessage(
        "Review the emergency release note, then tap Confirm release to backups. This stops waiting for the assigned caregiver immediately.",
      );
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
        "Coverage released to backups. The pending caregiver was released, Open Coverage was activated, and backup escalation was checked immediately.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not release this weekly coverage slot to backups.",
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

    if (response === "declined" && pendingDeclineId !== slot.id) {
      setPendingDeclineId(slot.id);
      setMessage(
        "Tap Confirm decline on this slot to move it into Open Coverage.",
      );
      return;
    }

    setBusy("response:" + slot.id);
    setMessage("");
    try {
      await respondWeeklyCoverageSlot({
        slotId: slot.id,
        response,
        note: responseNotes[slot.id] ?? "",
      });
      setPendingDeclineId(null);
      await refresh();
      setMessage(
        response === "accepted"
          ? "Coverage accepted. The caregiver shift is now scheduled."
          : "Coverage declined. The exact slot is now in Open Coverage.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save that coverage response.",
      );
    } finally {
      setBusy(null);
    }
  }

  if (!careRecipientId) {
    return (
      <Page>
        <Heading
          eyebrow="WEEKLY COVERAGE APPROVAL"
          title="Choose a care profile first."
          body="Weekly coverage plans belong to one shared care profile."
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

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Heading
        eyebrow="WEEKLY COVERAGE APPROVAL"
        title="Review the whole care week before assignments become shifts."
        body="Build one weekly plan from real coverage gaps, publish it once, and let each assigned caregiver accept or decline their own slots."
      />

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button
            title="This week"
            secondary={weekOffset !== 0}
            onPress={() => setWeekOffset(0)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Next week"
            secondary={weekOffset !== 1}
            onPress={() => setWeekOffset(1)}
          />
        </View>
      </View>

      {owner && (
        <Button
          title="Coverage insights"
          secondary
          icon="analytics-outline"
          onPress={() => n.navigate("CoverageInsights")}
        />
      )}

      <Card style={{ backgroundColor: C.deep, borderWidth: 0 }}>
        <Text style={[S.eyebrow, { color: themeForeground("#E0C6E8") }]}>CARE WEEK</Text>
        <Text style={[S.h2, { color: C.white }]}>
          {weekStart} → {addLocalDateDays(weekStart, 6)}
        </Text>
        <Txt style={{ color: themeForeground("#E9DDED") }}>
          {timezone} · Only real recurring-care gaps and open coverage windows
          are included. Uncovered task due-times stay in task coordination.
        </Txt>
      </Card>

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {viewer && (
        <Card style={{ backgroundColor: themeSurface(C.lavender) }}>
          <Icon name="eye-outline" />
          <Text style={S.h3}>Viewer access is read-only.</Text>
          <Txt>
            You can review published weekly coverage, but cannot create,
            publish, accept, or decline assignments.
          </Txt>
        </Card>
      )}

      <View style={{ gap: 9 }}>
        <Button
          title="Smart Coverage Planner"
          secondary
          icon="sparkles-outline"
          onPress={() => n.navigate("SmartCoveragePlanner")}
        />
        <Button
          title="Recurring care requirements"
          secondary
          icon="time-outline"
          onPress={() => n.navigate("CareCoverageRequirements")}
        />
        <Button
          title="Caregiver availability & schedule"
          secondary
          icon="calendar-outline"
          onPress={() => n.navigate("CareSchedule")}
        />
      </View>

      {loading ? (
        <Card>
          <ActivityIndicator color={C.purple} />
          <Txt>Preparing this care week…</Txt>
        </Card>
      ) : selectedPlan && selectedPlan.status !== "draft" ? (
        <>
          <Section title="Published weekly plan" />
          <Card style={{ backgroundColor: themeSurface(planStatusBackground(selectedPlan.status)) }}>
            <View style={S.between}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={S.h2}>{planStatusLabel(selectedPlan.status)}</Text>
                <Txt style={S.small}>
                  {responseCounts.accepted} accepted · {responseCounts.pending} pending ·{" "}
                  {responseCounts.openCoverage + responseCounts.declined} in Open Coverage
                </Txt>
              </View>
              <Icon
                name={
                  selectedPlan.status === "closed"
                    ? "shield-checkmark-outline"
                    : "people-outline"
                }
                color={selectedPlan.status === "closed" ? "#2D7656" : C.purple}
              />
            </View>
            {Boolean(selectedPlan.note) && <Txt>{selectedPlan.note}</Txt>}
            {selectedPlan.approvalDeadlineAt && (
              <Txt style={S.small}>
                Response deadline ·{" "}
                {new Date(selectedPlan.approvalDeadlineAt).toLocaleString()}
                {selectedPlan.approvalDeadlineProcessedAt
                  ? " · timeout check completed"
                  : ""}
              </Txt>
            )}
            {selectedPlan.status === "published" && approvalNudgeState && (
              <View style={[S.row, { alignItems: "center" }]}>
                <Icon
                  name={
                    approvalNudgeState.stage === "one_hour"
                      ? "alarm-outline"
                      : "notifications-outline"
                  }
                  color={
                    approvalNudgeState.stage === "one_hour"
                      ? C.rose
                      : C.purple
                  }
                  size={18}
                />
                <Txt style={S.small}>{approvalNudgeState.label}</Txt>
              </View>
            )}
          </Card>

          {owner && selectedPlan.status === "published" && (
            <>
              <Section title="Owner approval control center" />
              <Card style={{ backgroundColor: C.deep, borderWidth: 0 }}>
                <View style={S.between}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[S.eyebrow, { color: themeForeground("#E0C6E8") }]}>
                      APPROVAL RISK
                    </Text>
                    <Text style={[S.h2, { color: C.white }]}>
                      {controlSummary.pending === 0
                        ? "No approvals are waiting"
                        : approvalNudgeState?.stage === "one_hour"
                          ? "Final response window"
                          : approvalNudgeState?.stage === "six_hours"
                            ? "Reminder window active"
                            : "Approvals in progress"}
                    </Text>
                    <Txt style={{ color: themeForeground("#E9DDED") }}>
                      {controlSummary.pending} pending ·{" "}
                      {controlSummary.timedOut} timed out ·{" "}
                      {controlSummary.releasedEarly} released early ·{" "}
                      {controlSummary.declined + controlSummary.openCoverage}{" "}
                      moved to backup coverage
                    </Txt>
                  </View>
                  <Icon
                    name={
                      approvalNudgeState?.stage === "one_hour"
                        ? "warning-outline"
                        : "shield-checkmark-outline"
                    }
                    color={
                      approvalNudgeState?.stage === "one_hour"
                        ? "#F6D3D3"
                        : "#E0C6E8"
                    }
                    size={26}
                  />
                </View>
              </Card>

              <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                <Card style={{ flex: 1, minWidth: 105 }}>
                  <Text style={S.eyebrow}>ACCEPTED</Text>
                  <Text style={S.h2}>{controlSummary.accepted}</Text>
                  <Txt style={S.small}>Confirmed shifts</Txt>
                </Card>
                <Card style={{ flex: 1, minWidth: 105 }}>
                  <Text style={S.eyebrow}>PENDING</Text>
                  <Text style={S.h2}>{controlSummary.pending}</Text>
                  <Txt style={S.small}>Need response</Txt>
                </Card>
                <Card style={{ flex: 1, minWidth: 105 }}>
                  <Text style={S.eyebrow}>BACKUP</Text>
                  <Text style={S.h2}>
                    {controlSummary.declined + controlSummary.openCoverage}
                  </Text>
                  <Txt style={S.small}>Open Coverage</Txt>
                </Card>
                <Card style={{ flex: 1, minWidth: 105 }}>
                  <Text style={S.eyebrow}>TIMED OUT</Text>
                  <Text style={S.h2}>{controlSummary.timedOut}</Text>
                  <Txt style={S.small}>Auto-released</Txt>
                </Card>
                <Card style={{ flex: 1, minWidth: 105 }}>
                  <Text style={S.eyebrow}>RELEASED EARLY</Text>
                  <Text style={S.h2}>{controlSummary.releasedEarly}</Text>
                  <Txt style={S.small}>Owner override</Txt>
                </Card>
              </View>
            </>
          )}

          {selectedPlanSlots.map((slot) => {
            const assigned = slot.caregiverId
              ? memberMap.get(slot.caregiverId)
              : null;
            const mine =
              slot.status === "pending" &&
              slot.caregiverId === currentUserId &&
              !viewer;
            const backupRequest = slot.coverageRequestId
              ? requestMap.get(slot.coverageRequestId) ?? null
              : null;
            const commandParticipants = slot.coverageRequestId
              ? commandCenterByRequest[slot.coverageRequestId] ?? []
              : [];
            const currentEscalationStage = backupRequest
              ? coverageEscalationStage(
                  backupRequest,
                  new Date(clockMs),
                )
              : 0;

            return (
              <Card key={slot.id}>
                <View style={S.between}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={S.eyebrow}>
                      {slot.sourceType === "coverage_requirement"
                        ? "RECURRING CARE"
                        : "OPEN COVERAGE"}
                    </Text>
                    <Text style={S.h2}>{slot.label}</Text>
                  </View>
                  <View
                    style={[
                      S.pill,
                      { backgroundColor: themeSurface(slotStatusBackground(slot.status)) },
                    ]}
                  >
                    <Text
                      style={[
                        S.small,
                        { color: slotStatusColor(slot.status) },
                      ]}
                    >
                      {slotStatusLabel(slot.status)}
                    </Text>
                  </View>
                </View>

                <Txt style={S.small}>
                  {new Date(slot.startsAt).toLocaleString()} →{" "}
                  {new Date(slot.endsAt).toLocaleString()}
                </Txt>
                <Txt>
                  {assigned
                    ? "Assigned to " +
                      (assigned.isCurrentUser
                        ? (assigned.displayName || "Me") + " (me)"
                        : assigned.displayName || "Caregiver")
                    : "No caregiver assigned"}
                </Txt>

                {Boolean(slot.responseNote) && !slot.ownerReleasedAt && (
                  <Txt style={S.small}>Response note · {slot.responseNote}</Txt>
                )}
                {slot.ownerReleasedAt && (
                  <Card style={{ backgroundColor: C.redBg }}>
                    <View style={S.row}>
                      <Icon name="flash-outline" color={C.rose} size={18} />
                      <Text style={[S.h3, { color: C.rose }]}>
                        Owner released this slot to backups early
                      </Text>
                    </View>
                    <Txt style={S.small}>
                      Released · {new Date(slot.ownerReleasedAt).toLocaleString()}
                    </Txt>
                    {Boolean(slot.ownerReleaseNote) && (
                      <Txt style={S.small}>
                        Owner note · {slot.ownerReleaseNote}
                      </Txt>
                    )}
                  </Card>
                )}
                {slot.timedOutAt && (
                  <Txt style={S.small}>
                    Approval timed out ·{" "}
                    {new Date(slot.timedOutAt).toLocaleString()}
                  </Txt>
                )}

                {owner && slot.status === "pending" && (
                  <Card style={{ backgroundColor: themeBackground("#F7F1F8") }}>
                    <View style={S.between}>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={S.h3}>Owner approval controls</Text>
                        <Txt style={S.small}>
                          6h reminder ·{" "}
                          {slot.approvalNudge6hAt
                            ? "sent " +
                              new Date(
                                slot.approvalNudge6hAt,
                              ).toLocaleString()
                            : "not sent yet"}
                        </Txt>
                        <Txt style={S.small}>
                          1h reminder ·{" "}
                          {slot.approvalNudge1hAt
                            ? "sent " +
                              new Date(
                                slot.approvalNudge1hAt,
                              ).toLocaleString()
                            : "not sent yet"}
                        </Txt>
                      </View>
                      <Icon name="options-outline" color={C.purple} />
                    </View>

                    <Button
                      title={
                        reassignLoading && reassignSlotId === slot.id
                          ? "Checking safe caregivers…"
                          : reassignSlotId === slot.id
                            ? "Close reassignment"
                            : "Reassign before deadline"
                      }
                      secondary
                      disabled={Boolean(busy) || reassignLoading}
                      icon="swap-horizontal-outline"
                      onPress={() => void openReassignment(slot)}
                    />

                    {reassignSlotId === slot.id &&
                      !reassignLoading &&
                      reassignCandidates.map((candidate) => {
                        const key = slot.id + ":" + candidate.userId;
                        const confirming = pendingReassignKey === key;

                        return (
                          <Card
                            key={candidate.userId}
                            style={{ backgroundColor: themeBackground(C.white) }}
                          >
                            <View style={S.between}>
                              <View style={{ flex: 1, gap: 2 }}>
                                <Text style={S.h3}>
                                  {candidate.displayName}
                                </Text>
                                <Txt style={S.small}>
                                  {coverageBackupFitLabel(candidate.fit)}
                                </Txt>
                              </View>
                              <Icon
                                name={
                                  candidate.fit === "preferred"
                                    ? "star-outline"
                                    : "checkmark-circle-outline"
                                }
                                color={C.purple}
                              />
                            </View>
                            <Button
                              title={
                                busy === "reassign:" + slot.id
                                  ? "Reassigning…"
                                  : confirming
                                    ? "Confirm reassignment"
                                    : "Reassign to " + candidate.displayName
                              }
                              disabled={Boolean(busy)}
                              onPress={() => void reassign(slot, candidate)}
                            />
                          </Card>
                        );
                      })}

                    <Card style={{ backgroundColor: C.redBg }}>
                      <View style={S.row}>
                        <Icon name="flash-outline" color={C.rose} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[S.h3, { color: C.rose }]}>
                            Emergency owner override
                          </Text>
                          <Txt style={S.small}>
                            Stop waiting on this caregiver and open this exact
                            slot to backup caregivers immediately. The action
                            is recorded in the care audit trail.
                          </Txt>
                        </View>
                      </View>

                      {pendingReleaseId === slot.id && (
                        <>
                          <Field
                            label="Owner release note · optional"
                            value={releaseNotes[slot.id] ?? ""}
                            onChange={(value) =>
                              setReleaseNotes((current) => ({
                                ...current,
                                [slot.id]: value.slice(0, 500),
                              }))
                            }
                            multiline
                          />
                          <Txt style={S.small}>
                            This releases the current caregiver from this
                            pending approval and suppresses them from the new
                            backup request.
                          </Txt>
                        </>
                      )}

                      <Button
                        title={
                          busy === "release:" + slot.id
                            ? "Opening backup coverage…"
                            : pendingReleaseId === slot.id
                              ? "Confirm release to backups"
                              : "Release to backups now"
                        }
                        secondary
                        disabled={
                          Boolean(busy) ||
                          approvalNudgeState?.stage === "expired" ||
                          Boolean(selectedPlan.approvalDeadlineProcessedAt)
                        }
                        icon="megaphone-outline"
                        onPress={() => void releaseToBackups(slot)}
                      />

                      {pendingReleaseId === slot.id && !busy && (
                        <Button
                          title="Cancel emergency release"
                          secondary
                          onPress={() => {
                            setPendingReleaseId(null);
                            setMessage("");
                          }}
                        />
                      )}
                    </Card>
                  </Card>
                )}

                {mine && (
                  <Card style={{ backgroundColor: themeBackground("#F7F1F8") }}>
                    <Text style={S.h3}>Your response</Text>
                    <Txt>
                      Accept only if you can take this entire coverage window.
                      Declining moves the slot into Open Coverage automatically.
                    </Txt>
                    {selectedPlan.approvalDeadlineAt && (
                      <>
                        <Txt style={S.small}>
                          Respond by{" "}
                          {new Date(
                            selectedPlan.approvalDeadlineAt,
                          ).toLocaleString()}. If no response arrives by then,
                          this reservation is released to backup caregivers.
                        </Txt>
                        <Txt style={S.small}>
                          Automatic reminders are sent while this slot is still
                          pending at 6 hours and 1 hour before the cutoff.
                        </Txt>
                      </>
                    )}
                    <Field
                      label="Optional response note"
                      value={responseNotes[slot.id] ?? ""}
                      onChange={(value) =>
                        setResponseNotes((current) => ({
                          ...current,
                          [slot.id]: value.slice(0, 2000),
                        }))
                      }
                      multiline
                    />
                    <Button
                      title={
                        busy === "response:" + slot.id
                          ? "Saving response…"
                          : "Accept coverage"
                      }
                      disabled={Boolean(busy)}
                      icon="checkmark-circle-outline"
                      onPress={() => void respond(slot, "accepted")}
                    />
                    <Button
                      title={
                        pendingDeclineId === slot.id
                          ? "Confirm decline"
                          : "Decline coverage"
                      }
                      secondary
                      disabled={Boolean(busy)}
                      onPress={() => void respond(slot, "declined")}
                    />
                  </Card>
                )}

                {owner && backupRequest && (
                  <Card
                    style={{
                      backgroundColor: themeSurface(backupRequest.status === "filled" ? "#EAF4EF" : "#F7F1F8"),
                    }}
                  >
                    <View style={S.between}>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={S.eyebrow}>
                          BACKUP RESPONSE COMMAND CENTER
                        </Text>
                        <Text style={S.h3}>
                          {backupRequest.status === "filled"
                            ? "Coverage secured"
                            : backupRequest.status === "cancelled"
                              ? "Backup request closed"
                              : coverageEscalationLabel(
                                  currentEscalationStage,
                                )}
                        </Text>
                        <Txt style={S.small}>
                          {coverageWindowCountdownLabel(
                            backupRequest,
                            new Date(clockMs),
                          )}
                        </Txt>
                      </View>
                      <Icon
                        name={
                          backupRequest.status === "filled"
                            ? "shield-checkmark-outline"
                            : currentEscalationStage === 3
                              ? "alarm-outline"
                              : "radio-outline"
                        }
                        color={
                          backupRequest.status === "filled"
                            ? C.green
                            : currentEscalationStage === 3
                              ? C.rose
                              : C.purple
                        }
                      />
                    </View>

                    <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                      <View style={[S.pill, { backgroundColor: themeBackground(C.white) }]}>
                        <Txt style={S.small}>
                          {commandParticipants.filter(
                            (item) => item.firstNotifiedAt,
                          ).length} notified
                        </Txt>
                      </View>
                      <View style={[S.pill, { backgroundColor: themeBackground(C.white) }]}>
                        <Txt style={S.small}>
                          {commandParticipants.filter(
                            (item) => item.response === "declined",
                          ).length} declined
                        </Txt>
                      </View>
                      <View style={[S.pill, { backgroundColor: themeBackground(C.white) }]}>
                        <Txt style={S.small}>
                          {commandParticipants.filter(
                            (item) => item.isClaimed,
                          ).length} secured
                        </Txt>
                      </View>
                    </View>

                    {!commandParticipants.length ? (
                      <Txt style={S.small}>
                        No backup caregiver activity has been recorded yet.
                        The live escalation engine will add contacts here as
                        notifications are sent.
                      </Txt>
                    ) : (
                      commandParticipants.map((participant) => (
                        <Card
                          key={participant.userId}
                          style={{ backgroundColor: themeBackground(C.white) }}
                        >
                          <View style={S.between}>
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text style={S.h3}>
                                {participant.displayName}
                              </Text>
                              <Txt style={S.small}>
                                {participant.isClaimed
                                  ? "Secured coverage"
                                  : participant.response === "declined"
                                    ? "Declined"
                                    : participant.response === "accepted"
                                      ? "Accepted"
                                      : participant.firstNotifiedAt
                                        ? "Notified · awaiting response"
                                        : "Backup activity recorded"}
                              </Txt>
                            </View>
                            <Icon
                              name={
                                participant.isClaimed
                                  ? "checkmark-circle-outline"
                                  : participant.response === "declined"
                                    ? "close-circle-outline"
                                    : "notifications-outline"
                              }
                              color={
                                participant.isClaimed
                                  ? C.green
                                  : participant.response === "declined"
                                    ? C.rose
                                    : C.purple
                              }
                            />
                          </View>

                          {participant.firstNotifiedAt && (
                            <Txt style={S.small}>
                              First notified ·{" "}
                              {new Date(
                                participant.firstNotifiedAt,
                              ).toLocaleString()}
                              {participant.notificationCount > 1
                                ? " · " +
                                  participant.notificationCount +
                                  " notifications"
                                : ""}
                            </Txt>
                          )}

                          {participant.highestEscalationStage && (
                            <Txt style={S.small}>
                              Highest escalation reached · Stage{" "}
                              {participant.highestEscalationStage}
                            </Txt>
                          )}

                          {participant.respondedAt && (
                            <Txt style={S.small}>
                              Responded ·{" "}
                              {new Date(
                                participant.respondedAt,
                              ).toLocaleString()}
                            </Txt>
                          )}

                          {participant.isClaimed &&
                            participant.claimedAt && (
                              <Txt style={S.small}>
                                Coverage secured ·{" "}
                                {new Date(
                                  participant.claimedAt,
                                ).toLocaleString()}
                              </Txt>
                            )}

                          {Boolean(participant.responseNote) && (
                            <Txt style={S.small}>
                              Response note · {participant.responseNote}
                            </Txt>
                          )}
                        </Card>
                      ))
                    )}
                  </Card>
                )}

                {(slot.status === "declined" ||
                  slot.status === "open_coverage") && (
                  <Button
                    title="Open Coverage board"
                    secondary
                    icon="megaphone-outline"
                    onPress={() => n.navigate("CareCoverageRequests")}
                  />
                )}
              </Card>
            );
          })}
        </>
      ) : (
        <>
          <Section title={owner ? "Owner review" : "Coverage preview"} />

          {nothingSetUp ? (
            <Card>
              <Icon name="calendar-outline" />
              <Text style={S.h3}>No care times are set up for this week.</Text>
              <Txt>
                Add the times when someone needs to be there. You can then plan
                who covers each one.
              </Txt>
              {!viewer && (
                <Button
                  title="Add care times"
                  onPress={() => n.navigate("CareCoverageRequirements")}
                />
              )}
            </Card>
          ) : !planningNeeds.length ? (
            <Card style={{ backgroundColor: themeBackground("#EAF4EF") }}>
              <Icon name="shield-checkmark-outline" color={themeForeground("#2D7656")} />
              <Text style={S.h3}>No weekly coverage gaps need approval.</Text>
              <Txt>
                Recurring required-care windows and open coverage needs are
                already covered for this week.
              </Txt>
            </Card>
          ) : (
            <>
              <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                <Card style={{ flex: 1, minWidth: 105 }}>
                  <Text style={S.eyebrow}>SLOTS</Text>
                  <Text style={S.h2}>{planningNeeds.length}</Text>
                  <Txt style={S.small}>Need review</Txt>
                </Card>
                <Card style={{ flex: 1, minWidth: 105 }}>
                  <Text style={S.eyebrow}>ASSIGNED</Text>
                  <Text style={S.h2}>{readyCount}</Text>
                  <Txt style={S.small}>Recorded match</Txt>
                </Card>
                <Card style={{ flex: 1, minWidth: 105 }}>
                  <Text style={S.eyebrow}>OPEN</Text>
                  <Text style={S.h2}>{unassignedCount}</Text>
                  <Txt style={S.small}>Will need backup</Txt>
                </Card>
              </View>

              {owner && (
                <>
                  <Field
                    label="Weekly plan note · optional"
                    value={planNote}
                    onChange={(value) => setPlanNote(value.slice(0, 2000))}
                    multiline
                  />
                  <Card style={{ backgroundColor: themeBackground("#F7F1F8") }}>
                    <Icon name="timer-outline" />
                    <Text style={S.h3}>Caregiver response deadline</Text>
                    <Txt>
                      Pending caregiver reservations automatically leave the
                      reserved state at this cutoff, move into Open Coverage,
                      notify backups, and join the existing escalation engine.
                    </Txt>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Field
                          label="Deadline date · YYYY-MM-DD"
                          value={deadlineDate}
                          onChange={(value) =>
                            setDeadlineDate(value.slice(0, 10))
                          }
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Field
                          label="Time · HH:MM"
                          value={deadlineTime}
                          onChange={(value) =>
                            setDeadlineTime(value.slice(0, 5))
                          }
                        />
                      </View>
                    </View>
                    <Txt style={S.small}>
                      The suggested cutoff leaves time for backup coverage
                      before the earliest assigned slot whenever possible.
                      Caregivers who are still pending receive automatic
                      reminders at 6 hours and 1 hour before the cutoff.
                    </Txt>
                  </Card>
                </>
              )}

              {planningNeeds.map((need: SmartCoverageNeed) => {
                const selectedId = Object.prototype.hasOwnProperty.call(
                  selected,
                  need.id,
                )
                  ? selected[need.id]
                  : need.recommendedUserId;

                return (
                  <Card key={need.id}>
                    <Text style={S.eyebrow}>
                      {need.source === "coverage_requirement"
                        ? "RECURRING CARE GAP"
                        : "OPEN COVERAGE WINDOW"}
                    </Text>
                    <Text style={S.h2}>{need.label}</Text>
                    <Txt style={S.small}>
                      {new Date(need.startsAt).toLocaleString()} →{" "}
                      {new Date(need.endsAt).toLocaleString()}
                    </Txt>
                    {Boolean(need.note) && <Txt>{need.note}</Txt>}

                    <Text style={S.h3}>Planned caregiver</Text>

                    {owner && (
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ selected: selectedId === null }}
                        onPress={() =>
                          setSelected((current) => ({
                            ...current,
                            [need.id]: null,
                          }))
                        }
                        style={[
                          S.card,
                          {
                            padding: 12,
                            borderColor:
                              selectedId === null ? C.purple : C.line,
                            backgroundColor: themeSurface(selectedId === null ? "#F7F1F8" : C.white),
                          },
                        ]}
                      >
                        <View style={S.row}>
                          <Icon
                            name={
                              selectedId === null
                                ? "checkmark-circle"
                                : "ellipse-outline"
                            }
                            color={selectedId === null ? C.purple : C.muted}
                            size={19}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={S.h3}>Leave unassigned</Text>
                            <Txt style={S.small}>
                              Publishing will move this exact slot to Open
                              Coverage.
                            </Txt>
                          </View>
                        </View>
                      </Pressable>
                    )}

                    {need.candidates
                      .filter((candidate) => candidate.assignable)
                      .slice(0, 6)
                      .map((candidate) => {
                        const chosen = selectedId === candidate.userId;
                        return (
                          <Pressable
                            key={candidate.userId}
                            accessibilityRole={owner ? "radio" : undefined}
                            accessibilityState={
                              owner ? { selected: chosen } : undefined
                            }
                            disabled={!owner}
                            onPress={() =>
                              setSelected((current) => ({
                                ...current,
                                [need.id]: candidate.userId,
                              }))
                            }
                            style={[
                              S.card,
                              {
                                padding: 12,
                                borderColor: chosen ? C.purple : C.line,
                                backgroundColor: themeSurface(chosen ? "#F7F1F8" : C.white),
                              },
                            ]}
                          >
                            <View style={S.between}>
                              <View style={[S.row, { flex: 1 }]}>
                                {owner && (
                                  <Icon
                                    name={
                                      chosen
                                        ? "checkmark-circle"
                                        : "ellipse-outline"
                                    }
                                    color={chosen ? C.purple : C.muted}
                                    size={19}
                                  />
                                )}
                                <Text style={S.h3}>
                                  {candidate.displayName}
                                  {candidate.isCurrentUser ? " (me)" : ""}
                                </Text>
                              </View>
                              <View
                                style={[
                                  S.pill,
                                  {
                                    backgroundColor: themeSurface(candidate.fit === "preferred" ? "#EAF4EF" : C.lavender),
                                  },
                                ]}
                              >
                                <Text style={S.small}>
                                  {coverageBackupFitLabel(candidate.fit)}
                                </Text>
                              </View>
                            </View>
                          </Pressable>
                        );
                      })}

                    {!need.candidates.some(
                      (candidate) => candidate.assignable,
                    ) && (
                      <Card style={{ backgroundColor: themeBackground("#FFF1E5") }}>
                        <Txt>
                          No caregiver has recorded Preferred or Available time
                          for this entire slot. It can still be published to
                          Open Coverage.
                        </Txt>
                      </Card>
                    )}
                  </Card>
                );
              })}

              {owner && (
                <Card style={{ backgroundColor: themeSurface(C.lavender) }}>
                  <Text style={S.h3}>
                    {selectedPlan?.status === "draft"
                      ? "Draft saved"
                      : "Draft not saved yet"}
                  </Text>
                  <Txt>
                    Saving does not notify caregivers. Publishing sends the
                    approval requests and moves unassigned slots into Open
                    Coverage. Any unanswered assigned slot is automatically
                    released at the response deadline.
                  </Txt>
                  <Button
                    title={
                      busy === "save"
                        ? "Saving weekly draft…"
                        : selectedPlan?.status === "draft"
                          ? "Update weekly draft"
                          : "Save weekly draft"
                    }
                    disabled={Boolean(busy)}
                    icon="save-outline"
                    onPress={() => void saveDraft()}
                  />
                  {selectedPlan?.status === "draft" && (
                    <Button
                      title={
                        busy === "publish"
                          ? "Publishing week…"
                          : "Publish weekly coverage plan"
                      }
                      disabled={Boolean(busy)}
                      icon="send-outline"
                      onPress={() => void publishPlan()}
                    />
                  )}
                </Card>
              )}
            </>
          )}
        </>
      )}

      <Card style={{ backgroundColor: themeSurface(C.lavender) }}>
        <Icon name="information-circle-outline" />
        <Text style={S.h3}>Family coordination, not emergency monitoring.</Text>
        <Txt>
          A published plan records intended caregiver coverage. Caregivers
          still need to accept their assigned slots. Unanswered approvals are
          released to Open Coverage at the configured deadline, but EnVizion
          cannot verify physical presence until the normal shift check-in
          workflow is used.
        </Txt>
      </Card>
    </Page>
  );
}
