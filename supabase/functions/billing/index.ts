import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.116.0";
import Stripe from "npm:stripe@23.4.0";
import { createBillingStore } from "../_shared/billingStore.ts";
import type { StripeApi } from "../_shared/billingCore.ts";
import { createBillingHandler } from "./handler.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const stripeKey = Deno.env.get("STRIPE_SECRET_KEY")?.trim() ?? "";
let stripe: StripeApi | null = null;

function sessionIdFrom(token: string) {
  try {
    const part = (token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    return String(JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, "=")))?.session_id ?? "");
  } catch {
    return "";
  }
}

Deno.serve(createBillingHandler({
  stripeKey,
  testEmails: Deno.env.get("BILLING_TEST_EMAILS") ?? "",
  returnUrl: Deno.env.get("BILLING_RETURN_URL") || "https://envizion-life-caregiver.onrender.com/",
  stripe: () => stripe ??= new Stripe(stripeKey, {
    httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2, timeout: 15_000,
  }) as unknown as StripeApi,
  store: () => createBillingStore(admin),
  authenticate: async (token) => {
    const { data: { user }, error } = await admin.auth.getUser(token);
    if (error || !user) return null;
    const { data: active, error: sessionError } = await admin.rpc("service_session_is_active", {
      target_user_id: user.id, target_session_id: sessionIdFrom(token),
    });
    if (sessionError || active !== true) return null;
    return { id: user.id, email: user.email ?? "" };
  },
}));
