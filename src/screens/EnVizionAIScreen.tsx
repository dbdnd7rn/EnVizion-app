import { artworkBackdrop, themeAction, themeBackground, themeBorder, themeForeground, themeShadow } from "../themeColors";
import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRoute, type RouteProp } from "@react-navigation/native";
import type { RootStack } from "../navigation";
import {
  ActivityIndicator, Dimensions, Keyboard, Modal, Platform, Pressable, ScrollView, StatusBar,
  Text, TextInput, View, useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { keyboardOverlap } from "../keyboardOverlap";
import { useCare } from "../store";
import { makeMessage } from "../assistant/model";
import { parseLearningRequest } from "../assistant/conditionLearning";
import { specialistIndex } from "../assistant/tutorTopics";
import { TutorLesson } from "../components/TutorLesson";
import { profileRequestGate } from "../assistant/profileRequestGate";
import { asksForNote, plainReply, profileOwner, quickReplies } from "../assistant/guidedPrompts";
import {
  askCareAI, validateAssistantDraft,
  type AssistantDraft, type AssistantHistory,
} from "../assistant/careAI";
import {
  createCareReminder, detectedTimezone, localDateTimeToIso,
} from "../reminders";
import { createCareCommunication } from "../careCommunications";
import { doctorVisitTimeLabel } from "../doctorVisitDateTimeHelpers";
import { friendlyDay, inSentence } from "../friendlyDates";
import { ReducedMotion } from "../navigationMotion";
import { useStatusBarTint } from "../statusBarTint";
import { Icon } from "../ui";
import { DayField, Side, TimeField } from "../components/CareKit";
import { EnVizionFigures } from "../components/EnVizionAIArtwork";
import { AICareTrends } from "../components/AICareTrends";
import { useNav } from "../useNav";

const PURPLE = "#70338F";
/** Colors that need their own dark value, read while rendering so a theme change shows at once. */
const tone = artworkBackdrop;
const ink = () => tone("#19143F", "#EFE9F4");
const muted = () => tone("#69617E", "#B9B1C6");
const quiet = () => tone("#746B87", "#ACA3BB");
const page = () => tone("#FBF8FD", "#191720");
const header = () => tone("#5A2776", "#3D1D52");
const soft = () => tone("#EADCF4", "#352B43");
const softer = () => tone("#F1E8F7", "#352B43");
const line = () => tone("#E5D9ED", "#403749");
const card = () => ({
  borderWidth: 1, borderColor: tone("#DCC8E9", "#403749"), borderRadius: 24,
  backgroundColor: themeBackground("#FFFFFF"),
});
const type = {
  body: { fontFamily: "DMSans_400Regular", fontSize: 16, lineHeight: 24 },
  small: { fontFamily: "DMSans_400Regular", fontSize: 13, lineHeight: 19 },
  strong: { fontFamily: "DMSans_600SemiBold", fontSize: 15 },
} as const;

function ActionButton({ title, icon, onPress, disabled = false, secondary = false }: {
  title: string; icon?: string; onPress: () => void; disabled?: boolean; secondary?: boolean;
}) {
  const color = secondary ? themeForeground(PURPLE) : "#FFFFFF";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title}
      accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => ({
        minHeight: 50, borderRadius: 25, paddingHorizontal: 18, paddingVertical: 8,
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
        backgroundColor: secondary ? softer() : themeAction(PURPLE),
        opacity: disabled ? 0.45 : pressed ? 0.76 : 1,
      })}>
      {icon && <Icon name={icon} color={color} size={18}/>}
      <Text style={[type.strong, { flexShrink: 1, textAlign: "center", color }]}>{title}</Text>
    </Pressable>
  );
}

/** Tappable answers and next steps under the latest reply. */
function Replies({ options, onPick }: { options: string[]; onPick: (option: string) => void }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map(option => (
        <Pressable key={option} accessibilityRole="button" accessibilityLabel={option} onPress={() => onPick(option)}
          style={({ pressed }) => ({
            minHeight: 44, maxWidth: "100%", justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8,
            borderRadius: 22, borderWidth: 1.5, borderColor: tone("#B98AD6", "#7C5A96"),
            backgroundColor: themeBackground("#FFFFFF"), opacity: pressed ? 0.7 : 1,
          })}>
          <Text style={[type.strong, { fontSize: 14.5, color: themeForeground(PURPLE) }]}>{option}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Editable({ label, value, onChange, multiline = false, minHeight = multiline ? 72 : 48 }: {
  label: string; value: string; onChange: (v: string) => void; multiline?: boolean; minHeight?: number;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 13, color: ink() }}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange}
        multiline={multiline} maxLength={multiline ? 1400 : 180}
        placeholderTextColor={quiet()}
        style={{
          borderWidth: 1, borderColor: tone("#CDB5DC", "#5E4C70"), borderRadius: 14,
          paddingHorizontal: 14, paddingVertical: 12,
          minHeight, color: ink(),
          textAlignVertical: multiline ? "top" : "center",
          fontFamily: "DMSans_400Regular", fontSize: 16,
          backgroundColor: themeBackground("#FFFFFF"),
        }}/>
    </View>
  );
}

/** The switch, and exactly what it does and does not allow. */
function PrivacySheet({ owner, selected, on, disabled, onChange, onClose }: {
  owner: string; selected: boolean; on: boolean; disabled: boolean; onChange: (on: boolean) => void; onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useContext(ReducedMotion);
  return (
    <Modal transparent visible animationType={reducedMotion ? "none" : "fade"} onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end", alignItems: "center" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close privacy settings" onPress={onClose}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#190C268C" }}/>
        <View accessibilityViewIsModal style={{
          width: "100%", maxWidth: 480, maxHeight: "92%", borderTopLeftRadius: 30, borderTopRightRadius: 30,
          overflow: "hidden", backgroundColor: themeBackground("#FFFFFF"),
        }}>
          <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 26, paddingBottom: 24 + insets.bottom, gap: 18 }}>
            <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 25, lineHeight: 32, color: ink() }}>
              What EnVizion can see
            </Text>
            <Pressable accessibilityRole="switch" aria-checked={on} accessibilityState={{ checked: on, disabled }}
              accessibilityLabel={`Use ${owner} care profile for this conversation`}
              disabled={disabled} onPress={() => onChange(!on)}
              style={({ pressed }) => ({
                flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 20,
                backgroundColor: softer(), opacity: disabled ? 0.6 : pressed ? 0.8 : 1,
              })}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[type.strong, { fontSize: 16, color: ink() }]}>Use {owner} care profile</Text>
                <Text style={[type.small, { color: tone("#5E5574", "#B9B1C6") }]}>
                  {!selected ? "Select a care profile first" : on ? "On for this conversation" : "Off. General guidance only"}
                </Text>
              </View>
              <View style={{ width: 54, height: 32, borderRadius: 16, padding: 3, alignItems: on ? "flex-end" : "flex-start",
                backgroundColor: on ? themeAction(PURPLE) : tone("#81788F", "#6F667D") }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: themeForeground("#FFFFFF") }}/>
              </View>
            </Pressable>
            <View style={{ gap: 12 }}>
              {[
                "Your care-team access is checked before any record is read.",
                "Nothing is saved to care records without your confirmation.",
                "Answers come from EnVizion's built-in guidance. This chat isn't sent to an outside AI model.",
                "Changing this setting clears the conversation.",
              ].map(point => (
                <Text key={point} style={{ fontFamily: "DMSans_400Regular", fontSize: 14.5, lineHeight: 21, color: tone("#443B5C", "#D3CBDD") }}>{point}</Text>
              ))}
            </View>
            <ActionButton title="Done" onPress={onClose}/>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const mainStarters = [
  { icon: "notifications-outline", title: "Set a reminder", prompt: "Set a reminder" },
  { icon: "create-outline", title: "Write a care note", prompt: "Write a care note" },
] as const;
const moreStarters = [
  { icon: "book-outline", title: "Learn about a condition", prompt: "Browse condition guides" },
  { icon: "stats-chart-outline", title: "See my care rhythm", prompt: "Show care trends" },
  { icon: "heart-outline", title: "Check in with me", prompt: "Check in with me" },
] as const;
const nextSteps = ["Set a reminder", "Write a care note"];

export function EnVizionAIScreen() {
  const n = useNav();
  const route = useRoute<RouteProp<RootStack, "Assistant">>();
  const learningPrompt = route.params?.learningPrompt;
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
  const last = messages.at(-1);
  const isStart = !messages.length;
  const owner = profileOwner(state.careRecipientName, state.accessRole === "patient");
  // Keeps the greeting to two lines on the narrowest phones.
  const greetingSize = useWindowDimensions().width < 375 ? 29 : 32;
  const [typing, setTyping] = useState(false);
  const [inputHeight, setInputHeight] = useState(46);
  useStatusBarTint(header());

  // The start screen stays at its top; only a conversation follows its latest message.
  const hasMessages = useRef(false);
  hasMessages.current = messages.length > 0;

  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const screen = useRef<View>(null);
  const androidFrame = useRef<{ screenY: number; height: number } | null>(null);
  // Measure the remaining overlap, not the full keyboard height, on Android:
  // adjustResize may already have moved the bottom of the screen above the IME.
  // Mobile browsers may instead resize only the visual viewport.
  const updateKeyboardOverlap = useCallback(() => {
    if (Platform.OS === "android") {
      const frame = androidFrame.current;
      if (!frame) return;
      screen.current?.measureInWindow((_x, y, _width, height) => {
        if (androidFrame.current !== frame) return;
        // Android measureInWindow is relative to the visible window origin.
        const bottom = y + height + (StatusBar.currentHeight ?? 0);
        setKeyboardInset(keyboardOverlap(bottom, frame.screenY, frame.height));
      });
    } else if (Platform.OS === "web" && typeof window !== "undefined") {
      const viewport = window.visualViewport;
      if (!viewport || Math.abs(viewport.scale - 1) > 0.05) {
        setKeyboardInset(0);
        setKeyboardVisible(false);
        return;
      }
      const top = viewport.offsetTop;
      const visibleHeight = viewport.height;
      const bottom = top + visibleHeight;
      screen.current?.measureInWindow((_x, y, _width, height) => {
        if (window.visualViewport !== viewport ||
            viewport.offsetTop !== top || viewport.height !== visibleHeight) return;
        const overlap = keyboardOverlap(y + height, bottom, height);
        setKeyboardInset(overlap);
        setKeyboardVisible(overlap > 0 || window.innerHeight - viewport.height > 100);
      });
    }
  }, []);

  const onScreenLayout = useCallback(() => {
    requestAnimationFrame(updateKeyboardOverlap);
  }, [updateKeyboardOverlap]);

  useEffect(() => {
    const scrollToLatest = () =>
      hasMessages.current && requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: false }));

    if (Platform.OS === "web") {
      if (typeof window === "undefined") return;
      const viewport = window.visualViewport;
      const update = () => { updateKeyboardOverlap(); scrollToLatest(); };
      viewport?.addEventListener("resize", update);
      viewport?.addEventListener("scroll", update);
      window.addEventListener("resize", update);
      updateKeyboardOverlap();
      return () => {
        viewport?.removeEventListener("resize", update);
        viewport?.removeEventListener("scroll", update);
        window.removeEventListener("resize", update);
      };
    }

    const updateFrame = (event: { endCoordinates: { height: number; screenY: number } }) => {
      const { height, screenY } = event.endCoordinates;
      setKeyboardVisible(true);
      if (Platform.OS === "ios") {
        // Preserve the existing iOS keyboard behavior.
        const overlap = Dimensions.get("screen").height - screenY;
        setKeyboardInset(Math.max(0, Math.min(height, overlap)));
      } else {
        androidFrame.current = { screenY, height };
        requestAnimationFrame(updateKeyboardOverlap);
      }
      scrollToLatest();
    };
    const clear = () => {
      androidFrame.current = null;
      setKeyboardInset(0);
      setKeyboardVisible(false);
    };
    const subscriptions = [
      Keyboard.addListener("keyboardDidShow", updateFrame),
      Keyboard.addListener("keyboardDidHide", clear),
    ];
    if (Platform.OS === "ios") {
      subscriptions.push(
        Keyboard.addListener("keyboardWillChangeFrame", updateFrame),
        Keyboard.addListener("keyboardWillShow", updateFrame),
        Keyboard.addListener("keyboardWillHide", clear),
      );
    }
    return () => subscriptions.forEach(subscription => subscription.remove());
  }, [updateKeyboardOverlap]);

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
        : `I need ${owner} care profile for this, and that's turned off. Turn it on for this conversation?`;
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
  }, [busy, careDataAllowed, dispatch, messages, owner, pending, profilePrompt, state.careRecipientId]);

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
          { ...makeMessage("assistant", `Saved: ${checked.title}, ${inSentence(friendlyDay(checked.date))} at ${doctorVisitTimeLabel(checked.time)}. You can change it in your reminders.`), suggestions: nextSteps },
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
          { ...makeMessage("assistant", `Saved to ${owner} care notes.`), suggestions: nextSteps, resource: { label: "Open care notes", destination: "CareCommunicationLog" } },
        ]});
      }
      setPending(null);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't save the draft. Nothing was changed.");
    } finally {
      setSaving(false);
    }
  };

  const startOver = () => {
    requestId.current += 1;
    dispatch({ type: "conversation-clear" });
    setPending(null); setProfilePrompt(null); lastBlockedRequestRef.current = null; setProblem("");
  };

  const changeProfileAccess = (allowed: boolean) => {
    // The old chat can contain private record excerpts. Never carry it into
    // a conversation with a different privacy setting.
    startOver();
    setBusy(false);
    setCareDataAllowed(allowed);
  };

  const discard = () => {
    setPending(null);
    setProblem("");
    dispatch({ type: "conversation-turn", messages: [
      { ...makeMessage("assistant", "Discarded. Nothing was saved."), suggestions: nextSteps },
    ]});
  };

  const answers = !last || last.role !== "assistant" || busy || pending || profilePrompt ? [] :
    quickReplies(last.text, messages.at(-2)?.text);
  const canSend = !busy && Boolean(draftText.trim());

  const bar = (
    <View style={{ paddingHorizontal: 10, paddingTop: 14, paddingBottom: 8, flexDirection: "row", alignItems: "center" }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back"
        onPress={() => n.goBack()} style={{
          width: 44, height: 44, alignItems: "center", justifyContent: "center",
        }}>
        <Icon name="arrow-back-outline" color="#FFFFFF" size={25}/>
      </Pressable>
      <Text accessibilityRole="header" style={{ flex: 1, textAlign: "center", fontFamily: "DMSans_600SemiBold", fontSize: 16, color: "#FFFFFF" }}>
        EnVizion AI
      </Text>
      {isStart ? <View style={{ width: 44 }}/> :
        <Pressable accessibilityRole="button" accessibilityLabel="Start a new AI conversation"
          disabled={busy||saving} onPress={startOver} style={{
            width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: busy||saving ? 0.5 : 1,
          }}>
          <Icon name="create-outline" color="#FFFFFF" size={23}/>
        </Pressable>}
    </View>
  );

  return (
    <View ref={screen} collapsable={false} onLayout={onScreenLayout} style={{
      flex: 1, minHeight: 0,
      backgroundColor: page(),
      paddingBottom: keyboardInset,
    }}>
      {!isStart && <View style={{ backgroundColor: header() }}>{bar}</View>}

      <ScrollView ref={scroll} style={{ flex: 1, minHeight: 0 }} automaticallyAdjustKeyboardInsets={false}
        keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "none"}
        onContentSizeChange={() => {
          if (isStart || (!busy && last?.learning?.tutor)) return;
          scroll.current?.scrollToEnd({ animated: false });
        }}
        contentContainerStyle={isStart ? { paddingBottom: 8 } : { paddingHorizontal: 16, paddingVertical: 20, gap: 18 }}>
        {isStart && <>
          <View style={{ overflow: "hidden", borderBottomLeftRadius: 30, borderBottomRightRadius: 30,
            // Pulling the page down shows more header color instead of a gap.
            marginTop: -400, paddingTop: 400, backgroundColor: header() }}>
            <View pointerEvents="none" style={{ position: "absolute", right: -46, bottom: -26 }}>
              <EnVizionFigures width={292} left={tone("#6C338B", "#512A6B")} right={tone("#80459F", "#633884")}/>
            </View>
            {bar}
            <View style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 30, gap: 10 }}>
              <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", color: "#FFFFFF", fontSize: greetingSize, lineHeight: greetingSize + 8, letterSpacing: -0.3 }}>
                Hello, {firstName}.{"\n"}What's on your mind?
              </Text>
              <Text style={{ fontFamily: "DMSans_400Regular", color: "#F0E4F7", fontSize: 15, lineHeight: 22 }}>
                Ask a question, or start with one of these.
              </Text>
            </View>
          </View>
          <View style={{ paddingHorizontal: 16, paddingTop: 20, gap: 12 }}>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {mainStarters.map(item => (
                <Pressable key={item.title} accessibilityRole="button" accessibilityLabel={item.title}
                  onPress={() => void send(item.prompt)}
                  style={({ pressed }) => ({
                    flex: 1, minHeight: 118, padding: 16, gap: 14, borderRadius: 22, justifyContent: "space-between",
                    backgroundColor: soft(), opacity: pressed ? 0.75 : 1,
                  })}>
                  <Icon name={item.icon} color={themeForeground(PURPLE)} size={26}/>
                  <Text style={[type.strong, { color: ink(), fontSize: 16, lineHeight: 21 }]}>{item.title}</Text>
                </Pressable>
              ))}
            </View>
            <View>
              {moreStarters.map((item, index) => (
                <Pressable key={item.title} accessibilityRole="button" accessibilityLabel={item.title}
                  onPress={() => void send(item.prompt)}
                  style={({ pressed }) => ({
                    minHeight: 60, paddingHorizontal: 6, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 14,
                    borderTopWidth: index ? 1 : 0, borderTopColor: line(), opacity: pressed ? 0.6 : 1,
                  })}>
                  <Icon name={item.icon} color={themeForeground(PURPLE)} size={23}/>
                  <Text style={{ flex: 1, fontFamily: "DMSans_500Medium", color: ink(), fontSize: 15.5, lineHeight: 21 }}>{item.title}</Text>
                  <Icon name="chevron-forward" color={quiet()} size={18}/>
                </Pressable>
              ))}
            </View>
          </View>
        </>}

        {messages.map(item => {
          const latest = item.id === last?.id;
          if (item.role === "user") return (
            <View key={item.id} style={{ maxWidth: "80%", alignSelf: "flex-end", paddingHorizontal: 16, paddingVertical: 11,
              borderRadius: 20, borderBottomRightRadius: 6, backgroundColor: themeAction(PURPLE) }}>
              <Text selectable style={{ fontFamily: "DMSans_400Regular", fontSize: 15, lineHeight: 22, color: "#FFFFFF" }}>{item.text}</Text>
            </View>
          );
          const tutor = item.learning?.tutor;
          const extras = <>
            {item.trends && careDataAllowed && previousProfile.current === state.careRecipientId && state.careRecipientId &&
              item.id === [...messages].reverse().find(m => m.trends)?.id && (
              <AICareTrends key={state.careRecipientId + item.id} initial={item.trends} careRecipientId={state.careRecipientId}/>
            )}
            {latest && profilePrompt && state.careRecipientId && <>
              <ActionButton title={`Use ${owner} care profile`} icon="shield-checkmark-outline" disabled={busy}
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
              <ActionButton title="Not now" secondary disabled={busy} onPress={() => {
                setProfilePrompt(null);
                lastBlockedRequestRef.current = null;
                dispatch({ type: "conversation-turn", messages: [
                  makeMessage("assistant", "No problem. I'll keep to general guidance."),
                ]});
              }}/>
            </>}
            {item.learning && (!tutor || (item.learning.guideId || item.learning.topicId) && latest) && (
              <ActionButton title={item.learning.guideId ? "Open the full guide" : item.learning.topicId ? "Open this topic in Learn" : "Go to Learn"} icon="book-outline" secondary
                onPress={() => {
                  const guideId = item.learning?.guideId ?? item.learning?.topicId;
                  if (guideId) n.navigate("Guide", { id: guideId });
                  else n.navigate("Main", { screen: "Library" });
                }} />
            )}
            {item.resource && (
              <ActionButton title={item.resource.label} icon="arrow-forward-outline" secondary
                onPress={() => n.navigate(item.resource!.destination)}/>
            )}
            {latest && answers.length > 0 && <Replies options={answers} onPick={(s) => void send(s)}/>}
            {latest && !answers.length && item.suggestions && !pending && !busy && (
              <Replies options={item.suggestions} onPick={(s) => void send(s)}/>
            )}
          </>;
          return (
            <View key={item.id} onLayout={({nativeEvent}) => {
              if (!tutor || !latest || lastLesson.current === item.id) return;
              const y = Math.max(0, nativeEvent.layout.y - 10);
              lastLesson.current = item.id;
              requestAnimationFrame(() => scroll.current?.scrollTo({ y, animated:false }));
            }} style={tutor ? [card(), { padding: 16, gap: 12 }] : { gap: 12 }}>
              {tutor ? <>
                <TutorLesson card={tutor}
                  ask={latest && !busy && !pending ? (s) => void send(s) : undefined}
                  onEmergency={() => n.navigate("Emergency")}
                  onTrack={item.learning!.topicId || item.learning!.guideId ? () => n.navigate("Guide", { id: item.learning!.guideId ?? item.learning!.topicId!, step: "Track" }) : undefined}
                  onSpecialist={() => n.navigate("Specialist", { index: specialistIndex(tutor.context.id) })}/>
                {extras}
              </> : (
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                  <View style={{ paddingTop: 1 }}>
                    <EnVizionFigures width={28} left={tone("#ED1C24", "#FF6268")} right={tone("#80409A", "#B583D0")}/>
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 12 }}>
                    <Text selectable style={[type.body, { color: ink() }]}>{plainReply(item.text)}</Text>
                    {!item.trends && extras}
                  </View>
                </View>
              )}
              {/* The chart needs the full width of the screen. */}
              {!tutor && item.trends && extras}
            </View>
          );
        })}
        {busy && <View accessibilityLiveRegion="polite" accessibilityLabel="Toolkit assistant is preparing a reply" style={{ flexDirection: "row",
          alignItems: "center", gap: 12, paddingLeft: 4 }}>
          <ActivityIndicator color={themeForeground(PURPLE)}/>
          <Text style={[type.small, { fontSize: 14, color: muted() }]}>{"Checking your care toolkit…"}</Text>
        </View>}

        {pending && (
          <View style={[card(), { padding: 18, gap: 14, shadowColor: themeShadow("#5C3877"), shadowOpacity: 0.06,
            shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }]}>
            <View>
              <Text accessibilityRole="header" style={{ fontFamily: "DMSans_700Bold", color: ink(), fontSize: 18, lineHeight: 24 }}>Check before saving</Text>
              <Text style={[type.small, { color: muted() }]}>Nothing is saved until you confirm.</Text>
            </View>
            {pending.type === "create_reminder" ? (
              <>
                <Editable label="Reminder" value={pending.title} onChange={v => editPending({ title: v })}/>
                <Side>
                  <DayField label="Date" value={pending.date} onChange={v => editPending({ date: v })}/>
                  <TimeField label="Time" value={pending.time} onChange={v => editPending({ time: v })}/>
                </Side>
                <View accessibilityRole="radiogroup" accessibilityLabel="Repeat" style={{ flexDirection: "row", padding: 3, borderRadius: 16, backgroundColor: softer() }}>
                  {(["none", "daily", "weekly"] as const).map(recurrence => {
                    const selected = pending.recurrence === recurrence;
                    const title = recurrence === "none" ? "Once" : recurrence === "daily" ? "Daily" : "Weekly";
                    return (
                      <Pressable key={recurrence} accessibilityRole="radio" accessibilityLabel={title}
                        aria-checked={selected} accessibilityState={{ checked: selected }}
                        onPress={() => editPending({ recurrence })}
                        style={{ flex: 1, minHeight: 44, borderRadius: 13, alignItems: "center", justifyContent: "center",
                          backgroundColor: selected ? themeAction(PURPLE) : "transparent" }}>
                        <Text style={[type.strong, { fontSize: 14, color: selected ? "#FFFFFF" : themeForeground(PURPLE) }]}>{title}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Editable label="Note (optional)" value={pending.note} onChange={v => editPending({ note: v })} multiline/>
                <Text style={[type.small, { color: muted() }]}>Your local time: {detectedTimezone()}</Text>
              </>
            ) : (
              <>
                <Editable label="Short summary" value={pending.summary} onChange={v => editPending({ summary: v })}/>
                <Editable label="Care note" value={pending.notes} onChange={v => editPending({ notes: v })} multiline minHeight={140}/>
                <Text style={[type.small, { color: muted() }]}>
                  This goes in {owner} care notes, where the authorized care team may see it.
                </Text>
              </>
            )}
            {!canEdit && <Text accessibilityRole="alert" style={[type.small, { color: themeForeground("#A84160") }]}>
              Your account cannot edit this care profile. Ask an authorized caregiver to save it.
            </Text>}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <ActionButton title="Discard" secondary disabled={saving} onPress={discard}/>
              </View>
              <View style={{ flex: 1.7 }}>
                <ActionButton title={saving ? "Saving…" : "Confirm & save"}
                  disabled={saving || busy || !canEdit} onPress={() => void confirm()}/>
              </View>
            </View>
          </View>
        )}

        {Boolean(problem) && (
          <View style={{ padding: 16, gap: 12, borderRadius: 20, backgroundColor: themeBackground("#FFF0F3") }}>
            <Text accessibilityRole="alert" style={[type.small, { fontSize: 14, lineHeight: 20, color: themeForeground("#A73556") }]}>
              {problem}
            </Text>
            {!busy && <ActionButton title={pending ? "Retry saving draft" : "Retry AI reply"}
              secondary icon="refresh-outline" onPress={() => {
                if (pending) { void confirm(); return; }
                const lastUser = [...messages].reverse().find(m => m.role === "user");
                if (lastUser) void send(lastUser.text, true);
                else setProblem("");
              }}/>}
          </View>
        )}
      </ScrollView>

      <View style={{ flexShrink: 0, paddingHorizontal: 16, paddingTop: 2, paddingBottom: 12, backgroundColor: page() }}>
        <Pressable accessibilityRole="button"
          accessibilityLabel={`Privacy settings. Care profile access is ${careDataAllowed ? "on" : "off"}. Change`}
          onPress={() => { Keyboard.dismiss(); setSettingsOpen(true); }}
          style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 6, flexDirection: "row", alignItems: "center", gap: 8, opacity: pressed ? 0.6 : 1 })}>
          <Icon name={careDataAllowed ? "shield-checkmark" : "shield-checkmark-outline"} color={themeForeground(PURPLE)} size={17}/>
          <Text numberOfLines={2} style={{ flex: 1, fontFamily: "DMSans_500Medium", fontSize: 13, lineHeight: 17, color: tone("#514866", "#C9C1D4") }}>
            {careDataAllowed ? `Using ${owner} care profile` : "General guidance only. Records are off"}
          </Text>
          <Text style={[type.strong, { fontSize: 13, color: themeForeground(PURPLE) }]}>Change</Text>
        </Pressable>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 5, paddingLeft: 6, borderRadius: 30,
          borderWidth: 1.5, borderColor: typing ? tone("#8A4FB0", "#B583D0") : tone("#CDB5DC", "#5E4C70"),
          backgroundColor: themeBackground("#FFFFFF") }}>
          <TextInput value={draftText} multiline
            onChangeText={(text) => {
              setDraftText(text);
              if (!text) setInputHeight(46);
            }}
            // Browsers do not grow a text box by themselves.
            onContentSizeChange={({ nativeEvent }) => setInputHeight(Math.min(125, Math.max(46, nativeEvent.contentSize.height)))}
            onFocus={() => {
              setTyping(true);
              updateKeyboardOverlap();
              if (!isStart) requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }));
            }}
            onBlur={() => setTyping(false)}
            accessibilityLabel="Message EnVizion AI"
            placeholder={isStart ? "Ask about care or your toolkit" : last?.learning?.tutor ? "Ask a follow-up question" : asksForNote(last?.text) ? "Write your note" : "Type a message"}
            placeholderTextColor={quiet()} maxLength={1800}
            style={{
              flex: 1, minHeight: 46, maxHeight: 125,
              paddingHorizontal: 12, paddingVertical: 12,
              color: ink(), fontFamily: "DMSans_400Regular",
              fontSize: 16, lineHeight: 22,
              // The rounded frame around the field shows focus instead.
              ...(Platform.OS === "web" ? { outlineStyle: "none" as "solid", height: draftText ? inputHeight : 46 } : {}),
            }}/>
          <Pressable accessibilityRole="button" accessibilityLabel="Send to EnVizion AI"
            accessibilityState={{ disabled: !canSend }} disabled={!canSend}
            onPress={() => void send(draftText)}
            style={({ pressed }) => ({
              width: 46, height: 46, borderRadius: 23,
              alignItems: "center", justifyContent: "center",
              backgroundColor: canSend ? themeAction(PURPLE) : tone("#D9C3E6", "#44384F"),
              opacity: pressed ? 0.7 : 1,
            })}>
            <Icon name="arrow-up" color={canSend ? "#FFFFFF" : tone("#4A2063", "#CBA6E7")} size={23}/>
          </Pressable>
        </View>
        {!keyboardVisible && keyboardInset === 0 && <Text style={{ marginTop: 8, fontFamily: "DMSans_400Regular", color: muted(), textAlign: "center",
          fontSize: 12, lineHeight: 16 }}>
          Toolkit guidance only. Not for emergencies,{"\n"}prescriptions or clinical decisions.
        </Text>}
      </View>

      {settingsOpen && <PrivacySheet owner={owner} selected={Boolean(state.careRecipientId)} on={careDataAllowed}
        disabled={!state.careRecipientId || busy} onChange={changeProfileAccess} onClose={() => setSettingsOpen(false)}/>}
    </View>
  );
}
