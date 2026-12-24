import React, { useId } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { artworkBackdrop, artworkColor, themeSurface } from "../themeColors";
import type { SceneName } from "../lessonScenes";
import { ConditionArtwork } from "./ConditionArtwork";

// Simple, friendly drawings that sit above a lesson. They carry no words, numbers
// or instructions: the approved text below always does the teaching.
const ink = "#4A3560";
const paints = {
  purple: ["#D9BDF6", "#9A62D3", "#5F2F92"],
  rose: ["#FFB9C6", "#E4536F", "#96203F"],
  blue: ["#BFE0FF", "#4F95EA", "#2154A8"],
  green: ["#B5F0D6", "#38B089", "#14684E"],
  gold: ["#FFE4A6", "#F0A63A", "#B0661A"],
  cream: ["#FFFFFF", "#FBF5FF", "#E2D5EF"],
  skin: ["#E3AE86", "#C68A60", "#A66C46"],
  deep: ["#A8714C", "#82523A", "#623A28"],
} as const;
type Paint = keyof typeof paints;
type Fill = (paint: Paint) => string;

function Shine({ x, y, rx = 9, ry = 5, r = -30, o = 0.5 }: { x: number; y: number; rx?: number; ry?: number; r?: number; o?: number }) {
  return <Ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#FFFFFF" opacity={o} transform={`rotate(${r} ${x} ${y})`} />;
}

type FaceKind = "smile" | "droop" | "worried" | "concern" | "open" | "calm" | "flat";
type PersonProps = { f: Fill; x: number; y: number; s?: number; skin?: Paint; shirt?: Paint; hair?: string; style?: "bun" | "short" | "elder" | "bald"; face?: FaceKind; tilt?: number; body?: boolean };

/** Head and shoulders. The origin is the bottom centre of the chin. */
function Person({ f, x, y, s = 1, skin = "skin", shirt = "purple", hair = "#33202F", style = "short", face = "smile", tilt = 0, body = true }: PersonProps) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      {body && <Path d="M-42 74 C-44 34 -26 14 0 14 C26 14 44 34 42 74 Z" fill={f(shirt)} />}
      {body && <Path d="M-9 -4 H9 V14 C9 24 -9 24 -9 14 Z" fill={paints[skin][2]} />}
      <G transform={`rotate(${tilt} 0 0)`}>
        {style === "bun" && <Circle cx={0} cy={-56} r={12} fill={hair} />}
        {style === "bun" && <Path d="M-26 -22 C-31 -52 -14 -56 0 -56 C14 -56 31 -52 26 -22 C28 -10 22 -2 20 -4 L-20 -4 C-22 -2 -28 -10 -26 -22 Z" fill={hair} />}
        <Circle cx={-23} cy={-21} r={5} fill={paints[skin][1]} /><Circle cx={23} cy={-21} r={5} fill={paints[skin][1]} />
        <Path d="M-23 -26 C-23 -44 -13 -50 0 -50 C13 -50 23 -44 23 -26 C23 -8 12 3 0 3 C-12 3 -23 -8 -23 -26 Z" fill={f(skin)} />
        {style === "bun" && <Path d="M-24 -27 C-22 -47 -8 -53 4 -51 C18 -50 24 -42 24 -27 C16 -30 10 -36 6 -42 C-2 -34 -14 -30 -24 -27 Z" fill={hair} />}
        {style === "short" && <Path d="M-25 -25 C-28 -48 -12 -56 2 -55 C18 -54 28 -44 25 -25 C22 -32 20 -37 16 -39 C4 -36 -10 -36 -18 -40 C-21 -36 -23 -32 -25 -25 Z" fill={hair} />}
        {style === "elder" && <Path d="M-27 -22 C-32 -46 -16 -57 0 -56 C16 -57 32 -46 27 -22 C25 -30 22 -36 17 -40 C8 -44 -8 -44 -17 -40 C-22 -36 -25 -30 -27 -22 Z" fill="#E9E3EE" />}
        <Face kind={face} />
      </G>
    </G>
  );
}

const mouths: Record<Exclude<FaceKind, "concern">, string> = {
  smile: "M-8 -11 Q0 -4 8 -11", calm: "M-8 -11 Q0 -4 8 -11", open: "M-6 -11 Q0 -3 6 -11 Z",
  worried: "M-6 -8 Q0 -12 6 -8", flat: "M-6 -9 H6", droop: "M-9 -11 Q-3 -8 3 -8 Q8 -7 11 -2",
};

function Face({ kind }: { kind: FaceKind }) {
  const line = { stroke: ink, strokeLinecap: "round" as const, fill: "none" };
  return (
    <G>
      {kind === "calm"
        ? <Path d="M-13 -23 Q-9 -20 -5 -23 M5 -23 Q9 -20 13 -23" {...line} strokeWidth={2.4} />
        : <G><Circle cx={-9} cy={-23} r={2.7} fill={ink} /><Circle cx={9} cy={kind === "droop" ? -21 : -23} r={2.7} fill={ink} /></G>}
      {kind === "droop" && <Path d="M4 -27 Q10 -27 14 -22" {...line} strokeWidth={2} />}
      {(kind === "worried" || kind === "concern") && <Path d="M-14 -29 L-6 -32 M14 -29 L6 -32" {...line} strokeWidth={2.2} />}
      {kind === "concern" ? <Ellipse cx={0} cy={-9} rx={3.6} ry={4.2} fill={ink} />
        : <Path d={mouths[kind]} {...line} fill={kind === "open" ? ink : "none"} strokeWidth={2.6} />}
      {kind !== "droop" && <G opacity={0.35}><Circle cx={-14} cy={-14} r={3.6} fill="#E4536F" /><Circle cx={14} cy={-14} r={3.6} fill="#E4536F" /></G>}
    </G>
  );
}

function Tick({ x, y, s = 1, color = "#FFFFFF", w = 4 }: { x: number; y: number; s?: number; color?: string; w?: number }) {
  return <Path d={`M${x - 7 * s} ${y} L${x - 2 * s} ${y + 5.5 * s} L${x + 8 * s} ${y - 6 * s}`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
}
function Heart({ x, y, s = 1, fill }: { x: number; y: number; s?: number; fill: string }) {
  return <Path transform={`translate(${x} ${y}) scale(${s})`} d="M0 14 C-18 2 -20 -12 -10 -15 C-4 -16 0 -11 0 -8 C0 -11 4 -16 10 -15 C20 -12 18 2 0 14 Z" fill={fill} />;
}
function Drop({ x, y, s = 1, fill }: { x: number; y: number; s?: number; fill: string }) {
  return <Path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -22 C0 -22 17 0 17 12 C17 22 9 29 0 29 C-9 29 -17 22 -17 12 C-17 0 0 -22 0 -22 Z" fill={fill} />;
}
function Bottle({ f, x, y, s = 1, paint = "gold" }: { f: Fill; x: number; y: number; s?: number; paint?: Paint }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Rect x={-20} y={-34} width={40} height={60} rx={9} fill={f(paint)} />
      <Rect x={-23} y={-48} width={46} height={17} rx={6} fill={f("cream")} />
      <Rect x={-20} y={-18} width={40} height={26} fill="#FFFFFF" opacity={0.92} />
      <Path d="M-4 -5 H4 M0 -9 V-1" stroke={paints.rose[1]} strokeWidth={4.5} strokeLinecap="round" />
    </G>
  );
}
function Pill({ f, x, y, r = 0, a = "rose" }: { f: Fill; x: number; y: number; r?: number; a?: Paint }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${r})`}>
      <Rect x={-15} y={-7} width={30} height={14} rx={7} fill={f("cream")} />
      <Path d="M0 -7 H8 A7 7 0 0 1 8 7 H0 Z" fill={f(a)} />
      <Shine x={-6} y={-3} rx={4} ry={1.4} r={0} />
    </G>
  );
}
function Clock({ f, x, y, r = 40, paint = "purple", hands = "M0 -20 V0 L13 9" }: { f: Fill; x: number; y: number; r?: number; paint?: Paint; hands?: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${r / 40})`}>
      <Circle r={40} fill={f(paint)} /><Circle r={31} fill="#FFFFFF" />
      {[0, 90, 180, 270].map((a) => <Path key={a} transform={`rotate(${a})`} d="M0 -26 V-22" stroke="#C9B6DC" strokeWidth={3} strokeLinecap="round" />)}
      <Path d={hands} fill="none" stroke={ink} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle r={3.6} fill={paints.rose[1]} />
    </G>
  );
}
function Phone({ f, x, y, s = 1, r = 0 }: { f: Fill; x: number; y: number; s?: number; r?: number }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <Rect x={-27} y={-50} width={54} height={100} rx={12} fill={f("purple")} />
      <Rect x={-22} y={-42} width={44} height={84} rx={7} fill="#FFFFFF" />
      <Circle cx={0} cy={-6} r={17} fill={f("green")} />
      <Path d="M-7 -13 C-10 -6 -1 6 7 3 L4 -3 L0 -2 C-2 -4 -3 -6 -3 -8 L-1 -11 Z" fill="#FFFFFF" />
      <Rect x={-12} y={21} width={24} height={5} rx={2.5} fill="#E2D5EF" /><Rect x={-8} y={30} width={16} height={5} rx={2.5} fill="#E2D5EF" />
    </G>
  );
}
function Notebook({ f, x, y, s = 1, paint = "purple" }: { f: Fill; x: number; y: number; s?: number; paint?: Paint }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Rect x={-42} y={-52} width={84} height={104} rx={12} fill={f(paint)} />
      <Rect x={-34} y={-42} width={68} height={86} rx={6} fill="#FFFFFF" />
      <Rect x={-16} y={-59} width={32} height={16} rx={6} fill={f("gold")} />
      {[-20, 2, 24].map((row, i) => <G key={row}>
        <Circle cx={-20} cy={row} r={7.5} fill={i < 2 ? paints.green[1] : "#EADFF4"} />
        {i < 2 && <Tick x={-20.4} y={row + 0.5} s={0.5} w={2.4} />}
        <Rect x={-6} y={row - 3} width={i === 1 ? 24 : 32} height={6} rx={3} fill="#DCCDEB" />
      </G>)}
    </G>
  );
}
function House({ f, x, y, s = 1 }: { f: Fill; x: number; y: number; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Path d="M-46 -12 L0 -50 L46 -12 V42 Q46 50 38 50 H-38 Q-46 50 -46 42 Z" fill="#E6D3F5" />
      <Rect x={22} y={-62} width={14} height={28} rx={3} fill={paints.rose[2]} />
      <Path d="M-60 -14 L-5 -62 Q0 -66 5 -62 L60 -14 Q56 -4 46 -8 L0 -46 L-46 -8 Q-56 -4 -60 -14 Z" fill={f("rose")} />
      <Path d="M-14 50 V18 A14 14 0 0 1 14 18 V50 Z" fill={f("purple")} /><Circle cx={7} cy={30} r={2.6} fill="#FFE4A6" />
      <Rect x={-38} y={6} width={17} height={18} rx={4} fill="#FFD983" /><Rect x={21} y={6} width={17} height={18} rx={4} fill="#FFD983" />
    </G>
  );
}
function Sun({ f, x, y, r = 18 }: { f: Fill; x: number; y: number; r?: number }) {
  return <G transform={`translate(${x} ${y})`}>
    {Array.from({ length: 8 }, (_, i) => <Path key={i} transform={`rotate(${i * 45})`} d={`M0 ${-r - 6} V${-r - 12}`} stroke={paints.gold[1]} strokeWidth={4.5} strokeLinecap="round" />)}
    <Circle r={r} fill={f("gold")} /><Shine x={-r * 0.35} y={-r * 0.4} rx={r * 0.3} ry={r * 0.18} />
  </G>;
}
function Moon({ f, x, y, s = 1 }: { f: Fill; x: number; y: number; s?: number }) {
  return <G transform={`translate(${x} ${y}) scale(${s})`}><Path d="M7 -20 A21 21 0 1 0 20 9 A17 17 0 0 1 7 -20 Z" fill={f("blue")} /><Circle cx={22} cy={-15} r={2.6} fill={paints.gold[1]} /><Circle cx={29} cy={-3} r={1.8} fill={paints.gold[1]} /></G>;
}
function Bubble({ x, y, w, h, fill, flip, children }: { x: number; y: number; w: number; h: number; fill: string; flip?: boolean; children?: React.ReactNode }) {
  const tail = flip ? `M${x + w - 24} ${y + h - 3} L${x + w - 10} ${y + h + 13} L${x + w - 38} ${y + h - 3} Z` : `M${x + 24} ${y + h - 3} L${x + 10} ${y + h + 13} L${x + 38} ${y + h - 3} Z`;
  const edge = fill === "#FFFFFF" ? "#E3D5F0" : fill;
  return <G><Rect x={x} y={y} width={w} height={h} rx={Math.min(18, h / 2)} fill={edge} stroke={edge} strokeWidth={4} /><Path d={tail} fill={fill} stroke={edge} strokeWidth={2} /><Rect x={x} y={y} width={w} height={h} rx={Math.min(18, h / 2)} fill={fill} />{children}</G>;
}
function Glass({ f, x, y, s = 1 }: { f: Fill; x: number; y: number; s?: number }) {
  return <G transform={`translate(${x} ${y}) scale(${s})`}>
    <Path d="M-17 -26 H17 L13 26 Q12 30 8 30 H-8 Q-12 30 -13 26 Z" fill="#FFFFFF" opacity={0.85} />
    <Path d="M-15 -8 H15 L12 25 Q11 28 8 28 H-8 Q-11 28 -12 25 Z" fill={f("blue")} opacity={0.85} />
    <Path d="M-9 0 L-7 18" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" opacity={0.7} />
  </G>;
}
function Shield({ f, x, y, s = 1, paint = "green" }: { f: Fill; x: number; y: number; s?: number; paint?: Paint }) {
  return <G transform={`translate(${x} ${y}) scale(${s})`}><Path d="M0 -36 C10 -28 22 -25 31 -25 C32 4 22 26 0 37 C-22 26 -32 4 -31 -25 C-22 -25 -10 -28 0 -36 Z" fill={f(paint)} /><Tick x={-0.5} y={1} s={1.5} w={7} /><Shine x={-15} y={-14} rx={7} ry={3.5} /></G>;
}
function Alert({ f, x, y, s = 1 }: { f: Fill; x: number; y: number; s?: number }) {
  return <G transform={`translate(${x} ${y}) scale(${s})`}><Path d="M-7 -29 Q0 -39 7 -29 L34 19 Q38 30 27 31 H-27 Q-38 30 -34 19 Z" fill={f("rose")} /><Path d="M0 -14 V5" stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" /><Circle cx={0} cy={19} r={4.6} fill="#FFFFFF" /></G>;
}

function SceneArt({ name, topicId, f }: { name: Exclude<SceneName, "organ">; topicId: string; f: Fill }) {
  switch (name) {
    case "together": return <>
      <Person f={f} x={132} y={104} s={1.02} style="bun" skin="deep" shirt="purple" tilt={6} />
      <Person f={f} x={196} y={112} s={0.96} style="elder" skin="skin" shirt="blue" face="calm" tilt={-6} />
      <Path d="M150 166 C166 146 188 142 214 150" stroke={paints.purple[2]} strokeWidth={17} strokeLinecap="round" fill="none" />
      <Circle cx={217} cy={151} r={9.5} fill={f("deep")} />
      <Heart x={166} y={36} s={0.9} fill={f("rose")} />
      <Prop topicId={topicId} f={f} />
    </>;
    case "dailyLife": return <>
      <Person f={f} x={158} y={104} s={1.06} style="elder" skin="deep" shirt="green" />
      {([[70, 58, "blue"], [62, 126, "gold"], [252, 58, "rose"], [260, 126, "purple"]] as const).map(([x, y, p]) => <G key={p}><Circle cx={x} cy={y} r={27} fill="#FFFFFF" opacity={0.95} /><Circle cx={x} cy={y} r={22} fill={f(p)} /></G>)}
      <Path d="M60 53 H80 M60 61 H73" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
      <G transform="translate(54 129) rotate(12)"><Ellipse cy={-4} rx={5} ry={8} fill="#FFFFFF" /><Ellipse cy={8} rx={3.6} ry={3.8} fill="#FFFFFF" /></G><G transform="translate(70 122) rotate(12)"><Ellipse cy={-4} rx={5} ry={8} fill="#FFFFFF" /><Ellipse cy={8} rx={3.6} ry={3.8} fill="#FFFFFF" /></G>
      <Path d="M240 58 C246 49 258 49 264 58 C258 67 246 67 240 58 Z" fill="#FFFFFF" /><Circle cx={252} cy={58} r={4} fill={paints.rose[2]} />
      <Path d="M252 118 V128 M257 118 V128 M254.5 128 V136 M267 118 V136" stroke="#FFFFFF" strokeWidth={3.2} strokeLinecap="round" />
    </>;
    case "notice": return <>
      <Notebook f={f} x={138} y={96} s={1.12} />
      <G transform="translate(212 104)"><Path d="M20 22 L40 44" stroke={paints.gold[2]} strokeWidth={13} strokeLinecap="round" /><Circle r={32} fill={f("gold")} /><Circle r={24} fill="#EAF5FF" /><Path d="M-15 0 C-8 -11 8 -11 15 0 C8 11 -8 11 -15 0 Z" fill="#FFFFFF" /><Circle r={6.5} fill={f("purple")} /><Shine x={-9} y={-12} rx={7} ry={3} o={0.9} /></G>
    </>;
    case "scale": return <>
      <Notebook f={f} x={106} y={88} s={0.95} paint="rose" />
      <G transform="translate(204 118)"><Rect x={-52} y={-18} width={104} height={52} rx={16} fill={f("purple")} /><Rect x={-46} y={-22} width={92} height={42} rx={13} fill={f("cream")} />
        <Path d="M-22 6 A22 22 0 0 1 22 6 Z" fill="#FFFFFF" /><Path d="M-22 6 A22 22 0 0 1 22 6" fill="none" stroke={paints.purple[1]} strokeWidth={4} strokeLinecap="round" /><Path d="M0 6 L9 -8" stroke={paints.rose[1]} strokeWidth={4} strokeLinecap="round" /></G>
      <Heart x={206} y={54} s={1.35} fill={f("rose")} /><Path d="M186 54 H197 L202 44 L209 64 L214 54 H226" fill="none" stroke="#FFFFFF" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
    </>;
    case "fluid": return <>
      <Person f={f} x={160} y={78} s={1.4} style="short" skin="deep" shirt="purple" face="flat" />
      <G transform="translate(160 140) scale(1.12)">
        <Path d="M-4 -18 C-19 -20 -26 2 -25 22 C-14 29 -5 23 -4 12 Z" fill="#FFFFFF" /><Path d="M4 -18 C19 -20 26 2 25 22 C14 29 5 23 4 12 Z" fill="#FFFFFF" />
        <Path d="M-25 9 C-18 13 -10 7 -4 10 V12 C-5 23 -14 29 -25 22 Z" fill={paints.blue[1]} /><Path d="M25 9 C18 13 10 7 4 10 V12 C5 23 14 29 25 22 Z" fill={paints.blue[1]} />
        <Heart x={0} y={12} s={0.62} fill={f("rose")} />
      </G>
      <Drop x={72} y={88} s={1.05} fill={f("blue")} /><Shine x={66} y={94} rx={3.5} ry={7} r={14} /><Drop x={100} y={130} s={0.6} fill={f("blue")} />
      <Drop x={250} y={92} s={0.95} fill={f("blue")} /><Shine x={245} y={97} rx={3} ry={6} r={14} /><Drop x={222} y={132} s={0.55} fill={f("blue")} />
    </>;
    case "breath": return <>
      <Person f={f} x={116} y={106} s={1.08} style="short" skin="skin" shirt="blue" face="concern" />
      <Path d="M156 72 H214 C236 72 236 44 218 44 C207 44 204 54 211 58" fill="none" stroke={paints.blue[1]} strokeWidth={9} strokeLinecap="round" />
      <Path d="M160 94 H248 C272 94 272 66 254 66" fill="none" stroke="#8FC4F7" strokeWidth={9} strokeLinecap="round" />
      <Path d="M160 116 H222 C242 116 242 140 225 140 C216 140 213 133 217 128" fill="none" stroke={paints.blue[1]} strokeWidth={9} strokeLinecap="round" />
    </>;
    case "oxygen": return <>
      <G transform="translate(118 94)"><Rect x={-26} y={-42} width={52} height={106} rx={24} fill={f("green")} /><Rect x={-10} y={-58} width={20} height={20} rx={5} fill={f("cream")} /><Path d="M-20 -55 H20" stroke={paints.gold[1]} strokeWidth={8} strokeLinecap="round" /><Rect x={-26} y={-8} width={52} height={26} fill="#FFFFFF" opacity={0.92} />
        <Circle cx={-7} cy={5} r={7} fill="none" stroke={paints.green[2]} strokeWidth={3.6} /><Circle cx={8} cy={5} r={7} fill="none" stroke={paints.green[2]} strokeWidth={3.6} /><Shine x={-14} y={-24} rx={4} ry={9} r={10} /></G>
      <Path d="M138 38 C176 30 172 70 186 90" fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.9} />
      <G transform="translate(216 98)"><Circle r={42} fill="#FFFFFF" /><Path d="M2 -28 C8 -14 22 -8 20 10 C19 23 9 29 0 29 C-10 29 -19 22 -19 10 C-19 0 -12 -4 -10 -14 C-5 -10 -2 -10 2 -28 Z" fill={f("gold")} /><Path d="M1 2 C5 9 10 11 9 18 C8 24 4 26 0 26 C-5 26 -9 23 -9 18 C-9 12 -2 10 1 2 Z" fill={paints.rose[1]} />
        <Circle r={42} fill="none" stroke={paints.rose[1]} strokeWidth={8} /><Path d="M-29 -29 L29 29" stroke={paints.rose[1]} strokeWidth={8} /></G>
    </>;
    case "twoTypes": return <>
      {([[104, false], [216, true]] as const).map(([x, blocked]) => <G key={x} transform={`translate(${x} 96)`}>
        <Circle r={46} fill="#FFFFFF" opacity={0.95} /><Circle r={40} fill={f(blocked ? "purple" : "green")} />
        <Circle cx={0} cy={-6} r={11} fill="#FFFFFF" /><Path d="M-5 -2 L-8 20 H8 L5 -2 Z" fill="#FFFFFF" /><Shine x={-20} y={-22} rx={8} ry={4.5} />
        <G transform={blocked ? "translate(44 -38) rotate(18)" : "translate(-44 -38) rotate(-20)"} opacity={blocked ? 1 : 0.42}>
          <Circle r={13} fill={f("gold")} /><Circle r={5.5} fill="#FFFFFF" /><Path d="M0 12 V36 M0 28 H8 M0 36 H10" stroke={paints.gold[1]} strokeWidth={6} strokeLinecap="round" fill="none" />
        </G>
      </G>)}
    </>;
    case "low": case "high": {
      const high = name === "high";
      return <>
        <Drop x={128} y={86} s={2.35} fill={f("rose")} /><Shine x={104} y={102} rx={6} ry={17} r={16} />
        {(high ? [[112, 90], [134, 84], [124, 108], [146, 108], [106, 122], [130, 130], [152, 128], [126, 66]] : [[120, 118], [142, 122]]).map(([x, y]) => <Rect key={x + "," + y} x={x - 7} y={y - 7} width={14} height={14} rx={4} fill="#FFFFFF" opacity={0.95} transform={`rotate(${x % 30} ${x} ${y})`} />)}
        <G transform="translate(222 94)"><Circle r={36} fill="#FFFFFF" /><Circle r={30} fill={f(high ? "gold" : "blue")} /><Path d={high ? "M0 15 V-14 M-12 -3 L0 -15 L12 -3" : "M0 -15 V14 M-12 3 L0 15 L12 3"} fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" /></G>
      </>;
    }
    case "records": return <>
      <G transform="translate(110 98)"><Rect x={-36} y={-52} width={72} height={102} rx={20} fill={f("purple")} /><Rect x={-26} y={-40} width={52} height={42} rx={9} fill="#EAF5FF" /><Drop x={0} y={-20} s={0.5} fill={f("rose")} /><Circle cx={0} cy={24} r={11} fill={f("cream")} /><Rect x={-7} y={48} width={14} height={18} rx={3} fill="#FFFFFF" /></G>
      <G transform="translate(214 92)"><Rect x={-54} y={-46} width={108} height={92} rx={16} fill="#FFFFFF" /><Path d="M-40 24 C-28 24 -26 -10 -14 -6 C-2 -2 0 20 12 8 C22 -2 24 -22 40 -20" fill="none" stroke={paints.green[1]} strokeWidth={6} strokeLinecap="round" /><Circle cx={40} cy={-20} r={6} fill={paints.green[2]} /><Path d="M-40 35 H40" stroke="#E2D5EF" strokeWidth={4} strokeLinecap="round" /></G>
    </>;
    case "labs": return <>
      <G transform="translate(116 94) rotate(-10)"><Path d="M-16 -46 H16 V34 A16 16 0 0 1 -16 34 Z" fill="#FFFFFF" /><Path d="M-13 -6 H13 V34 A13 13 0 0 1 -13 34 Z" fill={f("rose")} /><Rect x={-21} y={-58} width={42} height={18} rx={6} fill={f("purple")} /><Path d="M-7 4 V28" stroke="#FFFFFF" strokeWidth={3.5} strokeLinecap="round" opacity={0.6} /></G>
      <G transform="translate(206 102)"><Path d="M-32 -34 H32 L27 36 Q26 42 20 42 H-20 Q-26 42 -27 36 Z" fill="#FFFFFF" /><Path d="M-29 -4 H29 L25 34 Q24 39 19 39 H-19 Q-24 39 -25 34 Z" fill={f("gold")} /><Rect x={-37} y={-48} width={74} height={18} rx={7} fill={f("blue")} /><Path d="M-17 6 L-15 26" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.65} /></G>
    </>;
    case "call": return <>
      <Phone f={f} x={138} y={94} s={1.2} r={-7} />
      <Path d="M184 66 Q200 86 190 110 M202 54 Q226 86 208 122" fill="none" stroke={paints.green[1]} strokeWidth={7} strokeLinecap="round" />
      <Person f={f} x={250} y={114} s={0.86} style="bun" skin="deep" shirt="cream" />
      <Path d="M236 136 C236 156 264 156 264 136" fill="none" stroke={paints.purple[1]} strokeWidth={4} strokeLinecap="round" /><Circle cx={250} cy={156} r={5.5} fill={paints.purple[2]} />
    </>;
    case "choices": return <>
      <Path d="M160 178 V122 M160 124 C160 96 92 108 82 78 M160 124 C160 96 228 108 238 78 M160 126 V72" fill="none" stroke="#FFFFFF" strokeWidth={17} strokeLinecap="round" />
      <Path d="M160 172 V126 M160 124 C160 96 92 108 82 82 M160 124 C160 96 228 108 238 82 M160 126 V78" fill="none" stroke="#CDB8E2" strokeWidth={3} strokeLinecap="round" strokeDasharray="3 9" />
      <Circle cx={78} cy={58} r={29} fill={f("blue")} /><Circle cx={160} cy={46} r={29} fill={f("gold")} /><Circle cx={242} cy={58} r={29} fill={f("rose")} />
      <Path d="M66 53 A13 13 0 0 1 90 53 M90 64 A13 13 0 0 1 66 64 M91 43 V54 H81 M65 74 V63 H75" fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M163 29 C177 29 180 44 174 56 C169 66 157 65 155 57 C154 52 160 50 158 44 C155 37 154 29 163 29 Z" fill="#FFFFFF" /><Heart x={242} y={60} s={1} fill="#FFFFFF" />
    </>;
    case "track": return <>
      <G transform="translate(160 94)"><Rect x={-86} y={-54} width={172} height={108} rx={20} fill="#FFFFFF" />
        {([["green", -50, "M-10 3 Q0 13 10 3"], ["gold", 0, "M-9 6 H9"], ["rose", 50, "M-10 9 Q0 -1 10 9"]] as const).map(([p, x, d]) => <G key={p} transform={`translate(${x} -8)`}><Circle r={21} fill={f(p)} /><Circle cx={-7} cy={-6} r={2.8} fill="#FFFFFF" /><Circle cx={7} cy={-6} r={2.8} fill="#FFFFFF" /><Path d={d} fill="none" stroke="#FFFFFF" strokeWidth={3.6} strokeLinecap="round" /></G>)}
        <Rect x={-62} y={28} width={124} height={9} rx={4.5} fill="#EADFF4" /><Rect x={-62} y={28} width={70} height={9} rx={4.5} fill={paints.purple[1]} /></G>
    </>;
    case "filters": return <>
      <Circle cx={96} cy={94} r={56} fill="#FFFFFF" opacity={0.9} /><Circle cx={224} cy={94} r={56} fill="#FFFFFF" opacity={0.9} />
      <Rect x={80} y={58} width={32} height={72} rx={12} fill={f("blue")} /><Path d="M89 70 V118 M96 70 V118 M103 70 V118" stroke="#FFFFFF" strokeWidth={2.6} opacity={0.8} />
      <Path d="M64 122 C52 104 58 62 82 52 L96 58" fill="none" stroke={paints.rose[1]} strokeWidth={6} strokeLinecap="round" /><Path d="M96 130 C122 142 142 112 130 78" fill="none" stroke={paints.blue[2]} strokeWidth={6} strokeLinecap="round" />
      <G transform="translate(214 78)"><Path d="M-28 62 V22 C-28 6 -14 0 0 0 C14 0 28 6 28 22 V62 Z" fill={f("purple")} /><Circle cx={0} cy={-15} r={15} fill={f("deep")} /><Path d="M-16 -16 C-18 -32 -8 -36 1 -35 C12 -35 18 -28 16 -16 C10 -24 -10 -24 -16 -16 Z" fill="#33202F" /><Ellipse cx={0} cy={36} rx={18} ry={15} fill={f("gold")} /><Shine x={-6} y={30} rx={5} ry={2.8} /></G>
      <Path d="M220 118 C238 128 252 112 256 96" fill="none" stroke={paints.blue[2]} strokeWidth={5} strokeLinecap="round" /><Rect x={245} y={58} width={24} height={38} rx={8} fill={f("blue")} /><Rect x={249} y={64} width={16} height={11} rx={4} fill="#FFFFFF" opacity={0.75} />
    </>;
    case "calendar": return <>
      <G transform="translate(148 96)"><Rect x={-62} y={-50} width={124} height={106} rx={18} fill="#FFFFFF" /><Path d="M-62 -18 V-32 A18 18 0 0 1 -44 -50 H44 A18 18 0 0 1 62 -32 V-18 Z" fill={f("purple")} /><Path d="M-32 -60 V-42 M32 -60 V-42" stroke={paints.gold[1]} strokeWidth={8} strokeLinecap="round" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const x = -39 + (i % 4) * 26, y = 4 + Math.floor(i / 4) * 27, on = i === 0 || i === 2 || i === 5; return <G key={i}><Rect x={x - 9} y={y - 9} width={18} height={18} rx={6} fill={on ? paints.green[1] : "#EFE6F7"} />{on && <Tick x={x} y={y + 0.5} s={0.6} w={2.8} />}</G>; })}</G>
      <Bottle f={f} x={238} y={124} s={0.92} />
    </>;
    case "clean": return <>
      <Path d="M-400 136 H176" stroke={paints.deep[1]} strokeWidth={42} strokeLinecap="round" />
      <Path d="M168 116 H206 C218 116 224 124 224 136 C224 149 217 157 206 157 H168 Z" fill={paints.deep[1]} /><Path d="M172 118 C176 104 188 98 200 100 C208 102 208 112 200 113 C194 113 190 116 188 122 Z" fill={paints.deep[1]} />
      <Path d="M200 129 H221 M200 143 H221" stroke={paints.deep[2]} strokeWidth={3} strokeLinecap="round" />
      <Rect x={76} y={111} width={50} height={50} rx={10} fill={f("cream")} /><Path d="M101 125 V147 M90 136 H112" stroke={paints.rose[1]} strokeWidth={6.5} strokeLinecap="round" />
      <Shield f={f} x={240} y={64} s={1.05} />
      {([[92, 60, 12], [120, 42, 8], [146, 66, 15], [172, 44, 9]] as const).map(([x, y, r]) => <G key={x}><Circle cx={x} cy={y} r={r} fill="#FFFFFF" opacity={0.75} /><Circle cx={x} cy={y} r={r} fill="none" stroke="#9CCBF7" strokeWidth={2.5} /><Shine x={x - r * 0.35} y={y - r * 0.35} rx={r * 0.28} ry={r * 0.17} o={1} /></G>)}
    </>;
    case "changes": return <>
      <Person f={f} x={160} y={112} s={1.06} style="elder" skin="deep" shirt="gold" face="calm" />
      <G transform="translate(76 62) rotate(-10)"><Circle r={13} fill="none" stroke={paints.gold[1]} strokeWidth={7} /><Path d="M12 6 L36 20 M27 15 L23 23 M34 19 L30 27" stroke={paints.gold[1]} strokeWidth={7} strokeLinecap="round" /></G>
      <G transform="translate(248 66)"><Rect x={-26} y={-26} width={52} height={52} rx={11} fill="#FFFFFF" /><Path d="M-26 -8 V-15 A11 11 0 0 1 -15 -26 H15 A11 11 0 0 1 26 -15 V-8 Z" fill={f("rose")} /><Path d="M-6 2 C-6 -5 7 -5 6 3 C6 8 0 8 0 13" fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" /><Circle cx={0} cy={20} r={2.6} fill={ink} /></G>
      <G opacity={0.9}><Circle cx={104} cy={104} r={5} fill={f("purple")} /><Circle cx={92} cy={122} r={3.5} fill={f("purple")} /><Circle cx={216} cy={104} r={5} fill={f("purple")} /><Circle cx={229} cy={121} r={3.5} fill={f("purple")} /></G>
    </>;
    case "talk": return <>
      <Person f={f} x={88} y={118} s={0.96} style="short" skin="deep" shirt="purple" face="open" /><Person f={f} x={232} y={118} s={0.96} style="elder" skin="skin" shirt="green" />
      <Bubble x={112} y={24} w={62} h={42} fill={paints.purple[1]}><Heart x={143} y={46} s={0.8} fill="#FFFFFF" /></Bubble>
      <Bubble x={150} y={76} w={52} h={34} fill="#FFFFFF" flip>{[164, 176, 188].map((x) => <Circle key={x} cx={x} cy={93} r={4} fill={paints.green[1]} />)}</Bubble>
    </>;
    case "home": return <>
      <House f={f} x={134} y={110} s={1.18} /><Shield f={f} x={228} y={112} s={0.98} /><Sun f={f} x={246} y={44} r={14} />
    </>;
    case "feelings": return <>
      <Person f={f} x={214} y={104} s={1.04} style="bun" skin="deep" shirt="purple" face="calm" tilt={-6} />
      <Person f={f} x={136} y={112} s={1.02} style="elder" skin="skin" shirt="blue" face="worried" />
      <Path d="M206 166 C186 146 160 140 128 150" fill="none" stroke={paints.purple[2]} strokeWidth={17} strokeLinecap="round" /><Circle cx={125} cy={151} r={9.5} fill={f("deep")} />
      <Path d="M58 74 C44 74 42 54 58 51 C60 34 86 30 94 44 C110 38 122 56 110 68 C106 75 98 75 92 74 Z" fill="#FFFFFF" /><Path d="M66 58 q6 -10 12 0 t12 0 t10 -2" fill="none" stroke={paints.rose[1]} strokeWidth={4.5} strokeLinecap="round" />
      <Circle cx={92} cy={87} r={5} fill="#FFFFFF" /><Circle cx={101} cy={97} r={3} fill="#FFFFFF" />
    </>;
    case "sudden": return <>
      <Alert f={f} x={126} y={94} s={1.38} /><Phone f={f} x={222} y={98} s={0.94} r={8} />
      <Path d="M182 52 L170 74 H182 L174 94" fill="none" stroke={paints.gold[1]} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    </>;
    case "timeline": return <>
      <Path d="M46 142 C96 142 92 96 146 100 C200 104 206 58 276 58" fill="none" stroke="#FFFFFF" strokeWidth={18} strokeLinecap="round" /><Path d="M46 142 C96 142 92 96 146 100 C200 104 206 58 276 58" fill="none" stroke="#CDB8E2" strokeWidth={3.5} strokeLinecap="round" strokeDasharray="2 10" />
      <Circle cx={62} cy={140} r={17} fill={f("green")} /><Circle cx={150} cy={100} r={21} fill={f("gold")} /><Circle cx={258} cy={60} r={26} fill={f("purple")} />
      <Heart x={62} y={141} s={0.6} fill="#FFFFFF" /><Heart x={150} y={101} s={0.76} fill="#FFFFFF" /><Heart x={258} y={61} s={0.96} fill="#FFFFFF" />
    </>;
    case "routine": return <>
      <Path d="M62 132 A98 90 0 0 1 258 132" fill="none" stroke="#FFFFFF" strokeWidth={10} strokeLinecap="round" /><Path d="M62 132 A98 90 0 0 1 258 132" fill="none" stroke="#CDB8E2" strokeWidth={3} strokeLinecap="round" strokeDasharray="2 10" />
      <Sun f={f} x={70} y={116} r={18} /><Moon f={f} x={244} y={118} s={1.05} />
      <G transform="translate(160 46)"><Circle r={25} fill={f("green")} /><Path d="M-10 -3 H8 V5 A8 8 0 0 1 0 12 H-3 A8 8 0 0 1 -10 5 Z M8 -1 A5 5 0 0 1 8 8" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={2} /></G>
      <G transform="translate(160 124)"><Path d="M-32 -20 C-20 -28 -8 -26 0 -18 C8 -26 20 -28 32 -20 V20 C20 12 8 14 0 22 C-8 14 -20 12 -32 20 Z" fill={f("rose")} /><Path d="M0 -16 V20" stroke="#FFFFFF" strokeWidth={3} opacity={0.8} /></G>
    </>;
    case "support": return <>
      <Person f={f} x={92} y={122} s={0.86} style="short" skin="skin" shirt="green" /><Person f={f} x={228} y={122} s={0.86} style="elder" skin="deep" shirt="blue" />
      <Person f={f} x={160} y={114} s={1.06} style="bun" skin="deep" shirt="purple" face="calm" /><Heart x={160} y={30} s={1.05} fill={f("rose")} />
    </>;
    case "movement": return <>
      {([[74, 138, -8], [116, 104, 10], [160, 132, -8], [204, 92, 10]] as const).map(([x, y, r], i) => <G key={x} transform={`translate(${x} ${y}) rotate(${62 + r})`} opacity={0.55 + i * 0.15}><Ellipse cy={-9} rx={12} ry={18} fill={f("purple")} /><Ellipse cy={19} rx={8.5} ry={9} fill={f("purple")} /></G>)}
      <Moon f={f} x={244} y={44} s={0.95} /><Path d="M58 60 q8 -14 16 0 t16 0 t16 0 t16 0" fill="none" stroke={paints.green[1]} strokeWidth={7} strokeLinecap="round" />
      <G transform="translate(256 128)"><Circle r={22} fill={f("gold")} /><Circle cx={-7} cy={-4} r={2.7} fill="#FFFFFF" /><Circle cx={7} cy={-4} r={2.7} fill="#FFFFFF" /><Path d="M-7 7 H7" stroke="#FFFFFF" strokeWidth={3.6} strokeLinecap="round" /></G>
    </>;
    case "medicineTime": return <><Clock f={f} x={120} y={90} r={52} hands="M0 -19 V0 H15" /><Bottle f={f} x={214} y={104} s={1.25} /><Pill f={f} x={164} y={150} r={-18} /></>;
    case "medicineList": return <><Notebook f={f} x={124} y={94} s={1.12} paint="blue" /><Bottle f={f} x={214} y={106} s={1.15} /><Pill f={f} x={252} y={146} r={-22} /><Pill f={f} x={178} y={150} r={14} a="green" /></>;
    case "speech": return <>
      <Person f={f} x={120} y={110} s={1.06} style="elder" skin="skin" shirt="purple" face="concern" />
      <Bubble x={160} y={30} w={76} h={42} fill="#FFFFFF"><Path d="M176 51 q6 -11 12 0 t12 0 t12 0 t10 0" fill="none" stroke={paints.purple[1]} strokeWidth={5} strokeLinecap="round" /></Bubble><Glass f={f} x={222} y={128} s={1.05} />
    </>;
    case "clock": return <><Clock f={f} x={132} y={92} r={56} paint="rose" hands="M0 -20 V0 L-13 -9" /><Phone f={f} x={222} y={98} s={0.95} r={8} /><Path d="M66 60 Q54 90 66 122 M48 74 Q41 91 48 109" fill="none" stroke={paints.rose[1]} strokeWidth={6} strokeLinecap="round" opacity={0.7} /></>;
  }
}

/** One small everyday object, so the shared caregiving scene still feels specific. */
function Prop({ topicId, f }: { topicId: string; f: Fill }) {
  if (topicId === "stroke") return <><Path d="M256 170 V92 C256 76 278 76 278 92" fill="none" stroke={paints.gold[2]} strokeWidth={8} strokeLinecap="round" /><Rect x={249} y={164} width={14} height={9} rx={3} fill={ink} /></>;
  if (topicId === "diabetes") return <G transform="translate(266 142)"><Ellipse rx={34} ry={13} cy={10} fill="#FFFFFF" /><Circle cx={-9} cy={0} r={12} fill={f("rose")} /><Path d="M-9 -12 Q-7 -19 0 -19" stroke={paints.green[2]} strokeWidth={3.5} fill="none" strokeLinecap="round" /><Path d="M4 6 C4 -10 24 -10 24 6 Z" fill={f("green")} /></G>;
  if (topicId === "heart") return <><Bottle f={f} x={262} y={134} s={0.85} paint="rose" /><Pill f={f} x={66} y={148} r={-16} /></>;
  return <><Glass f={f} x={262} y={132} s={1.08} /><Pill f={f} x={62} y={148} r={-16} a="green" /></>;
}

/** The six B.E. F.A.S.T. signs, always the same person so only the sign changes. */
function SignArt({ letter, index, f }: { letter: string; index: number; f: Fill }) {
  const who = { f, style: "short" as const, skin: "deep" as const, shirt: "purple" as const };
  if (letter === "T" || index === 5) return <><Clock f={f} x={124} y={90} r={54} paint="rose" hands="M0 -20 V0 L13 9" /><Phone f={f} x={222} y={96} s={1.05} r={8} /></>;
  if (letter === "B") return <>
    <Path d="M92 160 H232" stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" />
    <G transform="rotate(16 160 156)"><Path d="M150 104 L144 154 M170 104 L178 152" stroke={paints.blue[2]} strokeWidth={13} strokeLinecap="round" /><Path d="M142 74 L112 92 M178 74 L210 58" stroke={paints.purple[1]} strokeWidth={11} strokeLinecap="round" /><Rect x={140} y={60} width={40} height={54} rx={17} fill={f("purple")} /><Circle cx={110} cy={93} r={6.5} fill={f("deep")} /><Circle cx={212} cy={57} r={6.5} fill={f("deep")} /><Person {...who} x={160} y={58} s={0.66} face="worried" body={false} /></G>
    <Path d="M84 48 Q70 74 80 100 M64 60 Q56 76 62 92 M250 46 Q264 72 254 98" fill="none" stroke={paints.gold[1]} strokeWidth={6} strokeLinecap="round" />
  </>;
  if (letter === "E") return <>
    <G opacity={0.32}><Person {...who} x={200} y={112} s={1.18} face="flat" body={false} /></G><Person {...who} x={150} y={112} s={1.18} face="flat" />
    <G transform="translate(62 60)"><Path d="M-26 0 C-14 -18 14 -18 26 0 C14 18 -14 18 -26 0 Z" fill="#FFFFFF" stroke={ink} strokeWidth={3} /><Circle r={10} fill={f("blue")} /><Circle r={4} fill={ink} /></G>
    <G transform="translate(262 60)" opacity={0.6}><Path d="M-26 0 C-14 -18 14 -18 26 0 C14 18 -14 18 -26 0 Z" fill="#FFFFFF" stroke={ink} strokeWidth={3} /><Circle cx={-4} r={10} fill={f("blue")} opacity={0.5} /><Circle cx={5} r={10} fill={f("blue")} opacity={0.5} /></G>
  </>;
  if (letter === "F") return <><Person {...who} x={160} y={134} s={1.85} face="droop" /><Path d="M236 78 V114 M227 105 L236 115 L245 105" fill="none" stroke={paints.rose[1]} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" /></>;
  if (letter === "A") return <>
    <Path d="M126 128 C104 112 92 84 90 52" fill="none" stroke={paints.purple[1]} strokeWidth={19} strokeLinecap="round" /><Circle cx={90} cy={44} r={10.5} fill={f("deep")} />
    <Path d="M194 128 C216 130 230 144 234 164" fill="none" stroke={paints.purple[1]} strokeWidth={19} strokeLinecap="round" /><Circle cx={236} cy={168} r={10.5} fill={f("deep")} />
    <Person {...who} x={160} y={102} s={1.08} face="flat" /><Path d="M254 92 V124 M245 115 L254 125 L263 115" fill="none" stroke={paints.rose[1]} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
  </>;
  return <><Person {...who} x={118} y={114} s={1.18} face="concern" /><Bubble x={168} y={34} w={98} h={58} fill="#FFFFFF"><Path d="M184 62 q5 -14 11 0 t9 4 t13 -9 t10 6 t15 -4" fill="none" stroke={paints.rose[1]} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" /></Bubble></>;
}

function Stage({ tint, accent, height, narrow, children }: { tint: string; accent: string; height: number; /** Keep only the middle in view, so the drawing stays large in a small tile and whole in a wide one. */ narrow?: boolean; children: (fill: Fill) => React.ReactNode }) {
  const uid = "ls" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const fill: Fill = (paint) => `url(#${uid}${paint})`;
  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none"
      style={{ height, borderRadius: 24, overflow: "hidden", alignItems: "center", backgroundColor: themeSurface(tint) }}>
      <Svg width="100%" height={height} viewBox={narrow ? "60 0 200 180" : "0 0 320 180"} preserveAspectRatio="xMidYMax meet">
        <Defs>
          {(Object.keys(paints) as Paint[]).map((paint) => (
            <RadialGradient key={paint} id={uid + paint} cx="34%" cy="26%" r="85%" fx="34%" fy="26%">
              <Stop offset="0" stopColor={artworkColor(paints[paint][0])} /><Stop offset="0.55" stopColor={artworkColor(paints[paint][1])} /><Stop offset="1" stopColor={artworkColor(paints[paint][2])} />
            </RadialGradient>
          ))}
          <LinearGradient id={uid + "glow"} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={artworkBackdrop(accent, "#FFFFFF")} stopOpacity={artworkBackdrop("0.2", "0.13")} /><Stop offset="1" stopColor={artworkBackdrop(accent, "#FFFFFF")} stopOpacity={artworkBackdrop("0.07", "0.03")} />
          </LinearGradient>
        </Defs>
        <Circle cx={160} cy={92} r={82} fill={`url(#${uid}glow)`} />
        <Circle cx={30} cy={34} r={9} fill={`url(#${uid}glow)`} /><Circle cx={296} cy={30} r={6} fill={`url(#${uid}glow)`} /><Circle cx={294} cy={152} r={12} fill={`url(#${uid}glow)`} />
        {children(fill)}
      </Svg>
    </View>
  );
}

export function LessonScene({ name, topicId, title, icon, tint, accent = "#74328F", height = 190 }: { name: SceneName; topicId: string; title: string; icon?: string; tint: string; accent?: string; height?: number }) {
  if (name === "organ") {
    return (
      <View style={{ height }}>
        <Stage tint={tint} accent={accent} height={height}>{() => null}</Stage>
        <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" }}>
          <ConditionArtwork id={topicId} title={title} icon={icon} size={height * 0.92} detailed bare />
        </View>
      </View>
    );
  }
  return <Stage tint={tint} accent={accent} height={height}>{(fill) => <SceneArt name={name} topicId={topicId} f={fill} />}</Stage>;
}

export function SignScene({ letter, index, height = 170 }: { letter: string; index: number; height?: number }) {
  return <Stage tint="#FFF0F1" accent="#A93A56" height={height}>{(fill) => <SignArt letter={letter} index={index} f={fill} />}</Stage>;
}

const doctors: Pick<PersonProps, "skin" | "style" | "hair">[] = [
  { skin: "deep", style: "bun" }, { skin: "skin", style: "short" }, { skin: "deep", style: "short" }, { skin: "skin", style: "bun", hair: "#5A3A2E" },
  { skin: "deep", style: "elder" }, { skin: "skin", style: "elder" }, { skin: "skin", style: "short", hair: "#6B4630" }, { skin: "deep", style: "bun", hair: "#4A2F3F" },
];

/** A doctor in a white coat, for the pages about who does what. */
export function DoctorStage({ index, tint, accent, height, clipboard }: { index: number; tint: string; accent: string; height: number; clipboard?: boolean }) {
  const shirts: Paint[] = ["purple", "rose", "purple", "gold", "purple", "green", "blue", "gold"];
  return (
    <Stage tint={tint} accent={accent} height={height} narrow>
      {(f) => <>
        <Person f={f} x={146} y={98} s={1.18} shirt={shirts[index] ?? "purple"} {...(doctors[index] ?? doctors[0])} />
        <Path d="M96 186 C94 140 112 118 132 113 L146 150 L160 113 C180 118 198 140 196 186 H150 L146 160 L142 186 Z" fill="#FFFFFF" stroke="#E3D5F0" strokeWidth={2} strokeLinejoin="round" />
        <Path d="M130 114 C126 142 138 152 146 152 C156 152 166 142 162 114" fill="none" stroke={ink} strokeWidth={3.6} strokeLinecap="round" /><Circle cx={146} cy={157} r={6.5} fill={f("cream")} stroke={ink} strokeWidth={2.6} />
        {clipboard && <Notebook f={f} x={214} y={122} s={0.78} />}
      </>}
    </Stage>
  );
}
