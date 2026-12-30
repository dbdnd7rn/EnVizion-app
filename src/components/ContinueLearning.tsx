import React from "react";
import { Pressable, Text, View } from "react-native";
import { ConditionArtwork } from "./ConditionArtwork";
import { placeHint, type LearnPlace } from "../learnProgress";
import { themeBackground, themeBorder, themeForeground, themeSurface } from "../themeColors";
import { C, Icon, S } from "../ui";

/** One tap back to the page a caregiver left. Closing it only clears the reminder, not the guide. */
export function ContinueLearning({ place, onContinue, onDismiss }: { place: LearnPlace; onContinue: () => void; onDismiss: () => void }) {
  const done = place.step === "Track" ? 1 : (place.part + 1) / place.total;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", borderRadius: 22, borderWidth: 1, borderColor: themeBorder("#E2D3EE"), backgroundColor: themeBackground(C.white) }}>
      <Pressable accessibilityRole="button" accessibilityLabel={"Continue learning: " + place.title + ", " + placeHint(place)} onPress={onContinue}
        style={({ pressed }) => ({ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12, padding: 13, paddingRight: 0, opacity: pressed ? 0.7 : 1 })}>
        <ConditionArtwork id={place.id} title={place.title} icon="book-outline" size={52} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text style={[S.small, { fontFamily: "DMSans_600SemiBold", fontSize: 13, color: themeForeground("#74328F") }]}>Continue where you left off</Text>
          <Text numberOfLines={2} style={[S.h3, { fontSize: 16.5, lineHeight: 22 }]}>{place.title}</Text>
          <Text style={[S.small, { fontSize: 13 }]}>{placeHint(place)}</Text>
          <View style={{ height: 6, borderRadius: 3, marginTop: 3, overflow: "hidden", backgroundColor: themeSurface(C.lavender) }}>
            <View style={{ width: `${Math.round(done * 100)}%`, height: 6, borderRadius: 3, backgroundColor: themeForeground("#74328F") }} />
          </View>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={"Remove " + place.title + " from continue learning"} onPress={onDismiss}
        style={({ pressed }) => ({ width: 48, alignSelf: "stretch", alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
        <Icon name="close" size={19} color={C.muted} />
      </Pressable>
    </View>
  );
}
