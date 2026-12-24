import {
  billingEnabledFor, currentSubscription, isLiveKey, listPlans, syncCustomer,
  type BillingStore, type Plan, type StripeApi,
} from "../_shared/billingCore.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers });

export type BillingUser = { id: string; email: string };
export type BillingDeps = {
  stripeKey: string;
  testEmails: string;
  returnUrl: string;
  stripe: () => StripeApi;
  store: () => BillingStore;
  /** Resolves only a signed-in account whose session is still active. */
  authenticate: (token: string) => Promise<BillingUser | null>;
};

function returnTo(base: string, result: string) {
  const url = new URL(base);
  url.searchParams.set("billing", result);
  return url.toString();
}

async function ensureCustomer(
  stripe: StripeApi, store: BillingStore, user: BillingUser, livemode: boolean,
) {
  const saved = await store.customerFor(user.id, livemode);
  if (saved) {
    const customer = await stripe.customers.retrieve(saved);
    if (!customer.deleted) return saved;
  }
  // The key makes a double tap reuse one customer. No name or care detail is sent to Stripe.
  const customer = await stripe.customers.create(
    { email: user.email || undefined, metadata: { envizion_user_id: user.id } },
    { idempotencyKey: `envizion-customer-${user.id}-${saved ?? "new"}` },
  );
  await store.saveCustomer(user.id, livemode, customer.id);
  return String(customer.id);
}

export function createBillingHandler(deps: BillingDeps) {
  const livemode = isLiveKey(deps.stripeKey);
  let cachedPlans: { at: number; plans: Plan[] } | null = null;
  const plansNow = async (stripe: StripeApi) => {
    if (cachedPlans && Date.now() - cachedPlans.at < 60_000) return cachedPlans.plans;
    const plans = await listPlans(stripe);
    cachedPlans = { at: Date.now(), plans };
    return plans;
  };

  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response("ok", { headers });
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Please sign in again." }, 401);

    try {
      const user = await deps.authenticate(auth.slice(7));
      if (!user) return json({ error: "Please sign in again." }, 401);
      const body = await req.json().catch(() => null) as Record<string, unknown> | null;
      const action = String(body?.action ?? "");

      if (action === "stop_renewals") {
        // Runs before account deletion for every account, including where billing is hidden.
        if (!deps.stripeKey) return json({ stopped: 0 });
        const customerId = await deps.store().customerFor(user.id, livemode);
        if (!customerId) return json({ stopped: 0 });
        const stripe = deps.stripe();
        const { data } = await stripe.subscriptions.list({ customer: customerId, limit: 100 });
        let stopped = 0;
        for (const sub of data) {
          if (sub.status === "active" || sub.status === "trialing") {
            if (!sub.cancel_at_period_end && !sub.cancel_at) {
              await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
              stopped += 1;
            }
          } else if (sub.status !== "canceled" && sub.status !== "incomplete_expired") {
            // Nothing is currently paid for, so there is no remaining time to honour.
            await stripe.subscriptions.cancel(sub.id);
            stopped += 1;
          }
        }
        await syncCustomer(stripe, deps.store(), customerId, user.id);
        return json({ stopped });
      }

      if (!billingEnabledFor(deps.stripeKey, deps.testEmails, user.email)) {
        if (action === "overview") {
          return json({ enabled: false, testMode: false, plans: [], subscription: null, purchases: [] });
        }
        return json({ error: "Plans are not available yet." }, 403);
      }

      const stripe = deps.stripe();
      const store = deps.store();

      if (action === "overview") {
        if (body?.sync === true) {
          const customerId = await store.customerFor(user.id, livemode);
          if (customerId) await syncCustomer(stripe, store, customerId, user.id);
        }
        const [plans, subs, purchases] = await Promise.all([
          plansNow(stripe), store.subscriptions(user.id, livemode), store.purchases(user.id, livemode),
        ]);
        const nameFor = (priceId: string, saved: string) =>
          plans.find((plan) => plan.priceId === priceId)?.name ?? (saved || "Your plan");
        const current = currentSubscription(subs);
        return json({
          enabled: true,
          testMode: !livemode,
          // A free trial is offered once per account.
          plans: subs.length ? plans.map((plan) => ({ ...plan, trialDays: 0 })) : plans,
          subscription: current && {
            priceId: current.price_id,
            name: nameFor(current.price_id, current.plan_name),
            status: current.status,
            amount: current.amount,
            currency: current.currency,
            interval: current.billing_interval,
            intervalCount: current.interval_count,
            renewsAt: current.current_period_end,
            endsAt: current.ends_at,
          },
          purchases: purchases.filter((row) => row.status === "paid").map((row) => ({
            priceId: row.price_id,
            name: nameFor(row.price_id, row.plan_name),
            amount: row.amount,
            currency: row.currency,
            purchasedAt: row.purchased_at,
          })),
        });
      }

      if (action === "checkout") {
        const plan = (await plansNow(stripe)).find((item) => item.priceId === body?.priceId);
        if (!plan) return json({ error: "That plan is no longer available. Please choose another." }, 404);
        const customerId = await ensureCustomer(stripe, store, user, livemode);
        // Re-read Stripe so a payment made moments ago cannot be charged again.
        await syncCustomer(stripe, store, customerId, user.id);
        const [subs, purchases] = await Promise.all([
          store.subscriptions(user.id, livemode), store.purchases(user.id, livemode),
        ]);
        if (plan.interval && currentSubscription(subs)) {
          return json({ error: "You already have a plan. Use Manage plan to change it." }, 409);
        }
        if (!plan.interval && purchases.some((row) => row.status === "paid" && row.price_id === plan.priceId)) {
          return json({ error: "You already own this plan." }, 409);
        }
        const open = await stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 20 });
        for (const session of open.data) await stripe.checkout.sessions.expire(session.id);

        const metadata = { envizion_user_id: user.id, price_id: plan.priceId, plan_name: plan.name };
        const trialDays = subs.length ? 0 : plan.trialDays;
        const session = await stripe.checkout.sessions.create({
          mode: plan.interval ? "subscription" : "payment",
          customer: customerId,
          client_reference_id: user.id,
          line_items: [{ price: plan.priceId, quantity: 1 }],
          allow_promotion_codes: true,
          metadata,
          success_url: returnTo(deps.returnUrl, "success"),
          cancel_url: returnTo(deps.returnUrl, "cancelled"),
          ...(plan.interval
            ? { subscription_data: { metadata, ...(trialDays ? { trial_period_days: trialDays } : {}) } }
            : { payment_intent_data: { metadata } }),
        });
        if (!session.url) throw new Error("Stripe returned no checkout address");
        return json({ url: session.url });
      }

      if (action === "portal") {
        const customerId = await store.customerFor(user.id, livemode);
        if (!customerId) return json({ error: "There is no plan to manage yet." }, 404);
        const session = await stripe.billingPortal.sessions.create({
          customer: customerId, return_url: returnTo(deps.returnUrl, "managed"),
        });
        return json({ url: session.url });
      }

      return json({ error: "Unknown billing request." }, 400);
    } catch (error) {
      // Stripe error text can name keys and customers, so only its type and code are logged.
      const detail = error as { type?: string; code?: string; name?: string };
      console.error("billing request failed", detail?.type ?? detail?.name ?? "error", detail?.code ?? "");
      return json({ error: "Payments are not responding right now. You have not been charged. Please try again." }, 502);
    }
  };
}
