import { PageGrow, ReducedMotion } from "../navigationMotion";
import { themeForeground, themeBorder } from "../themeColors";
import { themeBackground, themeAction, themeSurface, themeIconSurface } from "../themeColors";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "react-native-qrcode-svg";
import { ActivityIndicator, Linking, Modal, Platform, Pressable, Text, View } from "react-native";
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
  Txt,
} from "../ui";
import { useNav } from "./MainScreens";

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

/** One fact about the person. Tapping it opens the place where that fact is kept. */
function InfoRow({
  title,
  value,
  icon,
  accent = "#7D35B5",
  background = "#F4ECFF",
  locked = false,
  readOnly = false,
  onPress,
}: {
  title: string;
  value: string;
  icon: string;
  accent?: string;
  background?: string;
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
        minHeight: 64,
        paddingVertical: 11,
        flexDirection: "row",
        alignItems: "center",
        gap: 13,
        borderTopWidth: 1,
        borderTopColor: C.line,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 14,
          backgroundColor: themeIconSurface(background),
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={20} color={themeForeground(accent)} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[S.small, { fontSize: 13 }]}>{title}</Text>
        <Text style={recorded ? S.h3 : S.body}>{recorded ? value : "Not added"}</Text>
      </View>
      {!locked && (recorded || readOnly ? (
        <Icon name="chevron-forward-outline" size={17} color={themeForeground("#A092A6")} />
      ) : (
        <Text style={[S.h3, { fontSize: 14, color: C.purple }]}>Add</Text>
      ))}
    </Pressable>
  );
}

/** A tappable line inside a card. `open` turns the arrow into an expand/collapse arrow. */
function ActionRow({
  title,
  subtitle,
  icon,
  open,
  divider = true,
  strong = false,
  disabled = false,
  onPress,
}: {
  title: string;
  subtitle: string;
  icon: string;
  open?: boolean;
  divider?: boolean;
  strong?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title + ". " + subtitle}
      accessibilityState={{ disabled, expanded: open }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 64,
        paddingVertical: 11,
        flexDirection: "row",
        alignItems: "center",
        gap: 13,
        borderTopWidth: divider ? 1 : 0,
        borderTopColor: C.line,
        opacity: disabled ? 0.45 : pressed ? 0.65 : 1,
      })}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 14,
          backgroundColor: themeIconSurface("#F4ECFF"),
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={20} color={themeForeground("#7D35B5")} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={S.h3}>{title}</Text>
        <Text style={strong ? [S.h3, { fontSize: 14, lineHeight: 20 }] : [S.small, { fontSize: 13 }]}>{subtitle}</Text>
      </View>
      <Icon
        name={open === undefined ? "chevron-forward-outline"
          : open ? "chevron-up-outline" : "chevron-down-outline"}
        size={17}
        color={themeForeground("#A092A6")}
      />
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
  const [missingOpen, setMissingOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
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
    setMissingOpen(false);
    setMoreOpen(false);
    setShareOpen(false);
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
    setMissingOpen(false);
    switch (key) {
      case "emergency_number": openProfileDetail("hospital"); break;
      case "primary_contact": n.navigate("CareContacts"); break;
      case "allergies": openProfileDetail("allergies"); break;
      case "conditions": openProfileDetail("conditions"); break;
      case "medication_review": n.navigate("Medications"); break;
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
  const missingItems = preparednessItems.filter((item) => !item.complete);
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
  // A recorded resuscitation or POA decision must be readable without opening the section.
  const moreSummary = [
    codeStatusText && "Code status: " + codeStatusText,
    poaText && shown && emergencyPoaStatusLabel(shown.poaStatus),
  ].filter(Boolean).join(" · ") || "Code status, healthcare POA, language, notes";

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
          onPress={() => n.navigate("Resources")}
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

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Emergency alert"
        accessibilityHint="Open emergency warning-sign guidance. EnVizion does not automatically notify responders."
        onPress={() => setEmergencyGuideOpen(true)}
        style={({ pressed }) => ({
          minHeight: 84,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: themeBorder("#F3CBD3"),
          backgroundColor: themeBackground("#FFF0F3"),
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 16,
          paddingVertical: 14,
          gap: 14,
          opacity: pressed ? 0.74 : 1,
        })}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: themeBackground("#E93D62"),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="call" size={22} color={C.white} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[S.h3, { fontSize: 17, color: themeForeground("#C8284C") }]}>
            Emergency alert
          </Text>
          <Text style={[S.body, { lineHeight: 20, color: themeForeground("#B64E64") }]}>
            Know what to do and who to call
          </Text>
        </View>
        <Icon name="chevron-forward-outline" size={21} color={themeForeground("#D63A56")} />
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

      {loading ? (
        <Card style={{ borderRadius: 24 }}>
          <ActivityIndicator color={C.purple} />
          <Txt style={{ textAlign: "center" }}>Loading emergency information…</Txt>
        </Card>
      ) : shown && (
        <>
          {editing ? (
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
          ) : (
            <Card style={{ gap: 0, paddingBottom: 8 }}>
              <View style={[S.between, { paddingBottom: 14 }]}>
                <Text accessibilityRole="header" style={[S.h2, { flex: 1 }]}>
                  {shown.recipientName}
                </Text>
                {!readOnly && live && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Edit all emergency information"
                    onPress={() => setEditing(true)}
                    style={({ pressed }) => ({
                      minHeight: 44,
                      paddingHorizontal: 6,
                      justifyContent: "center",
                      opacity: pressed ? 0.6 : 1,
                    })}
                  >
                    <Text style={[S.h3, { fontSize: 14, color: C.purple }]}>Edit all</Text>
                  </Pressable>
                )}
              </View>

              {live && (missingItems.length === 0 ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingBottom: 14 }}>
                  <Icon name="checkmark-circle" size={20} color={C.green} />
                  <Text style={[S.h3, { fontSize: 14 }]}>All {completeness.total} essentials added</Text>
                </View>
              ) : (
                <View style={{ paddingBottom: 14 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={completeness.completed + " of " + completeness.total +
                      " essentials added"}
                    accessibilityHint="Show what is still missing"
                    accessibilityState={{ expanded: missingOpen }}
                    onPress={() => setMissingOpen(!missingOpen)}
                    style={({ pressed }) => ({
                      minHeight: 44,
                      justifyContent: "center",
                      gap: 8,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <View style={S.between}>
                      <Text style={[S.h3, { fontSize: 14 }]}>
                        {completeness.completed} of {completeness.total} essentials added
                      </Text>
                      <Icon name={missingOpen ? "chevron-up-outline" : "chevron-down-outline"}
                        size={17} color={themeForeground("#A092A6")} />
                    </View>
                    <View style={{
                      height: 6, borderRadius: 3, overflow: "hidden",
                      backgroundColor: themeBackground("#E9E1F0"),
                    }}>
                      <View style={{
                        width: `${Math.round(completeness.completed / completeness.total * 100)}%` as `${number}%`,
                        height: 6, borderRadius: 3,
                        backgroundColor: themeAction(C.purple),
                      }} />
                    </View>
                  </Pressable>

                  {missingOpen && (
                    <View style={{ paddingTop: 6 }}>
                      <Text style={[S.small, { fontSize: 13 }]}>
                        Still missing. This does not mean there is no medical need.
                      </Text>
                      {missingItems.map((item) => (
                        <Pressable key={item.key} accessibilityRole="button"
                          accessibilityLabel={item.label + ", not recorded"}
                          accessibilityHint="Open the related care information"
                          onPress={() => openPreparednessItem(item.key)}
                          style={({ pressed }) => ({
                            flexDirection: "row", alignItems: "center", gap: 10,
                            minHeight: 44, opacity: pressed ? 0.65 : 1,
                          })}>
                          <Icon name="ellipse-outline" size={18} color={C.purple} />
                          <Text style={[S.body, { flex: 1, color: C.ink }]}>{item.label}</Text>
                          <Icon name="chevron-forward-outline" size={16} color={themeForeground("#A092A6")} />
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              ))}

              <InfoRow
                title="Allergies"
                value={shown.allergies}
                icon="alert-circle-outline"
                accent="#C43C57"
                background="#FFF0F3"
                locked={!live}
                readOnly={readOnly}
                onPress={() => openProfileDetail("allergies")}
              />
              <InfoRow
                title="Conditions"
                value={[
                  shown.importantConditions,
                  shown.medicalDevices && "Devices: " + shown.medicalDevices,
                ].filter(Boolean).join("\n")}
                icon="heart-outline"
                locked={!live}
                readOnly={readOnly}
                onPress={() => openProfileDetail("conditions")}
              />
              <InfoRow
                title="Medicines"
                value={medicationText}
                icon="medical-outline"
                locked={!live}
                readOnly={readOnly}
                onPress={() => n.navigate("Medications")}
              />
              <InfoRow
                title="Blood type"
                value={shown.bloodType}
                icon="water-outline"
                locked={!live}
                readOnly={readOnly}
                onPress={() => openProfileDetail("bloodType")}
              />
              <InfoRow
                title="Main contact"
                value={[shown.emergencyContactName, shown.emergencyContactPhone]
                  .filter(Boolean).join("\n")}
                icon="call-outline"
                locked={!live}
                readOnly={readOnly}
                onPress={() => n.navigate("CareContacts")}
              />
              <InfoRow
                title="Hospital"
                value={[
                  shown.preferredHospital,
                  shown.localEmergencyNumber && "Emergency number: " + shown.localEmergencyNumber,
                ].filter(Boolean).join("\n")}
                icon="business-outline"
                locked={!live}
                readOnly={readOnly}
                onPress={() => openProfileDetail("hospital")}
              />

              <ActionRow
                title="More details"
                subtitle={moreSummary}
                strong={Boolean(codeStatusText || poaText)}
                icon="ellipsis-horizontal"
                open={moreOpen}
                onPress={() => setMoreOpen(!moreOpen)}
              />
              {moreOpen && (
                <>
                  <InfoRow
                    title="Code status"
                    value={[codeStatusText, shown.dnrLocation].filter(Boolean).join("\n")}
                    icon="shield-checkmark-outline"
                    locked={!live}
                    readOnly={readOnly}
                    onPress={() => openProfileDetail("codeStatus")}
                  />
                  <InfoRow
                    title="Healthcare POA"
                    value={poaText}
                    icon="person-circle-outline"
                    locked={!live}
                    readOnly={readOnly}
                    onPress={() => openProfileDetail("poa")}
                  />
                  <InfoRow
                    title="Advance directive"
                    value={shown.advanceDirectiveLocation}
                    icon="document-text-outline"
                    locked={!live}
                    readOnly={readOnly}
                    onPress={() => openProfileDetail("directive")}
                  />
                  <InfoRow
                    title="Primary language"
                    value={shown.primaryLanguage}
                    icon="language-outline"
                    locked={!live}
                    readOnly={readOnly}
                    onPress={() => openProfileDetail("language")}
                  />
                  <InfoRow
                    title="Emergency notes"
                    value={shown.emergencyNotes}
                    icon="create-outline"
                    locked={!live}
                    readOnly={readOnly}
                    onPress={() => openProfileDetail("notes")}
                  />
                  {live && (
                    <InfoRow
                      title="Key documents"
                      value={data.keyDocuments.length ? data.keyDocuments.length + " in Care Vault" : ""}
                      icon="lock-closed-outline"
                      readOnly={readOnly}
                      onPress={() => n.navigate("CareDocuments")}
                    />
                  )}
                </>
              )}
            </Card>
          )}

          {live && !editing && (
            <View style={{ gap: 8 }}>
              {!readOnly && (
                <Button
                  title={busy ? "Saving review…" : "Confirm information reviewed"}
                  icon="checkmark-done-outline"
                  disabled={busy}
                  secondary
                  onPress={() => void save(true)}
                />
              )}
              <Text style={[S.small, { textAlign: "center" }]}>
                {emergencyReviewLabel(data.profile?.lastReviewedAt)}. A review is not clinical certification.
              </Text>
            </View>
          )}

          {!editing && (
            <Card style={{ gap: 0, paddingBottom: 8 }}>
              <Text accessibilityRole="header" style={[S.h2, { fontSize: 19, paddingBottom: 6 }]}>
                Share or print
              </Text>
              {!readOnly && live && (
                <ActionRow
                  title="QR code for hospital staff"
                  subtitle={shareLinks.length
                    ? shareLinks.length + (shareLinks.length === 1 ? " active link" : " active links")
                    : "A private link that expires by itself"}
                  icon="qr-code-outline"
                  divider={false}
                  open={shareOpen}
                  onPress={() => setShareOpen(!shareOpen)}
                />
              )}
              {!readOnly && live && shareOpen && (
                <View style={{ gap: 14, paddingTop: 4, paddingBottom: 16 }}>
                {!readOnly && (
                  <>
                    <Text style={S.h3}>How long should the link work?</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                      {[
                        [15, "15 min"],
                        [60, "1 hour"],
                        [240, "4 hours"],
                        [1440, "24 hours"],
                      ].map(([minutes, label]) => (
                        <Pressable
                          key={String(minutes)}
                          accessibilityRole="radio"
                          accessibilityState={{
                            selected: shareMinutes === Number(minutes),
                          }}
                          disabled={busy}
                          onPress={() => setShareMinutes(Number(minutes))}
                          style={[
                            S.pill,
                            {
                              minHeight: 42,
                              paddingHorizontal: 13,
                              alignItems: "center",
                              justifyContent: "center",
                              backgroundColor:
                                shareMinutes === Number(minutes)
                                  ? themeAction(C.purple)
                                  : themeSurface(C.white),
                            },
                          ]}
                        >
                          <Text
                            style={[
                              S.small,
                              {
                                color:
                                  shareMinutes === Number(minutes)
                                    ? C.white
                                    : C.deep,
                                fontFamily: "DMSans_600SemiBold",
                              },
                            ]}
                          >
                            {label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <Button
                      title={busy ? "Working…" : "Create temporary emergency link"}
                      icon="link-outline"
                      disabled={busy || !data.profile}
                      onPress={() => void createShare()}
                    />
                  </>
                )}

                {createdShare && createdShare.careRecipientId === careRecipientId && (
                  <Card style={{ backgroundColor: themeBackground("#EEF7F3") }}>
                    <View style={S.between}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={S.h3}>Temporary link ready</Text>
                        <Txt style={S.small}>
                          Expires {new Date(createdShare.expiresAt).toLocaleString()}
                        </Txt>
                      </View>
                      <Icon name="shield-checkmark-outline" color={C.green} />
                    </View>

                    <View
                      accessibilityLabel="Emergency QR code for the temporary read-only emergency summary"
                      style={{
                        borderRadius: 22,
                        backgroundColor: themeBackground(C.white),
                        padding: 18,
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <View
                        style={{
                          padding: 12,
                          borderRadius: 18,
                          backgroundColor: themeBackground(C.white),
                        }}
                      >
                        <QRCode
                          value={createdShare.shareUrl}
                          size={204}
                          // Always dark on white: many scanners cannot read an inverted code.
                          color="#1E1730"
                          backgroundColor="#FFFFFF"
                          quietZone={12}
                        />
                      </View>
                      <Text style={S.h3}>Scan at ER or triage</Text>
                      <Txt style={[S.small, { textAlign: "center" }]}>
                        This QR opens the same temporary read-only emergency summary.
                        It expires automatically with the secure link and can be revoked
                        at any time.
                      </Txt>
                    </View>

                    <View
                      style={{
                        borderRadius: 15,
                        backgroundColor: themeBackground(C.white),
                        padding: 12,
                      }}
                    >
                      <Text
                        selectable
                        style={[
                          S.small,
                          { color: C.deep, lineHeight: 18 },
                        ]}
                      >
                        {createdShare.shareUrl}
                      </Text>
                    </View>

                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Button
                          title="Open link"
                          secondary
                          disabled={busy}
                          onPress={() => void Linking.openURL(createdShare.shareUrl)}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Button
                          title="Revoke"
                          secondary
                          disabled={busy}
                          onPress={() => void revokeShare(createdShare.id)}
                        />
                      </View>
                    </View>
                  </Card>
                )}

                {!readOnly && shareLinks.length > 0 && (
                  <View style={{ gap: 9 }}>
                    <Text style={S.h3}>Active links</Text>
                    {shareLinks.map((share) => (
                      <View
                        key={share.id}
                        style={{
                          borderRadius: 16,
                          backgroundColor: themeBackground(C.white),
                          padding: 12,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <View style={{ flex: 1, gap: 3 }}>
                          <Text style={S.small}>
                            Expires {new Date(share.expiresAt).toLocaleString()}
                          </Text>
                          <Txt style={S.small}>
                            Opened {share.accessCount} time
                            {share.accessCount === 1 ? "" : "s"}
                          </Txt>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Revoke temporary emergency link"
                          disabled={busy}
                          onPress={() => void revokeShare(share.id)}
                          style={({ pressed }) => ({
                            width: 42,
                            height: 42,
                            borderRadius: 14,
                            backgroundColor: themeBackground("#FFF0F3"),
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: pressed ? 0.65 : 1,
                          })}
                        >
                          <Icon name="close-outline" color={C.rose} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}

                  <Txt style={S.small}>
                    {data.profile
                      ? "Shows the emergency summary only. Care Vault files are not included."
                      : "Add emergency information first, then you can create a link."}
                  </Txt>
                </View>
              )}
              <ActionRow
                title="One-page summary"
                subtitle={criticalSummary ? "Print or save as PDF" : "Add emergency information first"}
                icon="document-text-outline"
                divider={!readOnly && live}
                disabled={busy || !criticalSummary}
                onPress={() => void exportOnePageSummary()}
              />
              {live && (
                <ActionRow
                  title="Full care packet"
                  subtitle="Everything, ready to print"
                  icon="folder-open-outline"
                  onPress={() => n.navigate("CarePacket")}
                />
              )}
            </Card>
          )}
        </>
      )}

      <Text style={[S.small, { textAlign: "center" }]}>
        Emergency information is entered by caregivers. It is not emergency monitoring.
        {showingOfflineSnapshot && criticalSummary
          ? ` Encrypted device snapshot from ${new Date(criticalSummary.cachedAt).toLocaleString()}. Verify all details before relying on them.`
          : Platform.OS === "web"
            ? " For privacy, browser emergency snapshots are not saved offline."
            : offlineReady && criticalSummary
              ? ` Encrypted offline snapshot saved ${new Date(criticalSummary.cachedAt).toLocaleString()}.`
              : ""}
      </Text>
    </Page>
  );
}
