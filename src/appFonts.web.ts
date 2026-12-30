import * as Font from "expo-font";

// The same fonts as appFonts.ts with every character kept, compressed as WOFF2
// so the first screen needs about a third of the download.
export const DMSans_400Regular = require("./assets/fonts/DMSans_400Regular.woff2");
export const DMSans_500Medium = require("./assets/fonts/DMSans_500Medium.woff2");
export const DMSans_600SemiBold = require("./assets/fonts/DMSans_600SemiBold.woff2");
export const DMSans_700Bold = require("./assets/fonts/DMSans_700Bold.woff2");
export const Lora_500Medium = require("./assets/fonts/Lora_500Medium.woff2");
export const Lora_600SemiBold = require("./assets/fonts/Lora_600SemiBold.woff2");

/** Registers the small icon font under the name Ionicons looks for, before any icon asks for the large one. */
export function loadIconFont() {
  void Font.loadAsync({ ionicons: require("./assets/fonts/Ionicons.woff2") }).catch(() => {});
}
