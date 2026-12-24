import React from "react";
import { Text, View } from "react-native";
import { C, Icon, S } from "../ui";
import { themeBackground, themeBorder, themeForeground, themeIconSurface, themeSurface } from "../themeColors";
import type { LearnSection } from "../learnPresentation";
import { lessonLines, sceneFor } from "../lessonScenes";
import { LessonScene } from "./LessonScene";

/** One lesson: a drawing, a heading and the published wording in short lines. */
export function LessonCard({ section, topicId, topicTitle, icon, tint, accent }: {
  section: LearnSection; topicId: string; topicTitle: string; icon?: string; tint: string; accent: string;
}) {
  return (
    <View style={{ borderRadius: 30, padding: 8, borderWidth: 1, borderColor: themeBorder("#EEE8F0"), backgroundColor: themeBackground(C.white) }}>
      <LessonScene name={sceneFor(topicId, section.title)} topicId={topicId} title={topicTitle} icon={icon} tint={tint} accent={accent} />
      <View style={{ gap: 14, paddingHorizontal: 12, paddingTop: 18, paddingBottom: 14 }}>
        <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 25, lineHeight: 32, color: C.ink }}>{section.title}</Text>
        {lessonLines(section.body).map((line, index) => {
          if (line.tone === "lead") {
            return <Text key={index} style={[S.body, { fontSize: 18, lineHeight: 27, color: C.ink }]}>{line.text}</Text>;
          }
          const urgent = line.tone === "urgent";
          const avoid = line.tone === "avoid";
          return (
            <View key={index} style={[{ flexDirection: "row", gap: 11 },
              urgent && { padding: 13, borderRadius: 18, backgroundColor: themeSurface("#FBE2E2") }]}>
              <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center",
                backgroundColor: urgent ? "#B82E2E" : themeIconSurface(avoid ? "#FFF3DE" : tint) }}>
                <Icon name={urgent ? "alert" : avoid ? "hand-left" : "ellipse"} size={urgent ? 17 : avoid ? 14 : 8}
                  color={urgent ? "#FFFFFF" : themeForeground(avoid ? "#93631D" : accent)} />
              </View>
              <Text style={[S.body, { flex: 1, fontSize: 16, lineHeight: 25, color: urgent ? themeForeground("#5E1717") : C.ink,
                fontFamily: urgent ? "DMSans_600SemiBold" : "DMSans_400Regular" }]}>{line.text}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Where the reader is in the lesson. */
export function LessonProgress({ current, total, accent }: { current: number; total: number; accent: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={"Part " + (current + 1) + " of " + total}
      accessibilityValue={{ min: 1, max: total, now: current + 1 }} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ flex: 1, flexDirection: "row", gap: 5 }}>
        {Array.from({ length: total }, (_, index) => (
          <View key={index} style={{ flex: index === current ? 2.2 : 1, height: 7, borderRadius: 4,
            backgroundColor: index <= current ? themeForeground(accent) : themeSurface(C.lavender) }} />
        ))}
      </View>
      <Text style={[S.small, { fontFamily: "DMSans_600SemiBold", fontSize: 13 }]}>{current + 1} of {total}</Text>
    </View>
  );
}
