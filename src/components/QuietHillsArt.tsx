import React from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { artworkBackdrop, themeBackground } from "../themeColors";

/**
 * Calm hills behind the quiet-moment timer. The sky starts, and the nearest hill
 * ends, in the page color, so the scene has no hard edges in either theme.
 */
export function QuietHillsArt({ height, page, paper = themeBackground(page), sunY, sunRadius, width }: {
  height: number; width: number; page: string; /** Already themed page color, when it differs from the default. */ paper?: string; sunY: number; sunRadius: number;
}) {
  const x = width / 440;
  // Hills keep their shape and sit on the bottom edge whatever the hero height is.
  const hills = `translate(0 ${height - 150}) scale(${x} 1)`;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", top: 0, left: 0, width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="quietSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={paper} />
            <Stop offset="0.45" stopColor={artworkBackdrop("#FDF1EC", "#2C2539")} />
            <Stop offset="1" stopColor={artworkBackdrop("#EBDCF5", "#3B2F4D")} />
          </LinearGradient>
          <RadialGradient id="quietGlow" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0.5" stopColor={artworkBackdrop("#FFD98A", "#B98BDC")} stopOpacity={artworkBackdrop("0.55", "0.3")} />
            <Stop offset="1" stopColor={artworkBackdrop("#FFD98A", "#B98BDC")} stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="quietFar" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={artworkBackdrop("#E3CFF1", "#4A3A60")} />
            <Stop offset="1" stopColor={artworkBackdrop("#D2B7E6", "#423356")} />
          </LinearGradient>
          <LinearGradient id="quietMid" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={artworkBackdrop("#C9ABE0", "#5A4574")} />
            <Stop offset="1" stopColor={artworkBackdrop("#AE8ACB", "#4C3A64")} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#quietSky)" />
        <Circle cx={width / 2} cy={sunY} r={sunRadius * 1.75} fill="url(#quietGlow)" />
        <Path transform={hills} fill="url(#quietFar)"
          d="M0 44C62 12 118 14 176 40C238 68 292 60 344 34C384 14 416 14 440 22V152H0Z" />
        <Path transform={hills} fill="url(#quietMid)"
          d="M0 92C56 62 112 58 172 78C246 103 318 98 372 72C400 59 424 56 440 58V152H0Z" />
        <Path transform={hills} fill={paper}
          d="M0 118C70 96 138 98 214 116C296 135 372 128 440 100V152H0Z" />
      </Svg>
    </View>
  );
}
