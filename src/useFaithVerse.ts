import { useCallback, useState } from "react";
import { AppState, Platform } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { faithVerseAt, faithVerseNextUpdateMs } from "./spiritualWellnessHelpers";

/** The verse for now. It changes on time while the page is open and after the app has been away. */
export function useFaithVerse() {
  const [verse, setVerse] = useState(() => faithVerseAt());

  useFocusEffect(
    useCallback(() => {
      let updateTimer: ReturnType<typeof setTimeout> | null = null;
      const refreshVerse = () => {
        if (updateTimer !== null) clearTimeout(updateTimer);
        const now = Date.now();
        setVerse(faithVerseAt(now));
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

  return verse;
}
