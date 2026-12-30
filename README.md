# EnVizion Life Caregiver Toolkit

EnVizion Life is a caregiver-facing Expo + React Native + TypeScript application for iOS, Android and web, with a Supabase production backend and a protected staff workspace.

Production web review: https://envizion-life-caregiver.onrender.com/

## What is implemented

### Caregiver experience
- Account authentication, recovery, profile and privacy/data controls.
- Multiple care profiles with Owner, Caregiver and Viewer access.
- Care-team invitations, consent-aware sharing and revocation.
- Vitals, blood sugar, CHF, behavior/memory and red-flag observation tracking.
- Medication management, dose records, corrections, reconciliation and printable history.
- Appointment preparation, questions, transition-home planning and care summaries.
- Care contacts/provider directory, care document vault and printable Care Packet.
- Family communication and provider/insurance communication logs.
- Daily care plans, shared care tasks, caregiver shifts, attendance, handoffs and continuity.
- Recurring care-coverage requirements, caregiver availability, Open Coverage, backup escalation and weekly approval plans.
- Smart Coverage Planner, coverage insights, proactive coverage forecasts and deduplicated forecast alerts.
- Notifications, quiet hours, native push registration, calendar integration and offline/reconnect-aware behavior.
- Educational library, specialist guidance, caregiver support/coaching requests and optional spiritual wellness.
- EnVizion Assistant with bounded support behavior and explicit human handoff.
- Pilot launch validation and a dedicated Pilot Feedback workspace.

### Staff / administration
- Authenticated staff workspace with server-enforced staff roles.
- Support inbox and clinical-content administration.
- Pilot enrollment, consent-document publishing, onboarding readiness and activation gates.
- Automatic onboarding reminders and 72-hour stalled-participant detection.
- Cohort progress, feedback/bug triage and evidence-based participant closeout.
- Launch waves, Owner/Caregiver/Viewer acceptance runs, device QA, recovery drills and launch sign-off.
- Pilot Intelligence Center with onboarding funnel, device/platform matrix, feedback trends, wave comparisons, outcomes, content readiness and printable/PDF pilot outcome reports.

## Architecture

- **Client:** Expo 54, React Native 0.81, React 19, TypeScript.
- **Navigation:** React Navigation native stack + bottom tabs.
- **Backend:** Supabase Auth, Postgres, RLS, Edge Functions, Storage/Realtime integrations and scheduled Postgres jobs.
- **Production web hosting:** Render.
- **Notifications:** in-app notifications plus Expo native push plumbing.
- **Printing/export:** Expo Print + native sharing.
- **Testing:** Node TypeScript tests, TypeScript compile checks, Expo web export and production-artifact smoke checks in GitHub Actions.

Core feature screens are under `src/screens/`. Pure domain helpers and backend clients live under `src/`. The CI release gate is `.github/workflows/security-quality-gate.yml`.

## Local development

Node 22+ is recommended.

```bash
npm install
npm run typecheck
npm test
npm run web
```

Production web export:

```bash
npm run build:web
npm run smoke:dist
```

## Release preparation

Read [the release checklist](docs/RELEASE_CHECKLIST.md) before an internal pilot or a store submission.
Use the live staff workspace to confirm approvals and sign-off. Earlier dated reports in this
repository are historical snapshots. The Expo project and native identifiers are configured.
Run `npm run preflight:native` for configuration and branding, then
`node scripts/verify-native-release.mjs --require-env` in the intended build environment.

## Safety boundary

EnVizion Life is a caregiver organization and education tool. It does not diagnose, prescribe, calculate medication doses or replace emergency/clinical care. Pilot analytics are operational evidence only; they are not clinical-safety, legal, regulatory or compliance certification.
