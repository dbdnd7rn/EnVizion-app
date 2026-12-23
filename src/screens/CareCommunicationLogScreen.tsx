import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Linking, Text, View } from "react-native";
import {
  careCommunicationSearchText,
  careCommunicationTypes,
  careCommunicationTypeLabels,
  createCareCommunication,
  dateTimeInputToIso,
  deleteCareCommunication,
  isoToDateTimeInputs,
  loadCareCommunications,
  updateCareCommunication,
  type CareCommunication,
  type CareCommunicationInput,
  type CareCommunicationPriority,
  type CareCommunicationType,
} from "../careCommunications";
import {
  careContactCategoryLabels,
  loadCareContacts,
  type CareContact,
} from "../careContacts";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { useCare } from "../store";
import { confirmAction } from "../confirmAction";
import { addDays, friendlyDateTime, inSentence, localDay } from "../friendlyDates";
import {
  Choices,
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
  PeopleChoices,
  RowIcon,
  Side,
  Summary,
  TimeField,
} from "../components/CareKit";
import { Button, C, Field, Page, S, Txt } from "../ui";

type Draft = {
  communicationType: CareCommunicationType;
  date: string;
  time: string;
  contactId: string | null;
  personSpokenTo: string;
  organizationName: string;
  summary: string;
  outcome: string;
  followUpNeeded: boolean;
  followUpDate: string;
  followUpTime: string;
  notes: string;
  priority: CareCommunicationPriority;
  tag: string;
};

const typeIcons: Record<CareCommunicationType, string> = {
  phone_call: "call-outline",
  email: "mail-outline",
  message_portal: "chatbubble-outline",
  in_person: "people-outline",
  insurance: "shield-outline",
  pharmacy: "medkit-outline",
  hospital: "business-outline",
  home_health: "home-outline",
  other: "ellipsis-horizontal",
};

function todayInputs() {
  return isoToDateTimeInputs(new Date().toISOString());
}

function blankDraft(): Draft {
  const now = todayInputs();
  return {
    communicationType: "phone_call",
    date: now.date,
    time: now.time,
    contactId: null,
    personSpokenTo: "",
    organizationName: "",
    summary: "",
    outcome: "",
    followUpNeeded: false,
    followUpDate: "",
    followUpTime: "09:00",
    notes: "",
    priority: "routine",
    tag: "",
  };
}

export function CareCommunicationLogScreen() {
  const { state } = useCare();
  const careRecipientId = state.careRecipientId;
  const viewer =
    state.accessRole === "viewer" || state.accessRole === "patient";
  const [communications, setCommunications] = useState<CareCommunication[]>([]);
  const [contacts, setContacts] = useState<CareContact[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | CareCommunicationType>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(blankDraft());

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    careRecipientId,
  );

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setCommunications([]);
      setContacts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [communicationRows, contactRows] = await Promise.all([
        loadCareCommunications(careRecipientId),
        loadCareContacts(careRecipientId),
      ]);
      setCommunications(communicationRows);
      setContacts(contactRows);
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

  const contactsById = useMemo(
    () => new Map(contacts.map((contact) => [contact.id, contact])),
    [contacts],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return communications.filter((communication) => {
      const contact = communication.contactId
        ? contactsById.get(communication.contactId)
        : null;
      const linkedText = contact
        ? [
            contact.providerName,
            contact.organizationName,
            contact.specialty,
            careContactCategoryLabels[contact.category],
          ].join(" ")
        : "";

      return (
        (filter === "all" || communication.communicationType === filter) &&
        (!needle ||
          careCommunicationSearchText(communication, linkedText).includes(needle))
      );
    });
  }, [communications, contactsById, filter, query]);

  function openAdd() {
    setEditingId(null);
    setDraft(blankDraft());
    setFormOpen(true);
    setMessage("");
  }

  function openEdit(item: CareCommunication) {
    const occurred = isoToDateTimeInputs(item.occurredAt);
    const followUp = item.followUpAt
      ? isoToDateTimeInputs(item.followUpAt)
      : { date: "", time: "09:00" };

    setEditingId(item.id);
    setDraft({
      communicationType: item.communicationType,
      date: occurred.date,
      time: occurred.time,
      contactId: item.contactId,
      personSpokenTo: item.personSpokenTo,
      organizationName: item.organizationName,
      summary: item.summary,
      outcome: item.outcome,
      followUpNeeded: item.followUpNeeded,
      followUpDate: followUp.date,
      followUpTime: followUp.time || "09:00",
      notes: item.notes,
      priority: item.priority,
      tag: item.tag,
    });
    setFormOpen(true);
    setMessage("");
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setDraft(blankDraft());
  }

  async function save() {
    if (!careRecipientId || viewer || busy) return;
    if (!draft.summary.trim()) {
      setMessage("Write what you talked about first.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const occurredAt = dateTimeInputToIso(draft.date, draft.time);
      const followUpAt = draft.followUpNeeded
        ? dateTimeInputToIso(draft.followUpDate, draft.followUpTime)
        : null;

      const input: CareCommunicationInput = {
        contactId: draft.contactId,
        communicationType: draft.communicationType,
        occurredAt,
        personSpokenTo: draft.personSpokenTo,
        organizationName: draft.organizationName,
        summary: draft.summary,
        outcome: draft.outcome,
        followUpNeeded: draft.followUpNeeded,
        followUpAt,
        notes: draft.notes,
        priority: draft.priority,
        tag: draft.tag,
      };

      if (editingId) {
        await updateCareCommunication(careRecipientId, editingId, input);
      } else {
        await createCareCommunication(careRecipientId, input);
      }

      closeForm();
      await refresh();
      setMessage(editingId ? "Your changes are saved." : "Saved. The care team can see it.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save this.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(communicationId: string) {
    if (!careRecipientId || viewer || busy) return;
    const confirmed = await confirmAction({
      title: "Delete this record?",
      message: "It will be gone for the whole care team. This cannot be undone.",
      confirmLabel: "Yes, delete it",
      cancelLabel: "Keep it",
    });
    if (!confirmed) return;

    setBusy(true);
    setMessage("");
    try {
      await deleteCareCommunication(careRecipientId, communicationId);
      closeForm();
      await refresh();
      setMessage("The record was deleted.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not delete this record.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function finishFollowUp(item: CareCommunication) {
    if (!careRecipientId || viewer || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await updateCareCommunication(careRecipientId, item.id, {
        contactId: item.contactId,
        communicationType: item.communicationType,
        occurredAt: item.occurredAt,
        personSpokenTo: item.personSpokenTo,
        organizationName: item.organizationName,
        summary: item.summary,
        outcome: item.outcome,
        followUpNeeded: false,
        followUpAt: null,
        notes: item.notes,
        priority: item.priority === "follow_up" ? "routine" : item.priority,
        tag: item.tag,
      });
      setOpenId(null);
      await refresh();
      setMessage("Done. Nothing more to follow up here.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not save this change.",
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
          detail="Calls and messages belong to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return (
      <LoadFailed
        what="your calls and messages"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  if (formOpen && !viewer) {
    const change = (next: Partial<Draft>) =>
      setDraft((current) => ({ ...current, ...next }));
    return (
      <Page
        resetKey={editingId ?? "new"}
        notice={message}
        onDismissNotice={() => setMessage("")}
      >
        <FormTitle
          title={editingId ? "Change this record" : "Write down a call"}
          onClose={closeForm}
        />
        <FormPart title="How did you talk?">
          <Choices
            options={careCommunicationTypes.map((value) => ({
              value,
              label: careCommunicationTypeLabels[value],
            }))}
            value={draft.communicationType}
            disabled={busy}
            onChange={(communicationType) => change({ communicationType })}
          />
        </FormPart>
        {contacts.length > 0 && (
          <FormPart title="Who with?">
            <PeopleChoices
              people={contacts.map((contact) => ({
                id: contact.id,
                name: contact.providerName,
              }))}
              value={draft.contactId}
              anyone="Someone else"
              disabled={busy}
              onChange={(contactId) => {
                // Replace a name only when it was filled in from the last choice.
                const before = draft.contactId ? contactsById.get(draft.contactId) : null;
                const contact = contactId ? contactsById.get(contactId) : null;
                const typedPerson =
                  draft.personSpokenTo !== (before?.providerName ?? "");
                const typedPlace =
                  draft.organizationName !== (before?.organizationName ?? "");
                change({
                  contactId,
                  personSpokenTo: typedPerson
                    ? draft.personSpokenTo
                    : contact?.providerName ?? "",
                  organizationName: typedPlace
                    ? draft.organizationName
                    : contact?.organizationName ?? "",
                });
              }}
            />
          </FormPart>
        )}
        {!draft.contactId && (
          <Field
            label="Who did you talk to?"
            value={draft.personSpokenTo}
            onChange={(personSpokenTo) => change({ personSpokenTo })}
          />
        )}
        <Field
          label="What did you talk about?"
          value={draft.summary}
          onChange={(summary) => change({ summary })}
          multiline
        />
        <Field
          label="What did they say? (you can skip this)"
          value={draft.outcome}
          onChange={(outcome) => change({ outcome })}
          multiline
        />
        <FormPart title="When was it?">
          <Side>
            <DayField value={draft.date} onChange={(date) => change({ date })} />
            <TimeField value={draft.time} onChange={(time) => change({ time })} />
          </Side>
        </FormPart>
        <FormPart title="Does someone need to call back?">
          <Choices
            options={[
              { value: "no", label: "No" },
              { value: "yes", label: "Yes" },
            ]}
            value={draft.followUpNeeded ? "yes" : "no"}
            disabled={busy}
            onChange={(answer) =>
              change({
                followUpNeeded: answer === "yes",
                followUpDate:
                  draft.followUpDate || addDays(localDay(new Date()), 1),
                priority:
                  draft.priority === "important"
                    ? "important"
                    : answer === "yes"
                      ? "follow_up"
                      : "routine",
              })
            }
          />
          {draft.followUpNeeded && (
            <Side>
              <DayField
                label="Call back on"
                value={draft.followUpDate}
                onChange={(followUpDate) => change({ followUpDate })}
              />
              <TimeField
                value={draft.followUpTime}
                onChange={(followUpTime) => change({ followUpTime })}
              />
            </Side>
          )}
        </FormPart>
        <MoreOptions>
          <FormPart title="Is it important?">
            <Choices
              options={[
                { value: "no", label: "No" },
                { value: "yes", label: "Yes, important" },
              ]}
              value={draft.priority === "important" ? "yes" : "no"}
              disabled={busy}
              onChange={(answer) =>
                change({
                  priority:
                    answer === "yes"
                      ? "important"
                      : draft.followUpNeeded
                        ? "follow_up"
                        : "routine",
                })
              }
            />
          </FormPart>
          {Boolean(draft.contactId) && (
            <Field
              label="Who did you talk to?"
              value={draft.personSpokenTo}
              onChange={(personSpokenTo) => change({ personSpokenTo })}
            />
          )}
          <Field
            label="Clinic, pharmacy or company"
            value={draft.organizationName}
            onChange={(organizationName) => change({ organizationName })}
          />
          <Field
            label="Other notes"
            value={draft.notes}
            onChange={(notes) => change({ notes })}
            multiline
          />
          <Field
            label="Short label, to find it later"
            value={draft.tag}
            onChange={(tag) => change({ tag })}
          />
        </MoreOptions>
        <Button
          title={busy ? "Saving…" : "Save"}
          disabled={busy || !draft.summary.trim()}
          onPress={() => void save()}
        />
        {editingId && (
          <LinkButton
            title="Delete this record"
            tone="late"
            icon="trash-outline"
            disabled={busy}
            onPress={() => void remove(editingId)}
          />
        )}
      </Page>
    );
  }

  const now = Date.now();
  const callBacks = filtered
    .filter((item) => item.followUpNeeded)
    .sort((a, b) => (a.followUpAt ?? "9").localeCompare(b.followUpAt ?? "9"));
  const others = filtered.filter((item) => !item.followUpNeeded);
  const waiting = communications.filter((item) => item.followUpNeeded).length;
  const isLate = (item: CareCommunication) =>
    item.followUpNeeded &&
    Boolean(item.followUpAt) &&
    new Date(item.followUpAt as string).getTime() < now;
  const lateCount = communications.filter(isLate).length;

  function row(item: CareCommunication) {
    const linked = item.contactId ? contactsById.get(item.contactId) : null;
    const expanded = openId === item.id;
    const people = [
      ...new Set(
        [item.personSpokenTo || linked?.providerName, item.organizationName].filter(Boolean),
      ),
    ].join(", ");
    const callBack = item.followUpAt
      ? inSentence(friendlyDateTime(item.followUpAt))
      : "";
    return (
      <ListRow
        key={item.id}
        left={<RowIcon name={typeIcons[item.communicationType]} />}
        title={item.summary}
        detail={[
          people,
          item.followUpNeeded && callBack && !isLate(item)
            ? `Call back ${callBack}`
            : friendlyDateTime(item.occurredAt),
        ]
          .filter(Boolean)
          .join(" · ")}
        alert={
          isLate(item)
            ? `Call back was due ${callBack}`
            : item.priority === "important"
              ? "Important"
              : undefined
        }
        expanded={expanded}
        onPress={() => setOpenId(expanded ? null : item.id)}
      >
        {Boolean(item.outcome) && (
          <Text style={[S.body, { color: C.ink }]}>They said: {item.outcome}</Text>
        )}
        {Boolean(item.notes) && <Txt>{item.notes}</Txt>}
        <Txt>
          {[careCommunicationTypeLabels[item.communicationType], friendlyDateTime(item.occurredAt), item.tag]
            .filter(Boolean)
            .join(" · ")}
        </Txt>
        {item.followUpNeeded && !viewer && (
          <Button
            title={busy ? "Saving…" : "I called back"}
            icon="checkmark"
            disabled={busy}
            onPress={() => void finishFollowUp(item)}
          />
        )}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {Boolean(linked?.phone) && (
            <LinkButton
              title="Call"
              icon="call-outline"
              onPress={() => void call(linked!.phone)}
            />
          )}
          {Boolean(linked?.email) && (
            <LinkButton
              title="Email"
              icon="mail-outline"
              onPress={() => void email(linked!.email)}
            />
          )}
          {!viewer && (
            <LinkButton
              title="Change"
              icon="create-outline"
              onPress={() => openEdit(item)}
            />
          )}
        </View>
      </ListRow>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={
          waiting
            ? `${waiting} ${waiting === 1 ? "person" : "people"} to call back`
            : "Calls and messages"
        }
        alert={
          lateCount
            ? `${lateCount} ${lateCount === 1 ? "is" : "are"} late`
            : undefined
        }
        detail="Write down what doctors, pharmacies and insurance tell you."
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {viewer ? (
        <Txt>You can read these. The caregivers add and change them.</Txt>
      ) : (
        <Button title="Write down a call" icon="add" onPress={openAdd} />
      )}

      {communications.length > 4 && (
        <MoreOptions title="Search">
          <Field label="Search for a name or word" value={query} onChange={setQuery} />
          <Choices
            options={[
              { value: "all" as "all" | CareCommunicationType, label: "All" },
              ...careCommunicationTypes.map((value) => ({
                value: value as "all" | CareCommunicationType,
                label: careCommunicationTypeLabels[value],
              })),
            ]}
            value={filter}
            onChange={setFilter}
          />
        </MoreOptions>
      )}

      {loading && !communications.length ? (
        <Loading>Getting your calls and messages…</Loading>
      ) : !communications.length ? (
        <Empty
          title="Nothing written down yet."
          detail="After a call, write what was said so no one has to remember it."
        />
      ) : !filtered.length ? (
        <Empty title="Nothing found." detail="Try another word, or choose All." />
      ) : (
        <>
          {callBacks.length > 0 && (
            <>
              <GroupTitle>To call back</GroupTitle>
              <List>{callBacks.map(row)}</List>
            </>
          )}
          {others.length > 0 && (
            <>
              <GroupTitle>{callBacks.length ? "Everything else" : "Written down"}</GroupTitle>
              <List>{others.map(row)}</List>
            </>
          )}
        </>
      )}

      <Text style={S.small}>
        These are your own notes, not a medical record. In an emergency, call your
        local emergency number.
      </Text>
    </Page>
  );
}
