import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Platform, Text, View } from "react-native";
import {
  canCheckoutHere, loadBilling, openPlanManager, startCheckout, takeBillingReturn,
} from "../billing";
import {
  formatMoney, intervalLabel, planTerms, subscriptionSummary,
  type BillingOverview, type BillingPlan, type BillingReturn,
} from "../billingHelpers";
import { themeBackground, themeBorder, themeForeground, themeSurface } from "../themeColors";
import { Button, C, Card, Heading, Icon, Page, S, Section, Txt } from "./ProfileLinkedUI";

function Badge({ label, attention = false }: { label: string; attention?: boolean }) {
  return (
    <View style={{
      alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6,
      backgroundColor: themeSurface(attention ? "#FFF0F3" : "#E8F1ED"),
    }}>
      <Text style={{
        fontFamily: "DMSans_600SemiBold", fontSize: 12,
        color: themeForeground(attention ? "#A02F52" : "#256B4D"),
      }}>{label}</Text>
    </View>
  );
}

function PlanCard({ plan, owned, busy, disabled, onChoose }: {
  plan: BillingPlan;
  owned: boolean;
  busy: boolean;
  disabled: boolean;
  onChoose: () => void;
}) {
  return (
    <Card>
      <Text accessibilityRole="header" style={[S.h3, { fontSize: 17, lineHeight: 23 }]}>{plan.name}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 7 }}>
        <Text style={{ fontFamily: "Lora_500Medium", fontSize: 32, lineHeight: 41, color: C.ink }}>
          {formatMoney(plan.amount, plan.currency)}
        </Text>
        <Text style={[S.body, { fontSize: 13.5 }]}>{intervalLabel(plan.interval, plan.intervalCount)}</Text>
      </View>
      {Boolean(plan.trialDays) && !owned && <Badge label={`${plan.trialDays}-day free trial`} />}
      {Boolean(plan.description) && <Txt>{plan.description}</Txt>}
      {plan.features.map((feature) => (
        <View key={feature} style={{ flexDirection: "row", gap: 9, alignItems: "flex-start" }}>
          <View style={{ marginTop: 2 }}><Icon name="checkmark-circle-outline" size={18} color={C.purple} /></View>
          <Text style={[S.body, { flex: 1, color: C.ink }]}>{feature}</Text>
        </View>
      ))}
      {owned ? <Badge label="You own this plan" /> : (
        <>
          <Txt style={S.small}>{planTerms(plan)}</Txt>
          <Button
            title={busy ? "Opening secure checkout…" : plan.trialDays ? `Start free trial of ${plan.name}` : `Choose ${plan.name}`}
            disabled={disabled}
            onPress={onChoose}
          />
        </>
      )}
    </Card>
  );
}

function paidFor(data: BillingOverview) {
  return Boolean(data.subscription) || data.purchases.length > 0;
}

export function PlansScreen() {
  const [returned] = useState<BillingReturn | null>(takeBillingReturn);
  const [data, setData] = useState<BillingOverview | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(returned === "success");
  const alive = useRef(true);

  const refresh = useCallback(async (sync: boolean) => {
    try {
      const next = await loadBilling(sync);
      if (alive.current) { setData(next); setError(""); }
      return next;
    } catch (cause) {
      if (alive.current) setError(cause instanceof Error ? cause.message : "Your plan could not be loaded.");
      return null;
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    void (async () => {
      let result = await refresh(true);
      // A bank can take a few seconds to confirm, so look again before saying it is still processing.
      for (let attempt = 0; returned === "success" && attempt < 3 && alive.current && !(result && paidFor(result)); attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 2500));
        result = await refresh(true);
      }
      if (alive.current) setConfirming(false);
    })();
    const state = AppState.addEventListener("change", (value) => {
      if (value === "active") void refresh(true);
    });
    // The browser's Back button can restore this page exactly as it was left, mid-checkout.
    const restored = (event: { persisted?: boolean }) => {
      if (event.persisted) { setBusy(null); void refresh(true); }
    };
    const view = Platform.OS === "web" ? (globalThis as any) : null;
    view?.addEventListener("pageshow", restored);
    return () => {
      alive.current = false;
      state.remove();
      view?.removeEventListener("pageshow", restored);
    };
  }, [refresh, returned]);

  async function leaveFor(key: string, task: () => Promise<void>) {
    setBusy(key);
    setError("");
    try {
      await task();
      if (Platform.OS !== "web") {
        await refresh(true);
        if (alive.current) setBusy(null);
      }
    } catch (cause) {
      if (!alive.current) return;
      setError(cause instanceof Error ? cause.message : "The payment page could not open.");
      setBusy(null);
    }
  }

  const sub = data?.subscription ?? null;
  const summary = sub ? subscriptionSummary(sub) : null;
  const offered = data?.plans.filter((plan) => !(sub && plan.interval)) ?? [];
  const notice = returned === "success"
    ? confirming ? "Confirming your payment…"
      : data && paidFor(data) ? "Thank you. Your plan is ready."
        : "Your payment is still processing. Your plan will appear here once it is confirmed."
    : returned === "cancelled" ? "Checkout was closed. You have not been charged." : "";

  return (
    <Page>
      <Heading
        eyebrow="PLANS & BILLING"
        title={sub ? "Your plan." : "Choose your plan."}
        body="See what is included, pay securely, and change or cancel whenever you need to."
      />

      {Boolean(notice) && (
        <Card style={{ backgroundColor: themeSurface(C.lavender) }}>
          <Text accessibilityRole="alert" style={[S.body, { color: C.ink }]}>{notice}</Text>
        </Card>
      )}
      {data?.testMode && (
        <Card style={{ borderColor: themeBorder("#E9D5A8"), backgroundColor: themeBackground("#FFF8E8") }}>
          <Text style={S.h3}>Test mode</Text>
          <Txt>Only approved testers can see this page. No real money is taken.</Txt>
        </Card>
      )}
      {Boolean(error) && (
        <Card style={{ borderColor: themeBorder("#E7C3C7") }}>
          <Text accessibilityRole="alert" style={[S.body, { color: C.ink }]}>{error}</Text>
          {!data && <Button title="Try again" secondary onPress={() => void refresh(true)} />}
        </Card>
      )}
      {!data && !error && <ActivityIndicator accessibilityLabel="Loading plans" color={C.purple} />}

      {sub && summary && (
        <Card>
          <Badge label={summary.label} attention={summary.tone === "attention"} />
          <Text accessibilityRole="header" style={[S.h3, { fontSize: 18, lineHeight: 24 }]}>{sub.name}</Text>
          {sub.amount !== null && (
            <Txt>{formatMoney(sub.amount, sub.currency)} {intervalLabel(sub.interval, sub.intervalCount)}</Txt>
          )}
          <Txt>{summary.detail}</Txt>
          {canCheckoutHere ? (
            <Button
              title={busy === "portal" ? "Opening…" : "Manage plan"}
              icon="card-outline"
              disabled={busy !== null}
              onPress={() => void leaveFor("portal", openPlanManager)}
            />
          ) : <Txt style={S.small}>This plan was started on the web. You can change or cancel it there.</Txt>}
          {canCheckoutHere && (
            <Txt style={S.small}>Change your payment method, see receipts, or cancel.</Txt>
          )}
        </Card>
      )}

      {data?.purchases.map((item) => (
        <Card key={item.priceId + item.purchasedAt}>
          <Badge label="Paid" />
          <Text style={S.h3}>{item.name}</Text>
          <Txt>{formatMoney(item.amount, item.currency)}, one-time payment</Txt>
        </Card>
      ))}

      {canCheckoutHere && data?.enabled && offered.length > 0 && (
        <>
          <Section title={sub ? "Add to your plan" : "Available plans"} />
          {offered.map((plan) => (
            <PlanCard
              key={plan.priceId}
              plan={plan}
              owned={data.purchases.some((item) => item.priceId === plan.priceId)}
              busy={busy === plan.priceId}
              disabled={busy !== null || confirming}
              onChoose={() => void leaveFor(plan.priceId, () => startCheckout(plan.priceId))}
            />
          ))}
        </>
      )}
      {data && !sub && !data.purchases.length && (!data.enabled || !offered.length || !canCheckoutHere) && (
        <Card><Txt>There are no plans to show here yet.</Txt></Card>
      )}

      {canCheckoutHere && data?.enabled && (
        <Card style={{ backgroundColor: themeSurface(C.lavender) }}>
          <Icon name="lock-closed-outline" size={24} />
          <Text style={S.h3}>Private and secure</Text>
          <Txt>
            Payments are handled by Stripe. EnVizion Life never sees your full card number,
            and your care records are never sent to Stripe.
          </Txt>
        </Card>
      )}
    </Page>
  );
}
