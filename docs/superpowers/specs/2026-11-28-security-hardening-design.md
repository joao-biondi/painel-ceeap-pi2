# Design: security hardening for Painel CEEAP PI2

Date: 2026-11-28
Status: Proposed for approval
Target branch: codex/security-hardening

## Intent

Fix the confirmed security findings from the PI2 review while preserving the existing React and Firebase application. Keep the public main branch unchanged. The user selected a Cloud Function gateway for portal submissions, rate limiting, and all findings from the audit.

## Goals

- Make school tokens a server-enforced requirement for new referrals and signed-file uploads.
- Keep referral details, family contact information, and signed PDFs out of the operational student records that reception can read.
- Scope professional access to linked students, including attendance and history writes.
- Keep the Acessos management surface restricted to the manager role and stop exposing temporary passwords.
- Replace or upgrade dependencies flagged by npm audit and test the changed security boundaries.
- Provide an idempotent migration tool for existing Firestore records without running it against a live project.

## Approaches considered

1. Cloud Functions plus Firestore rules and data separation. The web app submits through callable functions; the function validates App Check, anonymous authentication, school token, fields, and submission quota. Firestore rules then enforce staff permissions. Sensitive records are moved into a restricted collection, with a migration tool for existing data. This adds deployment setup but closes the public write path and supports rate limits. Selected.
2. Firestore rules and client-side validation only. This avoids a new service, but cannot reliably rate-limit submissions and leaves more trust in the public client. Not selected.
3. Cloud Functions without separating sensitive fields. This validates writes, but Firestore rules cannot hide selected fields from a reader of the same document. It would leave the receptionist data exposure unresolved. Not selected.

## Proposed design

### Portal intake

Add callable functions for referral submission and signed-file attachment. Require a valid anonymous Firebase session and App Check token. The server looks up the supplied school token, binds the referral to that token's institution, validates an allowlist of fields and lengths, and rejects unknown or malformed values.

The submission function writes an operational record and its restricted ficha in one transaction. The attachment function checks that the referral is still new, the school token still exists and its SHA-256 hash matches the private ficha's stored token hash, and the file is a bounded PDF. Anonymous clients lose direct create/update permission on the student and ficha collections.

Use configurable per-token limits, initially 20 submissions per hour and 100 per day, keyed by a hash of the bearer token. Signed-PDF attachment attempts use a separate counter with the same per-token windows, so a school's permitted referral quota is not consumed by its attachments. Invalid attachment payloads consume the attachment counter after token ownership is verified. The function's maximum instances are capped. The browser initializes Firebase App Check with the reCAPTCHA Enterprise provider from a new site-key environment variable. Firebase Console registration and enforcement are deployment prerequisites. The exact deployment region must match the project's Firestore location.

### Data access and storage

Keep the operational student record in orgs/{orgId}/alunos/{alunoId}: name, institution, service needs, queue statuses, professional assignments, and archive state. Move the referral form, free-text observations, priority details, family contact fields, signed PDF, and a SHA-256 hash of the portal token into orgs/{orgId}/fichas/{alunoId}; never store the raw bearer token in a ficha.

Permission matrix: managers can read and manage operational records and fichas organization-wide. Reception can read operational student records and all attendance, and can create or update attendance only; it cannot read fichas, signed PDFs, or history. Professionals can read operational records and fichas only for linked students, and can read/update attendance only for those students. A professional may update only their own agenda entry, their service-area status, and clinical observations; it cannot change student identity, service needs, assignments, intake form, signed PDF, or archive state.

Move attendance and history into per-student subcollections at orgs/{orgId}/alunos/{alunoId}/frequencia/{registroId} and orgs/{orgId}/alunos/{alunoId}/historico/{registroId}. Attendance documents carry `scope: "student-frequency"` and their `orgId`, validated against the parent path on writes. All staff read attendance through student-scoped subcollections; managers and reception enumerate operational students, while professionals enumerate only linked students. Do not grant a collection-group read: a recursive group rule could expose a marked document placed at an unexpected path. Managers can read history for any student; professionals can read and create history only for linked students. Every new history record must use the authenticated UID as author. Reception cannot read or create history.

The Acessos tab remains available only to managers, with Firestore rules continuing to enforce that role. Replace the visible temporary-password field with generated credentials and a Firebase password-reset email so the manager does not view or transmit an initial password.

### Migration and rollout

Add a dry-run-by-default, idempotent migration script using Firebase Admin. It moves sensitive fields into fichas, moves attendance records under each student, and strips those fields from the operational documents. It reports conflicts and counts without changing data unless explicitly invoked with an apply flag.

Document a rollout sequence with a planned maintenance window: stop staff writes, back up Firestore, run and inspect the migration, deploy rules and functions, configure App Check and the function region, publish the frontend, then reopen writes. Do not run the migration, deploy rules/functions, or publish from this task.

### Dependencies and verification

Update semver-resolvable dependencies without forcing major upgrades. Replace the vulnerable npm SheetJS package with a patched maintained distribution or parser; upgrade jsPDF and a compatible AutoTable version. Re-run npm audit for production and development dependencies. Mask the Acessos password input and add coverage for its reset-email flow.

Add Firestore emulator rules tests for portal denial/authorization, role boundaries, frequency scope, and history scope. Add callable-function tests for invalid tokens, institution mismatch, malformed payloads, attachment ownership, and rate limits. Run existing unit tests, typecheck, lint, build, and dependency audit.

Commit a local Firebase Emulator setup to the repository: fixed demo project ID, Auth/Firestore/Functions ports, a fictional seed fixture for manager, receptionist, professionals, schools, students, tokens, attendance, and history, plus scripts to seed it and run the security suite. Include a demo env template and README commands. Keep all fixtures synthetic and omit real project IDs, credentials, and private data. Require Java 21 or later for the current Firestore emulator.

### Local emulator

The demo/test workflow runs only against project ID demo-ceeap-pi2 and local emulators. A seed command resets or overwrites only that demo emulator dataset. A security-test command starts the required emulators, runs the tests, and shuts them down. The Functions emulator may bypass App Check only when the Functions emulator runtime flag is set; deployed functions always enforce App Check.

## Constraints and risks

- No Firebase credentials or deployed-project access are available in this clone, so production configuration and deployed rules cannot be verified here.
- App Check, Cloud Functions deployment, and the data migration require owner-side Firebase setup. They remain unperformed.
- The proposed quota defaults are 20 submissions per token per hour and 100 per token per day; adjust them to match school traffic before deployment.
- This is a multi-part schema and permission change; any deployment must follow the documented migration order to avoid temporarily blocking staff or exposing old fields.

## Approval record

User approved the Cloud Functions, data-split, and migration design on 2026-11-28, then requested a committed local Firestore Emulator fixture and test command. The emulator setup is included as an approved addendum.
