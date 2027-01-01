import { FadeIn as HomeReveal, ReducedMotion } from "../navigationMotion";
import { LoopMotion, drift } from "../loopMotion";
import { themeTint, artworkColor, artworkBackdrop, themeSurface } from "../themeColors";
import { themeBackground, themeForeground, themeBorder, themeShadow, themeAction, themeIconSurface } from "../themeColors";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, BackHandler, Easing, Keyboard, Platform, Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStack, Tabs } from "../navigation";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { useCare } from "../store";
import { useNav } from "../useNav";
import { HomeJourneyArtwork } from "../components/HomeJourneyArtwork";
import { HomeGlassOrb, HomeGlassSheen } from "../components/HomeGlassMotion";
import { HomeVerseCard } from "../components/HomeVerseCard";
import {
  loadCareAccessRecertificationAttention,
  loadCareInvitationAttention,
  setActiveCareRecipient,
  type CareAccessRecertificationAttention,
  type CareInvitationAttention,
  type CareSpace,
} from "../careTeam";
import { countLateCareTasks } from "../careTasks";
import { loadPublishedGuides, type ClinicalContentRecord } from "../clinicalContent";
import { TutorEntry } from "../components/TutorLesson";
import { ContinueLearning } from "../components/ContinueLearning";
import { forgetPlace, latestPlace } from "../learnProgress";
import { useLearnProgress } from "../useLearnProgress";
import { ConditionArtwork } from "../components/ConditionArtwork";
import { conditionTopics } from "../conditionReferences";
import { areaConditions, learnCategories, type LearnCategoryMeta } from "../learnPresentation";
import { learnSearchIndex, type LearnSearchItem } from "../learnSearch";
import { LearnSearch } from "../components/LearnSearch";
import { NotificationBell } from "../notifications";
import { ProfileAvatar, useProfileAvatar } from "../profileAvatar";
import { careToolName, findCareTools, type CareToolScope, type CareToolSort } from "../careToolSearch";
import { CareToolFilters } from "./CareToolFilters";
import {
  CareCategoryGrid,
  CareCategoryIcon,
  toolCountLabel,
  type CareCategoryTone,
} from "../components/CareCategoryCards";
import {
  loadToolPreferences,
  recordToolUse,
  togglePinnedTool,
  withRecordedUse,
  withToggledPin,
  type ToolPreferences,
} from "../toolPreferences";
import {
  Brand,
  Button,
  C,
  Card,
  Fade,
  Icon,
  HomeLandscape,
  Landscape,
  Page,
  S,
  Section,
  Txt,
} from "../ui";
function HomeFloat({
  children,
  distance = 5,
  duration = 1800,
}: {
  children: React.ReactNode;
  distance?: number;
  duration?: number;
}) {
  const reduced = React.useContext(ReducedMotion);
  return <LoopMotion frames={drift(duration, { y: -distance })} moving={!reduced}>{children}</LoopMotion>;
}

export function HomeScreen() {
  const n = useNav();
  const { state, refresh: refreshCare } = useCare();
  const { careSpaces } = state;
  const [invitationAttention, setInvitationAttention] =
    useState<CareInvitationAttention | null>(null);
  const [recertificationAttention, setRecertificationAttention] =
    useState<CareAccessRecertificationAttention | null>(null);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switchingCareId, setSwitchingCareId] = useState<string | null>(null);
  const { width: windowWidth } = useWindowDimensions();
  const compact = windowWidth < 430;
  const contentWidth = Math.min(Math.max(windowWidth - 40, 280), 440);
   const logged = state.entries.length > 0;
  const doseRecorded = state.medicationRecords.some(
    (record) => !record.correctedAt,
  );
  // Null until the late tasks are counted, so Home never says 0 when it does not know.
  const [lateTasks, setLateTasks] = useState<number | null>(null);
  const careRecipientId = state.careRecipientId;
  useEffect(() => setLateTasks(null), [careRecipientId]);
  useFocusEffect(
    useCallback(() => {
      if (!careRecipientId) return;
      let active = true;
      countLateCareTasks(careRecipientId)
        .then((count) => { if (active) setLateTasks(count); })
        .catch(() => { if (active) setLateTasks(null); });
      return () => { active = false; };
    }, [careRecipientId]),
  );
  const attentionCount = careRecipientId && lateTasks === null ? null :
    Number(!logged) +
    Number(state.medications.length > 0 && !doseRecorded) +
    (lateTasks ?? 0);
  const upcomingCount = state.appointment.date.trim() ? 1 : 0;
  const coordinationCount = Number(!state.careRecipientId);
  const fullName = state.name.trim() || "Caregiver";
  const displayName = fullName.split(/\s+/)[0];

  useEffect(() => {
    let active = true;

    if (!state.careRecipientId || state.accessRole !== "owner") {
      setInvitationAttention(null);
      setRecertificationAttention(null);
      return () => {
        active = false;
      };
    }

    Promise.all([
      loadCareInvitationAttention(state.careRecipientId),
      loadCareAccessRecertificationAttention(state.careRecipientId),
    ])
      .then(([invitationSummary, recertificationSummary]) => {
        if (!active) return;
        setInvitationAttention(invitationSummary);
        setRecertificationAttention(recertificationSummary);
      })
      .catch(() => {
        if (!active) return;
        setInvitationAttention(null);
        setRecertificationAttention(null);
      });

    return () => {
      active = false;
    };
  }, [state.accessRole, state.careRecipientId]);

  const activeSpace =
    careSpaces.find((space) => space.active) ??
    careSpaces.find((space) => space.careRecipientId === state.careRecipientId) ??
    null;

  async function switchCareSpace(space: CareSpace) {
    if (space.active || switchingCareId) {
      setSwitcherOpen(false);
      return;
    }

    setSwitchingCareId(space.careRecipientId);
    try {
      await setActiveCareRecipient(space.careRecipientId);
      await refreshCare();
      setSwitcherOpen(false);
    } finally {
      setSwitchingCareId(null);
    }
  }

  const hour = new Date().getHours();
  const greetingDaypart =
    hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";

  const priority =
    !state.careRecipientId
      ? {
          title: "Set up shared care",
          body: "Create or join a care profile so your care team stays connected.",
          icon: "people-outline",
          onPress: () => n.navigate("CareTeam"),
        }
      : !logged
        ? {
            title: "Start today’s check-in",
            body: "Record what you’re noticing today so the care team has the full picture.",
            icon: "document-text-outline",
            onPress: () => n.navigate("Tracker", { kind: "Vitals" }),
          }
        : {
            title: "Review today’s care",
            body: "See what matters next across your care plan, tasks, and appointments.",
            icon: "checkmark-circle-outline",
            onPress: () => n.navigate("CarePlan"),
          };

  return (
    <Page>
      <View style={{ gap: 19 }}>
        <HomeReveal>
          <View style={S.between}>
            <Brand />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <NotificationBell onPress={() => n.navigate("Notifications")} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open your profile"
                onPress={() => n.navigate("Profile")}
                style={({ pressed }) => ({
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: themeBackground("#F1E8F8"),
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.72 : 1,
                  transform: [{ scale: pressed ? 0.96 : 1 }],
                })}
              >
                <ProfileAvatar name={fullName} size={42} />
              </Pressable>
            </View>
          </View>
        </HomeReveal>

        <HomeReveal delay={65}>
          <View
            style={{
              position: "relative",
              marginHorizontal: -20,
              minHeight: windowWidth < 365 ? 369 : compact ? 392 : 416,
              overflow: "hidden",
              backgroundColor: themeBackground("#FFFDFC"),
            }}
          >
            <View
              pointerEvents="none"
              style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
            >
              <HomeFloat distance={2} duration={6500}>
                <HomeJourneyArtwork height={windowWidth < 365 ? 369 : compact ? 392 : 416} />
              </HomeFloat>
            </View>

            <HomeGlassOrb
              id="a"
              size={37}
              delay={320}
              style={{ right: 58, top: 70 }}
            />
            <HomeGlassOrb
              id="b"
              size={24}
              delay={1750}
              style={{ right: 18, bottom: 81 }}
            />

            <View
              style={{
                paddingTop: compact ? 28 : 33,
                paddingHorizontal: 23,
                alignItems: "flex-start",
              }}
            >
              <Text
                style={[
                  S.eyebrow,
                  {
                    color: themeForeground("#77718D"),
                    fontSize: 10.5,
                    letterSpacing: 2.8,
                    marginBottom: 18,
                  },
                ]}
              >
                YOUR CARE JOURNEY
              </Text>
              <Text
                accessibilityRole="header"
                style={{
                  fontFamily: "Lora_500Medium",
                  fontSize: windowWidth < 365 ? 45 : compact ? 53 : 57,
                  lineHeight: windowWidth < 365 ? 53 : compact ? 61 : 66,
                  letterSpacing: -2.4,
                  maxWidth: contentWidth - 4,
                  color: themeForeground("#101338"),
                }}
              >
                Good{"\n"}{greetingDaypart},{"\n"}{displayName}.
              </Text>
              <Text
                style={{
                  fontFamily: "DMSans_400Regular",
                  fontSize: windowWidth < 365 ? 14.5 : 16,
                  lineHeight: windowWidth < 365 ? 21 : 24,
                  color: themeForeground("#77738A"),
                  maxWidth: compact ? 282 : 312,
                  marginTop: 19,
                }}
              >
                {state.careMode === "self"
                  ? "Your health, appointments, and next steps — all in one peaceful place."
                  : "Care plans, appointments, and next steps — all in one peaceful place."}
              </Text>
              <View
                style={{
                  width: 36,
                  height: 3,
                  borderRadius: 2,
                  backgroundColor: themeBackground("#C47CDB"),
                  marginTop: 17,
                }}
              />
            </View>
          </View>
        </HomeReveal>

        {state.careRecipientId && (
          <HomeReveal delay={35}>
            <View style={{ gap: 8, marginTop: -5 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  careSpaces.length > 1
                    ? `Switch care profile. Currently ${state.careRecipientName}`
                    : `Open care team for ${state.careRecipientName}`
                }
                onPress={() => {
                  if (careSpaces.length > 1) {
                    setSwitcherOpen((value) => !value);
                  } else {
                    n.navigate("CareTeam");
                  }
                }}
                style={({ pressed }) => ({
                  minHeight: 82,
                  borderRadius: 26,
                  overflow: "hidden",
                  borderWidth: 1.5,
                  borderColor: themeBorder(switcherOpen ? "#E7D7EF" : "#FFFFFF"),
                  backgroundColor: themeBackground(switcherOpen ? "#F9F1FDEB" : "#FFFFFFDA"),
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                  shadowColor: themeShadow("#745287"),
                  shadowOpacity: 0.12,
                  shadowRadius: 18,
                  shadowOffset: { width: 0, height: 9 },
                  elevation: 3,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  opacity: pressed ? 0.82 : 1,
                })}
              >
                <HomeGlassSheen variant="profile" />
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 19,
                    backgroundColor: themeBackground("#F6E9F7"),
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon
                    name={state.careMode === "self" ? "person-outline" : "heart-outline"}
                    size={25}
                    color={themeForeground("#74328F")}
                  />
                </View>

                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontFamily: "DMSans_700Bold",
                      fontSize: 17,
                      color: themeForeground("#17153A"),
                    }}
                  >
                    {state.careRecipientName || "Care profile"}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontFamily: "DMSans_400Regular",
                      fontSize: 12.5,
                      color: themeForeground("#77718B"),
                    }}
                  >
                    {state.careMode === "self"
                      ? "Your personal care space"
                      : activeSpace?.relationship || state.relationship}
                  </Text>
                </View>

                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: themeBackground("#F9F4FBEF"),
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name="people-outline" size={20} color={C.purple} />
                </View>
                <Icon
                  name={careSpaces.length > 1 && switcherOpen ? "chevron-up" : "chevron-forward"}
                  size={19}
                  color={themeForeground("#94849E")}
                />
              </Pressable>

              {switcherOpen && careSpaces.length > 1 && (
                <Card style={{ gap: 7, padding: 9, backgroundColor: themeBackground("#FFFEFF") }}>
                  {careSpaces.map((space) => {
                    const selected =
                      space.active ||
                      space.careRecipientId === state.careRecipientId;
                    return (
                      <Pressable
                        key={space.careRecipientId}
                        disabled={switchingCareId !== null}
                        accessibilityRole="button"
                        accessibilityLabel={
                          selected
                            ? `${space.careRecipientName}, current care profile`
                            : `Switch to ${space.careRecipientName}`
                        }
                        onPress={() => void switchCareSpace(space)}
                        style={({ pressed }) => ({
                          minHeight: 58,
                          borderRadius: 17,
                          paddingHorizontal: 11,
                          paddingVertical: 9,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                          backgroundColor: selected ? themeSurface("#F4EBF8") : "transparent",
                          opacity:
                            switchingCareId === space.careRecipientId
                              ? 0.55
                              : pressed
                                ? 0.7
                                : 1,
                        })}
                      >
                        <View
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 13,
                            backgroundColor: themeSurface(selected ? "#E8D8F0" : "#F4F0F5"),
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: "DMSans_700Bold",
                              color: C.purple,
                              fontSize: 15,
                            }}
                          >
                            {space.careRecipientName.slice(0, 1).toUpperCase()}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[S.h3, { fontSize: 14.5 }]}>
                            {space.careRecipientName}
                          </Text>
                          <Text style={S.small}>
                            {space.relationship} · {space.role === "owner" ? "Primary Advocate" : space.role === "caregiver" ? "Caregiver" : space.role === "patient" ? "Care Recipient" : "Family Member"}
                          </Text>
                        </View>
                        {selected && (
                          <Icon
                            name="checkmark-circle"
                            size={20}
                            color={C.purple}
                          />
                        )}
                      </Pressable>
                    );
                  })}

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Manage care profiles and sharing"
                    onPress={() => n.navigate("CareTeam")}
                    style={({ pressed }) => ({
                      minHeight: 44,
                      borderRadius: 14,
                      alignItems: "center",
                      justifyContent: "center",
                      flexDirection: "row",
                      gap: 7,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <Icon name="settings-outline" size={17} color={C.purple} />
                    <Text
                      style={{
                        fontFamily: "DMSans_600SemiBold",
                        fontSize: 12.5,
                        color: C.purple,
                      }}
                    >
                      Manage care profiles
                    </Text>
                  </Pressable>
                </Card>
              )}
            </View>
          </HomeReveal>
        )}

        {recertificationAttention &&
          recertificationAttention.needsAttention > 0 && (
            <HomeReveal delay={48}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${recertificationAttention.needsAttention} care access review${recertificationAttention.needsAttention === 1 ? "" : "s"} need attention`}
                onPress={() => n.navigate("CareAccessRecertification")}
                style={({ pressed }) => ({
                  borderRadius: 22,
                  borderWidth: 1,
                  borderColor:
                    recertificationAttention.overdue14 > 0
                      ? themeBorder("#E9BFB2")
                      : recertificationAttention.due > 0
                        ? themeBorder("#E4D3B1")
                        : themeBorder("#D9D1E4"),
                  backgroundColor: themeSurface(
                    recertificationAttention.overdue14 > 0
                      ? "#FFF5F1"
                      : recertificationAttention.due > 0
                        ? "#FFFAF0"
                        : "#FAF7FC"),
                  paddingHorizontal: 15,
                  paddingVertical: 14,
                  flexDirection: "row",
                  gap: 12,
                  alignItems: "center",
                  opacity: pressed ? 0.78 : 1,
                })}
              >
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 15,
                    backgroundColor: themeSurface(
                      recertificationAttention.overdue14 > 0
                        ? "#FBE3DA"
                        : recertificationAttention.due > 0
                          ? "#F7ECD7"
                          : "#EFE7F5"),
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon
                    name={
                      recertificationAttention.overdue14 > 0
                        ? "alert-circle-outline"
                        : recertificationAttention.due > 0
                          ? "shield-outline"
                          : "calendar-outline"
                    }
                    size={22}
                    color={
                      recertificationAttention.overdue14 > 0
                        ? themeForeground("#B55235")
                        : recertificationAttention.due > 0
                          ? themeForeground("#906622")
                          : C.purple
                    }
                  />
                </View>

                <View style={{ flex: 1, gap: 3 }}>
                  <Text
                    style={[
                      S.eyebrow,
                      {
                        color:
                          recertificationAttention.overdue14 > 0
                            ? themeForeground("#A44E36")
                            : recertificationAttention.due > 0
                              ? themeForeground("#8A6530")
                              : C.purple,
                      },
                    ]}
                  >
                    ACCESS REVIEW
                  </Text>
                  <Text style={[S.h3, { fontSize: 14.5 }]}>
                    {recertificationAttention.overdue14 > 0
                      ? `${recertificationAttention.overdue14} review${recertificationAttention.overdue14 === 1 ? "" : "s"} overdue 14+ days`
                      : recertificationAttention.due > 0
                        ? `${recertificationAttention.due} 90-day review${recertificationAttention.due === 1 ? "" : "s"} due`
                        : `${recertificationAttention.upcoming7} review${recertificationAttention.upcoming7 === 1 ? "" : "s"} due within 7 days`}
                  </Text>
                  <Txt style={S.small}>
                    {recertificationAttention.next
                      ? recertificationAttention.next.isDue
                        ? `${recertificationAttention.next.displayName} · ${recertificationAttention.next.overdueDays > 0 ? `${recertificationAttention.next.overdueDays} days overdue` : "review due now"}`
                        : `${recertificationAttention.next.displayName} · due ${new Date(recertificationAttention.next.dueAt).toLocaleDateString()}`
                      : "Open the 90-day access review center."}
                  </Txt>
                </View>

                <Icon name="chevron-forward" size={20} color={C.purple} />
              </Pressable>
            </HomeReveal>
          )}

        {invitationAttention &&
          invitationAttention.needsAttention > 0 && (
            <HomeReveal delay={50}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${invitationAttention.needsAttention} care invitation${invitationAttention.needsAttention === 1 ? "" : "s"} need attention`}
                onPress={() => n.navigate("CareTeam")}
                style={({ pressed }) => ({
                  borderRadius: 22,
                  borderWidth: 1,
                  borderColor: invitationAttention.expired
                    ? themeBorder("#F2C7B7")
                    : themeBorder("#E3D2B8"),
                  backgroundColor: themeSurface(invitationAttention.expired
                    ? "#FFF7F2"
                    : "#FFFAF1"),
                  paddingHorizontal: 15,
                  paddingVertical: 14,
                  flexDirection: "row",
                  gap: 12,
                  alignItems: "center",
                  opacity: pressed ? 0.78 : 1,
                })}
              >
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 15,
                    backgroundColor: themeSurface(invitationAttention.expired
                      ? "#FCE5DA"
                      : "#F8ECD9"),
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon
                    name={
                      invitationAttention.expired
                        ? "alert-circle-outline"
                        : "time-outline"
                    }
                    size={22}
                    color={invitationAttention.expired ? themeForeground("#B95734") : themeForeground("#946B24")}
                  />
                </View>

                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[S.eyebrow, { color: themeForeground("#8A6530") }]}>
                    CARE TEAM NEEDS ATTENTION
                  </Text>
                  <Text style={[S.h3, { fontSize: 14.5 }]}>
                    {invitationAttention.expired
                      ? `${invitationAttention.expired} invitation${invitationAttention.expired === 1 ? "" : "s"} expired`
                      : `${invitationAttention.nearExpiry} invitation${invitationAttention.nearExpiry === 1 ? "" : "s"} expiring soon`}
                  </Text>
                  <Txt style={S.small}>
                    {invitationAttention.next
                      ? `${invitationAttention.next.displayName} · ${invitationAttention.next.isExpired ? "re-open invitation" : "expires within 48 hours"}`
                      : "Open Care Team to review pending invitations."}
                  </Txt>
                </View>

                <Icon name="chevron-forward" size={20} color={C.purple} />
              </Pressable>
            </HomeReveal>
          )}

        <HomeReveal delay={120}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={priority.title}
            accessibilityHint={priority.body}
            onPress={priority.onPress}
            style={({ pressed }) => ({
              position: "relative",
              overflow: "hidden",
              borderRadius: 28,
              borderWidth: 1,
              borderColor: themeBorder("#8F5AA9"),
              backgroundColor: themeAction("#602B7E"),
              paddingHorizontal: 21,
              paddingVertical: 20,
              minHeight: 167,
              opacity: pressed ? 0.91 : 1,
              transform: [{ scale: pressed ? 0.988 : 1 }],
              shadowColor: themeShadow("#5A246C"),
              shadowOpacity: 0.23,
              shadowRadius: 17,
              shadowOffset: { width: 0, height: 9 },
              elevation: 5,
            })}
          >
            <Svg
              pointerEvents="none"
              width="100%"
              height="100%"
              viewBox="0 0 430 177"
              preserveAspectRatio="xMidYMid slice"
              style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
            >
              <Defs>
                <LinearGradient id="homeNextStepPurple" x1="0%" y1="100%" x2="100%" y2="0%">
                  <Stop offset="0%" stopColor="#522075" />
                  <Stop offset="54%" stopColor="#663583" />
                  <Stop offset="100%" stopColor="#A47ABE" />
                </LinearGradient>
                <LinearGradient id="homeNextStepRibbon" x1="5%" y1="0%" x2="100%" y2="100%">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.02" />
                  <Stop offset="100%" stopColor="#E5BFF3" stopOpacity="0.32" />
                </LinearGradient>
              </Defs>
              <Rect width="430" height="177" fill="url(#homeNextStepPurple)" />
              <Circle cx="393" cy="-21" r="152" fill="#DFB5F2" opacity="0.12" />
              <Path d="M0 178 C106 122 169 182 277 116 C345 73 374 106 430 57 L430 177 Z" fill="url(#homeNextStepRibbon)" />
              <Path d="M141 177 Q248 172 299 116 Q349 62 430 89" stroke="#F7E8FF" strokeWidth="1.5" fill="none" opacity="0.32" />
            </Svg>
            <HomeGlassSheen variant="nextStep" />

            <Text
              style={[
                S.eyebrow,
                {
                  color: "#F6E5FE",
                  fontSize: 10.5,
                  letterSpacing: 2.7,
                  marginBottom: 13,
                },
              ]}
            >
              YOUR NEXT STEP
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: "DMSans_700Bold",
                    fontSize: windowWidth < 365 ? 23 : 27,
                    lineHeight: windowWidth < 365 ? 29 : 33,
                    letterSpacing: -0.7,
                    color: themeForeground("#FFFFFF"),
                    maxWidth: 250,
                  }}
                >
                  {priority.title}
                </Text>
              </View>
              <HomeFloat distance={3} duration={2400}>
                <View
                  style={{
                    width: 60,
                    height: 67,
                    borderRadius: 21,
                    borderWidth: 1,
                    borderColor: themeBorder("#FFFFFF92"),
                    backgroundColor: themeBackground("#FFFFFFD4"),
                    alignItems: "center",
                    justifyContent: "center",
                    shadowColor: "#FFFFFF",
                    shadowOpacity: 0.28,
                    shadowRadius: 11,
                    shadowOffset: { width: 0, height: 3 },
                  }}
                >
                  <Icon name={priority.icon} size={31} color={themeForeground("#813D9D")} />
                </View>
              </HomeFloat>
              <View
                style={{
                  width: 43,
                  height: 43,
                  borderRadius: 22,
                  backgroundColor: themeBackground("#FCF4FF"),
                  borderWidth: 1,
                  borderColor: themeBorder("#FFFFFF"),
                  alignItems: "center",
                  justifyContent: "center",
                  marginLeft: 1,
                }}
              >
                <Icon name="arrow-forward" size={23} color={themeForeground("#632A85")} />
              </View>
            </View>
          </Pressable>
        </HomeReveal>

        {state.faith && (
          <HomeReveal delay={145}>
            <HomeVerseCard onPress={() => n.navigate("Wellness")} />
          </HomeReveal>
        )}

        <HomeReveal delay={175}>
          <Card
            style={{
              borderRadius: 25,
              padding: 15,
              gap: 13,
              backgroundColor: themeBackground("#FBF8FD"),
              borderColor: themeBorder("#EDE4F1"),
            }}
          >
            <View style={S.between}>
              <Text
                style={[
                  S.eyebrow,
                  { color: themeForeground("#72408F"), fontSize: 10.5, letterSpacing: 2.4 },
                ]}
              >
                TODAY AT A GLANCE
              </Text>
              <Text style={[S.small, { color: themeForeground("#80758B") }]}>
                From your care records
              </Text>
            </View>

            <View style={{ flexDirection: "row", gap: 8 }}>
              <HomeStat
                icon="alert-circle-outline"
                iconColor="#C53E6E"
                iconBackground="#FFF0F4"
                value={attentionCount}
                label="Needs attention"
              />
              <HomeStat
                icon="calendar-outline"
                iconColor="#74328F"
                iconBackground="#F1E9FA"
                value={upcomingCount}
                label="Upcoming visits"
              />
              <HomeStat
                icon="people-outline"
                iconColor="#74328F"
                iconBackground="#F1E9FA"
                value={coordinationCount}
                label="Coordination"
              />
            </View>
          </Card>
        </HomeReveal>

        <HomeReveal delay={230}>
          <View style={{ gap: 13 }}>
            <Section
              title="Quick actions"
              action="See all tools"
              onPress={() => n.navigate("Main", { screen: "Toolkit" })}
            />

            <View style={{ flexDirection: "row", gap: 8 }}>
              {logged && (
                <HomeActionCard
                  title="Check-in"
                  subtitle="Record health"
                  icon="pulse-outline"
                  background="#F6F0FB"
                  iconBackground="#EEE5F8"
                  onPress={() => n.navigate("Tracker", { kind: "Vitals" })}
                />
              )}
              <HomeActionCard
                title="Medications"
                subtitle="Open log"
                icon="medical-outline"
                background="#FFF1F5"
                iconBackground="#FFE4EC"
                iconColor="#C43873"
                onPress={() => n.navigate("Medications")}
              />
              <HomeActionCard
                title="Calendar"
                subtitle="Visits & tasks"
                icon="calendar-outline"
                background="#F6F0FB"
                iconBackground="#EEE5F8"
                onPress={() => n.navigate("CareCalendar")}
              />
              {!logged && (
                <HomeActionCard
                  title="Care plan"
                  subtitle="See today"
                  icon="document-text-outline"
                  background="#FFF3F1"
                  iconBackground="#FFE8E5"
                  iconColor="#C64D69"
                  onPress={() => n.navigate("CarePlan")}
                />
              )}
            </View>
          </View>
        </HomeReveal>

        <HomeReveal delay={340}>
          <Card
            style={{
              position: "relative",
              overflow: "hidden",
              minHeight: 146,
              borderRadius: 25,
              padding: 20,
              backgroundColor: themeBackground("#FFFDFD"),
              borderColor: themeBorder("#F0E9ED"),
            }}
          >
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: 178,
                right: -42,
                bottom: -25,
                opacity: 0.62,
              }}
            >
              <HomeFloat distance={3} duration={3600}>
                <HomeLandscape height={116} />
              </HomeFloat>
            </View>
            <View style={{ maxWidth: 275, gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Icon name="heart" color={themeForeground("#EF8FA9")} size={18} />
                <Text
                  style={[
                    S.eyebrow,
                    { color: themeForeground("#824A9D"), fontSize: 10, letterSpacing: 2.1 },
                  ]}
                >
                  YOU’RE MAKING A DIFFERENCE
                </Text>
              </View>
              <Text
                style={{
                  fontFamily: "DMSans_600SemiBold",
                  fontSize: 21,
                  lineHeight: 28,
                  color: themeForeground("#18163C"),
                }}
              >
                “Small steps today{"\n"}create brighter tomorrows.”
              </Text>
            </View>
          </Card>
        </HomeReveal>
      </View>
    </Page>
  );
}

function HomeStat({
  icon,
  iconColor,
  iconBackground,
  value,
  label,
}: {
  icon: string;
  iconColor: string;
  iconBackground: string;
  value: number | null;
  label: string;
}) {
  return (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        borderRadius: 19,
        paddingHorizontal: 9,
        paddingVertical: 12,
        backgroundColor: themeBackground(C.white),
        gap: 7,
        borderWidth: 1,
        borderColor: themeBorder("#F1EBF3"),
      }}
    >
      <View
        style={{
          width: 35,
          height: 35,
          borderRadius: 13,
          backgroundColor: themeIconSurface(iconBackground),
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={20} color={themeForeground(iconColor)} />
      </View>
      <Text
        style={{
          fontFamily: "DMSans_700Bold",
          fontSize: 21,
          lineHeight: 25,
          color: themeForeground("#18163C"),
        }}
      >
        {value ?? "–"}
      </Text>
      <Text
        numberOfLines={2}
        style={{
          fontFamily: "DMSans_400Regular",
          fontSize: 10.5,
          lineHeight: 14,
          color: themeForeground("#77758B"),
        }}
      >
        {label}
      </Text>
    </View>
  );
}

function HomeActionCard({
  title,
  subtitle,
  icon,
  background,
  iconBackground,
  iconColor = "#74328F",
  onPress,
}: {
  title: string;
  subtitle: string;
  icon: string;
  background: string;
  iconBackground: string;
  iconColor?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minWidth: 0,
        minHeight: 122,
        borderRadius: 21,
        backgroundColor: themeBackground(background),
        paddingHorizontal: 9,
        paddingVertical: 11,
        gap: 8,
        borderWidth: 1,
        borderColor: themeBorder("#EEE7F0"),
        opacity: pressed ? 0.76 : 1,
        transform: [{ scale: pressed ? 0.965 : 1 }],
      })}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 15,
          backgroundColor: themeIconSurface(iconBackground),
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={22} color={themeForeground(iconColor)} />
      </View>
      <View style={{ gap: 2 }}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            fontFamily: "DMSans_600SemiBold",
            fontSize: 12.5,
            lineHeight: 17,
            color: themeForeground("#18163C"),
          }}
        >
          {title}
        </Text>
        <Text
          numberOfLines={2}
          style={{
            fontFamily: "DMSans_400Regular",
            fontSize: 10,
            lineHeight: 13,
            color: themeForeground("#77758B"),
          }}
        >
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

function ToolkitWave({ tint = "#F4ECFB" }: { tint?: string }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        right: -26,
        bottom: -30,
        width: 190,
        height: 118,
        opacity: 0.72,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 190 118">
        <Path
          d="M8 118 C54 86 72 36 190 10 L190 118 Z"
          fill={tint}
          opacity="0.75"
        />
        <Path
          d="M54 118 C99 91 113 66 190 48 L190 118 Z"
          fill={themeTint("#FBF8FE")}
          opacity="0.88"
        />
      </Svg>
    </View>
  );
}

function EmergencySwoosh() {
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", right: -20, bottom: -30, width: 200, height: 90 }}
    >
      <Svg width={200} height={90} viewBox="0 0 200 90">
        <Path
          d="M0 90 C60 60 120 20 200 10"
          stroke={themeTint("#F8DFE5")}
          strokeWidth={30}
          fill="none"
        />
      </Svg>
    </View>
  );
}

function ToolkitHeroGraphic() {
  return (
    <View style={{ width: 132, height: 124 }}>
      <View
        style={{
          position: "absolute",
          right: 4,
          top: 0,
          width: 84,
          height: 84,
          borderRadius: 42,
          backgroundColor: themeBackground("#EDE3F8"),
        }}
      />
      <View
        style={{
          position: "absolute",
          left: 0,
          top: 56,
          width: 62,
          height: 62,
          borderRadius: 31,
          backgroundColor: themeBackground("#FBEAEE"),
        }}
      />
      <View
        style={{
          position: "absolute",
          right: 0,
          top: 22,
          width: 92,
          height: 92,
          borderRadius: 46,
          borderWidth: 2,
          borderStyle: "dotted",
          borderColor: themeBorder("#B99BE0"),
        }}
      />
      <HomeFloat distance={4} duration={2500}>
        <View
          style={{
            position: "absolute",
            left: 32,
            top: 18,
            width: 64,
            height: 64,
            borderRadius: 18,
            backgroundColor: themeBackground("#F6F1FD"),
            borderWidth: 1,
            borderColor: themeBorder("#FFFFFF"),
            alignItems: "center",
            justifyContent: "center",
            transform: [{ rotate: "-9deg" }],
            shadowColor: themeShadow("#6B2D8F"),
            shadowOpacity: 0.16,
            shadowRadius: 22,
            shadowOffset: { width: 0, height: 10 },
            elevation: 3,
          }}
        >
          <View style={{ marginTop: 6 }}>
            <Icon name="heart-outline" size={32} color={themeForeground("#7B3FA6")} />
          </View>
          <View
            style={{
              position: "absolute",
              top: 7,
              right: 11,
              width: 3,
              height: 11,
              borderRadius: 2,
              backgroundColor: themeBackground("#9B5CC4"),
            }}
          />
          <View
            style={{
              position: "absolute",
              top: 9,
              right: 4,
              width: 10,
              height: 3,
              borderRadius: 2,
              backgroundColor: themeBackground("#9B5CC4"),
            }}
          />
        </View>
      </HomeFloat>
    </View>
  );
}

function QuickCard({
  title,
  subtitle,
  icon,
  onPress,
}: {
  title: string;
  subtitle: string;
  icon: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 130,
        borderRadius: 24,
        overflow: "hidden",
        padding: 16,
        backgroundColor: themeBackground("#FFFFFF"),
        borderWidth: 1,
        borderColor: themeBorder("#EDE6F1"),
        shadowColor: themeShadow("#43324E"),
        shadowOpacity: 0.035,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 7 },
        elevation: 2,
        opacity: pressed ? 0.76 : 1,
        transform: [{ scale: pressed ? 0.985 : 1 }],
      })}
    >
      <ToolkitWave />
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 18,
          backgroundColor: themeBackground("#F4ECFB"),
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={27} color={themeForeground("#8233A6")} />
      </View>

      <View style={{ marginTop: 18, gap: 4 }}>
        <Text
          style={{
            fontFamily: "DMSans_700Bold",
            fontSize: 17,
            color: themeForeground("#15153D"),
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            fontFamily: "DMSans_400Regular",
            fontSize: 13,
            lineHeight: 18,
            color: themeForeground("#817B91"),
          }}
        >
          {subtitle}
        </Text>
      </View>

      <View
        style={{
          position: "absolute",
          right: 15,
          bottom: 17,
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: themeBackground("#F3EBFA"),
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="chevron-forward" color={themeForeground("#7F2FA1")} size={18} />
      </View>
    </Pressable>
  );
}

type ToolItem = {
  /** The saved key for pinned and recent tools. Show `label` when there is one. */
  title: string;
  label?: string;
  /** Heading above the first tool of each part of a long list. */
  section?: string;
  /** The tool whose page opens this one, so the list leaves it out. */
  inside?: string;
  subtitle: string;
  icon: string;
  keywords?: string;
  onPress: () => void;
};

function ToolItemRow({
  item,
  pinned,
  onOpen,
  onTogglePin,
}: {
  item: ToolItem;
  pinned: boolean;
  onOpen: (item: ToolItem) => void;
  onTogglePin: (title: string) => void;
}) {
  return (
    <View
      style={{
        minHeight: 104,
        borderRadius: 24,
        overflow: "hidden",
        backgroundColor: themeBackground("#FFFFFF"),
        borderWidth: 1,
        borderColor: themeBorder("#ECE6F0"),
        flexDirection: "row",
        alignItems: "stretch",
        shadowColor: themeShadow("#44334E"),
        shadowOpacity: 0.035,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 7 },
        elevation: 2,
      }}
    >
      <ToolkitWave tint={themeTint("#F7F0FD")} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${careToolName(item)}. ${item.subtitle}`}
        onPress={() => onOpen(item)}
        style={({ pressed }) => ({
          flex: 1,
          paddingHorizontal: 14,
          paddingVertical: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          opacity: pressed ? 0.72 : 1,
        })}
      >
        <View
          style={{
            width: 54,
            height: 54,
            borderRadius: 18,
            backgroundColor: themeBackground("#F3EAFB"),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={item.icon} size={27} color={themeForeground("#8233A6")} />
        </View>

        <View style={{ flex: 1, gap: 5 }}>
          <Text
            style={{
              fontFamily: "DMSans_700Bold",
              fontSize: 15.5,
              lineHeight: 20,
              color: themeForeground("#15153D"),
            }}
          >
            {careToolName(item)}
          </Text>
          <Text
            style={{
              fontFamily: "DMSans_400Regular",
              fontSize: 12.5,
              lineHeight: 18,
              color: themeForeground("#7E788F"),
            }}
          >
            {item.subtitle}
          </Text>
          {item.inside && (
            <Text
              style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 12,
                lineHeight: 17,
                color: themeForeground("#7F2FA1"),
              }}
            >
              Also inside {item.inside}
            </Text>
          )}
        </View>

        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: themeBackground("#F4ECFB"),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="chevron-forward" color={themeForeground("#7F2FA1")} size={18} />
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={pinned ? `Unpin ${careToolName(item)}` : `Pin ${careToolName(item)}`}
        accessibilityState={{ selected: pinned }}
        onPress={() => onTogglePin(item.title)}
        style={({ pressed }) => ({
          width: 55,
          borderLeftWidth: 1,
          borderLeftColor: themeBorder("#EEE8F1"),
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: pinned ? themeSurface("#FBF7FD") : "transparent",
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon
          name={pinned ? "star" : "star-outline"}
          color={pinned ? themeForeground("#8D3CAA") : themeForeground("#7D7B95")}
          size={25}
        />
      </Pressable>
    </View>
  );
}

type ToolCategory = {
  title: string;
  /** Short line on the category card. */
  blurb: string;
  /** Fuller description, also used by search. */
  subtitle: string;
  tone: CareCategoryTone;
  /** Tiles suit a category with short names, so all of it fits on one screen. */
  layout?: "tiles";
  items: ToolItem[];
};

function ToolTile({
  item,
  width,
  pinned,
  onOpen,
  onTogglePin,
}: {
  item: ToolItem;
  width: number;
  pinned: boolean;
  onOpen: (item: ToolItem) => void;
  onTogglePin: (title: string) => void;
}) {
  return (
    <View
      style={{
        width,
        borderRadius: 24,
        overflow: "hidden",
        backgroundColor: themeBackground("#FFFFFF"),
        borderWidth: 1,
        borderColor: themeBorder("#ECE6F0"),
        shadowColor: themeShadow("#44334E"),
        shadowOpacity: 0.035,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 7 },
        elevation: 2,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${careToolName(item)}. ${item.subtitle}`}
        onPress={() => onOpen(item)}
        style={({ pressed }) => ({
          flex: 1,
          minHeight: 112,
          padding: 13,
          gap: 8,
          opacity: pressed ? 0.72 : 1,
        })}
      >
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 14,
            backgroundColor: themeBackground("#F3EAFB"),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={item.icon} size={23} color={themeForeground("#8233A6")} />
        </View>
        <View style={{ gap: 3 }}>
          <Text
            style={{
              fontFamily: "DMSans_700Bold",
              fontSize: 16,
              lineHeight: 21,
              color: themeForeground("#15153D"),
            }}
          >
            {careToolName(item)}
          </Text>
          <Text
            style={{
              fontFamily: "DMSans_400Regular",
              fontSize: 12.5,
              lineHeight: 17,
              color: themeForeground("#6F6884"),
            }}
          >
            {item.subtitle}
          </Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={pinned ? `Unpin ${careToolName(item)}` : `Pin ${careToolName(item)}`}
        accessibilityState={{ selected: pinned }}
        onPress={() => onTogglePin(item.title)}
        style={({ pressed }) => ({
          position: "absolute",
          top: 6,
          right: 6,
          width: 46,
          height: 46,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon
          name={pinned ? "star" : "star-outline"}
          color={pinned ? themeForeground("#8D3CAA") : themeForeground("#7D7B95")}
          size={21}
        />
      </Pressable>
    </View>
  );
}

function ToolGroup({
  group,
  preferences,
  onBack,
  onSearch,
  onOpenTool,
  onTogglePin,
}: {
  group: ToolCategory;
  preferences: ToolPreferences;
  onBack: () => void;
  onSearch: () => void;
  onOpenTool: (item: ToolItem) => void;
  onTogglePin: (title: string) => void;
}) {
  const { fontScale } = useWindowDimensions();
  const [listWidth, setListWidth] = useState(0);
  const listed = group.items.filter((item) => !item.inside);
  // Large text or a very narrow screen goes back to one tool per line.
  const tiles = group.layout === "tiles" && fontScale <= 1.2 && listWidth >= 280;
  const tileWidth = Math.floor((listWidth - 10) / 2);
  return (
    <Fade>
      <View style={{ gap: 18 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Care Tools"
          onPress={onBack}
          style={({ pressed }) => ({
            alignSelf: "flex-start",
            minHeight: 44,
            paddingRight: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Icon name="chevron-back" size={22} color={themeForeground("#6B2D8F")} />
          <Text
            style={{
              fontFamily: "DMSans_600SemiBold",
              fontSize: 15,
              color: themeForeground("#6B2D8F"),
            }}
          >
            Care Tools
          </Text>
        </Pressable>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <CareCategoryIcon tone={group.tone} filled />
          <View style={{ flex: 1, gap: 3 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontFamily: "DMSans_700Bold",
                fontSize: 27,
                lineHeight: 33,
                letterSpacing: -0.5,
                color: themeForeground("#17153D"),
              }}
            >
              {group.title}
            </Text>
            <Text
              style={{
                fontFamily: "DMSans_400Regular",
                fontSize: 14,
                lineHeight: 20,
                color: themeForeground("#6F6884"),
              }}
            >
              {toolCountLabel(listed.length)} · {group.blurb}
            </Text>
          </View>
        </View>

        <View
          onLayout={(event) => setListWidth(event.nativeEvent.layout.width)}
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}
        >
          {listed.map((item, index) => {
            const tool = {
              item,
              pinned: preferences.pinned.includes(item.title),
              onOpen: onOpenTool,
              onTogglePin,
            };
            return (
              <React.Fragment key={item.title}>
                {item.section && item.section !== listed[index - 1]?.section && (
                  <Text
                    accessibilityRole="header"
                    style={[S.h2, { width: "100%", fontSize: 18, marginTop: index ? 8 : 0 }]}
                  >
                    {item.section}
                  </Text>
                )}
                {tiles ? (
                  <ToolTile {...tool} width={tileWidth} />
                ) : (
                  <View style={{ width: "100%" }}>
                    <ToolItemRow {...tool} />
                  </View>
                )}
              </React.Fragment>
            );
          })}
        </View>

        {listed.length < group.items.length && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Looking for something else? Search all care tools"
            onPress={onSearch}
            style={({ pressed }) => ({
              minHeight: 48,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Icon name="search-outline" size={18} color={themeForeground("#7F2FA1")} />
            <Text
              style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 14,
                color: themeForeground("#7F2FA1"),
              }}
            >
              Looking for something else?
            </Text>
          </Pressable>
        )}
      </View>
    </Fade>
  );
}

export function ToolkitScreen() {
  const n = useNav();
  const tabNavigation = useNavigation<BottomTabNavigationProp<Tabs>>();
  const { width, fontScale } = useWindowDimensions();
  const contentWidth = Math.min(440, Math.max(0, width - 40));
  const showHeroGraphic = contentWidth >= 320 && fontScale <= 1.15;
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  // Set when a category sends someone here to search, so they can type at once.
  const [focusSearch, setFocusSearch] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [scope, setScope] = useState<CareToolScope>("all");
  const [sort, setSort] = useState<CareToolSort>("relevance");
  const [preferences, setPreferences] = useState<ToolPreferences>({
    pinned: [],
    recent: [],
    usage: {},
  });

  useEffect(() => {
    let active = true;
    loadToolPreferences().then((saved) => {
      if (active) setPreferences(saved);
    });
    return () => {
      active = false;
    };
  }, []);

  // Tapping the Care tab always leads back to the four categories.
  useEffect(
    () => tabNavigation.addListener("tabPress", () => setOpenCategory(null)),
    [tabNavigation],
  );

  // Android's back button closes an open category before leaving the tab.
  useFocusEffect(
    useCallback(() => {
      if (!openCategory || Platform.OS !== "android") return;
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        setOpenCategory(null);
        return true;
      });
      return () => subscription.remove();
    }, [openCategory]),
  );

  const groups: ToolCategory[] = [
    {
      title: "Daily care",
      blurb: "Check-ins, observations, trends",
      subtitle: "Check-ins, observations, summaries, and trends",
      tone: "daily",
      items: [
        {
          title: "Vitals",
          subtitle: "Blood pressure, pulse, and temperature",
          icon: "pulse-outline",
          keywords: "health check in blood pressure temperature",
          onPress: () => n.navigate("Tracker", { kind: "Vitals" }),
        },
        {
          title: "Blood sugar",
          subtitle: "Record a reading and its context",
          icon: "water-outline",
          keywords: "glucose diabetes health check in",
          onPress: () => n.navigate("Tracker", { kind: "Blood sugar" }),
        },
        {
          title: "CHF symptoms",
          subtitle: "Weight, breathing, and swelling",
          icon: "heart-outline",
          keywords: "heart failure breathing swelling weight",
          onPress: () => n.navigate("Tracker", { kind: "CHF symptoms" }),
        },
        {
          title: "Behavior & delirium monitoring",
          subtitle: "Notice changes from their usual self",
          icon: "flower-outline",
          keywords: "memory behavior confusion delirium",
          onPress: () => n.navigate("Tracker", { kind: "Behavior & memory" }),
        },
        {
          title: "Red-flag symptoms",
          subtitle: "Keep a record after seeking help",
          icon: "flag-outline",
          keywords: "warning red flag symptoms urgent",
          onPress: () => n.navigate("Tracker", { kind: "Red-flag symptoms" }),
        },
        {
          title: "Care summary",
          subtitle: "Observations, medicines, and visit questions",
          icon: "document-text-outline",
          keywords: "summary overview records",
          onPress: () => n.navigate("Summary"),
        },
        {
          title: "Care timeline & insights",
          subtitle: "Visual trends and recent care activity",
          icon: "analytics-outline",
          keywords: "timeline trends charts insights history",
          onPress: () => n.navigate("Insights"),
        },
      ],
    },
    {
      title: "Plan & prepare",
      blurb: "Routines, medicines, appointments",
      subtitle: "Routines, medicines, appointments, contacts, and emergency information",
      tone: "plan",
      items: [
        {
          title: "Daily care plan & routines",
          subtitle: "Meals, medications, mobility, hygiene, monitoring, and everyday care",
          icon: "list-outline",
          keywords: "routine daily plan meals mobility hygiene",
          onPress: () => n.navigate("CarePlan"),
        },
        {
          title: "Medication management",
          subtitle: "Medication list, PRN records, refills, and reconciliation",
          icon: "medical-outline",
          keywords: "medicine medication refill prn dose",
          onPress: () => n.navigate("Medications"),
        },
        {
          title: "Appointment prep",
          subtitle: "Bring your questions and observations",
          icon: "calendar-outline",
          keywords: "visit doctor appointment questions",
          onPress: () => n.navigate("Appointments"),
        },
        {
          title: "Doctor Visit Companion",
          subtitle: "Prepare questions, capture notes, review the recap, and share it",
          icon: "medkit-outline",
          keywords: "doctor visit companion transcript summary questions appointment recap",
          onPress: () => n.navigate("DoctorVisitCompanion"),
        },
        {
          title: "Care contacts & providers",
          subtitle: "Keep the people and organizations around this care profile together",
          icon: "call-outline",
          keywords: "doctor provider pharmacy insurance phone contacts",
          onPress: () => n.navigate("CareContacts"),
        },
        {
          title: "Emergency Information Center",
          subtitle: "Quick contacts, key records, medication reconciliation, and preparedness",
          icon: "alert-circle-outline",
          keywords: "emergency urgent warning safety",
          onPress: () => n.navigate("Emergency"),
        },
      ],
    },
    {
      title: "Care team",
      blurb: "People, shifts and messages",
      subtitle: "People, shifts, tasks, schedule, messages and handoffs",
      tone: "team",
      layout: "tiles",
      items: [
        {
          title: "Today & caregiver shift board",
          label: "Today’s shifts",
          section: "Today",
          subtitle: "Who is here today",
          icon: "sunny-outline",
          keywords: "today shift board handoff caregiver",
          onPress: () => n.navigate("CareShiftBoard"),
        },
        {
          title: "On-shift caregiver mode",
          label: "My shift",
          section: "Today",
          subtitle: "Start and finish",
          icon: "person-outline",
          keywords: "shift caregiver work takeover closeout",
          onPress: () => n.navigate("OnShiftCaregiver"),
        },
        {
          title: "Care tasks & shared care plan",
          label: "Care tasks",
          section: "Today",
          subtitle: "What needs doing",
          icon: "checkbox-outline",
          keywords: "tasks assign responsibilities follow up",
          onPress: () => n.navigate("CareTasks"),
        },
        {
          title: "Family care calendar & agenda",
          label: "Care calendar",
          section: "Today",
          subtitle: "Visits and reminders",
          icon: "calendar-outline",
          keywords: "calendar agenda day week reminder",
          onPress: () => n.navigate("CareCalendar"),
        },
        {
          title: "Caregiver availability & schedule",
          label: "Schedule",
          section: "Plan and talk",
          subtitle: "Plan and ask for help",
          icon: "time-outline",
          keywords: "availability schedule shifts swap attendance",
          onPress: () => n.navigate("CareSchedule"),
        },
        {
          title: "Care team & sharing",
          label: "Care team",
          section: "Plan and talk",
          subtitle: "Who can help",
          icon: "people-outline",
          keywords: "family invite access roles team share",
          onPress: () => n.navigate("CareTeam"),
        },
        {
          title: "Care Team Chat",
          label: "Team chat",
          section: "Plan and talk",
          subtitle: "Message each other",
          icon: "chatbubbles-outline",
          keywords: "chat message caregiver family group private conversation",
          onPress: () => n.navigate("CareTeamChat"),
        },
        {
          title: "Family communication center",
          label: "Family updates",
          section: "Plan and talk",
          subtitle: "News and call notes",
          icon: "heart-outline",
          keywords: "family communication updates acknowledgement",
          onPress: () => n.navigate("FamilyCommunication"),
        },
        // Each of these opens from the tool named in `inside`.
        {
          title: "Live care team & continuity",
          label: "Who is here now",
          inside: "Today’s shifts",
          subtitle: "And who comes next",
          icon: "git-compare-outline",
          keywords: "continuity current caregiver handoff next shift",
          onPress: () => n.navigate("CareContinuity"),
        },
        {
          title: "Needs coordination",
          label: "Things to sort out",
          inside: "Care calendar",
          subtitle: "Clashes and gaps in the plan",
          icon: "warning-outline",
          keywords: "conflicts inbox coordination overlap uncovered",
          onPress: () => n.navigate("CareCoordinationInbox"),
        },
        {
          title: "Recurring care coverage",
          label: "Times that need someone",
          inside: "Schedule",
          subtitle: "When someone must be there",
          icon: "repeat-outline",
          keywords: "recurring coverage requirement schedule",
          onPress: () => n.navigate("CareCoverageRequirements"),
        },
        {
          title: "Weekly coverage approval",
          label: "Weekly plan",
          inside: "Schedule",
          subtitle: "Plan the week and send it to everyone",
          icon: "checkmark-done-outline",
          keywords: "weekly approval publish assignment response deadline",
          onPress: () => n.navigate("WeeklyCoveragePlan"),
        },
        {
          title: "Smart Coverage Planner",
          label: "Find someone",
          inside: "Schedule",
          subtitle: "See who is free when no one is planned",
          icon: "sparkles-outline",
          keywords: "smart planner match caregiver suggestions coverage",
          onPress: () => n.navigate("SmartCoveragePlanner"),
        },
        {
          title: "Open caregiver coverage",
          label: "Ask for help",
          inside: "Schedule",
          subtitle: "Ask the team to take a shift",
          icon: "megaphone-outline",
          keywords: "open coverage uncovered request claim backup",
          onPress: () => n.navigate("CareCoverageRequests"),
        },
        {
          title: "Care coordination analytics",
          label: "How the week went",
          inside: "Schedule",
          subtitle: "Hours, tasks and check-ins",
          icon: "bar-chart-outline",
          keywords: "analytics workload coverage attendance trends",
          onPress: () => n.navigate("CareAnalytics"),
        },
        {
          title: "Provider & insurance communication",
          label: "Calls and messages",
          inside: "Family updates",
          subtitle: "What doctors and insurance told you",
          icon: "document-text-outline",
          keywords: "provider insurance calls messages portal follow up",
          onPress: () => n.navigate("CareCommunicationLog"),
        },
      ],
    },
    {
      title: "Documents",
      blurb: "Records, forms & transitions",
      subtitle: "Records, forms, printable summaries, and care transitions",
      tone: "documents",
      items: [
        {
          title: "Care Document Vault",
          subtitle: "Private discharge papers, care plans, insurance files, and more",
          icon: "folder-open-outline",
          keywords: "documents files discharge insurance papers",
          onPress: () => n.navigate("CareDocuments"),
        },
        {
          title: "Care packet & printable summary",
          subtitle: "Build privacy-controlled visit, handoff, and emergency PDFs",
          icon: "reader-outline",
          keywords: "packet pdf print summary handoff",
          onPress: () => n.navigate("CarePacket"),
        },
        {
          title: "Hospital-to-home transition",
          subtitle: "Discharge plan, equipment, warning signs, and follow-ups",
          icon: "home-outline",
          keywords: "hospital home discharge transition",
          onPress: () => n.navigate("Transition"),
        },
      ],
    },
  ];

  // Index real registered destinations with their category for discovery.
  // No patient data or fabricated search results are included.
  const searchableItems = groups.flatMap((group) =>
    group.items.map((item) => ({
      ...item,
      category: group.title,
      groupSubtitle: group.subtitle,
    })),
  );
  const categoryOptions = groups.map((group) => ({
    title: group.title,
    count: group.items.filter((item) => !item.inside).length,
  }));

  function openTool(item: ToolItem) {
    Keyboard.dismiss();
    const next = withRecordedUse(preferences, item.title);
    setPreferences(next);
    void recordToolUse(preferences, item.title);
    item.onPress();
  }

  function togglePin(title: string) {
    const next = withToggledPin(preferences, title);
    setPreferences(next);
    void togglePinnedTool(preferences, title);
  }

  const normalizedQuery = query.trim();
  const hasActiveResults =
    Boolean(normalizedQuery) || scope !== "all" || sort !== "relevance";
  const matches = findCareTools(searchableItems, normalizedQuery, scope, sort, preferences);
  const activeGroup = groups.find((group) => group.title === openCategory);

  if (activeGroup) {
    return (
      <Page key={activeGroup.title}>
        <ToolGroup
          group={activeGroup}
          preferences={preferences}
          onBack={() => setOpenCategory(null)}
          onSearch={() => {
            setScope("all");
            setSort("relevance");
            setQuery("");
            setFocusSearch(true);
            setOpenCategory(null);
          }}
          onOpenTool={openTool}
          onTogglePin={togglePin}
        />
      </Page>
    );
  }

  return (
    <Page key="directory">
      <View style={{ gap: 22 }}>
        <View style={{ gap: 14 }}>
          <View style={{ paddingTop: 14, paddingBottom: 12 }}>
            {showHeroGraphic && (
              <View
                pointerEvents="none"
                accessible={false}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{ position: "absolute", right: -14, top: -4 }}
              >
                <ToolkitHeroGraphic />
              </View>
            )}
            <Text
              style={[
                S.eyebrow,
                {
                  maxWidth: showHeroGraphic ? "70%" : "100%",
                  color: themeForeground("#6B2D8F"),
                  fontSize: contentWidth < 350 ? 11 : 12.5,
                  letterSpacing: contentWidth < 350 ? 2.4 : 3,
                },
              ]}
            >
              FIND WHAT YOU NEED
            </Text>
            <Text
              accessibilityRole="header"
              style={{
                marginTop: 8,
                maxWidth: showHeroGraphic ? "70%" : "100%",
                fontFamily: "DMSans_700Bold",
                fontSize: contentWidth < 350 ? 34 : 39,
                letterSpacing: -0.8,
                color: themeForeground("#17153D"),
              }}
            >
              Care Tools
            </Text>
            <Text
              style={{
                marginTop: 8,
                fontFamily: "DMSans_400Regular",
                fontSize: 15,
                lineHeight: 21,
                color: themeForeground("#6F6884"),
              }}
            >
              Quick access to your care features.
            </Text>
          </View>

          <View
            style={{
              minHeight: 60,
              borderRadius: 28,
              borderWidth: 1.5,
              borderColor: searchFocused ? themeForeground("#7B3FA6") : themeBorder("#E4DAEE"),
              backgroundColor: themeBackground("#FFFFFF"),
              flexDirection: "row",
              alignItems: "center",
              paddingLeft: 17,
              shadowColor: themeShadow("#5B3C6B"),
              shadowOpacity: 0.03,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 5 },
              elevation: 1,
            }}
          >
            <Icon name="search-outline" size={24} color={themeForeground("#7F2FA1")} />
            <TextInput
              accessibilityLabel="Search care tools"
              autoFocus={focusSearch}
              placeholder={contentWidth >= 320 && fontScale <= 1.05 ? "Try “medication”, “vitals”…" : "Search care tools"}
              placeholderTextColor={themeForeground("#AAA0B2")}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => Keyboard.dismiss()}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => {
                setSearchFocused(false);
                setFocusSearch(false);
              }}
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 58,
                paddingHorizontal: 13,
                fontFamily: "DMSans_400Regular",
                fontSize: 16,
                color: C.ink,
                // The rounded bar shows focus, so hide the browser's square outline.
                ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {}),
              }}
            />
            {Boolean(query) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear care tool search"
                onPress={() => setQuery("")}
                style={({ pressed }) => ({
                  width: 43,
                  minHeight: 58,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Icon name="close-circle-outline" size={22} color={themeForeground("#897C9B")} />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={filtersOpen ? "Close care tool filters" : "Open care tool filters"}
              accessibilityState={{ expanded: filtersOpen }}
              onPress={() => {
                Keyboard.dismiss();
                setFiltersOpen((value) => !value);
              }}
              style={({ pressed }) => ({
                width: 64,
                minHeight: 58,
                borderLeftWidth: 1,
                borderLeftColor: themeBorder("#EEE6F2"),
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: filtersOpen || scope !== "all" || sort !== "relevance"
                  ? themeSurface("#F5ECFB") : "transparent",
                borderTopRightRadius: 26,
                borderBottomRightRadius: 26,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon name="options-outline" size={24} color={themeForeground("#7F2FA1")} />
              {(scope !== "all" || sort !== "relevance") && (
                <View
                  style={{
                    position: "absolute",
                    right: 10,
                    top: 10,
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: themeBackground("#70338F"),
                  }}
                />
              )}
            </Pressable>
          </View>

          {filtersOpen && (
            <Fade>
              <CareToolFilters
                scope={scope}
                sort={sort}
                categoryOptions={categoryOptions}
                pinnedCount={preferences.pinned.length}
                recentCount={preferences.recent.length}
                onScopeChange={setScope}
                onSortChange={setSort}
                onClose={() => setFiltersOpen(false)}
                onReset={() => {
                  setScope("all");
                  setSort("relevance");
                }}
              />
            </Fade>
          )}

          {!hasActiveResults && (
            <>
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Emergency and warning signs"
              onPress={() => n.navigate("Emergency")}
              style={({ pressed }) => ({
                minHeight: 79,
                borderRadius: 26,
                overflow: "hidden",
                padding: 14,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                backgroundColor: themeBackground("#FCEFF2"),
                borderWidth: 1.5,
                borderColor: themeBorder("#F2CFD8"),
                opacity: pressed ? 0.78 : 1,
              })}
            >
              <EmergencySwoosh />
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: themeBackground("#F8DCE3"),
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="alert-circle-outline" size={28} color={themeForeground("#B5344F")} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text
                  style={{
                    fontFamily: "DMSans_700Bold",
                    fontSize: 15.5,
                    color: themeForeground("#9E2F4A"),
                  }}
                >
                  Emergency & warning signs
                </Text>
                <Text
                  style={{
                    fontFamily: "DMSans_400Regular",
                    fontSize: 13.5,
                    color: themeForeground("#A4566A"),
                  }}
                >
                  Know when to get help
                </Text>
              </View>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: themeBackground("#F8DCE3"),
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="chevron-forward" size={19} color={themeForeground("#B5344F")} />
              </View>
            </Pressable>
          </View>
            </>
          )}

        </View>

        {hasActiveResults ? (
          <View style={{ gap: 12 }}>
            <View style={{ gap: 4, marginTop: 5 }}>
              <Text
                style={{
                  fontFamily: "DMSans_700Bold",
                  fontSize: 23,
                  color: themeForeground("#15153D"),
                }}
              >
                {normalizedQuery ? "Search results" : "Filtered care tools"}
              </Text>
              <Text style={[S.small, { fontSize: 12.5 }]}>
                {matches.length} matching {matches.length === 1 ? "tool" : "tools"}
                {scope.startsWith("category:") ? ` · ${scope.slice("category:".length)}` : ""}
                {scope === "pinned" ? " · Pinned" : scope === "recent" ? " · Recently used" : ""}
              </Text>
            </View>

            {matches.map((item) => (
              <View key={item.title}>
                <ToolItemRow
                  item={item}
                  pinned={preferences.pinned.includes(item.title)}
                  onOpen={openTool}
                  onTogglePin={togglePin}
                />
              </View>
            ))}

            {!matches.length && (
              <View
                style={{
                  borderRadius: 24,
                  padding: 20,
                  backgroundColor: themeBackground("#F7F2FA"),
                  borderWidth: 1,
                  borderColor: themeBorder("#ECE4F1"),
                  gap: 10,
                }}
              >
                <Icon name="search-outline" size={27} color={themeForeground("#70338F")} />
                <Text style={S.h3}>
                  {scope === "pinned" && !normalizedQuery
                    ? "No pinned tools yet."
                    : scope === "recent" && !normalizedQuery
                      ? "No recent tools yet."
                      : "No tools match those options."}
                </Text>
                <Txt>
                  {scope === "pinned" && !normalizedQuery
                    ? "Tap the star beside any tool to pin it here."
                    : scope === "recent" && !normalizedQuery
                      ? "Tools you open will appear here for quick access."
                      : "Try a different phrase or broaden your filters. You can search for medications, appointments, documents, or coverage."}
                </Txt>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search and filters"
                  onPress={() => {
                    setQuery("");
                    setScope("all");
                    setSort("relevance");
                    setFiltersOpen(false);
                  }}
                  style={({ pressed }) => ({
                    alignSelf: "flex-start",
                    minHeight: 44,
                    paddingHorizontal: 17,
                    borderRadius: 18,
                    backgroundColor: themeBackground("#70338F"),
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <Text style={{ fontFamily: "DMSans_600SemiBold", color: themeForeground("#FFFFFF"), fontSize: 13 }}>
                    Show all tools
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : (
          <CareCategoryGrid
            categories={groups.map(({ title, blurb, tone, items }) => ({
              title,
              blurb,
              tone,
              count: items.filter((item) => !item.inside).length,
            }))}
            onOpen={(title) => {
              Keyboard.dismiss();
              setFiltersOpen(false);
              setOpenCategory(title);
            }}
          />
        )}
      </View>
    </Page>
  );
}


function LearnHeroGraphic() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 300 240">
      <Defs>
        <LinearGradient id="learnHalo" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkBackdrop("#F7F1FC", "#3D2D50")} />
          <Stop offset="1" stopColor={artworkBackdrop("#E7D9F5", "#5A4470")} />
        </LinearGradient>
        <LinearGradient id="learnHair" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#51375F")} />
          <Stop offset="1" stopColor={artworkColor("#36263F")} />
        </LinearGradient>
        <LinearGradient id="learnTop" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#8150A2")} />
          <Stop offset="1" stopColor={artworkColor("#64357F")} />
        </LinearGradient>
        <LinearGradient id="learnBook" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#75408F")} />
          <Stop offset="1" stopColor={artworkColor("#4F2967")} />
        </LinearGradient>
      </Defs>

      {/* soft illustration halo */}
      <Circle cx="178" cy="105" r="92" fill="url(#learnHalo)" />

      {/* layered leaves behind the reader */}
      <Ellipse cx="224" cy="50" rx="17" ry="55" fill={artworkColor("#C7AFE3")} transform="rotate(17 224 50)" />
      <Ellipse cx="252" cy="79" rx="14" ry="47" fill={artworkColor("#B89AD8")} transform="rotate(34 252 79)" />
      <Ellipse cx="270" cy="121" rx="14" ry="43" fill={artworkColor("#D7C6EB")} transform="rotate(51 270 121)" />
      <Ellipse cx="197" cy="37" rx="12" ry="37" fill={artworkColor("#DCCEF0")} transform="rotate(-10 197 37)" />

      {/* shoulders / cardigan */}
      <Path
        d="M119 194 C126 151 153 127 191 127 C228 127 255 153 261 196 L261 222 L113 222 C113 211 115 202 119 194 Z"
        fill={artworkColor("#FFF9F6")}
      />
      <Path
        d="M119 185 C132 161 147 149 162 145 L174 219 L108 219 C107 205 110 193 119 185 Z"
        fill="url(#learnTop)"
      />
      <Path
        d="M218 145 C237 151 250 166 260 188 L266 219 L207 219 L208 161 Z"
        fill={artworkColor("#F5ECE7")}
      />

      {/* hair mass */}
      <Path
        d="M126 92 C126 46 154 22 194 22 C233 22 259 49 257 89 C256 111 248 127 234 141 L146 141 C132 124 126 109 126 92 Z"
        fill="url(#learnHair)"
      />

      {/* face and neck */}
      <Rect x="181" y="119" width="24" height="25" rx="10" fill={artworkColor("#EDC0AC")} />
      <Circle cx="193" cy="84" r="38" fill={artworkColor("#F0C8B5")} />
      <Path
        d="M158 72 C168 43 198 36 223 47 C239 54 248 67 249 83 C239 70 226 63 208 62 C188 61 172 66 158 72 Z"
        fill="url(#learnHair)"
      />
      <Path d="M164 58 C151 72 150 95 156 113 C143 102 139 84 145 69 C149 59 155 52 164 47 Z" fill={artworkColor("#4B3255")} />

      {/* face details */}
      <Circle cx="181" cy="84" r="2.6" fill={artworkColor("#74505A")} />
      <Circle cx="206" cy="84" r="2.6" fill={artworkColor("#74505A")} />
      <Path d="M184 101 C190 106 198 106 204 101" stroke={artworkColor("#C77976")} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <Path d="M181 75 C176 73 172 73 168 75" stroke={artworkColor("#B07C76")} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <Path d="M207 75 C212 73 216 73 220 75" stroke={artworkColor("#B07C76")} strokeWidth="1.8" strokeLinecap="round" fill="none" />

      {/* open book */}
      <Path
        d="M101 166 C126 154 151 156 177 170 L171 222 C146 208 124 206 99 215 Z"
        fill={artworkColor("#7A45A0")}
      />
      <Path
        d="M177 170 C200 156 225 154 250 166 L252 215 C228 206 204 208 171 222 Z"
        fill="url(#learnBook)"
      />
      <Path d="M177 171 L171 222" stroke={artworkColor("#A983BC")} strokeWidth="2" />
      <Path d="M112 173 C131 167 148 169 165 178" stroke={artworkColor("#AA7CC0")} strokeWidth="3" strokeLinecap="round" fill="none" />
      <Path d="M113 184 C131 180 146 181 160 187" stroke={artworkColor("#AA7CC0")} strokeWidth="2.4" strokeLinecap="round" fill="none" />

      {/* hands */}
      <Ellipse cx="126" cy="161" rx="14" ry="22" fill={artworkColor("#F0C8B5")} transform="rotate(-19 126 161)" />
      <Ellipse cx="228" cy="154" rx="14" ry="23" fill={artworkColor("#F0C8B5")} transform="rotate(10 228 154)" />

      {/* mug */}
      <Rect x="234" y="121" width="42" height="43" rx="10" fill={artworkColor("#FFFFFF")} stroke={artworkColor("#E8DDEB")} strokeWidth="3" />
      <Path d="M275 132 C287 131 291 151 278 154" stroke={artworkColor("#D9CCE0")} strokeWidth="4" fill="none" strokeLinecap="round" />
      <Path d="M241 128 C249 124 260 124 269 128" stroke={artworkColor("#F4EDF6")} strokeWidth="3" strokeLinecap="round" />
    </Svg>
  );
}

function LearnFeaturedGraphic() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 190 178">
      <Defs>
        <LinearGradient id="featuredPaper" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#FFFFFF")} />
          <Stop offset="1" stopColor={artworkColor("#F8F4FB")} />
        </LinearGradient>
        <LinearGradient id="featuredLeaf" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#D7C3EB")} />
          <Stop offset="1" stopColor={artworkColor("#B495D4")} />
        </LinearGradient>
      </Defs>

      <Circle cx="126" cy="90" r="65" fill={artworkColor("#EDE0F7")} />
      <Ellipse cx="47" cy="121" rx="19" ry="61" fill="url(#featuredLeaf)" transform="rotate(28 47 121)" />
      <Ellipse cx="76" cy="116" rx="15" ry="50" fill={artworkColor("#D2BDE7")} transform="rotate(-8 76 116)" />
      <Ellipse cx="160" cy="105" rx="18" ry="57" fill={artworkColor("#D9C9EC")} transform="rotate(24 160 105)" />

      {/* rear paper */}
      <G transform="translate(76 30) rotate(10 50 62)">
        <Rect x="18" y="11" width="93" height="122" rx="15" fill={artworkColor("#DCCFE8")} opacity="0.85" />
      </G>

      {/* front resource card */}
      <G transform="translate(63 22) rotate(8 50 62)">
        <Rect x="0" y="0" width="101" height="127" rx="15" fill="url(#featuredPaper)" />
        <Circle cx="50" cy="34" r="21" fill={artworkColor("#E7D6F2")} />
        <Path
          d="M50 47 C35 36 33 27 41 23 C47 20 50 25 50 25 C50 25 53 20 59 23 C67 27 65 36 50 47 Z"
          fill={artworkColor("#9D6FB8")}
        />
        <Rect x="22" y="68" width="58" height="7" rx="3.5" fill={artworkColor("#D6C2E5")} />
        <Rect x="22" y="84" width="66" height="7" rx="3.5" fill={artworkColor("#D6C2E5")} />
        <Rect x="22" y="100" width="51" height="7" rx="3.5" fill={artworkColor("#D6C2E5")} />
      </G>

      {/* small sparkle */}
      <Path d="M156 26 L160 36 L170 40 L160 44 L156 54 L152 44 L142 40 L152 36 Z" fill={artworkColor("#B489CC")} opacity="0.75" />
    </Svg>
  );
}

function LearnGuideGraphic({ kind }: { kind: "medication" | "symptoms" }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 180 100">
      <Circle cx="28" cy="91" r="42" fill={artworkColor("#DCC8ED")} />
      <Circle cx="160" cy="13" r="42" fill={artworkColor("#F7E9EB")} />
      {kind === "medication" ? (
        <>
          <Ellipse cx="74" cy="67" rx="13" ry="38" fill={artworkColor("#A283B6")} transform="rotate(38 74 67)" />
          <Rect x="82" y="18" width="43" height="65" rx="8" fill={artworkColor("#C97836")} />
          <Rect x="86" y="26" width="35" height="17" rx="4" fill={artworkColor("#FFFFFF")} />
          <Rect x="90" y="12" width="27" height="10" rx="4" fill={artworkColor("#EAE2E5")} />
          <Ellipse cx="126" cy="77" rx="11" ry="5" fill={artworkColor("#FFFDFD")} stroke={artworkColor("#D8CADF")} strokeWidth="1.5" transform="rotate(-10 126 77)" />
          <Ellipse cx="146" cy="70" rx="11" ry="5" fill={artworkColor("#FFFDFD")} stroke={artworkColor("#D8CADF")} strokeWidth="1.5" transform="rotate(17 146 70)" />
        </>
      ) : (
        <>
          <Path d="M91 15c28 0 47 20 47 46 0 11-4 21-10 29H78c-10-9-16-22-16-36 0-22 9-39 29-39Z" fill={artworkColor("#8A6AA0")} />
          <Path d="M79 36c-12 14-17 25-17 43 0 12 4 20 12 29h35v-14c-10-8-15-16-15-28 0-12 4-22 12-30H79Z" fill={artworkColor("#7A5C91")} />
          <Circle cx="111" cy="45" r="17" fill={artworkColor("#F1DFF4")} />
          <Path d="M111 54c-11-8-13-14-6-17 4-2 6 2 6 2s2-4 6-2c7 3 5 9-6 17Z" fill={artworkColor("#6E3D82")} />
          <Line x1="145" y1="29" x2="154" y2="20" stroke={artworkColor("#B58BC6")} strokeWidth="3" strokeLinecap="round" />
          <Line x1="150" y1="43" x2="162" y2="41" stroke={artworkColor("#B58BC6")} strokeWidth="3" strokeLinecap="round" />
          <Line x1="141" y1="17" x2="145" y2="6" stroke={artworkColor("#B58BC6")} strokeWidth="3" strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}

/** Learn, first step: choose one area. Search, saved guides and other topics each open on their own. */
export function LibraryScreen() {
  const n = useNav();
  const { state } = useCare();
  const [mode, setMode] = useState<"browse" | "search" | "saved">("browse");
  const progress = useLearnProgress();
  const place = latestPlace(progress.places);
  const [guides, setGuides] = useState<ClinicalContentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function refresh() {
    setLoading(true);
    setMessage("");
    try {
      setGuides(await loadPublishedGuides());
    } catch (error) {
      setGuides([]);
      setMessage(error instanceof Error ? error.message : "We could not load the published resource library.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void refresh(); }, []);

  const firstName = (state.name.trim() || "Caregiver").split(/\s+/)[0];
  const searchIndex = React.useMemo(() => learnSearchIndex(guides, conditionTopics), [guides]);
  const saved = guides.filter((guide) => state.saved.includes(guide.id));
  const conditions = saved.filter((g) => g.category === "Condition guide").sort((a, b) => a.title.localeCompare(b.title));
  const popular = saved.filter((g) => g.category !== "Condition guide");

  function openResult(item: LearnSearchItem) {
    if (item.kind === "topic") n.navigate("LearnMore", { topic: item.id });
    else if (item.kind === "specialist") n.navigate("Specialist", { index: Number(item.id) });
    else n.navigate("Guide", { id: item.id });
  }

  function openArea(category: LearnCategoryMeta) {
    const options = areaConditions(guides, conditionTopics, category);
    // Asking someone to choose from a single condition would only add a step.
    if (options.length === 1) n.navigate("Guide", { id: options[0].id });
    else n.navigate("LearnCategory", { focus: category.id });
  }

  function guideTile(guide: { id: string; title: string; icon: string; readTime?: string }) {
    return (
      <Pressable key={guide.id} accessibilityRole="button" accessibilityLabel={"Open " + guide.title}
        onPress={() => n.navigate("Guide", { id: guide.id })}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingVertical: 8, opacity: pressed ? 0.65 : 1 })}>
        <ConditionArtwork id={guide.id} title={guide.title} icon={guide.icon} size={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={S.h3}>{guide.title}</Text>
          {!!guide.readTime && <Text style={S.small}>{guide.readTime}</Text>}
        </View>
        <Icon name={state.saved.includes(guide.id) ? "bookmark" : "chevron-forward"} size={18} />
      </Pressable>
    );
  }

  const roundButton = (icon: string, label: string, onPress: () => void, badge = 0) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: themeBorder("#EEE8F0"),
        backgroundColor: themeBackground(C.white), alignItems: "center", justifyContent: "center", opacity: pressed ? 0.75 : 1 })}>
      <Icon name={icon} size={19} color={C.ink} />
      {badge > 0 && <View style={{ position: "absolute", top: -3, right: -3, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9,
        backgroundColor: themeAction("#C34A67"), alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 10, color: themeForeground("#FFFFFF") }}>{badge}</Text>
      </View>}
    </Pressable>
  );

  const tile = (key: string, title: string, label: string, tint: string, art: React.ReactNode, onPress: () => void) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({ width: "47%", flexGrow: 1, minHeight: 150, borderRadius: 28, padding: 12, gap: 8, alignItems: "center", justifyContent: "center",
        backgroundColor: themeSurface(tint), opacity: pressed ? 0.75 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      {art}
      <Text style={[S.h3, { fontSize: 17 }]}>{title}</Text>
    </Pressable>
  );

  if (mode === "search") return (
    <LearnSearch index={searchIndex} savedIds={state.saved} loading={loading} message={message}
      onRetry={() => void refresh()} onOpen={openResult} onEmergency={() => n.navigate("Emergency")}
      onAssistant={(question) => n.navigate("Assistant", { learningPrompt: question })} onClose={() => setMode("browse")} />
  );

  return (
    <Page>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}><Brand height={40} /></View>
        {mode === "browse" ? <>
          {roundButton("search-outline", "Search Learn", () => setMode("search"))}
          {roundButton("bookmark-outline", "Saved guides, " + state.saved.length, () => setMode("saved"), state.saved.length)}
        </> : roundButton("close", "Close saved guides", () => setMode("browse"))}
      </View>

      {mode === "browse" && <>
        <View style={{ gap: 4 }}>
          <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 32, lineHeight: 39, color: C.ink }}>
            Hello, <Text style={{ fontStyle: "italic", color: themeForeground("#C34A67") }}>{firstName}</Text>
          </Text>
          <Text style={[S.body, { fontSize: 16 }]}>What would you like to focus on today?</Text>
        </View>
        {!!place && <ContinueLearning place={place} onContinue={() => n.navigate("Guide", { id: place.id, step: place.step })}
          onDismiss={() => progress.update(places => forgetPlace(places, place.id))} />}
        <TutorEntry onPress={() => n.navigate("Assistant", { learningPrompt: "Choose a topic" })} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {learnCategories.map(category => tile(category.id, category.short, "Learn about " + category.title, category.tint,
            <ConditionArtwork id={category.artworkKey} title={category.title} size={92} bare />, () => openArea(category)))}
          {tile("more", "More topics", "More topics: everyday care, specialists and visit support", "#F4F1F6",
            <View style={{ width: 92, height: 92, alignItems: "center", justifyContent: "center" }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: themeBackground(C.white), alignItems: "center", justifyContent: "center" }}>
                <Icon name="grid-outline" size={26} />
              </View>
            </View>, () => n.navigate("LearnMore"))}
        </View>
      </>}

      {mode === "saved" && <>
        <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 30, lineHeight: 37, color: C.ink }}>Saved guides</Text>
        {Boolean(message) && <Card style={{ backgroundColor: themeSurface(C.redBg) }}>
          <Text accessibilityRole="alert" style={S.body}>{message}</Text>
          <Button title="Try again" secondary onPress={() => void refresh()} />
        </Card>}
        {loading ? <Txt>Loading trusted guides…</Txt> : <View>
          {conditions.map(guideTile)}
          {popular.map((guide) => guideTile(guide))}
          {!message && !saved.length && <Card>
            <Text style={S.h3}>No saved guides yet</Text>
            <Txt>Save a guide while you read it and it will appear here.</Txt>
          </Card>}
        </View>}
      </>}
    </Page>
  );
}

type SupportMood = "drained" | "low" | "okay" | "good" | "great";

export function SupportScreen() {
  const n = useNav();
  const { state } = useCare();
  const { url: photo } = useProfileAvatar();
  // Kept on this screen only: the check-in is never saved or sent.
  const [mood, setMood] = useState<SupportMood>("okay");
  const name = state.name.trim() || "Caregiver";

  const moods = [
    { id: "drained" as const, label: "Drained", fill: "#D9C6EA", ink: "#18163C", mouth: "M9 16.2c1.8-1.8 4.2-1.8 6 0",
      reply: "That sounds heavy. You don’t have to carry today by yourself." },
    { id: "low" as const, label: "Low", fill: "#ECE0F5", ink: "#18163C", mouth: "M9.5 15.6c1.5-.9 3.5-.9 5 0",
      reply: "Low days happen. Talking it through can help." },
    { id: "okay" as const, label: "Okay", fill: "#FBE7EC", ink: "#18163C", mouth: "M9.5 15h5",
      reply: "Thanks for checking in. Is there anything you could use a hand with?" },
    { id: "good" as const, label: "Good", fill: "#F3BFCB", ink: "#18163C", mouth: "M9.5 14.4c1.5 1.4 3.5 1.4 5 0",
      reply: "Glad to hear it. Is there anything you’d like help with today?" },
    { id: "great" as const, label: "Great", fill: "#C34A67", ink: "#FFFFFF", mouth: "M8.8 13.8c1.8 2.4 4.6 2.4 6.4 0",
      reply: "Lovely. A good day is a great time to plan ahead or ask a question." },
  ];
  const current = moods.find((item) => item.id === mood) ?? moods[2];

  const more = [
    { title: "Team conversation", subtitle: "Replies to your latest request", icon: "chatbox-outline",
      surface: "#EEF3FB", accent: "#31587D", open: () => n.navigate("TeamConversation") },
    { title: "Spiritual wellness", subtitle: "Opt-in encouragement", icon: "sunny-outline",
      surface: "#FFF3DE", accent: "#93631D", open: () => n.navigate("Wellness") },
  ];

  return (
    <Page>
      <View style={{ gap: 10 }}>
        <View style={S.between}>
          <Text style={[S.eyebrow, { flex: 1, fontSize: 11 }]}>YOU ARE NOT ALONE</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Your profile"
            onPress={() => n.navigate("Profile")}
            style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
          >
            {photo ? <ProfileAvatar name={name} size={48} /> : (
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: themeAction("#74328F"), alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 19, color: themeForeground("#FFFFFF") }}>{name[0].toUpperCase()}</Text>
              </View>
            )}
          </Pressable>
        </View>
        <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 40, lineHeight: 46, letterSpacing: -0.6, color: C.ink }}>
          Care for the{"\n"}<Text style={{ fontStyle: "italic", color: themeForeground("#C34A67") }}>caregiver</Text>
        </Text>
      </View>

      <View style={{ marginTop: 4, borderRadius: 28, borderWidth: 1, borderColor: themeBorder("#E8DDF0"), backgroundColor: themeSurface("#F3ECF9"), padding: 20, gap: 16 }}>
        <View style={{ gap: 2 }}>
          <Text accessibilityRole="header" style={{ fontFamily: "DMSans_700Bold", fontSize: 19, lineHeight: 25, letterSpacing: -0.2, color: C.ink }}>How are you feeling today?</Text>
          <Text style={[S.body, { lineHeight: 20, color: themeForeground("#625F78") }]}>A quick check-in, just for you.</Text>
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel="How are you feeling today?" style={{ flexDirection: "row", borderRadius: 20, backgroundColor: themeSurface("#FFFFFF"), paddingHorizontal: 6, paddingVertical: 12 }}>
          {moods.map((item) => {
            const selected = item.id === mood;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="radio"
                accessibilityLabel={item.label}
                accessibilityState={{ checked: selected }}
                onPress={() => setMood(item.id)}
                style={({ pressed }) => ({ flex: 1, minWidth: 0, alignItems: "center", gap: 5, opacity: pressed ? 0.75 : 1 })}
              >
                <View style={{ width: 55, height: 55, borderRadius: 27.5, borderWidth: 2.5, borderColor: selected ? C.purple : "transparent", alignItems: "center", justifyContent: "center" }}>
                  <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: artworkColor(item.fill), alignItems: "center", justifyContent: "center" }}>
                    <Svg width={27} height={27} viewBox="0 0 24 24">
                      <Circle cx={9.3} cy={10} r={1} fill={artworkColor(item.ink)} />
                      <Circle cx={14.7} cy={10} r={1} fill={artworkColor(item.ink)} />
                      <Path d={item.mouth} fill="none" stroke={artworkColor(item.ink)} strokeWidth={1.7} strokeLinecap="round" />
                    </Svg>
                  </View>
                </View>
                <Text numberOfLines={1} style={{ fontFamily: selected ? "DMSans_700Bold" : "DMSans_500Medium", fontSize: 13, lineHeight: 18, color: selected ? C.ink : themeForeground("#6C6A80") }}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View accessibilityLiveRegion="polite" style={{ gap: 14 }}>
          <Text style={[S.body, { minHeight: 44, fontSize: 15, color: C.ink }]}>{current.reply}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Talk to EnVizion Virtual Assistant"
            onPress={() => n.navigate("Assistant")}
            style={({ pressed }) => ({
              minHeight: 50, borderRadius: 25, paddingHorizontal: 18, paddingVertical: 12,
              flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8,
              backgroundColor: themeAction("#74328F"), opacity: pressed ? 0.75 : 1,
            })}
          >
            <Text style={{ flexShrink: 1, fontFamily: "DMSans_600SemiBold", fontSize: 15, color: themeForeground("#FFFFFF") }}>Talk to EnVizion Virtual Assistant</Text>
            <Icon name="arrow-forward" size={20} color={themeForeground("#FFFFFF")} />
          </Pressable>
        </View>
      </View>

      <View style={{ borderRadius: 28, backgroundColor: themeBackground("#542267"), paddingHorizontal: 22, paddingTop: 22, paddingBottom: 12, gap: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flexDirection: "row" }}>
            {[["person", "#F3BFCB"], ["heart", "#DCC9EC"], ["chatbubble", "#F6E2B8"]].map(([icon, fill], index) => (
              <View key={icon} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: themeBackground("#542267"), marginLeft: index ? -8 : 0, backgroundColor: artworkColor(fill), alignItems: "center", justifyContent: "center" }}>
                <Icon name={icon} size={15} color={artworkColor("#18163C")} />
              </View>
            ))}
          </View>
          <Text style={{ flex: 1, fontFamily: "DMSans_500Medium", fontSize: 14, lineHeight: 20, color: themeForeground("#FFFFFF") }}>Real people, here to help</Text>
        </View>
        <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 25, lineHeight: 32, letterSpacing: -0.3, color: themeForeground("#FFFFFF") }}>
          An advocate. A listening ear. A{"\u00A0"}clearer next step.
        </Text>
        <View style={{ gap: 4, marginTop: 2 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Talk to an advocate"
            onPress={() => n.navigate("Handoff")}
            style={({ pressed }) => ({
              minHeight: 54, borderRadius: 27, paddingHorizontal: 22, paddingVertical: 12,
              flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10,
              backgroundColor: themeSurface("#FFFFFF"), opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ flexShrink: 1, fontFamily: "DMSans_600SemiBold", fontSize: 16, color: C.ink }}>Talk to an advocate</Text>
            <Icon name="arrow-forward" size={22} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Explore advocate coaching"
            onPress={() => n.navigate("Coaching")}
            style={({ pressed }) => ({ minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
          >
            <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, color: themeForeground("#FFFFFF") }}>Explore advocate coaching</Text>
          </Pressable>
        </View>
      </View>

      <View style={{ marginTop: 8, gap: 14 }}>
        <Text accessibilityRole="header" style={[S.h2, { fontSize: 21, lineHeight: 27 }]}>More support</Text>
        <View style={[S.card, { paddingVertical: 4, paddingHorizontal: 18, gap: 0 }]}>
          {more.map((item, index) => (
            <Pressable
              key={item.title}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}. ${item.subtitle}`}
              onPress={item.open}
              style={({ pressed }) => ({
                flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 16,
                borderTopWidth: index ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.75 : 1,
              })}
            >
              <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: themeIconSurface(item.surface), alignItems: "center", justifyContent: "center" }}>
                <Icon name={item.icon} size={24} color={themeForeground(item.accent)} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={S.h3}>{item.title}</Text>
                <Text style={[S.body, { lineHeight: 20, color: themeForeground("#6C6A80") }]}>{item.subtitle}</Text>
              </View>
              <Icon name="chevron-forward" size={17} color={themeForeground("#857F96")} />
            </Pressable>
          ))}
        </View>
      </View>
    </Page>
  );
}
