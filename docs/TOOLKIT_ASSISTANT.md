# EnVizion toolkit assistant

EnVizion AI uses its own bounded, deterministic care-toolkit engine. It **does not connect to the developer's personal ChatGPT account, call OpenAI or another external AI model, or require an API key** for this chat. General guidance can run on the device; care-profile requests use an authenticated Supabase Edge Function that verifies current membership and Row Level Security. The former external “Natural conversation” switch was removed so unavailable providers cannot break ordinary conversations. This is not a full general-purpose language model; unsupported topics receive an honest answer rather than a fabricated one.

## Supported interactions

- Greetings, a brief caregiver check-in, a clear help menu, and approved explanations of toolkit features.
- Buttons to existing appointments, calendar, tasks, care plan, notes, contacts, documents, care team, wellness, accessibility, privacy, medications and transition pages.
- Saved appointments, open tasks, open reminders, active plan items and recent communication summaries for an authorized selected profile. Lists show at most five entries and identify additional results. Query failures are identified as unavailable, never treated as an empty record.
- Guided reminders: ask for title, calendar date and explicit time, then return the existing editable draft card. For example: `Set a reminder` → `Call the clinic` → `tomorrow` → `9 AM`. ISO dates and explicit AM/PM or 24-hour time are supported. Ambiguous slash dates, bare hours and weekdays prompt for clarification.
- Care notes: `Write a care note` asks for factual user text. The draft preserves those words; it does not invent a clinical interpretation or rewrite the facts using a model.
- `cancel` stops an unfinished guided draft. `help` shows supported examples. An unrecognized request receives an honest explanation of the assistant's limits.

## Privacy and writes

The assistant always verifies the caller through Supabase Auth. Profile data remains off by default. If enabled, each request verifies profile visibility and current active membership using the caller's JWT and Row Level Security. Client-supplied role or permission claims are ignored. Only the categories requested by the message are loaded. All queries are read-only; the function uses the publishable/anon key scoped to the caller and never a service-role key.

Reminder and note drafts additionally require a caregiver/owner role. A proposed draft does not write anything. The existing client-side editing, date validation and Confirm & save controls call the existing RLS-protected reminder and communication APIs. Typing `yes`, `confirm` or `save` in chat does not save a record. Changing profile or privacy mode clears the conversation and pending draft. Retrying a failed reply does not duplicate the user's message.

EnVizion AI chat does not send messages or records to an external AI-model provider. Authorized profile-specific requests are sent to EnVizion's Supabase Edge Function; no care records are returned without active membership and the user's explicit profile-consent toggle. Draft actions remain review-only until the user confirms. Other app features (such as Doctor Visit Companion transcription, summaries, or medical-term explanations) have their own provider requirements and are outside this chat change.

## Screen

- `src/assistant/guidedPrompts.ts` shows plain wording and tap-to-answer replies for the toolkit's guided questions. The original wording stays in the conversation, because the toolkit finds its place in a draft by it. If a question changes in `toolkit.ts`, change it there too; `tests/guidedPrompts.test.ts` fails when they differ.
- The line above the message box always says whether care records are on or off. **Change** opens the privacy panel.
- `src/statusBarTint.tsx` colors the area behind the phone's clock. On iPhone, a Home Screen web app also needs its fixed strip to stop iOS 26 blurring the top of the screen.

## Boundaries

EnVizion AI remains a bounded toolkit assistant, not a general language model, clinical decision, diagnosis, symptom-triage or emergency system. It cannot prescribe, choose doses, change medications, invite users, upload documents, complete tasks or make other unsupported changes through chat. Supportive check-ins are fixed guidance, not therapy. Urgent or self-harm-related messages receive a conservative direction to appropriate human/emergency support, without inventing emergency numbers.

Reminder parsing deliberately supports a limited grammar. The editable draft is the source of truth for the user's confirmation. Recurring reminder summaries display their stored schedule and do not calculate the next firing time.

## Release

This change includes both the current source for `supabase/functions/care-ai` and the app UI. Release them together so the privacy description and assistant behavior agree. Keep JWT verification enabled. No database migration, paid model integration, schema change, new permission, or secret change is needed.

- Frontend: `npm run build:web`, then `npm run smoke:dist`.
- Pure engine and authenticated handler checks: `node --experimental-strip-types --test tests/toolkitAssistant.test.ts tests/careAI.test.ts`.
- Publish the four function source files (`index.ts`, `handler.ts`, `toolkit.ts`, `contracts.ts`) to the existing `care-ai` function in project `nvmepknmkptltnuxdyfv`.
- Publish the reviewed frontend commit through the existing Render service.
- Signed-in acceptance: greet with profile access off; enable the intended profile; show appointments/tasks; prepare a future reminder; edit/discard it; prepare a factual note; save only after explicit confirmation; verify its real record; switch profiles and confirm that the conversation and draft clear.

Tests use isolated synthetic fixtures. Production summaries only use saved records returned under the authenticated account's RLS permissions.


## Conversation and care rhythm

- Follow-up suggestion buttons respond to check-ins, observations, and activity charts. Guided draft questions keep their own flow without unrelated suggestion buttons.
- A factual user message such as “Mum ate lunch and walked in the garden today” can be followed by “Turn that into a note” or “Add notes to this”. The assistant uses only the most recent user statement, verbatim, in a general care-log draft. It never substitutes assistant-generated content as an observation. Unclear references ask for clarification. Attaching notes to a specific appointment/task still uses the corresponding page; chat does not claim to make that attachment.
- “Show care trends” returns a seven-day chart of care-note occurrence counts and reminder completion counts. These are recorded activity counts, not clinical trends, medication adherence, recurring occurrence counts or care quality scores. Today is partial. Dates use the user's timezone, including DST boundaries.
- The latest chart subscribes to existing profile-filtered Realtime changes for `care_communications` and `care_reminders`, re-fetching via the authenticated function. It also refreshes every 30 seconds while foregrounded, on foreground return, and on manual refresh. Realtime disconnection falls back to polling. Deletes missed by filtered subscriptions are reconciled by polling. Unmount/profile/consent changes remove subscriptions; out-of-date requests cannot update the component. Every fetch rechecks active membership.
- Charts show the last successful fetch time. Failed, unauthorized, or capped queries remove the chart instead of showing incomplete data as zero. A query reaching 1,000 rows per metric is conservatively treated as unavailable. Only timestamp fields are loaded for aggregation.
- No new packages, schemas, permissions, secrets, or model provider are required. Both activity tables were verified as present in the existing Realtime publication. Signed-in verification of websocket delivery and mobile visual layout remains a release acceptance step.

## Visual lessons in Learn

Caregivers can open the tutor from Learn, a condition overview, a Learn step, a specialist page or the existing assistant. The Learn and Track workflow remains unchanged. There is no new appointment-planning step.

The tutor is a local retrieval and teaching engine. It matches questions against subject names, specialty roles, medical terms, intents and the words in the guide sections. It selects whole sections and groups complete B.E. F.A.S.T. sequences and action zones. A quiz uses headings from the same guide or an example of how to write a clear observation. No patient record is needed. The tutor cannot interpret readings, replace a clinician, advise on dosing, assess a crisis or call emergency services. Safety matching is conservative and cannot recognize every wording.

The previous lesson supplies the subject, chapter and publication version for follow-ups. A new topic, consent change, profile switch or new conversation drops the old context. Lesson messages are excluded from later profile-service history. The app asks for the current published library on each clinical turn and cancels a stalled read after six seconds. If the library is unavailable, the tutor can still offer directory tips, fictional note examples, questions and links. External links require connectivity.

### Content and release

The app includes no private review file. Published records come first; see “Built-in lessons” below for general education used when there is no published answer. Condition guides use the existing catalog IDs. Specialist records use category `Specialist guide` and the IDs in `src/assistant/tutorTopics.ts`. Without a specialist record, the built-in care-team directory and question list still work.

The separate review copy contains proposed lesson text. Staff with an existing matching draft can copy a lesson from that preview, select **Import lesson text**, and stage it for editing. This only changes the unsaved sections and source URL. Compare the draft with the original before saving. The existing review, approval and publication permissions still apply. The importer cannot create records, change slugs, edit published content or approve a revision. Missing records need to be provisioned by the content administrator.

Before release, review illustrations, captions, practice examples, wording, links and emergency localization with the clinical owner. Test the following with a signed-in caregiver on a phone.

- Start in COPD. Ask about spirometry, then ask what to track. Try both views of the airway and a quiz.
- Open the stroke lesson and tap all six signs. Verify emergency information remains accessible.
- Switch to kidney disease, kidney failure and dialysis separately. Confirm the right topic, source and version.
- Test a draft-only guide and a disconnected library. Check that no draft text appears.
- Turn profile access off, ask an educational question and then request saved appointments. Confirm only the second request prompts for access.

No database migration, provider key, function deployment or change to account permissions is included.

## Built-in lessons

`src/lessons` holds general education for the eleven Learn conditions and eight specialist teams, so the tutor and the Learn step can teach before a guide is published. The project owner requested it on 24 December 2026 and reported that Dr. Delphine Tolbert authorized adding education content. This is not a clinical review record. The lessons have not gone through the staff review workflow.

- A published guide always answers first. A built-in lesson is used when no guide exists or the guide does not cover the question.
- Built-in lessons carry the label “EnVizion lesson · general education, not personal medical advice”. They never show “Published guide” or the “Clinically reviewed” badge.
- `coreLessons.ts` is the short set shown in the Learn step. `moreLessons.ts` adds tests, causes, treatment, daily care, tracking and advocacy for the tutor. `lessonQuizzes.ts` holds practice questions. `lessonCues.ts` maps everyday words to a section.
- Lessons contain no doses, personal targets or treatment decisions. The emergency and individual-treatment rules still run before any lesson.
- Draft and in-review database records are still never shown.

This replaces the earlier rule that clinical text comes from published records only. To move a lesson into the reviewed library, use the existing staff editor, review and publication steps.

## Plain language in Learn

- `src/learnEverydayWords.ts` maps everyday words (“forgetting”, “swelling”, “pills”) to guides that talk about them. Results say they cannot tell the cause. This replaces the earlier rule that search never links a symptom to a condition guide.
- Words that may describe an emergency (“chest pain”, “weak arm”) show emergency help above every result.
- `src/lessons/everydayLessons.ts` fills Medications, Symptoms, Home care and Appointments. It is general education and has not been through the staff clinical review workflow.
- Specialists show an everyday name first (“Kidney doctor”) with the medical name beneath. Stored names and tutor matching are unchanged.
- Published guide wording is unchanged. Simpler wording needs clinical approval first.
