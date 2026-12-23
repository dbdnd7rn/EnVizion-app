import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import {
  completeCareReminder,
  createCareReminder,
  deleteCareReminder,
  detectedTimezone,
  dismissCareReminder,
  loadCareReminders,
  localDateTimeToIso,
  reminderLocalParts,
  reminderStatus,
  snoozeCareReminder,
  updateCareReminder,
  type CareReminder,
  type ReminderNotifyScope,
  type ReminderRecurrence,
  type ReminderType,
} from "../reminders";
import { supabase } from "../supabase";
import {
  addReminderToDeviceCalendar,
  exportCareAgendaToIcs,
} from "../deviceCalendar";
import {
  cacheCareCalendarOfflineSnapshot,
  loadCareCalendarOfflineSnapshot,
} from "../careCalendarOffline";
import { loadCareAgendaData, type CareAgendaData } from "../careAgenda";
import {
  agendaByDay,
  agendaCategories,
  agendaCategoryLabels,
  agendaRange,
  buildAgendaEvents,
  nextAgendaEvent,
  visibleAgendaEvents,
  type AgendaCategory,
  type AgendaEvent,
  type AgendaView,
} from "../careAgendaHelpers";
import { loadCareTeam, type CareTeamRoster } from "../careTeam";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { confirmAction } from "../confirmAction";
import { useCare } from "../store";
import {
  addDays,
  friendlyDateTime,
  friendlyDay,
  friendlyTime,
  inSentence,
  localDay,
} from "../friendlyDates";
import {
  Arrow,
  Choices,
  DayChoices,
  DayField,
  Empty,
  FormPart,
  FormTitle,
  GroupTitle,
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
} from "../components/CareKit";
import { Button, C, Field, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

const typeLabels: Record<ReminderType, string> = {
  general: "General",
  appointment: "Doctor visit",
  transition: "Home from hospital",
  medication_record: "Medicine",
};

const agendaIcons: Record<AgendaCategory, string> = {
  appointment: "calendar-outline",
  task: "checkbox-outline",
  shift: "people-outline",
  reminder: "notifications-outline",
  medication: "medical-outline",
  follow_up: "chatbubbles-outline",
  handoff: "swap-horizontal-outline",
};

function defaultLocalParts(offsetMinutes = 60) {
  const value = new Date(Date.now() + offsetMinutes * 60_000);
  const pad = (part: number) => String(part).padStart(2, "0");
  return {
    date: `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`,
    time: `${pad(value.getHours())}:${pad(value.getMinutes())}`,
  };
}

export function CareCalendarScreen() {
  const n = useNav();
  const { state } = useCare();
  const [items, setItems] = useState<CareReminder[]>([]);
  const [agendaData, setAgendaData] = useState<CareAgendaData>({
    appointments: [],
    tasks: [],
    shifts: [],
    handoffs: [],
    followUps: [],
  });
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [agendaView, setAgendaView] = useState<AgendaView>("day");
  const [agendaOffset, setAgendaOffset] = useState(0);
  const [show, setShow] = useState<"all" | AgendaCategory>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [usingOfflineCache, setUsingOfflineCache] = useState(false);
  const [offlineCachedAt, setOfflineCachedAt] = useState<string | null>(null);
  const [offlineEvents, setOfflineEvents] = useState<AgendaEvent[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const initial = defaultLocalParts();
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [type, setType] = useState<ReminderType>("general");
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [recurrence, setRecurrence] = useState<ReminderRecurrence>("none");
  const [notifyScope, setNotifyScope] =
    useState<ReminderNotifyScope>("creator");

  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";
  const careRecipientId = state.careRecipientId;
  const timezone = detectedTimezone();
  const range = useMemo(
    () => agendaRange(agendaView, new Date(), agendaOffset),
    [agendaOffset, agendaView],
  );

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId && `${careRecipientId}:${range.startIso}`,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setItems([]);
      setAgendaData({
        appointments: [],
        tasks: [],
        shifts: [],
        handoffs: [],
        followUps: [],
      });
      setRoster(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [reminders, agenda, team] = await Promise.all([
        loadCareReminders(careRecipientId),
        loadCareAgendaData({
          careRecipientId,
          rangeStartIso: range.startIso,
          rangeEndIso: range.endIso,
        }),
        loadCareTeam(careRecipientId),
      ]);
      setItems(reminders);
      setAgendaData(agenda);
      setRoster(team);
      setOfflineEvents([]);
      setUsingOfflineCache(false);
      setOfflineCachedAt(null);
      markLoaded();
    } catch {
      const cached = await loadCareCalendarOfflineSnapshot({
        careRecipientId,
        rangeStartIso: range.startIso,
        view: agendaView,
      });

      if (cached) {
        setItems(cached.reminders);
        setOfflineEvents(cached.events);
        setUsingOfflineCache(true);
        setOfflineCachedAt(cached.cachedAt);
        markLoaded();
      } else {
        markFailed();
      }
    } finally {
      setLoading(false);
    }
  }, [agendaView, careRecipientId, range.endIso, range.startIso, markFailed, markLoaded]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!careRecipientId) return;

    const channel = supabase
      .channel(`care-agenda:${careRecipientId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_reminders",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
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
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [careRecipientId, refresh]);

  const memberMap = useMemo(
    () => new Map((roster?.members ?? []).map((member) => [member.userId, member])),
    [roster],
  );

  function caregiverName(userId: string | null) {
    if (!userId) return "Anyone";
    const member = memberMap.get(userId);
    if (!member) return "Caregiver";
    return member.isCurrentUser ? "Me" : member.displayName || "Caregiver";
  }

  const liveAgendaEvents = useMemo(
    () =>
      buildAgendaEvents({
        data: agendaData,
        reminders: items,
        medications: state.medications,
        rangeStart: range.start,
        rangeEnd: range.end,
        caregiverName,
      }),
    [agendaData, items, memberMap, range.end, range.start, state.medications],
  );

  const agendaEvents = usingOfflineCache ? offlineEvents : liveAgendaEvents;

  const visibleEvents = useMemo(
    () => visibleAgendaEvents(agendaEvents, show === "all" ? [...agendaCategories] : [show]),
    [agendaEvents, show],
  );

  useEffect(() => {
    if (
      !careRecipientId ||
      loading ||
      usingOfflineCache ||
      !liveAgendaEvents.length
    ) {
      return;
    }

    void cacheCareCalendarOfflineSnapshot({
      careRecipientId,
      rangeStartIso: range.startIso,
      rangeEndIso: range.endIso,
      view: agendaView,
      events: liveAgendaEvents,
      reminders: items,
    }).then((cached) => {
      if (cached) setOfflineCachedAt(cached.cachedAt);
    });
  }, [
    agendaView,
    careRecipientId,
    items,
    liveAgendaEvents,
    loading,
    range.endIso,
    range.startIso,
    usingOfflineCache,
  ]);
  const groupedAgenda = useMemo(() => agendaByDay(visibleEvents), [visibleEvents]);
  const nextEvent = useMemo(
    () => nextAgendaEvent(visibleEvents),
    [visibleEvents],
  );

  function openAgendaEvent(event: AgendaEvent) {
    if (event.category === "appointment") n.navigate("Appointments");
    else if (event.category === "task") n.navigate("CareTasks");
    else if (event.category === "shift") n.navigate("CareSchedule");
    else if (event.category === "medication") n.navigate("Medications");
    else if (event.category === "follow_up") n.navigate("CareCommunicationLog");
    else if (event.category === "handoff") n.navigate("CareShiftBoard");
  }

  const active = useMemo(
    () =>
      items.filter(
        (item) =>
          reminderStatus(item) === "due" ||
          reminderStatus(item) === "upcoming",
      ),
    [items],
  );
  const history = useMemo(
    () =>
      items
        .filter((item) => {
          const status = reminderStatus(item);
          return status === "completed" || status === "dismissed";
        })
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        ),
    [items],
  );

  function resetForm() {
    const next = defaultLocalParts();
    setEditingId(null);
    setTitle("");
    setNote("");
    setType("general");
    setDate(next.date);
    setTime(next.time);
    setRecurrence("none");
    setNotifyScope("creator");
    setShowForm(false);
  }

  function openEdit(reminder: CareReminder) {
    const parts = reminderLocalParts(reminder.scheduledFor);
    setEditingId(reminder.id);
    setTitle(reminder.title);
    setNote(reminder.note);
    setType(reminder.reminderType);
    setDate(parts.date);
    setTime(parts.time);
    setRecurrence(reminder.recurrence);
    setNotifyScope(reminder.notifyScope);
    setShowForm(true);
  }

  /** The words we suggest for each kind of reminder. */
  function suggested(kind: ReminderType): { title: string; date?: string; time?: string } {
    if (kind === "appointment") {
      return {
        title: state.appointment.title
          ? `Get ready for ${state.appointment.title}`
          : "Get ready for the doctor visit",
        date: state.appointment.date || undefined,
        time: state.appointment.time || undefined,
      };
    }
    if (kind === "transition") return { title: "Check the coming-home list" };
    if (kind === "medication_record") return { title: "Write down medicine" };
    return { title: "" };
  }

  function chooseType(kind: ReminderType) {
    // Never replace words the person typed themselves.
    if (!editingId && title === suggested(type).title) {
      const next = suggested(kind);
      setTitle(next.title);
      if (next.date && next.date >= localDay(new Date())) {
        setDate(next.date);
        if (next.time) setTime(next.time.slice(0, 5));
      }
    }
    setType(kind);
  }

  function openAdd() {
    resetForm();
    // Start on the day being looked at, unless it has already passed.
    const shown = localDay(range.start);
    if (agendaView === "day" && shown > localDay(new Date())) setDate(shown);
    setMessage("");
    setShowForm(true);
  }

  async function run(task: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await task();
      setOpenId(null);
      setMessage(success);
      await refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not change this reminder.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function stopRepeating(reminder: CareReminder) {
    const confirmed = await confirmAction({
      title: "Stop this reminder?",
      message: `“${reminder.title}” will not come back again.`,
      confirmLabel: "Yes, stop it",
      cancelLabel: "Keep it",
    });
    if (!confirmed) return;
    await run(() => completeCareReminder(reminder.id), "The reminder has stopped.");
  }

  async function removeReminder(reminder: CareReminder) {
    const confirmed = await confirmAction({
      title: "Delete this reminder?",
      message: `“${reminder.title}” will be removed for everyone on the care team. This cannot be undone.`,
      confirmLabel: "Yes, delete it",
      cancelLabel: "Keep it",
    });
    if (!confirmed) return;
    await run(() => deleteCareReminder(reminder.id), "The reminder was deleted.");
  }

  async function exportCurrentAgenda() {
    setBusy(true);
    setMessage("");
    try {
      const result = await exportCareAgendaToIcs({
        events: visibleEvents,
        careRecipientName: state.careRecipientName || "Care profile",
        calendarLabel: `${state.careRecipientName || "Care"} · ${range.label}`,
        view: agendaView,
      });
      setMessage(
        `Your calendar file is ready, with ${result.eventCount} ${result.eventCount === 1 ? "thing" : "things"} in it.`,
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not make the calendar file.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!careRecipientId || readOnly) return;

    const scheduledFor = localDateTimeToIso(date, time);
    if (!title.trim()) {
      setMessage("Write what to remember first.");
      return;
    }
    if (!scheduledFor) {
      setMessage("Choose a day and a time.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      if (editingId) {
        await updateCareReminder(editingId, {
          title,
          note,
          reminderType: type,
          scheduledFor,
          timezone,
          recurrence,
          notifyScope,
        });
        setMessage("Your changes are saved.");
      } else {
        await createCareReminder({
          careRecipientId,
          title,
          note,
          reminderType: type,
          scheduledFor,
          timezone,
          recurrence,
          notifyScope,
        });
        setMessage("Reminder added.");
      }

      resetForm();
      await refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save this reminder.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!careRecipientId) {
    return (
      <Page>
        <Summary
          title="Choose who you care for first"
          detail="The calendar belongs to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="the care calendar"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  if (showForm && !readOnly) {
    return (
      <Page
        resetKey={editingId ?? "new"}
        notice={message}
        onDismissNotice={() => setMessage("")}
      >
        <FormTitle
          title={editingId ? "Change reminder" : "Add a reminder"}
          onClose={resetForm}
        />
        <FormPart title="What is it about?">
          <Choices
            options={(Object.keys(typeLabels) as ReminderType[]).map((value) => ({
              value,
              label: typeLabels[value],
            }))}
            value={type}
            disabled={busy}
            onChange={chooseType}
          />
        </FormPart>
        <Field label="What should we remind you of?" value={title} onChange={setTitle} />
        <FormPart title="When?">
          <DayChoices value={date} onChange={setDate} />
          <TimeField value={time} onChange={setTime} />
        </FormPart>
        <FormPart title="How often?">
          <Choices
            options={[
              { value: "none", label: "Once" },
              { value: "daily", label: "Every day" },
              { value: "weekly", label: "Every week" },
            ]}
            value={recurrence}
            disabled={busy}
            onChange={setRecurrence}
          />
        </FormPart>
        <FormPart title="Who should be reminded?">
          <Choices
            options={[
              { value: "creator", label: "Only me" },
              { value: "care_team", label: "The whole care team" },
            ]}
            value={notifyScope}
            disabled={busy}
            onChange={setNotifyScope}
          />
        </FormPart>
        <MoreOptions title="Add a note" open={Boolean(note)}>
          <Field label="Note" value={note} onChange={setNote} multiline />
        </MoreOptions>
        <Button
          title={busy ? "Saving…" : "Save"}
          disabled={busy || !title.trim()}
          onPress={() => void save()}
        />
        <Txt>The reminder shows inside the app, up to five minutes after the time.</Txt>
      </Page>
    );
  }

  const today = localDay(new Date());
  const shownDay = localDay(range.start);
  const inThisView = agendaOffset === 0;
  const place =
    agendaView === "day"
      ? friendlyDay(shownDay)
      : inThisView
        ? "This week"
        : agendaOffset === 1
          ? "Next week"
          : `${friendlyDay(shownDay)} to ${inSentence(friendlyDay(addDays(shownDay, 6)))}`;
  const remindersById = new Map(items.map((item) => [item.id, item]));
  // A reminder from an earlier day would otherwise disappear from today's list.
  const waiting = active.filter(
    (item) =>
      reminderStatus(item) === "due" &&
      !visibleEvents.some(
        (event) => event.category === "reminder" && event.sourceId === item.id,
      ),
  );

  /** Show the day, or the week, that contains the chosen date. */
  function goTo(day: string) {
    const from = new Date(`${localDay(agendaRange(agendaView).start)}T12:00:00`);
    const to = new Date(`${day}T12:00:00`);
    const days = Math.round((to.getTime() - from.getTime()) / 86_400_000);
    setAgendaOffset(agendaView === "day" ? days : Math.floor(days / 7));
  }

  function reminderActions(reminder: CareReminder) {
    const status = reminderStatus(reminder);
    const finished = status === "completed" || status === "dismissed";
    const repeats = reminder.recurrence !== "none";
    return (
      <>
        {Boolean(reminder.note) && (
          <Text style={[S.body, { color: C.ink }]}>{reminder.note}</Text>
        )}
        <Txt>
          {repeats ? (reminder.recurrence === "daily" ? "Every day" : "Every week") : "Once"}
          {reminder.notifyScope === "care_team" ? " · For the whole care team" : " · For one person"}
        </Txt>
        {!finished && !readOnly && !repeats && (
          <Button
            title={busy ? "Saving…" : "Done"}
            icon="checkmark"
            disabled={busy}
            onPress={() =>
              void run(() => completeCareReminder(reminder.id), "Marked as done.")
            }
          />
        )}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {!finished && !readOnly && (
            <>
              <LinkButton
                title="In 15 min"
                icon="alarm-outline"
                disabled={busy}
                onPress={() =>
                  void run(
                    () => snoozeCareReminder(reminder.id, 15),
                    "We will remind you again in 15 minutes.",
                  )
                }
              />
              <LinkButton
                title="In 1 hour"
                icon="alarm-outline"
                disabled={busy}
                onPress={() =>
                  void run(
                    () => snoozeCareReminder(reminder.id, 60),
                    "We will remind you again in one hour.",
                  )
                }
              />
              <LinkButton
                title="Change"
                icon="create-outline"
                disabled={busy}
                onPress={() => openEdit(reminder)}
              />
              {repeats ? (
                <LinkButton
                  title="Stop it"
                  tone="late"
                  disabled={busy}
                  onPress={() => void stopRepeating(reminder)}
                />
              ) : (
                <LinkButton
                  title="Not needed"
                  disabled={busy}
                  onPress={() =>
                    void run(
                      () => dismissCareReminder(reminder.id),
                      "The reminder was put away.",
                    )
                  }
                />
              )}
            </>
          )}
          {!finished && (
            <LinkButton
              title="Add to my phone’s calendar"
              icon="calendar-outline"
              disabled={busy}
              onPress={() =>
                void run(() => addReminderToDeviceCalendar(reminder), "Your phone’s calendar is open.")
              }
            />
          )}
          {finished && !readOnly && (
            <LinkButton
              title="Delete"
              tone="late"
              icon="trash-outline"
              disabled={busy}
              onPress={() => void removeReminder(reminder)}
            />
          )}
        </View>
      </>
    );
  }

  function reminderRow(reminder: CareReminder, key = `reminder-row:${reminder.id}`) {
    const status = reminderStatus(reminder);
    const when = friendlyDateTime(reminder.snoozedUntil ?? reminder.scheduledFor);
    const expanded = openId === key;
    return (
      <ListRow
        key={key}
        left={<RowIcon name={agendaIcons.reminder} />}
        title={reminder.title}
        detail={status === "due" ? undefined : status === "completed" ? `Done · ${when}` : when}
        alert={status === "due" ? `Was for ${inSentence(when)}` : undefined}
        expanded={expanded}
        onPress={() => setOpenId(expanded ? null : key)}
      >
        {reminderActions(reminder)}
      </ListRow>
    );
  }

  function eventRow(event: AgendaEvent) {
    const reminder =
      event.category === "reminder" ? remindersById.get(event.sourceId) : undefined;
    const expanded = openId === event.id;
    const time = event.allDay
      ? "Any time"
      : event.endsAt
        ? localDay(new Date(event.endsAt)) === localDay(new Date(event.startsAt))
          ? `${friendlyTime(event.startsAt)} to ${friendlyTime(event.endsAt)}`
          : `${friendlyTime(event.startsAt)} to ${inSentence(friendlyDateTime(event.endsAt))}`
        : friendlyTime(event.startsAt);
    return (
      <ListRow
        key={event.id}
        left={<RowIcon name={event.completed ? "checkmark" : agendaIcons[event.category]} />}
        title={event.title}
        detail={[time, event.category === "reminder" ? "Reminder" : event.subtitle || event.sourceLabel]
          .filter(Boolean)
          .join(" · ")}
        right={event.completed ? <Tag tone="good">Done</Tag> : undefined}
        expanded={reminder ? expanded : undefined}
        onPress={
          reminder
            ? () => setOpenId(expanded ? null : event.id)
            : event.category === "reminder"
              ? undefined
              : () => openAgendaEvent(event)
        }
      >
        {reminder ? reminderActions(reminder) : null}
      </ListRow>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={place}
        alert={
          waiting.length && inThisView
            ? `${waiting.length} ${waiting.length === 1 ? "reminder is" : "reminders are"} waiting`
            : undefined
        }
        detail={
          loading && !visibleEvents.length
            ? undefined
            : visibleEvents.length
              ? `${visibleEvents.length} ${visibleEvents.length === 1 ? "thing" : "things"} planned${
                  nextEvent
                    ? `. Next: ${nextEvent.title}, ${inSentence(friendlyDateTime(nextEvent.startsAt))}`
                    : ""
                }`
              : "Nothing planned"
        }
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}
      {usingOfflineCache && (
        <Txt>
          You are offline. This is the calendar from{" "}
          {offlineCachedAt ? inSentence(friendlyDateTime(offlineCachedAt)) : "earlier"}.
        </Txt>
      )}

      <Segments
        options={[
          { value: "day", label: "Day" },
          { value: "week", label: "Week" },
        ]}
        value={agendaView}
        onChange={(view) => {
          // Stay on the same date when switching between day and week.
          const from = new Date(`${localDay(agendaRange(view).start)}T12:00:00`);
          const keep = inThisView ? new Date() : new Date(`${shownDay}T12:00:00`);
          const days = Math.round((keep.getTime() - from.getTime()) / 86_400_000);
          setAgendaView(view);
          setAgendaOffset(inThisView ? 0 : view === "day" ? days : Math.floor(days / 7));
        }}
      />
      <Side>
        <Arrow
          label={agendaView === "day" ? "Day before" : "Week before"}
          icon="chevron-back"
          onPress={() => setAgendaOffset((value) => value - 1)}
        />
        <DayField
          label={agendaView === "day" ? "Day" : "Week of"}
          value={shownDay}
          onChange={goTo}
        />
        <Arrow
          label={agendaView === "day" ? "Day after" : "Week after"}
          icon="chevron-forward"
          onPress={() => setAgendaOffset((value) => value + 1)}
        />
      </Side>
      {!inThisView && (
        <LinkButton
          title={agendaView === "day" ? "Back to today" : "Back to this week"}
          onPress={() => setAgendaOffset(0)}
        />
      )}

      {inThisView && waiting.length > 0 && (
        <>
          <GroupTitle tone="late">Waiting for you</GroupTitle>
          <List tone="late">{waiting.map((item) => reminderRow(item))}</List>
        </>
      )}

      {loading && !visibleEvents.length ? (
        <Loading>Getting the calendar…</Loading>
      ) : !visibleEvents.length ? (
        <Empty
          title={agendaView === "day" ? "This day is free." : "This week is free."}
          detail="Doctor visits, tasks, shifts and reminders show here."
        />
      ) : (
        Array.from(groupedAgenda.entries()).map(([dayKey, events]) => (
          <React.Fragment key={dayKey}>
            {agendaView === "week" && (
              <GroupTitle>{dayKey === today ? "Today" : friendlyDay(dayKey)}</GroupTitle>
            )}
            <List>{events.map(eventRow)}</List>
          </React.Fragment>
        ))
      )}

      {readOnly ? (
        <Txt>You can see the calendar. The caregivers change it.</Txt>
      ) : (
        <Button title="Add a reminder" icon="add" onPress={openAdd} />
      )}

      <MoreOptions title="Choose what to show">
        <Choices
          options={[
            { value: "all" as "all" | AgendaCategory, label: "Everything" },
            ...agendaCategories.map((value) => ({
              value: value as "all" | AgendaCategory,
              label: agendaCategoryLabels[value],
            })),
          ]}
          value={show}
          onChange={setShow}
        />
      </MoreOptions>

      {items.length > 0 && (
        <MoreOptions title={`All reminders (${active.length})`}>
          {active.length ? (
            <List>{active.map((item) => reminderRow(item, `all:${item.id}`))}</List>
          ) : (
            <Txt>No reminders are coming up.</Txt>
          )}
          {history.length > 0 && (
            <>
              <GroupTitle>Finished</GroupTitle>
              <List>{history.slice(0, 20).map((item) => reminderRow(item, `all:${item.id}`))}</List>
            </>
          )}
        </MoreOptions>
      )}

      <List>
        <ListRow
          left={<RowIcon name="download-outline" />}
          title="Save this calendar as a file"
          detail={`${place}, to open in another calendar`}
          onPress={
            busy || !visibleEvents.length ? undefined : () => void exportCurrentAgenda()
          }
        />
        <ListRow
          left={<RowIcon name="alert-circle-outline" />}
          title="Things to sort out"
          onPress={() => n.navigate("CareCoordinationInbox")}
        />
        <ListRow
          left={<RowIcon name="notifications-outline" />}
          title="My notifications"
          onPress={() => n.navigate("Notifications")}
        />
      </List>

      <Text style={S.small}>
        Medicine times come from your own list. Always follow the pharmacy label and the
        doctor’s advice.
      </Text>
    </Page>
  );
}
