import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useCare } from "../store";
import { themeSurface } from "../themeColors";
import { friendlyDay, inSentence } from "../friendlyDates";
import { FormPart, LinkButton, List, ListRow, Loading, MoreOptions, Segments, Tag } from "../components/CareKit";
import { Button, C, Field, Icon, S, Txt } from "../ui";
import {
  buildFamilyReportPreview,
  loadFamilyReportSource, loadFamilyReportsForReview,
  localDateKey, publishFamilyReport, reportPeriodStart, shiftLocalDate,
  unpublishFamilyReport, type FamilyCareReport, type FamilyReportPeriod,
} from "../familyReports";
import type { CarePlanItem, CarePlanCompletion } from "../carePlan";

function Arrow({label,icon,disabled,onPress}:{label:string;icon:string;disabled:boolean;onPress:()=>void}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}}
    disabled={disabled} onPress={onPress} style={{width:46,height:46,borderRadius:23,alignItems:"center",
      justifyContent:"center",backgroundColor:themeSurface("#F4ECFA"),opacity:disabled?.4:1}}>
    <Icon name={icon} size={22}/>
  </Pressable>;
}

/** The Primary Advocate explicitly approves each snapshot before family can read it. */
export function FamilyCareReportPublisher(){
  const {state}=useCare();
  const careRecipientId=state.careRecipientId;
  const canPublish=state.accessRole==="owner";
  const canSee=canPublish||state.accessRole==="caregiver";
  const [period,setPeriod]=useState<FamilyReportPeriod>("daily");
  const [selectedOn,setSelectedOn]=useState(localDateKey(new Date()));
  const [items,setItems]=useState<CarePlanItem[]>([]);
  const [completions,setCompletions]=useState<CarePlanCompletion[]>([]);
  const [reports,setReports]=useState<FamilyCareReport[]>([]);
  const [note,setNote]=useState("");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");

  const refresh=useCallback(async()=>{
    if(!careRecipientId||!canPublish)return;
    const [source,saved]=await Promise.all([
      loadFamilyReportSource(careRecipientId),
      loadFamilyReportsForReview(careRecipientId),
    ]);
    setItems(source.items);setCompletions(source.completions);setReports(saved);
  },[careRecipientId,canPublish]);

  useFocusEffect(useCallback(()=>{
    if(!canPublish||!careRecipientId)return;
    let active=true;
    setLoading(true);setError("");
    void refresh().catch(e=>{
      if(active)setError(e instanceof Error?e.message:"We could not load the care records.");
    }).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[refresh,canPublish,careRecipientId]));

  const today=localDateKey(new Date());
  const start=reportPeriodStart(period,selectedOn);
  const published=reports.find(r=>r.period===period&&r.start_on===start);
  useEffect(()=>{
    setNote(published?.summary_note??"");
  },[period,start,published?.id,published?.updated_at]);

  const preview=useMemo(()=>buildFamilyReportPreview(items,completions,period,start,today),
    [items,completions,period,start,today]);
  const canGoBack=shiftLocalDate(start,period==="daily"?-1:-7)>=shiftLocalDate(today,-28);
  const canGoForward=shiftLocalDate(start,period==="daily"?1:7)<=reportPeriodStart(period,today);

  async function publish(){
    if(!careRecipientId||!canPublish||busy||loading)return;
    setBusy(true);setError("");setMessage("");
    try{
      await publishFamilyReport(careRecipientId,preview,note);
      setReports(await loadFamilyReportsForReview(careRecipientId));
      setMessage("Shared. Your family can read it now.");
    }catch(e){
      setError(e instanceof Error?e.message:"We could not share the report.");
    }finally{setBusy(false);}
  }
  async function unshare(){
    if(!careRecipientId||!canPublish||busy||!published?.published)return;
    setBusy(true);setError("");setMessage("");
    try{
      await unpublishFamilyReport(careRecipientId,published.id);
      setReports(await loadFamilyReportsForReview(careRecipientId));
      setMessage("Your family can no longer read this report.");
    }catch(e){setError(e instanceof Error?e.message:"We could not stop sharing the report.");}
    finally{setBusy(false);}
  }

  if(!canSee||!careRecipientId)return null;
  // Only the Primary Advocate decides what family members can read.
  if(!canPublish)return null;

  const pick=(next:FamilyReportPeriod)=>{
    setPeriod(next);setSelectedOn(localDateKey(new Date()));setError("");setMessage("");
  };
  const move=(steps:number)=>setSelectedOn(shiftLocalDate(start,steps*(period==="daily"?1:7)));
  const label=period==="weekly"?`${friendlyDay(start)} to ${inSentence(friendlyDay(shiftLocalDate(start,6)))}`:friendlyDay(start);

  return <MoreOptions title="Share a report with family">
    <Txt>Family members see only what you share here. Medicine and health details are never included.</Txt>
    <Segments options={[{value:"daily",label:"One day"},{value:"weekly",label:"One week"}]}
      value={period} onChange={pick}/>
    <View style={[S.between,{gap:10}]}>
      <Arrow label={period==="daily"?"Day before":"Week before"} icon="chevron-back" disabled={!canGoBack} onPress={()=>move(-1)}/>
      <View style={{flex:1,alignItems:"center",gap:3}}>
        <Text style={[S.h3,{fontSize:16,textAlign:"center"}]}>{label}</Text>
        <Text style={S.small}>{published?.published?"Shared with family":"Not shared yet"}</Text>
      </View>
      <Arrow label={period==="daily"?"Day after":"Week after"} icon="chevron-forward" disabled={!canGoForward} onPress={()=>move(1)}/>
    </View>
    {loading?<Loading>Getting the care records…</Loading>:<>
      <FormPart title={`What they will see: ${preview.completedCount} of ${preview.plannedCount} done`}>
        {preview.activities.length?<List>
          {preview.activities.slice(0,8).map((a,i)=><ListRow key={a.date+":"+a.title+":"+i}
            title={a.title} detail={period==="weekly"?friendlyDay(a.date):undefined}
            right={<Tag tone={a.completed?"good":"plain"}>{a.completed?"Done":"Not recorded"}</Tag>}/>)}
        </List>:<Txt>Nothing was planned then. You can still send a message.</Txt>}
        {preview.activities.length>8&&<Txt>And {preview.activities.length-8} more.</Txt>}
      </FormPart>
      <Field label="Message to family (you can skip this)" value={note}
        onChange={value=>setNote(value.slice(0,800))} multiline/>
    </>}
    {Boolean(error)&&<Text accessibilityRole="alert" style={[S.body,{color:C.rose}]}>{error}</Text>}
    {Boolean(message)&&<Text accessibilityRole="alert" style={[S.body,{color:C.ink}]}>{message}</Text>}
    <Button title={busy?"Saving…":published?.published?"Share it again":"Approve & share with family"}
      disabled={loading||busy} onPress={()=>void publish()}/>
    {published?.published&&<LinkButton title="Stop sharing this report" tone="late" disabled={busy}
      onPress={()=>void unshare()}/>}
  </MoreOptions>;
}
