import { AppState, Platform } from "react-native";
import { seasonalIconFor } from "./seasonalIcon";

/**
 * Keeps the Android launcher icon in step with the US calendar.
 *
 * The change is made as the person leaves the app, because some launchers
 * redraw the home screen when an icon changes and that must never interrupt
 * someone recording care. iPhone is left alone: iOS shows a system alert on
 * every icon change, so it should only happen when the person asks for it.
 */
export function startSeasonalIcon(): void {
  if (Platform.OS !== "android") return;
  AppState.addEventListener("change", (state) => {
    if (state === "background") void applySeasonalIcon();
  });
}

async function applySeasonalIcon(): Promise<void> {
  try {
    // Loaded here because Expo Go does not contain this native module.
    const icons = require("expo-alternate-app-icons") as typeof import("expo-alternate-app-icons");
    const wanted = seasonalIconFor(new Date());
    if (icons.getAppIconName() !== wanted) await icons.setAlternateAppIcon(wanted);
  } catch {
    // A decorative icon must never get in the way of the app itself.
  }
}
