import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import {
  checkBillingOverview, checkoutAllowedOn, parseBillingReturn,
  type BillingOverview, type BillingReturn,
} from "./billingHelpers";
import { supabase } from "./supabase";

async function invokeBilling<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("billing", { body });
  if (error) {
    const detail = await error.context?.clone?.().json().catch(() => null);
    throw new Error(detail?.error || "We could not reach payments. Check your connection and try again.");
  }
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}

export const canCheckoutHere = checkoutAllowedOn(
  Platform.OS,
  process.env.EXPO_PUBLIC_BILLING_NATIVE_CHECKOUT,
);

// Kept in memory only, and only ever handed back to the account it was loaded for.
let remembered: { userId: string; overview: BillingOverview } | null = null;
export function rememberedBilling(userId: string | undefined) {
  return remembered && remembered.userId === userId ? remembered.overview : null;
}

export async function loadBilling(sync = false) {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  const overview = checkBillingOverview(await invokeBilling<BillingOverview>({ action: "overview", sync }));
  if (userId) remembered = { userId, overview };
  return overview;
}

/** On the web this leaves the app for Stripe. On a phone it resolves once the browser closes. */
async function openStripe(url: string) {
  if (new URL(url).protocol !== "https:") throw new Error("The payment page could not be opened safely.");
  if (Platform.OS === "web") {
    (globalThis as any).location.assign(url);
    return;
  }
  await WebBrowser.openBrowserAsync(url);
}

export async function startCheckout(priceId: string) {
  const { url } = await invokeBilling<{ url: string }>({ action: "checkout", priceId });
  await openStripe(url);
}

export async function openPlanManager() {
  const { url } = await invokeBilling<{ url: string }>({ action: "portal" });
  await openStripe(url);
}

/** Called before account deletion so a deleted account can never be charged again. */
export function stopPlanRenewals() {
  return invokeBilling<{ stopped: number }>({ action: "stop_renewals" });
}

function readBillingReturn(): BillingReturn | null {
  if (Platform.OS !== "web") return null;
  const { location, history } = globalThis as any;
  const result = parseBillingReturn(location?.search ?? "");
  if (result) {
    // Clear the marker so a refresh or a saved bookmark does not repeat the message.
    const url = new URL(location.href);
    url.searchParams.delete("billing");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }
  return result;
}

let pendingReturn = readBillingReturn();
export function billingReturnPending() { return pendingReturn !== null; }
export function takeBillingReturn() {
  const result = pendingReturn;
  pendingReturn = null;
  return result;
}
