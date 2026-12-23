import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  assignCareCoverageRequest,
  loadCareCoverageRequests,
  type CareCoverageRequest,
  type CareCoverageRequestResponse,
} from "../careCoverageRequests";
import {
  loadCareCoverageRequirementOccurrences,
  scheduleCareCoverageRequirementGap,
  type CareCoverageRequirementOccurrence,
} from "../careCoverageRequirements";
import { coverageBackupFitLabel } from "../careCoverageMatchingHelpers";
import {
  loadCareSchedule,
  type CareShift,
  type CaregiverAvailability,
  type CaregiverAvailabilityRule,
} from "../careSchedule";
import { loadCareTasks, type CareTask } from "../careTasks";
import { loadCareTeam, type CareTeamRoster } from "../careTeam";
import {
  buildSmartCoveragePlan,
  type SmartCoverageCandidate,
  type SmartCoverageNeed,
} from "../smartCoveragePlannerHelpers";
import { uncoveredUpcomingTasks } from "../careScheduleHelpers";
import { supabase } from "../supabase";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { confirmAction } from "../confirmAction";
import { useCare } from "../store";
import { friendlyDateTime, friendlyDay, friendlyRange, localDay } from "../friendlyDates";
import {
  Actions,
  Empty,
  Initial,
  LinkButton,
  List,
  ListRow,
  Loading,
  RowIcon,
  Summary,
  Tag,
} from "../components/CareKit";
import { Button, C, Icon, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

const fitTone = {
  preferred: "good",
  available: "good",
  scheduled_conflict: "late",
  unavailable_conflict: "late",
  unspecified: "plain",
} as const;

export function SmartCoveragePlannerScreen() {
  const n = useNav();
  const { state } = useCare();
  const careRecipientId = state.careRecipientId;
  const owner = state.accessRole === "owner";
  const viewer =
    state.accessRole === "viewer" || state.accessRole === "patient";

  const [requests, setRequests] = useState<CareCoverageRequest[]>([]);
  const [responses, setResponses] = useState<CareCoverageRequestResponse[]>([]);
  const [tasks, setTasks] = useState<CareTask[]>([]);
  const [requirementOccurrences, setRequirementOccurrences] = useState<
    CareCoverageRequirementOccurrence[]
  >([]);
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [availability, setAvailability] = useState<CaregiverAvailability[]>([]);
  const [recurringAvailability, setRecurringAvailability] = useState<
    CaregiverAvailabilityRule[]
  >([]);
  const [shifts, setShifts] = useState<CareShift[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [clock, setClock] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [othersId, setOthersId] = useState<string | null>(null);

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setRequests([]);
      setResponses([]);
      setTasks([]);
      setRequirementOccurrences([]);
      setRoster(null);
      setAvailability([]);
      setRecurringAvailability([]);
      setShifts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const occurrenceStart = new Date();
      const occurrenceEnd = new Date(
        occurrenceStart.getTime() + 8 * 24 * 60 * 60_000,
      );
      const [coverage, schedule, taskRows, team, occurrences] =
        await Promise.all([
          loadCareCoverageRequests(careRecipientId),
          loadCareSchedule(careRecipientId),
          loadCareTasks(careRecipientId),
          loadCareTeam(careRecipientId),
          loadCareCoverageRequirementOccurrences({
            careRecipientId,
            startsAt: occurrenceStart.toISOString(),
            endsAt: occurrenceEnd.toISOString(),
          }),
        ]);

      setRequests(coverage.requests);
      setResponses(coverage.responses);
      setTasks(taskRows);
      setRequirementOccurrences(occurrences);
      setRoster(team);
      setAvailability(schedule.availability);
      setRecurringAvailability(schedule.recurringAvailability);
      setShifts(schedule.shifts);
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
    const timer = setInterval(() => setClock(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!careRecipientId) return;

    const tables = [
      "care_coverage_requests",
      "care_coverage_request_responses",
      "care_coverage_requirements",
      "caregiver_availability",
      "caregiver_availability_rules",
      "care_shifts",
      "care_tasks",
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
      supabase.channel("smart-coverage-planner:" + careRecipientId),
    );

    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [careRecipientId, refresh]);

  const plan = useMemo(
    () =>
      buildSmartCoveragePlan({
        requests,
        responses,
        requirementOccurrences,
        tasks,
        members: roster?.members ?? [],
        availability,
        recurringAvailability,
        shifts,
        now: new Date(clock),
        horizonDays: 7,
      }),
    [
      availability,
      clock,
      recurringAvailability,
      requirementOccurrences,
      requests,
      responses,
      roster,
      shifts,
      tasks,
    ],
  );

  const nothingToCover =
    !requirementOccurrences.length &&
    !requests.some((request) => new Date(request.endsAt).getTime() > clock) &&
    !uncoveredUpcomingTasks(tasks, [], new Date(clock)).length;

  useEffect(() => {
    setSelected((previous) => {
      const next: Record<string, string> = {};
      for (const need of plan) {
        const existing = previous[need.id];
        if (
          existing &&
          need.candidates.some(
            (candidate) => candidate.userId === existing && candidate.assignable,
          )
        ) {
          next[need.id] = existing;
        } else if (need.recommendedUserId) {
          next[need.id] = need.recommendedUserId;
        }
      }
      return next;
    });
  }, [plan]);

  async function confirmCoverage(need: SmartCoverageNeed) {
    if (
      !owner ||
      (need.source !== "coverage_request" &&
        need.source !== "coverage_requirement") ||
      busy
    ) {
      return;
    }

    const caregiverId = selected[need.id] ?? need.recommendedUserId;
    const candidate = need.candidates.find(
      (item) => item.userId === caregiverId,
    );

    if (!caregiverId || !candidate?.assignable) {
      setMessage(
        "Choose someone who said they are free at this time.",
      );
      return;
    }

    const confirmed = await confirmAction({
      title: `Schedule ${candidate.displayName} for this time?`,
      message: `${candidate.displayName} will be put on the schedule from ${new Date(need.startsAt).toLocaleString([], { weekday: "long", hour: "numeric", minute: "2-digit" })} to ${new Date(need.endsAt).toLocaleString([], { weekday: "long", hour: "numeric", minute: "2-digit" })}.`,
      confirmLabel: `Yes, schedule ${candidate.displayName}`,
      cancelLabel: "Not now",
    });
    if (!confirmed) return;

    setBusy(need.id);
    setMessage("");
    try {
      if (need.source === "coverage_request") {
        await assignCareCoverageRequest({
          requestId: need.sourceId,
          caregiverId,
          note: "Assigned from Smart Coverage Planner",
        });
      } else {
        await scheduleCareCoverageRequirementGap({
          requirementId: need.sourceId,
          caregiverId,
          startsAt: need.startsAt,
          endsAt: need.endsAt,
          note: "Scheduled from Smart Coverage Planner",
        });
      }

      await refresh();
      setMessage(`${candidate.displayName} is now on the schedule for this time.`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not add this shift.",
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
          detail="This plan belongs to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="the plan"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  function needRow(need: SmartCoverageNeed, index: number) {
    const selectedUserId = selected[need.id] ?? need.recommendedUserId ?? null;
    const chosen = need.candidates.find((item) => item.userId === selectedUserId);
    const canChoose = owner && need.exactWindow;
    const isTask =
      need.source !== "coverage_request" && need.source !== "coverage_requirement";
    const day = friendlyDay(localDay(new Date(need.startsAt)));
    // People who are free come first; the rest stay behind one tap.
    const free = need.candidates.filter((item) => item.assignable);
    const others = need.candidates.filter((item) => !item.assignable);
    const expanded = openId === null ? index === 0 : openId === need.id;
    const showOthers = othersId === need.id;

    const person = (item: (typeof need.candidates)[number]) => {
      const canSelect = canChoose && item.assignable;
      const isSelected = canSelect && item.userId === selectedUserId;
      return (
        <Pressable
          key={item.userId}
          accessibilityRole={canSelect ? "radio" : undefined}
          accessibilityState={canSelect ? { selected: isSelected, checked: isSelected } : undefined}
          disabled={!canSelect}
          onPress={() =>
            setSelected((value) => ({ ...value, [need.id]: item.userId }))
          }
          style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 11 }}
        >
          <Initial name={item.displayName} size={38} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={S.h3}>{item.isCurrentUser ? "Me" : item.displayName}</Text>
            <Tag tone={item.declined ? "late" : fitTone[item.fit]}>
              {item.declined ? "Said no" : coverageBackupFitLabel(item.fit)}
            </Tag>
            {Boolean(item.overlappingShiftLabel) && (
              <Txt>Has another shift: {item.overlappingShiftLabel}</Txt>
            )}
            {Boolean(item.availabilityNote) && <Txt>“{item.availabilityNote}”</Txt>}
          </View>
          {canSelect && (
            <Icon
              name={isSelected ? "checkmark-circle" : "ellipse-outline"}
              color={isSelected ? C.purple : C.muted}
              size={26}
            />
          )}
        </Pressable>
      );
    };

    return (
      <ListRow
        key={need.id}
        left={<RowIcon name={isTask ? "checkbox-outline" : "calendar-outline"} />}
        title={
          need.exactWindow
            ? `${day}, ${friendlyRange(need.startsAt, need.endsAt)}`
            : friendlyDateTime(need.taskDueAt || need.startsAt)
        }
        detail={isTask ? `Task: ${need.label}` : need.label}
        expanded={expanded}
        onPress={() => setOpenId(expanded ? "" : need.id)}
      >
          {Boolean(need.note) && (
            <Text style={[S.body, { color: C.ink }]}>{need.note}</Text>
          )}
          {free.length ? (
            free.slice(0, 5).map(person)
          ) : (
            <Txt>No one has said they are free at this time.</Txt>
          )}
          {canChoose && chosen?.assignable && (
            <Button
              title={
                busy === need.id
                  ? "Adding…"
                  : `Give this shift to ${chosen.isCurrentUser ? "me" : chosen.displayName}`
              }
              disabled={Boolean(busy)}
              onPress={() => void confirmCoverage(need)}
            />
          )}
          {!viewer && (
            <Actions>
              {need.source === "coverage_request" ? (
                <LinkButton
                  title="See the request"
                  icon="megaphone-outline"
                  onPress={() => n.navigate("CareCoverageRequests")}
                />
              ) : (
                <LinkButton
                  title="Ask the care team"
                  icon="megaphone-outline"
                  onPress={() =>
                    n.navigate(
                      "CareCoverageRequests",
                      isTask
                        ? { startsAt: need.taskDueAt || need.startsAt }
                        : { startsAt: need.startsAt, endsAt: need.endsAt },
                    )
                  }
                />
              )}
              {isTask && need.taskAssignedTo && !need.recommendedUserId && (
                <LinkButton
                  title="See the task"
                  icon="checkbox-outline"
                  onPress={() => n.navigate("CareTasks")}
                />
              )}
            </Actions>
          )}
        {others.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showOthers }}
            onPress={() => setOthersId(showOthers ? null : need.id)}
            style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 7 }}
          >
            <Text style={[S.h3, { fontSize: 14, color: C.purple }]}>
              Other people ({others.length})
            </Text>
            <Icon name={showOthers ? "chevron-up" : "chevron-down"} size={17} />
          </Pressable>
        )}
        {showOthers && others.slice(0, 5).map(person)}
      </ListRow>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={
          loading && !roster
            ? "Find someone"
            : plan.length
              ? `${plan.length} ${plan.length === 1 ? "time has" : "times have"} no one yet`
              : nothingToCover
                ? "Nothing to check yet"
                : "Every time has someone"
        }
        detail={
          owner
            ? "In the next 7 days. Pick a person, and nothing changes until you confirm."
            : "In the next 7 days. The main caregiver chooses who takes each time."
        }
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {loading && !roster ? (
        <Loading>Looking at the next 7 days…</Loading>
      ) : nothingToCover ? (
        <>
          <Empty
            title="Tell the app when someone must be there."
            detail="Then this page shows which times have no one, and who could help."
          />
          {!viewer && (
            <Button
              title="Add a time"
              icon="add"
              onPress={() => n.navigate("CareCoverageRequirements")}
            />
          )}
        </>
      ) : !plan.length ? (
        <Empty
          title="Someone is planned for everything."
          detail="All the times and tasks you added for the next 7 days have a person."
        />
      ) : (
        <List>{plan.map(needRow)}</List>
      )}

      <List>
        <ListRow left={<RowIcon name="checkmark-done-outline" />} title="Plan next week" onPress={() => n.navigate("WeeklyCoveragePlan")} />
        <ListRow left={<RowIcon name="repeat-outline" />} title="Times that need someone" onPress={() => n.navigate("CareCoverageRequirements")} />
        <ListRow left={<RowIcon name="telescope-outline" />} title="Look further ahead" onPress={() => n.navigate("CoverageForecast")} />
        <ListRow left={<RowIcon name="calendar-outline" />} title="See the schedule" onPress={() => n.navigate("CareSchedule")} />
      </List>
      <Txt style={S.small}>
        This is a plan. It cannot tell you for certain that someone is there.
      </Txt>
    </Page>
  );
}
