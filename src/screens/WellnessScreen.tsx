import { artworkBackdrop, artworkColor, themeAction, themeBackground, themeBorder, themeForeground } from "../themeColors";
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  AppState,
  Animated,
  Easing,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Svg, { Circle } from "react-native-svg";
import type { RootStack } from "../navigation";
import { QuietHillsArt } from "../components/QuietHillsArt";
import {
  QUIET_MOMENT_MS,
  faithVerseAt,
  faithVerseNextUpdateMs,
  formatQuietMomentClock,
  quietMomentElapsedMs,
  quietMomentProgress,
  quietMomentRemainingSeconds,
} from "../spiritualWellnessHelpers";
import { Icon, Page } from "../ui";

type WellnessNavigation = NativeStackNavigationProp<RootStack>;
type TimerState = "idle" | "running" | "complete";

const PAPER = "#FFFDFC";
const INK = "#12113C";
const MUTED = "#6C6580";
const PURPLE = "#713198";

const MESSAGES: Record<TimerState, { title: string; body: string }> = {
  idle: { title: "A quiet moment,\njust for you.", body: "One minute. Nothing to achieve." },
  running: { title: "Breathe naturally.", body: "Nothing to achieve." },
  complete: { title: "Your minute is complete.", body: "Stay as long as you like." },
};

function useReducedMotionPreference() {
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}

/** The timer is the sun over the hills: the ring fills once in the quiet minute. */
function SunTimer({ elapsedMs, timerState, size }: {
  elapsedMs: number;
  timerState: TimerState;
  size: number;
}) {
  const progress = quietMomentProgress(elapsedMs);
  const clock = formatQuietMomentClock(quietMomentRemainingSeconds(elapsedMs));
  const radius = 74;
  const circumference = 2 * Math.PI * radius;

  return (
    <View
      accessible
      accessibilityLabel={
        timerState === "complete"
          ? "Quiet moment complete"
          : `${clock} remaining in quiet moment`
      }
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <Svg width={size} height={size} viewBox="0 0 160 160" style={{ position: "absolute" }} accessibilityElementsHidden>
        <Circle cx="80" cy="80" r="77" fill={artworkBackdrop("#FFEFC9", "#362B47")} />
        <Circle cx="80" cy="80" r={radius} fill="none" strokeWidth="5"
          stroke={artworkBackdrop("#FFFFFF", "#574570")} />
        {progress > 0 && (
          <Circle cx="80" cy="80" r={radius} fill="none" strokeWidth="5" strokeLinecap="round"
            stroke={artworkColor(artworkBackdrop("#8D43B6", "#D5B1ED"))}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - progress)}
            transform="rotate(-90 80 80)" />
        )}
      </Svg>
      {timerState === "complete" ? (
        <Icon name="checkmark" size={size * 0.3} color={themeForeground(PURPLE)} />
      ) : (
        <Text maxFontSizeMultiplier={1.25} style={{
          fontFamily: "Lora_500Medium", fontSize: 46, lineHeight: 56, color: themeForeground(INK),
        }}>
          {clock}
        </Text>
      )}
    </View>
  );
}

export function WellnessScreen() {
  const navigation = useNavigation<WellnessNavigation>();
  const reducedMotion = useReducedMotionPreference();
  const { width, fontScale } = useWindowDimensions();
  // Page keeps its content column at 440 or less; the hills fill that column.
  const heroWidth = Math.min(width, 480);
  const sunSize = Math.round(184 * Math.max(1, Math.min(1.2, fontScale)));
  const sunTop = 26;
  const heroHeight = sunTop + sunSize + 112;
  // The sky reaches up behind the words so the glow fades out instead of being cut.
  const skyRise = 72;
  const fade = useRef(new Animated.Value(1)).current;

  const [timerState, setTimerState] = useState<TimerState>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  // Privacy boundary: reflection text intentionally remains component state only.
  const [reflection, setReflection] = useState("");
  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [faithVerse, setFaithVerse] = useState(() => faithVerseAt());

  useFocusEffect(
    useCallback(() => {
      let updateTimer: ReturnType<typeof setTimeout> | null = null;
      const refreshVerse = () => {
        if (updateTimer !== null) clearTimeout(updateTimer);
        const now = Date.now();
        setFaithVerse(faithVerseAt(now));
        updateTimer = setTimeout(refreshVerse, faithVerseNextUpdateMs(now) - now);
      };
      refreshVerse();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") refreshVerse();
      });
      // Browsers can suspend timers while a tab is hidden or a phone is asleep.
      const onVisible = () => {
        if (document.visibilityState === "visible") refreshVerse();
      };
      if (Platform.OS === "web" && typeof document !== "undefined") {
        document.addEventListener("visibilitychange", onVisible);
        window.addEventListener("focus", refreshVerse);
      }
      return () => {
        if (updateTimer !== null) clearTimeout(updateTimer);
        subscription.remove();
        if (Platform.OS === "web" && typeof document !== "undefined") {
          document.removeEventListener("visibilitychange", onVisible);
          window.removeEventListener("focus", refreshVerse);
        }
      };
    }, []),
  );

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const runningRef = useRef(false);

  const clearTimerResources = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    startedAtRef.current = null;
    runningRef.current = false;
  }, []);

  const endQuietMoment = useCallback(() => {
    clearTimerResources();
    setElapsedMs(0);
    setTimerState("idle");
  }, [clearTimerResources]);

  const startQuietMoment = useCallback(() => {
    if (runningRef.current) return;

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    const startedAt = Date.now();
    startedAtRef.current = startedAt;
    runningRef.current = true;
    setElapsedMs(0);
    setTimerState("running");

    const intervalMs = reducedMotion ? 500 : 100;
    intervalRef.current = setInterval(() => {
      const currentStart = startedAtRef.current;
      if (currentStart === null) return;

      const elapsed = quietMomentElapsedMs(currentStart, Date.now());
      setElapsedMs(elapsed);

      if (elapsed >= QUIET_MOMENT_MS) {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        startedAtRef.current = null;
        runningRef.current = false;
        setElapsedMs(QUIET_MOMENT_MS);
        setTimerState("complete");
      }
    }, intervalMs);
  }, [reducedMotion]);

  useEffect(() => {
    return () => clearTimerResources();
  }, [clearTimerResources]);

  useFocusEffect(
    useCallback(() => {
      return () => {
        clearTimerResources();
        setElapsedMs(0);
        setTimerState("idle");
        setReflection("");
        setReflectionOpen(false);
      };
    }, [clearTimerResources]),
  );

  // Words soften in when the moment begins or ends.
  useEffect(() => {
    if (reducedMotion) {
      fade.setValue(1);
      return;
    }
    fade.setValue(0);
    const animation = Animated.timing(fade, {
      toValue: 1,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start();
    return () => animation.stop();
  }, [fade, reducedMotion, timerState]);

  const running = timerState === "running";
  const message = MESSAGES[timerState];
  const buttonTitle = running ? "End" : timerState === "complete" ? "Begin again" : "Begin";

  return (
    <Page layout={{ side: 0, top: 10, bottom: 32, gap: 0, background: themeBackground(PAPER) }}>
      <View style={{ minHeight: 48, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 6 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
          style={({ pressed }) => ({
            width: 48, height: 48, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1,
          })}
        >
          <Icon name="chevron-back" size={26} color={themeForeground(PURPLE)} />
        </Pressable>
        <Text accessibilityRole="header" style={{
          flex: 1, fontFamily: "DMSans_600SemiBold", fontSize: 17, color: themeForeground(PURPLE),
        }}>
          Spiritual wellness
        </Text>
      </View>

      <Animated.View accessibilityLiveRegion="polite" style={{
        opacity: fade, zIndex: 1, minHeight: 132, paddingHorizontal: 24, paddingTop: 10,
        alignItems: "center", justifyContent: "center", gap: 8,
      }}>
        <Text accessibilityRole="header" style={{
          fontFamily: "Lora_500Medium", fontSize: 31, lineHeight: 39, letterSpacing: -0.6,
          color: themeForeground(INK), textAlign: "center",
        }}>
          {message.title}
        </Text>
        <Text style={{
          fontFamily: "DMSans_400Regular", fontSize: 16, lineHeight: 23,
          color: themeForeground(MUTED), textAlign: "center",
        }}>
          {message.body}
        </Text>
      </Animated.View>

      <View style={{ height: heroHeight, alignItems: "center", paddingTop: sunTop }}>
        <View style={{ position: "absolute", top: -skyRise, width: heroWidth, height: heroHeight + skyRise }}>
          <QuietHillsArt width={heroWidth} height={heroHeight + skyRise} page={PAPER}
            sunY={skyRise + sunTop + sunSize / 2} sunRadius={sunSize / 2} />
        </View>
        <SunTimer elapsedMs={elapsedMs} timerState={timerState} size={sunSize} />
      </View>

      <View style={{ paddingHorizontal: 24, paddingTop: 8, alignItems: "center" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={running ? "End quiet moment" : "Begin quiet moment"}
          onPress={() => (runningRef.current ? endQuietMoment() : startQuietMoment())}
          style={({ pressed }) => ({
            minHeight: 54, minWidth: 220, paddingHorizontal: 32, paddingVertical: 12, borderRadius: 27,
            alignItems: "center", justifyContent: "center",
            borderWidth: 1.5,
            borderColor: running ? artworkBackdrop("#CDB6DC", "#6F5A88") : "transparent",
            backgroundColor: running ? "transparent" : themeAction("#7B37A6"),
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text style={{
            fontFamily: "DMSans_600SemiBold", fontSize: 17,
            color: running ? themeForeground(PURPLE) : "#FFFFFF",
          }}>
            {buttonTitle}
          </Text>
        </Pressable>
      </View>

      {/* Everything else steps aside while the minute is running. */}
      {!running && (
        <View style={{ paddingHorizontal: 28, paddingTop: 30, alignItems: "center", gap: 6 }}>
          <Text style={{
            fontFamily: "Lora_500Medium", fontSize: 18, lineHeight: 27,
            color: themeForeground(INK), textAlign: "center",
          }}>
            {`“${faithVerse.text}”`}
          </Text>
          <Text accessibilityLabel={`${faithVerse.reference}, King James Version`} style={{
            fontFamily: "DMSans_500Medium", fontSize: 13.5, lineHeight: 20, color: themeForeground(MUTED),
          }}>
            {faithVerse.reference} (KJV)
          </Text>
        </View>
      )}

      {!running && (
        <View style={{ paddingHorizontal: 24, paddingTop: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: reflectionOpen }}
            onPress={() => setReflectionOpen((open) => !open)}
            style={({ pressed }) => ({
              minHeight: 48, paddingHorizontal: 16, flexDirection: "row", alignItems: "center",
              justifyContent: "center", alignSelf: "center", gap: 8, opacity: pressed ? 0.6 : 1,
            })}
          >
            <Icon name={reflectionOpen ? "chevron-up" : "create-outline"} size={19} color={themeForeground(PURPLE)} />
            <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15.5, color: themeForeground(PURPLE) }}>
              {reflectionOpen ? "Close reflection" : "Write a reflection"}
            </Text>
          </Pressable>

          {reflectionOpen && (
            <View style={{ gap: 10, paddingTop: 8 }}>
              <Text style={{
                fontFamily: "Lora_500Medium", fontSize: 18, lineHeight: 26, color: themeForeground(INK),
              }}>
                What is one thing you can set down today?
              </Text>
              <TextInput
                accessibilityLabel="Your reflection"
                accessibilityHint="Nothing you write is saved or sent. It clears when you leave this page."
                value={reflection}
                onChangeText={setReflection}
                multiline
                placeholder="Write here..."
                placeholderTextColor={themeForeground("#7F788E")}
                textAlignVertical="top"
                style={{
                  minHeight: 112, borderRadius: 18, borderWidth: 1,
                  borderColor: themeBorder("#D9CEE1"), backgroundColor: themeBackground("#FFFFFF"),
                  paddingHorizontal: 16, paddingVertical: 14,
                  fontFamily: "DMSans_400Regular", fontSize: 16, lineHeight: 23, color: themeForeground(INK),
                }}
              />
              <Text style={{
                fontFamily: "DMSans_400Regular", fontSize: 13.5, lineHeight: 20, color: themeForeground(MUTED),
              }}>
                Nothing you write is saved or sent. It clears when you leave this page.
              </Text>
            </View>
          )}
        </View>
      )}
    </Page>
  );
}
