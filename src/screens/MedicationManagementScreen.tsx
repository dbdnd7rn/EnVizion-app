import { artworkColor } from "../themeColors";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import {
  correctManagedMedicationRecord,
  discontinueManagedMedication,
  loadMedicationManagement,
  recordManagedMedicationOutcome,
  reconcileManagedMedicationList,
  saveManagedMedication,
  type ManagedMedication,
  type ManagedMedicationRecord,
  type MedicationOutcome,
  type MedicationReconciliation,
} from "../medicationManagement";
import {
  medicationOutcomeLabel,
  medicationRefillState,
} from "../medicationManagementHelpers";
import {
  Choices,
  DayField,
  FormPart,
  FormTitle,
  GroupTitle,
  LinkButton,
  List,
  ListRow,
  RowIcon,
  Side,
  Summary,
  Tag,
} from "../components/CareKit";
import { confirmAction } from "../confirmAction";
import { friendlyDateTime, friendlyDay, inSentence } from "../friendlyDates";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { supabase } from "../supabase";
import { useCare } from "../store";
import { Button, C, Card, Field, Page, S, Txt } from "../ui";

type Draft = {
  id: string | null;
  name: string;
  instructions: string;
  time: string;
  dose: string;
  route: string;
  purpose: string;
  prescriber: string;
  pharmacy: string;
  isPrn: boolean;
  refillDueOn: string;
};

const emptyDraft: Draft = {
  id: null,
  name: "",
  instructions: "",
  time: "",
  dose: "",
  route: "",
  purpose: "",
  prescriber: "",
  pharmacy: "",
  isPrn: false,
  refillDueOn: "",
};

const countOf = (count: number) => `${count} ${count === 1 ? "medication" : "medications"}`;

function MedicationHeroGraphic() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 260 210" accessibilityElementsHidden>
      <Defs>
        <LinearGradient id="heroCapsulePurple" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#BE8AF6")} />
          <Stop offset="0.48" stopColor={artworkColor("#8B4AD0")} />
          <Stop offset="1" stopColor={artworkColor("#6327A0")} />
        </LinearGradient>
        <LinearGradient id="heroCapsuleLight" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#FFFFFF")} />
          <Stop offset="0.52" stopColor={artworkColor("#F1E5FF")} />
          <Stop offset="1" stopColor={artworkColor("#CFB0F3")} />
        </LinearGradient>
        <LinearGradient id="heroCapsulePink" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#F6DEFF")} />
          <Stop offset="1" stopColor={artworkColor("#C99AEF")} />
        </LinearGradient>
      </Defs>

      <Circle cx="143" cy="101" r="92" fill={artworkColor("#F4EAFE")} />
      <Circle cx="206" cy="55" r="50" fill={artworkColor("#E8D6FB")} opacity={0.72} />
      <Ellipse cx="165" cy="185" rx="72" ry="12" fill={artworkColor("#B98BDA")} opacity={0.16} />

      <G transform="translate(83 27) rotate(39 44 68)">
        <Rect x="0" y="0" width="88" height="136" rx="44" fill={artworkColor("#6530A4")} opacity={0.14} />
        <Rect x="-2" y="-3" width="88" height="136" rx="44" fill="url(#heroCapsulePurple)" />
        <Path d="M0 67H86V89C86 113 67 133 43 133C19 133 0 113 0 89V67Z" fill="url(#heroCapsuleLight)" />
        <Path fill="none" d="M17 13C31 2 49 1 61 8" stroke={artworkColor("#E9D2FF")} strokeWidth="7" strokeLinecap="round" opacity={0.55} />
        <Path d="M8 72H78" stroke={artworkColor("#D9BEF2")} strokeWidth="2" opacity={0.6} />
      </G>

      <G transform="translate(132 93) rotate(101 34 58)">
        <Rect x="0" y="0" width="68" height="116" rx="34" fill={artworkColor("#6A31A5")} opacity={0.12} />
        <Rect x="-2" y="-3" width="68" height="116" rx="34" fill="url(#heroCapsuleLight)" />
        <Path d="M0 57H66V80C66 100 51 116 33 116C15 116 0 100 0 80V57Z" fill="url(#heroCapsulePurple)" />
        <Path fill="none" d="M13 12C25 5 38 5 48 9" stroke={artworkColor("#FFFFFF")} strokeWidth="6" strokeLinecap="round" opacity={0.72} />
      </G>

      <G transform="translate(74 105) rotate(-46 30 50)">
        <Rect x="0" y="0" width="60" height="100" rx="30" fill={artworkColor("#7240B0")} opacity={0.10} />
        <Rect x="-2" y="-3" width="60" height="100" rx="30" fill="url(#heroCapsulePink)" />
        <Path d="M0 49H58V70C58 87 45 100 29 100C13 100 0 87 0 70V49Z" fill="url(#heroCapsulePurple)" />
        <Path fill="none" d="M11 10C20 4 33 4 42 8" stroke={artworkColor("#FFFFFF")} strokeWidth="5" strokeLinecap="round" opacity={0.6} />
      </G>
    </Svg>
  );
}

export function MedicationManagementScreen() {
  const { state, dispatch } = useCare();
  const careRecipientId = state.careRecipientId;
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";

  const [medications, setMedications] = useState<ManagedMedication[]>([]);
  const [records, setRecords] = useState<ManagedMedicationRecord[]>([]);
  const [reconciliations, setReconciliations] = useState<
    MedicationReconciliation[]
  >([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editing, setEditing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [recordNotes, setRecordNotes] = useState<Record<string, string>>({});
  const [reconciliationNote, setReconciliationNote] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const { markLoaded, markFailed, loaded, blocked, stale } =
    useLoadStatus(careRecipientId);

  const refresh = useCallback(async () => {
    if (!careRecipientId) {
      setMedications([]);
      setRecords([]);
      setReconciliations([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const result = await loadMedicationManagement(careRecipientId);
      setMedications(result.medications);
      setRecords(result.records);
      setReconciliations(result.reconciliations);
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
      .channel(`medication-management:${careRecipientId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "medications",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "medication_records",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "medication_reconciliations",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => void refresh(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [careRecipientId, refresh]);

  const active = useMemo(
    () => medications.filter((medication) => medication.active),
    [medications],
  );
  const latestReconciliation = reconciliations[0] ?? null;
  const refillAttention = useMemo(
    () =>
      active.filter((medication) => {
        const status = medicationRefillState(medication);
        return status === "soon" || status === "overdue";
      }),
    [active],
  );

  const activity = useMemo(() => {
    const medicationNames = new Map(medications.map((medication) => [medication.id, medication.name]));
    return [
      ...records.map((record) => ({
        id: "record-" + record.id,
        type: "record" as const,
        at: record.recordedAt,
        title: medicationNames.get(record.medicationId) ?? "Medication",
        subtitle: medicationOutcomeLabel(record.status),
        record,
      })),
      ...reconciliations.map((reconciliation) => ({
        id: "reconciliation-" + reconciliation.id,
        type: "reconciliation" as const,
        at: reconciliation.createdAt,
        title: "List review",
        subtitle: countOf(reconciliation.medicationCount),
        reconciliation,
      })),
    ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [medications, reconciliations, records]);

  function startEdit(medication?: ManagedMedication) {
    if (!medication) {
      setDraft(emptyDraft);
    } else {
      setDraft({
        id: medication.id,
        name: medication.name,
        instructions: medication.instructions,
        time: medication.time,
        dose: medication.dose,
        route: medication.route,
        purpose: medication.purpose,
        prescriber: medication.prescriber,
        pharmacy: medication.pharmacy,
        isPrn: medication.isPrn,
        refillDueOn: medication.refillDueOn,
      });
    }
    setEditing(true);
    setMessage("");
  }

  function closeForm() {
    setEditing(false);
    setDraft(emptyDraft);
  }

  async function save() {
    if (!careRecipientId || readOnly) return;
    setBusyId("save");
    setMessage("");
    try {
      const medication = await saveManagedMedication({
        careRecipientId,
        ...draft,
      });

      dispatch({
        type: draft.id ? "edit-med" : "add-med",
        medication: {
          id: medication.id,
          name: medication.name,
          instructions: medication.instructions,
          time: medication.time,
        },
      });

      closeForm();
      await refresh();
      setMessage("Medication saved.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save the medication.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function record(
    medication: ManagedMedication,
    status: MedicationOutcome,
  ) {
    if (!careRecipientId || readOnly) return;
    setBusyId("record-" + medication.id);
    setMessage("");
    try {
      const record = await recordManagedMedicationOutcome({
        careRecipientId,
        medicationId: medication.id,
        status,
        note: recordNotes[medication.id] ?? "",
      });
      setRecordNotes((current) => ({ ...current, [medication.id]: "" }));
      setOpenId(null);

      if (status === "taken" || status === "prn_taken") {
        dispatch({
          type: "record-med",
          record: {
            id: record.id,
            medication: {
              id: medication.id,
              name: medication.name,
              instructions: medication.instructions,
              time: medication.time,
            },
            recordedAt: record.recordedAt,
          },
        });
      }

      await refresh();
      setMessage(medicationOutcomeLabel(status) + ".");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save this medication record.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function reconcile() {
    if (!careRecipientId || readOnly) return;
    setBusyId("reconcile");
    setMessage("");
    try {
      await reconcileManagedMedicationList(
        careRecipientId,
        reconciliationNote,
      );
      setReconciliationNote("");
      setOpenId(null);
      await refresh();
      setMessage("List review saved.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save this list review.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function discontinue(medication: ManagedMedication) {
    if (!careRecipientId || readOnly || busyId) return;
    const confirmed = await confirmAction({
      title: "Take this off the list?",
      message: `${medication.name} will no longer show as active. Its past records stay in the activity below.`,
      confirmLabel: "Yes, take it off",
      cancelLabel: "Keep it",
    });
    if (!confirmed) return;
    setBusyId("stop-" + medication.id);
    try {
      await discontinueManagedMedication(careRecipientId, medication.id);
      dispatch({ type: "remove-med", id: medication.id });
      setOpenId(null);
      await refresh();
      setMessage(medication.name + " moved out of the active list.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We could not update the active medication list.");
    } finally {
      setBusyId(null);
    }
  }

  async function withdraw(record: ManagedMedicationRecord) {
    if (!careRecipientId || readOnly || busyId) return;
    setBusyId("correct-" + record.id);
    try {
      const at = await correctManagedMedicationRecord(careRecipientId, record.id);
      dispatch({ type: "correct-med", id: record.id, at });
      setOpenId(null);
      await refresh();
      setMessage("Medication record withdrawn. The original entry remains visible for clarity.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We could not correct this medication record.");
    } finally {
      setBusyId(null);
    }
  }

  const busy = busyId !== null;
  const toggle = (id: string) => setOpenId((current) => (current === id ? null : id));
  const change = (values: Partial<Draft>) => setDraft((current) => ({ ...current, ...values }));

  if (!careRecipientId) {
    return (
      <Page>
        <Summary
          title="Choose who you care for first"
          detail="Medications belong to the person you are caring for."
        />
      </Page>
    );
  }

  if (blocked) {
    return <LoadFailed what="the medications" busy={loading} onRetry={() => void refresh()} />;
  }

  if (editing && !readOnly) {
    return (
      <Page resetKey={draft.id ?? "new"} notice={message} onDismissNotice={() => setMessage("")}>
        <FormTitle title={draft.id ? "Change medication" : "Add a medication"} onClose={closeForm} />
        <Field label="Medication name" value={draft.name} onChange={(name) => change({ name })} />
        <Side>
          <View style={{ flex: 1 }}>
            <Field label="Dose" value={draft.dose} onChange={(dose) => change({ dose })} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Route" value={draft.route} onChange={(route) => change({ route })} />
          </View>
        </Side>
        <Field label="Directions" value={draft.instructions} onChange={(instructions) => change({ instructions })} multiline />
        <FormPart title="When is it taken?">
          <Choices
            options={[
              { value: "scheduled", label: "Scheduled" },
              { value: "prn", label: "As needed (PRN)" },
            ]}
            value={draft.isPrn ? "prn" : "scheduled"}
            disabled={busy}
            onChange={(value) => change({ isPrn: value === "prn" })}
          />
        </FormPart>
        <Field label="Scheduled time" value={draft.time} onChange={(time) => change({ time })} />
        <Field label="Purpose (optional)" value={draft.purpose} onChange={(purpose) => change({ purpose })} />
        <Field label="Prescriber (optional)" value={draft.prescriber} onChange={(prescriber) => change({ prescriber })} />
        <Field label="Pharmacy (optional)" value={draft.pharmacy} onChange={(pharmacy) => change({ pharmacy })} />
        <View style={{ flexDirection: "row" }}>
          <DayField
            label="Refill date (optional)"
            value={draft.refillDueOn}
            emptyLabel="Choose a day"
            onChange={(refillDueOn) => change({ refillDueOn })}
          />
        </View>
        {Boolean(draft.refillDueOn) && (
          <LinkButton title="Remove refill date" disabled={busy} onPress={() => change({ refillDueOn: "" })} />
        )}
        <Button
          title={busyId === "save" ? "Saving…" : "Save medication"}
          disabled={busy || !draft.name.trim() || !draft.instructions.trim()}
          onPress={() => void save()}
        />
      </Page>
    );
  }

  function medicationRow(medication: ManagedMedication) {
    const refill = medicationRefillState(medication);
    const refillDay = medication.refillDueOn ? inSentence(friendlyDay(medication.refillDueOn)) : "";
    const needsRefill = refill === "overdue" || refill === "soon";
    return (
      <ListRow
        key={medication.id}
        left={<RowIcon name="medical-outline" />}
        title={medication.name}
        detail={[
          [medication.dose, medication.route, medication.time].filter(Boolean).join(" · "),
          medication.instructions,
        ].filter(Boolean).join("\n")}
        alert={needsRefill ? `Refill ${refill === "overdue" ? "was due" : "due"} ${refillDay}` : undefined}
        right={medication.isPrn ? <Tag>PRN</Tag> : undefined}
        expanded={openId === medication.id}
        onPress={() => toggle(medication.id)}
      >
        {Boolean(medication.purpose) && <Txt>Purpose: {medication.purpose}</Txt>}
        {Boolean(medication.prescriber) && <Txt>Prescriber: {medication.prescriber}</Txt>}
        {Boolean(medication.pharmacy) && <Txt>Pharmacy: {medication.pharmacy}</Txt>}
        {Boolean(refillDay) && !needsRefill && <Txt>Refill due {refillDay}</Txt>}
        {!readOnly && (
          <>
            <Field
              label="Note (optional)"
              value={recordNotes[medication.id] ?? ""}
              onChange={(value) => setRecordNotes((current) => ({ ...current, [medication.id]: value }))}
              multiline
            />
            <Side>
              <View style={{ flex: 1 }}>
                <Button title="Taken" disabled={busy} onPress={() => void record(medication, "taken")} />
              </View>
              <View style={{ flex: 1 }}>
                <Button title="Not taken" secondary disabled={busy} onPress={() => void record(medication, "not_taken")} />
              </View>
            </Side>
            {medication.isPrn && (
              <Button title="PRN taken" secondary disabled={busy} onPress={() => void record(medication, "prn_taken")} />
            )}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <LinkButton title="Change" icon="create-outline" disabled={busy} onPress={() => startEdit(medication)} />
              <LinkButton title="No longer active" tone="late" disabled={busy} onPress={() => void discontinue(medication)} />
            </View>
          </>
        )}
      </ListRow>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={!loaded ? "Medications" : active.length ? `${active.length} active ${active.length === 1 ? "medication" : "medications"}` : "No medications yet"}
        alert={
          refillAttention.length
            ? `${refillAttention.length} ${refillAttention.length === 1 ? "refill needs" : "refills need"} attention`
            : undefined
        }
        detail={state.careRecipientName ? `For ${state.careRecipientName}` : undefined}
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {readOnly ? (
        <Txt>You can see the medications here. The caregivers keep this list up to date.</Txt>
      ) : (
        <Button title="Add a medication" icon="add" disabled={busy} onPress={() => startEdit()} />
      )}

      {!loaded ? (
        <Card>
          <ActivityIndicator color={C.purple} />
          <Txt>Getting the medications…</Txt>
        </Card>
      ) : active.length ? (
        <List>{active.map(medicationRow)}</List>
      ) : (
        <Card style={{ alignItems: "center" }}>
          <View style={{ width: 136, height: 110 }}>
            <MedicationHeroGraphic />
          </View>
          <Txt style={{ textAlign: "center" }}>
            {readOnly
              ? "When a caregiver adds a medication, you will see it here."
              : "Add the first one with the directions from its label."}
          </Txt>
        </Card>
      )}

      <GroupTitle>Check and stay safe</GroupTitle>
      <List>
        <ListRow
          left={<RowIcon name="checkmark-done-outline" />}
          title="Review your list"
          detail={
            latestReconciliation
              ? `Last reviewed ${inSentence(friendlyDateTime(latestReconciliation.createdAt))}`
              : loaded ? "Not reviewed yet" : undefined
          }
          expanded={openId === "review"}
          onPress={() => toggle("review")}
        >
          <Txt>Check against pharmacy labels or care team records.</Txt>
          {!readOnly && (
            <>
              <Field label="Note (optional)" value={reconciliationNote} onChange={setReconciliationNote} multiline />
              <Button
                title={busyId === "reconcile" ? "Saving review…" : "Confirm list review"}
                disabled={busy || !loaded}
                onPress={() => void reconcile()}
              />
            </>
          )}
        </ListRow>
        <ListRow
          left={<RowIcon name="shield-checkmark-outline" />}
          title="Medication safety"
          expanded={openId === "safety"}
          onPress={() => toggle("safety")}
        >
          <Txt>
            EnVizion records caregiver information; it does not prescribe, calculate doses, or tell you to start, stop, hold, or change a medication.
          </Txt>
          <Txt>
            Follow the pharmacy label and the healthcare team’s instructions. Confirm medication changes with the appropriate clinician or pharmacist.
          </Txt>
          <Txt>
            For a possible medical emergency or serious medication reaction, use the appropriate local emergency service rather than waiting on the app.
          </Txt>
        </ListRow>
      </List>

      {activity.length > 0 && (
        <>
          <GroupTitle>Recent activity</GroupTitle>
          <List>
            {activity.slice(0, 30).map((item) => {
              const note = item.type === "record" ? item.record.note : item.reconciliation.note;
              const correctable = item.type === "record" && !item.record.correctedAt && !readOnly;
              const opens = Boolean(note) || correctable;
              return (
                <ListRow
                  key={item.id}
                  left={<RowIcon name={item.type === "reconciliation" ? "checkmark-done-outline" : "medical-outline"} />}
                  title={item.title}
                  detail={`${item.subtitle}\n${friendlyDateTime(item.at)}`}
                  expanded={opens ? openId === item.id : undefined}
                  onPress={opens ? () => toggle(item.id) : undefined}
                >
                  {opens && (
                    <>
                      {Boolean(note) && <Text style={[S.body, { color: C.ink }]}>{note}</Text>}
                      {correctable && (
                        <LinkButton
                          title="Correct / withdraw this record"
                          icon="arrow-undo-outline"
                          disabled={busy}
                          onPress={() => void withdraw(item.record)}
                        />
                      )}
                    </>
                  )}
                </ListRow>
              );
            })}
          </List>
        </>
      )}

      <Txt style={S.small}>Follow your healthcare team’s instructions.</Txt>
    </Page>
  );
}
