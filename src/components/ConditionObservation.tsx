import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { Card, C, S, Txt, Icon, Button } from "../ui";
import { MoreOptions } from "./LearnSteps";
import { themeAction, themeBackground, themeBorder, themeForeground, themeSurface } from "../themeColors";
import { useCare } from "../store";
import { createCareCommunication, loadConditionObservations, type CareCommunication } from "../careCommunications";
import { conditionTag, observationChoices, observationPrompt, type GuideIdentity, type ObservationChoice } from "../conditionJourney";

export function ConditionObservation({ guide, onUnsavedChange }: { guide: GuideIdentity; onUnsavedChange?: (unsaved: boolean) => void }) {
  const { state } = useCare();
  const recipient = state.careRecipientId;
  const editable = !!recipient && (state.accessRole === "owner" || state.accessRole === "caregiver");
  const prompt = observationPrompt(guide);
  const [choice, setChoice] = useState<ObservationChoice | null>(null);
  const [notes, setNotes] = useState("");
  const [records, setRecords] = useState<CareCommunication[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState(false);
  const alive = useRef(true);
  const saveLock = useRef(false);
  const request = useRef(0);

  async function refresh() {
    const id = ++request.current;
    if (!recipient) { setRecords([]); setLoading(false); return; }
    setLoading(true);
    setProblem("");
    try {
      const data = await loadConditionObservations(recipient, conditionTag(guide.id));
      if (alive.current && id === request.current) setRecords(data);
    } catch {
      if (alive.current && id === request.current) {
        setRecords([]);
        setProblem("Could not load saved observations. Check your connection and retry.");
      }
    } finally { if (alive.current && id === request.current) setLoading(false); }
  }

  useEffect(() => {
    alive.current = true;
    void refresh();
    return () => { alive.current = false; request.current++; };
  }, [recipient, guide.id]);

  useEffect(() => { onUnsavedChange?.(!!choice); }, [choice]);

  async function save() {
    if (!editable || !recipient || !choice || saveLock.current) return;
    saveLock.current = true;
    setSaving(true); setProblem(""); setSaved(false);
    try {
      const entry = await createCareCommunication(recipient, {
        contactId: null, communicationType: "other", occurredAt: new Date().toISOString(),
        personSpokenTo: "", organizationName: "",
        summary: (guide.title + " — " + prompt.subject + ": " + choice).slice(0, 180),
        outcome: "", followUpNeeded: false, followUpAt: null,
        notes: notes.trim(), priority: "routine", tag: conditionTag(guide.id),
      });
      if (!alive.current) return;
      request.current++;
      setRecords(previous => [entry, ...previous.filter(record => record.id !== entry.id)].slice(0,20));
      setLoading(false);
      setChoice(null); setNotes(""); setSaved(true);
    } catch {
      if (alive.current) setProblem("The observation could not be saved. Your entry is still here; please retry.");
    } finally {
      saveLock.current = false;
      if (alive.current) setSaving(false);
    }
  }
  return (
    <View style={{ gap: 14 }}>
      <Card style={{ borderRadius: 22, gap: 10, padding: 14 }}>
        <Text accessibilityRole="header" style={[S.h2, { fontSize: 19, lineHeight: 26, paddingBottom: 4 }]}>{prompt.question}</Text>
        {!recipient ? <Txt>Select a care recipient to record observations.</Txt> : !editable ?
          <Txt>Your access to these observations is read-only.</Txt> :
          <>
            {observationChoices.map((item, i) => {
              const selected = choice === item;
              const icons = ["arrow-up-circle-outline","remove-circle-outline","alert-circle-outline","help-circle-outline"];
              const tints = ["#E5F3ED","#E9EDF9","#FDF0DC","#F1EAF7"];
              return <Pressable key={item} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: saving }}
                disabled={saving} onPress={() => {setChoice(item);setSaved(false);}}
                style={{ flexDirection:"row", alignItems:"center", gap:10, minHeight:54, padding:10, borderRadius:14,
                  borderWidth:selected?2:1,borderColor:selected?themeForeground("#70338F"):themeBorder("#EEE8F0"),
                  backgroundColor:themeSurface(tints[i]) }}>
                <Icon name={icons[i]} size={22}/>
                <Text style={[S.body,{flex:1,color:C.ink}]}>{item}</Text>
                <Icon name={selected?"radio-button-on":"radio-button-off"} size={22}/>
              </Pressable>;
            })}
            {!!choice && <TextInput accessibilityLabel="Additional observations" value={notes} onChangeText={value => {setNotes(value);setSaved(false);}}
              editable={!saving} maxLength={1000} multiline placeholder="Anything else you noticed? (optional)"
              placeholderTextColor={C.muted} style={[S.input,{minHeight:88,textAlignVertical:"top",padding:12,color:C.ink}]} />}
            {choice === "Worse than usual" && <Txt>Follow the individualized care plan and contact the healthcare team if concerned. For severe or sudden symptoms, seek emergency help immediately.</Txt>}
            {!!choice && <Button title={saving?"Saving…":"Save observation"} disabled={saving} onPress={() => void save()} icon="checkmark-circle-outline"/>}
            {saved && <Text accessibilityRole="alert" style={[S.body,{color:C.green}]}>Observation saved to the care log.</Text>}
          </>}
        <Txt style={S.small}>This check-in is a record only, not a risk score or an emergency monitoring service.</Txt>
      </Card>
      {!!problem && <Card style={{ borderRadius: 18, padding: 14, gap: 10 }}>
        <Text accessibilityRole="alert" style={S.body}>{problem}</Text>
        <Button title="Refresh observations" secondary icon="refresh-outline" disabled={loading || saving} onPress={() => void refresh()} />
      </Card>}
      {loading && <ActivityIndicator color={C.purple}/>}
      {records.length > 0 && <MoreOptions title={"Recent observations (" + records.length + ")"} icon="time-outline">
        {records.map(record => <Card key={record.id} style={{borderRadius:16,padding:12,gap:4}}>
          <Text style={S.h3}>{record.summary}</Text>
          <Text style={S.small}>{new Date(record.occurredAt).toLocaleString()}</Text>
          {!!record.notes && <Txt>{record.notes}</Txt>}
        </Card>)}
      </MoreOptions>}
    </View>
  );
}
