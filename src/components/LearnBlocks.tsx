import { TabIndicator, TabPanel } from "../navigationMotion";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { C, Icon, S } from "../ui";
import { themeAction, themeBorder, themeForeground, themeSurface } from "../themeColors";
import { SignScene } from "./LessonScene";
import type { ActionZone, BeFastSign, ZoneId } from "../learnPresentation";

const zoneStyle: Record<ZoneId, { name: string; icon: string; bg: string; border: string; pill: string; pillText: string; text: string }> = {
  green: { name: "GREEN ZONE", icon: "checkmark-circle", bg: "#E6F4EC", border: "#C2E3D0", pill: "#1E8A62", pillText: "#FFFFFF", text: "#1E3D30" },
  yellow: { name: "YELLOW ZONE", icon: "call", bg: "#FDF3DC", border: "#F1D693", pill: "#E3A72F", pillText: "#3A2A0E", text: "#4A3510" },
  red: { name: "RED ZONE", icon: "alert-circle", bg: "#FBE2E2", border: "#EFAAAA", pill: "#B82E2E", pillText: "#FFFFFF", text: "#5E1717" },
};

/** Visual layout for published green/yellow/red action-guide sections. Educational only. */
export function ActionZoneCards({ zones, onEmergency }: { zones: ActionZone[]; onEmergency: () => void }) {
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={S.h2}>Action guide</Text>
      <View style={{ flexDirection: "row", gap: 10, padding: 14, borderRadius: 18, backgroundColor: themeSurface(C.lavender) }}>
        <Icon name="information-circle-outline" size={20} />
        <Text style={[S.small, { flex: 1, color: C.ink }]}>
          For learning only. This guide does not decide what is happening. Always follow the personal action plan from the care team.
        </Text>
      </View>
      {zones.map((zone) => {
        const look = zoneStyle[zone.zone];
        return (
          <View key={zone.zone} style={{ gap: 10, padding: 16, borderRadius: 22, borderWidth: 1, backgroundColor: themeSurface(look.bg), borderColor: themeBorder(look.border) }}>
            <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: look.pill, borderRadius: 999, paddingLeft: 7, paddingRight: 12, paddingVertical: 5 }}>
                <Icon name={look.icon} size={18} color={look.pillText} />
                <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 11, letterSpacing: 1.2, color: look.pillText }}>{look.name}</Text>
              </View>
              {Boolean(zone.label) && <Text accessibilityRole="header" style={[S.h3, { fontSize: 17, color: themeForeground(look.text) }]}>{zone.label}</Text>}
            </View>
            {zone.points.length > 1
              ? zone.points.map((point, index) => (
                <View key={index} style={{ flexDirection: "row", gap: 8 }}>
                  <Text style={[S.body, { color: themeForeground(look.text) }]}>•</Text>
                  <Text style={[S.body, { flex: 1, color: themeForeground(look.text) }]}>{point}</Text>
                </View>
              ))
              : <Text style={[S.body, { color: themeForeground(look.text) }]}>{zone.section.body}</Text>}
            {zone.zone === "red" && (
              <Pressable accessibilityRole="button" accessibilityLabel="Open emergency help" onPress={onEmergency}
                style={({ pressed }) => ({ minHeight: 52, borderRadius: 26, backgroundColor: look.pill, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, opacity: pressed ? 0.8 : 1 })}>
                <Icon name="call-outline" size={19} color="#FFFFFF" />
                <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 16, color: "#FFFFFF" }}>Emergency help</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );
}

/** Interactive layout for the six published B.E. F.A.S.T. sections. */
export function BeFastLearning({ signs, onEmergency }: { signs: BeFastSign[]; onEmergency: () => void }) {
  const [index, setIndex] = useState(0);
  const current = signs[index];
  if (!current) return null;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ backgroundColor: "#8C2342", borderRadius: 26, padding: 18, gap: 14 }}>
        <View style={{ gap: 4 }}>
          <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 11, letterSpacing: 1.6, color: "#FFD5DE" }}>INTERACTIVE</Text>
          <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 32, lineHeight: 38, color: "#FFFFFF" }}>B.E. F.A.S.T.</Text>
          <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, lineHeight: 21, color: "#FFE3E9" }}>Tap each letter to learn the sign.</Text>
        </View>
        <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 6 }}>
          {signs.map((sign, i) => {
            const selected = i === index;
            return (
              <Pressable key={sign.letter} accessibilityRole="tab" accessibilityLabel={sign.word} accessibilityState={{ selected }}
                onPress={() => setIndex(i)}
                style={{ flex: 1, minHeight: 58, borderRadius: 15, alignItems: "center", justifyContent: "center", gap: 2, backgroundColor: selected ? "#FFFFFF" : "rgba(255,255,255,0.14)" }}>
                <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 21, color: selected ? "#8C2342" : "#FFFFFF" }}>{sign.letter}</Text>
                <Text numberOfLines={1} style={{ fontFamily: "DMSans_600SemiBold", fontSize: 9, color: selected ? "#8C2342" : "#FFFFFF" }}>{sign.word}</Text>
              </Pressable>
            );
          })}
          <TabIndicator index={index} count={signs.length} gap={6}
            style={{ top: 0, bottom: 0, borderRadius: 15, borderWidth: 2, borderColor: "#FFFFFF" }} />
        </View>
      </View>
      <View accessibilityLiveRegion="polite" style={{ gap: 12, padding: 10, paddingBottom: 16, borderRadius: 28, borderWidth: 1.5, backgroundColor: themeSurface("#FFFFFF"), borderColor: themeBorder("#F2C3CF") }}>
        <TabPanel value={index} style={{ gap: 12 }}>
        <SignScene letter={current.letter} index={index} />
        <Text style={S.small}>Sign {index + 1} of {signs.length}</Text>
        <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 26, lineHeight: 32, color: C.ink }}>
          <Text style={{ color: themeForeground("#A93A56") }}>{current.letter}</Text> · {current.word}
        </Text>
        <Text style={[S.body, { fontSize: 15, lineHeight: 23, color: C.ink }]}>{current.body}</Text>
        </TabPanel>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous sign" onPress={() => setIndex((index + signs.length - 1) % signs.length)}
            style={{ flex: 1, minHeight: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: C.lavender }}>
            <Text style={[S.h3, { fontSize: 14, color: C.purple }]}>Previous</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Next sign" onPress={() => setIndex((index + 1) % signs.length)}
            style={{ flex: 1, minHeight: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: themeAction(C.purple) }}>
            <Text style={[S.h3, { fontSize: 14, color: themeForeground("#FFFFFF") }]}>Next sign</Text>
          </Pressable>
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Open emergency help" onPress={onEmergency}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 22, backgroundColor: "#B82E2E", opacity: pressed ? 0.85 : 1 })}>
        <Icon name="call-outline" size={22} color="#FFFFFF" />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 16, color: "#FFFFFF" }}>Seen any of these signs?</Text>
          <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 13, lineHeight: 19, color: "#FFE6E6" }}>Seek emergency medical help immediately.</Text>
        </View>
        <Icon name="chevron-forward" size={18} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}
