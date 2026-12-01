import React from "react";
import { View } from "react-native";
import Svg, { Circle, Path, G } from "react-native-svg";
import { Icon } from "../ui";
import { artworkColor, themeBackground } from "../themeColors";

type Props = { id: string; title: string; size?: number; icon?: string };

// Decorative, simplified anatomical symbols, not diagnostic diagrams.
export function ConditionArtwork({ id, title, size = 64, icon = "book-outline" }: Props) {
  const key = (id + " " + title).toLowerCase();
  const kind = /copd|pulmon|lung|asthma/.test(key) ? "lung"
    : /heart|chf|cardiac/.test(key) ? "heart"
    : /diabet|glucose/.test(key) ? "drop"
    : /kidney|renal|dialysis/.test(key) ? "kidney"
    : /stroke|tia\b|memory|dementia|alzheimer|parkinson|neuro/.test(key) ? "brain"
    : "other";
  const primary = artworkColor(kind === "lung" ? "#728BBF" : kind === "heart" ? "#C67991" : "#9364B6");
  const light = artworkColor(kind === "lung" ? "#AAC6E2" : kind === "heart" ? "#F0B1BE" : "#C9A8E2");
  const detail = artworkColor("#F7EAFB");
  return (
    <View accessible={false} style={{ width: size, height: size, borderRadius: size * 0.29, backgroundColor: themeBackground("#F3ECF9"), alignItems: "center", justifyContent: "center" }}>
      {kind === "other" ? <Icon name={icon} size={size * 0.46} /> :
        <Svg width={size * 0.86} height={size * 0.86} viewBox="0 0 100 100" accessible={false}>
          <Circle cx="50" cy="50" r="43" fill={light} opacity={0.22} />
          {kind === "lung" && <G>
            <Path d="M42 29 C31 19 17 37 12 57 C7 75 20 85 40 79 C45 77 45 71 45 63 V36Z" fill={primary}/>
            <Path d="M58 29 C69 19 83 37 88 57 C93 75 80 85 60 79 C55 77 55 71 55 63 V36Z" fill={primary}/>
            <Path d="M50 14 V42 M50 42 L30 57 M50 42 L70 57 M30 57 L23 69 M70 57 L77 69" stroke={detail} strokeWidth={5} strokeLinecap="round" fill="none"/>
          </G>}
          {kind === "heart" && <G>
            <Path d="M50 82 C34 71 10 55 13 36 C16 16 40 17 50 34 C60 17 84 16 87 36 C90 55 66 71 50 82Z" fill={primary}/>
            <Path d="M21 51 H36 L43 37 L53 64 L61 46 H78" stroke={detail} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round"/>
          </G>}
          {kind === "drop" && <G>
            <Path d="M50 13 C40 30 23 45 23 62 A27 27 0 0 0 77 62 C77 45 60 30 50 13Z" fill={primary}/>
            <Path d="M34 60 C34 72 42 77 50 78" stroke={detail} strokeWidth={5} strokeLinecap="round" fill="none"/>
            <Circle cx="59" cy="53" r="7" fill={light}/>
          </G>}
          {kind === "kidney" && <G>
            <Path d="M37 23 C14 15 6 42 13 61 C20 78 38 81 43 64 C46 54 30 53 35 43 C40 35 45 29 37 23Z" fill={primary}/>
            <Path d="M63 23 C86 15 94 42 87 61 C80 78 62 81 57 64 C54 54 70 53 65 43 C60 35 55 29 63 23Z" fill={primary}/>
            <Path d="M40 49 C49 51 48 70 45 81 M60 49 C51 51 52 70 55 81" stroke={light} strokeWidth={4} fill="none" strokeLinecap="round"/>
          </G>}
          {kind === "brain" && <G>
            <Path d="M47 22 C36 11 23 18 21 30 C7 32 7 50 17 56 C12 70 27 79 39 74 C44 85 50 80 50 68 V28 C49 23 48 22 47 22Z M53 22 C64 11 77 18 79 30 C93 32 93 50 83 56 C88 70 73 79 61 74 C56 85 50 80 50 68 V28 C51 23 52 22 53 22Z" fill={primary}/>
            <Path d="M50 25 V72 M24 33 Q40 30 39 44 M18 55 Q32 48 40 59 M76 33 Q60 30 61 44 M82 55 Q68 48 60 59" stroke={detail} strokeWidth={3} strokeLinecap="round" fill="none"/>
          </G>}
        </Svg>}
    </View>
  );
}
