import React, { useId } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { Icon } from "../ui";
import { artworkColor, themeBackground, themeIconSurface } from "../themeColors";

type Props = {
  id: string;
  title: string;
  size?: number;
  icon?: string;
  /** Draw the organ without its rounded tile, for hero areas. */
  bare?: boolean;
  /** Light tile colour; mapped to a dark surface in dark mode. */
  tint?: string;
  /** Tell conditions that share an organ apart, for screens that show them side by side. */
  detailed?: boolean;
};

export type ArtworkKind = "lung" | "heart" | "drop" | "kidney" | "brain" | "blood" | "joint" | "other";

export function artworkKind(text: string): ArtworkKind {
  const key = text.toLowerCase();
  return /copd|pulmon|lung|asthma|respir/.test(key) ? "lung"
    : /heart|chf|cardi/.test(key) ? "heart"
    : /diabet|glucose|endocrin|metabol/.test(key) ? "drop"
    : /kidney|renal|dialysis|nephro/.test(key) ? "kidney"
    : /stroke|tia\b|memory|dementia|alzheimer|parkinson|neuro/.test(key) ? "brain"
    : /hemat|oncolog|blood|cancer/.test(key) ? "blood"
    : /rheumat|arthritis|lupus|joint|autoimmune/.test(key) ? "joint"
    : "other";
}

const palettes: Record<Exclude<ArtworkKind, "other" | "joint">, [string, string, string]> = {
  heart: ["#FFA3B6", "#DE4563", "#86173A"],
  lung: ["#B7DCFF", "#4C94F2", "#1C4AAE"],
  brain: ["#E6CCFF", "#9A58D8", "#55268A"],
  kidney: ["#FFD9A6", "#F28F34", "#A5470F"],
  drop: ["#A8F2D6", "#2EB389", "#11654B"],
  blood: ["#FF9AA8", "#D8334F", "#7E1230"],
};

// Decorative, simplified anatomical illustrations, not diagnostic diagrams.
export function ConditionArtwork({ id, title, size = 64, icon = "book-outline", bare = false, tint, detailed = false }: Props) {
  const reactId = useId();
  const uid = "ev" + reactId.replace(/[^a-zA-Z0-9_-]/g, "");
  const kind = artworkKind(id + " " + title);
  const tile = { backgroundColor: themeBackground("#F3ECF9") };
  const surface = tint ? { backgroundColor: themeIconSurface(tint) } : tile;
  return (
    <View accessible={false} style={[{ width: size, height: size, borderRadius: size * 0.29, alignItems: "center", justifyContent: "center" }, bare ? null : surface]}>
      {kind === "other"
        ? <Icon name={icon} size={size * 0.46} />
        : <OrganArt kind={kind} uid={uid} size={bare ? size : size * 0.9} detail={detailed ? id : undefined} />}
    </View>
  );
}

function Shine({ cx, cy, rx, ry, rotate = -30 }: { cx: number; cy: number; rx: number; ry: number; rotate?: number }) {
  const white = artworkColor("#FFFFFF");
  return (
    <G transform={`rotate(${rotate} ${cx} ${cy})`}>
      <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={white} opacity={0.38} />
      <Ellipse cx={cx - rx * 0.15} cy={cy + ry * 0.1} rx={rx * 0.34} ry={ry * 0.34} fill={white} opacity={0.85} />
    </G>
  );
}

/** Marks drawn over the shared brain, keyed by condition id. Coordinates start at the brain's top left. */
function BrainDetail({ detail, uid }: { detail?: string; uid: string }) {
  const white = artworkColor("#FFFFFF");
  return (
    <G transform="translate(38 42) scale(1.09)">
      {detail === "stroke" && <G>
        <Circle cx={86} cy={42} r={32} fill={`url(#${uid}h)`} />
        <Path d="M66 98 C 64 82, 56 74, 66 62 C 72 54, 78 50, 84 43" stroke={artworkColor("#E8485F")} strokeWidth={5.5} strokeLinecap="round" fill="none" />
        <Path d="M63 74 C 52 70, 44 74, 35 66" stroke={artworkColor("#E8485F")} strokeWidth={3.5} strokeLinecap="round" fill="none" />
        <Path d="M84 43 C 90 34, 90 28, 97 21 M86 41 C 96 40, 102 44, 110 40" stroke={artworkColor("#B9A3C9")} strokeWidth={3} strokeLinecap="round" fill="none" />
        <Circle cx={84} cy={43} r={8} fill={artworkColor("#8E1730")} />
        <Circle cx={81.5} cy={40.5} r={2.2} fill={white} opacity={0.7} />
      </G>}
      {detail === "tia" && <G>
        <Circle cx={98} cy={80} r={28} fill={white} />
        <Circle cx={98} cy={80} r={24} fill={artworkColor("#4C7FE0")} />
        <Circle cx={98} cy={80} r={18} fill={artworkColor("#EDF3FE")} />
        <Path d="M98 69 L98 80 L106 85" stroke={artworkColor("#23509F")} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </G>}
      {detail === "dementia" && <G>
        {([[106, 22, 5, 1], [116, 34, 4, 0.8], [98, 6, 4, 0.85], [114, 8, 3.5, 0.6], [126, 20, 3, 0.45], [122, -2, 2.2, 0.35]] as const).map(([cx, cy, r, opacity]) => (
          <Circle key={cx + "," + cy} cx={cx} cy={cy} r={r} fill={artworkColor("#9A58D8")} opacity={opacity} />
        ))}
      </G>}
      {detail === "alzheimers" && <G>
        <Path d="M66 36 c 5 -6, 13 -4, 14 2 c 7 1, 7 10, 0 12 c -3 6, -12 5, -13 -1 c -7 -1, -7 -10, -1 -13 Z" fill={`url(#${uid}a)`} />
        <Path d="M92 62 c 4 -5, 10 -3, 11 1 c 6 1, 6 8, 0 10 c -3 4, -9 4, -10 -1 c -6 -1, -6 -8, -1 -10 Z" fill={`url(#${uid}a)`} />
        <Path d="M30 60 c 4 -5, 11 -3, 12 2 c 6 1, 6 8, 0 10 c -3 5, -10 4, -11 -1 c -6 -1, -6 -8, -1 -11 Z" fill={`url(#${uid}a)`} />
        <Circle cx={58} cy={78} r={5} fill={`url(#${uid}a)`} />
        <Circle cx={96} cy={32} r={4.5} fill={`url(#${uid}a)`} />
        <Circle cx={46} cy={38} r={4} fill={`url(#${uid}a)`} />
      </G>}
      {detail === "parkinsons" && <G>
        <Circle cx={68} cy={76} r={27} fill={`url(#${uid}g)`} />
        <Circle cx={68} cy={76} r={6} fill={artworkColor("#EFFFF8")} />
        <Path d="M84 104 q 5 -9, 10 0 t 10 0 t 10 0 t 10 0" stroke={white} strokeWidth={9} strokeLinecap="round" fill="none" />
        <Path d="M84 104 q 5 -9, 10 0 t 10 0 t 10 0 t 10 0" stroke={artworkColor("#2F9470")} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      </G>}
    </G>
  );
}

function OrganArt({ kind, uid, size, detail }: { kind: Exclude<ArtworkKind, "other">; uid: string; size: number; detail?: string }) {
  const body = `url(#${uid}b)`;
  const tube = `url(#${uid}t)`;
  const shadow = <Ellipse cx={100} cy={188} rx={54} ry={6} fill={artworkColor("#2A1836")} opacity={0.12} />;
  const [light, mid, dark] = kind === "joint" ? ["#FFF8EC", "#EAD8BD", "#B89B76"]
    : detail === "renal-failure" ? ["#EADFD3", "#B59C84", "#6E5847"] : palettes[kind];
  const defs = (
    <Defs>
      <RadialGradient id={uid + "b"} cx="34%" cy="28%" r="80%" fx="34%" fy="28%">
        <Stop offset="0" stopColor={artworkColor(light)} />
        <Stop offset="0.5" stopColor={artworkColor(mid)} />
        <Stop offset="1" stopColor={artworkColor(dark)} />
      </RadialGradient>
      <LinearGradient id={uid + "t"} gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="170" y2="200">
        <Stop offset="0" stopColor={artworkColor(light)} />
        <Stop offset="0.55" stopColor={artworkColor(mid)} />
        <Stop offset="1" stopColor={artworkColor(dark)} />
      </LinearGradient>
      <RadialGradient id={uid + "c"} cx="40%" cy="35%" r="75%">
        <Stop offset="0" stopColor={artworkColor("#F1E3FF")} />
        <Stop offset="0.6" stopColor={artworkColor("#B98BE6")} />
        <Stop offset="1" stopColor={artworkColor("#7A45B0")} />
      </RadialGradient>
      {detail === "stroke" && <RadialGradient id={uid + "h"} cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor={artworkColor("#FF6B7F")} stopOpacity={0.95} />
        <Stop offset="1" stopColor={artworkColor("#E0445F")} stopOpacity={0} />
      </RadialGradient>}
      {detail === "alzheimers" && <RadialGradient id={uid + "a"} cx="35%" cy="30%" r="80%">
        <Stop offset="0" stopColor={artworkColor("#FFE3A8")} />
        <Stop offset="1" stopColor={artworkColor("#E08A2B")} />
      </RadialGradient>}
      {detail === "parkinsons" && <RadialGradient id={uid + "g"} cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor={artworkColor("#B9FFE0")} />
        <Stop offset="0.4" stopColor={artworkColor("#4FC79A")} stopOpacity={0.85} />
        <Stop offset="1" stopColor={artworkColor("#3FA57F")} stopOpacity={0} />
      </RadialGradient>}
      {detail === "dementia" && <Mask id={uid + "m"} maskUnits="userSpaceOnUse" x={0} y={0} width={200} height={200}>
        <Rect x={0} y={0} width={200} height={200} fill="#FFFFFF" />
        {([[169, 66, 24], [143, 46, 11], [145, 75, 6.5], [171, 99, 9], [154, 92, 4.5], [127, 55, 4.5]] as const).map(([cx, cy, r]) => (
          <Circle key={cx + "," + cy} cx={cx} cy={cy} r={r} fill="#000000" />
        ))}
      </Mask>}
    </Defs>
  );
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" accessible={false}>
      {defs}
      {shadow}
      {kind === "heart" && <G>
        <Path d="M96 76 C 92 44, 108 24, 128 25 C 146 26, 154 42, 150 60" stroke={tube} strokeWidth={21} strokeLinecap="round" fill="none" />
        <Path d="M112 30 L 107 11 M127 25 L 129 8 M141 30 L 151 15" stroke={tube} strokeWidth={9} strokeLinecap="round" fill="none" />
        <Path d="M84 80 C 74 60, 62 52, 47 56" stroke={artworkColor("#B62E4E")} strokeWidth={17} strokeLinecap="round" fill="none" />
        <Path d="M134 82 L 139 46" stroke={artworkColor("#A7233F")} strokeWidth={14} strokeLinecap="round" fill="none" />
        <Path d="M96 186 C 68 172, 38 142, 34 110 C 30 82, 50 64, 74 66 C 88 67, 96 74, 102 82 C 112 70, 128 64, 146 70 C 170 78, 178 104, 168 130 C 158 156, 128 176, 96 186 Z" fill={body} />
        <Path d="M104 86 C 100 120, 92 152, 84 178 M72 92 C 62 110, 60 130, 68 150 M140 92 C 150 112, 148 134, 136 152" stroke={artworkColor("#7A1232")} strokeOpacity={0.4} strokeWidth={3} strokeLinecap="round" fill="none" />
        <Shine cx={66} cy={94} rx={17} ry={10} />
      </G>}
      {kind === "lung" && <G>
        <Path d="M100 16 L100 70 M100 66 C 92 80, 80 84, 68 92 M100 66 C 108 80, 120 84, 132 92" stroke={tube} strokeWidth={14} strokeLinecap="round" fill="none" />
        <Path d="M94 26h12 M94 36h12 M94 46h12 M94 56h12" stroke={artworkColor("#FFFFFF")} strokeOpacity={0.45} strokeWidth={2.5} strokeLinecap="round" />
        <Path d="M86 84 C 70 72, 44 80, 33 110 C 23 140, 27 172, 48 181 C 66 188, 86 178, 90 160 C 94 140, 95 102, 86 84 Z" fill={body} />
        <Path d="M114 84 C 130 72, 156 80, 167 110 C 177 140, 173 172, 152 181 C 134 188, 114 178, 110 160 C 106 140, 105 102, 114 84 Z" fill={body} />
        <Path d="M80 96 C 70 110, 62 120, 50 128 M72 112 C 74 130, 66 146, 58 160 M120 96 C 130 110, 138 120, 150 128 M128 112 C 126 130, 134 146, 142 160" stroke={artworkColor("#DCEEFF")} strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" fill="none" />
        <Shine cx={52} cy={106} rx={12} ry={18} rotate={20} />
        <Shine cx={128} cy={104} rx={8} ry={13} rotate={20} />
      </G>}
      {kind === "brain" && <G>
        <Path d="M112 146 C 112 164, 108 176, 104 188" stroke={tube} strokeWidth={15} strokeLinecap="round" fill="none" />
        <Path d="M112 146 C 120 172, 156 174, 166 150 C 168 140, 140 136, 112 146 Z" fill={artworkColor(dark)} />
        <G mask={detail === "dementia" ? `url(#${uid}m)` : undefined}>
        <Path d="M38 112 C 28 78, 56 44, 96 42 C 140 40, 174 66, 172 104 C 171 128, 156 146, 136 150 C 120 153, 108 150, 96 155 C 84 160, 66 160, 54 150 C 44 142, 40 128, 38 112 Z" fill={body} />
        <Path d="M60 82 C 70 70, 84 76, 88 64 M100 56 C 104 70, 120 66, 126 80 M142 70 C 136 84, 150 90, 157 102 M50 106 C 62 98, 70 112, 82 106 C 92 100, 96 112, 108 108 M116 96 C 126 88, 136 100, 150 96 M60 132 C 72 124, 84 138, 98 128 M110 124 C 122 118, 134 130, 152 122 M78 88 C 84 98, 96 90, 102 100 M68 118 C 90 110, 110 116, 132 108" stroke={artworkColor("#4A1F7A")} strokeOpacity={0.42} strokeWidth={3.5} strokeLinecap="round" fill="none" />
        <Shine cx={70} cy={66} rx={18} ry={9} rotate={-24} />
        </G>
        <BrainDetail detail={detail} uid={uid} />
      </G>}
      {kind === "kidney" && <G>
        <Path d="M94 108 C 72 106, 56 98, 34 94" stroke={artworkColor("#CF4A63")} strokeWidth={10} strokeLinecap="round" fill="none" />
        <Path d="M95 120 C 74 124, 56 122, 32 118" stroke={artworkColor("#5E6FD0")} strokeWidth={10} strokeLinecap="round" fill="none" />
        <Path d="M98 132 C 86 152, 82 170, 84 194" stroke={artworkColor("#E7A04E")} strokeWidth={8} strokeLinecap="round" fill="none" />
        <Path d="M122 28 C 162 28, 178 70, 172 110 C 166 150, 138 178, 108 172 C 84 168, 80 146, 94 132 C 104 122, 104 106, 92 96 C 76 82, 82 28, 122 28 Z" fill={body} />
        <Shine cx={128} cy={54} rx={18} ry={10} rotate={-20} />
        {detail === "dialysis" && <G>
          <Circle cx={142} cy={124} r={31} fill={artworkColor("#FFFFFF")} />
          <Circle cx={142} cy={124} r={27} fill={artworkColor("#4C7FE0")} />
          <Path d="M129 119 A 14 14 0 0 1 154 116 M155 129 A 14 14 0 0 1 130 132" stroke={artworkColor("#FFFFFF")} strokeWidth={4.5} strokeLinecap="round" fill="none" />
          <Path d="M156 107 L155 118 L145 115 M128 141 L129 130 L139 133" stroke={artworkColor("#FFFFFF")} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </G>}
      </G>}
      {kind === "drop" && <G>
        <Path d="M100 22 C 100 22, 152 88, 152 126 C 152 158, 128 180, 100 180 C 72 180, 48 158, 48 126 C 48 88, 100 22, 100 22 Z" fill={body} />
        <Path d="M70 130 C 69 116, 75 102, 82 92" stroke={artworkColor("#FFFFFF")} strokeOpacity={0.85} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Rect x={104} y={118} width={22} height={22} rx={5} fill={artworkColor("#FFFFFF")} opacity={0.9} transform="rotate(14 115 129)" />
        <Rect x={88} y={138} width={16} height={16} rx={4} fill={artworkColor("#FFFFFF")} opacity={0.7} transform="rotate(-10 96 146)" />
      </G>}
      {kind === "blood" && <G>
        <G transform="rotate(-24 126 70)">
          <Ellipse cx={126} cy={70} rx={50} ry={34} fill={body} />
          <Ellipse cx={126} cy={72} rx={24} ry={14} fill={artworkColor(dark)} opacity={0.35} />
        </G>
        <G transform="rotate(14 82 128)">
          <Ellipse cx={82} cy={128} rx={62} ry={42} fill={body} />
          <Ellipse cx={82} cy={131} rx={30} ry={17} fill={artworkColor(dark)} opacity={0.35} />
        </G>
        <Shine cx={62} cy={112} rx={16} ry={7} rotate={14} />
      </G>}
      {kind === "joint" && <G>
        <Path d="M84 8 h32 v52 c14 4 22 14 20 26 c-2 10 -14 14 -36 14 c-22 0 -34 -4 -36 -14 c-2 -12 6 -22 20 -26 z" fill={body} />
        <Ellipse cx={100} cy={104} rx={38} ry={9} fill={`url(#${uid}c)`} />
        <Path d="M66 116 c2 -6 16 -8 34 -8 c18 0 32 2 34 8 c2 10 -6 18 -18 20 v52 h-32 v-52 c-12 -2 -20 -10 -18 -20 z" fill={body} />
        <Shine cx={90} cy={34} rx={4} ry={16} rotate={0} />
      </G>}
    </Svg>
  );
}
