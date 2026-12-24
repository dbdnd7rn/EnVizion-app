// Called by Stripe, not by the app. Deployed without JWT checks because Stripe has no
// Supabase session: the signature check below is what proves a request is genuine.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.116.0";
import Stripe from "npm:stripe@23.4.0";
import { createBillingStore } from "../_shared/billingStore.ts";
import { handleStripeEvent, isLiveKey, isStripeKey, type StripeApi } from "../_shared/billingCore.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const stripeKey = Deno.env.get("STRIPE_SECRET_KEY")?.trim() ?? "";
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET")?.trim() ?? "";
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  if (!isStripeKey(stripeKey) || !webhookSecret) return reply({ error: "Billing is not configured" }, 503);
  const signature = req.headers.get("Stripe-Signature");
  if (!signature) return reply({ error: "Missing signature" }, 400);

  const stripe = new Stripe(stripeKey, {
    httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2, timeout: 15_000,
  });
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await req.text(), signature, webhookSecret, undefined, Stripe.createSubtleCryptoProvider(),
    );
  } catch {
    return reply({ error: "Invalid signature" }, 400);
  }

  try {
    const result = await handleStripeEvent(
      event, stripe as unknown as StripeApi, createBillingStore(admin), isLiveKey(stripeKey),
    );
    return reply({ received: true, result });
  } catch (error) {
    // A non-2xx reply makes Stripe retry, so a brief outage does not lose a payment.
    const detail = error as { type?: string; code?: string; name?: string };
    console.error("stripe webhook failed", event.type, detail?.type ?? detail?.name ?? "error", detail?.code ?? "");
    return reply({ error: "Could not process event" }, 500);
  }
});
