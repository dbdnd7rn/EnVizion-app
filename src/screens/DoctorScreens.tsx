import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStack } from "../navigation";
import { addAppointmentQuestion, removeAppointmentQuestion } from "../backend";
import { specialistNames, specialists } from "../content";
import { useCare } from "../store";
import { SpecialistArtwork, SPECIALIST_PALETTES, SPECIALIST_QUESTIONS } from "../components/SpecialistArtwork";
import { TutorEntry } from "../components/TutorLesson";
import { specialtyIds, titleFor } from "../assistant/tutorTopics";
import { themeBackground, themeBorder, themeForeground, themeIconSurface, themeSurface } from "../themeColors";
import { Button, C, Card, Heading, Icon, Page, S } from "../ui";
import { useNav } from "./MainScreens";

const title = { fontFamily: "Lora_500Medium", color: C.ink } as const;

/** Every doctor on one screen, by everyday name. */
export function SpecialistsScreen() {
  const n = useNav();
  return (
    <Page>
      <View style={{ gap: 6 }}>
        <Text accessibilityRole="header" style={[title, { fontSize: 30, lineHeight: 37, color: C.ink }]}>Who’s who: doctors</Text>
        <Text style={[S.body, { fontSize: 16 }]}>Pick a doctor to see what they do and what to ask.</Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {specialists.map(([specialty], index) => {
          const name = specialistNames[index];
          return (
            <Pressable key={specialty} accessibilityRole="button" accessibilityLabel={`${name.plain}, ${name.role}`}
              onPress={() => n.navigate("Specialist", { index })}
              style={({ pressed }) => ({ width: "47%", flexGrow: 1, borderRadius: 26, padding: 7, borderWidth: 1, borderColor: themeBorder("#EEE8F0"),
                backgroundColor: themeBackground(C.white), opacity: pressed ? 0.75 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              <SpecialistArtwork index={index} height={112} />
              <View style={{ paddingHorizontal: 7, paddingTop: 10, paddingBottom: 9, gap: 2 }}>
                <Text style={[S.h3, { fontSize: 16, lineHeight: 21 }]}>{name.plain}</Text>
                <Text style={[S.small, { fontSize: 12.5, lineHeight: 17 }]}>{name.role}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Page>
  );
}

/** One doctor: what they do, what to bring and questions that go straight onto the visit list. */
export function SpecialistScreen({ route }: NativeStackScreenProps<RootStack, "Specialist">) {
  const n = useNav();
  const { state, dispatch } = useCare();
  const [saving, setSaving] = useState("");
  const [message, setMessage] = useState("");
  const { index } = route.params;
  const item = specialists[index];
  if (!item) return <Page><Heading title="Doctor not found" /></Page>;

  const name = specialistNames[index];
  const { accent, pale } = SPECIALIST_PALETTES[index];
  const readOnly = state.accessRole === "viewer" || state.accessRole === "patient";
  const count = state.questions.length;

  async function toggle(question: string) {
    if (saving || readOnly) return;
    setSaving(question);
    setMessage("");
    const place = state.questions.indexOf(question);
    try {
      if (place >= 0) {
        if (state.questionIds[place]) await removeAppointmentQuestion(state.questionIds[place]);
        dispatch({ type: "remove-question", index: place });
      } else {
        const result = await addAppointmentQuestion({
          appointment: state.appointment, appointmentId: state.appointmentId, question, position: count,
        });
        dispatch({ type: "question", text: question, id: result.questionId, appointmentId: result.appointmentId });
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We could not save that question. Please try again.");
    } finally {
      setSaving("");
    }
  }

  return (
    <Page>
      <View style={{ borderRadius: 30, padding: 8, borderWidth: 1, borderColor: themeBorder("#EEE8F0"), backgroundColor: themeBackground(C.white) }}>
        <SpecialistArtwork index={index} height={190} />
        <View style={{ gap: 6, paddingHorizontal: 12, paddingTop: 16, paddingBottom: 14 }}>
          <Text accessibilityRole="header" style={[title, { fontSize: 27, lineHeight: 34, color: C.ink }]}>{name.plain}</Text>
          <Text style={[S.small, { fontFamily: "DMSans_600SemiBold", fontSize: 14, color: themeForeground(accent) }]}>{name.role}</Text>
          <Text style={[S.body, { fontSize: 17, lineHeight: 26, color: C.ink, marginTop: 4 }]}>{name.does}</Text>
        </View>
      </View>

      <Card style={{ borderRadius: 24, gap: 6, borderWidth: 0, backgroundColor: themeSurface(pale) }}>
        <Text accessibilityRole="header" style={[S.h3, { fontSize: 17 }]}>Before the visit</Text>
        <Text style={[S.body, { fontSize: 16, lineHeight: 24, color: C.ink }]}>{item[2]}</Text>
      </Card>

      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={[title, { fontSize: 24, lineHeight: 31, color: C.ink }]}>Questions to ask</Text>
        {!readOnly && <Text style={[S.body, { fontSize: 15 }]}>Tap a question to add it to your list for the next visit.</Text>}
      </View>
      <View style={{ gap: 10 }}>
        {SPECIALIST_QUESTIONS[index].map(({ text }) => {
          const added = state.questions.includes(text);
          return (
            <Pressable key={text} accessibilityRole="checkbox" accessibilityLabel={text} disabled={readOnly || !!saving}
              accessibilityState={{ checked: added, disabled: readOnly || !!saving, busy: saving === text }}
              accessibilityHint={added ? "Removes this from your visit questions" : "Adds this to your visit questions"}
              onPress={() => void toggle(text)}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 13, minHeight: 68, padding: 14, borderRadius: 22, borderWidth: 1.5,
                borderColor: added ? themeForeground("#1C6E50") : themeBorder("#EEE8F0"), backgroundColor: added ? themeSurface("#E6F4EC") : themeBackground(C.white),
                opacity: pressed || saving === text ? 0.6 : 1 })}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[S.body, { fontSize: 16, lineHeight: 23, color: C.ink }]}>{text}</Text>
                {added && <Text style={[S.small, { fontFamily: "DMSans_600SemiBold", fontSize: 13, color: themeForeground("#1C6E50") }]}>On your list</Text>}
              </View>
              {!readOnly && <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center",
                backgroundColor: added ? "#1E8A62" : themeIconSurface(pale) }}>
                <Icon name={added ? "checkmark" : "add"} size={22} color={added ? "#FFFFFF" : themeForeground(accent)} />
              </View>}
            </Pressable>
          );
        })}
      </View>
      {!!message && <Text accessibilityRole="alert" style={[S.body, { color: C.rose }]}>{message}</Text>}
      <Button title={count ? `See my visit questions (${count})` : "Open my visit questions"} icon="list-outline" onPress={() => n.navigate("Appointments")} />
      <TutorEntry label={"Ask about the " + name.plain.toLowerCase()} onPress={() => n.navigate("Assistant", { learningPrompt: "Teach me about " + titleFor(specialtyIds[index]) })} />
      <Text style={[S.small, { textAlign: "center" }]}>General education, not personal medical advice.</Text>
    </Page>
  );
}
