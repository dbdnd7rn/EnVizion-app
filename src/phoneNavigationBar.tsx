import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, Platform } from "react-native";
import { useNavigationContainerRef } from "@react-navigation/native";
import { NavigationBar } from "expo-navigation-bar";
import type { RootStack } from "./navigation";
import { hidesPhoneNavigation } from "./phoneNavigation";

let openRoute: string | null = null;
const listeners = new Set<() => void>();
const read = () => openRoute;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
function setOpenRoute(next: string | null) {
  if (openRoute === next) return;
  openRoute = next;
  listeners.forEach((listener) => listener());
}

/** Spread on a NavigationContainer so the phone's bar follows the page that is open. */
export function usePhoneNavigationRoute() {
  const ref = useNavigationContainerRef<RootStack>();
  const follow = useCallback(() => setOpenRoute(ref.getCurrentRoute()?.name ?? null), [ref]);
  useEffect(() => () => setOpenRoute(null), []);
  return { ref, onReady: follow, onStateChange: follow };
}

function useScreenReader() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    let active = true;
    AccessibilityInfo.isScreenReaderEnabled().then((value) => { if (active) setOn(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("screenReaderChanged", setOn);
    return () => { active = false; subscription.remove(); };
  }, []);
  return on;
}

/** Android's Back, Home and Recents bar. Where it stays, it takes the page's color. Does nothing on iPhone or the web. */
export function PhoneNavigationBar({ dark }: { dark: boolean }) {
  const route = useSyncExternalStore(subscribe, read, () => null);
  const screenReader = useScreenReader();
  return <NavigationBar hidden={hidesPhoneNavigation(route, screenReader)} style={dark ? "light" : "dark"} />;
}
