import { themeBackground, themeForeground, themeBorder, themeShadow, themeAction } from "../themeColors";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRoute, type RouteProp } from "@react-navigation/native";
import type { RootStack } from "../navigation";
import {
  ActivityIndicator, Dimensions, Keyboard, Platform, Pressable, ScrollView,
  Switch, Text, TextInput, View,
} from "react-native";
import { useCare } from "../store";
import { makeMessage } from "../assistant/model";
import { parseLearningRequest } from "../assistant/conditionLearning";
import { specialistIndex } from "../assistant/tutorTopics";
import { TutorLesson } from "../components/TutorLesson";
import { profileRequestGate } from "../assistant/profileRequestGate";
import {
  askCareAI, validateAssistantDraft,
  type AssistantDraft, type AssistantHistory,
} from "../assistant/careAI";
import {
  createCareReminder, detectedTimezone, localDateTimeToIso,
} from "../reminders";
import { createCareCommunication } from "../careCommunications";
import { Icon } from "../ui";
import { AIAtmosphere, AIGlassOrb, AIIconBubble, useAIMotionPreference } from "../components/EnVizionAIArtwork";
import { AICareTrends } from "../components/AICareTrends";
import { useNav } from "./MainScreens";

const PURPLE = "#70338F";
const INK = "#19143F";
const MUTED = "#69617E";
const glass = () => ({
  ...(Platform.OS === "web" ? { backdropFilter: "blur(18px)" } : {}),
  borderWidth: 1, borderColor: themeBorder("#E5D9ED"), borderRadius: 23,
  backgroundColor: themeBackground("#FFFDFEF0"), shadowColor: themeShadow("#5C3877"),
  shadowOpacity: 0.075, shadowRadius: 18,
  shadowOffset: { width: 0, height: 6 },
  elevation: 1,
} as const);

function ActionButton({ title, icon, onPress, disabled = false, secondary = false }: {
  title: string; icon?: string; onPress: () => void; disabled?: boolean; secondary?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title}
      accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => ({
        minHeight: 47, borderRadius: 21, paddingHorizontal: 16,
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7,
        backgroundColor: secondary ? themeBackground("#F5E9FB") : themeAction(PURPLE),
        borderWidth: secondary ? 1 : 0, borderColor: themeBorder("#E7D7EF"),
        opacity: disabled ? 0.45 : pressed ? 0.76 : 1,
      })}>
      {icon && <Icon name={icon} color={secondary ? themeForeground(PURPLE) : themeForeground("#FFFFFF")} size={18}/>}
      <Text style={{
        fontFamily: "DMSans_600SemiBold", fontSize: 13.5, flexShrink: 1, textAlign: "center",
        color: secondary ? themeForeground(PURPLE) : themeForeground("#FFFFFF"),
      }}>{title}</Text>
    </Pressable>
  );
}

function Editable({ label, value, onChange, multiline = false }: {
  label: string; value: string; onChange: (v: string) => void; multiline?: boolean;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 12.5, color: themeForeground(INK) }}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange}
        multiline={multiline} maxLength={multiline ? 1400 : 180}
        placeholderTextColor={themeForeground("#A19AAF")}
        style={{
          borderWidth: 1, borderColor: themeBorder("#DDCEE9"), borderRadius: 14,
          paddingHorizontal: 13, paddingVertical: 12,
          minHeight: multiline ? 100 : 46, color: themeForeground(INK),
          textAlignVertical: multiline ? "top" : "center",
          fontFamily: "DMSans_400Regular", fontSize: 16,
          backgroundColor: themeBackground("#FFFFFF"),
        }}/>
    </View>
  );
}

const starters = [
  { icon: "book-outline", title: "Learn about a condition", prompt: "Browse condition guides" },
  { icon: "heart-outline", title: "Check in with me", prompt: "Check in with me" },
  { icon: "stats-chart-outline", title: "My care rhythm", prompt: "Show care trends" },
  { icon: "calendar-outline", title: "Set a reminder", prompt: "Help me create a reminder. Ask me for its date, time and description." },
  { icon: "document-text-outline", title: "Write a care note", prompt: "Write a care note" },
] as const;

export function EnVizionAIScreen() {
  const n = useNav();
  const route = useRoute<RouteProp<RootStack, "Assistant">>();
  const learningPrompt = route.params?.learningPrompt;
  const reducedMotion = useAIMotionPreference();
  const { state, dispatch } = useCare();
  const scroll = useRef<ScrollView>(null);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [draftText, setDraftText] = useState("");
  const started = useRef<string | undefined>(undefined);
  const lastLesson = useRef<string | null>(null);
  const [careDataAllowed, setCareDataAllowed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profilePrompt, setProfilePrompt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const [pending, setPending] = useState<AssistantDraft | null>(null);
  const previousProfile = useRef(state.careRecipientId);
  const requestId = useRef(0);
  const sendingRef = useRef(false);
  const lastBlockedRequestRef = useRef<string | null>(null);
  const firstName = state.name.trim().split(/\s+/)[0] || "there";
  const canEdit = (state.accessRole === "owner" || state.accessRole === "caregiver") &&
    Boolean(state.careRecipientId);
  const messages = state.conversation.messages;

  // Native iOS screens sometimes do not resize when the system keyboard opens,
  // leaving a fixed chat composer underneath it. Move the entire flex layout
  // above the actual keyboard frame instead of depending on KeyboardAvoidingView
  // (and disable overlapping automatic ScrollView keyboard insets).
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const updateFrame = (event: { endCoordinates: { height: number; screenY: number } }) => {
      const { height, screenY } = event.endCoordinates;
      const overlap = Dimensions.get("screen").height - screenY;
      setKeyboardInset(Math.max(0, Math.min(height, overlap)));
      requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }));
    };
    const frame = Keyboard.addListener("keyboardWillChangeFrame", updateFrame);
    const show = Keyboard.addListener("keyboardWillShow", updateFrame);
    const didShow = Keyboard.addListener("keyboardDidShow", updateFrame);
    const hide = Keyboard.addListener("keyboardWillHide", () => setKeyboardInset(0));
    const didHide = Keyboard.addListener("keyboardDidHide", () => setKeyboardInset(0));
    return () => {
      frame.remove(); show.remove(); didShow.remove();
      hide.remove(); didHide.remove();
    };
  }, []);

  useEffect(() => {
    if (previousProfile.current === state.careRecipientId) return;
    previousProfile.current = state.careRecipientId;
    requestId.current += 1;
    dispatch({ type: "conversation-clear" });
    setPending(null);
    setCareDataAllowed(false);
    setProfilePrompt(null);
    lastBlockedRequestRef.current = null;
    setProblem("");
    setBusy(false);
  }, [dispatch, state.careRecipientId]);

  const send = useCallback(async (message: string, retry = false, explicitlyApprovedProfile = false) => {
    const value = message.trim().slice(0, 1800);
    // The ref locks synchronously, so double-clicks before React re-renders cannot send twice.
    if (!value || busy || sendingRef.current) return;
    const includeCareData = explicitlyApprovedProfile || careDataAllowed;
    const previous = retry && messages.at(-1)?.role === "user" ? messages.at(-2) : messages.at(-1);
    const lesson = explicitlyApprovedProfile ? undefined : previous?.learning?.tutor?.context;
    const gate = profileRequestGate(value, { careRecipientId: state.careRecipientId, includeCareData, lesson });
    if (gate !== "ready") {
      // The same blocked shortcut must not generate another pair of chat bubbles.
      const blockedKey = `${state.careRecipientId ?? "none"}:${gate}:${value.toLowerCase()}`;
      if (lastBlockedRequestRef.current === blockedKey ||
          (profilePrompt === value && messages.at(-1)?.role === "assistant")) return;
      lastBlockedRequestRef.current = blockedKey;
      const reply = gate === "select-profile"
        ? "Choose a care profile first. I can only show records from a profile you are authorized to view."
        : "Care profile access is off. Choose ‘Use profile and continue’ to answer from authorized saved records. EnVizion uses its own care-toolkit service, not an external AI model.";
      if (!retry) dispatch({ type: "conversation-turn", messages: [makeMessage("user", value)] });
      dispatch({ type: "conversation-turn", messages: [makeMessage("assistant", reply)] });
      setProfilePrompt(gate === "enable-profile" ? value : null);
      setDraftText("");
      setProblem("");
      return;
    }
    sendingRef.current = true;
    lastBlockedRequestRef.current = null;
    setProfilePrompt(null);
    setProblem("");
    // Typing confirmation never saves, and leaves the editable draft available.
    const keepDraft = Boolean(pending) && /^(?:yes|ok(?:ay)?|confirm|save(?: it)?)[.!\s]*$/i.test(value);
    if (!keepDraft) setPending(null);
    const id = ++requestId.current;
    // A new consent scope must NEVER inherit messages collected before permission was granted.
    const priorMessages = explicitlyApprovedProfile ? [] :
      retry && messages.at(-1)?.role === "user" ? messages.slice(0, -1) : messages;
    // End the toolkit history at the last local lesson. Never send a Learn
    // question or a quoted guide to the profile service as chat history.
    const cutoff = priorMessages.map(m => Boolean(m.learning?.tutor)).lastIndexOf(true);
    const history: AssistantHistory[] = priorMessages.slice(cutoff + 1).slice(-12)
      .filter(m => m.role === "user" || m.role === "assistant")
      .map(m => ({ role: m.role as "user" | "assistant", content: m.text }));
    if (!retry) dispatch({ type: "conversation-turn", messages: [makeMessage("user", value)] });
    setDraftText("");
    setBusy(true);
    try {
      const response = await askCareAI({
        message: value, history, lesson,
        careRecipientId: state.careRecipientId,
        includeCareData,
      });
      if (id !== requestId.current) return;
      dispatch({ type: "conversation-turn", messages: [{ ...makeMessage("assistant", response.reply), resource: response.resource, learning: response.learning, trends: response.trends, suggestions: response.suggestions }] });
      if (response.action) setPending(response.action);
    } catch (error) {
      if (id !== requestId.current) return;
      setProblem(error instanceof Error ? error.message : "The assistant couldn't answer. Please try again.");
    } finally {
      sendingRef.current = false;
      if (id === requestId.current) setBusy(false);
    }
  }, [busy, careDataAllowed, dispatch, messages, pending, profilePrompt, state.careRecipientId]);

  useEffect(() => {
    // Learn routes carry only an education shortcut. Never auto-send arbitrary
    // route text to the authenticated care assistant.
    if (!learningPrompt || busy || saving || pending || started.current === learningPrompt) return;
    started.current = learningPrompt;
    if (parseLearningRequest(learningPrompt)) void send(learningPrompt);
    else setDraftText(learningPrompt);
  }, [learningPrompt, busy, saving, pending, send]);

  const editPending = (changes: Partial<Record<string,string>>) => {
    if (!pending) return;
    setPending({ ...pending, ...changes } as AssistantDraft);
    setProblem("");
  };

  const confirm = async () => {
    if (!pending || !state.careRecipientId || !canEdit || saving) return;
    const checked = validateAssistantDraft(pending);
    if (!checked) { setProblem("Check all draft fields before saving."); return; }
    setProblem("");
    setSaving(true);
    try {
      if (checked.type === "create_reminder") {
        const iso = localDateTimeToIso(checked.date, checked.time);
        if (!iso || new Date(iso).getTime() <= Date.now()) {
          throw new Error("Choose a valid future date and time in your local timezone.");
        }
        await createCareReminder({
          careRecipientId: state.careRecipientId,
          title: checked.title, note: checked.note,
          reminderType: "general", scheduledFor: iso,
          timezone: detectedTimezone(), recurrence: checked.recurrence,
          notifyScope: "creator",
        });
        dispatch({ type: "conversation-turn", messages: [
          makeMessage("assistant", `Saved the reminder “${checked.title}” for ${checked.date} at ${checked.time} (${detectedTimezone()}). You can manage it in the app's reminders.`),
        ]});
      } else {
        await createCareCommunication(state.careRecipientId, {
          contactId: null, communicationType: "other",
          occurredAt: new Date().toISOString(),
          personSpokenTo: "", organizationName: "", summary: checked.summary,
          outcome: "", followUpNeeded: false, followUpAt: null,
          notes: checked.notes, priority: "routine", tag: "Caregiver note",
        });
        dispatch({ type: "conversation-turn", messages: [
          makeMessage("assistant", "Your care communication note was saved. You can review it in Care notes & communication log."),
        ]});
      }
      setPending(null);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't save the draft. Nothing was changed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{
      flex: 1,
      backgroundColor: themeBackground("#FFFCFB"),
      paddingBottom: Platform.OS === "ios" ? keyboardInset : 0,
    }}>
      <AIAtmosphere/>
      <View style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 10,
        borderBottomWidth: 1, borderBottomColor: themeBorder("#ECE2F1") }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back"
          onPress={() => n.goBack()} style={{
            width: 44, height: 44, alignItems: "center", justifyContent: "center",
          }}>
          <Icon name="arrow-back-outline" color={themeForeground(PURPLE)} size={25}/>
        </Pressable>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 18, color: themeForeground(INK) }}>EnVizion AI</Text>
          <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11.5, color: themeForeground(MUTED) }}>
            Your care toolkit companion
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Start a new AI conversation"
          disabled={busy||saving} onPress={() => {
            requestId.current += 1;
            dispatch({ type: "conversation-clear" });
            setPending(null); setProfilePrompt(null); lastBlockedRequestRef.current = null; setProblem("");
          }} style={{
            width: 44, height: 44, borderRadius: 22, backgroundColor: themeBackground("#F5EBFB"),
            alignItems: "center", justifyContent: "center",
          }}>
          <Icon name="create-outline" color={themeForeground(PURPLE)} size={21}/>
        </Pressable>
      </View>

      <ScrollView ref={scroll} style={{ flex: 1 }} automaticallyAdjustKeyboardInsets={Platform.OS !== "ios"}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
        onContentSizeChange={() => {
          if (!busy && messages.at(-1)?.learning?.tutor) return;
          scroll.current?.scrollToEnd({ animated: false });
        }}
        contentContainerStyle={{ paddingHorizontal: 17, paddingVertical: 16, gap: 13 }}>
        {!messages.length && (
          <View style={[glass(), { backgroundColor: themeBackground("#F8F0FCEC"), padding: 22, gap: 15 }]}>
            <AIAtmosphere/>
            <AIGlassOrb reducedMotion={reducedMotion}/>
            <Text style={{ fontFamily: "Lora_500Medium", color: themeForeground(INK), fontSize: 29, lineHeight: 38 }}>
              Hello, {firstName}.
            </Text>
            <Text style={{ fontFamily: "DMSans_400Regular", color: themeForeground(MUTED),
              fontSize: 14, lineHeight: 22 }}>
              Chat about your day, ask questions, explore the care toolkit, or prepare reminders and notes. What's on your mind?
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
              {starters.map(item => (
                <Pressable key={item.title} accessibilityRole="button" accessibilityLabel={item.title}
                  onPress={() => void send(item.prompt)}
                  style={({ pressed }) => ({
                    flexBasis: "46%", flexGrow: 1, minHeight: 116, padding: 14, borderRadius: 20, overflow: "hidden",
                    borderWidth: 1, borderColor: themeBorder("#E5D6ED"),
                    backgroundColor: themeBackground("#FFFFFFD9"), gap: 8,
                    opacity: pressed ? 0.82 : 1,
                    transform: [{ scale: pressed && !reducedMotion ? 0.97 : 1 }],
                    shadowColor: themeShadow("#653B82"), shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
                  })}>
                  <AIAtmosphere variant="corner"/>
                  <AIIconBubble><Icon name={item.icon} color={themeForeground(PURPLE)} size={21}/></AIIconBubble>
                  <Text style={{ fontFamily: "DMSans_600SemiBold", color: themeForeground(INK), fontSize: 12.3, lineHeight: 17 }}>
                    {item.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        <View style={[glass(), { padding: settingsOpen ? 17 : 12, gap: settingsOpen ? 12 : 0, backgroundColor: themeBackground("#FBF7FDEB") }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Privacy and AI settings"
            accessibilityState={{ expanded: settingsOpen }}
            onPress={() => setSettingsOpen(v => !v)}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
            <Icon name="shield-checkmark-outline" color={themeForeground(PURPLE)} size={21}/>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 13, color: themeForeground(INK) }}>Privacy & AI settings</Text>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: themeForeground(MUTED) }}>
                Care profile: {careDataAllowed ? "On" : "Off"} · Built-in assistant
              </Text>
            </View>
            <Icon name={settingsOpen ? "chevron-up-outline" : "chevron-down-outline"} color={themeForeground(PURPLE)} size={20}/>
          </Pressable>
          {settingsOpen && (<>
          <Text style={{ color: themeForeground(MUTED), fontFamily: "DMSans_400Regular", fontSize: 11.5, lineHeight: 18 }}>
            EnVizion answers supported questions using built-in guidance. No ChatGPT account or external AI model is connected to this chat.
            You can separately allow it to read your authorized care profile below.
          </Text>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <AIIconBubble><Icon name="shield-checkmark-outline" color={themeForeground(PURPLE)} size={22}/></AIIconBubble>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: themeForeground(INK), fontFamily: "DMSans_600SemiBold", fontSize: 13 }}>
                Use this care profile's information
              </Text>
              <Text style={{ color: themeForeground(MUTED), fontFamily: "DMSans_400Regular",
                fontSize: 11.5, lineHeight: 16.5 }}>
                {state.careRecipientId
                  ? `Selected: ${state.careRecipientName || "Your care profile"}`
                  : "Select a care profile first"}
              </Text>
            </View>
            <Text style={{ color: themeForeground(careDataAllowed ? "#70338F" : MUTED), fontFamily: "DMSans_600SemiBold", fontSize: 11 }}>{careDataAllowed ? "ON" : "OFF"}</Text>
            <Switch value={careDataAllowed}
              disabled={!state.careRecipientId || busy}
              accessibilityLabel="Allow EnVizion to read selected authorized care profile records for this conversation"
              onValueChange={(v) => {
                // The old chat can contain private record excerpts. Do not send it
                // to the provider under a different privacy preference.
                requestId.current += 1;
                setBusy(false);
                dispatch({ type: "conversation-clear" });
                setCareDataAllowed(v);
                setProfilePrompt(null);
                lastBlockedRequestRef.current = null;
                setPending(null);
                setProblem("");
              }}
              trackColor={{ false: "#D9D4DE", true: "#D2AAE5" }} thumbColor={PURPLE}/>
          </View>
          <Text style={{ fontFamily: "DMSans_400Regular", color: themeForeground(MUTED),
            fontSize: 10.8, lineHeight: 16 }}>
            Enable to use records for the selected authorized care profile. The toolkit service checks your care-team access before reading records. Switching this setting clears the conversation. Nothing is saved to care records without your confirmation.
          </Text>
          </>)}
        </View>

        {messages.map(item => (
          <View key={item.id} onLayout={({nativeEvent}) => {
            if (!item.learning?.tutor || item.id !== messages.at(-1)?.id || lastLesson.current === item.id) return;
            const y = Math.max(0, nativeEvent.layout.y - 10);
            lastLesson.current = item.id;
            requestAnimationFrame(() => scroll.current?.scrollTo({ y, animated:false }));
          }} style={[glass(), {
            ...(item.learning?.tutor ? { width: "100%" as const } : {}),
            maxWidth: item.learning?.tutor ? "100%" : "94%", alignSelf: item.role === "user" ? "flex-end" : "flex-start",
            backgroundColor: item.role === "user" ? themeAction(PURPLE) : themeBackground("#FFFDFFF0"),
            borderBottomRightRadius: item.role === "user" ? 7 : 22,
            borderBottomLeftRadius: item.role === "user" ? 22 : 7,
            padding: 16, gap: 9,
          }]}>
            <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 10,
              letterSpacing: 1.2, color: item.role === "user" ? "#F0E3F8" : themeForeground(PURPLE) }}>
              {item.role === "user" ? "YOU" : "ENVIZION AI"}
            </Text>
            {item.learning?.tutor ? <TutorLesson card={item.learning.tutor}
              ask={item.id === messages.at(-1)?.id && !busy && !pending ? (s) => void send(s) : undefined}
              onEmergency={() => n.navigate("Emergency")}
              onTrack={item.learning.topicId || item.learning.guideId ? () => n.navigate("Guide", { id: item.learning!.guideId ?? item.learning!.topicId!, step: "Track" }) : undefined}
              onSpecialist={() => n.navigate("Specialist", { index: specialistIndex(item.learning!.tutor!.context.id) })}/>
            : <Text selectable style={{ fontFamily: "DMSans_400Regular", fontSize: 14,
              lineHeight: 22, color: item.role === "user" ? "#FFFFFF" : themeForeground(INK) }}>
              {item.text}
            </Text>}
            {item.trends && careDataAllowed && previousProfile.current === state.careRecipientId && state.careRecipientId &&
              item.id === [...messages].reverse().find(m => m.trends)?.id && (
              <AICareTrends key={state.careRecipientId + item.id} initial={item.trends} careRecipientId={state.careRecipientId}/>
            )}
            {item.id === messages.at(-1)?.id && item.suggestions && !pending && !busy && (
              <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
                {item.suggestions.map(suggestion => <ActionButton key={suggestion} title={suggestion} secondary onPress={()=>void send(suggestion)}/>)}
              </View>
            )}
            {item.role === "assistant" && item.id === messages.at(-1)?.id && profilePrompt && state.careRecipientId && (
              <ActionButton title="Use profile and continue" icon="shield-checkmark-outline" secondary disabled={busy}
                onPress={() => {
                  if (sendingRef.current || !state.careRecipientId || !profilePrompt) return;
                  const question = profilePrompt;
                  // Explicit one-tap consent, followed by a fresh request with empty history.
                  requestId.current += 1;
                  dispatch({ type: "conversation-clear" });
                  setCareDataAllowed(true);
                  setProfilePrompt(null);
                  setSettingsOpen(false);
                  setPending(null);
                  void send(question, false, true);
                }}/>
            )}
            {item.role === "assistant" && item.learning && (!item.learning.tutor || (item.learning.guideId || item.learning.topicId) && item.id === messages.at(-1)?.id) && (
              <ActionButton title={item.learning.guideId ? "Open published guide" : item.learning.topicId ? "Open condition resources" : "Browse learning library"} icon="book-outline" secondary
                onPress={() => {
                  const guideId = item.learning?.guideId ?? item.learning?.topicId;
                  if (guideId) n.navigate("Guide", { id: guideId });
                  else n.navigate("Main", { screen: "Library" });
                }} />
            )}
            {item.role === "assistant" && item.resource && (
              <ActionButton title={item.resource.label} icon="arrow-forward-outline" secondary
                onPress={() => n.navigate(item.resource!.destination)}/>
            )}
            <Text style={{ fontSize: 10.5, color: item.role === "user" ? "#F0E3F8" : themeForeground(MUTED) }}>
              {new Date(item.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </Text>
          </View>
        ))}
        {busy && <View accessibilityLabel="Toolkit assistant is preparing a reply" style={{ flexDirection: "row",
          alignItems: "center", gap: 10, padding: 15, borderRadius: 18, backgroundColor: themeBackground("#F6EDFB") }}>
          <ActivityIndicator color={themeForeground(PURPLE)}/>
          <Text style={{ fontFamily: "DMSans_400Regular", color: themeForeground(MUTED) }}>{"Checking your care toolkit…"}</Text>
        </View>}

        {pending && (
          <View style={[glass(), { padding: 20, gap: 16, backgroundColor: themeBackground("#FBF7FDEF"), borderColor: themeBorder("#D9C1EA") }]}>
            <AIAtmosphere variant="corner"/>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: themeBorder("#E8DDED") }}>
              <AIIconBubble><Icon name="create-outline" color={themeForeground(PURPLE)} size={22}/></AIIconBubble>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: "DMSans_700Bold", color: themeForeground(INK), fontSize: 16 }}>Review before saving</Text>
                <Text style={{ fontFamily: "DMSans_400Regular", color: themeForeground(MUTED), fontSize: 12 }}>
                  {pending.type === "create_reminder" ? "Reminder draft" : "Care communication note draft"}
                </Text>
              </View>
            </View>
            {pending.type === "create_reminder" ? (
              <>
                <Editable label="Reminder title" value={pending.title} onChange={v => editPending({ title: v })}/>
                <Editable label="Optional note" value={pending.note} onChange={v => editPending({ note: v })} multiline/>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Editable label="Date (YYYY-MM-DD)" value={pending.date} onChange={v => editPending({ date: v })}/>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Editable label="Time (HH:MM)" value={pending.time} onChange={v => editPending({ time: v })}/>
                  </View>
                </View>
                <Text style={{ color: themeForeground(MUTED), fontSize: 12 }}>Local timezone: {detectedTimezone()}</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {(["none", "daily", "weekly"] as const).map(recurrence => (
                    <Pressable key={recurrence} accessibilityRole="button" accessibilityLabel={`Repeat ${recurrence}`}
                      accessibilityState={{ selected: pending.recurrence === recurrence }}
                      onPress={() => editPending({ recurrence })}
                      style={{
                        borderRadius: 17, minHeight: 44, paddingHorizontal: 14,
                        justifyContent: "center",
                        backgroundColor: pending.recurrence === recurrence ? themeAction(PURPLE) : themeBackground("#FFFFFF"),
                        borderWidth: 1, borderColor: themeBorder("#E1D0EB"),
                      }}>
                      <Text style={{ fontSize: 12.5, color: pending.recurrence === recurrence ? "#FFFFFF" : themeForeground(PURPLE) }}>
                        {recurrence === "none" ? "Once" : recurrence === "daily" ? "Daily" : "Weekly"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              <>
                <Editable label="Note summary" value={pending.summary} onChange={v => editPending({ summary: v })}/>
                <Editable label="Details" value={pending.notes} onChange={v => editPending({ notes: v })} multiline/>
                <Text style={{ fontFamily: "DMSans_400Regular", color: themeForeground(MUTED), fontSize: 11.5, lineHeight: 17 }}>
                  This note will be saved in the selected care profile’s communication log and may be seen by its authorized care team.
                </Text>
              </>
            )}
            {!canEdit && <Text accessibilityRole="alert" style={{ color: themeForeground("#A84160"), fontSize: 12.5 }}>
              Your account cannot edit this care profile. Ask an authorized caregiver to save it.
            </Text>}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <ActionButton title="Discard" icon="close-outline" secondary
                  disabled={saving} onPress={() => setPending(null)}/>
              </View>
              <View style={{ flex: 1.3 }}>
                <ActionButton title={saving ? "Saving…" : "Confirm & save"} icon="checkmark-outline"
                  disabled={saving || busy || !canEdit} onPress={() => void confirm()}/>
              </View>
            </View>
          </View>
        )}

        {Boolean(problem) && (
          <View style={[glass(), { padding: 13, gap: 10, backgroundColor: themeBackground("#FFF3F5") }]}>
            <Text accessibilityRole="alert" style={{ fontSize: 12.5, lineHeight: 18, color: themeForeground("#A73556") }}>
              {problem}
            </Text>
            {!busy && <ActionButton title={pending ? "Retry saving draft" : "Retry AI reply"}
              secondary icon="refresh-outline" onPress={() => {
                if (pending) { void confirm(); return; }
                const last = [...messages].reverse().find(m => m.role === "user");
                if (last) void send(last.text, true);
                else setProblem("");
              }}/>}
          </View>
        )}
      </ScrollView>

      <View style={{ padding: 12, borderTopWidth: 1, borderTopColor: themeBorder("#EDE3F2"),
        gap: 7, backgroundColor: themeBackground("#FFFCFB") }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 9 }}>
          <TextInput value={draftText} onChangeText={setDraftText} multiline
            onFocus={() => requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }))}
            accessibilityLabel="Message EnVizion AI"
            placeholder={messages.at(-1)?.learning?.tutor ? "Ask a follow-up question…" : "Ask about your toolkit, or set a reminder…"}
            placeholderTextColor={themeForeground("#958DA4")} maxLength={1800}
            style={{
              flex: 1, minHeight: 50, maxHeight: 125,
              borderWidth: 1, borderColor: themeBorder("#E0D3EA"),
              borderRadius: 22, paddingHorizontal: 15, paddingVertical: 13,
              color: themeForeground(INK), fontFamily: "DMSans_400Regular",
              fontSize: 16, lineHeight: 22, backgroundColor: themeBackground("#FFFFFF"),
            }}/>
          <Pressable accessibilityRole="button" accessibilityLabel="Send to EnVizion AI"
            disabled={busy || !draftText.trim()}
            onPress={() => void send(draftText)}
            style={({ pressed }) => ({
              width: 51, height: 51, borderRadius: 25,
              alignItems: "center", justifyContent: "center",
              backgroundColor: themeAction(PURPLE),
              opacity: busy || !draftText.trim() ? 0.42 : pressed ? 0.7 : 1,
            })}>
            <Icon name="send-outline" color="#FFFFFF" size={23}/>
          </Pressable>
        </View>
        {keyboardInset === 0 && <Text style={{ fontFamily: "DMSans_400Regular", color: themeForeground(MUTED), textAlign: "center",
          fontSize: 10.3, lineHeight: 15 }}>
          Toolkit guidance only. Not for emergencies, prescriptions or clinical decisions.
        </Text>}
      </View>
    </View>
  );
}
