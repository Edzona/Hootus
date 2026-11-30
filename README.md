# HUS

HUS is an English-first campus marketplace and community hub for Temple
University Japan (TUJ). Students can browse goods, gigs and housing, contact
sellers, and keep up with clubs, events and local offers without needing a
Japanese phone number or bank account to sign up.

This README describes the current staging implementation. See
[development history](docs/DEVELOPMENT_HISTORY.md) for what has merged to
`main` and [requirements](docs/REQUIREMENTS.md) for what is still missing.

## What you can do

- **Sign in with an email code.** Students self-register with a verified
  `@temple.edu` address. Existing users sign in with a six-digit code in the
  same tab. Partners are onboarded by admins, not through student signup.
- **Browse, post and manage listings.** Marketplace covers sales and peer
  gigs; Real Estate covers housing. Add photos, edit your active listings,
  mark them sold or closed, and see your sold history. Request a seller's
  contact details from an active listing.
- **Find clubs, events and offers.** Follow clubs and like or save posts.
  Club Studio lets authorized managers publish posts and events, update
  their page and review membership. Members can request new clubs.
- **Keep up with activity.** Read in-app notifications and opt into a daily
  email digest where delivery is configured.
- **Administer and moderate.** Admins manage members, roles, listing/feed
  content, clubs and partners. Admins and moderators triage content reports;
  admins can assign open reports to staff.

Event RSVPs have API support but no active member-facing control. Capacity
limits, ticketing, in-app payments, real-time chat, meetup maps, installable
PWA and browser push are not part of the current app. The landing page's
early-access waitlist is a prototype and does not store submissions.

## Stack and repository layout

| Path | Purpose |
| --- | --- |
| [`frontend/`](frontend/) | React 18, Vite and Tailwind CSS; Supabase Auth browser client |
| [`backend/`](backend/) | Node.js 22+, Express 5 and TypeScript; Zod validation and PgTyped queries |
| [`supabase/`](supabase/) | PostgreSQL migrations with row-level security (RLS), SQL queries, Storage policies, Auth templates, local seed and SQL assertions |
| [`docs/`](docs/) | Testing evidence, dated development cycles and requirements traceability |
| [`vercel.json`](vercel.json) | Vercel service routing and digest schedule |

The browser uses Supabase for Auth and authorized photo uploads; application
tables remain behind the Express API. The API sets the verified user identity
inside a transaction with a restricted database role and RLS.

### API areas

Health (`/health`, `/api/health`) and email-code requests
(`/api/auth/signup`, `/api/auth/signin`) are public. Member routes are grouped
under `/api/profile`, `/api/listings`, `/api/feed`, `/api/campus`,
`/api/notifications` and `/api/reports`. Staff routes use `/api/admin` and
`/api/moderation`. Digest send uses a cron bearer secret; unsubscribe links
use a signed token. See the [API route reference](backend/README.md#routes)
for methods and access rules.

## Local setup

Use **Node.js 22 or newer**, npm, and Docker for Supabase. From the repository
root, install the pinned CLI and start Supabase:

```sh
npm ci
npx supabase start
npx supabase status -o env
```

Keep the status output local. On a fresh local stack the CLI applies committed
migrations and the development seed. Do not reset an existing database to
run the app or its checks.

In separate terminals, run the following from the repository root. Copy each
example only if its local `.env` does not already exist, then fill it in before
starting its package.

```sh
cd backend
npm ci
test -e .env || cp .env.example .env
# Configure .env (see below), then:
npm run dev
```

```sh
cd frontend
npm ci
test -e .env || cp .env.example .env
# Configure .env (see below), then:
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite proxies `/api` to the local
Express server (port 5000 by default). Read local sign-in codes in Mailpit
(`MAILPIT_URL` from Supabase status). The backend dev script runs SQL generation
first, so it needs a running, migrated local database.

### Environment variables

| Location | Names | Use |
| --- | --- | --- |
| Backend runtime | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL` | Use the local API URL and public key from Supabase status for local development. `DATABASE_URL` must use the restricted server login, not the owner login. See the [backend setup](backend/README.md#run-locally). |
| Backend local tooling | `SQL_GENERATION_DATABASE_URL`, `MAILPIT_URL` | Use the local owner URL (`DB_URL` from status) for PgTyped and fixtures. `MAILPIT_URL` is an optional test override. Do not configure either in production. |
| Backend server settings | `PORT`, `NODE_ENV`, `CORS_ORIGINS`, `DEBUG` | Optional runtime settings; use exact frontend origins when configuring CORS. |
| Backend digest | `CRON_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `NOTIFICATION_LINK_URL`, `PUBLIC_API_URL` | Enable the scheduled digest and configure delivery and Activity/unsubscribe links. `SMTP_FROM` is required when `SMTP_HOST` is configured. |
| Frontend | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_URL`, `API_PROXY_TARGET` | Configure the public Auth client. Leave `VITE_API_URL` unset for the local proxy or combined Vercel project. Set `API_PROXY_TARGET` only if using a nondefault local API address. |

Never commit local `.env` files. Frontend `VITE_*` variables are public at build
time; never put a database password, service-role key or SMTP secret there.

## Testing

- **Backend:** `npm run check` runs the PgTyped freshness check, TypeScript
  build and unit suite. With local Supabase available, run
  `npm run test:integration` separately.
- **Frontend:** run `npm run lint`, `npm test`,
  `npm run test:integration` (isolated build) and `npm run build`.
- **Launch baseline (2026-11-30 JST):** 264 backend unit tests, 62 backend
  integration results including parent tests, 13 frontend unit tests and
  one frontend build test passed. Both standalone SQL scripts also passed.

See the [test strategy and inventory](docs/TESTING.md) for setup, exact
results and known gaps, and [requirements and test cases](docs/REQUIREMENTS.md)
for implementation and test links by requirement.

## Deployment

The root [Vercel config](vercel.json) builds two services in one project.
`/api` goes to Express via [`backend/src/app.ts`](backend/src/app.ts); other
paths go to the Vite frontend. It schedules `/api/digest/send` at 23:00 UTC
daily. There is no root `api/index.ts`.
[`backend/api/index.ts`](backend/api/index.ts) exports the app for the
[separate-project option](backend/README.md#vercel), without calling
`listen()`; `backend/src/server.ts` is the local server entry point.

For hosted environments, apply the committed migrations in order, exclude
the local seed, and use the restricted login through the Supabase transaction
pooler. Configure the hosted signup and magic-link templates to send email
codes, keep email confirmation enabled and configure preview and production
environment variables separately. Check cron, email and Storage in a hosted
preview before promoting staging; the local build is not deployment evidence.

Start feature branches from `staging`, open PRs into `staging`, and promote a
verified staging snapshot to `main` (production). The
[development history](docs/DEVELOPMENT_HISTORY.md) records completed cycles
and branch promotions.
