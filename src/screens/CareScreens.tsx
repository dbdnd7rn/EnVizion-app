import { themeBorder, artworkColor, themeSurface, themeIconSurface, artworkBackdrop } from "../themeColors";
import { themeBackground, themeForeground, themeShadow, themeAction } from "../themeColors";
import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Linking, Platform, Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback } from "react";
import { type TemperatureUnit, toFahrenheit, displayedTemperature, canonicalVitals, validateVitals, temperatureForDisplay, loadTemperaturePreference, saveTemperaturePreference, vitalsEntries, localDayBounds } from "../vitals";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";
import type { RootStack } from "../navigation";
import { useCare } from "../store";
import { canonicalGlucose, glucoseDisplay, glucoseHistoryEntries, glucoseToMgDl, storedGlucoseMgDl, GLUCOSE_TIMING_OPTIONS, type GlucoseUnit, type GlucosePeriod } from "../glucoseHelpers";
import {
  appointmentLines,
  trackerFields,
  validateAppointment,
  validateEntry,
} from "../domain";
import {
  Button,
  C,
  Card,
  Field,
  Heading,
  Icon,
  Page,
  Row,
  S,
  Safety,
  Section,
  Txt,
} from "../ui";
import { transitionSteps } from "../content";
import { useNav } from "./MainScreens";
import { printResource } from "../printing";
import { medicationLines } from "../medications";
import { addAppointmentToDeviceCalendar } from "../deviceCalendar";
import { confirmAction } from "../confirmAction";
import { doctorVisitDateLabel, doctorVisitTimeLabel, parseDoctorVisitDate } from "../doctorVisitDateTimeHelpers";
import { friendlyDay, inSentence, localDay } from "../friendlyDates";
import { Actions, DayField, Empty, FormPart, FormTitle, LinkButton, List, ListRow, MoreOptions, RowIcon, Side, Summary, TimeField } from "../components/CareKit";
import { supabase } from "../supabase";
import {
  addAppointmentQuestion,
  correctMedicationDose,
  createMedication,
  recordMedicationDose,
  removeAppointmentQuestion,
  saveAppointment,
  saveObservation,
  setTransitionItem,
  updateMedication,
} from "../backend";


function ReadOnlyCareNotice() {
  return (
    <Card style={{ backgroundColor: themeSurface(C.lavender) }}>
      <Icon name="eye-outline" />
      <Text style={S.h3}>Viewer access is read-only.</Text>
      <Txt>
        You can review the shared care record, but only the Owner or a Caregiver
        can make changes.
      </Txt>
    </Card>
  );
}


function VitalsHeroGraphic() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 230 180">
      <Defs>
        <LinearGradient id="heartGradient" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#F58BB0")} />
          <Stop offset="0.52" stopColor={artworkColor("#D56ABE")} />
          <Stop offset="1" stopColor={artworkColor("#8C4FC2")} />
        </LinearGradient>
        <LinearGradient id="paperGradient" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#FFFDFE")} />
          <Stop offset="1" stopColor={artworkColor("#EEE5F7")} />
        </LinearGradient>
      </Defs>

      <Path
        d="M85 171C45 139 39 92 56 52C77 4 142-3 190 27C223 48 241 89 221 126C196 170 139 187 85 171Z"
        fill={artworkColor("#F4ECFA")}
      />
      <Rect
        x="139"
        y="30"
        width="76"
        height="112"
        rx="15"
        fill="url(#paperGradient)"
        transform="rotate(8 139 30)"
      />
      <Rect x="160" y="48" width="22" height="22" rx="5" fill={artworkColor("#9A62BC")} />
      <Path d="M166 59h4l3 5 5-8 3 3" stroke={artworkColor("#FFF")} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Rect x="187" y="51" width="18" height="4" rx="2" fill={artworkColor("#C9B3DE")} />
      <Rect x="185" y="64" width="22" height="4" rx="2" fill={artworkColor("#D7C7E5")} />
      <Rect x="183" y="77" width="26" height="4" rx="2" fill={artworkColor("#D7C7E5")} />
      <Path d="M175 112c10-2 13-14 22-15 8-1 10 9 15 7 7-3 8-17 16-18" stroke={artworkColor("#A379C0")} strokeWidth="3" fill="none" strokeLinecap="round" />

      <Path
        d="M69 77C69 54 86 42 105 42c16 0 27 9 33 22 6-13 18-22 33-22 20 0 36 13 36 35 0 35-36 61-69 84-33-23-69-49-69-84Z"
        fill="url(#heartGradient)"
      />
      <Path d="M92 95h27l11-25 14 49 12-27 9 14h26" stroke={artworkColor("#FFF")} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />

      <Path d="M118 39v-20" stroke={artworkColor("#8055B0")} strokeWidth="3" strokeLinecap="round" />
      <Path d="M118 28c-9-9-14-19-8-27 10 3 15 14 8 27Z" fill={artworkColor("#9D76C4")} />
      <Path d="M121 29c10-7 18-14 17-23-11 0-19 8-17 23Z" fill={artworkColor("#7650AD")} />
      <Path d="M115 34c-10-5-19-9-23-17 10-3 20 3 23 17Z" fill={artworkColor("#B698D4")} />

      <Circle cx="54" cy="107" r="4" fill={artworkColor("#B984D0")} />
      <Circle cx="137" cy="154" r="3" fill={artworkColor("#A87AC9")} />
      <Path d="M47 80c-5 10-5 19 0 28" stroke={artworkColor("#A06EC4")} strokeWidth="2.5" strokeLinecap="round" />
    </Svg>
  );
}

function VitalsEmptyGraphic() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 150 100">
      <Circle cx="64" cy="55" r="41" fill={artworkColor("#F1E8FA")} />
      <Path d="M38 88c4-18 8-28 20-39" stroke={artworkColor("#8260A2")} strokeWidth="2" fill="none" />
      <Path d="M46 69c-9-3-15-1-18 6 8 2 14 0 18-6Z" fill={artworkColor("#9B79BA")} />
      <Path d="M52 57c-8-4-15-3-18 3 7 4 13 3 18-3Z" fill={artworkColor("#C0A7D7")} />
      <G transform="translate(60 14) rotate(-7 32 38)">
        <Rect x="0" y="0" width="62" height="76" rx="9" fill={artworkColor("#FFF")} stroke={artworkColor("#E8DCF1")} strokeWidth="2" />
        <Rect x="13" y="17" width="36" height="6" rx="3" fill={artworkColor("#C8AFE0")} />
        <Rect x="13" y="31" width="31" height="5" rx="2.5" fill={artworkColor("#D9C8E8")} />
        <Rect x="13" y="44" width="35" height="5" rx="2.5" fill={artworkColor("#D9C8E8")} />
        <Rect x="13" y="57" width="26" height="5" rx="2.5" fill={artworkColor("#D9C8E8")} />
      </G>
      <Path d="M125 19l4-9M134 26l9-3M128 31l5 7" stroke={artworkColor("#F0B85D")} strokeWidth="2.4" strokeLinecap="round" />
    </Svg>
  );
}

function VitalMetricField({
  label,
  unit,
  icon,
  iconBackground,
  iconColor,
  placeholder,
  value,
  onChange,
  editable,
}: {
  label: string;
  unit: string;
  icon: string;
  iconBackground: string;
  iconColor: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  editable: boolean;
}) {
  return (
    <View
      style={{
        flex: 1,
        flexBasis: 0,
        minWidth: 0,
        gap: 8,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7, minHeight: 48 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            flexShrink: 0,
            backgroundColor: themeIconSurface(iconBackground),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={icon} size={20} color={themeForeground(iconColor)} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={{
              fontFamily: "DMSans_600SemiBold",
              fontSize: 12,
              lineHeight: 16,
              color: C.ink,
            }}
          >
            {label}
          </Text>
          <Text
            style={{
              fontFamily: "DMSans_400Regular",
              fontSize: 11.5,
              lineHeight: 15,
              color: C.muted,
            }}
          >
            {unit}
          </Text>
        </View>
      </View>

      <TextInput
        accessibilityLabel={label}
        editable={editable}
        keyboardType="decimal-pad"
        placeholder={placeholder}
        placeholderTextColor={themeForeground("#A7A0B2")}
        value={value}
        onChangeText={onChange}
        style={{
          minHeight: 46,
          width: "100%",
          borderRadius: 14,
          borderWidth: 1,
          borderColor: themeBorder("#DED3E4"),
          backgroundColor: themeBackground(C.white),
          paddingHorizontal: 14,
          fontFamily: "DMSans_400Regular",
          fontSize: 16,
          color: C.ink,
          opacity: editable ? 1 : 0.72,
        }}
      />
    </View>
  );
}

function TrackerTopBar({
  onBack,
  onHelp,
}: {
  onBack: () => void;
  onHelp: () => void;
}) {
  return (
    <View
      style={{
        minHeight: 58,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 2,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={onBack}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: themeBackground("#F5F0FD"),
          opacity: pressed ? 0.68 : 1,
        })}
      >
        <Icon name="chevron-back-outline" size={25} color={themeForeground("#20164B")} />
      </Pressable>

      <Text
        accessibilityRole="header"
        style={{
          fontFamily: "DMSans_700Bold",
          fontSize: 19,
          lineHeight: 24,
          color: C.ink,
        }}
      >
        Daily care
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Daily care help"
        onPress={onHelp}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: themeBackground("#F5F0FD"),
          opacity: pressed ? 0.68 : 1,
        })}
      >
        <Icon name="help-circle-outline" size={25} color={themeForeground("#4A3CB3")} />
      </Pressable>
    </View>
  );
}

function BloodSugarHeroGraphic() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 230 190">
      <Defs>
        <LinearGradient id="meterBody" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#A66CE8")} />
          <Stop offset="0.55" stopColor={artworkColor("#7940C5")} />
          <Stop offset="1" stopColor={artworkColor("#5B2AA7")} />
        </LinearGradient>
        <LinearGradient id="meterGlow" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#FBF9FF")} />
          <Stop offset="1" stopColor={artworkColor("#EADFFD")} />
        </LinearGradient>
      </Defs>

      <Circle cx="115" cy="96" r="84" fill={artworkColor("#F4EEFF")} />
      <Circle cx="175" cy="41" r="42" fill={artworkColor("#EEE4FD")} opacity={0.88} />
      <Path d="M16 163C30 128 50 105 78 91C103 79 132 80 156 90C188 104 214 131 223 162H16Z" fill={artworkColor("#F1E8FC")} />
      <Path d="M27 158C34 133 49 119 61 111" stroke={artworkColor("#DCCAF3")} strokeWidth="6" strokeLinecap="round" />
      <Path d="M196 160C188 131 176 116 162 105" stroke={artworkColor("#D6C2F0")} strokeWidth="6" strokeLinecap="round" />

      <G transform="translate(72 23) rotate(7 55 75)">
        <Rect x="8" y="6" width="104" height="130" rx="31" fill={artworkColor("#6E43B8")} opacity={0.16} />
        <Rect x="0" y="0" width="104" height="130" rx="31" fill="url(#meterBody)" />
        <Rect x="19" y="18" width="66" height="63" rx="16" fill="url(#meterGlow)" />
        <Rect x="27" y="27" width="50" height="46" rx="12" fill={artworkColor("#FBFAFF")} />
        <SvgText x="52" y="53" textAnchor="middle" fontSize="25" fontWeight="700" fill={artworkColor("#3B3174")}>
          98
        </SvgText>
        <SvgText x="52" y="67" textAnchor="middle" fontSize="8.5" fontWeight="600" fill={artworkColor("#6D6590")}>
          mg/dL
        </SvgText>
        <Circle cx="25" cy="99" r="8" fill={artworkColor("#C0A6E9")} />
        <Circle cx="52" cy="101" r="13" fill={artworkColor("#D8C7F3")} />
        <Circle cx="52" cy="101" r="7" fill={artworkColor("#F5F0FE")} />
        <Circle cx="79" cy="99" r="8" fill={artworkColor("#C0A6E9")} />
        <Rect x="44" y="120" width="16" height="39" rx="8" fill={artworkColor("#6C35B8")} />
        <Rect x="49" y="145" width="6" height="13" rx="3" fill={artworkColor("#9C67E3")} />
      </G>

      <G transform="translate(164 34) rotate(7 30 26)">
        <Rect x="0" y="0" width="58" height="48" rx="13" fill={artworkColor("#FFFFFF")} opacity={0.96} />
        <Path d="M9 33C17 26 22 17 30 20C38 23 42 35 51 25" fill="none" stroke={artworkColor("#8E4FE0")} strokeWidth="3" strokeLinecap="round" />
        <Circle cx="50" cy="24" r="5" fill={artworkColor("#7C40CE")} />
      </G>

      <G transform="translate(166 98) rotate(-6 24 22)">
        <Rect x="0" y="0" width="48" height="44" rx="12" fill={artworkColor("#FFFFFF")} opacity={0.96} />
        <Path d="M24 33S12 26 12 18C12 12 17 9 21 12C22 13 23 14 24 16C25 14 26 13 27 12C31 9 36 12 36 18C36 26 24 33 24 33Z" fill={artworkColor("#9855DF")} />
      </G>
    </Svg>
  );
}

function BloodSugarEmptyGraphic() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 155 95">
      <Defs>
        <LinearGradient id="emptyBubble" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#F8F4FF")} />
          <Stop offset="1" stopColor={artworkColor("#E9DEFC")} />
        </LinearGradient>
      </Defs>
      <Rect x="8" y="12" width="139" height="72" rx="24" fill="url(#emptyBubble)" />
      <G transform="translate(19 17)">
        <Rect x="6" y="5" width="40" height="50" rx="9" fill={artworkColor("#FFFFFF")} stroke={artworkColor("#E2D7F3")} strokeWidth="2" />
        <Rect x="12" y="13" width="23" height="5" rx="2.5" fill={artworkColor("#B89BE4")} />
        <Rect x="12" y="25" width="27" height="4" rx="2" fill={artworkColor("#D6C5EF")} />
        <Rect x="12" y="35" width="22" height="4" rx="2" fill={artworkColor("#D6C5EF")} />
        <Path d="M39 50C35 43 39 36 45 36C52 36 55 43 51 50C48 55 45 58 45 58C45 58 42 55 39 50Z" fill={artworkColor("#8044C7")} />
      </G>
      <G transform="translate(93 28)">
        <Rect x="0" y="0" width="38" height="43" rx="10" fill={artworkColor("#FFFFFF")} opacity={0.95} />
        <Path d="M8 28L14 22L19 25L26 14L31 19" fill="none" stroke={artworkColor("#9B55DE")} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx="30" cy="19" r="4" fill={artworkColor("#7F3FD0")} />
      </G>
      <Path d="M59 14L62 8M68 16L73 12M65 22L71 24" stroke={artworkColor("#A87AE1")} strokeWidth="2.2" strokeLinecap="round" />
    </Svg>
  );
}

function BloodSugarField({
  label,
  value,
  onChange,
  icon,
  placeholder,
  numeric,
  multiline = false,
  unit,
  trailing,
  editable,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  icon: string;
  placeholder: string;
  numeric?: boolean;
  multiline?: boolean;
  unit?: string;
  trailing?: React.ReactNode;
  editable: boolean;
}) {
  return (
    <View style={{ gap: 9 }}>
      <Text
        style={{
          fontFamily: "DMSans_600SemiBold",
          fontSize: 14,
          lineHeight: 19,
          color: C.ink,
        }}
      >
        {label}
      </Text>

      <View
        style={{
          minHeight: multiline ? 116 : 58,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: themeBorder("#DED5E9"),
          backgroundColor: themeBackground(C.white),
          flexDirection: "row",
          alignItems: multiline ? "flex-start" : "center",
          overflow: "hidden",
          opacity: editable ? 1 : 0.72,
        }}
      >
        <View
          style={{
            width: 52,
            alignItems: "center",
            justifyContent: multiline ? "flex-start" : "center",
            paddingTop: multiline ? 17 : 0,
          }}
        >
          <Icon name={icon} size={21} color={themeForeground("#7F3BC0")} />
        </View>

        <TextInput
          accessibilityLabel={label}
          editable={editable}
          multiline={multiline}
          keyboardType={numeric ? "decimal-pad" : "default"}
          placeholder={placeholder}
          placeholderTextColor={themeForeground("#A8A1B4")}
          value={value}
          onChangeText={onChange}
          style={{
            flex: 1,
            minHeight: multiline ? 114 : 56,
            paddingVertical: multiline ? 15 : 0,
            paddingRight: unit ? 8 : 14,
            fontFamily: "DMSans_400Regular",
            fontSize: 16, borderRadius: 14,
            lineHeight: 22,
            color: C.ink,
            textAlignVertical: multiline ? "top" : "center",
          }}
        />

        {unit && (
          <View
            style={{
              minHeight: 58,
              minWidth: 84,
              paddingHorizontal: 15,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: themeBackground("#F6F0FD"),
              borderLeftWidth: 1,
              borderLeftColor: themeBorder("#E7DDF2"),
            }}
          >
            <Text
              style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 13,
                color: themeForeground("#7B42B8"),
              }}
            >
              {unit}
            </Text>
          </View>
        )}

        {trailing}
      </View>
    </View>
  );
}


function BloodSugarTimingPicker({value,onChange,editable}: {value:string; onChange:(value:string)=>void;editable:boolean}) {
  const [open,setOpen]=useState(false);
  useEffect(()=>{if(!editable)setOpen(false);},[editable]);
  return <View style={{gap:9}}>
    <Text style={{fontFamily:"DMSans_600SemiBold",fontSize:14,color:C.ink}}>Timing, such as before breakfast *</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Select timing"
      accessibilityState={{ expanded: open, disabled: !editable }}
      disabled={!editable} onPress={()=>setOpen(previous=>!previous)}
      style={({pressed})=>({minHeight:58,borderRadius:20,borderWidth:1,
        borderColor:themeBorder("#DED5E9"),backgroundColor:themeBackground(C.white),
        flexDirection:"row",alignItems:"center",paddingHorizontal:17,gap:14,opacity:pressed?0.8:1})}>
      <Icon name="alarm-outline" size={21} color={themeForeground("#7F3BC0")}/>
      <Text style={{flex:1,fontFamily:"DMSans_400Regular",fontSize:14,
        color:value?C.ink:themeForeground("#A8A1B4")}}>{value||"Select timing"}</Text>
      <Icon name={open?"chevron-up-outline":"chevron-down-outline"} size={20} color={themeForeground("#2D2852")}/>
    </Pressable>
    {open&&<View style={{padding:5,borderRadius:20,borderWidth:1,
      borderColor:themeBorder("#DED5E9"),backgroundColor:themeBackground(C.white),gap:3}}>
      {GLUCOSE_TIMING_OPTIONS.map(option=><Pressable key={option} accessibilityRole="button"
        accessibilityLabel={option} accessibilityState={{selected:value===option}}
        onPress={()=>{onChange(option);setOpen(false);}}
        style={({pressed})=>({minHeight:48,paddingHorizontal:14,borderRadius:15,
          flexDirection:"row",alignItems:"center",justifyContent:"space-between",
          backgroundColor:themeBackground(value===option?"#EFE2FA":pressed?"#F8F1FC":"#FFFEFF")})}>
        <Text style={{fontFamily:"DMSans_600SemiBold",fontSize:13,color:C.ink}}>{option}</Text>
        {value===option&&<Icon name="checkmark-circle" size={20} color={themeForeground("#7931B0")}/>}
      </Pressable>)}
    </View>}
  </View>;
}

function BloodSugarHistoryChart({entries,unit}:{entries: Array<{id:string;recordedAt:string;values:Record<string,string>}>;unit:GlucoseUnit}) {
  const ordered=entries.slice(0,30).reverse().flatMap(entry=>{
    const mgDl=storedGlucoseMgDl(entry.values);
    return mgDl===null?[]:[{at:entry.recordedAt,value:unit==="mg/dL"?mgDl:mgDl/18.0182}];
  });
  if(ordered.length<2)return <Text style={S.small}>At least two readings are needed to display a trend.</Text>;
  const nums=ordered.map(p=>p.value),low=Math.min(...nums),high=Math.max(...nums);
  const padding=Math.max(high-low,unit==="mg/dL"?10:0.6)*0.12;
  const min=low-padding,max=high+padding;
  const x=(i:number)=>18+i*282/(nums.length-1);
  const y=(v:number)=>128-(v-min)*110/(max-min);
  const path=nums.map((v,i)=>(i===0?"M":"L")+x(i).toFixed(2)+" "+y(v).toFixed(2)).join(" ");
  return <View style={{borderRadius:22,padding:15,gap:8,borderWidth:1,
    borderColor:themeBorder("#EAE3F2"),backgroundColor:themeBackground("#FAF7FD")}}>
    <Text style={[S.h3,{fontSize:15}]}>Blood glucose trend ({unit})</Text>
    <Svg width="100%" height={150} viewBox="0 0 320 150" accessibilityLabel="Blood sugar reading trend">
      <Path d="M18 128H300M18 73H300M18 18H300" fill="none" stroke={themeBorder("#E1D5EC")} strokeWidth={1}/>
      <Path d={path} fill="none" stroke={themeForeground("#893ABF")} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"/>
      {nums.map((v,i)=><Circle key={i} cx={x(i)} cy={y(v)} r={3.5} fill={themeForeground("#893ABF")}/>)}
    </Svg>
    <Text style={S.small}>{ordered.length} recent readings · {new Date(ordered[0].at).toLocaleDateString()} to {new Date(ordered[ordered.length-1].at).toLocaleDateString()}</Text>
    <Text style={S.small}>Recorded measurements only, not a diagnosis.</Text>
  </View>;
}

function useTrackerReducedMotion() {
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}

function CHFReveal({
  children,
  reducedMotion,
  delay = 0,
}: {
  children: React.ReactNode;
  reducedMotion: boolean;
  delay?: number;
}) {
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const offset = useRef(new Animated.Value(reducedMotion ? 0 : 14)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      offset.setValue(0);
      return;
    }

    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 430,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(offset, {
        toValue: 0,
        duration: 430,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();
  }, [delay, offset, opacity, reducedMotion]);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY: offset }] }}>
      {children}
    </Animated.View>
  );
}

function CHFGlassHeartGraphic() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 230 190" accessibilityElementsHidden>
      <Defs>
        <LinearGradient id="chfHeartGlass" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#FFFFFF")} stopOpacity={0.95} />
          <Stop offset="0.18" stopColor={artworkColor("#F4E7FF")} stopOpacity={0.96} />
          <Stop offset="0.58" stopColor={artworkColor("#CDA8F8")} stopOpacity={0.98} />
          <Stop offset="1" stopColor={artworkColor("#8C55D8")} stopOpacity={0.96} />
        </LinearGradient>
        <LinearGradient id="chfHeartGlow" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#FFFFFF")} stopOpacity={0.92} />
          <Stop offset="1" stopColor={artworkColor("#E5D2FF")} stopOpacity={0.35} />
        </LinearGradient>
        <LinearGradient id="chfOrb" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#FFFFFF")} />
          <Stop offset="1" stopColor={artworkColor("#C49AF1")} />
        </LinearGradient>
      </Defs>

      <Circle cx="135" cy="92" r="82" fill={artworkColor("#F1E7FF")} opacity={0.72} />
      <Ellipse cx="135" cy="164" rx="69" ry="11" fill={artworkColor("#8154BA")} opacity={0.10} />

      <Path
        d="M116 159C94 140 62 112 62 78C62 55 79 40 99 40C115 40 127 49 135 62C143 49 155 40 172 40C193 40 209 55 209 78C209 113 177 140 135 169C128 165 122 162 116 159Z"
        fill={artworkColor("#7345B3")}
        opacity={0.15}
      />
      <Path
        d="M111 151C90 133 69 110 69 82C69 61 84 47 103 47C119 47 129 56 136 69C144 56 154 47 170 47C190 47 205 61 205 82C205 111 181 135 136 164C126 158 118 154 111 151Z"
        fill="url(#chfHeartGlass)"
      />
      <Path
        d="M93 63C108 50 121 51 130 61"
        fill="none"
        stroke={artworkColor("#FFFFFF")}
        strokeWidth="10"
        strokeLinecap="round"
        opacity={0.58}
      />
      <Path
        d="M102 53C116 48 125 51 132 58"
        fill="none"
        stroke={artworkColor("#FFFFFF")}
        strokeWidth="4"
        strokeLinecap="round"
        opacity={0.72}
      />

      <Ellipse
        cx="135"
        cy="102"
        rx="94"
        ry="29"
        fill="none"
        stroke="url(#chfHeartGlow)"
        strokeWidth="5"
        transform="rotate(11 135 102)"
      />
      <Ellipse
        cx="135"
        cy="102"
        rx="94"
        ry="29"
        fill="none"
        stroke={artworkColor("#B997E9")}
        strokeWidth="1.5"
        opacity={0.55}
        transform="rotate(11 135 102)"
      />

      <Circle cx="190" cy="24" r="14" fill="url(#chfOrb)" opacity={0.88} />
      <Circle cx="197" cy="20" r="5" fill={artworkColor("#FFFFFF")} opacity={0.72} />
      <Circle cx="218" cy="87" r="10" fill="url(#chfOrb)" opacity={0.88} />
      <Circle cx="216" cy="84" r="3.5" fill={artworkColor("#FFFFFF")} opacity={0.75} />
      <Circle cx="54" cy="122" r="12" fill="url(#chfOrb)" opacity={0.82} />
      <Circle cx="50" cy="117" r="4" fill={artworkColor("#FFFFFF")} opacity={0.75} />
    </Svg>
  );
}

function FloatingCHFHeart({ reducedMotion }: { reducedMotion: boolean }) {
  const float = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      float.setValue(0);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(float, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(float, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== "web",
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [float, reducedMotion]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        width: 205,
        height: 178,
        transform: [
          {
            translateY: float.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -7],
            }),
          },
          {
            rotate: float.interpolate({
              inputRange: [0, 1],
              outputRange: ["0deg", "1.2deg"],
            }),
          },
        ],
      }}
    >
      <CHFGlassHeartGraphic />
    </Animated.View>
  );
}

function CHFFieldIcon({
  type,
  color = "#6F319F",
}: {
  type: "weight" | "breathing" | "swelling" | "notes";
  color?: string;
}) {
  if (type === "weight") {
    return (
      <Svg width={30} height={30} viewBox="0 0 30 30" accessibilityElementsHidden>
        <Rect x="4" y="5" width="22" height="21" rx="5" fill="none" stroke={themeForeground(color)} strokeWidth="2.2" />
        <Circle cx="15" cy="10.5" r="2.2" fill="none" stroke={themeForeground(color)} strokeWidth="2" />
        <Path d="M15 10.5l3-2.5" stroke={themeForeground(color)} strokeWidth="2" strokeLinecap="round" />
      </Svg>
    );
  }

  if (type === "breathing") {
    return (
      <Svg width={32} height={32} viewBox="0 0 32 32" accessibilityElementsHidden>
        <Path d="M15.5 8v8.5" stroke={themeForeground(color)} strokeWidth="2.2" strokeLinecap="round" />
        <Path d="M16.5 8v8.5" stroke={themeForeground(color)} strokeWidth="2.2" strokeLinecap="round" />
        <Path
          d="M14.5 14C11.3 10.6 8 10.8 6.9 14.8L4.7 22.3C3.9 25.3 5.9 28 8.8 28c3.7 0 5.7-3.2 5.7-7.2V14Z"
          fill="none"
          stroke={themeForeground(color)}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <Path
          d="M17.5 14c3.2-3.4 6.5-3.2 7.6.8l2.2 7.5c.8 3-1.2 5.7-4.1 5.7-3.7 0-5.7-3.2-5.7-7.2V14Z"
          fill="none"
          stroke={themeForeground(color)}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <Path d="M11.3 7.2c0 3.2 1.1 5.3 3.2 6.8M20.7 7.2c0 3.2-1.1 5.3-3.2 6.8" fill="none" stroke={themeForeground(color)} strokeWidth="2" strokeLinecap="round" />
      </Svg>
    );
  }

  if (type === "swelling") {
    return (
      <Svg width={32} height={32} viewBox="0 0 32 32" accessibilityElementsHidden>
        <Path d="M3 9c4-4 8-4 12 0s8 4 14 0" fill="none" stroke={themeForeground(color)} strokeWidth="2.4" strokeLinecap="round" />
        <Path d="M3 16c4-4 8-4 12 0s8 4 14 0" fill="none" stroke={themeForeground(color)} strokeWidth="2.4" strokeLinecap="round" />
        <Path d="M3 23c4-4 8-4 12 0s8 4 14 0" fill="none" stroke={themeForeground(color)} strokeWidth="2.4" strokeLinecap="round" />
      </Svg>
    );
  }

  return (
    <Svg width={30} height={30} viewBox="0 0 30 30" accessibilityElementsHidden>
      <Path d="M6 4h14l4 4v18H6Z" fill="none" stroke={themeForeground(color)} strokeWidth="2.2" strokeLinejoin="round" />
      <Path d="M20 4v5h5M10 13h10M10 17h10M10 21h7" fill="none" stroke={themeForeground(color)} strokeWidth="2" strokeLinecap="round" />
      <Path d="M20 22l4 4" stroke={themeForeground(color)} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function CHFObservationField({
  label,
  value,
  onChange,
  placeholder,
  type,
  editable,
  numeric = false,
  multiline = false,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type: "weight" | "breathing" | "swelling" | "notes";
  editable: boolean;
  numeric?: boolean;
  multiline?: boolean;
  required?: boolean;
}) {
  const focus = useRef(new Animated.Value(0)).current;

  const setFocused = (focused: boolean) => {
    Animated.timing(focus, {
      toValue: focused ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  };

  return (
    <View style={{ gap: 9 }}>
      <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 14, lineHeight: 20, color: C.ink }}>
        {label}
        {required ? <Text style={{ color: themeForeground("#8238B8") }}> *</Text> : null}
      </Text>

      <Animated.View
        style={{
          minHeight: multiline ? 110 : 58,
          borderRadius: 19,
          borderWidth: focus.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 1.6],
          }),
          borderColor: focus.interpolate({
            inputRange: [0, 1],
            outputRange: [themeBorder("#DDD3E6"), "#9E58CF"],
          }),
          backgroundColor: focus.interpolate({
            inputRange: [0, 1],
            outputRange: [themeSurface("#FFFFFFF2"), themeSurface("#FFFDFEFF")],
          }),
          flexDirection: "row",
          alignItems: multiline ? "flex-start" : "center",
          overflow: "hidden",
          opacity: editable ? 1 : 0.7,
        }}
      >
        <Animated.View
          style={{
            width: 58,
            alignSelf: "stretch",
            alignItems: "center",
            justifyContent: multiline ? "flex-start" : "center",
            paddingTop: multiline ? 17 : 0,
            backgroundColor: focus.interpolate({
              inputRange: [0, 1],
              outputRange: [themeSurface("#F8F3FC"), themeSurface("#F0E4FB")],
            }),
          }}
        >
          <CHFFieldIcon type={type} />
        </Animated.View>

        <TextInput
          accessibilityLabel={label}
          editable={editable}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={themeForeground("#9994AC")}
          keyboardType={numeric ? "decimal-pad" : "default"}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          returnKeyType={multiline ? "default" : "next"}
          style={{
            flex: 1,
            minHeight: multiline ? 108 : 56,
            paddingHorizontal: 15,
            paddingTop: multiline ? 15 : 0,
            paddingBottom: multiline ? 15 : 0,
            fontFamily: "DMSans_400Regular",
            fontSize: 16, borderRadius: 14,
            lineHeight: 22,
            color: C.ink,
            textAlignVertical: multiline ? "top" : "center",
          }}
        />
      </Animated.View>
    </View>
  );
}

function CHFEmptyStateGraphic() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 74 74" accessibilityElementsHidden>
      <Defs>
        <LinearGradient id="chfEmptyOrb" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={artworkColor("#F8F2FF")} />
          <Stop offset="1" stopColor={artworkColor("#E9D8FB")} />
        </LinearGradient>
      </Defs>
      <Circle cx="37" cy="37" r="31" fill="url(#chfEmptyOrb)" />
      <Rect x="24" y="21" width="26" height="31" rx="4" fill={artworkColor("#FFFFFF")} stroke={artworkColor("#7440AD")} strokeWidth="2.3" />
      <Path d="M36 21v31" stroke={artworkColor("#7440AD")} strokeWidth="2" opacity={0.62} />
    </Svg>
  );
}

export function TrackerScreen({
  route,
}: NativeStackScreenProps<RootStack, "Tracker">) {
  const { kind } = route.params;
  const trackerWindow = useWindowDimensions();
  const { state, dispatch, refresh } = useCare();
  const n = useNav();
  const [values, setValues] = useState<Record<string, string>>({});
  const [glucoseUnit,setGlucoseUnit]=useState<GlucoseUnit>("mg/dL");
  const glucoseCanonical=useRef<number|null>(null);
  const [glucoseHistoryExpanded,setGlucoseHistoryExpanded]=useState(false);
  const [glucosePeriod,setGlucosePeriod]=useState<GlucosePeriod>(30);
  const [glucoseHistoryLoading,setGlucoseHistoryLoading]=useState(false);
  const [glucoseHistoryError,setGlucoseHistoryError]=useState("");
  const [temperatureUnit, setTemperatureUnit] = useState<TemperatureUnit>("F");
  const temperatureF = useRef<number | null>(null);
  const savingLock = useRef(false);
  const [recentFilter, setRecentFilter] = useState<"today" | "all">("today");
  const [recentLimit, setRecentLimit] = useState(6);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";
  const history = state.entries.filter((e) => e.kind === kind);
  const recentVitals = vitalsEntries(history).filter(entry => {
    if (recentFilter === "all") return true;
    const { start, end } = localDayBounds();
    const timestamp = new Date(entry.recordedAt).getTime();
    return Number.isFinite(timestamp) && timestamp >= Date.parse(start) && timestamp < Date.parse(end);
  });

  useEffect(() => {
    if (kind !== "Vitals") return;
    let active = true;
    void loadTemperaturePreference().then(unit => { if (active) setTemperatureUnit(unit); });
    return () => { active = false; };
  }, [kind]);
  useFocusEffect(useCallback(() => {
    if (kind === "Vitals") void refresh();
  }, [kind, refresh, state.careRecipientId]));

  function switchUnit(unit: TemperatureUnit) {
    if (unit === temperatureUnit) return;
    const raw = values.temperature?.trim();
    let preciseF = temperatureF.current;
    if (raw && preciseF === null && /^\d+(?:\.\d+)?$/.test(raw)) preciseF = toFahrenheit(Number(raw), temperatureUnit);
    if (raw && preciseF !== null) {
      setValues(old => ({ ...old, temperature: displayedTemperature(preciseF!, unit) }));
      temperatureF.current = preciseF;
    }
    setTemperatureUnit(unit);
    setSuccess(false);
    void saveTemperaturePreference(unit).catch(() => {
      setError("Temperature unit changed for this entry, but your display preference could not be saved on this device.");
    });
  }

  async function save() {
    if (savingLock.current) return;
    savingLock.current = true;
    const validationMessage = kind === "Vitals"
      ? validateVitals(values, temperatureUnit)
      : validateEntry(kind, values);
    if (validationMessage) {
      setError(validationMessage);
      savingLock.current = false;
      return;
    }

    setSaving(true);
    setError("");
    try {
      const submitted = kind === "Vitals" ? canonicalVitals(values, temperatureUnit) : kind === "Blood sugar" ? canonicalGlucose(values, glucoseUnit) : values;
      if (kind === "Vitals" && values.temperature?.trim() && temperatureF.current !== null) {
        submitted.temperature = String(Number(temperatureF.current.toFixed(3)));
      }
      const entry = await saveObservation(kind, submitted);
      dispatch({ type: "entry", entry });
      temperatureF.current = null;
      glucoseCanonical.current = null;
      setValues({});
      setSuccess(true);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "We could not save this observation. Please try again.",
      );
    } finally {
      setSaving(false);
      savingLock.current = false;
    }
  }

  if (kind === "Vitals") {
    const setVital = (key: string, value: string) => {
      setValues((old) => ({ ...old, [key]: value }));
      if (key === "temperature") temperatureF.current = /^\d+(?:\.\d+)?$/.test(value.trim()) ? toFahrenheit(Number(value), temperatureUnit) : null;
      setSuccess(false);
      if (error) setError("");
    };

    return (
      <Page>
        <TrackerTopBar onBack={() => n.goBack()} onHelp={() => n.navigate("Resources")} />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            marginBottom: 0,
          }}
        >
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text
              style={[
                S.eyebrow,
                { color: themeForeground("#74328F"), fontSize: 10.5, letterSpacing: 2.5 },
              ]}
            >
              DAILY CARE JOURNAL
            </Text>
            <Text
              accessibilityRole="header"
              style={{
                fontFamily: "DMSans_700Bold",
                fontSize: 40,
                lineHeight: 45,
                letterSpacing: -0.9,
                color: themeForeground("#17143D"),
              }}
            >
              Vitals
            </Text>
            <Text
              style={{
                fontFamily: "DMSans_400Regular",
                fontSize: 15.5,
                lineHeight: 22,
                color: themeForeground("#747184"),
              }}
            >
              Notice, record, and share with your healthcare team.
            </Text>
          </View>

          <View
            pointerEvents="none"
            style={{
              width: "36%",
              maxWidth: 150,
              height: 126,
              flexShrink: 0,
            }}
          >
            <VitalsHeroGraphic />
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Emergency and warning signs"
          onPress={() => n.navigate("Emergency")}
          style={({ pressed }) => ({
            minHeight: 82,
            paddingVertical: 10,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: themeBorder("#F3C9D2"),
            backgroundColor: themeBackground("#FFF1F2"),
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 13,
            gap: 10,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: themeBackground("#FFDCE2"),
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: themeBackground("#E54563"),
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: "DMSans_700Bold",
                  fontSize: 22,
                  color: themeForeground("#FFFFFF"),
                }}
              >
                !
              </Text>
            </View>
          </View>

          <View style={{ flex: 1, gap: 3 }}>
            <Text
              style={{
                fontFamily: "DMSans_700Bold",
                fontSize: 16,
                lineHeight: 21,
                color: themeForeground("#A11E39"),
              }}
            >
              Emergency & warning signs
            </Text>
            <Text
              style={{
                fontFamily: "DMSans_400Regular",
                fontSize: 13,
                lineHeight: 18,
                color: themeForeground("#B05C6B"),
              }}
            >
              Know when to get help.
            </Text>
          </View>
          <Icon name="chevron-forward" size={23} color={themeForeground("#C73250")} />
        </Pressable>

        {readOnly && (
          <Card
            style={{
              borderRadius: 22,
              padding: 16,
              minHeight: 106,
              backgroundColor: themeBackground("#F3ECFA"),
              borderColor: themeBorder("#E8DAF0"),
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
            }}
          >
            <View
              style={{
                width: 54,
                height: 54,
                borderRadius: 27,
                backgroundColor: themeBackground("#E5D5F4"),
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="eye-outline" size={28} color={themeForeground("#7D36A1")} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text
                style={{
                  fontFamily: "DMSans_700Bold",
                  fontSize: 16,
                  lineHeight: 21,
                  color: C.ink,
                }}
              >
                Viewer access is read-only.
              </Text>
              <Text
                style={{
                  fontFamily: "DMSans_400Regular",
                  fontSize: 12.5,
                  lineHeight: 18,
                  color: C.muted,
                }}
              >
                You can review the shared care record, but only the Owner or a
                Caregiver can make changes.
              </Text>
            </View>
          </Card>
        )}

        <Card
          style={{
            borderRadius: 26,
            padding: 14,
            gap: 14,
            backgroundColor: themeBackground("#FFFEFF"),
            borderColor: themeBorder("#EEE8F0"),
          }}
        >
          <View style={[S.between, { gap: 6, flexWrap: "wrap" }]}>
            <Text
              style={[
                S.eyebrow,
                { color: themeForeground("#74328F"), fontSize: 10.5, letterSpacing: 1.6, flexShrink: 1 },
              ]}
            >
              NEW OBSERVATION
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Track progress"
              onPress={() => n.navigate("VitalsProgress")}
              style={({ pressed }) => ({
                minHeight: 40,
                borderRadius: 20,
                backgroundColor: themeBackground("#F3ECFA"),
                paddingHorizontal: 10,
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
                opacity: pressed ? 0.72 : 1,
              })}
            >
              <Icon name="bar-chart-outline" size={18} color={themeForeground("#7C3AA0")} />
              <Text
                style={{
                  fontFamily: "DMSans_600SemiBold",
                  fontSize: 12,
                  color: C.ink,
                }}
              >
                Track progress
              </Text>
              <Icon name="chevron-forward" size={15} color={themeForeground("#7C3AA0")} />
            </Pressable>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "stretch",
              gap: 10,
            }}
          >
            <VitalMetricField
              label="Systolic blood pressure"
              unit="mmHg"
              icon="heart-outline"
              iconBackground="#FFF0F4"
              iconColor="#EB4772"
              placeholder="e.g. 120"
              value={values.systolic || ""}
              onChange={(value) => setVital("systolic", value)}
              editable={!readOnly && !saving}
            />
            <VitalMetricField
              label="Diastolic blood pressure"
              unit="mmHg"
              icon="heart-circle-outline"
              iconBackground="#F2E9FA"
              iconColor="#7E3AA3"
              placeholder="e.g. 80"
              value={values.diastolic || ""}
              onChange={(value) => setVital("diastolic", value)}
              editable={!readOnly && !saving}
            />
          </View>
          <View style={{ flexDirection: "row", alignItems: "stretch", gap: 10 }}>
            <VitalMetricField
              label="Pulse"
              unit="bpm"
              icon="pulse-outline"
              iconBackground="#F2E9FA"
              iconColor="#8537A7"
              placeholder="e.g. 72"
              value={values.pulse || ""}
              onChange={(value) => setVital("pulse", value)}
              editable={!readOnly && !saving}
            />
            <VitalMetricField
              label="Temperature"
              unit={`°${temperatureUnit}`}
              icon="thermometer-outline"
              iconBackground="#EAF2FF"
              iconColor="#3578C7"
              placeholder={temperatureUnit === "F" ? "e.g. 98.6" : "e.g. 37.0"}
              value={values.temperature || ""}
              onChange={(value) => setVital("temperature", value)}
              editable={!readOnly && !saving}
            />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 9 }}>
            <Text style={[S.small, { flex: 1, color: themeForeground("#82738F") }]}>Temperature unit</Text>
            <View style={{ flexDirection: "row", backgroundColor: themeBackground("#F3ECFA"), borderRadius: 19, padding: 3, gap: 3 }}>
              {(["C", "F"] as TemperatureUnit[]).map(unit => (
                <Pressable key={unit} accessibilityRole="button"
                  accessibilityLabel={unit === "C" ? "Celsius" : "Fahrenheit"}
                  accessibilityState={{ selected: temperatureUnit === unit, disabled: saving || readOnly }}
                  disabled={saving || readOnly} onPress={() => switchUnit(unit)}
                  style={({ pressed }) => ({
                    borderRadius: 16, paddingHorizontal: 19, paddingVertical: 10,
                    backgroundColor: temperatureUnit === unit ? "#753895" : themeBackground("#F3ECFA"),
                    opacity: pressed ? .75 : 1,
                  })}>
                  <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 13, color: temperatureUnit === unit ? "#FFFFFF" : themeForeground("#723597") }}>°{unit}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={{ height: 1, backgroundColor: themeBackground("#EEE8F0") }} />

          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: themeBackground("#F3E8FB"),
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="document-text-outline" size={22} color={themeForeground("#7C3AA0")} />
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              <Text
                style={{
                  fontFamily: "DMSans_600SemiBold",
                  fontSize: 13,
                  color: C.ink,
                }}
              >
                Additional notes (optional)
              </Text>
              <TextInput
                accessibilityLabel="Additional notes"
                editable={!readOnly && !saving}
                multiline
                placeholder="Write here..."
                placeholderTextColor={themeForeground("#A7A0B2")}
                value={values.notes || ""}
                onChangeText={(value) => setVital("notes", value)}
                style={{
                  minHeight: 94,
                  borderRadius: 15,
                  borderWidth: 1,
                  borderColor: themeBorder("#DED3E4"),
                  backgroundColor: themeBackground(C.white),
                  paddingHorizontal: 14,
                  paddingTop: 13,
                  fontFamily: "DMSans_400Regular",
                  fontSize: 16,
                  lineHeight: 22,
                  color: C.ink,
                  textAlignVertical: "top",
                  opacity: readOnly ? 0.72 : 1,
                }}
              />
            </View>
          </View>

          {Boolean(error) && (
            <Text
              accessibilityRole="alert"
              style={{
                fontFamily: "DMSans_500Medium",
                fontSize: 12.5,
                lineHeight: 18,
                color: C.rose,
              }}
            >
              {error}
            </Text>
          )}

          {success && (
            <Text
              accessibilityRole="alert"
              style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 13,
                color: C.green,
              }}
            >
              Observation saved securely.
            </Text>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save observation"
            accessibilityState={{ disabled: saving || readOnly }}
            disabled={saving || readOnly}
            onPress={() => void save()}
            style={({ pressed }) => ({
              minHeight: 56,
              borderRadius: 28,
              backgroundColor: themeBackground("#8138A3"),
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              opacity: readOnly || saving ? 0.56 : pressed ? 0.82 : 1,
              shadowColor: themeShadow("#5B276E"),
              shadowOpacity: 0.14,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 7 },
              elevation: 3,
            })}
          >
            <Icon
              name={saving ? "hourglass-outline" : "add-outline"}
              size={22}
              color={C.white}
            />
            <Text
              style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 15,
                color: themeForeground("#FFFFFF"),
              }}
            >
              {saving ? "Saving observation…" : "Save observation"}
            </Text>
          </Pressable>
        </Card>

        <View style={S.between}>
          <Text style={[S.h2, { fontSize: 23, color: C.ink, flex: 1, minWidth: 0 }]}>Recent observations</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={recentFilter === "today" ? "Show all observations" : "Show today's observations"}
            onPress={() => { setRecentFilter(old => old === "today" ? "all" : "today"); setRecentLimit(6); }}
            style={{
              borderRadius: 22, paddingHorizontal: 13, paddingVertical: 11,
              backgroundColor: themeBackground("#F6F1F9"), borderWidth: 1,
              borderColor: themeBorder("#E8E0ED"), flexDirection: "row", alignItems: "center", gap: 7,
            }}>
            <Icon name="calendar-outline" size={18} color={themeForeground("#5C2E72")} />
            <Text style={[S.small, { color: themeForeground("#5C2E72") }]}>{recentFilter === "today" ? "Today" : "All dates"}</Text>
            <Icon name="chevron-down" size={15} color={themeForeground("#5C2E72")} />
          </Pressable>
        </View>

        {!recentVitals.length ? (
          <Card
            style={{
              minHeight: 154,
              borderRadius: 24,
              padding: 16,
              borderColor: themeBorder("#DDD0E7"),
              backgroundColor: themeBackground("#FBF8FD"),
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
            }}
          >
            <View style={{ width: 132, height: 98 }}>
              <VitalsEmptyGraphic />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text
                style={{
                  fontFamily: "DMSans_700Bold",
                  fontSize: 16,
                  lineHeight: 21,
                  color: C.ink,
                }}
              >
                A fresh page for today.
              </Text>
              <Text
                style={{
                  fontFamily: "DMSans_400Regular",
                  fontSize: 12.5,
                  lineHeight: 18,
                  color: C.muted,
                }}
              >
                No observations were recorded for this date range. Switch to All dates to review earlier measurements.
              </Text>
            </View>
          </Card>
        ) : (
          recentVitals.slice(0, recentLimit).map((entry) => (
            <Card key={entry.id} style={{ borderRadius: 22, gap: 11 }}>
              <Text style={S.eyebrow}>
                {new Date(entry.recordedAt).toLocaleString()}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  columnGap: 12,
                  rowGap: 12,
                }}
              >
                {trackerFields[kind]
                  .filter((field) => entry.values[field.key])
                  .map((field) => (
                    <View
                      key={field.key}
                      style={{
                        width: "47%",
                        backgroundColor: themeBackground("#FAF6FC"),
                        borderRadius: 16,
                        padding: 12,
                      }}
                    >
                      <Text style={S.small}>{field.label}</Text>
                      <Text style={[S.h3, { marginTop: 3 }]}>
                        {field.key === "temperature" ? temperatureForDisplay(entry.values, temperatureUnit) : entry.values[field.key]}
                      </Text>
                    </View>
                  ))}
              </View>
              {Boolean(entry.values.notes) && <Txt>{entry.values.notes}</Txt>}
            </Card>
          ))
        )}
        {recentVitals.length > recentLimit && (
          <Button title="Load more observations" secondary onPress={() => setRecentLimit(old => old + 6)} />
        )}
      </Page>
    );
  }


  if (kind === "CHF symptoms") {
    const reducedMotion = useTrackerReducedMotion();
    const setChfValue = (key: string, value: string) => {
      setValues((old) => ({ ...old, [key]: value }));
      setSuccess(false);
      if (error) setError("");
    };

    return (
      <Page>
        <View
          style={{
            marginHorizontal: -20,
            marginTop: -18,
            paddingHorizontal: 20,
            paddingTop: 18,
            paddingBottom: 12,
            overflow: "hidden",
          }}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 480 355"
            preserveAspectRatio="none"
            style={{ position: "absolute", inset: 0 }}
            accessibilityElementsHidden
          >
            <Defs>
              <LinearGradient id="chfPageHeroBg" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={artworkBackdrop("#FBF8FF", "#1E1A29")} />
                <Stop offset="0.48" stopColor={artworkBackdrop("#F6EDFF", "#2A2239")} />
                <Stop offset="1" stopColor={artworkBackdrop("#EEE2FC", "#3A2C50")} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="480" height="355" fill="url(#chfPageHeroBg)" />
            <Path d="M0 92C73 85 115 128 175 130C261 132 308 76 480 86V0H0Z" fill={artworkBackdrop("#FFFFFF", "#4A3A63")} opacity={0.35} />
            <Path d="M0 318C88 267 161 282 242 313C314 340 382 322 480 288V355H0Z" fill={artworkBackdrop("#FFFFFF", "#4A3A63")} opacity={0.48} />
            <Circle cx="435" cy="44" r="92" fill={artworkBackdrop("#FFFFFF", "#4A3A63")} opacity={0.35} />
          </Svg>

          <CHFReveal reducedMotion={reducedMotion}>
            <View
              style={{
                minHeight: 58,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={() => n.goBack()}
                style={({ pressed }) => ({
                  width: 50,
                  height: 50,
                  borderRadius: 25,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: themeBackground("#FFFFFFA8"),
                  borderWidth: 1,
                  borderColor: themeBorder("#FFFFFFDD"),
                  opacity: pressed ? 0.68 : 1,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                })}
              >
                <Icon name="chevron-back-outline" size={27} color={themeForeground("#24164B")} />
              </Pressable>

              <Text
                accessibilityRole="header"
                style={{
                  fontFamily: "DMSans_700Bold",
                  fontSize: 19,
                  lineHeight: 24,
                  color: C.ink,
                }}
              >
                Daily care
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Daily care help"
                onPress={() => n.navigate("Resources")}
                style={({ pressed }) => ({
                  width: 50,
                  height: 50,
                  borderRadius: 25,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: themeBackground("#FFFFFFA8"),
                  borderWidth: 1,
                  borderColor: themeBorder("#FFFFFFDD"),
                  opacity: pressed ? 0.68 : 1,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                })}
              >
                <Icon name="help-circle-outline" size={26} color={themeForeground("#5143BC")} />
              </Pressable>
            </View>
          </CHFReveal>

          <CHFReveal reducedMotion={reducedMotion} delay={70}>
            <View style={{ minHeight: 225, position: "relative", justifyContent: "center" }}>
              <View style={{ maxWidth: 250, gap: 8, zIndex: 2 }}>
                <Text
                  style={[
                    S.eyebrow,
                    {
                      color: themeForeground("#8A3EB5"),
                      fontSize: 10.5,
                      letterSpacing: 2.5,
                    },
                  ]}
                >
                  DAILY CARE JOURNAL
                </Text>

                <Text
                  style={{
                    fontFamily: "DMSans_700Bold",
                    fontSize: 40,
                    lineHeight: 44,
                    letterSpacing: -1.05,
                    color: themeForeground("#10103B"),
                  }}
                >
                  CHF symptoms
                </Text>

                <Text
                  style={{
                    fontFamily: "DMSans_400Regular",
                    fontSize: 18,
                    lineHeight: 24,
                    color: themeForeground("#747087"),
                  }}
                >
                  Notice. Record. Share.
                </Text>
              </View>

              <View style={{ position: "absolute", right: -13, top: 7 }}>
                <FloatingCHFHeart reducedMotion={reducedMotion} />
              </View>
            </View>
          </CHFReveal>
        </View>

        <CHFReveal reducedMotion={reducedMotion} delay={120}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Emergency and warning signs"
            onPress={() => n.navigate("Emergency")}
            style={({ pressed }) => ({
              minHeight: 92,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: themeBorder("#F0BFCB"),
              backgroundColor: themeBackground("#FFF2F4"),
              paddingHorizontal: 18,
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              opacity: pressed ? 0.76 : 1,
              transform: [{ scale: pressed ? 0.992 : 1 }],
              shadowColor: themeShadow("#7D344E"),
              shadowOpacity: 0.035,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 6 },
              elevation: 1,
            })}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                borderWidth: 2,
                borderColor: themeBorder("#D83D60"),
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: themeBackground("#FFF9FA"),
              }}
            >
              <Text
                style={{
                  fontFamily: "DMSans_700Bold",
                  fontSize: 24,
                  color: themeForeground("#D3365B"),
                  marginTop: -1,
                }}
              >
                !
              </Text>
            </View>

            <View style={{ flex: 1, gap: 3 }}>
              <Text
                style={{
                  fontFamily: "DMSans_700Bold",
                  fontSize: 16,
                  lineHeight: 21,
                  color: themeForeground("#C72D51"),
                }}
              >
                Emergency & warning signs
              </Text>
              <Text
                style={{
                  fontFamily: "DMSans_400Regular",
                  fontSize: 13.5,
                  lineHeight: 19,
                  color: themeForeground("#A45D6D"),
                }}
              >
                Know when to get help
              </Text>
            </View>

            <Icon name="chevron-forward-outline" size={24} color={themeForeground("#C72D51")} />
          </Pressable>
        </CHFReveal>

        {readOnly && <ReadOnlyCareNotice />}

        <CHFReveal reducedMotion={reducedMotion} delay={170}>
          <View
            style={{
              borderRadius: 28,
              borderWidth: 1,
              borderColor: themeBorder("#FFFFFFD9"),
              backgroundColor: themeBackground("#FFFFFFCF"),
              padding: 18,
              gap: 17,
              shadowColor: themeShadow("#563864"),
              shadowOpacity: 0.055,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 10 },
              elevation: 2,
            }}
          >
            <Text
              style={[
                S.eyebrow,
                {
                  color: themeForeground("#7C35A4"),
                  fontSize: 10.5,
                  letterSpacing: 2.35,
                },
              ]}
            >
              NEW OBSERVATION
            </Text>

            <CHFObservationField
              label="Weight (lb)"
              value={values.weight || ""}
              onChange={(value) => setChfValue("weight", value)}
              placeholder="Enter weight"
              type="weight"
              numeric
              editable={!readOnly && !saving}
            />

            <CHFObservationField
              label="Breathing compared with usual"
              value={values.breathing || ""}
              onChange={(value) => setChfValue("breathing", value)}
              placeholder="Describe any changes"
              type="breathing"
              required
              editable={!readOnly && !saving}
            />

            <CHFObservationField
              label="Swelling or other changes"
              value={values.swelling || ""}
              onChange={(value) => setChfValue("swelling", value)}
              placeholder="What have you noticed?"
              type="swelling"
              editable={!readOnly && !saving}
            />

            <CHFObservationField
              label="Additional notes (optional)"
              value={values.notes || ""}
              onChange={(value) => setChfValue("notes", value)}
              placeholder="Add a note..."
              type="notes"
              multiline
              editable={!readOnly && !saving}
            />

            {Boolean(error) && (
              <Text
                accessibilityRole="alert"
                style={{
                  fontFamily: "DMSans_600SemiBold",
                  fontSize: 12.5,
                  lineHeight: 18,
                  color: C.rose,
                }}
              >
                {error}
              </Text>
            )}

            {success && (
              <Text
                accessibilityRole="alert"
                style={{
                  fontFamily: "DMSans_600SemiBold",
                  fontSize: 13,
                  color: C.green,
                }}
              >
                Observation saved securely.
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save observation"
              accessibilityState={{ disabled: saving || readOnly }}
              disabled={saving || readOnly}
              onPress={() => void save()}
              style={({ pressed }) => ({
                minHeight: 58,
                borderRadius: 29,
                overflow: "hidden",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                opacity: readOnly || saving ? 0.52 : pressed ? 0.82 : 1,
                transform: [{ scale: pressed && !readOnly && !saving ? 0.99 : 1 }],
                shadowColor: themeShadow("#6C2A98"),
                shadowOpacity: 0.14,
                shadowRadius: 13,
                shadowOffset: { width: 0, height: 7 },
                elevation: 3,
              })}
            >
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 430 58"
                preserveAspectRatio="none"
                style={{ position: "absolute", inset: 0 }}
                accessibilityElementsHidden
              >
                <Defs>
                  <LinearGradient id="chfSaveGradient" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor={artworkColor("#6F2C9C")} />
                    <Stop offset="0.5" stopColor={artworkColor("#8D3DBC")} />
                    <Stop offset="1" stopColor={artworkColor("#A54AD0")} />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="430" height="58" rx="29" fill="url(#chfSaveGradient)" />
              </Svg>
              <Icon
                name={saving ? "hourglass-outline" : "checkmark-outline"}
                size={24}
                color={C.white}
              />
              <Text
                style={{
                  fontFamily: "DMSans_600SemiBold",
                  fontSize: 15.5,
                  color: themeForeground("#FFFFFF"),
                }}
              >
                {saving ? "Saving observation…" : "Save observation"}
              </Text>
            </Pressable>

            <Text
              style={{
                fontFamily: "DMSans_400Regular",
                fontSize: 12,
                lineHeight: 18,
                color: themeForeground("#77738B"),
              }}
            >
              * Required
            </Text>
          </View>
        </CHFReveal>

        <CHFReveal reducedMotion={reducedMotion} delay={220}>
          <View style={{ gap: 12 }}>
            <Text
              style={{
                fontFamily: "DMSans_700Bold",
                fontSize: 25,
                lineHeight: 31,
                letterSpacing: -0.45,
                color: C.ink,
              }}
            >
              Recent observations
            </Text>

            {!history.length ? (
              <View
                style={{
                  minHeight: 162,
                  borderRadius: 28,
                  borderWidth: 1,
                  borderColor: themeBorder("#FFFFFFD9"),
                  backgroundColor: themeBackground("#FFFFFFC9"),
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 20,
                  shadowColor: themeShadow("#563864"),
                  shadowOpacity: 0.045,
                  shadowRadius: 16,
                  shadowOffset: { width: 0, height: 8 },
                  elevation: 2,
                }}
              >
                <View style={{ width: 72, height: 72 }}>
                  <CHFEmptyStateGraphic />
                </View>
                <Text
                  style={{
                    marginTop: 4,
                    fontFamily: "DMSans_700Bold",
                    fontSize: 17,
                    lineHeight: 22,
                    color: C.ink,
                  }}
                >
                  No observations yet
                </Text>
                <Text
                  style={{
                    marginTop: 4,
                    fontFamily: "DMSans_400Regular",
                    fontSize: 13,
                    lineHeight: 18,
                    color: C.muted,
                    textAlign: "center",
                  }}
                >
                  Your saved entries will appear here.
                </Text>
              </View>
            ) : (
              history.map((entry) => (
                <View
                  key={entry.id}
                  style={{
                    borderRadius: 24,
                    borderWidth: 1,
                    borderColor: themeBorder("#EAE2F0"),
                    backgroundColor: themeBackground("#FFFFFFCC"),
                    padding: 16,
                    gap: 11,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                    <Text style={[S.eyebrow, { color: themeForeground("#79399F") }]}>
                      {new Date(entry.recordedAt).toLocaleString()}
                    </Text>
                    <Icon name="heart-outline" size={19} color={themeForeground("#8A42B3")} />
                  </View>

                  {trackerFields[kind]
                    .filter((field) => entry.values[field.key])
                    .map((field) => (
                      <View
                        key={field.key}
                        style={{
                          borderRadius: 16,
                          padding: 12,
                          backgroundColor: themeBackground("#F8F3FC"),
                        }}
                      >
                        <Text style={S.small}>{field.label}</Text>
                        <Text style={[S.h3, { marginTop: 3 }]}>{entry.values[field.key]}</Text>
                      </View>
                    ))}

                  {Boolean(entry.values.notes) && (
                    <View
                      style={{
                        borderRadius: 16,
                        padding: 12,
                        backgroundColor: themeBackground("#FBF8FD"),
                      }}
                    >
                      <Text style={S.small}>Additional notes</Text>
                      <Txt style={{ marginTop: 3 }}>{entry.values.notes}</Txt>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        </CHFReveal>

        <CHFReveal reducedMotion={reducedMotion} delay={270}>
          <View
            style={{
              minHeight: 72,
              borderRadius: 24,
              paddingHorizontal: 16,
              paddingVertical: 13,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              backgroundColor: themeBackground("#FBF8FF"),
            }}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: themeBackground("#F0E5FB"),
              }}
            >
              <Icon name="shield-checkmark-outline" size={25} color={themeForeground("#6F2EA0")} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: "DMSans_700Bold",
                  fontSize: 12.5,
                  lineHeight: 18,
                  color: C.ink,
                }}
              >
                For recording, not diagnosis.
              </Text>
              <Text
                style={{
                  fontFamily: "DMSans_400Regular",
                  fontSize: 12,
                  lineHeight: 17,
                  color: C.muted,
                }}
              >
                Follow your healthcare team’s care plan.
              </Text>
            </View>
          </View>
        </CHFReveal>
      </Page>
    );
  }

  if (kind === "Blood sugar") {
    const setBloodSugar = (key: string, value: string) => {
      const next=key==="notes"?value.slice(0,300):value;
      setValues(old=>({...old,[key]:next}));
      if(key==="glucose"){
        const v=Number(next);
        glucoseCanonical.current=/^\d+(?:\.\d+)?$/.test(next)&&v>0?glucoseToMgDl(v,glucoseUnit):null;
      }
      setSuccess(false);
    };
    const switchGlucoseUnit=(next:GlucoseUnit)=>{
      if(next===glucoseUnit)return;
      if(values.glucose?.trim()&&glucoseCanonical.current!==null)
        setValues(old=>({...old,glucose:glucoseDisplay(glucoseCanonical.current!,next)}));
      setGlucoseUnit(next);
    };
    const visibleGlucoseHistory=glucoseHistoryEntries(history,glucoseHistoryExpanded?glucosePeriod:null)
      .slice(0,glucoseHistoryExpanded?undefined:3);
    const openGlucoseHistory=()=>{
      if(glucoseHistoryExpanded){setGlucoseHistoryExpanded(false);return;}
      setGlucoseHistoryExpanded(true);setGlucoseHistoryLoading(true);
      void refresh().catch(e=>setGlucoseHistoryError(String(e))).finally(()=>setGlucoseHistoryLoading(false));
    };

    const bloodContentWidth = Math.min(440, Math.max(0, trackerWindow.width - 40));
    const compactBloodLayout = bloodContentWidth < 390 || trackerWindow.fontScale > 1.05;
    const showBloodArtwork = bloodContentWidth >= 260 && trackerWindow.fontScale <= 1.25;
    const bloodArtworkWidth = Math.min(170, bloodContentWidth * 0.35);
    const todayLabel = new Date().toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    return (
      <Page>
        <TrackerTopBar onBack={() => n.goBack()} onHelp={() => n.navigate("Resources")} />

        <View
          style={{
            position: "relative",
            overflow: "hidden",
            marginHorizontal: -20,
            paddingHorizontal: 20,
            paddingVertical: 16,
            gap: 10,
          }}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 440 250"
            preserveAspectRatio="none"
            style={{ position: "absolute", inset: 0 }}
            accessibilityElementsHidden
          >
            <Defs>
              <LinearGradient id="bloodHeroBg" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={artworkBackdrop("#FFFFFF", "#1C1925")} />
                <Stop offset="0.64" stopColor={artworkBackdrop("#FCFAFF", "#241E31")} />
                <Stop offset="1" stopColor={artworkBackdrop("#F1E8FD", "#35294A")} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="440" height="250" fill="url(#bloodHeroBg)" />
            <Circle cx="410" cy="58" r="92" fill={artworkBackdrop("#F4EEFF", "#3D2F55")} opacity={0.84} />
          </Svg>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 13,
                  backgroundColor: themeBackground("#E9D8FF"),
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="water-outline" size={23} color={themeForeground("#813DCA")} />
              </View>
              <Text
                style={[
                  S.eyebrow,
                  { color: themeForeground("#74328F"), fontSize: 10.5, letterSpacing: 2.35, flex: 1, minWidth: 0 },
                ]}
              >
                DAILY CARE JOURNAL
              </Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0, gap: 9 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontFamily: "DMSans_700Bold",
                fontSize: compactBloodLayout ? 32 : 39,
                letterSpacing: -1.05,
                color: themeForeground("#17143D"),
              }}
            >
              Blood sugar
            </Text>

            <Text
              style={{
                fontFamily: "DMSans_400Regular",
                fontSize: 15.5,
                lineHeight: 22,
                color: themeForeground("#747184"),
              }}
            >
              Notice, record, and share with your healthcare team.
            </Text>
          </View>

          {showBloodArtwork && (
            <View
              pointerEvents="none"
              accessible={false}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ width: bloodArtworkWidth, height: bloodArtworkWidth * 190 / 230, flexShrink: 0 }}
            >
              <BloodSugarHeroGraphic />
            </View>
          )}
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Emergency and warning signs"
          onPress={() => n.navigate("Emergency")}
          style={({ pressed }) => ({
            minHeight: 94,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: themeBorder("#F3C8D0"),
            backgroundColor: themeBackground("#FFF2F2"),
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 18,
            gap: 14,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <View
            style={{
              width: 54,
              height: 54,
              borderRadius: 27,
              backgroundColor: themeBackground("#FFE0E4"),
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="warning-outline" size={29} color={themeForeground("#D83354")} />
          </View>

          <View style={{ flex: 1, gap: 4 }}>
            <Text
              style={{
                fontFamily: "DMSans_700Bold",
                fontSize: 16,
                lineHeight: 21,
                color: themeForeground("#A4243C"),
              }}
            >
              Emergency & warning signs
            </Text>
            <Text
              style={{
                fontFamily: "DMSans_400Regular",
                fontSize: 13,
                lineHeight: 18,
                color: themeForeground("#B05C6B"),
              }}
            >
              Know when to get help and what to watch for.
            </Text>
          </View>

          <Icon name="chevron-forward" size={22} color={themeForeground("#CF3552")} />
        </Pressable>

        {readOnly && <ReadOnlyCareNotice />}

        <Card
          style={{
            borderRadius: 28,
            padding: 18,
            gap: 18,
            backgroundColor: themeBackground("#FFFEFF"),
            borderColor: themeBorder("#EDE6F2"),
            shadowColor: themeShadow("#382840"),
            shadowOpacity: 0.045,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 9 },
            elevation: 2,
          }}
        >
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, maxWidth: "100%", ...(compactBloodLayout ? { width: "100%" as const } : {}) }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 14,
                  backgroundColor: themeBackground("#F0E4FF"),
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="document-text-outline" size={22} color={themeForeground("#7C3ABE")} />
              </View>
              <Text style={[S.h2, { fontSize: 20, flexShrink: 1, minWidth: 0 }]}>New observation</Text>
            </View>

            <View
              style={{
                minHeight: 38,
                maxWidth: "100%",
                borderRadius: 19,
                backgroundColor: themeBackground("#F3EAFE"),
                paddingHorizontal: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 7,
              }}
            >
              <Icon name="time-outline" size={17} color={themeForeground("#7E3BBE")} />
              <Text
                style={{
                  fontFamily: "DMSans_600SemiBold",
                  fontSize: 11.5,
                  flexShrink: 1,
                  color: themeForeground("#6F35A5"),
                }}
              >
                {todayLabel}
              </Text>
            </View>
          </View>

          <View style={{gap:8}}>
            <Text style={[S.small,{fontFamily:"DMSans_600SemiBold"}]}>Glucose unit</Text>
            <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
              {(["mg/dL","mmol/L"] as GlucoseUnit[]).map(unit=><Pressable key={unit}
                accessibilityRole="button" accessibilityLabel={`Use ${unit}`}
                accessibilityState={{selected:unit===glucoseUnit,disabled:saving}}
                disabled={saving} onPress={()=>switchGlucoseUnit(unit)}
                style={{borderRadius:20,paddingHorizontal:17,minHeight:38,
                  backgroundColor:themeBackground(unit===glucoseUnit?"#E7D4F7":"#F6F0FC"),
                  justifyContent:"center"}}>
                <Text style={{color:themeForeground("#72349D"),fontFamily:"DMSans_600SemiBold"}}>{unit}</Text>
              </Pressable>)}
            </View>
          </View>
          <BloodSugarField
            label={`Blood glucose (${glucoseUnit}) *`}
            value={values.glucose || ""}
            onChange={(value) => setBloodSugar("glucose", value)}
            icon="water-outline"
            placeholder="Enter reading"
            numeric
            unit={glucoseUnit}
            editable={!readOnly && !saving}
          />

          <BloodSugarTimingPicker value={values.timing || ""}
            onChange={value=>setBloodSugar("timing",value)}
            editable={!readOnly && !saving} />

          <BloodSugarField
            label="Additional notes (optional)"
            value={values.notes || ""}
            onChange={(value) => setBloodSugar("notes", value)}
            icon="document-text-outline"
            placeholder="Write any notes..."
            multiline
            editable={!readOnly && !saving}
            trailing={
              <Text
                style={{
                  position: "absolute",
                  right: 15,
                  bottom: 12,
                  fontFamily: "DMSans_400Regular",
                  fontSize: 11.5,
                  color: themeForeground("#9B93A8"),
                }}
              >
                {(values.notes || "").length}/300
              </Text>
            }
          />

          {Boolean(error) && (
            <Text
              accessibilityRole="alert"
              style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 12.5,
                lineHeight: 18,
                color: C.rose,
              }}
            >
              {error}
            </Text>
          )}

          {success && (
            <Text
              accessibilityRole="alert"
              style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 13,
                color: C.green,
              }}
            >
              Observation saved securely.
            </Text>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save observation"
            accessibilityState={{ disabled: saving || readOnly }}
            disabled={saving || readOnly}
            onPress={() => void save()}
            style={({ pressed }) => ({
              minHeight: 58,
              borderRadius: 29,
              overflow: "hidden",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              opacity: readOnly || saving ? 0.55 : pressed ? 0.82 : 1,
              shadowColor: themeShadow("#6B2A93"),
              shadowOpacity: 0.14,
              shadowRadius: 13,
              shadowOffset: { width: 0, height: 7 },
              elevation: 3,
            })}
          >
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 400 58"
              preserveAspectRatio="none"
              style={{ position: "absolute", inset: 0 }}
              accessibilityElementsHidden
            >
              <Defs>
                <LinearGradient id="saveGradient" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={artworkColor("#8B3FC7")} />
                  <Stop offset="0.5" stopColor={artworkColor("#9C45D2")} />
                  <Stop offset="1" stopColor={artworkColor("#7130A8")} />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="400" height="58" rx="29" fill="url(#saveGradient)" />
            </Svg>
            <Icon
              name={saving ? "hourglass-outline" : "checkmark-outline"}
              size={23}
              color={C.white}
            />
            <Text
              style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 15,
                color: themeForeground("#FFFFFF"),
              }}
            >
              {saving ? "Saving observation…" : "Save observation"}
            </Text>
          </Pressable>

          <Text
            style={{
              fontFamily: "DMSans_400Regular",
              fontSize: 12,
              lineHeight: 18,
              color: themeForeground("#77758B"),
            }}
          >
            * Required. Readings are linked to the selected care profile and the person who recorded them. They are not a diagnosis.
          </Text>
        </Card>

        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <Text
            style={{
              fontFamily: "DMSans_700Bold",
              fontSize: compactBloodLayout ? 22 : 25,
              flexShrink: 1,
              minWidth: 0,
              ...(compactBloodLayout ? { width: "100%" as const } : {}),
              letterSpacing: -0.45,
              color: C.ink,
            }}
          >
            Your recent observations
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={openGlucoseHistory}
            style={({ pressed }) => ({
              minHeight: 44,
              maxWidth: "100%",
              paddingHorizontal: 5,
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Text
              style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 13,
                flexShrink: 1,
                color: themeForeground("#7D36B5"),
              }}
            >
              {glucoseHistoryExpanded ? "Show recent" : "View all"}
            </Text>
            <Icon name="arrow-forward-outline" size={17} color={themeForeground("#7D36B5")} />
          </Pressable>
        </View>

        {glucoseHistoryExpanded&&<View style={{gap:12}}>
          <Text style={[S.h3,{fontSize:15}]}>Filter history</Text>
          <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
            {([{label:"7 days",days:7},{label:"30 days",days:30},{label:"90 days",days:90},{label:"All",days:null}] as Array<{label:string;days:GlucosePeriod}>).map(opt=><Pressable
              key={opt.label} accessibilityRole="button" accessibilityState={{selected:glucosePeriod===opt.days}}
              onPress={()=>setGlucosePeriod(opt.days)}
              style={{minHeight:38,borderRadius:20,paddingHorizontal:14,justifyContent:"center",
                backgroundColor:themeBackground(glucosePeriod===opt.days?"#EAD9F7":"#F6F0FC")}}>
              <Text style={[S.small,{color:C.ink}]}>{opt.label}</Text>
            </Pressable>)}
          </View>
          <Pressable accessibilityRole="button" onPress={()=>{
            setGlucoseHistoryLoading(true);setGlucoseHistoryError("");
            void refresh().catch(e=>setGlucoseHistoryError(String(e))).finally(()=>setGlucoseHistoryLoading(false));
          }}>
            <Text style={{color:themeForeground("#7D36B5"),fontFamily:"DMSans_600SemiBold"}}>
              {glucoseHistoryLoading?"Refreshing…":"Refresh saved readings"}
            </Text>
          </Pressable>
          {Boolean(glucoseHistoryError)&&<Text accessibilityRole="alert" style={{color:C.rose}}>{glucoseHistoryError}</Text>}
          {visibleGlucoseHistory.length>0&&<BloodSugarHistoryChart entries={visibleGlucoseHistory} unit={glucoseUnit}/>}
          {!visibleGlucoseHistory.length&&Boolean(history.length)&&<Txt>No readings in this period. Choose All to see older records.</Txt>}
        </View>}
        {!history.length ? (
          <View
            style={{
              minHeight: 154,
              borderRadius: 26,
              padding: 16,
              borderWidth: 1,
              borderColor: themeBorder("#EAE4F0"),
              backgroundColor: themeBackground("#F8F4FE"),
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              overflow: "hidden",
            }}
          >
            <View style={{ width: Math.min(112, bloodContentWidth * 0.3), height: 88, flexShrink: 0 }}>
              <BloodSugarEmptyGraphic />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text
                style={{
                  fontFamily: "DMSans_700Bold",
                  fontSize: 16,
                  lineHeight: 21,
                  color: C.ink,
                }}
              >
                A fresh page for today.
              </Text>
              <Text
                style={{
                  fontFamily: "DMSans_400Regular",
                  fontSize: 12.5,
                  lineHeight: 18,
                  color: C.muted,
                }}
              >
                Your saved observations will appear here. No readings have been added yet.
              </Text>
            </View>
          </View>
        ) : (
          visibleGlucoseHistory.map((entry) => (
            <Card key={entry.id} style={{ borderRadius: 22, gap: 11 }}>
              <Text style={S.eyebrow}>
                {new Date(entry.recordedAt).toLocaleString()}
              </Text>
              {trackerFields[kind]
                .filter((field) => entry.values[field.key])
                .map((field) => (
                  <View
                    key={field.key}
                    style={{
                      backgroundColor: themeBackground("#F8F4FC"),
                      borderRadius: 16,
                      padding: 12,
                    }}
                  >
                    <Text style={S.small}>{field.label}</Text>
                    <Text style={[S.h3,{marginTop:3}]}>{field.key==="glucose"&&storedGlucoseMgDl(entry.values)!==null ?
                      `${glucoseDisplay(storedGlucoseMgDl(entry.values)!,glucoseUnit)} ${glucoseUnit}` :
                      entry.values[field.key]}</Text>
                  </View>
                ))}
              {Boolean(entry.values.notes) && <Txt>{entry.values.notes}</Txt>}
            </Card>
          ))
        )}

        <View
          style={{
            minHeight: 86,
            borderRadius: 24,
            backgroundColor: themeBackground("#F7F3FD"),
            paddingHorizontal: 16,
            paddingVertical: 15,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <Icon name="information-circle-outline" size={24} color={themeForeground("#6657B1")} />
          <Text
            style={{
              flex: 1,
              fontFamily: "DMSans_400Regular",
              fontSize: 12.5,
              lineHeight: 18,
              color: themeForeground("#68647A"),
            }}
          >
            Readings are recorded without diagnostic interpretation. Follow the individual care plan provided by the healthcare team.
          </Text>
        </View>
      </Page>
    );
  }

  return (
    <Page>
      <TrackerTopBar onBack={() => n.goBack()} onHelp={() => n.navigate("Resources")} />
      <Heading
        eyebrow="DAILY CARE JOURNAL"
        title={kind}
        body="Notice, record, and share with your healthcare team."
      />
      <Safety onPress={() => n.navigate("Emergency")} />
      {readOnly && <ReadOnlyCareNotice />}
      {(kind === "Red-flag symptoms" || kind === "Behavior & memory") && (
        <Card style={{ backgroundColor: C.redBg }}>
          <Text style={[S.h3, { color: C.rose }]}>
            Getting help comes before logging.
          </Text>
          <Txt>
            For sudden confusion or a concerning change, seek prompt medical
            help. For a possible emergency, call your local emergency number. Do
            not wait to complete this form.
          </Txt>
        </Card>
      )}
      <Card>
        <Text style={S.eyebrow}>NEW OBSERVATION</Text>
        {trackerFields[kind].map((field) => (
          <Field
            key={field.key}
            label={field.label + (field.required ? " *" : "")}
            value={values[field.key] || ""}
            numeric={field.numeric}
            onChange={(value) => {
              setValues((old) => ({ ...old, [field.key]: value }));
              setSuccess(false);
            }}
          />
        ))}
        <Field
          label="Additional notes (optional)"
          value={values.notes || ""}
          onChange={(value) =>
            setValues((old) => ({ ...old, notes: value }))
          }
          multiline
        />
        {Boolean(error) && (
          <Text accessibilityRole="alert" style={{ color: C.rose }}>
            {error}
          </Text>
        )}
        {success && (
          <Text accessibilityRole="alert" style={[S.h3, { color: C.green }]}>
            Observation saved securely.
          </Text>
        )}
        <Button
          title={
            readOnly
              ? "Viewer access — read only"
              : saving
                ? "Saving observation…"
                : "Save observation"
          }
          icon="checkmark-outline"
          disabled={saving || readOnly}
          onPress={() => void save()}
        />
        <Text style={S.small}>
          * Required. Readings are stored with your account and are not
          interpreted as a diagnosis.
        </Text>
      </Card>

      <Section title="Your recent observations" />
      {!history.length ? (
        <Card>
          <Icon name="journal-outline" />
          <Text style={S.h3}>A fresh page for today.</Text>
          <Txt>
            Your saved observations will appear here. No readings have been
            added yet.
          </Txt>
        </Card>
      ) : (
        history.map((entry) => (
          <Card key={entry.id}>
            <Text style={S.eyebrow}>
              {new Date(entry.recordedAt).toLocaleString()}
            </Text>
            {trackerFields[kind]
              .filter((field) => entry.values[field.key])
              .map((field) => (
                <View key={field.key}>
                  <Text style={S.small}>{field.label}</Text>
                  <Text style={S.h3}>{entry.values[field.key]}</Text>
                </View>
              ))}
            {Boolean(entry.values.notes) && <Txt>{entry.values.notes}</Txt>}
          </Card>
        ))
      )}
      <Txt style={S.small}>
        Readings are recorded without diagnostic interpretation. Follow the
        individual care plan provided by the healthcare team.
      </Txt>
    </Page>
  );
}

export function MedicationScreen() {
  const { state, dispatch } = useCare();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [time, setTime] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";

  const closeForm = () => {
    setAdding(false);
    setEditingId(null);
    setName("");
    setInstructions("");
    setTime("");
  };

  const activeRecords = state.medicationRecords.filter(
    (record) => !record.correctedAt,
  );

  async function saveMedicationDetails() {
    setMessage("");
    setBusyId(editingId ?? "new");
    try {
      const medication = editingId
        ? await updateMedication({
            id: editingId,
            name: name.trim(),
            instructions: instructions.trim(),
            time: time.trim(),
          })
        : await createMedication({
            name: name.trim(),
            instructions: instructions.trim(),
            time: time.trim(),
          });

      dispatch({
        type: editingId ? "edit-med" : "add-med",
        medication,
      });
      closeForm();
      setMessage("Medication list updated securely.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not update the medication list.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Page>
      <Heading
        eyebrow="DAILY CARE"
        title="A clearer medication routine"
        body="Keep your list, record each dose, and bring your notes to the care team."
      />
      {readOnly && <ReadOnlyCareNotice />}
      <Card style={{ backgroundColor: themeSurface(C.lavender) }}>
        <Text style={S.eyebrow}>YOUR MEDICATION RECORD</Text>
        <Text style={S.h2}>{activeRecords.length} active dose records</Text>
        <Txt>
          Times show when you recorded each entry. This caregiver log does not
          change the prescribed medication plan.
        </Txt>
      </Card>

      <Section title="Your medication list" />
      {!state.medications.length && (
        <Card>
          <Icon name="medical-outline" />
          <Text style={S.h3}>No medications added yet.</Text>
          <Txt>
            Add medications from the pharmacy label so your caregiver record is
            ready when you need it.
          </Txt>
        </Card>
      )}

      {state.medications.map((medication) => (
        <Card key={medication.id}>
          <View style={S.row}>
            <Icon name="medical-outline" />
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={S.h3}>{medication.name}</Text>
              <Text style={S.small}>
                Scheduled: {medication.time || "Not specified"}
              </Text>
            </View>
          </View>
          <Txt>{medication.instructions}</Txt>
          <Button
            title={
              busyId === `dose-${medication.id}`
                ? "Recording dose…"
                : "Record dose: " + medication.name
            }
            icon="checkmark-circle-outline"
            disabled={busyId !== null || readOnly}
            onPress={async () => {
              setBusyId(`dose-${medication.id}`);
              setMessage("");
              try {
                const record = await recordMedicationDose(medication);
                dispatch({ type: "record-med", record });
                setMessage(
                  medication.name +
                    ": recorded as taken. You can correct this entry below.",
                );
              } catch (error) {
                setMessage(
                  error instanceof Error
                    ? error.message
                    : "We could not record this dose.",
                );
              } finally {
                setBusyId(null);
              }
            }}
          />
          <Button
            title={"Edit " + medication.name}
            secondary
            icon="create-outline"
            disabled={busyId !== null || readOnly}
            onPress={() => {
              setEditingId(medication.id);
              setAdding(true);
              setName(medication.name);
              setInstructions(medication.instructions);
              setTime(medication.time);
              setMessage("");
            }}
          />
        </Card>
      ))}

      <Button
        title={adding ? "Cancel medication changes" : "Add medication"}
        secondary
        icon={adding ? "close-outline" : "add-outline"}
        disabled={busyId !== null || readOnly}
        onPress={() => {
          if (adding) closeForm();
          else {
            closeForm();
            setAdding(true);
          }
        }}
      />

      {adding && (
        <Card>
          <Text style={S.h3}>
            {editingId ? "Edit medication details" : "Add to your list"}
          </Text>
          <Field label="Medication name" value={name} onChange={setName} />
          <Field
            label="Directions exactly as prescribed"
            value={instructions}
            onChange={setInstructions}
            multiline
          />
          <Field label="Scheduled time" value={time} onChange={setTime} />
          <Txt style={S.small}>
            Copy the pharmacy label carefully. This record is for organization;
            it does not alter the prescription.
          </Txt>
          <Button
            title={
              busyId
                ? "Saving medication…"
                : editingId
                  ? "Save medication details"
                  : "Add to my medication log"
            }
            disabled={
              busyId !== null ||
              readOnly ||
              !name.trim() ||
              !instructions.trim() ||
              !time.trim()
            }
            onPress={() => void saveMedicationDetails()}
          />
        </Card>
      )}

      {Boolean(message) && (
        <Text accessibilityRole="alert" style={S.body}>
          {message}
        </Text>
      )}

      <Section title="Medication history" />
      {!state.medicationRecords.length && (
        <Card>
          <Icon name="journal-outline" />
          <Text style={S.h3}>Your record starts here.</Text>
          <Txt>
            Dose records will appear here with the time they were entered.
          </Txt>
        </Card>
      )}

      {state.medicationRecords.map((record) => (
        <Card key={record.id}>
          <Text
            style={[
              S.eyebrow,
              { color: record.correctedAt ? C.muted : C.green },
            ]}
          >
            {record.correctedAt ? "CORRECTED / WITHDRAWN" : "RECORDED AS TAKEN"}
          </Text>
          <Text style={S.h3}>{record.medication.name}</Text>
          <Txt>{record.medication.instructions}</Txt>
          <Text style={S.small}>
            Entry recorded: {new Date(record.recordedAt).toLocaleString()}
          </Text>
          {record.correctedAt ? (
            <Text style={S.small}>
              Withdrawn: {new Date(record.correctedAt).toLocaleString()}. Kept
              here for clarity.
            </Text>
          ) : (
            <Button
              title={"Correct entry for " + record.medication.name}
              secondary
              disabled={busyId !== null || readOnly}
              onPress={async () => {
                setBusyId(`correct-${record.id}`);
                setMessage("");
                try {
                  const at = await correctMedicationDose(record.id);
                  dispatch({ type: "correct-med", id: record.id, at });
                  setMessage(
                    "Entry withdrawn. The original record remains visible in history.",
                  );
                } catch (error) {
                  setMessage(
                    error instanceof Error
                      ? error.message
                      : "We could not correct this record.",
                  );
                } finally {
                  setBusyId(null);
                }
              }}
            />
          )}
        </Card>
      ))}

      <Button
        title="Print medication list and history"
        icon="print-outline"
        disabled={readOnly}
        onPress={async () => {
          try {
            await printResource(
              "My medication record",
              medicationLines(state.medications, state.medicationRecords),
            );
            setMessage(
              "Print or share requested. Check your browser or device window.",
            );
          } catch {
            setMessage(
              "Printing could not open. Please try again on a supported browser or device.",
            );
          }
        }}
      />
      <Text style={S.small}>
        These are caregiver records, not reminders or dose recommendations.
        Follow the pharmacy label and ask a pharmacist or clinician about
        medication questions.
      </Text>
    </Page>
  );
}

const blankVisitTitle = "Next appointment";

/** The day of the visit, drawn like a page from a wall calendar. */
function DayLeaf({ day }: { day: string }) {
  const date = parseDoctorVisitDate(day);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 66, borderRadius: 18, overflow: "hidden", alignItems: "center", backgroundColor: themeSurface("#F4ECFA") }}
    >
      <View style={{ alignSelf: "stretch", minHeight: 24, alignItems: "center", justifyContent: "center", backgroundColor: themeAction(C.purple) }}>
        <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 13, color: themeForeground("#FFFFFF") }}>
          {date?.toLocaleDateString(undefined, { month: "short" }) ?? " "}
        </Text>
      </View>
      <View style={{ minHeight: 50, alignItems: "center", justifyContent: "center" }}>
        {date ? (
          <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 28, color: C.ink }}>{date.getDate()}</Text>
        ) : (
          <Icon name="help" size={24} />
        )}
      </View>
    </View>
  );
}

export function AppointmentScreen() {
  const { state, dispatch } = useCare();
  const n = useNav();
  const [question, setQuestion] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(state.appointment);
  const [saving, setSaving] = useState(false);
  // Null until we know, so the page never says "off" about a visit that is shared.
  const [sharedWithFamily, setSharedWithFamily] = useState<boolean | null>(null);
  const [sharingOpen, setSharingOpen] = useState(false);
  const [sharingBusy, setSharingBusy] = useState(false);
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";
  const visit = state.appointment;
  const today = localDay(new Date());
  const passed = Boolean(visit.date) && visit.date < today;
  const needsDay = !visit.date || passed;

  // Another person's visit must not be saved over with what was typed for this one.
  useEffect(() => {
    setEditing(false);
    setQuestion("");
    setMessage("");
  }, [state.careRecipientId]);

  useEffect(() => {
    let active = true;
    setSharedWithFamily(null);
    if (readOnly || !state.appointmentId || !state.careRecipientId) return () => { active = false; };
    void supabase.from("appointments").select("shared_with_family")
      .eq("id", state.appointmentId)
      .eq("care_recipient_id", state.careRecipientId).maybeSingle()
      .then(({data,error}) => {
        if (!active) return;
        if (error) setMessage("We could not check family sharing. Please open this page again.");
        else setSharedWithFamily(Boolean(data?.shared_with_family));
      });
    return () => { active = false; };
  }, [readOnly, state.appointmentId, state.careRecipientId]);

  async function toggleFamilySharing() {
    if (readOnly || saving || sharingBusy || sharedWithFamily === null || !state.appointmentId || !state.careRecipientId) return;
    setSharingBusy(true);
    setMessage("");
    const next = !sharedWithFamily;
    try {
      const { data, error } = await supabase.from("appointments")
        .update({shared_with_family:next})
        .eq("id", state.appointmentId)
        .eq("care_recipient_id", state.careRecipientId)
        .select("shared_with_family").single();
      if (error) throw error;
      setSharedWithFamily(Boolean(data.shared_with_family));
      setMessage(next
        ? "Family can now see this visit."
        : "Family can no longer see this visit.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "We could not change family sharing.");
    } finally {
      setSharingBusy(false);
    }
  }

  function openForm() {
    setDraft({
      ...visit,
      title: visit.title === blankVisitTitle ? "" : visit.title,
      // The next visit needs its own day, so an old one is not offered again.
      ...(passed ? { date: "", time: "" } : {}),
    });
    setMessage("");
    setEditing(true);
  }

  async function saveVisit() {
    if (saving || readOnly) return;
    const appointment = {
      title: draft.title.trim() || blankVisitTitle,
      date: draft.date.trim(),
      time: draft.time.trim(),
      location: draft.location.trim(),
      notes: draft.notes.trim(),
    };

    const validationError = validateAppointment(appointment);
    if (validationError) {
      setMessage(validationError);
      return;
    }

    setSaving(true);
    setMessage("");
    try {
      const appointmentId = await saveAppointment(
        appointment,
        state.appointmentId,
      );
      dispatch({ type: "appointment", appointment, appointmentId });
      setEditing(false);
      setMessage("Visit saved.");
    } catch (saveError) {
      setMessage(
        saveError instanceof Error
          ? saveError.message
          : "We could not save the visit.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function addToCalendar() {
    setMessage("");
    try {
      await addAppointmentToDeviceCalendar(visit);
      setMessage(
        Platform.OS === "web"
          ? "Calendar file ready. Open it to add the visit."
          : "Your calendar has opened.",
      );
    } catch (calendarError) {
      setMessage(
        calendarError instanceof Error
          ? calendarError.message
          : "We could not open your calendar.",
      );
    }
  }

  async function addQuestion() {
    const text = question.trim();
    if (!text || saving || readOnly) return;
    setSaving(true);
    setMessage("");
    try {
      const result = await addAppointmentQuestion({
        appointment: visit,
        appointmentId: state.appointmentId,
        question: text,
        position: state.questions.length,
      });
      dispatch({
        type: "question",
        text,
        id: result.questionId,
        appointmentId: result.appointmentId,
      });
      setQuestion("");
    } catch (addError) {
      setMessage(
        addError instanceof Error
          ? addError.message
          : "We could not save that question.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeQuestion(index: number) {
    if (saving || readOnly) return;
    const confirmed = await confirmAction({
      title: "Take this question off?",
      message: `“${state.questions[index]}” will be removed from the list.`,
      confirmLabel: "Yes, take it off",
      cancelLabel: "Keep it",
    });
    if (!confirmed) return;
    const questionId = state.questionIds[index];
    setSaving(true);
    setMessage("");
    try {
      if (questionId) await removeAppointmentQuestion(questionId);
      dispatch({ type: "remove-question", index });
    } catch (removeError) {
      setMessage(
        removeError instanceof Error
          ? removeError.message
          : "We could not remove that question.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function printList() {
    setMessage("");
    try {
      await printResource(
        "My appointment plan",
        appointmentLines(
          {
            ...visit,
            date: visit.date && doctorVisitDateLabel(visit.date),
            time: visit.time && doctorVisitTimeLabel(visit.time),
          },
          state.questions,
        ),
      );
      setMessage("Your print or share window has opened.");
    } catch {
      setMessage("Printing could not open. Please try again.");
    }
  }

  if (editing && !readOnly) {
    return (
      <Page resetKey="visit-form" notice={message} onDismissNotice={() => setMessage("")}>
        <FormTitle
          title={passed ? "Plan the next visit" : state.appointmentId ? "Change the visit" : "Add the visit"}
          onClose={() => {
            setEditing(false);
            setMessage("");
          }}
        />
        <Field
          label="Who is it with, or what is it for?"
          value={draft.title}
          onChange={(title) => setDraft((item) => ({ ...item, title }))}
        />
        <FormPart title="When?">
          <Side>
            <DayField
              value={draft.date}
              emptyLabel="Not set yet"
              onChange={(date) => setDraft((item) => ({ ...item, date }))}
            />
            {Boolean(draft.date || draft.time) && (
              <TimeField
                value={draft.time}
                onChange={(time) => setDraft((item) => ({ ...item, time }))}
              />
            )}
          </Side>
          {Boolean(draft.date || draft.time) && (
            <Actions>
              <LinkButton
                title="Clear day and time"
                onPress={() => setDraft((item) => ({ ...item, date: "", time: "" }))}
              />
            </Actions>
          )}
        </FormPart>
        <Field
          label="Where is it? An address or a video link"
          value={draft.location}
          onChange={(location) => setDraft((item) => ({ ...item, location }))}
        />
        <MoreOptions title="Add a note for yourself" open={Boolean(draft.notes)}>
          <Field
            label="Your note. Family never sees this"
            value={draft.notes}
            onChange={(notes) => setDraft((item) => ({ ...item, notes }))}
            multiline
          />
        </MoreOptions>
        {sharedWithFamily && (
          <Txt>This visit is shared with family, so they will see these changes. They won’t see your note.</Txt>
        )}
        <Button
          title={saving ? "Saving…" : "Save visit"}
          disabled={saving}
          onPress={() => void saveVisit()}
        />
      </Page>
    );
  }

  const day = visit.date ? friendlyDay(visit.date) : "";
  const nearDay = /^(Today|Tomorrow|Yesterday)$/.test(day);
  const heading = passed
    ? "That visit has passed"
    : visit.date
      ? `Your visit is ${nearDay ? inSentence(day) : `on ${day}`}`
      : "Get ready for the next visit";

  return (
    <Page
      resetKey="visit"
      notice={message}
      onDismissNotice={() => setMessage("")}
    >
      <Summary
        title={heading}
        detail={
          readOnly
            ? "You can see the visit here. The caregivers add it and keep the question list."
            : passed
              ? "The next one takes its place here. Your questions stay on the list."
              : visit.date
                ? state.careRecipientName ? `For ${state.careRecipientName}` : undefined
                : "Add the day, then write down what you want to ask."
        }
      />

      <Card style={{ gap: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 15 }}>
          <DayLeaf day={visit.date} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[S.h3, { fontSize: 18, lineHeight: 24 }]}>
              {visit.title === blankVisitTitle ? "Next visit" : visit.title}
            </Text>
            <Text style={[S.body, { fontSize: 15 }]}>
              {[day || "No day set yet", visit.time && doctorVisitTimeLabel(visit.time)]
                .filter(Boolean)
                .join(", ")}
            </Text>
            {Boolean(visit.location) && (
              <Text style={[S.body, { fontSize: 15 }]}>{visit.location}</Text>
            )}
          </View>
        </View>
        {Boolean(visit.notes) && (
          <Text style={[S.body, { fontSize: 15, color: C.ink }]}>{visit.notes}</Text>
        )}
        {!readOnly && needsDay ? (
          <Button
            title={passed ? "Plan the next visit" : state.appointmentId ? "Add the day" : "Add the visit"}
            icon="calendar-outline"
            disabled={saving}
            onPress={openForm}
          />
        ) : (
          <Actions>
            {!readOnly && (
              <LinkButton title="Change" icon="create-outline" disabled={saving} onPress={openForm} />
            )}
            {!needsDay && (
              <LinkButton
                title="Add to calendar"
                icon="calendar-outline"
                disabled={saving}
                onPress={() => void addToCalendar()}
              />
            )}
          </Actions>
        )}
      </Card>

      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={S.h2}>Questions to ask</Text>
        {(state.questions.length > 0 || !readOnly) && (
          <List>
            {state.questions.map((item, index) => (
              <View
                key={state.questionIds[index] || `${index}-${item}`}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingLeft: 16, paddingRight: readOnly ? 16 : 6, paddingVertical: 10 }}
              >
                <Text style={[S.h3, { minWidth: 18, color: C.purple }]}>{index + 1}</Text>
                <Text style={[S.body, { flex: 1, fontSize: 16, lineHeight: 23, color: C.ink }]}>{item}</Text>
                {!readOnly && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove question ${index + 1}`}
                    disabled={saving}
                    onPress={() => void removeQuestion(index)}
                    style={({ pressed }) => ({
                      width: 44,
                      height: 44,
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: pressed ? 0.5 : 1,
                    })}
                  >
                    <Icon name="close" size={20} color={C.muted} />
                  </Pressable>
                )}
              </View>
            ))}
            {!readOnly && (
              <View style={{ padding: 12, gap: 10 }}>
                <TextInput
                  accessibilityLabel="Write a question"
                  placeholder={state.questions.length ? "Write another question…" : "Write your first question…"}
                  placeholderTextColor={themeForeground("#8E8398")}
                  value={question}
                  onChangeText={setQuestion}
                  multiline
                  numberOfLines={2}
                  style={[S.input, { minHeight: 76, textAlignVertical: "top" }]}
                />
                {Boolean(question.trim()) && (
                  <Button
                    title={saving ? "Adding…" : "Add to the list"}
                    icon="add"
                    secondary
                    disabled={saving}
                    onPress={() => void addQuestion()}
                  />
                )}
              </View>
            )}
          </List>
        )}
        {readOnly && !state.questions.length && (
          <Empty title="No questions yet" detail="When a caregiver adds a question, you will see it here." />
        )}
        {!readOnly && (
          <Actions>
            <LinkButton
              title="Ideas for what to ask"
              icon="bulb-outline"
              onPress={() => n.navigate("Specialists")}
            />
          </Actions>
        )}
      </View>

      {!readOnly && (state.appointmentId || state.questions.length > 0) && (
        <Button
          title="Print or save my list"
          icon="print-outline"
          secondary={needsDay}
          onPress={() => void printList()}
        />
      )}

      {!readOnly && (
        <List>
          {state.appointmentId ? (
            <ListRow
              key="family"
              left={<RowIcon name="people-outline" />}
              title="Share with family"
              detail={
                sharedWithFamily === null
                  ? "Not checked yet"
                  : sharedWithFamily ? "On. Family can see this visit" : "Off. Family can’t see this visit"
              }
              expanded={sharingOpen}
              onPress={() => setSharingOpen((open) => !open)}
            >
              <Txt>
                Family you invited see the title, day, time and place.
                Preparation notes and private questions are never shared.
              </Txt>
              <LinkButton
                title={sharingBusy
                  ? "Saving…"
                  : sharedWithFamily ? "Stop sharing this visit with family" : "Share this visit with family"}
                icon={sharedWithFamily ? "eye-off-outline" : "eye-outline"}
                disabled={saving || sharingBusy || sharedWithFamily === null}
                onPress={() => void toggleFamilySharing()}
              />
            </ListRow>
          ) : null}
          <ListRow
            key="packet"
            left={<RowIcon name="reader-outline" />}
            title="Make a visit packet"
            detail="Choose which care records to bring"
            onPress={() => n.navigate("CarePacket")}
          />
        </List>
      )}

      <View style={{ borderRadius: 22, padding: 18, gap: 5, backgroundColor: themeSurface("#F4ECFA") }}>
        <Text style={S.h3}>Before you leave the visit</Text>
        <Text style={[S.body, { fontSize: 15, color: C.ink }]}>
          Ask who to call if you have more questions. Then say the next steps
          back in your own words, to check you understood.
        </Text>
      </View>
    </Page>
  );
}

export function TransitionScreen() {
  const { state, dispatch } = useCare();
  const n = useNav();
  const [message, setMessage] = useState("");
  const [savingIndex, setSavingIndex] = useState<number | null>(null);
  const readOnly =
    state.accessRole === "viewer" || state.accessRole === "patient";

  return (
    <Page>
      <Heading
        eyebrow="FROM HOSPITAL TO HOME"
        title="Walking Through the Transition"
        body="You don’t need to remember everything. Take it one step at a time."
      />
      {readOnly && <ReadOnlyCareNotice />}
      <Card style={{ backgroundColor: themeSurface(C.lavender) }}>
        <Text style={S.h2}>
          {state.transition.length} of {transitionSteps.length} steps prepared
        </Text>
        <View
          style={{ height: 6, backgroundColor: themeBackground("#DDCDE6"), borderRadius: 4 }}
        >
          <View
            style={{
              height: 6,
              width: `${(state.transition.length / transitionSteps.length) * 100}%`,
              backgroundColor: themeAction(C.purple),
              borderRadius: 4,
            }}
          />
        </View>
        <Txt>
          Use this checklist alongside your discharge team’s instructions.
        </Txt>
      </Card>

      {transitionSteps.map((step, index) => {
        const completed = state.transition.includes(index);
        return (
          <Pressable
            key={step}
            accessibilityRole="checkbox"
            accessibilityLabel={step}
            accessibilityState={{ checked: completed }}
            disabled={savingIndex !== null || readOnly}
            onPress={async () => {
              setSavingIndex(index);
              setMessage("");
              try {
                await setTransitionItem(index, !completed);
                dispatch({ type: "transition", index });
              } catch (error) {
                setMessage(
                  error instanceof Error
                    ? error.message
                    : "We could not update the checklist.",
                );
              } finally {
                setSavingIndex(null);
              }
            }}
            style={[S.card, S.row, { padding: 17 }]}
          >
            <Icon
              name={completed ? "checkmark-circle" : "ellipse-outline"}
              color={completed ? C.green : C.muted}
            />
            <Text style={[S.body, { flex: 1, color: C.ink }]}>{step}</Text>
          </Pressable>
        );
      })}

      {Boolean(message) && <Txt>{message}</Txt>}

      <Card style={{ backgroundColor: C.redBg }}>
        <Text style={[S.h3, { color: C.rose }]}>
          Know who to call before you leave.
        </Text>
        <Txt>
          Ask the discharge team which symptoms need urgent help and which
          number to call after hours.
        </Txt>
        <Button
          title="Review warning signs"
          secondary
          onPress={() => n.navigate("Emergency")}
        />
      </Card>
    </Page>
  );
}

export function EmergencyScreen() {
  const [message, setMessage] = useState("");
  return (
    <Page>
      <Heading
        eyebrow="URGENT SUPPORT"
        title="Emergency & warning signs"
        body="If you think someone may be having a medical emergency, call emergency services now."
      />
      <Card style={{ backgroundColor: C.redBg, borderColor: themeBorder("#EAC9C9") }}>
        <Icon name="alert-circle" color={C.rose} size={34} />
        <Text style={[S.h2, { color: themeForeground("#963845") }]}>
          Do not wait for the app.
        </Text>
        <Txt>
          Call your local emergency number for severe trouble breathing, chest
          pain, unresponsiveness, or possible stroke. This list is not
          exhaustive.
        </Txt>
        <Button
          title="Call 911 (United States)"
          icon="call-outline"
          onPress={async () => {
            try {
              await Linking.openURL("tel:911");
            } catch {
              setMessage(
                "Use your phone to dial 911 in the United States, or your local emergency number.",
              );
            }
          }}
        />
        <Txt style={S.small}>
          Outside the United States, use your local emergency number. The app
          does not monitor entries or contact help automatically.
        </Txt>
        {Boolean(message) && (
          <Text accessibilityRole="alert" style={S.h3}>
            {message}
          </Text>
        )}
      </Card>
      <Section title="Know the signs of stroke" />
      <Txt>
        Sudden changes in any of the following can be warning signs. Call
        emergency services even if symptoms go away.
      </Txt>
      {[
        ["B", "Balance", "Sudden loss of balance or trouble walking"],
        ["E", "Eyes", "Sudden trouble seeing"],
        ["F", "Face", "Sudden facial weakness or drooping"],
        ["A", "Arms", "Sudden arm weakness, especially on one side"],
        ["S", "Speech", "Sudden trouble speaking or understanding"],
        ["T", "Time", "Call emergency services. Note when symptoms began."],
      ].map(([letter, title, body]) => (
        <View key={letter} style={S.row}>
          <View
            style={{
              width: 43,
              height: 43,
              borderRadius: 13,
              backgroundColor: C.redBg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={[S.h2, { color: C.rose }]}>{letter}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.h3}>{title}</Text>
            <Txt>{body}</Txt>
          </View>
        </View>
      ))}
      <Row
        title="Read CDC stroke guidance"
        subtitle="Source: Centers for Disease Control and Prevention"
        icon="open-outline"
        onPress={() =>
          Linking.openURL(
            "https://www.cdc.gov/stroke/signs-symptoms/index.html",
          ).catch(() =>
            setMessage("Could not open the source. Please try again."),
          )
        }
      />
      <Txt style={S.small}>
        Educational guidance, not a complete assessment. Follow dispatcher
        instructions and the care plan from your healthcare team.
      </Txt>
    </Page>
  );
}
