import React from "react";
import {
  Image, Linking, Pressable, ScrollView, Switch, Text, TextInput, View, useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import { AUTH_WIDE_MIN_WIDTH } from "../auth";
import type { CarePerson } from "../onboardingPeople";
import { carePeople } from "../onboardingPeople";
import { artworkColor, themeAction, themeBackground, themeBorder, themeForeground } from "../themeColors";
import { C, Icon } from "../ui";

const NIGHT = "#0B0716";
const SKY_CREDIT = "https://www.flickr.com/photos/ukdaz/8575638484";

/** The first page a new person sees: a real evening sky, a few words and one button. */
export function OnboardingWelcomeStep({ firstName, onContinue }: {
  firstName: string;
  onContinue: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= AUTH_WIDE_MIN_WIDTH;

  return (
    // Runs under the status bar and home indicator, which the app shell otherwise pads.
    <View style={{ flex: 1, marginTop: -insets.top, marginBottom: -insets.bottom, backgroundColor: NIGHT }}>
      <Image source={require("../../assets/welcome-sky.jpg")} resizeMode="cover" accessible={false}
        style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{
        flexGrow: 1, alignItems: "center", paddingHorizontal: 24,
        paddingTop: insets.top + (wide ? 60 : 48), paddingBottom: insets.bottom + 14,
      }}>
        <Image source={require("../../assets/envizion-white.png")} resizeMode="contain"
          accessibilityLabel="EnVizion Life logo"
          style={wide ? { width: 170, height: 102 } : { width: 120, height: 72 }} />
        <Text accessibilityRole="header" style={{
          fontFamily: "DMSans_700Bold", color: "#FFFFFF", textAlign: "center",
          fontSize: wide ? 64 : 40, lineHeight: wide ? 70 : 44, letterSpacing: wide ? -2.5 : -1.4,
          marginTop: Math.round(height * (wide ? 0.14 : 0.17)),
        }}>
          {firstName ? `Take a breath, ${firstName}.` : "Take a breath."}
        </Text>
        <Text style={{
          fontFamily: "DMSans_400Regular", color: "#FFFFFF", textAlign: "center",
          fontSize: wide ? 22 : 18, lineHeight: wide ? 30 : 26, marginTop: 12,
        }}>
          We'll help you with the rest.
        </Text>
        <View style={{ flexGrow: wide ? 0 : 1, minHeight: wide ? 48 : 40 }} />
        <Pressable accessibilityRole="button" onPress={onContinue} style={({ pressed }) => ({
          width: "100%", maxWidth: wide ? 320 : 440, minHeight: 58, borderRadius: 29,
          alignItems: "center", justifyContent: "center",
          backgroundColor: pressed ? "#EFE6F3" : "#FFFFFF",
        })}>
          <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 18, color: "#2A1440" }}>Get started</Text>
        </Pressable>
        {wide && <View style={{ flexGrow: 1 }} />}
        <Text accessibilityRole="link" onPress={() => void Linking.openURL(SKY_CREDIT)} style={{
          fontFamily: "DMSans_400Regular", fontSize: 11, color: "#FFFFFF", marginTop: 14,
        }}>
          Photo: Darren Moloney, CC BY 2.0, edited
        </Text>
      </ScrollView>
    </View>
  );
}

function HeartFriend({ width }: { width: number }) {
  const limb = artworkColor("#5A2272");
  const line = { fill: "none", stroke: limb, strokeWidth: 11, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <Svg width={width} height={width * 250 / 240} viewBox="0 0 240 250" accessible={false}>
      <Ellipse cx="120" cy="238" rx="62" ry="8" fill={artworkColor("#E9DDF0")} />
      <Path {...line} d="M96 190v38h-14M144 190v38h14M38 118q-22 20-18 44M202 112q22-18 20-52" />
      <Path fill={artworkColor("#8E3FAE")}
        d="M120 212C96 178 26 142 26 86C26 44 58 22 86 26C104 28 116 40 120 52C124 40 136 28 154 26C182 22 214 44 214 86C214 142 144 178 120 212Z" />
      <Path d="M48 84c0-22 14-34 32-36" stroke={artworkColor("#C68BDC")} strokeWidth="10" fill="none" strokeLinecap="round" />
      <Circle cx="88" cy="100" r="17" fill="#FFFFFF" />
      <Circle cx="152" cy="100" r="17" fill="#FFFFFF" />
      <Circle cx="92" cy="102" r="8.5" fill="#17133B" />
      <Circle cx="156" cy="102" r="8.5" fill="#17133B" />
      <Path d="M98 132q22 28 44 0Z" fill="#FFFFFF" />
      <Circle cx="62" cy="126" r="10" fill={artworkColor("#FF8FA8")} />
      <Circle cx="178" cy="126" r="10" fill={artworkColor("#FF8FA8")} />
    </Svg>
  );
}

/** Shared frame of the question pages: progress, the heart asking, the answers, one button. */
function HeartPage({ progress, question, action, disabled = false, busy = false, message, onBack, onAction, children }: {
  progress: number;
  question: string;
  action: string;
  disabled?: boolean;
  busy?: boolean;
  message?: string;
  onBack: () => void;
  onAction: () => void;
  children: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= AUTH_WIDE_MIN_WIDTH;
  const narrow = width < 360;
  const off = disabled || busy;
  const bubble = themeBackground("#FFFFFF");
  const edge = themeBorder("#DCCDE5");

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.paper }} automaticallyAdjustKeyboardInsets
      keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1, alignItems: "center", paddingHorizontal: 24, paddingTop: wide ? 36 : 12, paddingBottom: 24 }}>
      <View style={{ width: "100%", maxWidth: 800, flexGrow: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={busy} onPress={onBack}
            style={{ width: 48, height: 48, marginLeft: -12, alignItems: "center", justifyContent: "center" }}>
            <Icon name="arrow-back" size={26} color={C.ink} />
          </Pressable>
          <View accessibilityRole="progressbar" accessibilityLabel="Setup progress"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
            style={{ flex: 1, height: 14, borderRadius: 7, backgroundColor: themeBackground("#EDE4F2") }}>
            <View style={{ width: `${progress * 100}%`, height: 14, borderRadius: 7, backgroundColor: themeAction("#8E3FAE") }} />
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", marginTop: wide ? 20 : 12, marginBottom: wide ? 32 : 20 }}>
          <HeartFriend width={wide ? 230 : Math.min(158, width * 0.4)} />
          <View style={{ flex: 1, marginLeft: 14, maxWidth: 480 }}>
            <View style={{
              borderWidth: 2, borderColor: edge, borderRadius: 20, backgroundColor: bubble,
              paddingHorizontal: wide ? 30 : narrow ? 13 : 16, paddingVertical: wide ? 26 : 18,
            }}>
              <Text accessibilityRole="header" style={{
                fontFamily: "DMSans_700Bold", color: C.ink,
                fontSize: wide ? 32 : narrow ? 17 : 20, lineHeight: wide ? 40 : narrow ? 22 : 26, letterSpacing: -0.3,
              }}>
                {question}
              </Text>
            </View>
            <View pointerEvents="none" style={{
              position: "absolute", left: -8, top: "50%", marginTop: -8, width: 16, height: 16,
              borderLeftWidth: 2, borderBottomWidth: 2, borderColor: edge, backgroundColor: bubble,
              transform: [{ rotate: "45deg" }],
            }} />
          </View>
        </View>

        {children}

        <View style={{ flexGrow: wide ? 0 : 1, minHeight: 24 }} />
        {Boolean(message) && (
          <Text accessibilityRole="alert" style={{
            fontFamily: "DMSans_500Medium", fontSize: 15, lineHeight: 22, color: C.rose, marginBottom: 12,
          }}>
            {message}
          </Text>
        )}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: off }} disabled={off} onPress={onAction}
          style={({ pressed }) => ({
            minHeight: 58, borderRadius: 18, alignItems: "center", justifyContent: "center",
            width: wide ? 280 : "100%", alignSelf: "flex-end",
            backgroundColor: themeAction(C.purple), borderBottomWidth: 5, borderColor: "#4E1E63",
            opacity: off ? 0.45 : pressed ? 0.85 : 1,
          })}>
          <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 18, color: themeForeground("#FFFFFF") }}>{action}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

export function OnboardingPersonStep({ firstName, person, onChoose, onBack, onContinue }: {
  firstName: string;
  person: CarePerson | null;
  onChoose: (person: CarePerson) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= AUTH_WIDE_MIN_WIDTH;
  return (
    <HeartPage progress={1 / 3} action="Continue" disabled={!person} onBack={onBack} onAction={onContinue}
      question={firstName ? `Hi ${firstName}! Who are we looking after?` : "Hi! Who are we looking after?"}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Who are we looking after?"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {carePeople.map((option) => {
          const selected = option.id === person;
          return (
            <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.label}
              accessibilityState={{ checked: selected }} onPress={() => onChoose(option.id)}
              style={({ pressed }) => ({
                flexGrow: 1, flexBasis: wide && option.id !== "self" ? "45%" : "100%", minHeight: wide ? 80 : 66,
                borderWidth: 2, borderBottomWidth: 5, borderRadius: 18, paddingHorizontal: 22, justifyContent: "center",
                borderColor: selected ? themeAction("#8E3FAE") : themeBorder("#DCCDE5"),
                backgroundColor: themeBackground(selected ? "#F6ECFB" : "#FFFFFF"),
                opacity: pressed ? 0.85 : 1,
              })}>
              <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 19, color: selected ? C.purple : C.ink }}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </HeartPage>
  );
}

function NameField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 16, color: C.ink }}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} autoCapitalize="words"
        placeholder="Type a name" placeholderTextColor={themeForeground("#716A82")}
        style={{
          minHeight: 60, borderWidth: 2, borderRadius: 18, paddingHorizontal: 20,
          borderColor: themeBorder("#DCCDE5"), backgroundColor: themeBackground("#FFFFFF"),
          fontFamily: "DMSans_500Medium", fontSize: 18, color: C.ink,
        }} />
    </View>
  );
}

export function OnboardingNameStep({ person, name, careName, faith, saving, message, onName, onCareName, onFaith, onBack, onFinish }: {
  person: CarePerson;
  name: string;
  careName: string;
  faith: boolean;
  saving: boolean;
  message: string;
  onName: (value: string) => void;
  onCareName: (value: string) => void;
  onFaith: (value: boolean) => void;
  onBack: () => void;
  onFinish: () => void;
}) {
  const self = person === "self";
  const option = carePeople.find((item) => item.id === person)!;
  return (
    <HeartPage progress={2 / 3} question={option.nameQuestion} action={saving ? "Saving…" : "Finish"}
      busy={saving} message={message} onBack={onBack} onAction={onFinish}
      disabled={!name.trim() || (!self && !careName.trim())}>
      <View style={{ gap: 18 }}>
        {!self && <NameField label="Their name" value={careName} onChange={onCareName} />}
        <NameField label="Your name" value={name} onChange={onName} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 4 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 16, color: C.ink }}>Faith messages</Text>
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 15, lineHeight: 21, color: C.muted }}>
              Short words of faith on your home page
            </Text>
          </View>
          <Switch accessibilityLabel="Faith messages" value={faith} onValueChange={onFaith} disabled={saving}
            trackColor={{ true: C.purple, false: themeBorder("#A89AB2") }} />
        </View>
        <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 13, lineHeight: 19, color: C.muted }}>
          EnVizion Life helps you organize care. It does not diagnose, watch for emergencies or replace a doctor.
        </Text>
      </View>
    </HeartPage>
  );
}
