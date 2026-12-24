import type { BillingStore, PurchaseRow, SubscriptionRow } from "./billingCore.ts";

// deno-lint-ignore no-explicit-any
export function createBillingStore(admin: any): BillingStore {
  const stamp = () => new Date().toISOString();
  return {
    async customerFor(userId, livemode) {
      const { data, error } = await admin.from("billing_customers").select("stripe_customer_id")
        .eq("user_id", userId).eq("livemode", livemode).maybeSingle();
      if (error) throw error;
      return data?.stripe_customer_id ?? null;
    },
    async userForCustomer(customerId, livemode) {
      const { data, error } = await admin.from("billing_customers").select("user_id")
        .eq("stripe_customer_id", customerId).eq("livemode", livemode).maybeSingle();
      if (error) throw error;
      return data?.user_id ?? null;
    },
    async saveCustomer(userId, livemode, customerId) {
      const { error } = await admin.from("billing_customers").upsert({
        user_id: userId, livemode, stripe_customer_id: customerId,
      }, { onConflict: "user_id,livemode" });
      if (error) throw error;
    },
    async saveSubscriptions(rows) {
      const { error } = await admin.from("billing_subscriptions")
        .upsert(rows.map((row) => ({ ...row, updated_at: stamp() })));
      if (error) throw error;
    },
    async savePurchases(rows) {
      const { error } = await admin.from("billing_purchases")
        .upsert(rows.map((row) => ({ ...row, updated_at: stamp() })));
      if (error) throw error;
    },
    async subscriptions(userId, livemode) {
      const { data, error } = await admin.from("billing_subscriptions").select("*")
        .eq("user_id", userId).eq("livemode", livemode);
      if (error) throw error;
      return (data ?? []) as SubscriptionRow[];
    },
    async purchases(userId, livemode) {
      const { data, error } = await admin.from("billing_purchases").select("*")
        .eq("user_id", userId).eq("livemode", livemode);
      if (error) throw error;
      return (data ?? []) as PurchaseRow[];
    },
  };
}
