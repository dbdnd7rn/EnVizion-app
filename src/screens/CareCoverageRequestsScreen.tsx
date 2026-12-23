import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStack } from "../navigation";
import {
  cancelCareCoverageRequest,
  createCareCoverageRequest,
  loadCareCoverageRequests,
  respondCareCoverageRequest,
  type CareCoverageRequest,
  type CareCoverageRequestResponse,
} from "../careCoverageRequests";
import {
  coverageRequestDurationLabel,
  coverageRequestDurationMinutes,
  coverageRequestWindowState,
  latestCoverageResponseForUser,
  orderedCoverageRequests,
} from "../careCoverageRequestHelpers";
import {
  buildCoverageBackupMatches,
  coverageBackupFitLabel,
  coverageEscalationLabel,
  coverageEscalationLevel,
  escalationEligibleMatches,
} from "../careCoverageMatchingHelpers";
import {
  loadCareSchedule,
  type CareShift,
  type CaregiverAvailability,
  type CaregiverAvailabilityRule,
} from "../careSchedule";
import { currentCareTaskUserId } from "../careTasks";
import {
  loadCareTeam,
  type CareTeamRoster,
} from "../careTeam";
import {
  localDateTimeToIso,
  reminderLocalParts,
} from "../reminders";
import { supabase } from "../supabase";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { confirmAction } from "../confirmAction";
import { useCare } from "../store";
import { friendlyDay, friendlyRange, localDay, nextHour } from "../friendlyDates";
import {
  Actions,
  EndDayField,
  FormTitle,
  GroupTitle,
  Initial,
  LinkButton,
  List,
  ListRow,
  Loading,
  MoreOptions,
  PeriodFields,
  RowIcon,
  Summary,
  Tag,
  YesNo,
} from "../components/CareKit";
import { Button, C, Field, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

type Props = NativeStackScreenProps<RootStack, "CareCoverageRequests">;

type Draft = {
  label: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  note: string;
};

const defaultLabel = "Open caregiver coverage";

function blankDraft(startsAt?: string, endsAt?: string): Draft {
  const start = startsAt ? new Date(startsAt) : null;
  const end = endsAt ? new Date(endsAt) : null;
  const known = start && Number.isFinite(start.getTime()) ? start : null;
  const first = known
    ? reminderLocalParts(known.toISOString())
    : (({ day, time }) => ({ date: day, time }))(nextHour());
  const startIso = known?.toISOString() ?? localDateTimeToIso(first.date, first.time);
  const startMs = startIso ? new Date(startIso).getTime() : Date.now();
  const last = reminderLocalParts(
    (end && end.getTime() > startMs
      ? end
      : new Date(startMs + 2 * 60 * 60_000)
    ).toISOString(),
  );
  return {
    label: defaultLabel,
    startDate: first.date,
    startTime: first.time,
    endDate: last.date,
    endTime: last.time,
    note: "",
  };
}

const fitTone = {
  preferred: "good",
  available: "good",
  scheduled_conflict: "late",
  unavailable_conflict: "late",
  unspecified: "plain",
} as const;

export function CareCoverageRequestsScreen({ route }: Props) {
  const n = useNav();
  const { state } = useCare();
  const careRecipientId = state.careRecipientId;
  const viewer =
    state.accessRole === "viewer" || state.accessRole === "patient";
  const owner = state.accessRole === "owner";
  const initialStart = route.params?.startsAt;
  const initialEnd = route.params?.endsAt;

  const [requests, setRequests] = useState<CareCoverageRequest[]>([]);
  const [responses, setResponses] = useState<CareCoverageRequestResponse[]>([]);
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [availability, setAvailability] = useState<CaregiverAvailability[]>([]);
  const [recurringAvailability, setRecurringAvailability] = useState<
    CaregiverAvailabilityRule[]
  >([]);
  const [shifts, setShifts] = useState<CareShift[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(
    Boolean(!viewer && (initialStart || initialEnd)),
  );
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(() =>
    blankDraft(initialStart, initialEnd),
  );

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setRequests([]);
      setResponses([]);
      setRoster(null);
      setAvailability([]);
      setRecurringAvailability([]);
      setShifts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [coverage, team, userId, schedule] = await Promise.all([
        loadCareCoverageRequests(careRecipientId),
        loadCareTeam(careRecipientId),
        currentCareTaskUserId(),
        loadCareSchedule(careRecipientId),
      ]);
      setRequests(coverage.requests);
      setResponses(coverage.responses);
      setRoster(team);
      setAvailability(schedule.availability);
      setRecurringAvailability(schedule.recurringAvailability);
      setShifts(schedule.shifts);
      setCurrentUserId(userId);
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

    const channel = supabase
      .channel(`care-coverage-requests:${careRecipientId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_coverage_requests",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_coverage_request_responses",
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

  function memberName(userId: string | null) {
    if (!userId) return "Caregiver";
    const member = memberMap.get(userId);
    if (!member) return "Caregiver";
    return member.isCurrentUser ? "Me" : member.displayName || "Caregiver";
  }

  const ordered = useMemo(() => orderedCoverageRequests(requests), [requests]);

  async function publishRequest() {
    if (!careRecipientId || viewer || busy) return;

    const startsAt = localDateTimeToIso(draft.startDate, draft.startTime);
    const endsAt = localDateTimeToIso(draft.endDate, draft.endTime);

    if (!startsAt || !endsAt) {
      setMessage("That time does not exist on that day. Choose another time.");
      return;
    }

    if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      setMessage("The end must be after the start.");
      return;
    }

    if (new Date(endsAt).getTime() <= Date.now()) {
      setMessage("That time has already passed. Choose a later time.");
      return;
    }

    setBusy("publish");
    setMessage("");
    try {
      await createCareCoverageRequest({
        careRecipientId,
        label: draft.label,
        startsAt,
        endsAt,
        note: draft.note,
      });
      setFormOpen(false);
      setDraft(blankDraft());
      await refresh();
      setMessage(
        "Request sent. The first person who says yes gets the shift.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not send this request.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function respond(
    request: CareCoverageRequest,
    response: "accepted" | "declined",
  ) {
    if (viewer || busy) return;

    setBusy(`${response}:${request.id}`);
    setMessage("");
    try {
      const result = await respondCareCoverageRequest({
        requestId: request.id,
        response,
      });
      await refresh();

      if (response === "accepted") {
        setMessage(
          result.shiftId
            ? "Thank you. The shift is yours and it is on the schedule."
            : "Thank you. The shift is yours.",
        );
      } else {
        setMessage(
          "Okay. You can still say yes later if no one takes it.",
        );
      }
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

  async function cancel(request: CareCoverageRequest) {
    if (viewer || busy) return;

    const confirmed = await confirmAction({
      title: "Cancel this request for help?",
      message: `Caregivers will no longer be able to take this shift.`,
      confirmLabel: "Yes, cancel the request",
      cancelLabel: "Keep the request",
    });
    if (!confirmed) return;

    setBusy(`cancel:${request.id}`);
    setMessage("");
    try {
      await cancelCareCoverageRequest(request.id);
      await refresh();
      setMessage("Request cancelled.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not cancel this request.",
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
          detail="Requests belong to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="the coverage requests"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  if (formOpen && !viewer) {
    return (
      <Page resetKey="form" notice={message} onDismissNotice={() => setMessage("")}>
        <FormTitle title="Ask for help" onClose={() => setFormOpen(false)} />
        <Txt>Everyone on the care team will see this. The first person who says yes gets the shift.</Txt>
        <PeriodFields
          value={draft}
          onChange={(period) => setDraft((current) => ({ ...current, ...period }))}
        />
        <Field
          label="What should they know?"
          value={draft.note}
          onChange={(value) =>
            setDraft((current) => ({ ...current, note: value.slice(0, 4000) }))
          }
          multiline
        />
        <MoreOptions>
          <Field
            label="Name of the shift"
            value={draft.label}
            onChange={(value) =>
              setDraft((current) => ({ ...current, label: value.slice(0, 160) }))
            }
          />
          <EndDayField
            value={draft}
            onChange={(period) => setDraft((current) => ({ ...current, ...period }))}
          />
        </MoreOptions>
        <Button
          title={busy === "publish" ? "Sending…" : "Send request"}
          disabled={Boolean(busy)}
          onPress={() => void publishRequest()}
        />
      </Page>
    );
  }

  const now = new Date(clock);
  const stillOpen = (request: CareCoverageRequest) =>
    request.status === "open" && coverageRequestWindowState(request, now) !== "ended";
  const open = ordered.filter(stillOpen);
  const waiting = ordered.filter((request) => request.status === "reserved");
  const past = ordered
    .filter((request) => !stillOpen(request) && request.status !== "reserved")
    .slice(0, 30);

  const when = (request: CareCoverageRequest) =>
    `${friendlyDay(localDay(new Date(request.startsAt)))}, ${friendlyRange(request.startsAt, request.endsAt)}`;
  const nameOf = (request: CareCoverageRequest) =>
    request.label === defaultLabel ? "" : request.label;

  function openRequest(request: CareCoverageRequest) {
    const level = coverageEscalationLevel(request, now);
    const urgent = level === "active_unfilled" || level === "starts_soon";
    const matches = buildCoverageBackupMatches({
      request,
      members: roster?.members ?? [],
      availability,
      recurringAvailability,
      shifts,
      responses,
    });
    const reminded = escalationEligibleMatches(matches, level).length;
    const mine = matches.find((match) => match.userId === currentUserId);
    const myResponse = latestCoverageResponseForUser(responses, request.id, currentUserId);
    const others = matches.filter((match) => !match.isCurrentUser);
    const showing = openId === request.id;

    return (
      <List key={request.id} tone={urgent ? "late" : undefined}>
        <View style={{ padding: 16, gap: 12 }}>
          <View style={{ gap: 3 }}>
            <Text style={[S.h2, { fontSize: 18 }]}>{when(request)}</Text>
            <Txt>
              {[
                nameOf(request),
                coverageRequestDurationLabel(coverageRequestDurationMinutes(request)),
                `Asked by ${memberName(request.createdBy).replace(/^Me$/, "you")}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Txt>
            {level !== "standard" && level !== "watch" && (
              <Text style={[S.h3, { color: urgent ? C.rose : C.deep }]}>
                {coverageEscalationLabel(level)}
              </Text>
            )}
          </View>
          {Boolean(request.note) && (
            <Text style={[S.body, { color: C.ink }]}>{request.note}</Text>
          )}

          {!viewer && (
            <>
              {mine?.fit === "scheduled_conflict" && (
                <Text style={[S.body, { color: C.rose }]}>
                  You have another shift at this time, so you cannot take this one.
                </Text>
              )}
              {mine?.fit === "unavailable_conflict" && (
                <Text style={[S.body, { color: C.rose }]}>
                  You said you cannot help at this time. Say yes only if that changed.
                </Text>
              )}
              {myResponse?.response === "declined" ? (
                <>
                  <Txt>You said no. You can still take it.</Txt>
                  <Button
                    title={busy === `accepted:${request.id}` ? "Saving…" : "I can do it now"}
                    secondary
                    disabled={Boolean(busy) || mine?.fit === "scheduled_conflict"}
                    onPress={() => void respond(request, "accepted")}
                  />
                </>
              ) : (
                <YesNo
                  yes={busy === `accepted:${request.id}` ? "Saving…" : "I can do it"}
                  no={busy === `declined:${request.id}` ? "Saving…" : "I can’t"}
                  disabled={Boolean(busy)}
                  yesDisabled={mine?.fit === "scheduled_conflict"}
                  onYes={() => void respond(request, "accepted")}
                  onNo={() => void respond(request, "declined")}
                />
              )}
            </>
          )}
        </View>
        <ListRow
          title="Who else could help?"
          expanded={showing}
          onPress={() => setOpenId(showing ? null : request.id)}
        >
          {others.length ? (
            others.slice(0, 6).map((match) => (
              <View key={match.userId} style={{ gap: 4 }}>
                <View style={[S.row, { gap: 10 }]}>
                  <Initial name={match.displayName} size={34} />
                  <Text style={[S.h3, { flex: 1 }]}>{match.displayName}</Text>
                  <Tag tone={match.declined ? "late" : fitTone[match.fit]}>
                    {match.declined ? "Said no" : coverageBackupFitLabel(match.fit)}
                  </Tag>
                </View>
                {Boolean(match.overlappingShiftLabel) && (
                  <Txt>Has another shift: {match.overlappingShiftLabel}</Txt>
                )}
                {Boolean(match.availabilityNote) && <Txt>“{match.availabilityNote}”</Txt>}
              </View>
            ))
          ) : (
            <Txt>There is no one else on the care team yet.</Txt>
          )}
          {reminded > 0 && (
            <Txt>
              The app can remind {reminded} {reminded === 1 ? "person" : "people"} about this.
            </Txt>
          )}
          {request.status === "open" &&
            !viewer &&
            (owner || request.createdBy === currentUserId) && (
              <Actions>
                <LinkButton
                  title="Cancel this request"
                  tone="late"
                  disabled={Boolean(busy)}
                  onPress={() => void cancel(request)}
                />
              </Actions>
            )}
        </ListRow>
      </List>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={
          loading && !requests.length
            ? "Shifts that need someone"
            : open.length
              ? `${open.length} ${open.length === 1 ? "shift needs" : "shifts need"} someone`
              : "No shift needs someone"
        }
        detail="Say yes to take a shift, or ask the care team for help."
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {viewer ? (
        <Txt>You can see the requests here. The caregivers answer them.</Txt>
      ) : (
        <Button
          title="Ask for help"
          icon="add"
          onPress={() => {
            setDraft(blankDraft());
            setFormOpen(true);
            setMessage("");
          }}
        />
      )}

      {loading && !requests.length ? (
        <Loading>Getting the requests…</Loading>
      ) : (
        <>
          {open.map(openRequest)}
          {waiting.length > 0 && (
            <>
              <GroupTitle>Waiting for the weekly plan</GroupTitle>
              <List>
                {waiting.map((request) => (
                  <ListRow
                    key={request.id}
                    left={<RowIcon name="calendar-outline" />}
                    title={when(request)}
                    detail="The person chosen can say yes or no in the weekly plan"
                    onPress={() => n.navigate("WeeklyCoveragePlan")}
                  />
                ))}
              </List>
            </>
          )}
          {past.length > 0 && (
            <>
              <GroupTitle>Before</GroupTitle>
              <List>
                {past.map((request) => (
                  <ListRow
                    key={request.id}
                    left={
                      request.status === "filled" ? (
                        <Initial name={memberName(request.claimedBy)} />
                      ) : (
                        <RowIcon name="close" />
                      )
                    }
                    title={when(request)}
                    detail={
                      request.status === "filled"
                        ? `${memberName(request.claimedBy).replace(/^Me$/, "You")} took it`
                        : request.status === "cancelled"
                          ? "Cancelled"
                          : "No one took it in time"
                    }
                  />
                ))}
              </List>
            </>
          )}
        </>
      )}

      <List>
        <ListRow
          left={<RowIcon name="calendar-outline" />}
          title="See the schedule"
          onPress={() => n.navigate("CareSchedule")}
        />
        <ListRow
          left={<RowIcon name="people-outline" />}
          title="Who is here now"
          onPress={() => n.navigate("CareContinuity")}
        />
        {owner && (
          <ListRow
            left={<RowIcon name="bar-chart-outline" />}
            title="How well shifts were filled"
            onPress={() => n.navigate("CoverageInsights")}
          />
        )}
      </List>
      <Txt style={S.small}>
        In an emergency, call your local emergency number. This page does not send help.
      </Txt>
    </Page>
  );
}
