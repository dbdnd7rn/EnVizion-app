import React, { useEffect, useSyncExternalStore } from "react";
import { Platform, View, useWindowDimensions } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";

let tint: string | null = null;
const listeners = new Set<() => void>();
const read = () => tint;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
function setTint(next: string | null) {
  if (tint === next) return;
  tint = next;
  listeners.forEach((listener) => listener());
}

/** Carries a screen's dark header color up behind the phone's clock while that screen is open. */
export function useStatusBarTint(color: string) {
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    setTint(color);
    return () => setTint(null);
  }, [color, focused]);
}

const installedOnIPhone = Platform.OS === "web" && typeof navigator !== "undefined" &&
  (navigator as { standalone?: boolean }).standalone === true;

/**
 * iOS 26 blurs the top of a Home Screen web app unless a fixed, opaque, full-width element sits at the
 * very top. That blur smeared the EnVizion AI title. The strip is taller than 10px, the least iOS reads
 * a color from, and shorter than the empty space above the header's buttons.
 */
export function StatusBarTint({ dark }: { dark: boolean }) {
  const color = useSyncExternalStore(subscribe, read, () => null);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const web = Platform.OS === "web";
  // Wider windows center the app in a column, where a full-width strip would not line up.
  const show = color && (web ? installedOnIPhone && width <= 480 : insets.top > 0);
  return <>
    <StatusBar style={dark || color ? "light" : "dark"} />
    {show ? <View pointerEvents="none" accessible={false} style={{
      position: (web ? "fixed" : "absolute") as "absolute", top: 0, left: 0, right: 0, zIndex: 10,
      height: web ? Math.max(12, insets.top) : insets.top, backgroundColor: color,
    }} /> : null}
  </>;
}
