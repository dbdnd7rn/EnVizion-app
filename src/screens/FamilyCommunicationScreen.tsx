import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import {
  acknowledgeFamilyUpdate,
  createFamilyUpdate,
  deleteFamilyUpdate,
  familyCommunicationCurrentUserId,
  familyUpdateTypeLabels,
  familyUpdateTypes,
  loadFamilyCommunicationCenter,
  removeFamilyUpdateAcknowledgement,
  updateFamilyUpdate,
  type FamilyUpdate,
  type FamilyUpdatePriority,
  type FamilyUpdateType,
} from "../familyCommunication";
import {
  familyUpdateAcknowledgedByUser,
  familyUpdateAcknowledgements,
} from "../familyCommunicationHelpers";
import { loadCareTeam, type CareTeamRoster } from "../careTeam";
import { supabase } from "../supabase";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { confirmAction } from "../confirmAction";
import { useCare } from "../store";
import { friendlyDateTime } from "../friendlyDates";
import {
  Choices,
  Empty,
  FormPart,
  FormTitle,
  LinkButton,
  List,
  ListRow,
  Loading,
  RowIcon,
  Segments,
  Summary,
} from "../components/CareKit";
import { Button, C, Field, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";
import { FamilyHelpReviewSection } from "./FamilyHelpReviewSection";
import { FamilyCareReportPublisher } from "./FamilyCareReportPublisher";

const typeIcons: Record<FamilyUpdateType, string> = {
  general: "chatbubble-outline",
  care_change: "heart-outline",
  appointment: "calendar-outline",
  medication: "medkit-outline",
  transition: "business-outline",
  coverage: "people-outline",
};

type Draft = {
  updateType: FamilyUpdateType;
  title: string;
  body: string;
  priority: FamilyUpdatePriority;
  requiresAcknowledgement: boolean;
};

const emptyDraft: Draft = {
  updateType: "general",
  title: "",
  body: "",
  priority: "routine",
  requiresAcknowledgement: false,
};

export function FamilyCommunicationScreen() {
  const n = useNav();
  const { state } = useCare();
  const careRecipientId = state.careRecipientId;
  const viewer =
    state.accessRole === "viewer" || state.accessRole === "patient";

  const [updates, setUpdates] = useState<FamilyUpdate[]>([]);
  const [acknowledgements, setAcknowledgements] = useState<any[]>([]);
  const [roster, setRoster] = useState<CareTeamRoster | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [filter, setFilter] = useState<
    "all" | "important" | "acknowledgement"
  >("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setUpdates([]);
      setAcknowledgements([]);
      setRoster(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [center, team, userId] = await Promise.all([
        loadFamilyCommunicationCenter(careRecipientId),
        loadCareTeam(careRecipientId),
        familyCommunicationCurrentUserId(),
      ]);
      setUpdates(center.updates);
      setAcknowledgements(center.acknowledgements);
      setRoster(team);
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
    if (!careRecipientId) return;

    const channel = supabase
      .channel(`family-updates:${careRecipientId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_family_updates",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_family_update_acknowledgements",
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
        (roster?.members ?? []).map((member) => [
          member.userId,
          member.displayName ||
            (member.isCurrentUser ? "Me" : "Caregiver"),
        ]),
      ),
    [roster],
  );

  /** Someone else wrote it, asked everyone to read it, and this person has not yet. */
  const needsReading = useCallback(
    (update: FamilyUpdate) =>
      !viewer &&
      update.requiresAcknowledgement &&
      update.createdBy !== currentUserId &&
      !familyUpdateAcknowledgedByUser(update.id, currentUserId, acknowledgements),
    [acknowledgements, currentUserId, viewer],
  );

  const filtered = useMemo(() => {
    if (filter === "important") {
      return updates.filter((update) => update.priority === "important");
    }
    if (filter === "acknowledgement") {
      return updates.filter(needsReading);
    }
    return updates;
  }, [filter, needsReading, updates]);

  function authorName(userId: string | null) {
    if (!userId) return "Care team";
    if (userId === currentUserId) return "You";
    return memberMap.get(userId) ?? "Caregiver";
  }

  function canManage(update: FamilyUpdate) {
    return (
      state.accessRole === "owner" ||
      update.createdBy === currentUserId
    );
  }

  function openCreate() {
    setEditingId(null);
    setDraft(emptyDraft);
    setFormOpen(true);
    setMessage("");
  }

  function openEdit(update: FamilyUpdate) {
    setEditingId(update.id);
    setDraft({
      updateType: update.updateType,
      title: update.title,
      body: update.body,
      priority: update.priority,
      requiresAcknowledgement: update.requiresAcknowledgement,
    });
    setFormOpen(true);
    setMessage("");
  }

  async function toggleRead(update: FamilyUpdate, alreadyRead: boolean) {
    if (!careRecipientId || viewer || busyId) return;
    setBusyId("ack-" + update.id);
    try {
      const input = { careRecipientId, updateId: update.id };
      if (alreadyRead) await removeFamilyUpdateAcknowledgement(input);
      else await acknowledgeFamilyUpdate(input);
      await refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not save this.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function remove(update: FamilyUpdate) {
    if (!careRecipientId || viewer || busyId) return;
    const confirmed = await confirmAction({
      title: "Delete this update?",
      message: `“${update.title}” will be removed for the whole care team. This cannot be undone.`,
      confirmLabel: "Yes, delete it",
      cancelLabel: "Keep it",
    });
    if (!confirmed) return;
    setBusyId("delete-" + update.id);
    setMessage("");
    try {
      await deleteFamilyUpdate(careRecipientId, update.id);
      closeForm();
      await refresh();
      setMessage("The update was deleted.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not delete this update.",
      );
    } finally {
      setBusyId(null);
    }
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setDraft(emptyDraft);
  }

  async function save() {
    if (!careRecipientId || viewer || busyId) return;
    setBusyId("save");
    setMessage("");

    try {
      if (editingId) {
        await updateFamilyUpdate({
          careRecipientId,
          updateId: editingId,
          ...draft,
        });
      } else {
        await createFamilyUpdate({
          careRecipientId,
          ...draft,
        });
      }

      setFormOpen(false);
      setEditingId(null);
      setDraft(emptyDraft);
      await refresh();
      setMessage(
        editingId
          ? "Your changes are saved."
          : "Shared. Everyone on the care team can read it.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save this family update.",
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
          detail="Family updates belong to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="the family updates"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  if (formOpen && !viewer) {
    const change = (next: Partial<Draft>) =>
      setDraft((current) => ({ ...current, ...next }));
    const editing = updates.find((update) => update.id === editingId);
    return (
      <Page
        resetKey={editingId ?? "new"}
        notice={message}
        onDismissNotice={() => setMessage("")}
      >
        <FormTitle
          title={editingId ? "Change this update" : "Share an update"}
          onClose={closeForm}
        />
        <FormPart title="What is it about?">
          <Choices
            options={familyUpdateTypes.map((value) => ({
              value,
              label: familyUpdateTypeLabels[value],
            }))}
            value={draft.updateType}
            onChange={(updateType) => change({ updateType })}
          />
        </FormPart>
        <Field label="Title" value={draft.title} onChange={(title) => change({ title })} />
        <Field
          label="What should the family know?"
          value={draft.body}
          onChange={(body) => change({ body })}
          multiline
        />
        <FormPart title="How important is it?">
          <Choices
            options={[
              { value: "routine", label: "Normal" },
              { value: "important", label: "Important" },
              { value: "needs_acknowledgement", label: "Everyone must read it" },
            ]}
            value={draft.requiresAcknowledgement ? "needs_acknowledgement" : draft.priority}
            onChange={(priority: FamilyUpdatePriority) =>
              change({
                priority,
                requiresAcknowledgement: priority === "needs_acknowledgement",
              })
            }
          />
          {draft.requiresAcknowledgement && (
            <Txt>The care team will be asked to say they have read it.</Txt>
          )}
        </FormPart>
        <Button
          title={busyId === "save" ? "Saving…" : editingId ? "Save" : "Share"}
          disabled={busyId !== null || !draft.title.trim() || !draft.body.trim()}
          onPress={() => void save()}
        />
        {editing && (
          <LinkButton
            title="Delete this update"
            tone="late"
            icon="trash-outline"
            disabled={busyId !== null}
            onPress={() => void remove(editing)}
          />
        )}
      </Page>
    );
  }

  const toRead = updates.filter(needsReading).length;

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={
          toRead
            ? `${toRead} ${toRead === 1 ? "update" : "updates"} for you to read`
            : "Family updates"
        }
        detail={
          state.careRecipientName
            ? `News about ${state.careRecipientName}, for the whole care team.`
            : "News for the whole care team."
        }
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {viewer ? (
        <Txt>You can read updates here. The caregivers write them.</Txt>
      ) : (
        <Button title="Share an update" icon="add" onPress={openCreate} />
      )}

      {updates.length > 3 && (
        <Segments
          options={
            viewer
              ? [
                  { value: "all", label: "All" },
                  { value: "important", label: "Important" },
                ]
              : [
                  { value: "all", label: "All" },
                  { value: "important", label: "Important" },
                  { value: "acknowledgement", label: "To read" },
                ]
          }
          value={filter}
          onChange={setFilter}
        />
      )}

      {loading && !updates.length ? (
        <Loading>Getting the updates…</Loading>
      ) : !filtered.length ? (
        <Empty
          title={
            !updates.length
              ? "No updates yet."
              : filter === "acknowledgement"
                ? "You have read everything."
                : "No important updates."
          }
          detail={updates.length ? undefined : "Share good news, changes or doctor visits here."}
        />
      ) : (
        <List>
          {filtered.map((update) => {
            const readers = familyUpdateAcknowledgements(update.id, acknowledgements);
            const readByMe = familyUpdateAcknowledgedByUser(
              update.id,
              currentUserId,
              acknowledgements,
            );
            const needsMe = needsReading(update);
            const expanded = needsMe || openId === update.id;
            return (
              <ListRow
                key={update.id}
                left={<RowIcon name={typeIcons[update.updateType]} />}
                title={update.title}
                detail={`${authorName(update.createdBy)} · ${friendlyDateTime(update.createdAt)}`}
                alert={
                  needsMe
                    ? "Please read this"
                    : update.priority === "important"
                      ? "Important"
                      : undefined
                }
                expanded={expanded}
                onPress={() => setOpenId(openId === update.id ? null : update.id)}
              >
                <Text style={[S.body, { color: C.ink }]}>{update.body}</Text>
                {update.requiresAcknowledgement && readers.length > 0 && (
                  <Txt>
                    Read by{" "}
                    {readers
                      .map((reader) =>
                        authorName(reader.acknowledgedBy).replace(/^You$/, "you"),
                      )
                      .join(", ")}
                  </Txt>
                )}
                {needsMe && (
                  <Button
                    title={busyId === "ack-" + update.id ? "Saving…" : "I have read this"}
                    icon="checkmark"
                    disabled={busyId !== null}
                    onPress={() => void toggleRead(update, false)}
                  />
                )}
                {!viewer && (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {update.requiresAcknowledgement && readByMe && (
                      <LinkButton
                        title="I have not read it"
                        disabled={busyId !== null}
                        onPress={() => void toggleRead(update, true)}
                      />
                    )}
                    {canManage(update) && (
                      <LinkButton
                        title="Change"
                        icon="create-outline"
                        onPress={() => openEdit(update)}
                      />
                    )}
                  </View>
                )}
              </ListRow>
            );
          })}
        </List>
      )}

      <FamilyHelpReviewSection />

      <FamilyCareReportPublisher />

      <List>
        <ListRow
          left={<RowIcon name="call-outline" />}
          title="Calls and messages"
          detail="With doctors, pharmacies and insurance"
          onPress={() => n.navigate("CareCommunicationLog")}
        />
      </List>

      <Text style={S.small}>
        No one watches this page for emergencies. In an emergency, call your local
        emergency number.
      </Text>
    </Page>
  );
}
