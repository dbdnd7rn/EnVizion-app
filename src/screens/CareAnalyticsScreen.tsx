import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Text, View } from "react-native";
import {
  loadCareAnalyticsData,
  recordWeeklyAnalyticsReport,
  type CareAnalyticsData,
} from "../careAnalytics";
import {
  buildCaregiverAnalytics,
  buildWeeklyCoordinationReportHtml,
  missedCheckInShiftIds,
  weekPeriod,
  weeklyAnalyticsSummary,
} from "../careAnalyticsHelpers";
import {
  loadCareTeam,
  type CareTeamMember,
  type CareTeamRoster,
} from "../careTeam";
import { printHtmlResource } from "../printing";
import { useCare } from "../store";
import {
  addDays,
  friendlyDateTime,
  friendlyDay,
  friendlyRange,
  lengthOfTime,
  localDay,
} from "../friendlyDates";
import {
  Arrow,
  Empty,
  GroupTitle,
  Initial,
  LinkButton,
  List,
  ListRow,
  Loading,
  MoreOptions,
  RowIcon,
  Side,
  Summary,
} from "../components/CareKit";
import { Button, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

/** Always a date, never "Today", so both ends of a week read the same way. */
function friendlyDate(day: string) {
  return new Date(`${day}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function CareAnalyticsScreen() {
  const n = useNav();
  const { state } = useCare();
  const careRecipientId = state.careRecipientId;
  const viewer =
    state.accessRole === "viewer" || state.accessRole === "patient";

  const [weekOffset, setWeekOffset] = useState(0);
  const [data, setData] = useState<CareAnalyticsData | null>(null);
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");

  const period = useMemo(() => weekPeriod(weekOffset), [weekOffset]);
  const firstDay = localDay(period.start);
  const dates = `${friendlyDate(firstDay)} to ${friendlyDate(addDays(firstDay, 6))}`;

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setLoading(false);
      setData(null);
      setRoster(null);
      setLoadError("");
      return;
    }

    setLoading(true);
    setMessage("");
    setLoadError("");

    try {
      const [analytics, team] = await Promise.all([
        loadCareAnalyticsData({
          careRecipientId,
          startIso: period.startIso,
          endIso: period.endIso,
        }),
        loadCareTeam(careRecipientId),
      ]);
      setData(analytics);
      setRoster(team);
    } catch (error) {
      setData(null);
      setRoster(null);
      setLoadError(
        error instanceof Error
          ? error.message
          : "Check your internet connection, then try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [careRecipientId, period.endIso, period.startIso]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const caregivers = useMemo(() => {
    const active =
      roster?.members.filter(
        (member) =>
          (member.role === "owner" || member.role === "caregiver") &&
          member.status !== "revoked",
      ) ?? [];

    const idsFromData = new Set<string>();
    data?.shifts.forEach((item) => idsFromData.add(item.caregiverId));
    data?.attendance.forEach((item) => idsFromData.add(item.caregiverId));
    data?.completions.forEach((item) => {
      if (item.completedBy) idsFromData.add(item.completedBy);
    });
    data?.coverageEvents.forEach((item) => {
      if (item.assignedTo) idsFromData.add(item.assignedTo);
    });

    const map = new Map(active.map((member) => [member.userId, member]));
    idsFromData.forEach((userId) => {
      if (!map.has(userId)) {
        map.set(userId, {
          userId,
          displayName: "Someone who left the team",
          email: "",
          role: "caregiver",
          status: "revoked",
          invitedAt: null,
          acceptedAt: null,
          revokedAt: null,
          isCurrentUser: false,
        } as CareTeamMember);
      }
    });

    return Array.from(map.values()).filter(
      (member) =>
        member.role === "owner" ||
        member.role === "caregiver" ||
        idsFromData.has(member.userId),
    );
  }, [data, roster]);

  const caregiverMap = useMemo(
    () => new Map(caregivers.map((member) => [member.userId, member])),
    [caregivers],
  );

  const rows = useMemo(
    () =>
      data
        ? buildCaregiverAnalytics(
            data,
            caregivers.map((member) => member.userId),
            period.startIso,
            period.endIso,
          )
        : [],
    [caregivers, data, period.endIso, period.startIso],
  );

  const summary = useMemo(
    () =>
      data
        ? weeklyAnalyticsSummary(rows, data)
        : {
            scheduledMinutes: 0,
            actualMinutes: 0,
            completedTasks: 0,
            lateCheckIns: 0,
            missedCheckIns: 0,
            coverageGapEvents: 0,
          },
    [data, rows],
  );

  const taskMap = useMemo(
    () => new Map((data?.tasks ?? []).map((task) => [task.id, task])),
    [data],
  );

  const missedShiftIds = useMemo(
    () =>
      new Set(
        data
          ? missedCheckInShiftIds(
              data.shifts,
              data.attendance,
              period.startIso,
              period.endIso,
            )
          : [],
      ),
    [data, period.endIso, period.startIso],
  );

  const missedShifts = useMemo(
    () => data?.shifts.filter((shift) => missedShiftIds.has(shift.id)) ?? [],
    [data, missedShiftIds],
  );

  function caregiverName(userId: string) {
    const member = caregiverMap.get(userId);
    if (!member) return "Caregiver";
    return member.isCurrentUser ? "Me" : member.displayName || "Caregiver";
  }

  /** The name to print in a report that other people will read. */
  function recordedName(userId: string) {
    return caregiverMap.get(userId)?.displayName || "Caregiver";
  }

  async function exportReport() {
    if (!careRecipientId || !data || viewer || exporting) return;

    setExporting(true);
    setMessage("");
    try {
      const html = buildWeeklyCoordinationReportHtml({
        careRecipientName: state.careRecipientName || "Care profile",
        periodLabel: dates,
        generatedAt: new Date().toISOString(),
        rows,
        caregiverName: recordedName,
        data,
        summary,
      });

      await printHtmlResource("Weekly care report", html);
      await recordWeeklyAnalyticsReport(
        careRecipientId,
        period.startIso,
        period.endIso,
      );
      setMessage("Your report is ready.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not make the report.",
      );
    } finally {
      setExporting(false);
    }
  }

  if (!careRecipientId) {
    return (
      <Page>
        <Summary
          title="Choose who you care for first"
          detail="The week belongs to the person you are caring for."
        />
      </Page>
    );
  }

  const gaps = data?.coverageEvents ?? [];
  const problems = [
    summary.missedCheckIns
      ? `${summary.missedCheckIns} ${summary.missedCheckIns === 1 ? "shift" : "shifts"} with no check-in`
      : "",
    gaps.length ? `${gaps.length} ${gaps.length === 1 ? "task" : "tasks"} with no one there` : "",
  ].filter(Boolean);
  const place =
    weekOffset === 0 ? "This week" : weekOffset === -1 ? "Last week" : `${-weekOffset} weeks ago`;
  const showing = !loading && !loadError;

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={place}
        alert={showing && problems.length ? problems.join(", ") : undefined}
        detail={`${dates}${state.careRecipientName ? ` · ${state.careRecipientName}` : ""}`}
      />

      <Side>
        <Arrow
          label="Week before"
          icon="chevron-back"
          disabled={loading}
          onPress={() => setWeekOffset((value) => value - 1)}
        />
        <View style={{ flex: 1, justifyContent: "center" }}>
          <LinkButton
            title={weekOffset === 0 ? "This week" : "Back to this week"}
            disabled={loading || weekOffset === 0}
            onPress={() => setWeekOffset(0)}
          />
        </View>
        <Arrow
          label="Week after"
          icon="chevron-forward"
          disabled={loading || weekOffset === 0}
          onPress={() => setWeekOffset((value) => Math.min(0, value + 1))}
        />
      </Side>

      {loading ? (
        <Loading>Getting the week…</Loading>
      ) : loadError ? (
        <>
          <Empty title="We could not load this week." detail={loadError} />
          <Button title="Try again" onPress={() => void refresh()} />
        </>
      ) : (
        <>
          <List>
            <ListRow
              left={<RowIcon name="calendar-outline" />}
              title={lengthOfTime(summary.scheduledMinutes)}
              detail="Time planned"
            />
            <ListRow
              left={<RowIcon name="time-outline" />}
              title={lengthOfTime(summary.actualMinutes)}
              detail="Time checked in"
            />
            <ListRow
              left={<RowIcon name="checkbox-outline" />}
              title={`${summary.completedTasks} ${summary.completedTasks === 1 ? "task" : "tasks"}`}
              detail="Done"
            />
          </List>

          <GroupTitle>Who did what</GroupTitle>
          {rows.length ? (
            <List>
              {rows.map((row) => (
                <ListRow
                  key={row.caregiverId}
                  left={<Initial name={caregiverName(row.caregiverId)} />}
                  title={caregiverName(row.caregiverId)}
                  detail={
                    row.scheduledMinutes || row.actualMinutes || row.completedTasks
                      ? [
                          `${lengthOfTime(row.scheduledMinutes)} planned`,
                          `${lengthOfTime(row.actualMinutes)} checked in`,
                          `${row.completedTasks} ${row.completedTasks === 1 ? "task" : "tasks"} done`,
                        ].join(" · ")
                      : "Nothing this week"
                  }
                  alert={
                    [
                      row.lateCheckIns
                        ? `Late ${row.lateCheckIns === 1 ? "once" : `${row.lateCheckIns} times`}${
                            row.lateMinutes ? ` (${lengthOfTime(row.lateMinutes)})` : ""
                          }`
                        : "",
                      row.missedCheckIns
                        ? `${row.missedCheckIns} with no check-in`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ") || undefined
                  }
                />
              ))}
            </List>
          ) : (
            <Empty title="Nothing was written down this week." />
          )}

          {missedShifts.length > 0 && (
            <MoreOptions title={`Shifts with no check-in (${missedShifts.length})`}>
              <List>
                {missedShifts.map((shift) => (
                  <ListRow
                    key={shift.id}
                    left={<Initial name={caregiverName(shift.caregiverId)} />}
                    title={caregiverName(shift.caregiverId)}
                    detail={`${friendlyDay(localDay(new Date(shift.startsAt)))}, ${friendlyRange(shift.startsAt, shift.endsAt)}`}
                  />
                ))}
              </List>
            </MoreOptions>
          )}

          {gaps.length > 0 && (
            <MoreOptions title={`Tasks with no one there (${gaps.length})`}>
              <List>
                {gaps.map((event) => (
                  <ListRow
                    key={event.id}
                    left={<RowIcon name="alert-circle-outline" />}
                    title={taskMap.get(event.taskId)?.title || "Care task"}
                    detail={`${friendlyDateTime(event.taskDueAt)} · ${
                      event.assignedTo ? caregiverName(event.assignedTo) : "Anyone"
                    }`}
                  />
                ))}
              </List>
            </MoreOptions>
          )}

          {viewer ? (
            <Txt>The caregivers can print this week as a report.</Txt>
          ) : (
            <Button
              title={exporting ? "Getting it ready…" : "Print or save this week"}
              icon="print-outline"
              disabled={exporting}
              onPress={() => void exportReport()}
            />
          )}
        </>
      )}

      <List>
        <ListRow
          left={<RowIcon name="people-outline" />}
          title="Today’s shifts"
          onPress={() => n.navigate("CareShiftBoard")}
        />
      </List>

      <Text style={S.small}>
        These numbers help the family plan. They come only from check-ins in the app, so
        they are not proof of work or pay.
      </Text>
    </Page>
  );
}
