// Payment-plan rules shared by the app endpoint and the Stripe webhook.
// Plans live in the Stripe dashboard: any active price whose product has the
// metadata app=envizion-life is offered. Names, prices, features and trials can
// therefore be changed there without an app release.
export const PLAN_APP_TAG = "envizion-life";

export type Interval = "day" | "week" | "month" | "year";
export type Plan = {
  priceId: string;
  name: string;
  description: string;
  features: string[];
  amount: number;
  currency: string;
  interval: Interval | null;
  intervalCount: number;
  trialDays: number;
};
export type SubscriptionRow = {
  id: string;
  user_id: string;
  livemode: boolean;
  status: string;
  price_id: string;
  plan_name: string;
  amount: number | null;
  currency: string;
  billing_interval: string | null;
  interval_count: number;
  current_period_end: string | null;
  ends_at: string | null;
  started_at: string;
};
export type PurchaseRow = {
  id: string;
  user_id: string;
  livemode: boolean;
  status: "paid" | "refunded";
  price_id: string;
  plan_name: string;
  amount: number;
  currency: string;
  purchased_at: string;
};

export interface BillingStore {
  customerFor(userId: string, livemode: boolean): Promise<string | null>;
  userForCustomer(customerId: string, livemode: boolean): Promise<string | null>;
  saveCustomer(userId: string, livemode: boolean, customerId: string): Promise<void>;
  saveSubscriptions(rows: SubscriptionRow[]): Promise<void>;
  savePurchases(rows: PurchaseRow[]): Promise<void>;
  subscriptions(userId: string, livemode: boolean): Promise<SubscriptionRow[]>;
  purchases(userId: string, livemode: boolean): Promise<PurchaseRow[]>;
}

// The slice of the Stripe SDK used here, so the rules can be tested without a network.
// deno-lint-ignore no-explicit-any
type Call = (...args: any[]) => Promise<any>;
export interface StripeApi {
  prices: { list: Call };
  customers: { create: Call; retrieve: Call };
  subscriptions: { list: Call; update: Call; cancel: Call };
  checkout: { sessions: { create: Call; list: Call; expire: Call } };
  billingPortal: { sessions: { create: Call } };
}

const text = (value: unknown, size: number) =>
  typeof value === "string" ? value.trim().slice(0, size) : "";
const iso = (seconds: unknown) =>
  typeof seconds === "number" ? new Date(seconds * 1000).toISOString() : null;

export const isLiveKey = (key: string) => /^(sk|rk)_live_/.test(key);
export const isStripeKey = (key: string) => /^(sk|rk)_(live|test)_/.test(key);

/** With a test key, plans are shown only to named testers. Everyone else sees no billing at all. */
export function billingEnabledFor(key: string, testEmails: string, email: string) {
  if (!isStripeKey(key)) return false;
  if (isLiveKey(key)) return true;
  const address = email.trim().toLowerCase();
  return Boolean(address) &&
    testEmails.split(",").some((item) => item.trim().toLowerCase() === address);
}

const INTERVALS = new Set(["day", "week", "month", "year"]);

// deno-lint-ignore no-explicit-any
export function planFromPrice(price: any): Plan | null {
  const product = price?.product;
  if (!product || typeof product !== "object" || product.deleted || !product.active) return null;
  if (!price.active || product.metadata?.app !== PLAN_APP_TAG) return null;
  // Tiered, metered and customer-chosen prices cannot be shown as one honest amount.
  if (!Number.isInteger(price.unit_amount) || price.unit_amount <= 0) return null;
  const recurring = price.recurring ?? null;
  if (recurring && (recurring.usage_type === "metered" || !INTERVALS.has(recurring.interval))) return null;
  const trial = Number(product.metadata?.trial_days ?? 0);
  return {
    priceId: String(price.id),
    name: text(product.name, 80) || "Plan",
    description: text(product.description, 300),
    features: (Array.isArray(product.marketing_features) ? product.marketing_features : [])
      .map((feature: { name?: unknown }) => text(feature?.name, 120)).filter(Boolean).slice(0, 15),
    amount: price.unit_amount,
    currency: String(price.currency),
    interval: recurring ? recurring.interval : null,
    intervalCount: recurring ? Number(recurring.interval_count) || 1 : 1,
    trialDays: recurring && Number.isInteger(trial) && trial > 0 && trial <= 90 ? trial : 0,
  };
}

const daysIn: Record<Interval, number> = { day: 1, week: 7, month: 30, year: 365 };
const term = (plan: Plan) => plan.interval ? daysIn[plan.interval] * plan.intervalCount : Infinity;

export async function listPlans(stripe: StripeApi): Promise<Plan[]> {
  const plans: Plan[] = [];
  let startingAfter: string | undefined;
  for (let page = 0; page < 5; page += 1) {
    const result = await stripe.prices.list({
      active: true, limit: 100, expand: ["data.product"],
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    });
    for (const price of result.data) {
      const plan = planFromPrice(price);
      if (plan) plans.push(plan);
    }
    if (!result.has_more || !result.data.length) break;
    startingAfter = result.data[result.data.length - 1].id;
  }
  return plans.sort((a, b) => term(a) - term(b) || a.amount - b.amount);
}

// deno-lint-ignore no-explicit-any
export function subscriptionRow(sub: any, userId: string): SubscriptionRow | null {
  const item = sub?.items?.data?.[0];
  if (!item?.price) return null;
  const periodEnd = iso(item.current_period_end);
  return {
    id: String(sub.id),
    user_id: userId,
    livemode: Boolean(sub.livemode),
    status: String(sub.status),
    price_id: String(item.price.id),
    plan_name: text(sub.metadata?.plan_name, 80),
    amount: Number.isInteger(item.price.unit_amount) ? item.price.unit_amount : null,
    currency: String(item.price.currency ?? "usd"),
    billing_interval: item.price.recurring?.interval ?? null,
    interval_count: Number(item.price.recurring?.interval_count) || 1,
    current_period_end: periodEnd,
    // Stripe records a scheduled end either as a date or as "at period end".
    ends_at: iso(sub.ended_at) ?? iso(sub.cancel_at) ?? (sub.cancel_at_period_end ? periodEnd : null),
    started_at: iso(sub.created) ?? new Date(0).toISOString(),
  };
}

// deno-lint-ignore no-explicit-any
export function purchaseRow(session: any, userId: string): PurchaseRow | null {
  if (session?.mode !== "payment" || session.status !== "complete") return null;
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") return null;
  const priceId = text(session.metadata?.price_id, 100);
  if (!priceId) return null;
  const refunded = session.payment_intent?.latest_charge?.refunded === true;
  return {
    id: String(session.id),
    user_id: userId,
    livemode: Boolean(session.livemode),
    status: refunded ? "refunded" : "paid",
    price_id: priceId,
    plan_name: text(session.metadata?.plan_name, 80),
    amount: Number(session.amount_total) || 0,
    currency: String(session.currency ?? "usd"),
    purchased_at: iso(session.created) ?? new Date(0).toISOString(),
  };
}

/**
 * Copies a customer's current state from Stripe. Webhooks arrive late, twice and out of
 * order, so an event is only a prompt to re-read Stripe; its contents are never trusted as latest.
 */
export async function syncCustomer(
  stripe: StripeApi, store: BillingStore, customerId: string, userId: string,
) {
  const [subs, sessions] = await Promise.all([
    stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 }),
    stripe.checkout.sessions.list({
      customer: customerId, status: "complete", limit: 100,
      expand: ["data.payment_intent.latest_charge"],
    }),
  ]);
  const subscriptionRows = subs.data
    .map((sub: unknown) => subscriptionRow(sub, userId)).filter(Boolean) as SubscriptionRow[];
  const purchaseRows = sessions.data
    .map((session: unknown) => purchaseRow(session, userId)).filter(Boolean) as PurchaseRow[];
  if (subscriptionRows.length) await store.saveSubscriptions(subscriptionRows);
  if (purchaseRows.length) await store.savePurchases(purchaseRows);
}

/** Statuses that still bill or can still recover, so a second subscription must not be started. */
export const OPEN_STATUSES = new Set(["active", "trialing", "past_due", "unpaid", "paused"]);
const statusRank = ["active", "trialing", "past_due", "unpaid", "paused"];

export function currentSubscription(rows: SubscriptionRow[]): SubscriptionRow | null {
  return rows.filter((row) => OPEN_STATUSES.has(row.status)).sort((a, b) =>
    statusRank.indexOf(a.status) - statusRank.indexOf(b.status) ||
    b.started_at.localeCompare(a.started_at))[0] ?? null;
}

/** Events that can change what someone has paid for. */
export const WEBHOOK_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "charge.refunded",
]);

export async function handleStripeEvent(
  // deno-lint-ignore no-explicit-any
  event: any, stripe: StripeApi, store: BillingStore, livemode: boolean,
): Promise<"synced" | "ignored"> {
  if (!WEBHOOK_EVENTS.has(event?.type) || Boolean(event.livemode) !== livemode) return "ignored";
  const customer = event.data?.object?.customer;
  const customerId = typeof customer === "string" ? customer : customer?.id;
  if (!customerId) return "ignored";
  // Unknown customers belong to something else in the same Stripe account, or a deleted app account.
  const userId = await store.userForCustomer(customerId, livemode);
  if (!userId) return "ignored";
  await syncCustomer(stripe, store, customerId, userId);
  return "synced";
}
