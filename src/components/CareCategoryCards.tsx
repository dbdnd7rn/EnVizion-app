import React from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { useFonts } from "expo-font";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { PlusJakartaSans_800ExtraBold } from "@expo-google-fonts/plus-jakarta-sans/800ExtraBold";
import { themeBackground, themeForeground, themeIconSurface } from "../themeColors";

export type CareCategoryTone = "daily" | "plan" | "team" | "documents";

const TONES: Record<CareCategoryTone, { surface: string; accent: string }> = {
  daily: { surface: "#FFE6D8", accent: "#E8604C" },
  plan: { surface: "#EFE7F8", accent: "#5B2A86" },
  team: { surface: "#E2ECFA", accent: "#3A63B8" },
  documents: { surface: "#DCF1E7", accent: "#2E8A62" },
};

export function toolCountLabel(count: number) {
  return `${count} ${count === 1 ? "tool" : "tools"}`;
}

// These weights are only used here, so load them with the Care page instead of
// holding up app startup. DM Sans stands in until they are ready.
export function useCareCardFonts() {
  const [loaded] = useFonts({
    PlusJakartaSans_500Medium,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  return loaded
    ? {
        body: "PlusJakartaSans_500Medium",
        label: "PlusJakartaSans_700Bold",
        title: "PlusJakartaSans_800ExtraBold",
      }
    : { body: "DMSans_400Regular", label: "DMSans_700Bold", title: "DMSans_700Bold" };
}

function CategoryGlyph({ tone, color }: { tone: CareCategoryTone; color: string }) {
  return (
    <Svg
      width={22}
      height={22}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {tone === "daily" && <Path d="M22 12h-4l-3 9L9 3l-3 9H2" />}
      {tone === "plan" && (
        <>
          <Rect x={3} y={4} width={18} height={18} rx={3} />
          <Path d="M16 2v4M8 2v4M3 10h18" />
        </>
      )}
      {tone === "team" && (
        <>
          <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <Circle cx={9} cy={7} r={4} />
          <Path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
        </>
      )}
      {tone === "documents" && (
        <>
          <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <Path d="M14 2v6h6M8 13h8M8 17h5" />
        </>
      )}
    </Svg>
  );
}

export function CareCategoryIcon({
  tone,
  filled = false,
}: {
  tone: CareCategoryTone;
  filled?: boolean;
}) {
  const { surface, accent } = TONES[tone];
  return (
    <View
      style={{
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: filled ? themeIconSurface(surface) : themeBackground("#FFFFFF"),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <CategoryGlyph tone={tone} color={themeForeground(accent)} />
    </View>
  );
}

export function CareCategoryGrid({
  categories,
  onOpen,
}: {
  categories: { title: string; blurb: string; tone: CareCategoryTone; count: number }[];
  onOpen: (title: string) => void;
}) {
  const fonts = useCareCardFonts();
  const { width, fontScale } = useWindowDimensions();
  // Large text or a very narrow phone gets one readable column.
  const singleColumn = width < 300 || fontScale > 1.3;

  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {categories.map((category) => (
        <Pressable
          key={category.title}
          accessibilityRole="button"
          accessibilityLabel={`${category.title}. ${category.blurb}. ${toolCountLabel(category.count)}`}
          onPress={() => onOpen(category.title)}
          style={({ pressed }) => ({
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: singleColumn ? "100%" : "45%",
            minHeight: singleColumn ? 140 : 176,
            borderRadius: 26,
            padding: 16,
            gap: 16,
            justifyContent: "space-between",
            backgroundColor: themeBackground(TONES[category.tone].surface),
            opacity: pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          })}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 6,
            }}
          >
            <CareCategoryIcon tone={category.tone} />
            <Text
              style={{
                flexShrink: 1,
                fontFamily: fonts.label,
                fontSize: 11.5,
                lineHeight: 16,
                color: themeForeground(TONES[category.tone].accent),
              }}
            >
              {toolCountLabel(category.count)}
            </Text>
          </View>
          <View style={{ gap: 4 }}>
            <Text
              style={{
                fontFamily: fonts.title,
                fontSize: 16,
                lineHeight: 20,
                color: themeForeground("#17153D"),
              }}
            >
              {category.title}
            </Text>
            <Text
              style={{
                fontFamily: fonts.body,
                fontSize: 12.5,
                lineHeight: 17,
                color: themeForeground("#6F6884"),
              }}
            >
              {category.blurb}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}
