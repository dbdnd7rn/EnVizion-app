import { Platform } from "react-native";
import { PORTAL_ORIGIN, readPortalHash } from "./portalEntryHelpers";

// VAC's client portal shows the staff workspace in a frame and signs the person
// in with a one-time code. See supabase/functions/vac-portal.
const inBrowser = Platform.OS === "web" && typeof window !== "undefined";
const portalOrigin = process.env.EXPO_PUBLIC_VAC_PORTAL_ORIGIN ?? PORTAL_ORIGIN;
const entry = inBrowser
  ? readPortalHash(window.location.hash, window.parent !== window)
  : { active: false, token: null };

// Take the code out of the address before anything else can read it.
if (entry.token) window.history.replaceState(null, "", window.location.pathname + "#vac-portal");

export const inPortal = entry.active;

export function takePortalToken() {
  const { token } = entry;
  entry.token = null;
  return token;
}

/** closed: signed out, go back to the portal. expired: send a fresh sign-in. */
export function tellPortal(message: "closed" | "expired") {
  if (inPortal) window.parent.postMessage(`vac-portal:${message}`, portalOrigin);
}

// Kept in memory only, so a shared computer never stores this sign-in and it
// can't replace the account someone uses in the normal app.
const memory = new Map<string, string>();
export const portalStorage = {
  getItem: async (key: string) => memory.get(key) ?? null,
  setItem: async (key: string, value: string) => { memory.set(key, value); },
  removeItem: async (key: string) => { memory.delete(key); },
};
