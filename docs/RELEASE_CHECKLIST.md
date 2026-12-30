# EnVizion Life release checklist

Use this checklist for the current candidate. The staff Launch page holds the release decision. Build results, sample data and screenshots cannot substitute for participant consent or sign-off.

## Before enrolling testers

1. Open **Staff → More → Documents**. The privacy notice, terms and pilot consent start as drafts where no version already exists. Review the full text and replace each double-bracket prompt. Confirm the operator and contact details, data handling and retention, support, billing, eligibility, dates and withdrawal process. Obtain the responsible reviewer’s approval for the exact wording before publishing each version. Previously accepted wording cannot be edited in place.
2. In clinical content, compare the intended release list against approved, published guide versions. Leave unapproved additions in draft. Confirm the emergency wording with the clinical owner. Keep medical and participant information out of bug reports.
3. Check Supabase Auth protections, the email invitation flow, password reset and deep links. Confirm service ownership and support coverage. If using paid plans, verify the products, checkout, cancellation, refunds and webhook behavior in Stripe test mode. Only an authorized owner should enable live billing.
4. Use **Staff → People** to enroll consenting testers. Each should sign in, accept the current documents and receive the intended membership on a fictional care profile. Use **More → Launch** to confirm the cohort is ready and start a wave for the target platforms.

## Acceptance on the release build

For each participating role, open **Profile → Pilot launch validation** on the actual device. Select the correct care profile before starting a run. Save progress before leaving the page. Record failed or blocked checks honestly. Never copy a pass from another role, device, platform or version.

| Role | Checks |
| --- | --- |
| Primary Advocate | Review Home, care plan, medications, Emergency, Vault and family communication. Test new-account and existing-account invitations, acceptance, decline, expiry and revocation. |
| Co-Caregiver | Exercise the schedule, daily plan, handoff, family updates, packet export and notification links. Confirm owner-only settings are unavailable. |
| Care Recipient | Read the correct profile, medications, appointments, emergency details and permitted documents. Check that caregiver edits and temporary shares are unavailable. |
| Family Member | Read only approved reports and explicitly shared appointments. Withdraw a report, unshare a visit and revoke access while signed in on two devices. Check that details, chat and notification links stop opening and that private files remain unavailable. |

On web, Android and iOS, check sign-in, role switching, text scaling, light and dark appearance, navigation, keyboards, backgrounding and reconnect. Leave the app for a minute and come back: the same page must be there at once, with anything typed still in place. After more than 30 minutes the logo shows while access is checked. Test Learn resume, Start over and Finish. For installed builds check push delivery, permission denial, calendar, microphone, biometrics, secure storage, offline emergency information, QR links and PDF export. Include iPad when shipping tablet support.

Run all four recovery drills in the app. Verify network reconnection, session revocation, retry after an interrupted care packet and the in-app fallback for failed push delivery. Use an authorized caregiver account for packet recovery. Resolve blocking feedback and have an authorized decision maker record the outcome in **Staff → More → Launch**.

## Build and deployment

- Use Node 24, then run `npm ci --no-audit`, `npm run preflight:native`, `npm run build:web`, `npm run smoke:dist` and `node scripts/security-audit.mjs`.
- Apply the reviewed database migrations once. Check draft versus published counts, chat access for all four roles, revoked access and the security advisor. Do not reset a live database.
- Confirm the commit running on Render matches the tested main commit and run `npm run smoke:live`. If a deployment fails, retain or restore the previous working release and review the failing logs.
- Confirm Expo project ownership and the intended build environment. Run `node scripts/verify-native-release.mjs --require-env` there. Build signed internal releases using the preview profile. Use unique store build numbers and the correct signing accounts. Verify install, upgrade and account recovery on physical hardware.
- Before submission, confirm approved support and privacy URLs, data disclosures, ratings, screenshots, reviewer access, subscriptions and store account ownership. Submit only after approval. A JavaScript export is not a signed mobile binary.

## Branch review

The current release incorporates the mobile composer and Learn resume changes from #69 and #105 with adaptations. The old version proposals in #58 and #61 predate the configured app and build numbers. Keep the current branding and release checks. The educational review pack in #81 is reference material only. Do not import it over published clinical content. The earlier visual changes in #28 and #30 overlap later redesigns. The tour in #70 and holiday icons in #108 are optional changes requiring separate product and device review. None of those branches should be merged wholesale into this build.
