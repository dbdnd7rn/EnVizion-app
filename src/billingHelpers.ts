export type BillingPlan = {
  priceId: string;
  name: string;
  description: string;
  features: string[];
  amount: number;
  currency: string;
  interval: string | null;
  intervalCount: number;
  trialDays: number;
};
export type BillingSubscription = {
  priceId: string;
  name: string;
  status: string;
  amount: number | null;
  currency: string;
  interval: string | null;
  intervalCount: number;
  renewsAt: string | null;
  endsAt: string | null;
};
export type BillingPurchase = {
  priceId: string;
  name: string;
  amount: number;
  currency: string;
  purchasedAt: string;
};
export type BillingOverview = {
  enabled: boolean;
  testMode: boolean;
  plans: BillingPlan[];
  subscription: BillingSubscription | null;
  purchases: BillingPurchase[];
};
export type BillingReturn = "success" | "cancelled" | "managed";

/** Stripe amounts are in the currency's smallest unit, which is not always a hundredth. */
export function formatMoney(amount: number, currency: string) {
  const code = currency.toUpperCase();
  try {
    const digits = new Intl.NumberFormat("en-US", { style: "currency", currency: code })
      .resolvedOptions().maximumFractionDigits ?? 2;
    const value = amount / 10 ** digits;
    return new Intl.NumberFormat("en-US", {
      style: "currency", currency: code,
      minimumFractionDigits: Number.isInteger(value) ? 0 : digits,
      maximumFractionDigits: digits,
    }).format(value);
  } catch {
    return `${(amount / 100).toFixed(2)} ${code}`;
  }
}

export function intervalLabel(interval: string | null, count: number) {
  if (!interval) return "one-time payment";
  return count > 1 ? `every ${count} ${interval}s` : `per ${interval}`;
}

function day(value: string | null) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

/** The terms someone agrees to, shown beside the button before they leave for checkout. */
export function planTerms(plan: BillingPlan) {
  const price = formatMoney(plan.amount, plan.currency);
  if (!plan.interval) return `${price}, paid once. It does not renew.`;
  const repeat = plan.intervalCount > 1 ? `every ${plan.intervalCount} ${plan.interval}s` : `every ${plan.interval}`;
  const renewal = `${price} ${repeat}, renewing automatically until you cancel. You can cancel here at any time.`;
  return plan.trialDays
    ? `Free for ${plan.trialDays} ${plan.trialDays === 1 ? "day" : "days"}, then ${renewal}`
    : renewal;
}

export type SubscriptionSummary = {
  label: string;
  detail: string;
  tone: "good" | "attention";
};

export function subscriptionSummary(sub: BillingSubscription): SubscriptionSummary {
  const ends = day(sub.endsAt);
  const renews = day(sub.renewsAt);
  if (sub.status === "past_due" || sub.status === "unpaid") {
    return {
      label: "Payment needed",
      detail: "Your last payment did not go through. Update your payment method to keep your plan.",
      tone: "attention",
    };
  }
  if (sub.status === "paused") {
    return { label: "Paused", detail: "Your plan is paused. Open Manage plan to start it again.", tone: "attention" };
  }
  if (ends) {
    return { label: "Ending", detail: `Your plan ends on ${ends}. You will not be charged again.`, tone: "attention" };
  }
  const price = sub.amount === null ? "" : formatMoney(sub.amount, sub.currency);
  if (sub.status === "trialing") {
    return {
      label: "Free trial",
      detail: renews ? `Your trial ends on ${renews}. ${price ? `${price} is due then` : "Payment is due then"} unless you cancel.`
        : "Your free trial is active.",
      tone: "good",
    };
  }
  return { label: "Active", detail: renews ? `Renews on ${renews}.` : "Your plan is active.", tone: "good" };
}

// A partial or outdated service response must never be cached as a usable
// overview. The Profile and Plans screens both rely on these arrays.
export function checkBillingOverview(value: BillingOverview): BillingOverview {
  const validItem = (item: BillingPlan | BillingPurchase | BillingSubscription) =>
    !!item && typeof item.priceId === "string" && typeof item.name === "string" &&
    typeof item.currency === "string" && (item.amount === null || Number.isFinite(item.amount));
  if (!value || typeof value.enabled !== "boolean" || typeof value.testMode !== "boolean" ||
      !Array.isArray(value.purchases) || !value.purchases.every(validItem) ||
      !Array.isArray(value.plans) || !value.plans.every(plan =>
        validItem(plan) && Number.isFinite(plan.amount) && Array.isArray(plan.features) &&
        plan.features.every((item: unknown) => typeof item === "string")) ||
      (value.subscription != null && !validItem(value.subscription))) {
    throw new Error("Your plan details are incomplete. Please try again.");
  }
  return value;
}

/** The Profile entry's subtitle, or null while there is nothing to show and the entry stays hidden. */
export function planEntryLine(billing: BillingOverview | null, canCheckout: boolean) {
  if (!billing) return null;
  const current = billing.subscription?.name ?? billing.purchases[0]?.name;
  if (current) return `Your plan: ${current}.`;
  return billing.enabled && canCheckout && billing.plans.length ? "See plans and pay securely." : null;
}

export function parseBillingReturn(search: string): BillingReturn | null {
  const value = new URLSearchParams(search).get("billing");
  return value === "success" || value === "cancelled" || value === "managed" ? value : null;
}

/**
 * Apple and Google have their own rules for selling digital plans inside installed apps, so
 * checkout is web-only unless a store build is deliberately enabled, for example "android".
 */
export function checkoutAllowedOn(platform: string, enabledStores: string | undefined) {
  if (platform === "web") return true;
  return (enabledStores ?? "").split(",").some((item) => item.trim() === platform);
}
