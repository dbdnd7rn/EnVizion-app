import React, { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { C, Icon, S } from "../ui";
import { themeBorder, themeForeground, themeSurface } from "../themeColors";
import type { TutorCard } from "../assistant/conditionLearning";
import { titleFor, specialistIndex } from "../assistant/tutorTopics";
import { specialistNames } from "../content";
import { safeReference } from "../conditionReferences";
import { ConditionArtwork } from "./ConditionArtwork";
import { ActionZoneCards, BeFastLearning } from "./LearnBlocks";
import { TutorVisual } from "./TutorVisual";

/** Everyday name on buttons. The question sent keeps the medical name the tutor looks up. */
const nameFor = (id: string) => specialistNames[specialistIndex(id)]?.plain ?? titleFor(id);
/** The full record keeps the version. A caregiver only needs to know whose guide it is. */
const plainSource = (source: string) => source.replace(/Published guide: (.+?) · version \d+/g, "From the EnVizion guide “$1”");

export function TutorEntry({ onPress, label = "Learn with EnVizion AI" }: { onPress: () => void; label?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({pressed})=>({ flexDirection:"row", alignItems:"center", gap:12, borderRadius:20, backgroundColor:themeSurface("#F2EBFB"),
      padding:13, minHeight:64, opacity:pressed ? .72 : 1 })}>
    <View style={{ width:38, height:38, borderRadius:19, backgroundColor:"#653682", alignItems:"center", justifyContent:"center" }}>
      <Icon name="sparkles" color="#fff" size={19}/>
    </View>
    <View style={{ flex:1, gap:2 }}>
      <Text style={[S.h3, { fontSize:15 }]}>{label}</Text>
      <Text style={[S.small, { color:themeForeground("#655379") }]}>Ask a question or try a visual lesson</Text>
    </View>
    <Icon name="arrow-forward" size={18}/>
  </Pressable>;
}

export function TutorLesson({ card, ask, onEmergency, onTrack, onSpecialist }: {
  card: TutorCard; ask?: (question: string) => void; onEmergency: () => void; onTrack?: () => void; onSpecialist?: () => void;
}) {
  const [chosen,setChosen] = useState<number>();
  const [error,setError] = useState(false);
  const [expanded,setExpanded] = useState(false);
  const { id, mode, part } = card.context;
  const specialist = specialistIndex(id);
  const { quiz, group, links, choices } = card;
  const showsBothMethods = id === "dialysis" && /^(hemo|peritoneal )dialysis/i.test(card.title);
  const showModel = !!id && !group && !quiz && !choices && (mode === "visual" ||
    // The diagram explains the condition itself, so leave it off a section on something else.
    ((mode === "overview" || mode === "simple") && (!part || showsBothMethods)));
  const active = !!ask;
  const sourceColor = themeForeground("#625578");
  const lessonHeader = card.chapters && part !== undefined ? "  ·  " + (part+1) + " of " + card.chapters : "";
  // The six things people ask most. Everything else still works by typing a question.
  const actions = [
    ...(specialist >= 0 ? ["Tests", "Treatment", "When to contact the team"] : ["Symptoms", "Causes", "Tests", "Treatment", "Daily care", "Warning signs"]),
    "Choose a topic",
  ];
  const open = async (url: string) => {
    setError(false);
    try {
      if (safeReference(url)) await Linking.openURL(url);
      else setError(true);
    } catch { setError(true); }
  };
  return <View style={{gap:12}}>
    {!!id && (!!lessonHeader || !!group || titleFor(id) !== card.title) && <Text style={[S.small, { color:C.purple, fontFamily:"DMSans_700Bold" }]}>{titleFor(id)}{lessonHeader}</Text>}
    {!group && <Text accessibilityRole="header" style={{fontFamily:"Lora_500Medium",fontSize:22,lineHeight:29,color:C.ink}}>{card.title}</Text>}
    {showModel && <TutorVisual id={id} interactive={!!card.chapters && active} startSecond={/^peritoneal/i.test(card.title)}/>}
    {!!card.text && <Text selectable style={[S.body,{fontSize:15,lineHeight:23,color:C.ink}]}>{card.text}</Text>}
    {group?.kind === "zones" && <ActionZoneCards zones={group.zones} onEmergency={onEmergency}/>}
    {group?.kind === "beFast" && <BeFastLearning signs={group.signs} onEmergency={onEmergency}/>}
    {!!choices && active && <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
      {choices.map(key => <Pressable key={key} accessibilityRole="button" accessibilityLabel={"Learn about " + nameFor(key)}
        onPress={()=>ask?.("Learn about " + titleFor(key))}
        style={({pressed})=>({width:"46%",flexGrow:1,minHeight:78,gap:3,alignItems:"center",justifyContent:"center",
          padding:8,backgroundColor:themeSurface("#F7F3FB"),borderRadius:16,opacity:pressed ? .7 : 1})}>
        <ConditionArtwork id={key} title={titleFor(key)} size={38} bare/>
        <Text style={[S.h3,{fontSize:13,textAlign:"center"}]}>{nameFor(key)}</Text>
      </Pressable>)}
    </View>}
    {quiz && <View style={{gap:8}}>
      <Text style={S.h3}>{quiz.prompt}</Text>
      {quiz.options.map((option,i) => <Pressable key={i} accessibilityRole="button" accessibilityState={{selected:chosen===i}}
        onPress={()=>setChosen(i)} style={{flexDirection:"row",alignItems:"center",gap:8,minHeight:48,padding:12,borderRadius:16,
          backgroundColor:themeSurface(chosen===i ? i===quiz.correct ? "#DDF5E9" : "#FCE8D0" : "#F5F1FA"), borderWidth:1,
          borderColor:themeBorder(chosen === i ? i === quiz.correct ? "#218464" : "#AA7033" : "#E9DFF0")}}>
        <Icon name={chosen === i ? i === quiz.correct ? "checkmark-circle" : "refresh-circle" : "ellipse-outline"} size={19}/>
        <Text style={[S.body,{flex:1,fontSize:14,color:C.ink}]}>{option}</Text>
      </Pressable>)}
      {chosen !== undefined && <Text accessibilityLiveRegion="polite" style={[S.body,{color:C.ink}]}>
        {chosen===quiz.correct ? "That’s right. " : "Try again. "}{quiz.reason}
      </Text>}
    </View>}
    {mode === "simple" && !!card.chapters && !group && <View style={{ gap:4, borderRadius:14, backgroundColor:themeSurface("#EAF4EF"),padding:12 }}>
      <Text style={[S.h3,{fontSize:14}]}>Try it in your own words</Text>
      <Text style={[S.body,{fontSize:14}]}>What is the main idea? What would you want the care team to explain again?</Text>
    </View>}
    {!!card.source && <Text style={[S.small,{color:sourceColor}]}>{plainSource(card.source)}</Text>}
    {active && links?.map(r => <Pressable key={r.url} accessibilityRole="link" onPress={()=>void open(r.url)}
      style={{flexDirection:"row",alignItems:"center",minHeight:44,gap:9}}>
      <Icon name="open-outline" size={17}/><Text style={[S.small,{color:C.purple,flex:1,fontFamily:"DMSans_600SemiBold"}]}>{r.label}</Text>
    </Pressable>)}
    {error && <Text accessibilityRole="alert" style={S.body}>This source couldn’t open. Please try again.</Text>}
    {active && !!id && <View style={{gap:6}}>
      {onTrack && specialist < 0 && mode === "track" && <Pressable accessibilityRole="button" onPress={onTrack} style={S.between}>
        <Text style={[S.h3,{color:C.purple,paddingVertical:12}]}>Open Track</Text><Icon name="arrow-forward" size={17}/>
      </Pressable>}
      {onSpecialist && specialist >= 0 && <Pressable accessibilityRole="button" onPress={onSpecialist} style={S.between}>
        <Text style={[S.h3,{color:C.purple,paddingVertical:12}]}>{"Meet the " + specialistNames[specialist]?.plain.toLowerCase()}</Text><Icon name="arrow-forward" size={17}/>
      </Pressable>}
      <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(!expanded)}
        style={[S.between,{borderTopColor:themeBorder("#E7DCEE"),borderTopWidth:1,minHeight:46}]}>
        <Text style={[S.h3,{color:C.purple,fontSize:14}]}>What else do you want to know?</Text><Icon name={expanded ? "chevron-up" : "chevron-down"} size={18}/>
      </Pressable>
      {expanded && <View style={{flexDirection:"row",flexWrap:"wrap",gap:7}}>
        {actions.map(s => <Pressable key={s} accessibilityRole="button" onPress={()=>ask?.(s)}
          style={{minHeight:44,justifyContent:"center",paddingHorizontal:11,borderRadius:16,backgroundColor:themeSurface("#F3ECF9")}}>
          <Text style={[S.small,{color:C.purple,fontFamily:"DMSans_600SemiBold"}]}>{s}</Text>
        </Pressable>)}
      </View>}
    </View>}
  </View>;
}
