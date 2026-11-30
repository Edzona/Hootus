# HUS testing

## What each layer proves

- **Backend unit:** Node's test runner via `tsx`, with fake Auth/database
  dependencies for controller, middleware and helper behavior. No Supabase
  instance required. `npm run check` runs `sql:check`, TypeScript compilation
  and the unit suite in that order; a failed SQL check prevents the later steps.
- **Backend integration:** HTTP requests to the Express app on a local test
  port, with real local Supabase Auth, Storage, Postgres and Mailpit where
  applicable. The suite creates and cleans up its own fixtures. The digest
  delivery test forces an SMTP connection failure on a closed local port;
  it does not send production mail.
- **Frontend:** Unit tests cover pure data and sign-in helpers. The integration
  test builds an isolated copy of the frontend with frontend dependencies and
  shared backend types, not a browser session. The
  [Frontend workflow](../.github/workflows/frontend.yml) runs lint, unit tests,
  the isolated build test, the normal build and the browser suite on matching
  paths. Staging has no backend workflow configured.
- **Frontend browser (Playwright, Chromium):** The production build served by
  `vite preview`, with every `/api/*` response mocked in the `{ data }` /
  `{ error: { code, message } }` contract and a seeded fake Supabase session.
  Each test records every `/api` request (method, path, query) and asserts
  exact counts, because each authenticated call costs one serverless invocation
  plus two database transactions. Polling is driven by a fake clock. A request
  to the Supabase host, or an unmocked `/api` call, fails the test. This proves
  frontend request budgets and UI gating only; it does not exercise the backend,
  Auth or RLS.
- **Database SQL assertions:** Standalone transactional exercises for RLS and
  activity/digest behavior. Failures raise exceptions; fixture changes roll
  back. These are not discovered by the Node test runners.

## Run locally

Use Node 22 or newer (Node 24 was used for the launch run). Install dependencies
once with `npm ci` in the repository root, `backend/` and `frontend/`.

For database-backed checks, follow the [local setup](../README.md#local-setup)
and start the pinned Supabase CLI from the repository root with
`npx supabase start`. Configure `backend/.env` against that local stack.
`DATABASE_URL` uses the restricted server login; `SQL_GENERATION_DATABASE_URL`
uses the local owner for PgTyped and fixtures. Use the local Supabase API URL and
publishable key, and keep Mailpit running. Never use hosted credentials or
reset an existing database to run checks.

```sh
# From backend/
npm run check             # PgTyped freshness, TypeScript, unit tests
npm run test:integration  # RUN_INTEGRATION=1 is set by the script

# Without Supabase (from backend/)
npm run build
npm test
```

```sh
# From frontend/
npm run lint
npm test
npm run test:integration
npm run build
npm run test:e2e          # builds, then serves vite preview on 127.0.0.1:4173
```

The browser suite needs no Supabase stack or credentials; it uses a dummy local
URL and publishable key. Install its browser once with
`npx playwright install chromium`, and keep port 4173 free. Each run writes an
HTML report to `frontend/playwright-report/index.html`, a trace per test to
`frontend/test-results/<test>-chromium/trace.zip` (open with
`npx playwright show-trace`), and the recorded request counts to
`frontend/test-results/request-counts.jsonl`. All three are git-ignored.

Both packages also offer `npm run test:coverage` for their unit suite. Backend
coverage excludes generated queries; neither command measures integration or
browser coverage. For the SQL assertions, use the local disposable migrated
database and the repository's local-only SQL runner from `backend/`:

```sh
node scripts/apply-local-sql.mjs ../supabase/tests/access_control.sql
node scripts/apply-local-sql.mjs ../supabase/tests/listing_notifications.sql
```

## Launch run — 2026-11-30 (Japan time)

Staging baseline `49afd9f`, Node `v24.22.3`, Supabase CLI `2.121.0`.
The local Docker stack started, applied migrations and seeded a new local
database; no database was reset. Local configuration was injected into the
backend test process without recording credentials.

| Check | Observed result |
| --- | --- |
| Backend `npm run check` | Generated SQL types up to date; TypeScript build succeeded; **264 passed, 0 failed, 0 skipped** |
| Backend `npm run test:integration` | **62 passed, 0 failed, 0 skipped** (51 leaf cases and 11 parent tests) |
| Frontend `npm run test:coverage` | **13 passed, 0 failed, 0 skipped**; the same unit files as `npm test`. Loaded files: 98.65% lines, 98.15% branches, 92.31% functions. |
| Frontend `npm run test:integration` | **1 passed, 0 failed, 0 skipped** |
| Frontend `npm run lint`, `npm run build` | ESLint exited successfully; Vite built successfully |
| Standalone SQL assertions | Both scripts completed without errors (**8 assertion blocks each**) |

The browser suite was added after this run and is not part of it. On its
branch, `npm run test:e2e` reported **19 passed, 0 failed, 0 skipped**.

### Request budgets locked in by the browser suite

| Scenario | `/api` requests |
| --- | --- |
| Landing page, signed out | 0 |
| `#/dashboard` cold load | 4: `/campus?limit=100`, `/feed?limit=30`, `/notifications?limit=30`, `/profile/me` |
| `#/dashboard` → `#/clubs` → `#/events` → `#/activity` | 0 `/notifications`, 0 `/campus` (was 3 `/notifications` before the `useNotifications` fix) |
| 60 s idle on `#/dashboard` | 4 `/notifications`, 4 `/campus` |
| 60 s with the tab hidden | 0 |
| Tab becomes visible again | 1 `/notifications`, 1 `/campus` |
| `/profile/me` on `#/dashboard` cold load | 1 |
| `/profile/me` on `#/profile` cold load | 2 |
| Events & Offers tab opened 3 times | 3 `/feed`, plus 1 on cold load |

The last two rows are current baselines, not targets. Changing any number here
means changing the matching assertion in
[budgets.spec.js](../frontend/tests/e2e/budgets.spec.js).

## Test inventory

Unit counts are test cases, not `describe` groups. Integration files with
subtests are shown as **cases** (leaf tests); the Node summary also counts one
parent test for each of those files. SQL counts are assertion blocks, not
individual assertions. Test helpers are not suites.

### Backend unit

| File | Cases | Scope |
| --- | ---: | --- |
| [admin.test.ts](../backend/tests/unit/admin.test.ts) | 18 | Member filters, roles, reports, clubs, listings and controller response contracts |
| [auth.test.ts](../backend/tests/unit/auth.test.ts) | 17 | School email/name validation, OTP request options, existing users, provider errors |
| [authMiddleware.test.ts](../backend/tests/unit/authMiddleware.test.ts) | 15 | Bearer parsing, Auth claim errors and role guards |
| [campus.test.ts](../backend/tests/unit/campus.test.ts) | 17 | Campus payload, actions, memberships, studio operations and controller error mapping |
| [digest.test.ts](../backend/tests/unit/digest.test.ts) | 33 | Signed tokens, email rendering/configuration and disabled runner |
| [digestController.test.ts](../backend/tests/unit/digestController.test.ts) | 13 | Missing/invalid cron credentials and invalid unsubscribe tokens |
| [domain.test.ts](../backend/tests/unit/domain.test.ts) | 8 | Schema/enum agreement for roles, categories, actions and feed kinds |
| [env.test.ts](../backend/tests/unit/env.test.ts) | 18 | Required variables, restricted login, defaults, optional digest configuration and secret-safe errors |
| [errorHandler.test.ts](../backend/tests/unit/errorHandler.test.ts) | 6 | HTTP error contracts, JSON parse errors and unexpected error handling |
| [errors.test.ts](../backend/tests/unit/errors.test.ts) | 11 | HTTP errors and PostgreSQL error-code mapping |
| [feed.test.ts](../backend/tests/unit/feed.test.ts) | 13 | Event/perk validation, role and manager checks, and response mapping |
| [helpers.test.ts](../backend/tests/unit/helpers.test.ts) | 6 | Typed authentication assertions and private author-field mapping |
| [listings.test.ts](../backend/tests/unit/listings.test.ts) | 11 | Filtering, creation/editing, photo ownership, contact/status errors and history |
| [moderation.test.ts](../backend/tests/unit/moderation.test.ts) | 8 | Report targets, assignment/status filters, visibility and decision validation |
| [notifications.test.ts](../backend/tests/unit/notifications.test.ts) | 1 | Notification ID validation |
| [profile.test.ts](../backend/tests/unit/profile.test.ts) | 13 | Bio limits, avatar ownership, own profile and digest preference |
| [requestLogger.test.ts](../backend/tests/unit/requestLogger.test.ts) | 11 | Request IDs, severity, timing, redaction, aborts and no duplicate logs |
| [validate.test.ts](../backend/tests/unit/validate.test.ts) | 6 | Body/query/param parsing and validation error details |
| [validation.test.ts](../backend/tests/unit/validation.test.ts) | 39 | Shared pagination, organization field and photo validation |

### Backend integration

| File | Cases | Scope |
| --- | ---: | --- |
| [admin-clubs.test.ts](../backend/tests/integration/admin-clubs.test.ts) | 5 | Club desk access, safe fields, CRUD, founder transfer and partner protection |
| [admin.test.ts](../backend/tests/integration/admin.test.ts) | 13 | Admin access, private member search, role changes, listing/feed moderation, club requests and partner onboarding |
| [auth.test.ts](../backend/tests/integration/auth.test.ts) | 4 | Invalid tokens, signup/sign-in privacy and actual email-code verification |
| [campus.test.ts](../backend/tests/integration/campus.test.ts) | 5 | Actions, privacy, persistence, memberships, founder protection and club requests |
| [database.test.ts](../backend/tests/integration/database.test.ts) | 2 | Browser denial and transaction identity isolation, rollback and RLS |
| [digest-delivery.test.ts](../backend/tests/integration/digest-delivery.test.ts) | 1 | Failed SMTP delivery and restoration of the retry window |
| [digest.test.ts](../backend/tests/integration/digest.test.ts) | 2 | Cron guard and signed unsubscribe persisted in Postgres |
| [feed.test.ts](../backend/tests/integration/feed.test.ts) | 3 | Event/perk publisher permissions, privacy and role changes on an existing session |
| [http.test.ts](../backend/tests/integration/http.test.ts) | 1 | Health, protected routes, CORS preflight, invalid JSON and 404s |
| [listings.test.ts](../backend/tests/integration/listings.test.ts) | 5 | Spoofed ownership, Storage ownership, persistence, pagination, contact scope and listing lifecycle |
| [logging.test.ts](../backend/tests/integration/logging.test.ts) | 1 | HTTP request correlation, timing, severity and safe logging |
| [moderation.test.ts](../backend/tests/integration/moderation.test.ts) | 4 | Report privacy, assignments, hide/restore and deletion |
| [notifications.test.ts](../backend/tests/integration/notifications.test.ts) | 2 | Listing/club notification generation, scope and read state |
| [profile.test.ts](../backend/tests/integration/profile.test.ts) | 3 | Profile privacy, avatar/bio ownership and database email uniqueness |

### Frontend and standalone SQL

| Layer | File | Cases | Scope |
| --- | --- | ---: | --- |
| Frontend unit | [authRedirect.test.mjs](../frontend/tests/unit/authRedirect.test.mjs) | 5 | Dashboard redirect and auth-event/hash handling |
| Frontend unit | [campusData.test.mjs](../frontend/tests/unit/campusData.test.mjs) | 5 | Normalization of collections, listings, dates and relative times |
| Frontend unit | [codeVerification.test.mjs](../frontend/tests/unit/codeVerification.test.mjs) | 3 | Six-digit code format and verification error messages |
| Frontend integration | [build.test.mjs](../frontend/tests/integration/build.test.mjs) | 1 | Build with only frontend package dependencies and the shared types |
| Frontend browser | [budgets.spec.js](../frontend/tests/e2e/budgets.spec.js) | 7 | Exact `/api` request counts for landing, dashboard cold load, navigation, idle polling, hidden tab, `/profile/me` and `/feed` |
| Frontend browser | [roles.spec.js](../frontend/tests/e2e/roles.spec.js) | 5 | Admin/moderation UI gating per role with no privileged requests, a 403 that is not applied optimistically, and the campus loading window until the role is known |
| Frontend browser | [session.spec.js](../frontend/tests/e2e/session.spec.js) | 4 | 401 from `/campus`, sign-out stopping all polling, network failure message and no console errors when leaving mid-request |
| Frontend browser | [listings.spec.js](../frontend/tests/e2e/listings.spec.js) | 3 | "Load more" offset and duplicate removal, one request per filter change, and photo cleanup after a failed create (Storage mocked) |
| SQL | [access_control.sql](../supabase/tests/access_control.sql) | 8 | Transactional assertions for signup, role escalation, ownership, feed access, browser grants and server privileges |
| SQL | [listing_notifications.sql](../supabase/tests/listing_notifications.sql) | 8 | Listing and followed-club activity, privacy, read state and digest claims |

## Known gaps

- The browser suite mocks the API, Auth and Storage, so no automated test
  drives the real stack end to end: verify same-tab email sign-in, photo
  selection/compression, marketplace/contact flows, Club Studio, report
  assignment and keyboard/mobile behavior in an isolated staging environment.
  Role gating in the browser suite is UI only; server permissions are covered
  by the backend integration and SQL tests.
- Known request duplication is recorded, not fixed: `/profile/me` is fetched
  per component, `/campus` and `/notifications` poll separately, and `/feed`
  refetches on each switch to Events & Offers.
- Local tests do not verify hosted Supabase email templates, Storage settings,
  Vercel routing/cron or real SMTP delivery. Smoke-test the deployed preview
  and confirm its configuration before promoting staging.
- Test names are linked to specific requirements in
  [requirements traceability](REQUIREMENTS.md). An implementation path alone
  is not evidence of test coverage for that surface.
