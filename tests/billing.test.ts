import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  billingEnabledFor, handleStripeEvent, planFromPrice, subscriptionRow,
  type BillingStore, type PurchaseRow, type SubscriptionRow,
} from "../supabase/functions/_shared/billingCore.ts";
import { createBillingHandler } from "../supabase/functions/billing/handler.ts";
import {
  checkBillingOverview, checkoutAllowedOn, formatMoney, parseBillingReturn, planEntryLine, planTerms, subscriptionSummary,
} from "../src/billingHelpers.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const ANA = { id: "11111111-1111-4111-8111-111111111111", email: "ana@example.com" };
const BEN = { id: "22222222-2222-4222-8222-222222222222", email: "ben@example.com" };

const price = (id: string, over: any = {}, product: any = {}) => ({
  id, active: true, unit_amount: 1999, currency: "usd",
  recurring: { interval: "month", interval_count: 1, usage_type: "licensed" },
  product: {
    active: true, name: "Care Plus", description: "More help", metadata: { app: "envizion-life" },
    marketing_features: [{ name: "Coaching" }], ...product,
  }, ...over,
});
const stripeSub = (id: string, customer: string, over: any = {}) => ({
  id, customer, livemode: true, status: "active", created: 1_790_000_000,
  cancel_at: null, cancel_at_period_end: false, ended_at: null, metadata: { plan_name: "Care Plus" },
  items: { data: [{ current_period_end: 1_800_000_000, price: price("price_month") }] }, ...over,
});
const paidSession = (id: string, customer: string, over: any = {}) => ({
  id, customer, livemode: true, mode: "payment", status: "complete", payment_status: "paid",
  amount_total: 9900, currency: "usd", created: 1_790_000_000,
  metadata: { price_id: "price_once", plan_name: "Lifetime" },
  payment_intent: { latest_charge: { refunded: false } }, ...over,
});

function world(options: { key?: string; testEmails?: string; prices?: any[] } = {}) {
  const prices = options.prices ?? [price("price_month"), price("price_once", { recurring: null, unit_amount: 9900 }, { name: "Lifetime" })];
  const state = {
    subs: [] as any[], sessions: [] as any[], customers: [] as any[], deleted: new Set<string>(),
    created: [] as any[], expired: [] as string[], updates: [] as any[], cancelled: [] as string[], portals: [] as any[],
  };
  const stripe: any = {
    prices: { list: async () => ({ data: prices, has_more: false }) },
    customers: {
      create: async (params: any, opts: any) => {
        const existing = state.customers.find((c) => c.key === opts.idempotencyKey);
        if (existing) return existing;
        const customer = { id: `cus_${state.customers.length + 1}`, key: opts.idempotencyKey, params };
        state.customers.push(customer);
        return customer;
      },
      retrieve: async (id: string) => ({ id, deleted: state.deleted.has(id) }),
    },
    subscriptions: {
      list: async (p: any) => ({ data: state.subs.filter((s) => s.customer === p.customer && (p.status === "all" || s.status !== "canceled")) }),
      update: async (id: string, params: any) => { state.updates.push([id, params]); Object.assign(state.subs.find((s) => s.id === id), params); },
      cancel: async (id: string) => { state.cancelled.push(id); state.subs.find((s) => s.id === id).status = "canceled"; },
    },
    checkout: { sessions: {
      create: async (params: any) => { state.created.push(params); return { id: "cs_new", url: "https://checkout.stripe.com/c/pay" }; },
      list: async (p: any) => ({ data: state.sessions.filter((s) => s.customer === p.customer && s.status === p.status) }),
      expire: async (id: string) => { state.expired.push(id); },
    } },
    billingPortal: { sessions: { create: async (params: any) => { state.portals.push(params); return { url: "https://billing.stripe.com/p" }; } } },
  };
  const customers = new Map<string, string>();
  const subs = new Map<string, SubscriptionRow>();
  const purchases = new Map<string, PurchaseRow>();
  const store: BillingStore = {
    customerFor: async (user, live) => customers.get(`${user}|${live}`) ?? null,
    userForCustomer: async (id, live) => [...customers].find(([key, value]) => value === id && key.endsWith(`|${live}`))?.[0].split("|")[0] ?? null,
    saveCustomer: async (user, live, id) => { customers.set(`${user}|${live}`, id); },
    saveSubscriptions: async (rows) => { for (const row of rows) subs.set(row.id, row); },
    savePurchases: async (rows) => { for (const row of rows) purchases.set(row.id, row); },
    subscriptions: async (user, live) => [...subs.values()].filter((r) => r.user_id === user && r.livemode === live),
    purchases: async (user, live) => [...purchases.values()].filter((r) => r.user_id === user && r.livemode === live),
  };
  const handler = createBillingHandler({
    stripeKey: options.key ?? "sk_live_example", testEmails: options.testEmails ?? "",
    returnUrl: "https://app.example/", stripe: () => stripe, store: () => store,
    authenticate: async (token) => ({ ana: ANA, ben: BEN } as any)[token] ?? null,
  });
  const call = async (token: string | null, body: unknown) => {
    const res = await handler(new Request("https://fn.example/billing", {
      method: "POST", body: JSON.stringify(body), headers: token ? { Authorization: `Bearer ${token}` } : {},
    }));
    return { status: res.status, data: await res.json() as any };
  };
  return { state, stripe, store, customers, subs, purchases, call };
}

test("only honest, tagged and active prices are offered as plans", () => {
  assert.deepEqual(planFromPrice(price("p")), {
    priceId: "p", name: "Care Plus", description: "More help", features: ["Coaching"],
    amount: 1999, currency: "usd", interval: "month", intervalCount: 1, trialDays: 0,
  });
  assert.equal(planFromPrice(price("p", {}, { metadata: {} })), null);
  assert.equal(planFromPrice(price("p", {}, { active: false })), null);
  assert.equal(planFromPrice(price("p", { active: false })), null);
  assert.equal(planFromPrice(price("p", { unit_amount: null })), null);
  assert.equal(planFromPrice(price("p", { recurring: { interval: "month", usage_type: "metered" } })), null);
  assert.equal(planFromPrice(price("p", {}, { metadata: { app: "envizion-life", trial_days: "7" } }))?.trialDays, 7);
  assert.equal(planFromPrice(price("p", {}, { metadata: { app: "envizion-life", trial_days: "lots" } }))?.trialDays, 0);
});

test("a test key shows billing to named testers only", async () => {
  assert.equal(billingEnabledFor("", "ana@example.com", "ana@example.com"), false);
  assert.equal(billingEnabledFor("pk_live_public", "", "ana@example.com"), false);
  assert.equal(billingEnabledFor("sk_test_x", "", ""), false);
  assert.equal(billingEnabledFor("rk_live_x", "", "anyone@example.com"), true);
  const w = world({ key: "sk_test_x", testEmails: " Ana@Example.com , other@example.com" });
  assert.equal((await w.call("ana", { action: "overview" })).data.testMode, true);
  const hidden = (await w.call("ben", { action: "overview" })).data;
  assert.equal(hidden.enabled, false);
  assert.deepEqual(hidden.plans, []);
  assert.equal((await w.call("ben", { action: "checkout", priceId: "price_month" })).status, 403);
  assert.equal(w.state.created.length, 0);
});

test("billing requires a signed-in account", async () => {
  const w = world();
  assert.equal((await w.call(null, { action: "overview" })).status, 401);
  assert.equal((await w.call("stranger", { action: "checkout", priceId: "price_month" })).status, 401);
});

test("checkout uses the server's price and sends Stripe no care information", async () => {
  const w = world();
  const result = await w.call("ana", {
    action: "checkout", priceId: "price_month", amount: 1, success_url: "https://evil.example", userId: BEN.id,
  });
  assert.equal(result.data.url, "https://checkout.stripe.com/c/pay");
  const [params] = w.state.created;
  assert.equal(params.mode, "subscription");
  assert.deepEqual(params.line_items, [{ price: "price_month", quantity: 1 }]);
  assert.equal(params.client_reference_id, ANA.id);
  assert.equal(params.success_url, "https://app.example/?billing=success");
  assert.equal(params.cancel_url, "https://app.example/?billing=cancelled");
  assert.deepEqual(w.state.customers[0].params, { email: ANA.email, metadata: { envizion_user_id: ANA.id } });
  assert.equal((await w.call("ana", { action: "checkout", priceId: "price_unlisted" })).status, 404);
  await w.call("ana", { action: "checkout", priceId: "price_once" });
  assert.equal(w.state.created[1].mode, "payment");
  assert.equal(w.state.customers.length, 1);
});

test("nobody can be charged twice for the same thing", async () => {
  const w = world();
  await w.store.saveCustomer(ANA.id, true, "cus_ana");
  // Paid in Stripe, but the webhook has not arrived yet.
  w.state.subs.push(stripeSub("sub_1", "cus_ana"));
  w.state.sessions.push(paidSession("cs_1", "cus_ana"));
  assert.equal((await w.call("ana", { action: "checkout", priceId: "price_month" })).status, 409);
  assert.equal((await w.call("ana", { action: "checkout", priceId: "price_once" })).status, 409);
  assert.equal(w.state.created.length, 0);
  for (const status of ["past_due", "unpaid", "trialing", "paused"]) {
    w.state.subs[0].status = status;
    assert.equal((await w.call("ana", { action: "checkout", priceId: "price_month" })).status, 409, status);
  }
  w.state.subs[0].status = "canceled";
  assert.equal((await w.call("ana", { action: "checkout", priceId: "price_month" })).status, 200);
});

test("an abandoned checkout is closed before a new one opens", async () => {
  const w = world();
  await w.store.saveCustomer(ANA.id, true, "cus_ana");
  w.state.sessions.push({ id: "cs_old", customer: "cus_ana", status: "open" });
  await w.call("ana", { action: "checkout", priceId: "price_month" });
  assert.deepEqual(w.state.expired, ["cs_old"]);
});

test("the free trial is offered once per account", async () => {
  const w = world({ prices: [price("price_month", {}, { metadata: { app: "envizion-life", trial_days: "14" } })] });
  assert.equal((await w.call("ana", { action: "overview" })).data.plans[0].trialDays, 14);
  await w.call("ana", { action: "checkout", priceId: "price_month" });
  assert.equal(w.state.created[0].subscription_data.trial_period_days, 14);
  w.state.subs.push(stripeSub("sub_old", "cus_1", { status: "canceled" }));
  assert.equal((await w.call("ana", { action: "overview", sync: true })).data.plans[0].trialDays, 0);
  await w.call("ana", { action: "checkout", priceId: "price_month" });
  assert.equal("trial_period_days" in w.state.created[1].subscription_data, false);
});

test("a customer removed in Stripe is replaced instead of blocking checkout", async () => {
  const w = world();
  await w.call("ana", { action: "checkout", priceId: "price_month" });
  w.state.deleted.add("cus_1");
  assert.equal((await w.call("ana", { action: "checkout", priceId: "price_month" })).status, 200);
  assert.equal(w.customers.get(`${ANA.id}|true`), "cus_2");
});

test("accounts only ever see and manage their own plan", async () => {
  const w = world();
  await w.store.saveCustomer(ANA.id, true, "cus_ana");
  w.state.subs.push(stripeSub("sub_1", "cus_ana"));
  const ana = (await w.call("ana", { action: "overview", sync: true })).data;
  assert.equal(ana.subscription.name, "Care Plus");
  assert.equal(ana.subscription.status, "active");
  assert.equal((await w.call("ben", { action: "overview", sync: true })).data.subscription, null);
  assert.equal((await w.call("ben", { action: "portal", customer: "cus_ana" })).status, 404);
  await w.call("ana", { action: "portal" });
  assert.equal(w.state.portals[0].customer, "cus_ana");
});

test("late, repeated and out-of-order webhooks always end at Stripe's current state", async () => {
  const w = world();
  await w.store.saveCustomer(ANA.id, true, "cus_ana");
  w.state.subs.push(stripeSub("sub_1", "cus_ana", { status: "canceled" }));
  const stale = { type: "customer.subscription.created", livemode: true, data: { object: stripeSub("sub_1", "cus_ana") } };
  assert.equal(await handleStripeEvent(stale, w.stripe, w.store, true), "synced");
  assert.equal(await handleStripeEvent(stale, w.stripe, w.store, true), "synced");
  assert.equal(w.subs.get("sub_1")?.status, "canceled");
  assert.equal(w.subs.size, 1);
});

test("webhooks ignore other modes, other events and unknown customers", async () => {
  const w = world();
  await w.store.saveCustomer(ANA.id, true, "cus_ana");
  const event = (over: any) => ({ type: "customer.subscription.updated", livemode: true, data: { object: { customer: "cus_ana" } }, ...over });
  assert.equal(await handleStripeEvent(event({ livemode: false }), w.stripe, w.store, true), "ignored");
  assert.equal(await handleStripeEvent(event({ type: "payout.paid" }), w.stripe, w.store, true), "ignored");
  assert.equal(await handleStripeEvent(event({ data: { object: { customer: "cus_other" } } }), w.stripe, w.store, true), "ignored");
  assert.equal(await handleStripeEvent(event({ data: { object: { customer: null } } }), w.stripe, w.store, true), "ignored");
});

test("a refunded one-time plan stops counting as paid, and unpaid sessions never count", async () => {
  const w = world();
  await w.store.saveCustomer(ANA.id, true, "cus_ana");
  w.state.sessions.push(paidSession("cs_1", "cus_ana"), paidSession("cs_2", "cus_ana", { payment_status: "unpaid" }));
  assert.equal((await w.call("ana", { action: "overview", sync: true })).data.purchases.length, 1);
  w.state.sessions[0].payment_intent.latest_charge.refunded = true;
  await handleStripeEvent({ type: "charge.refunded", livemode: true, data: { object: { customer: "cus_ana" } } }, w.stripe, w.store, true);
  assert.equal((await w.call("ana", { action: "overview" })).data.purchases.length, 0);
});

test("deleting an account stops every future charge and keeps time already paid for", async () => {
  const w = world();
  await w.store.saveCustomer(ANA.id, true, "cus_ana");
  w.state.subs.push(stripeSub("sub_paid", "cus_ana"), stripeSub("sub_failed", "cus_ana", { status: "past_due" }));
  assert.equal((await w.call("ana", { action: "stop_renewals" })).data.stopped, 2);
  assert.deepEqual(w.state.updates, [["sub_paid", { cancel_at_period_end: true }]]);
  assert.deepEqual(w.state.cancelled, ["sub_failed"]);
  // Accounts without a plan, and a server without Stripe, must still be deletable.
  assert.deepEqual(await w.call("ben", { action: "stop_renewals" }), { status: 200, data: { stopped: 0 } });
  assert.deepEqual(await world({ key: "" }).call("ana", { action: "stop_renewals" }), { status: 200, data: { stopped: 0 } });
  const client = read("../src/accountData.ts");
  const body = client.slice(client.indexOf("export async function deleteOwnAccount"));
  assert.ok(body.indexOf("signInWithPassword") < body.indexOf("stopPlanRenewals"));
  assert.ok(body.indexOf("stopPlanRenewals") < body.indexOf('action: "delete_account"'));
});

test("a Stripe outage gives a calm message without internal details", async () => {
  const w = world();
  w.stripe.prices.list = async () => { throw Object.assign(new Error("Invalid API Key sk_live_secret"), { type: "StripeAuthenticationError" }); };
  const logged: unknown[] = [];
  const original = console.error;
  console.error = (...args) => { logged.push(...args); };
  try {
    const result = await w.call("ana", { action: "overview" });
    assert.equal(result.status, 502);
    assert.doesNotMatch(JSON.stringify(result.data) + JSON.stringify(logged), /sk_live/);
  } finally { console.error = original; }
});

test("a scheduled end is recognised however Stripe records it", () => {
  const end = new Date(1_800_000_000 * 1000).toISOString();
  assert.equal(subscriptionRow(stripeSub("s", "c"), ANA.id)?.ends_at, null);
  assert.equal(subscriptionRow(stripeSub("s", "c", { cancel_at_period_end: true }), ANA.id)?.ends_at, end);
  assert.equal(subscriptionRow(stripeSub("s", "c", { cancel_at: 1_800_000_000 }), ANA.id)?.ends_at, end);
});

test("prices and renewal terms are stated plainly before checkout", () => {
  assert.equal(formatMoney(1999, "usd"), "$19.99");
  assert.equal(formatMoney(2000, "usd"), "$20");
  assert.equal(formatMoney(500, "jpy"), "¥500");
  const plan = planFromPrice(price("p"))!;
  assert.match(planTerms(plan), /^\$19\.99 every month, renewing automatically until you cancel/);
  assert.match(planTerms({ ...plan, trialDays: 7 }), /^Free for 7 days, then \$19\.99 every month/);
  assert.match(planTerms({ ...plan, interval: null }), /paid once\. It does not renew/);
});

test("plan status wording matches what will be charged", () => {
  const sub = { priceId: "p", name: "Care Plus", status: "active", amount: 1999, currency: "usd", interval: "month", intervalCount: 1, renewsAt: "2027-01-15T12:00:00Z", endsAt: null };
  assert.equal(subscriptionSummary(sub).detail, "Renews on January 15, 2027.");
  assert.match(subscriptionSummary({ ...sub, endsAt: sub.renewsAt }).detail, /will not be charged again/);
  assert.equal(subscriptionSummary({ ...sub, status: "past_due", endsAt: sub.renewsAt }).label, "Payment needed");
  assert.match(subscriptionSummary({ ...sub, status: "trialing" }).detail, /\$19\.99 is due then unless you cancel/);
});

test("installed apps do not sell plans unless a store build enables it", () => {
  assert.equal(checkoutAllowedOn("web", undefined), true);
  assert.equal(checkoutAllowedOn("ios", undefined), false);
  assert.equal(checkoutAllowedOn("android", ""), false);
  assert.equal(checkoutAllowedOn("android", "ios, android"), true);
  assert.equal(parseBillingReturn("?billing=success"), "success");
  assert.equal(parseBillingReturn("?billing=<script>"), null);
  assert.equal(parseBillingReturn(""), null);
});

test("signatures are checked before any webhook is processed", () => {
  const webhook = read("../supabase/functions/stripe-webhook/index.ts");
  assert.ok(webhook.indexOf("constructEventAsync") < webhook.indexOf("await handleStripeEvent"));
  assert.match(webhook, /if \(!signature\) return reply/);
});

test("the Profile entry shows only when there is a plan to see", () => {
  const off = { enabled: false, testMode: false, plans: [], subscription: null, purchases: [] };
  const plan = {
    priceId: "p", name: "Monthly", description: "", features: [], amount: 1900,
    currency: "usd", interval: "month", intervalCount: 1, trialDays: 0,
  };
  assert.equal(planEntryLine(null, true), null);
  assert.equal(planEntryLine(off, true), null);
  assert.equal(planEntryLine({ ...off, enabled: true }, true), null);
  assert.equal(planEntryLine({ ...off, enabled: true, plans: [plan] }, false), null);
  assert.equal(planEntryLine({ ...off, enabled: true, plans: [plan] }, true), "See plans and pay securely.");
  const purchases = [{ priceId: "p", name: "Lifetime", amount: 1, currency: "usd", purchasedAt: "" }];
  assert.equal(planEntryLine({ ...off, purchases }, false), "Your plan: Lifetime.");
});

test("only the server can read or change billing records", async () => {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key);
    insert into auth.users values ('${ANA.id}');`);
  await db.exec(read("../supabase/migrations/20261225000500_add_stripe_billing.sql"));
  await db.exec("set role service_role");
  await db.exec(`insert into public.billing_customers(user_id, livemode, stripe_customer_id) values
    ('${ANA.id}', true, 'cus_live'), ('${ANA.id}', false, 'cus_test');`);
  await db.exec("reset role");
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`);
    for (const table of ["billing_customers", "billing_subscriptions", "billing_purchases"]) {
      await assert.rejects(db.query(`select * from public.${table}`), /permission denied/);
      await assert.rejects(db.query(`delete from public.${table}`), /permission denied/);
    }
    await db.exec("reset role");
  }
  await db.exec("delete from auth.users");
  assert.equal((await db.query("select * from public.billing_customers")).rows.length, 0);
  await db.close();
});

test("incomplete payment data cannot be cached and crash the next profile visit", () => {
  const off = { enabled: false, testMode: false, plans: [], subscription: null, purchases: [] };
  assert.equal(checkBillingOverview(off),off);
  for (const malformed of [{enabled:false},null,{...off,purchases:undefined},
    {...off,plans:[null]}, {...off,purchases:[{}]}, {...off,subscription:{}}]) {
    assert.throws(() => checkBillingOverview(malformed as any),/incomplete/);
  }
});
