import { PageGrow, ReducedMotion } from "../navigationMotion";
import { themeForeground, themeBorder, themeShadow, artworkColor } from "../themeColors";
import { themeBackground, themeAction, themeIconSurface } from "../themeColors";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "react-native-qrcode-svg";
import { ActivityIndicator, Animated, Easing, Linking, Modal, Platform, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  loadEmergencyCenterData,
  saveEmergencyProfile,
  type EmergencyCenterData,
} from "../emergencyCenter";
import {
  emergencyProfileCompleteness,
  emergencyReviewLabel,
} from "../emergencyCenterHelpers";
import { emergencyPreparednessItems, type EmergencyPreparednessItem } from "../emergencyGuidanceHelpers";
import { EmergencyGuidanceModal } from "./EmergencyGuidanceModal";
import {
  buildEmergencyOfflineSummary,
  buildEmergencyOnePageHtml,
  cacheEmergencyOfflineSummary,
  emergencyCodeStatusLabel,
  emergencyPoaStatusLabel,
  loadEmergencyOfflineSummary,
  type EmergencyOfflineSummary,
} from "../emergencyOffline";
import {
  createEmergencyShareLink,
  loadEmergencyShareLinks,
  revokeEmergencyShareLink,
  type CreatedEmergencyShareLink,
  type EmergencyShareLink,
} from "../emergencyShare";
import { medicationReconciliationLabel } from "../medicationManagementHelpers";
import { printHtmlResource } from "../printing";
import { supabase } from "../supabase";
import { useCare } from "../store";
import { useWorkspaceCovered } from "../WorkspaceCover";
import { useAuth } from "../auth";
import { emergencyAccessWasDenied, emergencyScope, emergencySnapshotStaleness, isCurrentEmergencyRequest } from "../emergencyAccessSafety";
import {
  Button,
  C,
  Card,
  Field,
  Heading,
  Icon,
  Page,
  S,
  ScrollIntoView,
  Txt,
} from "../ui";
import { useNav } from "../useNav";
import { BloodDrop, IdCardBackground, LanyardArt, PulseLine } from "../components/EmergencyIdArt";

const codeStatusChoices = [
  ["unknown", "Not recorded"],
  ["full_code", "Full code"],
  ["dnr", "DNR"],
  ["dni", "DNI"],
  ["dnr_dni", "DNR / DNI"],
  ["other", "Other"],
] as const;

const poaStatusChoices = [
  ["unknown", "Not recorded"],
  ["none", "No POA"],
  ["on_file", "POA on file"],
  ["not_on_file", "POA identified"],
] as const;

const emptyData = (): EmergencyCenterData => ({
  profile: null,
  recipient: {
    displayName: "Care profile",
    emergencyContactName: "",
    emergencyContactPhone: "",
  },
  contacts: [],
  keyDocuments: [],
  medications: [],
  latestReconciliation: null,
  transitionPlan: null,
  transitionFollowUps: [],
});

const cardInk = artworkColor("#FFFFFF");
const cardSoft = artworkColor("#E9D5F3");

/** One question a helper will ask, sitting on the heartbeat line. */
function PulseRow({
  title,
  question,
  value,
  icon,
  alive,
  add,
  hint,
  onHint,
  last = false,
  locked = false,
  readOnly = false,
  open,
  onPress,
  children,
}: {
  title: string;
  question: string;
  value: string;
  icon: string;
  alive: boolean;
  add: string;
  hint?: string;
  onHint?: () => void;
  last?: boolean;
  locked?: boolean;
  readOnly?: boolean;
  open?: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  const recorded = Boolean(value.trim());
  return (
    <View style={{ flexDirection: "row", gap: 14 }}>
      <View style={{ width: 48, alignItems: "center" }}>
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: alive ? themeAction("#74328F") : themeIconSurface("#F4ECFF"),
            borderWidth: alive ? 0 : 1.5,
            borderStyle: alive ? "solid" : "dashed",
            borderColor: themeBorder("#C9B4DA"),
          }}
        >
          <Icon name={icon} size={22} color={alive ? cardInk : themeForeground("#7D35B5")} />
        </View>
        {!last && <PulseLine alive={alive} />}
      </View>
      <View style={{ flex: 1, paddingBottom: last ? 0 : 20 }}>
        <Pressable
          accessibilityRole={locked ? undefined : "button"}
          accessibilityLabel={title + ": " + (recorded ? value : "Not added")}
          accessibilityState={open === undefined ? undefined : { expanded: open }}
          disabled={locked}
          onPress={onPress}
          style={({ pressed }) => ({
            minHeight: 48,
            justifyContent: "center",
            gap: 2,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text style={[S.body, { lineHeight: 20 }]}>{question}</Text>
          {recorded ? (
            <Text style={[S.h3, { fontSize: 18, lineHeight: 25 }]}>{value}</Text>
          ) : (
            <Text style={[S.h3, { fontSize: 18, lineHeight: 25, color: locked || readOnly ? C.muted : C.purple }]}>
              {locked || readOnly ? "Not added" : add}
            </Text>
          )}
        </Pressable>
        {Boolean(hint) && !locked && !readOnly && (
          <Pressable
            accessibilityRole="button"
            onPress={onHint}
            style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
          >
            <Text style={[S.h3, { fontSize: 14, color: C.purple }]}>{hint}</Text>
          </Pressable>
        )}
        {children}
      </View>
    </View>
  );
}

/** A small label and answer inside an opened question. */
function DetailLine({
  title,
  value,
  locked = false,
  readOnly = false,
  onPress,
}: {
  title: string;
  value: string;
  locked?: boolean;
  readOnly?: boolean;
  onPress: () => void;
}) {
  const recorded = Boolean(value.trim());
  return (
    <Pressable
      accessibilityRole={locked ? undefined : "button"}
      accessibilityLabel={title + ": " + (recorded ? value : "Not added")}
      disabled={locked}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        paddingVertical: 9,
        justifyContent: "center",
        borderTopWidth: 1,
        borderTopColor: C.line,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text style={[S.small, { fontSize: 13 }]}>{title}</Text>
      <Text style={[S.h3, { fontSize: 15, color: recorded ? C.ink : locked || readOnly ? C.muted : C.purple }]}>
        {recorded ? value : locked || readOnly ? "Not added" : "Add"}
      </Text>
    </Pressable>
  );
}

/** A button printed on the purple ID card. */
function CardButton({
  title,
  icon,
  quiet = false,
  disabled = false,
  onPress,
}: {
  title: string;
  icon: string;
  quiet?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const ink = quiet ? cardInk : artworkColor("#542267");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 50,
        borderRadius: 25,
        paddingHorizontal: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 9,
        backgroundColor: quiet ? artworkColor("#FFFFFF24") : cardInk,
        opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
      })}
    >
      <Icon name={icon} size={19} color={ink} />
      <Text style={[S.h3, { fontSize: 15, color: ink }]}>{title}</Text>
    </Pressable>
  );
}

type EmergencyDetailSection =
  | "hospital" | "allergies" | "conditions" | "directive"
  | "bloodType" | "codeStatus" | "poa" | "language" | "notes";

const emergencyDetailLabels: Record<EmergencyDetailSection, string> = {
  hospital: "Hospital",
  allergies: "Allergies",
  conditions: "Conditions",
  directive: "Advance directive",
  bloodType: "Blood type",
  codeStatus: "Code status",
  poa: "Healthcare POA",
  language: "Primary language",
  notes: "Emergency notes",
};

const emergencyDetailIcons: Record<EmergencyDetailSection, string> = {
  hospital: "business-outline",
  allergies: "medical-outline",
  conditions: "heart-outline",
  directive: "document-text-outline",
  bloodType: "water-outline",
  codeStatus: "shield-checkmark-outline",
  poa: "person-circle-outline",
  language: "language-outline",
  notes: "create-outline",
};

export function EmergencyCenterScreen() {
  const reducedMotion = React.useContext(ReducedMotion);
  const n = useNav();
  const { state } = useCare();
  const covered = useWorkspaceCovered();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const careRecipientId = state.careRecipientId;
  const activeScope = emergencyScope(userId, careRecipientId);
  const currentScopeRef = useRef(activeScope);
  currentScopeRef.current = activeScope;
  const requestSerialRef = useRef(0);
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";

  const [storedData, setStoredData] = useState<EmergencyCenterData>(emptyData);
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  const [offlineScope, setOfflineScope] = useState<string | null>(null);
  const [offlineReady, setOfflineReady] = useState(false);
  // Never render the last selected patient's details while a new profile loads.
  const data = loadedScope === activeScope && activeScope ? storedData : emptyData();
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [activeDetail, setActiveDetail] = useState<EmergencyDetailSection | null>(null);
  const [detailDirty, setDetailDirty] = useState(false);
  const [confirmDiscardDetail, setConfirmDiscardDetail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [offlineSummary, setOfflineSummary] =
    useState<EmergencyOfflineSummary | null>(null);
  const [shareLinks, setShareLinks] = useState<EmergencyShareLink[]>([]);
  const [createdShare, setCreatedShare] =
    useState<CreatedEmergencyShareLink | null>(null);
  const [shareMinutes, setShareMinutes] = useState(60);
  const [emergencyGuideOpen, setEmergencyGuideOpen] = useState(false);
  const [wishesOpen, setWishesOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  // The ID card: details on the front, the hospital QR code on the back.
  const [cardBack, setCardBack] = useState(false);
  const [turn] = useState(() => new Animated.Value(0));
  // Why live information is missing. Kept apart from `message` so a later result cannot replace it.
  const [loadIssue, setLoadIssue] = useState("");

  const [localEmergencyNumber, setLocalEmergencyNumber] = useState("");
  const [preferredHospital, setPreferredHospital] = useState("");
  const [allergies, setAllergies] = useState("");
  const [importantConditions, setImportantConditions] = useState("");
  const [medicalDevices, setMedicalDevices] = useState("");
  const [advanceDirectiveLocation, setAdvanceDirectiveLocation] = useState("");
  const [emergencyNotes, setEmergencyNotes] = useState("");
  const [bloodType, setBloodType] = useState("");
  const [primaryLanguage, setPrimaryLanguage] = useState("");
  const [codeStatus, setCodeStatus] =
    useState<NonNullable<EmergencyCenterData["profile"]>["codeStatus"]>("unknown");
  const [dnrLocation, setDnrLocation] = useState("");
  const [poaStatus, setPoaStatus] =
    useState<NonNullable<EmergencyCenterData["profile"]>["poaStatus"]>("unknown");
  const [poaName, setPoaName] = useState("");
  const [poaPhone, setPoaPhone] = useState("");

  const applyProfile = useCallback((next: EmergencyCenterData) => {
    setStoredData(next);
    const profile = next.profile;
    setLocalEmergencyNumber(profile?.localEmergencyNumber ?? "");
    setPreferredHospital(profile?.preferredHospital ?? "");
    setAllergies(profile?.allergies ?? "");
    setImportantConditions(profile?.importantConditions ?? "");
    setMedicalDevices(profile?.medicalDevices ?? "");
    setAdvanceDirectiveLocation(profile?.advanceDirectiveLocation ?? "");
    setEmergencyNotes(profile?.emergencyNotes ?? "");
    setBloodType(profile?.bloodType ?? "");
    setPrimaryLanguage(profile?.primaryLanguage ?? "");
    setCodeStatus(profile?.codeStatus ?? "unknown");
    setDnrLocation(profile?.dnrLocation ?? "");
    setPoaStatus(profile?.poaStatus ?? "unknown");
    setPoaName(profile?.poaName ?? "");
    setPoaPhone(profile?.poaPhone ?? "");
  }, []);

  const refresh = useCallback(async () => {
    const recipientId = careRecipientId;
    const accountId = userId;
    const requestedScope = emergencyScope(accountId, recipientId);
    const serial = ++requestSerialRef.current;
    const isCurrent = () => isCurrentEmergencyRequest(
      requestedScope, currentScopeRef.current, serial, requestSerialRef.current,
    );

    setLoading(true);
    setLoadedScope(null);
    setOfflineScope(null);
    setOfflineSummary(null);
    setOfflineReady(false);
    setShareLinks([]);
    setCreatedShare(null);
    setMessage("");
    setLoadIssue("");

    if (!recipientId || !accountId || !requestedScope) {
      applyProfile(emptyData());
      setLoading(false);
      return;
    }

    try {
      const next = await loadEmergencyCenterData(recipientId);
      if (!isCurrent()) return;
      applyProfile(next);
      setLoadedScope(requestedScope);
      // Show the saved details now. The offline copy and share links can finish afterwards.
      setLoading(false);

      let cacheWarning = "";
      try {
        const cached = await cacheEmergencyOfflineSummary(recipientId, next, accountId);
        if (!isCurrent()) return;
        setOfflineSummary(cached);
        setOfflineScope(requestedScope);
        setOfflineReady(Platform.OS !== "web");
      } catch {
        cacheWarning = "Live emergency information loaded, but the encrypted offline copy could not be saved on this device.";
      }

      if (!readOnly) {
        try {
          const links = await loadEmergencyShareLinks(recipientId);
          if (isCurrent()) setShareLinks(links);
        } catch {
          if (isCurrent()) setShareLinks([]);
        }
      }
      if (isCurrent()) {
        if (cacheWarning) setMessage(cacheWarning);
      }
    } catch (error) {
      if (!isCurrent()) return;
      const accessDenied = emergencyAccessWasDenied(error);
      const cached = accessDenied ? null
        : await loadEmergencyOfflineSummary(recipientId, accountId);
      if (!isCurrent()) return;
      applyProfile(emptyData());
      setLoadedScope(null);
      setOfflineSummary(cached);
      setOfflineScope(cached ? requestedScope : null);
      setOfflineReady(Boolean(cached));
      setShareLinks([]);
      setLoadIssue(
        accessDenied
          ? "Access to this emergency care profile could not be verified. No cached medical information is shown."
          : cached
            ? "Showing your last encrypted device snapshot. Changes made by the care team while offline will not appear here. " +
              (emergencySnapshotStaleness(cached.cachedAt) || "Confirm critical details when you reconnect.")
            : error instanceof Error ? error.message
            : "Emergency information could not be loaded. A prior secure snapshot was not available.",
      );
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [applyProfile, careRecipientId, userId, readOnly]);

  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    // Close previously opened care-profile guidance when the account/profile changes.
    setEmergencyGuideOpen(false);
    setWishesOpen(false);
    setChecklistOpen(false);
    setCardBack(false);
  }, [activeScope]);

  useEffect(() => {
    if (!careRecipientId) return;

    const channel = supabase
      .channel(`emergency-center:${careRecipientId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "care_emergency_profiles",
          filter: `care_recipient_id=eq.${careRecipientId}`,
        },
        () => {
          // Never overwrite an in-progress emergency profile draft.
          if (!editing && activeDetail === null) void refresh();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [careRecipientId, refresh, editing, activeDetail]);

  const completeness = useMemo(
    () => emergencyProfileCompleteness(data),
    [data],
  );
  const preparednessItems = useMemo(
    () => emergencyPreparednessItems(data),
    [data],
  );

  function openPreparednessItem(key: EmergencyPreparednessItem["key"]) {
    switch (key) {
      case "emergency_number": openProfileDetail("hospital"); break;
      case "primary_contact": if (!readOnly) n.navigate("CareContacts"); break;
      case "allergies": openProfileDetail("allergies"); break;
      case "conditions": openProfileDetail("conditions"); break;
      case "medication_review": if (readOnly) n.navigate("PatientMedications"); else n.navigate("Medications"); break;
      case "key_documents": n.navigate("CareDocuments"); break;
    }
  }

  const criticalSummary = useMemo(() => {
    if (loadedScope === activeScope && activeScope && data.profile && careRecipientId) {
      return buildEmergencyOfflineSummary(careRecipientId, data);
    }
    return loadedScope !== activeScope && offlineScope === activeScope && activeScope &&
      offlineSummary?.careRecipientId === careRecipientId ? offlineSummary : null;
  }, [activeScope, loadedScope, offlineScope, careRecipientId, data, offlineSummary]);
  const showingOfflineSnapshot = !data.profile && criticalSummary !== null;
  const live = loadedScope === activeScope && Boolean(activeScope);
  // What the page lists: live records, or the encrypted snapshot when offline. Never blank fields
  // for information that simply failed to load.
  const shown = useMemo(
    () => criticalSummary ??
      (live && careRecipientId ? buildEmergencyOfflineSummary(careRecipientId, data) : null),
    [criticalSummary, live, careRecipientId, data],
  );
  const ready = (key: EmergencyPreparednessItem["key"]) =>
    preparednessItems.some((item) => item.key === key && item.complete);
  const medicationCount = live ? data.medications.length : shown?.medications.length ?? 0;
  const medicationText = shown ? [
    ...shown.medications.slice(0, 4).map((medication) => [
      medication.name, medication.dose, medication.route, medication.isPrn ? "PRN" : "",
    ].filter(Boolean).join(" · ")),
    medicationCount > 4 ? `+ ${medicationCount - 4} more` : "",
  ].filter(Boolean).join("\n") : "";
  const codeStatusText = shown && shown.codeStatus !== "unknown"
    ? emergencyCodeStatusLabel(shown.codeStatus) : "";
  const poaText = shown && shown.poaStatus !== "unknown"
    ? [emergencyPoaStatusLabel(shown.poaStatus), shown.poaName, shown.poaPhone]
        .filter(Boolean).join("\n") : "";
  // Closed, this row still says what has been decided.
  const wishesText = [
    codeStatusText,
    poaText && shown && emergencyPoaStatusLabel(shown.poaStatus),
    shown?.advanceDirectiveLocation && "Advance directive recorded",
  ].filter(Boolean).join("\n");

  function turnCard() {
    if (reducedMotion) {
      setCardBack((back) => !back);
      return;
    }
    const useNativeDriver = Platform.OS !== "web";
    Animated.timing(turn, { toValue: 1, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver })
      .start(({ finished }) => {
        // A second tap restarts the turn, so only the turn that finishes changes the face.
        if (!finished) return;
        // Edge-on, so the face can change unseen.
        setCardBack((back) => !back);
        turn.setValue(-1);
        Animated.timing(turn, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver })
          .start();
      });
  }

  async function createShare() {
    if (!careRecipientId || readOnly || busy || !activeScope || !data.profile) return;
    const requestedScope = activeScope;
    setBusy(true);
    setMessage("");
    try {
      const created = await createEmergencyShareLink({
        careRecipientId,
        expiresInMinutes: shareMinutes,
      });
      if (currentScopeRef.current !== requestedScope) return;
      setCreatedShare(created);
      const links = await loadEmergencyShareLinks(careRecipientId);
      if (currentScopeRef.current !== requestedScope) return;
      setShareLinks(links);
      setMessage(
        `Temporary emergency link created. It expires ${new Date(
          created.expiresAt,
        ).toLocaleString()}.`,
      );
    } catch (error) {
      if (currentScopeRef.current === requestedScope) {
        setMessage(
          error instanceof Error
            ? error.message
            : "We could not create the temporary emergency link.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function revokeShare(shareId: string) {
    if (readOnly || busy || !careRecipientId || !activeScope) return;
    const requestedScope = activeScope;
    const requestedRecipientId = careRecipientId;
    setBusy(true);
    setMessage("");
    try {
      await revokeEmergencyShareLink(shareId);
      if (currentScopeRef.current !== requestedScope) return;
      if (createdShare?.id === shareId) setCreatedShare(null);
      const links = await loadEmergencyShareLinks(requestedRecipientId);
      if (currentScopeRef.current !== requestedScope) return;
      setShareLinks(links);
      setMessage("Temporary emergency link revoked.");
    } catch (error) {
      if (currentScopeRef.current === requestedScope) {
        setMessage(
          error instanceof Error
            ? error.message
            : "We could not revoke the temporary emergency link.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function exportOnePageSummary() {
    if (!criticalSummary || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await printHtmlResource(
        "Emergency Care Summary",
        buildEmergencyOnePageHtml(criticalSummary),
      );
      setMessage("Emergency one-page summary prepared for printing or PDF sharing.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not create the emergency summary.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function save(markReviewed = false) {
    if (!careRecipientId || readOnly || busy) return;

    setBusy(true);
    setMessage("");
    try {
      await saveEmergencyProfile({
        careRecipientId,
        id: data.profile?.id,
        localEmergencyNumber,
        preferredHospital,
        allergies,
        importantConditions,
        medicalDevices,
        advanceDirectiveLocation,
        emergencyNotes,
        bloodType,
        primaryLanguage,
        codeStatus,
        dnrLocation,
        poaStatus,
        poaName,
        poaPhone,
        markReviewed,
      });
      setEditing(false);
      setActiveDetail(null);
      setDetailDirty(false);
      setConfirmDiscardDetail(false);
      await refresh();
      setMessage(
        markReviewed
          ? "Emergency information reviewed and timestamped."
          : "Emergency information saved.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save emergency information.",
      );
    } finally {
      setBusy(false);
    }
  }


  function openProfileDetail(section: EmergencyDetailSection) {
    if (busy) return;
    setMessage("");
    setDetailDirty(false);
    setConfirmDiscardDetail(false);
    setActiveDetail(section);
  }

  function discardDetail() {
    // Only drafts are cleared. Saving is the only operation that writes records.
    applyProfile(data);
    setActiveDetail(null);
    setDetailDirty(false);
    setConfirmDiscardDetail(false);
  }

  function closeProfileDetail() {
    if (busy) return;
    if (detailDirty) {
      setConfirmDiscardDetail(true);
      return;
    }
    discardDetail();
  }

  function detailField(
    label: string,
    value: string,
    onChange: (value: string) => void,
    multiline = false,
  ) {
    if (readOnly) {
      return (
        <View style={{ gap: 7, borderRadius: 18,
          padding: 15, backgroundColor: themeBackground("#F5EFFB") }}>
          <Text style={[S.h3, { fontSize: 13 }]}>{label}</Text>
          <Text selectable style={[S.body, { fontSize: 14 }]}>
            {value.trim() || "Not set"}
          </Text>
        </View>
      );
    }
    return (
      <Field label={label} value={value} multiline={multiline}
        onChange={(next) => {
          setDetailDirty(true);
          setConfirmDiscardDetail(false);
          onChange(next);
        }}/>
    );
  }

  function detailChoices<T extends string>(
    label: string,
    choices: readonly (readonly [T, string])[],
    selected: T,
    onSelect: (value: T) => void,
  ) {
    return (
      <View style={{ gap: 10 }}>
        <Text style={[S.h3, { fontSize: 14 }]}>{label}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {choices.map(([value, text]) => (
            <Pressable key={value} accessibilityRole="radio"
              accessibilityState={{ selected: selected === value, disabled: readOnly }}
              disabled={readOnly}
              onPress={() => {
                setDetailDirty(true);
                setConfirmDiscardDetail(false);
                onSelect(value);
              }}
              style={({ pressed }) => ({
                borderRadius: 19, minHeight: 42,
                paddingVertical: 10, paddingHorizontal: 14,
                backgroundColor: selected === value
                  ? themeAction(C.purple) : themeBackground("#F2EAF9"),
                borderWidth: 1,
                borderColor: selected === value
                  ? themeBorder("#8C4FAE") : themeBorder("#E8DBEF"),
                opacity: pressed ? 0.74 : 1,
                justifyContent: "center", alignItems: "center",
              })}>
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 13,
                color: selected === value ? C.white : C.deep }}>
                {text}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  if (covered) return null;
  if (!careRecipientId) {
    return (
      <Page>
        <Heading
          eyebrow="EMERGENCY INFORMATION"
          title="Choose a care profile first."
        />
      </Page>
    );
  }

  return (
    <Page
      notice={activeDetail === null ? message : ""}
      onDismissNotice={() => setMessage("")}
    >

      <EmergencyGuidanceModal
        visible={emergencyGuideOpen}
        emergencyNumber={data.profile?.localEmergencyNumber ||
          criticalSummary?.localEmergencyNumber || ""}
        canEdit={!readOnly}
        onClose={() => setEmergencyGuideOpen(false)}
        onEditNumber={() => {
          setEmergencyGuideOpen(false);
          openProfileDetail("hospital");
        }}
        onViewContacts={() => {
          setEmergencyGuideOpen(false);
          n.navigate("CareContacts");
        }}
      />
      <Modal visible={activeDetail !== null} animationType={reducedMotion ? "none" : "fade"}
        presentationStyle="fullScreen" onRequestClose={closeProfileDetail}>
        <SafeAreaView style={{ flex: 1, backgroundColor: themeBackground(C.paper) }}>
          <PageGrow enter>
          <Page>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 11 }}>
              <Pressable accessibilityRole="button" accessibilityLabel="Back to Emergency profile"
                disabled={busy} onPress={closeProfileDetail}
                style={({ pressed }) => ({
                  width: 46, height: 46, borderRadius: 23,
                  backgroundColor: themeBackground("#F2EAFB"),
                  alignItems: "center", justifyContent: "center",
                  opacity: busy ? 0.45 : pressed ? 0.75 : 1,
                })}>
                <Icon name="arrow-back-outline" color={C.purple} size={23}/>
              </Pressable>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={[S.h3, { fontSize: 18 }]} numberOfLines={1}>
                  {activeDetail ? emergencyDetailLabels[activeDetail] : "Emergency profile"}
                </Text>
                <Text style={S.small}>Emergency profile</Text>
              </View>
            </View>

            {activeDetail && (
              <>
                <Card style={{ borderRadius: 27, gap: 16,
                  backgroundColor: themeBackground("#FCF9FF") }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <View style={{ width: 48, height: 48, borderRadius: 17,
                      backgroundColor: themeBackground("#F0E5FA"),
                      alignItems: "center", justifyContent: "center" }}>
                      <Icon name={emergencyDetailIcons[activeDetail]}
                        size={24} color={C.purple}/>
                    </View>
                    <View style={{ flex: 1, gap: 5 }}>
                      <Text style={[S.h2, { fontSize: 20 }]}>
                        {emergencyDetailLabels[activeDetail]}
                      </Text>
                      <Text style={S.small}>
                        {readOnly ? "View saved care information." :
                          "Update this detail without editing the whole profile."}
                      </Text>
                    </View>
                  </View>

                  {activeDetail === "hospital" && (
                    <>
                      {detailField("Preferred hospital / facility", preferredHospital, setPreferredHospital)}
                      {detailField("Local emergency number", localEmergencyNumber, setLocalEmergencyNumber)}
                    </>
                  )}
                  {activeDetail === "allergies" &&
                    detailField("Known allergies", allergies, setAllergies, true)}
                  {activeDetail === "conditions" && (
                    <>
                      {detailField("Important conditions", importantConditions, setImportantConditions, true)}
                      {detailField("Medical devices / equipment", medicalDevices, setMedicalDevices, true)}
                    </>
                  )}
                  {activeDetail === "directive" &&
                    detailField("Advance directive / document location",
                      advanceDirectiveLocation, setAdvanceDirectiveLocation, true)}
                  {activeDetail === "bloodType" &&
                    detailField("Blood type", bloodType, setBloodType)}
                  {activeDetail === "codeStatus" && (
                    <>
                      {detailChoices("Code status / resuscitation directive",
                        codeStatusChoices, codeStatus, setCodeStatus)}
                      {detailField("DNR / directive document location",
                        dnrLocation, setDnrLocation, true)}
                    </>
                  )}
                  {activeDetail === "poa" && (
                    <>
                      {detailChoices("Healthcare power of attorney",
                        poaStatusChoices, poaStatus, setPoaStatus)}
                      {detailField("POA name", poaName, setPoaName)}
                      {detailField("POA phone", poaPhone, setPoaPhone)}
                    </>
                  )}
                  {activeDetail === "language" &&
                    detailField("Primary language", primaryLanguage, setPrimaryLanguage)}
                  {activeDetail === "notes" &&
                    detailField("Emergency notes", emergencyNotes, setEmergencyNotes, true)}
                </Card>

                {confirmDiscardDetail && (
                  <Card style={{ gap: 12, borderColor: themeBorder("#E3BBD8"),
                    backgroundColor: themeBackground("#FFF5FA") }}>
                    <Text accessibilityRole="alert" style={S.h3}>
                      Discard unsaved changes?
                    </Text>
                    <Txt>Changes to this detail will not be saved.</Txt>
                    <Button title="Keep editing" secondary
                      onPress={() => setConfirmDiscardDetail(false)}/>
                    <Button title="Discard changes and go back" secondary
                      onPress={discardDetail}/>
                  </Card>
                )}

                {Boolean(message) && (
                  <Text accessibilityRole="alert" style={S.body}>{message}</Text>
                )}

                {!readOnly && (
                  <Button title={busy ? "Saving…" : "Save " + emergencyDetailLabels[activeDetail]}
                    icon="checkmark-outline" disabled={busy || !detailDirty}
                    onPress={() => void save(false)}/>
                )}
                <Button title="Back to Emergency profile" secondary
                  disabled={busy} icon="arrow-back-outline"
                  onPress={closeProfileDetail}/>
              </>
            )}
          </Page>
          </PageGrow>
        </SafeAreaView>
      </Modal>
      <View
        style={{
          minHeight: 58,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 2,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => n.goBack()}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: themeBackground("#F6F0FD"),
            opacity: pressed ? 0.68 : 1,
          })}
        >
          <Icon name="chevron-back-outline" size={25} color={themeForeground("#241B53")} />
        </Pressable>

        <Text
          accessibilityRole="header"
          style={{
            fontFamily: "DMSans_700Bold",
            fontSize: 19,
            lineHeight: 24,
            color: C.ink,
          }}
        >
          Emergency information
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Emergency information help"
          onPress={() => readOnly ? setEmergencyGuideOpen(true) : n.navigate("Resources")}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: themeBackground("#F6F0FD"),
            opacity: pressed ? 0.68 : 1,
          })}
        >
          <Icon name="help-circle-outline" size={25} color={themeForeground("#5144B8")} />
        </Pressable>
      </View>

      {(loading || shown) && (
        <View style={{ alignItems: "center", marginTop: -14 }}>
          <LanyardArt />
          <Animated.View
            style={{
              width: "100%",
              marginTop: -14,
              zIndex: -1,
              transform: [
                { perspective: 1100 },
                { rotateY: turn.interpolate({ inputRange: [-1, 1], outputRange: ["-90deg", "90deg"] }) },
              ],
              borderRadius: 30,
              shadowColor: themeShadow("#4A1D63"),
              shadowOpacity: 0.28,
              shadowRadius: 24,
              shadowOffset: { width: 0, height: 14 },
              elevation: 8,
            }}
          >
            <View style={{ borderRadius: 30, overflow: "hidden", minHeight: 344,
              backgroundColor: artworkColor("#74328F") }}>
              <IdCardBackground />
              <View style={{ width: 58, height: 10, borderRadius: 5, marginTop: 14,
                alignSelf: "center", backgroundColor: artworkColor("#2B0E3B") }} />

              {loading || !shown ? (
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12 }}>
                  <ActivityIndicator color={cardInk} />
                  <Text style={[S.body, { color: cardInk }]}>Loading emergency information…</Text>
                </View>
              ) : cardBack && live && !readOnly ? (
                <View style={{ padding: 20, gap: 14 }}>
                  <View style={S.between}>
                    <Text accessibilityRole="header" style={[S.h2, { flex: 1, color: cardInk }]}>
                      For hospital staff
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Turn card to the front"
                      onPress={turnCard}
                      style={({ pressed }) => ({
                        width: 44, height: 44, borderRadius: 22,
                        alignItems: "center", justifyContent: "center",
                        backgroundColor: artworkColor("#FFFFFF24"),
                        opacity: pressed ? 0.7 : 1,
                      })}
                    >
                      <Icon name="sync-outline" size={21} color={cardInk} />
                    </Pressable>
                  </View>

                  {createdShare && createdShare.careRecipientId === careRecipientId ? (
                    <>
                      <View
                        accessibilityLabel="Emergency QR code for the temporary read-only emergency summary"
                        style={{
                          alignItems: "center", gap: 6, paddingTop: 14, paddingBottom: 16,
                          borderRadius: 24, backgroundColor: cardInk,
                        }}
                      >
                        {/* Always dark on white: many scanners cannot read an inverted code. */}
                        <QRCode
                          value={createdShare.shareUrl}
                          size={216}
                          color="#1E1730"
                          backgroundColor="#FFFFFF"
                          quietZone={12}
                        />
                        <Text style={[S.h3, { color: artworkColor("#18163C") }]}>Scan at ER or triage</Text>
                        <Text style={[S.small, { fontSize: 13, color: artworkColor("#5F5B73") }]}>
                          Works until {new Date(createdShare.expiresAt).toLocaleString()}
                        </Text>
                      </View>
                      <View style={{ flexDirection: "row", gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <CardButton title="Open link" icon="open-outline" quiet disabled={busy}
                            onPress={() => void Linking.openURL(createdShare.shareUrl)} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <CardButton title="Revoke" icon="close-outline" quiet disabled={busy}
                            onPress={() => void revokeShare(createdShare.id)} />
                        </View>
                      </View>
                    </>
                  ) : (
                    <>
                      <Text style={[S.body, { color: cardSoft }]}>
                        {data.profile
                          ? "Make a QR code that opens this person's emergency summary. It stops working by itself. Care Vault files are not included."
                          : "Add emergency information first, then you can make a QR code here."}
                      </Text>
                      {data.profile && (
                        <>
                          <Text style={[S.h3, { color: cardInk }]}>How long should it work?</Text>
                          <View style={{ flexDirection: "row", gap: 6 }}>
                            {([[15, "15 min"], [60, "1 hour"], [240, "4 hours"], [1440, "24 hours"]] as const)
                              .map(([minutes, label]) => {
                                const picked = shareMinutes === minutes;
                                return (
                                  <Pressable
                                    key={minutes}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: picked }}
                                    disabled={busy}
                                    onPress={() => setShareMinutes(minutes)}
                                    style={{
                                      flex: 1, minHeight: 44, borderRadius: 22, paddingHorizontal: 2,
                                      alignItems: "center", justifyContent: "center",
                                      backgroundColor: picked ? cardInk : artworkColor("#FFFFFF1F"),
                                    }}
                                  >
                                    <Text numberOfLines={1} style={[S.h3, { fontSize: 14,
                                      color: picked ? artworkColor("#542267") : cardInk }]}>
                                      {label}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                          </View>
                          <CardButton title={busy ? "Working…" : "Make QR code"} icon="qr-code-outline"
                            disabled={busy} onPress={() => void createShare()} />
                        </>
                      )}
                    </>
                  )}

                  {shareLinks.filter((share) => share.id !== createdShare?.id).map((share) => (
                    <View key={share.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Text style={[S.small, { flex: 1, fontSize: 13, color: cardSoft }]}>
                        Active until {new Date(share.expiresAt).toLocaleString()}. Opened {share.accessCount}{" "}
                        {share.accessCount === 1 ? "time" : "times"}.
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Revoke temporary emergency link"
                        disabled={busy}
                        onPress={() => void revokeShare(share.id)}
                        style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 8,
                          justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
                      >
                        <Text style={[S.h3, { fontSize: 14, color: cardInk }]}>Revoke</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={{ flex: 1, justifyContent: "space-between" }}>
                  <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 16 }}>
                    <View style={{ gap: 2 }}>
                      <View style={S.between}>
                        <Text style={[S.eyebrow, { color: cardSoft }]}>Emergency ID</Text>
                        {live && (
                          <View style={{
                            borderWidth: 1.5, borderColor: cardSoft, borderRadius: 8,
                            paddingHorizontal: 8, paddingVertical: 3, transform: [{ rotate: "4deg" }],
                          }}>
                            <Text style={[S.h3, { fontSize: 12, lineHeight: 16, color: cardSoft }]}>
                              {emergencyReviewLabel(data.profile?.lastReviewedAt)}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text accessibilityRole="header" numberOfLines={2}
                        style={[S.title, { color: cardInk }]}>
                        {shown.recipientName}
                      </Text>
                    </View>

                    <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                      <Pressable
                        accessibilityRole={live ? "button" : undefined}
                        accessibilityLabel={"Blood type: " + (shown.bloodType || "Not added")}
                        disabled={!live}
                        onPress={() => openProfileDetail("bloodType")}
                        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                      >
                        <BloodDrop value={shown.bloodType} />
                      </Pressable>
                      <View style={{ flex: 1, gap: 6 }}>
                        <Text style={[S.h3, { color: cardInk }]}>
                          {shown.bloodType ? "Blood type " + shown.bloodType : "Blood type not added"}
                        </Text>
                        {Boolean(codeStatusText) && (
                          <Text style={[S.h3, { color: cardInk }]}>Code status: {codeStatusText}</Text>
                        )}
                        <Pressable
                          accessibilityRole={live ? "button" : undefined}
                          accessibilityLabel={"Primary language: " + (shown.primaryLanguage || "Not added")}
                          disabled={!live}
                          hitSlop={11}
                          onPress={() => openProfileDetail("language")}
                          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                        >
                          <Text style={[S.body, { color: cardSoft }]}>
                            {shown.primaryLanguage ? "Speaks " + shown.primaryLanguage : "Language not added"}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>

                  <View style={{ paddingTop: 16 }}>
                    <Pressable
                      accessibilityRole={live ? "button" : undefined}
                      accessibilityLabel={"Allergies: " + (shown.allergies || "Not added")}
                      disabled={!live}
                      onPress={() => openProfileDetail("allergies")}
                      style={({ pressed }) => ({
                        minHeight: 58, paddingHorizontal: 20, paddingVertical: 10,
                        flexDirection: "row", alignItems: "center", gap: 12,
                        backgroundColor: artworkColor(shown.allergies ? "#C8284C" : "#FFFFFF1F"),
                        opacity: pressed ? 0.8 : 1,
                      })}
                    >
                      <Icon name="warning-outline" size={23} color={cardInk} />
                      <View style={{ flex: 1 }}>
                        <Text style={[S.small, { fontSize: 13, color: cardInk }]}>Allergies</Text>
                        <Text style={[S.h3, { fontSize: 17, color: cardInk }]}>
                          {shown.allergies || (readOnly || !live ? "Not added" : "Add allergies")}
                        </Text>
                      </View>
                    </Pressable>
                    {live && !readOnly && (
                      <View style={{ padding: 16 }}>
                        <CardButton title="Turn over for QR code" icon="sync-outline" onPress={turnCard} />
                      </View>
                    )}
                  </View>
                </View>
              )}
            </View>
          </Animated.View>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Emergency alert"
        accessibilityHint="Open emergency warning-sign guidance. EnVizion does not automatically notify responders."
        onPress={() => setEmergencyGuideOpen(true)}
        style={({ pressed }) => ({
          minHeight: 72,
          borderRadius: 36,
          backgroundColor: artworkColor("#C8284C"),
          flexDirection: "row",
          alignItems: "center",
          paddingLeft: 10,
          paddingRight: 20,
          gap: 14,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: cardInk,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="call" size={24} color={artworkColor("#C8284C")} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[S.h3, { fontSize: 18, lineHeight: 24, color: cardInk }]}>Emergency alert</Text>
          <Text style={[S.body, { lineHeight: 20, color: cardInk }]}>Know what to do right now</Text>
        </View>
        <Icon name="chevron-forward-outline" size={21} color={cardInk} />
      </Pressable>

      {Boolean(loadIssue) && (
        <Card style={{ borderRadius: 24 }}>
          <Text accessibilityRole="alert" style={[S.body, { color: C.ink }]}>
            {loadIssue}
          </Text>
          <Button title="Try again" icon="refresh-outline" secondary
            disabled={loading} onPress={() => void refresh()} />
        </Card>
      )}

      {!loading && shown && (
        <>
          {editing ? (
            <ScrollIntoView>
              <Card style={{ borderRadius: 26, gap: 14 }}>
                <Field
                  label="Local emergency number"
                  value={localEmergencyNumber}
                  onChange={setLocalEmergencyNumber}
                />
                <Field
                  label="Preferred hospital / facility"
                  value={preferredHospital}
                  onChange={setPreferredHospital}
                />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="Blood type"
                      value={bloodType}
                      onChange={setBloodType}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="Primary language"
                      value={primaryLanguage}
                      onChange={setPrimaryLanguage}
                    />
                  </View>
                </View>
                <Field label="Known allergies" value={allergies} onChange={setAllergies} multiline />
                <Field
                  label="Important conditions"
                  value={importantConditions}
                  onChange={setImportantConditions}
                  multiline
                />
                <Field
                  label="Medical devices / equipment"
                  value={medicalDevices}
                  onChange={setMedicalDevices}
                  multiline
                />
                <Text style={S.h3}>Code status / resuscitation directive</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {codeStatusChoices.map(([value, label]) => (
                    <Pressable
                      key={value}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: codeStatus === value }}
                      onPress={() => setCodeStatus(value)}
                      style={[
                        S.pill,
                        {
                          minHeight: 42,
                          paddingHorizontal: 13,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor:
                            codeStatus === value ? themeAction(C.purple) : C.lavender,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          S.small,
                          {
                            color: codeStatus === value ? C.white : C.deep,
                            fontFamily: "DMSans_600SemiBold",
                          },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Field
                  label="DNR / directive document location"
                  value={dnrLocation}
                  onChange={setDnrLocation}
                  multiline
                />
                <Text style={S.h3}>Healthcare power of attorney</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {poaStatusChoices.map(([value, label]) => (
                    <Pressable
                      key={value}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: poaStatus === value }}
                      onPress={() => setPoaStatus(value)}
                      style={[
                        S.pill,
                        {
                          minHeight: 42,
                          paddingHorizontal: 13,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor:
                            poaStatus === value ? themeAction(C.purple) : C.lavender,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          S.small,
                          {
                            color: poaStatus === value ? C.white : C.deep,
                            fontFamily: "DMSans_600SemiBold",
                          },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="POA name"
                      value={poaName}
                      onChange={setPoaName}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="POA phone"
                      value={poaPhone}
                      onChange={setPoaPhone}
                    />
                  </View>
                </View>
                <Field
                  label="Advance directive / document location"
                  value={advanceDirectiveLocation}
                  onChange={setAdvanceDirectiveLocation}
                  multiline
                />
                <Field
                  label="Emergency notes"
                  value={emergencyNotes}
                  onChange={setEmergencyNotes}
                  multiline
                />
                <Button
                  title={busy ? "Saving…" : "Save emergency information"}
                  disabled={busy}
                  onPress={() => void save(false)}
                />
                <Button
                  title="Cancel"
                  secondary
                  disabled={busy}
                  onPress={() => {
                    setEditing(false);
                    applyProfile(data);
                  }}
                />
              </Card>
            </ScrollIntoView>
          ) : (
            <View style={{ gap: 20, paddingTop: 10 }}>
              <View style={S.between}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text accessibilityRole="header" style={S.h2}>What helpers will ask</Text>
                  {live && !readOnly && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={completeness.completed + " of " + completeness.total + " essentials ready"}
                      accessibilityHint="Show the essentials checklist"
                      accessibilityState={{ expanded: checklistOpen }}
                      onPress={() => setChecklistOpen(!checklistOpen)}
                      style={({ pressed }) => ({
                        minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6,
                        opacity: pressed ? 0.6 : 1,
                      })}
                    >
                      <Text style={S.body}>
                        {completeness.completed === completeness.total
                          ? "All essentials ready"
                          : `${completeness.completed} of ${completeness.total} essentials ready`}
                      </Text>
                      <Icon name={checklistOpen ? "chevron-up-outline" : "chevron-down-outline"}
                        size={16} color={C.purple} />
                    </Pressable>
                  )}
                </View>
                {!readOnly && live && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Edit all emergency information"
                    onPress={() => setEditing(true)}
                    style={({ pressed }) => ({
                      minHeight: 44, paddingHorizontal: 6, justifyContent: "center",
                      opacity: pressed ? 0.6 : 1,
                    })}
                  >
                    <Text style={[S.h3, { fontSize: 14, color: C.purple }]}>Edit all</Text>
                  </Pressable>
                )}
              </View>

              {live && checklistOpen && (
                <Card style={{ gap: 0, paddingVertical: 14 }}>
                  <Text style={[S.small, { fontSize: 13, paddingBottom: 6 }]}>
                    "Not recorded" does not mean there is no medical need.
                  </Text>
                  {preparednessItems.map((item) => (
                    <Pressable key={item.key} accessibilityRole="button"
                      accessibilityLabel={item.label + (item.complete ? ", recorded" : ", not recorded")}
                      accessibilityHint="Open the related care information"
                      onPress={() => openPreparednessItem(item.key)}
                      style={({ pressed }) => ({
                        flexDirection: "row", alignItems: "center", gap: 11,
                        minHeight: 46, opacity: pressed ? 0.6 : 1,
                      })}>
                      <Icon name={item.complete ? "checkmark-circle" : "ellipse-outline"}
                        size={21} color={item.complete ? C.green : C.purple} />
                      <Text style={[S.body, { flex: 1, color: C.ink }]}>{item.label}</Text>
                      <Icon name="chevron-forward-outline" size={16} color={themeForeground("#A092A6")} />
                    </Pressable>
                  ))}
                </Card>
              )}

              <View>
                <PulseRow
                  title="Conditions"
                  question="What are they living with?"
                  add="Add health conditions"
                  value={[
                    shown.importantConditions,
                    shown.medicalDevices && "Devices: " + shown.medicalDevices,
                  ].filter(Boolean).join("\n")}
                  icon="heart-outline"
                  alive={Boolean(shown.importantConditions)}
                  locked={!live}
                  readOnly={readOnly}
                  onPress={() => openProfileDetail("conditions")}
                />
                <PulseRow
                  title="Medicines"
                  question="What medicines do they take?"
                  add="Add medicines"
                  value={medicationText}
                  icon="medical-outline"
                  alive={live ? ready("medication_review") : Boolean(medicationText)}
                  hint={medicationText && !ready("medication_review") ? "Check this list is right" : ""}
                  onHint={() => openPreparednessItem("medication_review")}
                  locked={!live}
                  readOnly={readOnly}
                  onPress={() => openPreparednessItem("medication_review")}
                />
                <PulseRow
                  title="Main contact"
                  question="Who should we call first?"
                  add="Add a contact"
                  value={[shown.emergencyContactName, shown.emergencyContactPhone]
                    .filter(Boolean).join("\n")}
                  icon="call-outline"
                  alive={Boolean(shown.emergencyContactName && shown.emergencyContactPhone)}
                  locked={!live || readOnly}
                  readOnly={readOnly}
                  onPress={() => openPreparednessItem("primary_contact")}
                />
                <PulseRow
                  title="Hospital"
                  question="Where should they go?"
                  add="Add hospital and emergency number"
                  value={[
                    shown.preferredHospital,
                    shown.localEmergencyNumber && "Emergency number: " + shown.localEmergencyNumber,
                  ].filter(Boolean).join("\n")}
                  icon="business-outline"
                  alive={Boolean(shown.localEmergencyNumber)}
                  hint={shown.preferredHospital && !shown.localEmergencyNumber ? "Add emergency number" : ""}
                  onHint={() => openPreparednessItem("emergency_number")}
                  locked={!live}
                  readOnly={readOnly}
                  onPress={() => openProfileDetail("hospital")}
                />
                <PulseRow
                  title="Wishes and papers"
                  question="What are their wishes?"
                  add={wishesOpen ? "Hide wishes and papers" : "Add wishes and papers"}
                  value={wishesText}
                  icon="document-text-outline"
                  alive={live ? ready("key_documents") : Boolean(wishesText)}
                  last
                  open={wishesOpen}
                  onPress={() => setWishesOpen(!wishesOpen)}
                >
                  {wishesOpen ? (
                    <View style={{ paddingTop: 10 }}>
                      <DetailLine
                        title="Code status"
                        value={[codeStatusText, shown.dnrLocation].filter(Boolean).join("\n")}
                        locked={!live}
                        readOnly={readOnly}
                        onPress={() => openProfileDetail("codeStatus")}
                      />
                      <DetailLine
                        title="Healthcare POA"
                        value={poaText}
                        locked={!live}
                        readOnly={readOnly}
                        onPress={() => openProfileDetail("poa")}
                      />
                      <DetailLine
                        title="Advance directive"
                        value={shown.advanceDirectiveLocation}
                        locked={!live}
                        readOnly={readOnly}
                        onPress={() => openProfileDetail("directive")}
                      />
                      {live && (
                        <DetailLine
                          title="Key documents"
                          value={data.keyDocuments.length ? data.keyDocuments.length + " in Care Vault" : ""}
                          readOnly={readOnly}
                          onPress={() => openPreparednessItem("key_documents")}
                        />
                      )}
                      <DetailLine
                        title="Emergency notes"
                        value={shown.emergencyNotes}
                        locked={!live}
                        readOnly={readOnly}
                        onPress={() => openProfileDetail("notes")}
                      />
                    </View>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setWishesOpen(true)}
                      style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
                    >
                      <Text style={[S.h3, { fontSize: 14, color: C.purple }]}>See all details and notes</Text>
                    </Pressable>
                  )}
                </PulseRow>
              </View>
            </View>
          )}

          {!editing && (
            <View style={{ gap: 10 }}>
              {!readOnly && live && (
                <Button
                  title={busy ? "Saving review…" : "Confirm information reviewed"}
                  icon="checkmark-done-outline"
                  disabled={busy}
                  onPress={() => void save(true)}
                />
              )}
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Button title="One page" icon="print-outline" secondary
                    disabled={busy || !criticalSummary} onPress={() => void exportOnePageSummary()} />
                </View>
                {live && !readOnly && (
                  <View style={{ flex: 1 }}>
                    <Button title="Full packet" icon="folder-open-outline" secondary
                      onPress={() => n.navigate("CarePacket")} />
                  </View>
                )}
              </View>
            </View>
          )}
        </>
      )}

      {/* Only says something when a saved copy is involved, so an old copy is never mistaken for live details. */}
      {criticalSummary && (showingOfflineSnapshot || offlineReady) && (
        <Text style={[S.small, { textAlign: "center" }]}>
          {showingOfflineSnapshot
            ? `Encrypted device snapshot from ${new Date(criticalSummary.cachedAt).toLocaleString()}. Verify all details before relying on them.`
            : `Encrypted offline snapshot saved ${new Date(criticalSummary.cachedAt).toLocaleString()}.`}
        </Text>
      )}
    </Page>
  );
}
