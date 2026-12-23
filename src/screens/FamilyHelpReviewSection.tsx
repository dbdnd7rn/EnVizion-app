import React,{useCallback,useState} from "react";
import {Text} from "react-native";
import {useFocusEffect} from "@react-navigation/native";
import {useCare} from "../store";
import {friendlyDateTime} from "../friendlyDates";
import {GroupTitle,List,ListRow,RowIcon,YesNo} from "../components/CareKit";
import {C,S} from "../ui";
import {loadFamilyHelpOffers,practicalHelpLabels,reviewFamilyHelpOffer,type FamilyHelpOffer} from "../familyHelp";

export function FamilyHelpReviewSection(){
  const {state}=useCare();
  const [offers,setOffers]=useState<FamilyHelpOffer[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState<string|null>(null);
  const [error,setError]=useState("");
  const refresh=useCallback(async()=>{
    if(!state.careRecipientId){setOffers([]);return;}
    setOffers(await loadFamilyHelpOffers(state.careRecipientId));
  },[state.careRecipientId]);
  useFocusEffect(useCallback(()=>{
    let active=true;
    setLoading(true);setError("");
    void refresh().catch(e=>{
      if(active)setError(e instanceof Error?e.message:"We could not load the family’s offers to help.");
    }).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[refresh]));
  if(state.accessRole!=="owner"&&state.accessRole!=="caregiver")return null;
  const pending=offers.filter(o=>o.status==="offered");
  async function decide(id:string,status:"accepted"|"declined"){
    if(busy)return;
    setBusy(id);setError("");
    try{await reviewFamilyHelpOffer(id,status);await refresh();}
    catch(e){setError(e instanceof Error?e.message:"We could not save your answer.");}
    finally{setBusy(null);}
  }
  if(loading||(!pending.length&&!error))return null;
  return <>
    <GroupTitle>Family who offered to help</GroupTitle>
    {Boolean(error)&&<Text accessibilityRole="alert" style={[S.body,{color:C.rose}]}>{error}</Text>}
    {pending.length>0&&<List>
      {pending.map(o=><ListRow key={o.id} left={<RowIcon name="hand-left-outline"/>}
        title={practicalHelpLabels[o.help_type]} detail={friendlyDateTime(o.created_at)} expanded>
        {Boolean(o.note)&&<Text style={[S.body,{color:C.ink}]}>{o.note}</Text>}
        <YesNo yes={busy===o.id?"Saving…":"Yes, please"} no="No, thank you" disabled={busy!==null}
          onYes={()=>void decide(o.id,"accepted")} onNo={()=>void decide(o.id,"declined")}/>
      </ListRow>)}
    </List>}
  </>;
}
