import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { C, S } from "../ui";
import { themeForeground, themeSurface } from "../themeColors";
import { ConditionArtwork } from "./ConditionArtwork";
import { SpecialistArtwork } from "./SpecialistArtwork";
import { specialistIndex, titleFor } from "../assistant/tutorTopics";

// Two views of a concept, never patient data, a prediction or a severity scale.
const visuals: Record<string, [string, string, string, string]> = {
  copd: ["Open airway", "Narrow airway", "A wide blue opening shows the space available for air.", "The thicker wall leaves a smaller opening for air."],
  heart: ["Filling", "Pumping", "The arrows point inward as a heart chamber fills.", "The arrows point outward as the chamber squeezes blood out."],
  diabetes: ["Bloodstream", "Body cell", "The gold dots represent glucose moving in the blood.", "The green outline marks a cell. Glucose can enter cells to supply energy."],
  kidney: ["Blood test", "Urine test", "A blood sample helps the team estimate kidney filtration.", "A urine sample can be checked for a protein called albumin."],
  "renal-failure": ["Filtering", "Less filtering", "The gold dots represent waste passing through a filter.", "When filtering slows, more waste can stay in the blood."],
  dialysis: ["Blood filter", "Belly lining", "Hemodialysis uses a filter outside the body. The two lines show blood leaving and returning.", "Peritoneal dialysis uses the lining inside the abdomen as a filter."],
  stroke: ["Blockage", "Bleeding", "A blockage can interrupt blood flow in a brain vessel.", "A damaged vessel can leak blood. Both types of stroke are emergencies."],
  tia: ["Blocked flow", "Flow returns", "Blood flow to part of the brain can be blocked briefly.", "Stroke signs still need emergency help even if they disappear."],
  dementia: ["Many causes", "Daily life", "Several paths lead to dementia. Alzheimer’s is one possible cause.", "Focus on the task that changed, such as using a calendar or finding the way home."],
  alzheimers: ["One choice", "Visual cue", "Offer a simple choice, such as a blue or a green shirt.", "A picture or familiar item can help explain the next step."],
  parkinsons: ["Movement", "Timing", "Note a specific activity, such as walking across the room.", "Describe when movement changed in relation to the usual routine."],
};
const blue = "#347BBC", coral = "#D35168", green = "#168669", gold = "#CA8123", purple = "#8054AD";
function Arrow({ x, y, angle = 0, color = blue }: { x: number; y: number; angle?: number; color?: string }) {
  return <Path transform={`translate(${x} ${y}) rotate(${angle})`} d="M-14 0H11M4 -7L12 0 4 7" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>;
}
function Model({ id, second }: { id: string; second: boolean }) {
  switch (id) {
    case "copd": return <>
      <Circle cx="76" cy="47" r="39" fill="#F4B7AF" stroke={coral} strokeWidth="2"/>
      <Circle cx="76" cy="47" r={second ? 13 : 29} fill="#D6F0FF" stroke={blue} strokeWidth="2.5"/>
      {[0,60,120,180,240,300].map(a => <Circle key={a} transform={`rotate(${a} 76 47)`} cx="76" cy="13" r="3.5" fill="#DD8882"/>)}
      {second ? <Path d="M69 47H82M78 43L83 47 78 51" fill="none" stroke={blue} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
        : <Arrow x={76} y={47}/>}
    </>;
    case "heart": return <>
      <Path d="M76 84C52 67 31 49 36 29C41 8 66 10 76 25C87 10 111 8 116 29C121 49 100 67 76 84Z" fill="#F6B1BE" stroke={coral} strokeWidth="3"/>
      <Circle cx="76" cy="47" r={second ? 13 : 22} fill={coral}/>
      <Arrow x={27} y={47} angle={second ? 180 : 0} color={coral}/><Arrow x={125} y={47} angle={second ? 0 : 180} color={coral}/>
    </>;
    case "diabetes": return <>
      <Rect x="6" y="12" width="43" height="70" rx="18" fill="#FFD4D8" stroke={coral} strokeWidth="2"/>
      <Circle cx="109" cy="47" r="32" fill="#CAF2DE" stroke={green} strokeWidth="3"/>
      <Circle cx="120" cy="40" r="11" fill="#77C6A1"/>
      {[18,29,39,22,35].map((x,i) => <Circle key={i} cx={second && i%2 ? x+70 : x} cy={26+i*11} r="4.5" fill={gold}/>)}
      <Arrow x={64} y={47} color={green}/>
    </>;
    case "kidney": return second ? <>
      <Path d="M46 26L53 80H99L106 26Z" fill="#FFF" stroke={gold} strokeWidth="2"/>
      <Path d="M52 48H100L96 77H56Z" fill="#FFD372"/>
      <Rect x="40" y="13" width="72" height="16" rx="5" fill={blue}/>
    </> : <G transform="rotate(22 76 47)">
      <Rect x="60" y="15" width="32" height="68" rx="15" fill="#FFF" stroke={blue} strokeWidth="2"/>
      <Path d="M63 43H89V67A13 13 0 0 1 63 67Z" fill={coral}/>
      <Rect x="56" y="8" width="40" height="16" rx="5" fill={purple}/>
    </G>;
    case "renal-failure": return <>
      <Rect x="10" y="10" width="132" height="36" rx="13" fill="#FFD4D8"/>
      <Path d="M12 47H140" stroke={blue} strokeWidth="5" strokeDasharray="8 6"/>
      {[20,39,58,77,96,115,132].map((x,i) => <Circle key={i} cx={x} cy={i%2 && !second ? 71 : 23+12*(i%2)} r="5" fill={gold}/>)}
      <Arrow x={76} y={67} angle={90}/>
    </>;
    case "dialysis": return <>
      <Path d="M17 81Q28 52 15 18Q47 4 76 18Q64 52 76 81Z" fill="#E1D5F2" stroke={purple} strokeWidth="2"/>
      <Rect x="106" y="10" width="36" height="64" rx="10" fill="#D4E9FD" stroke={blue} strokeWidth="2"/>
      {second ? <>
        <Circle cx="46" cy="52" r="19" fill="#FFF0C2" stroke={gold} strokeWidth="2"/>
        <Path d="M46 52V87H124V74" stroke={blue} strokeWidth="3" fill="none"/>
      </> : <>
        <Path d="M124 58H51" stroke={blue} strokeWidth="4"/><Path d="M51 30H124" stroke={coral} strokeWidth="4"/>
        <Arrow x={87} y={30} color={coral}/><Arrow x={87} y={58} angle={180}/>
      </>}
    </>;
    case "stroke": case "tia": return <>
      <Rect x="7" y="28" width="138" height="37" rx="9" fill="#FDDEE0" stroke={coral} strokeWidth="3"/>
      <Arrow x={34} y={46} color={coral}/>
      {!second ? <Path d="M67 28Q80 40 69 48T79 65L94 65Q86 50 94 44T88 28Z" fill="#972D54"/> :
        id === "tia" ? <Arrow x={108} y={46} color={coral}/> : <Path d="M73 59Q95 99 105 79T92 56Z" fill={coral}/>}
    </>;
    case "dementia": return !second ? <>
      <Path d="M40 15L94 47 40 79M40 47H97" stroke={purple} strokeWidth="3" fill="none"/>
      {[15,47,79].map((y,i)=><Circle key={y} cx="40" cy={y} r="11" fill={[coral,blue,green][i]}/>)}
      <Circle cx="105" cy="47" r="23" fill={purple}/>
    </> : <>
      <Rect x="38" y="16" width="76" height="64" rx="9" stroke={purple} strokeWidth="3" fill="#FFF"/>
      <Path d="M38 34H114M55 8V24M97 8V24" stroke={purple} strokeWidth="5" strokeLinecap="round"/>
      <Path d="M60 56L72 66 93 44" fill="none" stroke={green} strokeWidth="5"/>
    </>;
    case "alzheimers": return <>
      {[blue,green].map((color,i)=><Path key={color} transform={`translate(${i*74} 0)`} d="M6 30L25 17Q38 33 51 17L70 30 61 47 54 43V76H22V43L15 47Z" fill={color} opacity={second && i ? 0.22 : 1}/>)}
      {second && <Arrow x={75} y={57} angle={180}/>}
    </>;
    default: return second ? <>
      <Circle cx="76" cy="47" r="34" fill="#EEE5FA" stroke={purple} strokeWidth="3"/>
      <Path d="M76 24V47L94 57" stroke={purple} strokeWidth="4" strokeLinecap="round" fill="none"/>
    </> : <>{[0,1,2,3].map(i=><G key={i} transform={`translate(${26+i*33} ${i%2 ? 64 : 30}) rotate(80)`}>
      <Rect x="-9" y="-18" width="18" height="25" rx="9" fill={purple}/><Circle cy="14" r="6" fill={purple}/>
    </G>)}</>;
  }
}
export function TutorVisual({ id, interactive, startSecond = false }: { id: string; interactive: boolean; startSecond?: boolean }) {
  const [view,setView] = useState(startSecond ? 1 : 0);
  const labels = visuals[id];
  if (specialistIndex(id) >= 0) return <SpecialistArtwork index={specialistIndex(id)} height={114} compact/>;
  if (!interactive || !labels) return <ConditionArtwork id={id} title={titleFor(id)} size={68} bare/>;
  return <View style={{ backgroundColor: themeSurface("#F5F1FB"), padding: 12, gap: 9, borderRadius: 18 }}>
    <View accessible accessibilityRole="image" accessibilityLabel={labels[view] + ". " + labels[view+2]}
      style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}>
      <ConditionArtwork id={id} title={titleFor(id)} size={75} bare/>
      <Svg width="56%" height={92} viewBox="0 0 152 94"><Model id={id} second={view === 1}/></Svg>
    </View>
    <View style={{ flexDirection:"row", gap:5 }}>
      {[0,1].map(i => <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: view === i }}
        onPress={() => setView(i)} style={{ flex:1, padding:5, minHeight:44, alignItems:"center", justifyContent:"center", borderRadius:14,
          backgroundColor: i === view ? "#653682" : themeSurface("#FFFFFF") }}>
        <Text style={{ color: i === view ? "#fff" : C.ink, fontFamily:"DMSans_600SemiBold", fontSize:13, textAlign:"center" }}>{labels[i]}</Text>
      </Pressable>)}
    </View>
    <Text accessibilityLiveRegion="polite" style={[S.small, { color:themeForeground("#4D4167"), fontSize:13, lineHeight:19 }]}>{labels[view+2]}</Text>
  </View>;
}
