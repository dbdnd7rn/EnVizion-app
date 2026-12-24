import { PageGrow, ReducedMotion } from "../navigationMotion";
import { themeForeground, themeBorder, themeShadow, themeTint } from "../themeColors";
import { themeBackground, themeAction, themeSurface, themeIconSurface } from "../themeColors";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "react-native-qrcode-svg";
import { ActivityIndicator, Linking, Modal, Platform, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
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
  Section,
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

function EmergencyHeroArt() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 230 190" accessibilityElementsHidden>
      <Defs>
        <LinearGradient id="kitBody" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={themeTint("#FFFFFF")} />
          <Stop offset="1" stopColor={themeTint("#DDD0F8")} />
        </LinearGradient>
        <LinearGradient id="kitEdge" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={themeTint("#A66BF0")} />
          <Stop offset="1" stopColor={themeTint("#6235B6")} />
        </LinearGradient>
        <LinearGradient id="cross" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={themeTint("#FF7892")} />
          <Stop offset="1" stopColor={themeTint("#F04462")} />
        </LinearGradient>
      </Defs>

      <Circle cx="126" cy="91" r="84" fill={themeTint("#F2EAFF")} />
      <Circle cx="186" cy="45" r="40" fill={themeTint("#E3D4FF")} opacity={0.88} />
      <Ellipse cx="45" cy="96" rx="35" ry="56" fill={themeTint("#EFE7FF")} transform="rotate(-28 45 96)" />
      <Ellipse cx="194" cy="137" rx="31" ry="56" fill={themeTint("#D9C8FA")} transform="rotate(28 194 137)" />

      <G transform="translate(71 42) rotate(7 59 62)">
        <Rect x="5" y="8" width="116" height="108" rx="25" fill={themeTint("#6540B0")} opacity={0.14} />
        <Rect x="0" y="0" width="116" height="108" rx="25" fill="url(#kitBody)" stroke={themeTint("#C8B5EB")} strokeWidth="2" />
        <Rect x="32" y="-14" width="52" height="29" rx="12" fill="url(#kitEdge)" />
        <Rect x="43" y="-7" width="30" height="14" rx="7" fill={themeTint("#7F52C8")} />
        <Path d="M49 28H67V45H84V63H67V80H49V63H32V45H49Z" fill="url(#cross)" />
        <Path d="M84 72C84 59 94 50 106 50C118 50 127 59 127 72V98H84V72Z" fill={themeTint("#6D40BE")} />
        <Path d="M101 60H110V70H120V79H110V89H101V79H92V70H101Z" fill={themeTint("#F6F0FF")} />
      </G>

      <Path d="M32 154C46 137 55 123 64 107" stroke={themeTint("#D1BCEE")} strokeWidth="5" strokeLinecap="round" />
      <Path d="M207 158C199 137 193 121 180 108" stroke={themeTint("#CAB4EC")} strokeWidth="5" strokeLinecap="round" />
    </Svg>
  );
}

function SmallStatusCard({
  icon,
  eyebrow,
  value,
  accent,
  background,
  progress,
  onPress,
}: {
  icon: string;
  eyebrow: string;
  value: string;
  accent: string;
  background: string;
  progress?: number;
  onPress: () => void;
}) {
  const shownProgress = typeof progress === "number"
    ? Math.min(100, Math.max(0, Math.round(progress * 100)))
    : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={eyebrow + ": " + value}
      accessibilityHint="Open the emergency preparation details"
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 128,
        borderRadius: 24,
        padding: 14,
        backgroundColor: themeSurface(background),
        borderWidth: 1,
        borderColor: themeBorder("#EAE4F2"),
        gap: 9,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        <View style={{
          width: 34, height: 34, borderRadius: 17,
          backgroundColor: themeIconSurface(background),
          alignItems: "center", justifyContent: "center",
        }}>
          <Icon name={icon} size={19} color={themeForeground(accent)} />
        </View>
        <Text
          numberOfLines={2}
          style={[S.eyebrow, {
            flex: 1, color: themeForeground(accent),
            letterSpacing: 0.5, fontSize: 9.5, lineHeight: 13,
          }]}
        >
          {eyebrow}
        </Text>
        <Icon name="chevron-forward-outline" size={16} color={themeForeground(accent)} />
      </View>
      <Text numberOfLines={2} style={{
        fontFamily: "DMSans_700Bold",
        fontSize: 17,
        lineHeight: 23,
        color: themeForeground("#241B53"),
      }}>
        {value}
      </Text>
      {shownProgress !== null && (
        <View style={{
          height: 6, borderRadius: 4,
          backgroundColor: themeBackground("#D8D2DF"),
          overflow: "hidden",
        }}>
          <View style={{
            width: `${shownProgress}%` as `${number}%`,
            height: 6, borderRadius: 4,
            backgroundColor: themeForeground(accent),
          }} />
        </View>
      )}
    </Pressable>
  );
}

function ContactTile({
  title,
  icon,
  accent,
  background,
  dashed,
  onPress,
}: {
  title: string;
  icon: string;
  accent: string;
  background: string;
  dashed?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 128,
        borderRadius: 22,
        backgroundColor: themeSurface(background),
        borderWidth: dashed ? 1.5 : 0,
        borderStyle: dashed ? "dashed" : "solid",
        borderColor: dashed ? themeBorder("#B98AE3") : "transparent",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        opacity: pressed ? 0.72 : 1,
      })}
    >
      <View
        style={{
          width: 50,
          height: 50,
          borderRadius: 25,
          backgroundColor: themeIconSurface(background),
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={24} color={themeForeground(accent)} />
      </View>
      <Text
        style={[
          S.h3,
          { fontSize: 13, lineHeight: 17, textAlign: "center", color: themeForeground(accent) },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

function ProfileTile({
  title,
  value,
  icon,
  accent,
  background,
  onPress,
}: {
  title: string;
  value: string;
  icon: string;
  accent: string;
  background: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        width: "48.5%",
        minHeight: 104,
        borderRadius: 22,
        backgroundColor: themeSurface(background),
        padding: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
        opacity: pressed ? 0.72 : 1,
      })}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: themeIconSurface(background),
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={23} color={themeForeground(accent)} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[S.h3, { fontSize: 13, lineHeight: 17 }]}>{title}</Text>
        <Text style={[S.small, { color: C.muted }]} numberOfLines={1}>
          {value || "Not set"}
        </Text>
      </View>
      <Icon name="chevron-forward-outline" size={17} color={themeForeground(accent)} />
    </Pressable>
  );
}


type EmergencyDetailSection =
  | "hospital" | "allergies" | "conditions" | "directive"
  | "bloodType" | "codeStatus" | "poa" | "language";

const emergencyDetailLabels: Record<EmergencyDetailSection, string> = {
  hospital: "Hospital",
  allergies: "Allergies",
  conditions: "Conditions",
  directive: "Advance directive",
  bloodType: "Blood type",
  codeStatus: "Code status",
  poa: "Healthcare POA",
  language: "Primary language",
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
  const [readinessPanel, setReadinessPanel] = useState<"checklist" | "review" | null>(null);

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
        setMessage(cacheWarning || (Platform.OS === "web"
          ? "For privacy, browser emergency snapshots are not saved offline. Use the installed mobile app for encrypted offline access."
          : ""));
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
      setMessage(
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
    setReadinessPanel(null);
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
    setReadinessPanel(null);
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
    <Page>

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

      <View
        style={{
          minHeight: 300,
          borderRadius: 30,
          overflow: "hidden",
          padding: 22,
          paddingRight: 155,
          justifyContent: "center",
          borderWidth: 1,
          borderColor: themeBorder("#ECE4F8"),
          shadowColor: themeShadow("#5B3470"),
          shadowOpacity: 0.06,
          shadowRadius: 22,
          shadowOffset: { width: 0, height: 10 },
          elevation: 3,
        }}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 420 300"
          preserveAspectRatio="none"
          style={{ position: "absolute", inset: 0 }}
          accessibilityElementsHidden
        >
          <Defs>
            <LinearGradient id="emergencyHeroBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={themeTint("#FBF8FF")} />
              <Stop offset="0.55" stopColor={themeTint("#F3ECFF")} />
              <Stop offset="1" stopColor={themeTint("#EADFFF")} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="420" height="300" rx="30" fill="url(#emergencyHeroBg)" />
          <Circle cx="374" cy="54" r="85" fill={themeTint("#FFFFFF")} opacity={0.42} />
          <Circle cx="390" cy="238" r="96" fill={themeTint("#DCCAF9")} opacity={0.42} />
        </Svg>

        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 13,
                backgroundColor: themeBackground("#E7D6FF"),
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="shield-checkmark-outline" size={22} color={themeForeground("#7B3ACA")} />
            </View>
            <Text
              style={[
                S.eyebrow,
                { color: themeForeground("#7432AF"), letterSpacing: 1.8, fontSize: 10.5 },
              ]}
            >
              EMERGENCY INFORMATION
            </Text>
          </View>

          <Text
            style={{
              fontFamily: "DMSans_700Bold",
              fontSize: 39,
              lineHeight: 43,
              letterSpacing: -1.15,
              color: themeForeground("#17143D"),
              maxWidth: 265,
            }}
          >
            Be prepared{"\n"}when{" "}
            <Text style={{ color: themeForeground("#8C3ED1") }}>it matters.</Text>
          </Text>

          <View style={{ flexDirection: "row", gap: 9, marginTop: 4 }}>
            {[
              ["pulse-outline", "#E83C64", "#FFE5EC"],
              ["business-outline", "#2784D8", "#E6F5FF"],
              ["call-outline", "#7438C4", "#EFE6FF"],
            ].map(([icon, color, bg]) => (
              <View
                key={icon}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: themeIconSurface(bg),
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name={icon} size={22} color={themeForeground(color)} />
              </View>
            ))}
          </View>
        </View>

        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            right: 0,
            top: 40,
            width: 210,
            height: 192,
          }}
        >
          <EmergencyHeroArt />
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Emergency alert"
        accessibilityHint="Open emergency warning-sign guidance. EnVizion does not automatically notify responders."
        onPress={() => setEmergencyGuideOpen(true)}
        style={({ pressed }) => ({
          minHeight: 110,
          borderRadius: 26,
          borderWidth: 1,
          borderColor: themeBorder("#F3CBD3"),
          backgroundColor: themeBackground("#FFF0F3"),
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 18,
          gap: 15,
          opacity: pressed ? 0.74 : 1,
        })}
      >
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: themeBackground("#E93D62"),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              fontFamily: "DMSans_700Bold",
              fontSize: 27,
              lineHeight: 30,
              color: C.white,
            }}
          >
            !
          </Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text
            style={{
              fontFamily: "DMSans_700Bold",
              fontSize: 17,
              lineHeight: 22,
              color: themeForeground("#C8284C"),
            }}
          >
            Emergency alert
          </Text>
          <Text
            style={{
              fontFamily: "DMSans_400Regular",
              fontSize: 14,
              lineHeight: 19,
              color: themeForeground("#B64E64"),
            }}
          >
            Know what to do
          </Text>
        </View>
        <Icon name="chevron-forward-outline" size={23} color={themeForeground("#D63A56")} />
      </Pressable>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <SmallStatusCard
          icon="document-text-outline"
          eyebrow="PREPAREDNESS"
          value={loading ? "Checking…" : showingOfflineSnapshot
            ? "Offline snapshot" : completeness.completed + "/" + completeness.total}
          accent="#7B3ACA"
          background="#F7F1FF"
          progress={!loading && !showingOfflineSnapshot
            ? completeness.completed / completeness.total : undefined}
          onPress={() => setReadinessPanel(
            readinessPanel === "checklist" ? null : "checklist")}
        />
        <SmallStatusCard
          icon="time-outline"
          eyebrow="LAST REVIEW"
          value={loading ? "Checking…" : showingOfflineSnapshot
            ? "Verify when online" : emergencyReviewLabel(data.profile?.lastReviewedAt)}
          accent="#3265E8"
          background="#F2F6FF"
          onPress={() => setReadinessPanel(
            readinessPanel === "review" ? null : "review")}
        />
      </View>

      {readinessPanel === "checklist" && (
        <Card style={{
          borderRadius: 25, gap: 12,
          backgroundColor: themeBackground("#F9F5FD"),
        }}>
          <Text accessibilityRole="header" style={[S.h2, { fontSize: 18 }]}>
            Emergency preparedness · 6 essentials
          </Text>
          <Txt style={S.small}>
            Only information actually saved for this care profile is counted.
            "Not recorded" does not mean the person has no medical needs.
          </Txt>
          {loading || showingOfflineSnapshot ? (
            <Txt>Connect and refresh to check current preparedness.</Txt>
          ) : preparednessItems.map((item) => (
            <Pressable key={item.key} accessibilityRole="button"
              accessibilityLabel={item.label + (item.complete ? ", recorded" : ", not recorded")}
              accessibilityHint="Open the related care information"
              onPress={() => openPreparednessItem(item.key)}
              style={({ pressed }) => ({
                flexDirection: "row", alignItems: "center", gap: 11,
                minHeight: 49, borderRadius: 15, padding: 9,
                backgroundColor: themeBackground("#FFFFFF"),
                opacity: pressed ? 0.7 : 1,
              })}>
              <Icon name={item.complete ? "checkmark-circle-outline" : "ellipse-outline"}
                size={21} color={themeForeground(item.complete ? "#27845D" : "#8847AD")}/>
              <Text style={[S.body, { flex: 1 }]}>{item.label}</Text>
              <Icon name="chevron-forward-outline" size={17} color={themeForeground("#7438B2")}/>
            </Pressable>
          ))}
        </Card>
      )}

      {readinessPanel === "review" && (
        <Card style={{ borderRadius: 25, gap: 10,
          backgroundColor: themeBackground("#F4F7FF") }}>
          <Text accessibilityRole="header" style={[S.h2, { fontSize: 18 }]}>
            Review the saved emergency profile
          </Text>
          <Txt>
            {emergencyReviewLabel(data.profile?.lastReviewedAt)}
          </Txt>
          <Txt style={S.small}>
            Check contacts, medicines, allergies, care directives and other
            recorded details below. An authorized caregiver can then select
            "Confirm information reviewed". A review is not clinical certification.
          </Txt>
          {readOnly && <Txt style={S.small}>
            Ask an authorized caregiver to review or correct this information.
          </Txt>}
        </Card>
      )}

      {criticalSummary && (
        <Card
          style={{
            borderRadius: 28,
            backgroundColor: themeBackground("#21162D"),
            borderWidth: 0,
            gap: 14,
          }}
        >
          <View style={S.between}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[S.eyebrow, { color: themeForeground("#D8BFE3") }]}>
                ONE-TAP EMERGENCY SUMMARY
              </Text>
              <Text style={[S.h2, { color: C.white, fontSize: 22 }]}>
                {criticalSummary.recipientName}
              </Text>
              <Txt style={{ color: themeForeground("#E6DCE9") }}>
                {data.profile
                  ? "Live care information"
                  : "Offline cached emergency snapshot"}
              </Txt>
            </View>
            <View
              style={{
                width: 54,
                height: 54,
                borderRadius: 18,
                backgroundColor: themeBackground("#FFFFFF14"),
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="medical-outline" size={28} color={themeForeground("#F4D9FF")} />
            </View>
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {[
              ["Blood type", criticalSummary.bloodType || "Not set"],
              ["Allergies", criticalSummary.allergies || "Not set"],
              [
                "Code status",
                emergencyCodeStatusLabel(criticalSummary.codeStatus),
              ],
              [
                "Healthcare POA",
                emergencyPoaStatusLabel(criticalSummary.poaStatus),
              ],
            ].map(([label, value]) => (
              <View
                key={label}
                style={{
                  width: "48%",
                  minHeight: 76,
                  borderRadius: 17,
                  backgroundColor: themeBackground("#FFFFFF0F"),
                  padding: 12,
                  gap: 4,
                }}
              >
                <Text style={[S.eyebrow, { color: themeForeground("#CBBAD1"), fontSize: 9 }]}>
                  {label}
                </Text>
                <Text
                  style={[
                    S.h3,
                    { color: C.white, fontSize: 13, lineHeight: 18 },
                  ]}
                  numberOfLines={3}
                >
                  {value}
                </Text>
              </View>
            ))}
          </View>

          <View style={{ gap: 5 }}>
            <Text style={[S.h3, { color: C.white }]}>
              Active medications · {criticalSummary.medications.length}
            </Text>
            {criticalSummary.medications.slice(0, 4).map((medication, index) => (
              <Txt
                key={`${medication.name}-${index}`}
                style={{ color: themeForeground("#E5D9E8") }}
              >
                •{" "}
                {[
                  medication.name,
                  medication.dose,
                  medication.route,
                  medication.isPrn ? "PRN" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Txt>
            ))}
            {criticalSummary.medications.length > 4 && (
              <Txt style={{ color: themeForeground("#CBBAD1") }}>
                + {criticalSummary.medications.length - 4} more medication
                {criticalSummary.medications.length - 4 === 1 ? "" : "s"}
              </Txt>
            )}
          </View>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button
                title="One-page PDF"
                icon="document-text-outline"
                secondary
                disabled={busy}
                onPress={() => void exportOnePageSummary()}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title="Care Vault"
                icon="lock-closed-outline"
                secondary
                disabled={busy}
                onPress={() => n.navigate("CareDocuments")}
              />
            </View>
          </View>

          <Txt style={{ color: themeForeground("#BFAFC4"), fontSize: 10.5 }}>
            {showingOfflineSnapshot
              ? "Encrypted device snapshot from "
              : offlineReady && Platform.OS !== "web"
                ? "Encrypted offline snapshot saved "
                : "Emergency summary generated "}
            {new Date(criticalSummary.cachedAt).toLocaleString()}.
            {showingOfflineSnapshot ? " Verify all details before relying on them." : ""}
          </Txt>
        </Card>
      )}

      {Boolean(message) && (
        <Card style={{ borderRadius: 22 }}>
          <Text accessibilityRole="alert" style={S.body}>
            {message}
          </Text>
        </Card>
      )}

      {loading ? (
        <Card style={{ borderRadius: 24 }}>
          <ActivityIndicator color={C.purple} />
          <Txt>Loading emergency information…</Txt>
        </Card>
      ) : (
        <>
          <View style={S.between}>
            <Text
              accessibilityRole="header"
              style={{
                fontFamily: "DMSans_700Bold",
                fontSize: 25,
                lineHeight: 31,
                color: C.ink,
              }}
            >
              Emergency contacts
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => n.navigate("CareContacts")}
              style={({ pressed }) => ({
                minHeight: 46,
                borderRadius: 23,
                borderWidth: 1.5,
                borderColor: themeBorder("#B36CE2"),
                paddingHorizontal: 16,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Icon name="add-outline" size={18} color={themeForeground("#823CB9")} />
              <Text style={[S.h3, { fontSize: 12.5, color: themeForeground("#823CB9") }]}>Add contact</Text>
            </Pressable>
          </View>

          <View style={{ flexDirection: "row", gap: 9 }}>
            <ContactTile
              title={data.recipient.emergencyContactName || "Add primary contact"}
              icon="add-outline"
              accent="#7D35B5"
              background="#FCFAFF"
              dashed
              onPress={() => n.navigate("CareContacts")}
            />
            <ContactTile
              title="Care team"
              icon="people-outline"
              accent="#7D35B5"
              background="#F4ECFF"
              onPress={() => n.navigate("CareContacts")}
            />
            <ContactTile
              title="Family"
              icon="people-circle-outline"
              accent="#238ED0"
              background="#EEF7FF"
              onPress={() => n.navigate("CareContacts")}
            />
          </View>

          <View style={{ gap: 7 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontFamily: "DMSans_700Bold",
                fontSize: 25,
                lineHeight: 31,
                color: C.ink,
              }}
            >
              Medication & transition
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => n.navigate("Medications")}
              style={({ pressed }) => ({
                minHeight: 110,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: themeBorder("#E9E3EF"),
                backgroundColor: themeBackground(C.white),
                paddingHorizontal: 16,
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                opacity: pressed ? 0.74 : 1,
              })}
            >
              <View
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: 27,
                  backgroundColor: themeBackground("#FFE7EE"),
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="medical-outline" size={25} color={themeForeground("#E34168")} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={S.h3}>Medication list</Text>
                <Txt style={S.small}>
                  {data.medications.length} active
                </Txt>
              </View>
              <Icon name="chevron-forward-outline" size={19} color={themeForeground("#7D35B5")} />
            </Pressable>
          </View>

          <View style={{ gap: 12 }}>
            <View style={S.between}>
              <Text
                accessibilityRole="header"
                style={{
                  fontFamily: "DMSans_700Bold",
                  fontSize: 25,
                  lineHeight: 31,
                  color: C.ink,
                }}
              >
                Emergency profile
              </Text>

              {!readOnly && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setEditing(true)}
                  style={({ pressed }) => ({
                    minHeight: 44,
                    borderRadius: 22,
                    borderWidth: 1.5,
                    borderColor: themeBorder("#AE69DE"),
                    paddingHorizontal: 15,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 7,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Icon name="create-outline" size={17} color={themeForeground("#7D35B5")} />
                  <Text style={[S.h3, { fontSize: 12.5, color: themeForeground("#7D35B5") }]}>Edit</Text>
                </Pressable>
              )}
            </View>

            {!editing ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                <ProfileTile
                  title="Hospital"
                  value={data.profile?.preferredHospital || ""}
                  icon="business-outline"
                  accent="#2C8FD6"
                  background="#EEF7FF"
                  onPress={() => openProfileDetail("hospital")}
                />
                <ProfileTile
                  title="Allergies"
                  value={data.profile?.allergies || ""}
                  icon="medical-outline"
                  accent="#E34168"
                  background="#FFF0F4"
                  onPress={() => openProfileDetail("allergies")}
                />
                <ProfileTile
                  title="Conditions"
                  value={data.profile?.importantConditions || ""}
                  icon="heart-outline"
                  accent="#1E9D79"
                  background="#EEF9F5"
                  onPress={() => openProfileDetail("conditions")}
                />
                <ProfileTile
                  title="Advance directive"
                  value={data.profile?.advanceDirectiveLocation || ""}
                  icon="document-text-outline"
                  accent="#A05A4E"
                  background="#FFF5F0"
                  onPress={() => openProfileDetail("directive")}
                />
                <ProfileTile
                  title="Blood type"
                  value={data.profile?.bloodType || ""}
                  icon="water-outline"
                  accent="#C43C57"
                  background="#FFF0F3"
                  onPress={() => openProfileDetail("bloodType")}
                />
                <ProfileTile
                  title="Code status"
                  value={emergencyCodeStatusLabel(
                    data.profile?.codeStatus || "unknown",
                  )}
                  icon="shield-checkmark-outline"
                  accent="#6B4BBE"
                  background="#F3EFFF"
                  onPress={() => openProfileDetail("codeStatus")}
                />
                <ProfileTile
                  title="Healthcare POA"
                  value={emergencyPoaStatusLabel(
                    data.profile?.poaStatus || "unknown",
                  )}
                  icon="person-circle-outline"
                  accent="#21806B"
                  background="#EDF8F4"
                  onPress={() => openProfileDetail("poa")}
                />
                <ProfileTile
                  title="Primary language"
                  value={data.profile?.primaryLanguage || ""}
                  icon="language-outline"
                  accent="#2C79B8"
                  background="#EEF7FF"
                  onPress={() => openProfileDetail("language")}
                />
              </View>
            ) : (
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
            )}
          </View>

          {!readOnly && !editing && (
            <Button
              title={busy ? "Saving review…" : "Confirm information reviewed"}
              icon="checkmark-done-outline"
              disabled={busy}
              secondary
              onPress={() => void save(true)}
            />
          )}

          <Section title="Temporary emergency sharing" />
          <Card
            style={{
              borderRadius: 26,
              backgroundColor: themeBackground("#F8F3FB"),
              borderColor: themeBorder("#E7DCEE"),
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 17,
                  backgroundColor: themeBackground("#E9DDF1"),
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="link-outline" size={25} color={C.purple} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={S.h3}>Secure ER / triage link</Text>
                <Txt style={S.small}>
                  Create a temporary read-only page with the critical emergency
                  summary. The link expires automatically and can be revoked early.
                </Txt>
              </View>
            </View>

            {!readOnly && (
              <>
                <Text style={S.h3}>Link lifetime</Text>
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
                      color={themeForeground("#1E1730")}
                      backgroundColor={themeBackground("#FFFFFF")}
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
              The temporary page contains emergency-summary data only. Care Vault
              files are not embedded in the link.
            </Txt>
          </Card>

          <Pressable
            accessibilityRole="button"
            onPress={() => n.navigate("CarePacket")}
            style={({ pressed }) => ({
              minHeight: 62,
              borderRadius: 31,
              overflow: "hidden",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              opacity: pressed ? 0.8 : 1,
              shadowColor: themeShadow("#6B2A93"),
              shadowOpacity: 0.15,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 7 },
              elevation: 3,
            })}
          >
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 420 62"
              preserveAspectRatio="none"
              style={{ position: "absolute", inset: 0 }}
              accessibilityElementsHidden
            >
              <Defs>
                <LinearGradient id="packetGradient" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={themeTint("#7B2FA6")} />
                  <Stop offset="0.55" stopColor={themeTint("#9A3EC9")} />
                  <Stop offset="1" stopColor={themeTint("#7127A4")} />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="420" height="62" rx="31" fill="url(#packetGradient)" />
            </Svg>

            <Icon name="document-text-outline" size={22} color={C.white} />
            <Text
              style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 15,
                color: C.white,
              }}
            >
              Create printable emergency packet
            </Text>
            <Icon name="arrow-forward-outline" size={20} color={C.white} />
          </Pressable>
        </>
      )}

      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          gap: 10,
          paddingHorizontal: 3,
        }}
      >
        <Icon name="information-circle-outline" size={20} color={themeForeground("#68647A")} />
        <Text
          style={{
            flex: 1,
            fontFamily: "DMSans_400Regular",
            fontSize: 11.5,
            lineHeight: 17,
            color: themeForeground("#77758B"),
          }}
        >
          Emergency information is a caregiver-entered preparedness aid, not emergency monitoring.
        </Text>
      </View>
    </Page>
  );
}