import React from "react";
import { View } from "react-native";
import { themeBackground } from "../themeColors";
import { ConditionArtwork } from "./ConditionArtwork";
import { DoctorStage } from "./LessonScene";

export const SPECIALIST_PALETTES = [
  { accent: "#7952B8", pale: "#F1E6FB", secondary: "#BEA0E8", title: "Primary care" },
  { accent: "#CF4E96", pale: "#FCE9F4", secondary: "#F0A6C8", title: "Cardiology" },
  { accent: "#B04E9C", pale: "#FBE9F5", secondary: "#EFA9C5", title: "Hematology & oncology" },
  { accent: "#647ED3", pale: "#EAF1FF", secondary: "#9AB6EE", title: "Nephrology" },
  { accent: "#8A58BF", pale: "#F1E8FD", secondary: "#B69DEB", title: "Neurology" },
  { accent: "#AE6CBA", pale: "#FFF0EA", secondary: "#EAB5CE", title: "Endocrinology" },
  { accent: "#5D90CD", pale: "#E8F5FD", secondary: "#9BC7EE", title: "Pulmonology" },
  { accent: "#698F98", pale: "#EAF6F0", secondary: "#AED4BC", title: "Rheumatology" },
] as const;

export const SPECIALIST_QUESTIONS: ReadonlyArray<ReadonlyArray<{ text: string; icon: string }>> = [
  [
    { text: "What is the next step in our care plan?", icon: "chatbubbles-outline" },
    { text: "Which concerns should primary care coordinate first?", icon: "git-network-outline" },
    { text: "When should we come back or call you?", icon: "calendar-outline" },
  ],
  [
    { text: "What symptoms should prompt us to call right away?", icon: "heart-outline" },
    { text: "What do these heart test results mean?", icon: "pulse-outline" },
    { text: "How will you coordinate with the rest of the care team?", icon: "people-outline" },
  ],
  [
    { text: "What is the goal of this treatment plan?", icon: "flag-outline" },
    { text: "Which side effects should we watch for closely?", icon: "shield-checkmark-outline" },
    { text: "When should we call between visits?", icon: "call-outline" },
  ],
  [
    { text: "What is the next step in our care plan?", icon: "chatbubble-ellipses-outline" },
    { text: "What should we know about fluids, diet, or medicines?", icon: "water-outline" },
    { text: "What changes should prompt us to call?", icon: "call-outline" },
  ],
  [
    { text: "How should we track changes in memory or movement?", icon: "document-text-outline" },
    { text: "What changes should prompt an urgent call?", icon: "call-outline" },
    { text: "What can make daily activities safer?", icon: "shield-checkmark-outline" },
  ],
  [
    { text: "What measurements should we track at home?", icon: "stats-chart-outline" },
    { text: "How do we follow the medicine and monitoring plan?", icon: "calendar-outline" },
    { text: "When should we contact your team?", icon: "call-outline" },
  ],
  [
    { text: "What breathing changes should prompt us to seek help?", icon: "alert-circle-outline" },
    { text: "How should we use or check breathing equipment?", icon: "fitness-outline" },
    { text: "What should we do before our next visit?", icon: "clipboard-outline" },
  ],
  [
    { text: "What should we track about pain or stiffness?", icon: "document-text-outline" },
    { text: "What daily activities or movement might help?", icon: "walk-outline" },
    { text: "Which changes should we report to your team?", icon: "call-outline" },
  ],
];

// What each doctor looks after, drawn with the same organs as the rest of Learn.
const badges = ["", "heart", "blood", "kidney", "brain neuro", "diabetes", "lung", "joint"];

/** A friendly doctor with the part of the body they care for. */
export function SpecialistArtwork({ index, height = 160 }: { index: number; height?: number }) {
  const theme = SPECIALIST_PALETTES[index] ?? SPECIALIST_PALETTES[0];
  const size = height * 0.43;
  return (
    <View style={{ height, alignSelf: "stretch" }}>
      <DoctorStage index={index} tint={theme.pale} accent={theme.accent} height={height} clipboard={!badges[index]} />
      {!!badges[index] && (
        <View pointerEvents="none" style={{ position: "absolute", bottom: height * 0.06, left: "50%", marginLeft: height * 0.1,
          width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: themeBackground("#FFFFFF") }}>
          <ConditionArtwork id={badges[index]} title={theme.title} size={size * 0.84} bare />
        </View>
      )}
    </View>
  );
}
