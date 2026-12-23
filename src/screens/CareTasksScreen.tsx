import { themeBackground, themeBorder, themeForeground } from "../themeColors";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  careTaskCategories,
  careTaskCategoryLabels,
  careTaskDisplayStatus,
  careTaskPriorities,
  careTaskPriorityLabels,
  careTaskRecurrences,
  careTaskRecurrenceLabels,
  careTaskSearchText,
  type CareTaskCategory,
  type CareTaskPriority,
  type CareTaskRecurrence,
} from "../careTaskHelpers";
import {
  cancelCareTask,
  completeCareTask,
  createCareTask,
  currentCareTaskUserId,
  deleteCareTask,
  loadCareTaskCompletions,
  loadCareTasks,
  reopenCareTask,
  updateCareTask,
  type CareTask,
  type CareTaskCompletion,
  type CareTaskInput,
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
  type CareTeamMember,
  type CareTeamRoster,
} from "../careTeam";
import {
  loadCareContacts,
  type CareContact,
} from "../careContacts";
import {
  loadCareCommunications,
  type CareCommunication,
} from "../careCommunications";
import {
  detectedTimezone,
  localDateTimeToIso,
  reminderLocalParts,
} from "../reminders";
import { supabase } from "../supabase";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { confirmAction } from "../confirmAction";
import { useCare } from "../store";
import { friendlyDateTime, friendlyTime, inSentence, nextHour } from "../friendlyDates";
import {
  Choices,
  DayChoices,
  FormPart,
  FormTitle,
  GroupTitle,
  Initial,
  LinkButton,
  List,
  ListRow,
  MoreOptions,
  PeopleChoices,
  RowIcon,
  Segments,
  Summary,
  Tag,
  TimeField,
} from "../components/CareKit";
import { Button, C, Card, Field, Icon, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

type TaskView = "todo" | "mine" | "done";

type Draft = {
  assignedTo: string | null;
  category: CareTaskCategory;
  title: string;
  details: string;
  dueDate: string;
  dueTime: string;
  recurrence: CareTaskRecurrence;
  priority: CareTaskPriority;
  medicationId: string | null;
  appointmentId: string | null;
  contactId: string | null;
  communicationId: string | null;
};

function blankDraft(currentUserId: string | null): Draft {
  const due = nextHour();
  return {
    assignedTo: currentUserId,
    category: "general",
    title: "",
    details: "",
    dueDate: due.day,
    dueTime: due.time,
    recurrence: "none",
    priority: "routine",
    medicationId: null,
    appointmentId: null,
    contactId: null,
    communicationId: null,
  };
}

function linkedMemberName(member: CareTeamMember | null | undefined) {
  if (!member) return "A caregiver";
  return member.isCurrentUser ? "Me" : member.displayName || "A caregiver";
}

const options = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
  values.map((value) => ({ value, label: labels[value] }));

/** "" stands for no link, because a chip always needs a value. */
const linkOptions = (none: string, items: { value: string; label: string }[]) => [
  { value: "", label: none },
  ...items,
];

export function CareTasksScreen() {
  const n = useNav();
  const { state } = useCare();
  const careRecipientId = state.careRecipientId;
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";

  const [tasks, setTasks] = useState<CareTask[]>([]);
  const [completions, setCompletions] = useState<CareTaskCompletion[]>([]);
  const [assignments, setAssignments] = useState<CareTaskAssignment[]>([]);
  const [contacts, setContacts] = useState<CareContact[]>([]);
  const [communications, setCommunications] = useState<CareCommunication[]>([]);
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [view, setView] = useState<TaskView>("todo");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(blankDraft(null));

  const [completingId, setCompletingId] = useState<string | null>(null);
  const [completionNote, setCompletionNote] = useState("");

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setTasks([]);
      setCompletions([]);
      setAssignments([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const userId = await currentCareTaskUserId();
      const [
        taskRows,
        completionRows,
        assignmentRows,
        contactRows,
        communicationRows,
        team,
      ] = await Promise.all([
          loadCareTasks(careRecipientId),
          loadCareTaskCompletions(careRecipientId),
          loadCareTaskAssignments(careRecipientId),
          loadCareContacts(careRecipientId),
          loadCareCommunications(careRecipientId),
          loadCareTeam(careRecipientId),
        ]);

      setCurrentUserId(userId);
      setTasks(taskRows);
      setCompletions(completionRows);
      setAssignments(assignmentRows);
      setContacts(contactRows);
      setCommunications(communicationRows);
      setRoster(team);
      setDraft((current) =>
        current.assignedTo === null && !formOpen
          ? { ...current, assignedTo: userId }
          : current,
      );
      markLoaded();
    } catch {
      markFailed();
    } finally {
      setLoading(false);
    }
  }, [careRecipientId, formOpen, markFailed, markLoaded]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!careRecipientId) return;

    const taskChannel = supabase
      .channel(`care-tasks:${careRecipientId}`)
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
          table: "care_task_assignments",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(taskChannel);
    };
  }, [careRecipientId, refresh]);

  const assignableMembers = useMemo(() => {
    const members =
      roster?.members.filter(
        (member) =>
          member.status === "active" &&
          (member.role === "owner" || member.role === "caregiver"),
      ) ?? [];

    if (
      currentUserId &&
      !readOnly &&
      !members.some((member) => member.userId === currentUserId)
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
        ...members,
      ];
    }

    return members;
  }, [currentUserId, readOnly, roster, state.accessRole, state.name]);

  const memberById = useMemo(() => {
    const members = roster?.members ?? [];
    const map = new Map(members.map((member) => [member.userId, member]));

    if (
      currentUserId &&
      !readOnly &&
      !map.has(currentUserId)
    ) {
      map.set(currentUserId, {
        userId: currentUserId,
        displayName: state.name || "Me",
        email: "",
        role: state.accessRole,
        status: "active",
        invitedAt: null,
        acceptedAt: null,
        revokedAt: null,
        isCurrentUser: true,
      } as CareTeamMember);
    }

    return map;
  }, [currentUserId, readOnly, roster, state.accessRole, state.name]);

  const contactsById = useMemo(
    () => new Map(contacts.map((contact) => [contact.id, contact])),
    [contacts],
  );

  const communicationsById = useMemo(
    () =>
      new Map(
        communications.map((communication) => [
          communication.id,
          communication,
        ]),
      ),
    [communications],
  );

  const tasksById = useMemo(
    () => new Map(tasks.map((task) => [task.id, task])),
    [tasks],
  );

  const latestAssignmentByTask = useMemo(
    () => latestTaskAssignments(assignments),
    [assignments],
  );

  const matches = useCallback(
    (task: CareTask) => {
      const needle = query.trim().toLowerCase();
      if (!needle) return true;
      const contact = task.contactId ? contactsById.get(task.contactId) : null;
      const linkedText = [
        task.assignedTo ? memberById.get(task.assignedTo)?.displayName : "",
        contact?.providerName,
        contact?.organizationName,
        task.communicationId
          ? communicationsById.get(task.communicationId)?.summary
          : "",
        state.medications.find((item) => item.id === task.medicationId)?.name,
        task.appointmentId ? state.appointment.title : "",
      ]
        .filter(Boolean)
        .join(" ");
      return careTaskSearchText(task, linkedText).includes(needle);
    },
    [
      communicationsById,
      contactsById,
      memberById,
      query,
      state.appointment.title,
      state.medications,
    ],
  );

  const openTasks = useMemo(
    () =>
      tasks
        .filter((task) => task.status === "open")
        .sort(
          (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime(),
        ),
    [tasks],
  );

  const lateCount = openTasks.filter(
    (task) => careTaskDisplayStatus(task) === "overdue",
  ).length;
  const todayCount = openTasks.filter(
    (task) => careTaskDisplayStatus(task) === "due_today",
  ).length;

  const groups = useMemo(() => {
    const shown = openTasks.filter(
      (task) =>
        matches(task) && (view === "todo" || task.assignedTo === currentUserId),
    );
    return (
      [
        ["overdue", "Late"],
        ["due_today", "Today"],
        ["upcoming", "Coming up"],
      ] as const
    )
      .map(([status, title]) => ({
        status,
        title,
        tasks: shown.filter((task) => careTaskDisplayStatus(task) === status),
      }))
      .filter((group) => group.tasks.length);
  }, [currentUserId, matches, openTasks, view]);

  // One line for each time something was done, and one for each closed task without such a record.
  const history = useMemo(() => {
    const latest = new Set<string>();
    const done = [...completions]
      .sort(
        (a, b) =>
          new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
      )
      .map((completion) => {
        const task = tasksById.get(completion.taskId) ?? null;
        const isLatest = !latest.has(completion.taskId);
        latest.add(completion.taskId);
        return {
          id: completion.id,
          task,
          at: completion.completedAt,
          by: completion.completedBy,
          note: completion.note,
          cancelled: false,
          canReopen: isLatest && task?.status === "completed",
        };
      });
    const closed = tasks
      .filter(
        (task) =>
          task.status === "cancelled" ||
          (task.status === "completed" && !latest.has(task.id)),
      )
      .map((task) => ({
        id: task.id,
        task: task as CareTask | null,
        at: task.updatedAt,
        by: null as string | null,
        note: "",
        cancelled: task.status === "cancelled",
        canReopen: true,
      }));
    return [...done, ...closed]
      .filter((item) => (item.task ? matches(item.task) : !query.trim()))
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, 60);
  }, [completions, matches, query, tasks, tasksById]);

  function changeCategory(category: CareTaskCategory) {
    setDraft((current) => ({
      ...current,
      category,
      medicationId: category === "medication" ? current.medicationId : null,
      appointmentId:
        category === "appointment" ? current.appointmentId : null,
      contactId:
        category === "provider" || category === "insurance"
          ? current.contactId
          : null,
      communicationId:
        category === "communication_follow_up"
          ? current.communicationId
          : null,
    }));
  }

  function openAdd() {
    setEditingId(null);
    setDraft(blankDraft(currentUserId));
    setFormOpen(true);
    setCompletingId(null);
    setCompletionNote("");
    setMessage("");
  }

  function openEdit(task: CareTask) {
    const due = reminderLocalParts(task.dueAt);
    setEditingId(task.id);
    setDraft({
      assignedTo: task.assignedTo,
      category: task.category,
      title: task.title,
      details: task.details,
      dueDate: due.date,
      dueTime: due.time,
      recurrence: task.recurrence,
      priority: task.priority,
      medicationId: task.medicationId,
      appointmentId: task.appointmentId,
      contactId: task.contactId,
      communicationId: task.communicationId,
    });
    setFormOpen(true);
    setCompletingId(null);
    setCompletionNote("");
    setMessage("");
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setDraft(blankDraft(currentUserId));
  }

  async function saveTask() {
    if (!careRecipientId || readOnly || busy) return;
    if (!draft.title.trim()) {
      setMessage("Write what needs doing first.");
      return;
    }

    const dueAt = localDateTimeToIso(draft.dueDate, draft.dueTime);
    if (!dueAt) {
      setMessage("That time does not exist on that day. Choose another time.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const input: CareTaskInput = {
        assignedTo: draft.assignedTo,
        category: draft.category,
        title: draft.title,
        details: draft.details,
        dueAt,
        timezone: detectedTimezone(),
        recurrence: draft.recurrence,
        priority: draft.priority,
        medicationId: draft.medicationId,
        appointmentId: draft.appointmentId,
        contactId: draft.contactId,
        communicationId: draft.communicationId,
      };

      if (editingId) {
        await updateCareTask(careRecipientId, editingId, input);
      } else {
        await createCareTask(careRecipientId, input);
      }

      const wasEditing = Boolean(editingId);
      closeForm();
      await refresh();
      setMessage(wasEditing ? "Task saved." : "Task added.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not save this task.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function finishTask(task: CareTask) {
    if (!careRecipientId || readOnly || busy) return;

    setBusy(true);
    setMessage("");
    try {
      await completeCareTask(careRecipientId, task.id, completionNote);
      setCompletingId(null);
      setCompletionNote("");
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
      setBusy(false);
    }
  }

  async function cancel(task: CareTask) {
    if (!careRecipientId || readOnly || busy) return;
    const confirmed = await confirmAction({
      title: "Cancel this task?",
      message:
        task.recurrence === "none"
          ? `“${task.title}” will move to Done. You can bring it back from there.`
          : `“${task.title}” repeats. Cancelling stops every future one. You can bring it back from Done.`,
      confirmLabel: "Yes, cancel the task",
      cancelLabel: "Keep the task",
    });
    if (!confirmed) return;
    setBusy(true);
    setMessage("");
    try {
      await cancelCareTask(careRecipientId, task.id);
      await refresh();
      setMessage("Task cancelled. You can find it under Done.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not cancel this task.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function reopen(taskId: string) {
    if (!careRecipientId || readOnly || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await reopenCareTask(careRecipientId, taskId);
      await refresh();
      setMessage("Task is back on the list.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not reopen this task.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(taskId: string) {
    if (!careRecipientId || readOnly || busy) return;
    const confirmed = await confirmAction({
      title: "Delete this task?",
      message: `“${tasksById.get(taskId)?.title ?? "This task"}” and its record will be removed for everyone. You cannot get it back.`,
      confirmLabel: "Yes, delete it",
      cancelLabel: "Keep the task",
    });
    if (!confirmed) return;
    setBusy(true);
    setMessage("");
    try {
      await deleteCareTask(careRecipientId, taskId);
      closeForm();
      await refresh();
      setMessage("Task deleted.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not delete this task.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function respondToAssignment(
    assignment: CareTaskAssignment,
    response: "accepted" | "declined",
  ) {
    if (readOnly || busy) return;

    setBusy(true);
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
      setBusy(false);
    }
  }

  async function claim(task: CareTask) {
    if (!careRecipientId || readOnly || busy || task.assignedTo) return;

    setBusy(true);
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
      setBusy(false);
    }
  }

  async function call(phone: string) {
    try {
      const number = phone.replace(/[^+\d*#,;]/g, "");
      await Linking.openURL(`tel:${number}`);
    } catch {
      setMessage("This device could not open the phone app.");
    }
  }

  async function email(address: string) {
    try {
      await Linking.openURL(`mailto:${address.trim()}`);
    } catch {
      setMessage("This device could not open an email app.");
    }
  }

  if (!careRecipientId) {
    return (
      <Page>
        <Summary
          title="Choose who you care for first"
          detail="Tasks belong to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="the care tasks"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  if (formOpen && !readOnly) {
    return (
      <Page
        resetKey={editingId ?? "new"}
        notice={message}
        onDismissNotice={() => setMessage("")}
      >
        <FormTitle
          title={editingId ? "Change task" : "Add a task"}
          onClose={closeForm}
        />

        <Field
          label="What needs doing?"
          value={draft.title}
          onChange={(title) => setDraft((current) => ({ ...current, title }))}
        />

        <FormPart title="Who will do it?">
          <PeopleChoices
            people={assignableMembers.map((member) => ({
              id: member.userId,
              name: linkedMemberName(member),
            }))}
            value={draft.assignedTo}
            anyone="Anyone"
            disabled={busy}
            onChange={(assignedTo) =>
              setDraft((current) => ({ ...current, assignedTo }))
            }
          />
        </FormPart>

        <FormPart title="When?">
          <DayChoices
            value={draft.dueDate}
            onChange={(dueDate) =>
              setDraft((current) => ({ ...current, dueDate }))
            }
          />
          <TimeField
            value={draft.dueTime}
            onChange={(dueTime) =>
              setDraft((current) => ({ ...current, dueTime }))
            }
          />
        </FormPart>

        <FormPart title="Does it repeat?">
          <Choices
            options={options(careTaskRecurrences, careTaskRecurrenceLabels)}
            value={draft.recurrence}
            disabled={busy}
            onChange={(recurrence) =>
              setDraft((current) => ({ ...current, recurrence }))
            }
          />
        </FormPart>

        <MoreOptions
          title="Add notes or more details"
          open={Boolean(
            editingId &&
              (draft.details ||
                draft.priority !== "routine" ||
                draft.category !== "general"),
          )}
        >
          <Field
            label="Notes"
            value={draft.details}
            onChange={(details) =>
              setDraft((current) => ({ ...current, details }))
            }
            multiline
          />

          <FormPart title="How important is it?">
            <Choices
              options={options(careTaskPriorities, careTaskPriorityLabels)}
              value={draft.priority}
              disabled={busy}
              onChange={(priority) =>
                setDraft((current) => ({ ...current, priority }))
              }
            />
          </FormPart>

          <FormPart title="What is it about?">
            <Choices
              options={options(careTaskCategories, careTaskCategoryLabels)}
              value={draft.category}
              disabled={busy}
              onChange={changeCategory}
            />
          </FormPart>

          {draft.category === "medication" && state.medications.length > 0 && (
            <FormPart title="Which medicine?">
              <Choices
                options={linkOptions(
                  "None",
                  state.medications.map((item) => ({
                    value: item.id,
                    label: item.name,
                  })),
                )}
                value={draft.medicationId ?? ""}
                disabled={busy}
                onChange={(id) =>
                  setDraft((current) => ({
                    ...current,
                    medicationId: id || null,
                  }))
                }
              />
            </FormPart>
          )}

          {draft.category === "appointment" &&
            (state.appointmentId ? (
              <FormPart title="Which appointment?">
                <Choices
                  options={linkOptions("None", [
                    {
                      value: state.appointmentId,
                      label: [
                        state.appointment.title || "Next appointment",
                        state.appointment.date,
                      ]
                        .filter(Boolean)
                        .join(", "),
                    },
                  ])}
                  value={draft.appointmentId ?? ""}
                  disabled={busy}
                  onChange={(id) =>
                    setDraft((current) => ({
                      ...current,
                      appointmentId: id || null,
                    }))
                  }
                />
              </FormPart>
            ) : (
              <Txt>Save an appointment first if you want to connect it.</Txt>
            ))}

          {(draft.category === "provider" || draft.category === "insurance") &&
            contacts.length > 0 && (
              <FormPart title="Who is it with?">
                <Choices
                  options={linkOptions(
                    "No one",
                    contacts
                      .filter(
                        (contact) =>
                          draft.category !== "insurance" ||
                          contact.category === "insurance",
                      )
                      .map((contact) => ({
                        value: contact.id,
                        label: contact.providerName,
                      })),
                  )}
                  value={draft.contactId ?? ""}
                  disabled={busy}
                  onChange={(id) =>
                    setDraft((current) => ({
                      ...current,
                      contactId: id || null,
                    }))
                  }
                />
              </FormPart>
            )}

          {draft.category === "communication_follow_up" &&
            communications.length > 0 && (
              <FormPart title="Which call or message?">
                <Choices
                  options={linkOptions(
                    "None",
                    communications.slice(0, 25).map((item) => ({
                      value: item.id,
                      label: `${item.summary} (${friendlyDateTime(item.occurredAt)})`,
                    })),
                  )}
                  value={draft.communicationId ?? ""}
                  disabled={busy}
                  onChange={(id) =>
                    setDraft((current) => ({
                      ...current,
                      communicationId: id || null,
                    }))
                  }
                />
              </FormPart>
            )}
        </MoreOptions>

        <Button
          title={busy ? "Saving…" : editingId ? "Save changes" : "Add task"}
          disabled={busy}
          onPress={() => void saveTask()}
        />
        {editingId && (
          <LinkButton
            title="Delete this task"
            tone="late"
            icon="trash-outline"
            disabled={busy}
            onPress={() => void remove(editingId)}
          />
        )}
      </Page>
    );
  }

  function taskRow(task: CareTask, status: "overdue" | "due_today" | "upcoming") {
    const assignment = latestAssignmentByTask.get(task.id);
    const pendingMine = pendingAssignmentForUser(assignment, currentUserId);
    const assignee = task.assignedTo
      ? linkedMemberName(memberById.get(task.assignedTo))
      : "Anyone";
    const contact = task.contactId ? contactsById.get(task.contactId) : null;
    const communication = task.communicationId
      ? communicationsById.get(task.communicationId)
      : null;
    const medication = state.medications.find(
      (item) => item.id === task.medicationId,
    );
    const expanded = openId === task.id || pendingMine;
    const finishing = completingId === task.id;
    const canFinish = !readOnly && !pendingMine;
    const when =
      status === "due_today"
        ? friendlyTime(task.dueAt)
        : friendlyDateTime(task.dueAt);

    return (
      <ListRow
        key={task.id}
        title={task.title}
        detail={
          status === "overdue" ? assignee : `${when} · ${assignee}`
        }
        alert={status === "overdue" ? `Was due ${inSentence(friendlyDateTime(task.dueAt))}` : undefined}
        expanded={expanded || finishing}
        onPress={() => {
          setCompletingId(null);
          setOpenId(openId === task.id ? null : task.id);
        }}
        right={
          task.priority !== "routine" ? (
            <Tag tone={task.priority === "high" ? "late" : "warn"}>
              {careTaskPriorityLabels[task.priority]}
            </Tag>
          ) : undefined
        }
        left={
          canFinish ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Mark ${task.title} as done`}
              disabled={busy}
              onPress={() => {
                setCompletingId(finishing ? null : task.id);
                setCompletionNote("");
              }}
              style={{ width: 44, height: 48, alignItems: "center", justifyContent: "center" }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: finishing ? C.purple : themeBorder("#C9B3DB"),
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon
                  name="checkmark"
                  size={18}
                  color={finishing ? C.purple : themeForeground("#C9B3DB")}
                />
              </View>
            </Pressable>
          ) : (
            <Initial name={assignee} />
          )
        }
      >
        {finishing ? (
          <>
            <Field
              label="Add a note if you want to"
              value={completionNote}
              onChange={(value) => setCompletionNote(value.slice(0, 1000))}
              multiline
            />
            <Button
              title={busy ? "Saving…" : "Yes, it’s done"}
              icon="checkmark"
              disabled={busy}
              onPress={() => void finishTask(task)}
            />
            <LinkButton
              title="Not yet"
              disabled={busy}
              onPress={() => {
                setCompletingId(null);
                setCompletionNote("");
              }}
            />
          </>
        ) : (
          <>
            {!readOnly && pendingMine && assignment && (
              <>
                <Text style={S.h3}>You were asked to do this. Can you?</Text>
                <View style={{ flexDirection: "row", gap: 9 }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      title="Yes, I will"
                      disabled={busy}
                      onPress={() =>
                        void respondToAssignment(assignment, "accepted")
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      title="I can’t"
                      secondary
                      disabled={busy}
                      onPress={() =>
                        void respondToAssignment(assignment, "declined")
                      }
                    />
                  </View>
                </View>
              </>
            )}
            {Boolean(task.details) && (
              <Text style={[S.body, { color: C.ink }]}>{task.details}</Text>
            )}
            <Txt>
              {[
                careTaskCategoryLabels[task.category],
                task.recurrence === "none"
                  ? ""
                  : `Repeats ${careTaskRecurrenceLabels[task.recurrence].toLowerCase()}`,
                !pendingMine && task.assignedTo && assignment?.status === "pending"
                  ? `Waiting for ${assignee} to say yes`
                  : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </Txt>
            {medication && (
              <Txt>
                Medicine: {[medication.name, medication.instructions].filter(Boolean).join(", ")}
              </Txt>
            )}
            {task.appointmentId && (
              <Txt>
                Appointment:{" "}
                {[state.appointment.title, state.appointment.date, state.appointment.time]
                  .filter(Boolean)
                  .join(", ")}
              </Txt>
            )}
            {communication && (
              <Txt>
                About: {communication.summary} ({friendlyDateTime(communication.occurredAt)})
              </Txt>
            )}
            {contact && (
              <Txt>
                With: {[contact.providerName, contact.organizationName].filter(Boolean).join(", ")}
              </Txt>
            )}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {contact && Boolean(contact.phone) && (
                <LinkButton
                  title="Call"
                  icon="call-outline"
                  onPress={() => void call(contact.phone)}
                />
              )}
              {contact && Boolean(contact.email) && (
                <LinkButton
                  title="Email"
                  icon="mail-outline"
                  onPress={() => void email(contact.email)}
                />
              )}
              {!readOnly && !task.assignedTo && (
                <LinkButton
                  title="I’ll do it"
                  icon="hand-left-outline"
                  disabled={busy}
                  onPress={() => void claim(task)}
                />
              )}
              {!readOnly && !pendingMine && (
                <>
                  <LinkButton
                    title="Change"
                    icon="create-outline"
                    disabled={busy}
                    onPress={() => openEdit(task)}
                  />
                  <LinkButton
                    title="Cancel task"
                    tone="late"
                    disabled={busy}
                    onPress={() => void cancel(task)}
                  />
                </>
              )}
            </View>
          </>
        )}
      </ListRow>
    );
  }

  const nothingShown = view === "done" ? !history.length : !groups.length;

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={
          loading && !tasks.length
            ? "Care tasks"
            : openTasks.length
              ? `${openTasks.length} ${openTasks.length === 1 ? "task" : "tasks"} to do`
              : "Nothing left to do"
        }
        alert={
          lateCount
            ? lateCount === 1
              ? "1 is late"
              : `${lateCount} are late`
            : undefined
        }
        detail={[
          todayCount ? `${todayCount} due later today` : "",
          state.careRecipientName ? `For ${state.careRecipientName}` : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {readOnly ? (
        <Txt>
          You can see the tasks here. The caregivers add them and mark them done.
        </Txt>
      ) : (
        <Button title="Add a task" icon="add" onPress={openAdd} />
      )}

      <Segments
        options={
          readOnly
            ? [
                { value: "todo", label: "To do" },
                { value: "done", label: "Done" },
              ]
            : [
                { value: "todo", label: "To do" },
                { value: "mine", label: "Mine" },
                { value: "done", label: "Done" },
              ]
        }
        value={view}
        onChange={setView}
      />

      {tasks.length > 5 && (
        <View style={[S.input, S.row]}>
          <Icon name="search-outline" size={20} />
          <TextInput
            accessibilityLabel="Search tasks"
            placeholder="Search tasks"
            placeholderTextColor={themeForeground("#8E8398")}
            value={query}
            onChangeText={setQuery}
            style={{
              flex: 1,
              fontFamily: "DMSans_400Regular",
              fontSize: 16,
              color: C.ink,
              backgroundColor: themeBackground("transparent"),
            }}
          />
        </View>
      )}

      {loading && !tasks.length ? (
        <Card>
          <ActivityIndicator color={C.purple} />
          <Txt>Getting the tasks…</Txt>
        </Card>
      ) : nothingShown ? (
        <Card>
          <Text style={S.h3}>
            {query.trim()
              ? "No tasks match your search."
              : view === "done"
                ? "Finished tasks will show here."
                : view === "mine"
                  ? "You have nothing to do right now."
                  : "No tasks yet."}
          </Text>
          {view === "todo" && !query.trim() && (
            <Txt>
              {readOnly
                ? "When a caregiver adds a task, you will see it here."
                : "Add something that needs doing and choose who will do it."}
            </Txt>
          )}
        </Card>
      ) : view === "done" ? (
        <List>
          {history.map((item) => (
            <ListRow
              key={item.id}
              left={<RowIcon name={item.cancelled ? "close" : "checkmark"} />}
              title={item.task?.title || "Care task"}
              detail={[
                item.cancelled
                  ? "Cancelled"
                  : item.by
                    ? linkedMemberName(memberById.get(item.by))
                    : "Done",
                friendlyDateTime(item.at),
              ].join(" · ")}
            >
              {item.note || (item.canReopen && !readOnly && item.task) ? (
                <>
                  {Boolean(item.note) && (
                    <Text style={[S.body, { color: C.ink }]}>{item.note}</Text>
                  )}
                  {item.canReopen && !readOnly && item.task && (
                    <View style={{ flexDirection: "row" }}>
                      <LinkButton
                        title="Put it back on the list"
                        icon="arrow-undo-outline"
                        disabled={busy}
                        onPress={() => void reopen(item.task!.id)}
                      />
                    </View>
                  )}
                </>
              ) : null}
            </ListRow>
          ))}
        </List>
      ) : (
        groups.map((group) => {
          const tone = group.status === "overdue" ? "late" : undefined;
          return (
            <React.Fragment key={group.status}>
              <GroupTitle tone={tone}>{group.title}</GroupTitle>
              <List tone={tone}>
                {group.tasks.map((task) => taskRow(task, group.status))}
              </List>
            </React.Fragment>
          );
        })
      )}

      <LinkButton
        title="See who is on shift today"
        icon="people-outline"
        onPress={() => n.navigate("CareShiftBoard")}
      />
      <Txt style={S.small}>
        For medicines, always follow what the healthcare team told you.
      </Txt>
    </Page>
  );
}
