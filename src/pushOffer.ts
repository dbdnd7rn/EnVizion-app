import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { registerNativePush } from "./nativePush";
import { saveNotificationPreferences, type NotificationPreferences } from "./notificationPreferences";

const offeredKey = (userId: string) => `envizion.push-offered.v1.${userId}`;

/** Remembers that this person has chosen, so the app never asks again by itself. */
export async function rememberPushChoice(userId: string) {
  await AsyncStorage.setItem(offeredKey(userId), "1").catch(() => {});
}

/**
 * Keeps this phone registered, and asks once per person for permission to show
 * notifications. Someone who says no, or turns them off in Settings, is not asked again.
 */
export async function setUpPhoneNotifications(userId: string, preferences: NotificationPreferences) {
  if (Platform.OS === "web") return;
  if (preferences.pushEnabled) {
    await registerNativePush(false);
    return;
  }
  if (await AsyncStorage.getItem(offeredKey(userId))) return;
  const result = await registerNativePush(true);
  if (result.status === "enabled") {
    await saveNotificationPreferences({ ...preferences, pushEnabled: true });
  }
  // A build or connection that could not register tries again next time.
  if (result.status === "enabled" || result.status === "denied") await rememberPushChoice(userId);
}
