import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import {
  careContactCategories,
  careContactCategoryLabels,
  careContactSearchText,
  createCareContact,
  deleteCareContact,
  loadCareContacts,
  preferredContactMethodLabels,
  preferredContactMethods,
  updateCareContact,
  type CareContact,
  type CareContactCategory,
  type CareContactInput,
} from "../careContacts";
import {
  Actions,
  Choices,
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
  Summary,
} from "../components/CareKit";
import { confirmAction } from "../confirmAction";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { useCare } from "../store";
import { themeAction, themeForeground } from "../themeColors";
import { Button, C, Field, Icon, Page, S, Txt } from "../ui";

const categoryIcons: Record<CareContactCategory, string> = {
  primary_care: "medkit-outline",
  specialist: "person-outline",
  pharmacy: "medical-outline",
  home_health: "home-outline",
  insurance: "shield-checkmark-outline",
  hospital_department: "business-outline",
  other: "ellipsis-horizontal",
};

function blankContact(): CareContactInput {
  return {
    category: "primary_care",
    providerName: "",
    organizationName: "",
    specialty: "",
    phone: "",
    email: "",
    address: "",
    preferredContactMethod: "phone",
    officeHours: "",
    notes: "",
  };
}

export function CareContactsScreen() {
  const { state } = useCare();
  const careRecipientId = state.careRecipientId;
  const viewer =
    state.accessRole === "viewer" || state.accessRole === "patient";
  const [contacts, setContacts] = useState<CareContact[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CareContactInput>(blankContact());
  const { markLoaded, markFailed, loaded, blocked, stale } = useLoadStatus(careRecipientId);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const serial = ++request.current;
    if (!careRecipientId) {
      setContacts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const next = await loadCareContacts(careRecipientId);
      // A slow answer for one person must not land on another person's list.
      if (serial !== request.current) return;
      setContacts(next);
      markLoaded();
    } catch {
      if (serial === request.current) markFailed();
    } finally {
      if (serial === request.current) setLoading(false);
    }
  }, [careRecipientId, markFailed, markLoaded]);

  useEffect(() => {
    setContacts([]);
    setQuery("");
    setMessage("");
    closeForm();
    void refresh();
  }, [refresh]);

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return careContactCategories
      .map((category) => ({
        category,
        contacts: contacts.filter(
          (contact) =>
            contact.category === category &&
            (!needle || careContactSearchText(contact).includes(needle)),
        ),
      }))
      .filter((group) => group.contacts.length);
  }, [contacts, query]);

  function openAdd() {
    setEditingId(null);
    setDraft(blankContact());
    setFormOpen(true);
    setMessage("");
  }

  function openEdit(contact: CareContact) {
    setEditingId(contact.id);
    setDraft({
      category: contact.category,
      providerName: contact.providerName,
      organizationName: contact.organizationName,
      specialty: contact.specialty,
      phone: contact.phone,
      email: contact.email,
      address: contact.address,
      preferredContactMethod: contact.preferredContactMethod,
      officeHours: contact.officeHours,
      notes: contact.notes,
    });
    setFormOpen(true);
    setMessage("");
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setDraft(blankContact());
  }

  async function save() {
    if (!careRecipientId || viewer || busy) return;

    if (!draft.providerName.trim()) {
      setMessage("Write a name first.");
      return;
    }

    if (
      draft.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())
    ) {
      setMessage("Check the email address. It should look like name@example.com.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      if (editingId) await updateCareContact(careRecipientId, editingId, draft);
      else await createCareContact(careRecipientId, draft);
      const saved = editingId ? "Contact saved." : "Contact added.";
      closeForm();
      await refresh();
      setMessage(saved);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not save this contact.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(contactId: string) {
    if (!careRecipientId || viewer || busy) return;
    const name = contacts.find((contact) => contact.id === contactId)?.providerName;
    const confirmed = await confirmAction({
      title: "Delete this contact?",
      message: `“${name ?? "This contact"}” will be removed for everyone on the care team. You cannot get it back.`,
      confirmLabel: "Yes, delete it",
      cancelLabel: "Keep it",
    });
    if (!confirmed) return;

    setBusy(true);
    setMessage("");
    try {
      await deleteCareContact(careRecipientId, contactId);
      closeForm();
      await refresh();
      setMessage("Contact deleted.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not delete this contact.",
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
          detail="Contacts belong to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return <LoadFailed what="your contacts" busy={loading} onRetry={() => void refresh()} />;
  }

  if (formOpen && !viewer) {
    const change = (next: Partial<CareContactInput>) =>
      setDraft((current) => ({ ...current, ...next }));
    return (
      <Page
        resetKey={editingId ?? "new"}
        notice={message}
        onDismissNotice={() => setMessage("")}
      >
        <FormTitle
          title={editingId ? "Change contact" : "Add a contact"}
          onClose={() => {
            closeForm();
            setMessage("");
          }}
        />
        <FormPart title="Who is it?">
          <Choices
            options={careContactCategories.map((value) => ({
              value,
              label: careContactCategoryLabels[value],
            }))}
            value={draft.category}
            disabled={busy}
            onChange={(category) => change({ category })}
          />
        </FormPart>
        <Field
          label="Name of the person or place"
          value={draft.providerName}
          onChange={(providerName) => change({ providerName })}
        />
        <Field
          label="Phone number"
          value={draft.phone}
          onChange={(phone) => change({ phone })}
          phone
        />
        <MoreOptions
          title="Add more details"
          open={Boolean(
            editingId &&
              (draft.specialty ||
                draft.organizationName ||
                draft.email ||
                draft.address ||
                draft.officeHours ||
                draft.notes ||
                draft.preferredContactMethod !== "phone"),
          )}
        >
          <Field
            label="What they do, such as heart doctor"
            value={draft.specialty}
            onChange={(specialty) => change({ specialty })}
          />
          <Field
            label="Clinic, hospital or company"
            value={draft.organizationName}
            onChange={(organizationName) => change({ organizationName })}
          />
          <Field
            label="Email"
            value={draft.email}
            onChange={(value) => change({ email: value })}
            email
          />
          <Field
            label="Address"
            value={draft.address}
            onChange={(address) => change({ address })}
            multiline
          />
          <Field
            label="Opening hours"
            value={draft.officeHours}
            onChange={(officeHours) => change({ officeHours })}
          />
          <FormPart title="Best way to reach them">
            <Choices
              options={preferredContactMethods.map((value) => ({
                value,
                label: preferredContactMethodLabels[value],
              }))}
              value={draft.preferredContactMethod}
              disabled={busy}
              onChange={(preferredContactMethod) => change({ preferredContactMethod })}
            />
          </FormPart>
          <Field
            label="Notes"
            value={draft.notes}
            onChange={(notes) => change({ notes })}
            multiline
          />
        </MoreOptions>
        <Button
          title={busy ? "Saving…" : editingId ? "Save changes" : "Add contact"}
          disabled={busy}
          onPress={() => void save()}
        />
        {editingId && (
          <LinkButton
            title="Delete this contact"
            tone="late"
            icon="trash-outline"
            disabled={busy}
            onPress={() => void remove(editingId)}
          />
        )}
      </Page>
    );
  }

  function row(contact: CareContact) {
    const expanded = openId === contact.id;
    const lines = [
      ["Phone", contact.phone],
      ["Email", contact.email],
      ["Address", contact.address],
      ["Open", contact.officeHours],
      [
        "Best way to reach them",
        contact.preferredContactMethod === "phone"
          ? ""
          : preferredContactMethodLabels[contact.preferredContactMethod],
      ],
      ["Notes", contact.notes],
    ].filter(([, value]) => value);
    return (
      <View key={contact.id}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <ListRow
              left={<RowIcon name={categoryIcons[contact.category]} />}
              title={contact.providerName}
              detail={
                [contact.specialty, contact.organizationName].filter(Boolean).join(" · ") ||
                contact.phone ||
                undefined
              }
              expanded={expanded}
              onPress={() => setOpenId(expanded ? null : contact.id)}
            />
          </View>
          {Boolean(contact.phone) && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Call ${contact.providerName}`}
              onPress={() => void call(contact.phone)}
              style={({ pressed }) => ({
                width: 46,
                height: 46,
                marginRight: 14,
                borderRadius: 23,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: themeAction(C.purple),
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Icon name="call" size={20} color={themeForeground("#FFFFFF")} />
            </Pressable>
          )}
        </View>
        {expanded && (
          <View style={{ paddingHorizontal: 14, paddingBottom: 16, gap: 12 }}>
            {lines.map(([label, value]) => (
              <View key={label} style={{ gap: 1 }}>
                <Text style={[S.small, { fontSize: 12.5 }]}>{label}</Text>
                <Text selectable style={[S.body, { fontSize: 16, color: C.ink }]}>{value}</Text>
              </View>
            ))}
            {!lines.length && <Txt>No phone number or other details yet.</Txt>}
            <Actions>
              {Boolean(contact.email) && (
                <LinkButton
                  title="Email"
                  icon="mail-outline"
                  onPress={() => void email(contact.email)}
                />
              )}
              {!viewer && (
                <LinkButton
                  title="Change"
                  icon="create-outline"
                  disabled={busy}
                  onPress={() => openEdit(contact)}
                />
              )}
            </Actions>
          </View>
        )}
      </View>
    );
  }

  return (
    <Page resetKey="list" notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title="Who to call"
        detail={`Doctors, pharmacy, insurance and others for ${state.careRecipientName || "the person you care for"}.`}
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {viewer ? (
        <Txt>You can see the contacts here. The caregivers add and change them.</Txt>
      ) : (
        <Button title="Add a contact" icon="add" onPress={openAdd} />
      )}

      {contacts.length > 5 && (
        <Field label="Search for a name or word" value={query} onChange={setQuery} />
      )}

      {!loaded ? (
        <Loading>Getting your contacts…</Loading>
      ) : !contacts.length ? (
        <Empty
          title="No contacts yet."
          detail={
            viewer
              ? "When a caregiver adds a contact, you will see it here."
              : "Start with the main doctor and the pharmacy, so the numbers are here when you need them."
          }
        />
      ) : !groups.length ? (
        <Empty title="Nothing found." detail="Try another name or word." />
      ) : (
        groups.map((group) => (
          <React.Fragment key={group.category}>
            <GroupTitle>{careContactCategoryLabels[group.category]}</GroupTitle>
            <List>{group.contacts.map(row)}</List>
          </React.Fragment>
        ))
      )}

      <Text style={S.small}>
        Everyone with access to this care profile can see these contacts. In an
        emergency, call your local emergency number.
      </Text>
    </Page>
  );
}
