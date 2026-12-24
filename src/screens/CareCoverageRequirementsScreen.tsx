import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text } from "react-native";
import {
  createCareCoverageRequirement,
  deleteCareCoverageRequirement,
  loadCareCoverageRequirements,
  updateCareCoverageRequirement,
  type CareCoverageRequirement,
} from "../careCoverageRequirements";
import {
  detectedTimezone,
  localDateTimeToIso,
} from "../reminders";
import { supabase } from "../supabase";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { confirmAction } from "../confirmAction";
import { useCare } from "../store";
import { friendlyDay, inSentence, localDay } from "../friendlyDates";
import {
  Actions,
  Choices,
  Empty,
  FirstAndLastDay,
  FormTitle,
  LinkButton,
  List,
  ListRow,
  Loading,
  MoreOptions,
  RowIcon,
  Summary,
  WeeklyFields,
  clockRange,
  daysLabel,
} from "../components/CareKit";
import { Button, C, Field, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

type Draft = {
  label: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  timezone: string;
  effectiveFrom: string;
  effectiveUntil: string;
  note: string;
};

const ideas = ["Mornings", "Meals", "Evenings", "Nights"];

function blankDraft(): Draft {
  return {
    label: "",
    daysOfWeek: [1, 2, 3, 4, 5],
    startTime: "07:00",
    endTime: "09:00",
    timezone: detectedTimezone(),
    effectiveFrom: localDay(new Date()),
    effectiveUntil: "",
    note: "",
  };
}

function fromRequirement(item: CareCoverageRequirement): Draft {
  return {
    label: item.label,
    daysOfWeek: [...item.daysOfWeek],
    startTime: item.startLocalTime,
    endTime: item.endLocalTime,
    timezone: item.timezone,
    effectiveFrom: item.effectiveFrom,
    effectiveUntil: item.effectiveUntil ?? "",
    note: item.note,
  };
}

export function CareCoverageRequirementsScreen() {
  const n = useNav();
  const { state } = useCare();
  const careRecipientId = state.careRecipientId;
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";

  const [requirements, setRequirements] = useState<
    CareCoverageRequirement[]
  >([]);
  const [draft, setDraft] = useState<Draft>(blankDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setRequirements([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      setRequirements(await loadCareCoverageRequirements(careRecipientId));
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
      .channel("care-coverage-requirements:" + careRecipientId)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_coverage_requirements",
          filter: "care_recipient_id=eq." + careRecipientId,
        },
        () => void refresh(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [careRecipientId, refresh]);

  const ordered = useMemo(
    () =>
      [...requirements].sort((a, b) => {
        const dayDifference =
          Math.min(...a.daysOfWeek) - Math.min(...b.daysOfWeek);
        if (dayDifference) return dayDifference;
        return a.startLocalTime.localeCompare(b.startLocalTime);
      }),
    [requirements],
  );

  function openNew() {
    setEditingId(null);
    setDraft(blankDraft());
    setFormOpen(true);
    setMessage("");
  }

  function openEdit(item: CareCoverageRequirement) {
    setEditingId(item.id);
    setDraft(fromRequirement(item));
    setFormOpen(true);
    setMessage("");
  }

  function validateDraft() {
    const label = draft.label.trim();
    if (!label) throw new Error("Write what this time is for.");
    if (!draft.daysOfWeek.length) {
      throw new Error("Choose at least one day.");
    }

    const startCheck = localDateTimeToIso("2026-01-15", draft.startTime);
    const endCheck = localDateTimeToIso("2026-01-15", draft.endTime);
    if (!startCheck || !endCheck) {
      throw new Error("Choose a start and an end time.");
    }
    if (draft.startTime === draft.endTime) {
      throw new Error("The start and end cannot be the same time.");
    }

    const fromCheck = localDateTimeToIso(draft.effectiveFrom, "12:00");
    if (!fromCheck) {
      throw new Error("Choose the first day.");
    }

    if (draft.effectiveUntil) {
      const untilCheck = localDateTimeToIso(draft.effectiveUntil, "12:00");
      if (!untilCheck) {
        throw new Error("Choose the last day again.");
      }
      if (new Date(untilCheck).getTime() < new Date(fromCheck).getTime()) {
        throw new Error(
          "The last day cannot be before the first day.",
        );
      }
    }

    return {
      label,
      daysOfWeek: [...new Set(draft.daysOfWeek)].sort((a, b) => a - b),
      startLocalTime: draft.startTime,
      endLocalTime: draft.endTime,
      timezone: draft.timezone.trim() || detectedTimezone(),
      effectiveFrom: draft.effectiveFrom,
      effectiveUntil: draft.effectiveUntil.trim() || null,
      note: draft.note,
    };
  }

  async function save() {
    if (!careRecipientId || readOnly || busy) return;

    setBusy("save");
    setMessage("");
    try {
      const input = validateDraft();

      if (editingId) {
        await updateCareCoverageRequirement(
          careRecipientId,
          editingId,
          input,
        );
        setMessage("Changes saved.");
      } else {
        await createCareCoverageRequirement(careRecipientId, input);
        setMessage("Time added.");
      }

      setFormOpen(false);
      setEditingId(null);
      setDraft(blankDraft());
      await refresh();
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

  async function remove(item: CareCoverageRequirement) {
    if (!careRecipientId || readOnly || busy) return;

    const confirmed = await confirmAction({
      title: `Remove “${item.label}”?`,
      message: "EnVizion will stop checking that someone covers this time. Shifts already scheduled will stay.",
      confirmLabel: "Yes, remove it",
      cancelLabel: "Keep it",
    });
    if (!confirmed) return;

    setBusy("delete:" + item.id);
    setMessage("");
    try {
      await deleteCareCoverageRequirement(careRecipientId, item.id);
      if (editingId === item.id) {
        setEditingId(null);
        setFormOpen(false);
        setDraft(blankDraft());
      }
      await refresh();
      setMessage(
        "Time removed. Shifts already planned will stay.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not remove this time.",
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
          detail="These times belong to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="the regular care times"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  if (formOpen && !readOnly) {
    return (
      <Page resetKey={editingId ?? "new"} notice={message} onDismissNotice={() => setMessage("")}>
        <FormTitle
          title={editingId ? "Change this time" : "Add a time"}
          onClose={() => {
            setFormOpen(false);
            setEditingId(null);
            setDraft(blankDraft());
          }}
        />
        <Field
          label="What is this time for?"
          value={draft.label}
          onChange={(value) =>
            setDraft((current) => ({ ...current, label: value.slice(0, 160) }))
          }
        />
        <Choices
          options={ideas.map((idea) => ({ value: idea, label: idea }))}
          value={draft.label}
          onChange={(label) => setDraft((current) => ({ ...current, label }))}
        />
        <WeeklyFields
          value={draft}
          onChange={(times) => setDraft((current) => ({ ...current, ...times }))}
        />
        <MoreOptions
          title="Add notes or more details"
          open={Boolean(draft.note || draft.effectiveUntil)}
        >
          <Field
            label="Notes"
            value={draft.note}
            onChange={(value) =>
              setDraft((current) => ({ ...current, note: value.slice(0, 1000) }))
            }
            multiline
          />
          <FirstAndLastDay
            value={draft}
            onChange={(times) => setDraft((current) => ({ ...current, ...times }))}
          />
        </MoreOptions>
        <Button
          title={busy === "save" ? "Saving…" : "Save"}
          disabled={busy === "save" || !draft.daysOfWeek.length}
          onPress={() => void save()}
        />
      </Page>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title="Times that need someone"
        detail={`Someone should be with ${state.careRecipientName || "them"} at these times. The app tells you when no one is planned.`}
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {readOnly ? (
        <Txt>You can see the times here. The caregivers make the changes.</Txt>
      ) : (
        <Button title="Add a time" icon="add" onPress={openNew} />
      )}

      {loading && !requirements.length ? (
        <Loading>Getting the times…</Loading>
      ) : ordered.length ? (
        <List>
          {ordered.map((item) => (
            <ListRow
              key={item.id}
              left={<RowIcon name="repeat-outline" />}
              title={item.label}
              detail={`${daysLabel(item.daysOfWeek)}, ${clockRange(item.startLocalTime, item.endLocalTime)}`}
              expanded={openId === item.id}
              onPress={() => setOpenId(openId === item.id ? null : item.id)}
            >
              {Boolean(item.note) && (
                <Text style={[S.body, { color: C.ink }]}>{item.note}</Text>
              )}
              <Txt>
                {item.effectiveUntil
                  ? `From ${inSentence(friendlyDay(item.effectiveFrom))} until ${inSentence(friendlyDay(item.effectiveUntil))}`
                  : `Since ${inSentence(friendlyDay(item.effectiveFrom))}, with no end`}
                {item.timezone !== detectedTimezone()
                  ? `. These times are for ${item.timezone.replace(/^.*\//, "").replace(/_/g, " ")}`
                  : ""}
              </Txt>
              {!readOnly && (
                <Actions>
                  <LinkButton
                    title="Change"
                    icon="create-outline"
                    disabled={Boolean(busy)}
                    onPress={() => openEdit(item)}
                  />
                  <LinkButton
                    title={busy === "delete:" + item.id ? "Removing…" : "Remove"}
                    tone="late"
                    disabled={Boolean(busy)}
                    onPress={() => void remove(item)}
                  />
                </Actions>
              )}
            </ListRow>
          ))}
        </List>
      ) : (
        <Empty
          title="No times yet."
          detail="Add only the times when someone must be there, such as every night or every weekday morning."
        />
      )}

      <LinkButton
        title="Find someone for a gap"
        icon="sparkles-outline"
        onPress={() => n.navigate("SmartCoveragePlanner")}
      />
      <Txt style={S.small}>
        This is your family’s plan. It does not replace advice from the healthcare team.
      </Txt>
    </Page>
  );
}
