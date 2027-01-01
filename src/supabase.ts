import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { AppState, Platform } from "react-native";
import "./urlPolyfill";
import { inPortal, portalStorage } from "./portalEntry";
import { secureStoreKey } from "./secureStoreKey";
import { shareUserChecks } from "./sharedUserCheck";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const publishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

const nativeStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(secureStoreKey(key)),
  setItem: (key: string, value: string) =>
    SecureStore.setItemAsync(secureStoreKey(key), value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED,
    }),
  removeItem: (key: string) =>
    SecureStore.deleteItemAsync(secureStoreKey(key)),
};

const webStorage = {
  getItem: (key: string) => AsyncStorage.getItem(key),
  setItem: (key: string, value: string) => AsyncStorage.setItem(key, value),
  removeItem: (key: string) => AsyncStorage.removeItem(key),
};

export const supabase = createClient(url, publishableKey, {
  auth: {
    storage: inPortal ? portalStorage : Platform.OS === "web" ? webStorage : nativeStorage,
    ...(inPortal ? { storageKey: "envizion-vac-portal" } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === "web",
  },
});

// Almost every loader asks the server who is signed in before it reads anything.
// Let requests made together, or moments apart, share one answer. Row level
// security still checks the account on every read and write.
const { auth } = supabase;
const verifyUser = auth.getUser.bind(auth);
const userChecks = shareUserChecks(verifyUser);
auth.getUser = async (jwt) => {
  if (jwt) return verifyUser(jwt);
  const { data } = await auth.getSession();
  return userChecks.check(data.session?.access_token);
};
// Coming back to the app, or any change to the account, must be checked afresh.
AppState.addEventListener("change", userChecks.forget);
auth.onAuthStateChange((event) => {
  if (event !== "INITIAL_SESSION") userChecks.forget();
});
