# Plans and billing (Stripe)

Billing is hidden from everyone until `STRIPE_SECRET_KEY` is set in Supabase. With a **test** key, only the
addresses in `BILLING_TEST_EMAILS` see it. With a **live** key, every caregiver and Primary Advocate sees it.

No feature is locked behind a plan yet. A paid plan is recorded and shown, and nothing else changes.

## Who owns what
The business owner opens the Stripe account with their own US business and bank details, then invites the
developer under **Settings > Team**. Secret keys go only into Supabase. Never put them in GitHub, Render or chat.

## Set up (do this in Stripe test mode first)
1. **Products.** Create a product per plan and give it a price: monthly, yearly or one-time.
   Add product metadata `app` = `envizion-life`; a product without it is never shown.
   Optional: *Marketing features* become the checklist, and metadata `trial_days` = `7` adds a free trial.
2. **Customer portal.** In **Settings > Billing > Customer portal**, allow cancelling, updating payment methods
   and invoice history, then save. *Manage plan* does not open until this is saved.
3. **Webhook.** Add an endpoint at
   `https://nvmepknmkptltnuxdyfv.supabase.co/functions/v1/stripe-webhook` with these events:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.created`,
   `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded`.
4. **Supabase secrets** (Edge Functions > Secrets):
   - `STRIPE_SECRET_KEY`: the `sk_test_…` key
   - `STRIPE_WEBHOOK_SECRET`: the endpoint's `whsec_…` signing secret
   - `BILLING_TEST_EMAILS`: comma-separated app sign-in emails of the testers
   - `BILLING_RETURN_URL`: only if the web address changes from the Render one
5. **Try it** in the web app at **Profile > Plans & billing**. Card `4242 4242 4242 4242`, any future date and CVC,
   succeeds. `4000 0000 0000 0341` is accepted, then fails when charged.

## Go live
Repeat steps 1 to 3 in live mode, then replace the two Stripe secrets with the live ones. Test records are kept
separately and never count as real plans. Ask the owner's accountant whether US sales tax applies; Stripe Tax is off.

## How it works
- `billing` (signed-in users): lists plans, opens Stripe Checkout and the customer portal, and stops renewals
  before an account is deleted.
- `stripe-webhook` (Stripe only, signature checked; deploy with JWT verification **off**): any event re-reads the
  customer from Stripe, so late, repeated or out-of-order events are harmless.
- `billing_*` tables are server-only. Stripe receives the account email and an internal ID, never care records.

## App Store and Google Play
Checkout is web-only by default. Apple and Google have separate rules and fees for selling digital plans inside
installed apps, and they vary by country.

**Trying it on an Android phone.** The `payments-test` EAS profile makes an installable APK with checkout switched on.
Share that APK directly. Never upload it to Google Play. After paying, close the browser tab to return to the app.

**Google Play release (US, Stripe).** Do these in order, before the store build shows checkout:
1. The Play Console owner enrolls the app in Google's *external content links program* for US users and is approved:
   https://support.google.com/googleplay/android-developer/answer/16470497
2. Add Google's required step to the app with Play Billing Library 8.2.1 or later: check that the user is eligible,
   create an external transaction token, and show Google's information screen before Stripe opens:
   https://developer.android.com/google/play/billing/externalcontentlinks/integration
3. Report each Stripe payment to Google with that token. Google charges a service fee on them.
4. Keep checkout hidden for users outside the US. The program does not cover them.

Setting `EXPO_PUBLIC_BILLING_NATIVE_CHECKOUT` on the `production` profile without these steps breaks Google's rules,
so a test blocks it. Apple needs its own review before `ios` is ever added.
