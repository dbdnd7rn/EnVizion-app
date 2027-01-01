import React from "react";
import { Pressable, Text, View } from "react-native";
import { themeBackground, themeBorder, themeForeground } from "../themeColors";
import { Icon } from "../ui";
import { useFaithVerse } from "../useFaithVerse";

/** Shown on Home only for people who turned on "Spiritual encouragement on home". */
export function HomeVerseCard({ onPress }: { onPress: () => void }) {
  const verse = useFaithVerse();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${verse.text} ${verse.reference}, King James Version`}
      accessibilityHint="Opens Spiritual wellness"
      onPress={onPress}
      style={({ pressed }) => ({
        borderRadius: 25, borderWidth: 1, borderColor: themeBorder("#EDE4F1"),
        backgroundColor: themeBackground("#FBF8FD"),
        paddingHorizontal: 18, paddingVertical: 17,
        flexDirection: "row", alignItems: "center", gap: 12,
        opacity: pressed ? 0.78 : 1,
      })}
    >
      <View style={{ flex: 1, gap: 7 }}>
        <Text style={{
          fontFamily: "Lora_500Medium", fontSize: 17, lineHeight: 25, color: themeForeground("#17153A"),
        }}>
          {`“${verse.text}”`}
        </Text>
        <Text style={{
          fontFamily: "DMSans_500Medium", fontSize: 13, lineHeight: 19, color: themeForeground("#77718B"),
        }}>
          {verse.reference} (KJV)
        </Text>
      </View>
      <Icon name="chevron-forward" size={19} color={themeForeground("#94849E")} />
    </Pressable>
  );
}
