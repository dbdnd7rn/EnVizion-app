import React from "react";
import { Text, View } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { artworkColor, themeBorder, themeForeground } from "../themeColors";

/** The strap and clip the emergency ID card hangs from. */
export function LanyardArt() {
  return (
    <Svg width={150} height={64} viewBox="0 0 150 64" accessibilityElementsHidden>
      <Defs>
        <LinearGradient id="strapLeft" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0.05" stopColor={artworkColor("#C9A5E6")} stopOpacity={0} />
          <Stop offset="1" stopColor={artworkColor("#8A45B4")} />
        </LinearGradient>
        <LinearGradient id="strapRight" x1="1" y1="0" x2="0" y2="1">
          <Stop offset="0.05" stopColor={artworkColor("#B384D8")} stopOpacity={0} />
          <Stop offset="1" stopColor={artworkColor("#6B2F91")} />
        </LinearGradient>
      </Defs>
      <Path d="M126 -4H146L84 38H66Z" fill="url(#strapRight)" />
      <Path d="M4 -4H24L84 38H66Z" fill="url(#strapLeft)" />
      <Rect x="64" y="33" width="22" height="11" rx="3" fill={artworkColor("#5A2778")} />
      <Path d="M75 44V50" stroke={artworkColor("#A9A3B5")} strokeWidth="5" strokeLinecap="round" />
      <Rect x="67" y="48" width="16" height="22" rx="8" fill="none" stroke={artworkColor("#BDB7C8")} strokeWidth="4" />
    </Svg>
  );
}

/** Purple card face with one heartbeat crossing it. Paint stays the same in dark mode. */
export function IdCardBackground() {
  return (
    <>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"
        style={{ position: "absolute", inset: 0 }} accessibilityElementsHidden>
        <Defs>
          <LinearGradient id="idCardFace" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={artworkColor("#4A1D63")} />
            <Stop offset="0.6" stopColor={artworkColor("#74328F")} />
            <Stop offset="1" stopColor={artworkColor("#833580")} />
          </LinearGradient>
        </Defs>
        <Rect width="100" height="100" fill="url(#idCardFace)" />
      </Svg>
      <Svg width="100%" height={190} viewBox="0 0 350 190" preserveAspectRatio="xMidYMid slice"
        style={{ position: "absolute", top: 34, left: 0 }} accessibilityElementsHidden>
        <G fill="none" stroke={artworkColor("#FFFFFF")} strokeLinejoin="round" strokeLinecap="round">
          <Circle cx="300" cy="64" r="92" strokeWidth="1" opacity={0.1} />
          <Circle cx="300" cy="64" r="62" strokeWidth="1" opacity={0.13} />
          <Path d="M-10 104H176L190 84L206 128L228 32L250 156L266 92L276 104H360" strokeWidth="3" opacity={0.1} />
        </G>
      </Svg>
    </>
  );
}

/** Blood type inside a drop. A dashed, empty drop means it has not been added. */
export function BloodDrop({ value }: { value: string }) {
  const short = value.trim();
  return (
    <View style={{ width: 66, height: 78, alignItems: "center", justifyContent: "flex-end" }}>
      <Svg width={66} height={78} viewBox="0 0 66 78" style={{ position: "absolute", inset: 0 }}
        accessibilityElementsHidden>
        <Path
          d="M33 4C33 4 7 32 7 49C7 63.5 18.5 74 33 74C47.5 74 59 63.5 59 49C59 32 33 4 33 4Z"
          fill={artworkColor(short ? "#FFFFFF" : "#FFFFFF1A")}
          stroke={artworkColor("#FFFFFF")}
          strokeWidth="2"
          strokeDasharray={short ? undefined : "5 5"}
        />
      </Svg>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          width: 48, height: 32, marginBottom: 16, textAlign: "center",
          fontFamily: "DMSans_700Bold",
          fontSize: short.length > 6 ? 9 : short.length > 3 ? 13 : 22,
          lineHeight: 32,
          color: artworkColor(short ? "#B3203F" : "#FFFFFF"),
        }}
      >
        {short || "+"}
      </Text>
    </View>
  );
}

/** The line joining one answer to the next: a heartbeat when recorded, dashes when not. */
export function PulseLine({ alive }: { alive: boolean }) {
  const lit = themeForeground("#C13C86");
  if (!alive) {
    return (
      <View style={{ flex: 1, minHeight: 34, width: 0, marginVertical: 5,
        borderLeftWidth: 2, borderStyle: "dashed", borderColor: themeBorder("#D9CDE3") }} />
    );
  }
  return (
    <View style={{ flex: 1, minHeight: 44, alignItems: "center" }}>
      <View style={{ flex: 1, width: 2.5, backgroundColor: lit }} />
      <Svg width={34} height={30} viewBox="0 0 34 30" accessibilityElementsHidden>
        <Path d="M17 0V5L10 8.5L31 13L3 18L22 22L17 25V30" fill="none" stroke={lit}
          strokeWidth="2.5" strokeLinejoin="round" />
      </Svg>
      <View style={{ flex: 1, width: 2.5, backgroundColor: lit }} />
    </View>
  );
}
