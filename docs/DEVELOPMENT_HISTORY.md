# HUS development history

This records what merged, not the original roadmap or proof of a deployment.
PR open and merge dates are GitHub UTC dates; cited commit dates are also
expressed in UTC. Cycles overlap because features were developed in parallel.
The latest implementation reviewed here is staging commit
[`49afd9f`](https://github.com/Edzona/Hootus/commit/49afd9f).

| Cycle (2026, UTC) | GitHub activity | Delivered |
| --- | --- | --- |
| **Foundation and landing — Sep 08–Oct 22** | Initial commit [`39c6de9`](https://github.com/Edzona/Hootus/commit/39c6de9) Sep 08; [#1](https://github.com/Edzona/Hootus/pull/1) Oct 13–22; [#2](https://github.com/Edzona/Hootus/pull/2) Oct 20; [#3](https://github.com/Edzona/Hootus/pull/3), [#4](https://github.com/Edzona/Hootus/pull/4), [#5](https://github.com/Edzona/Hootus/pull/5), [#6](https://github.com/Edzona/Hootus/pull/6), [#7](https://github.com/Edzona/Hootus/pull/7) Oct 22 | Vite/React/Tailwind HUS landing page (#1); Express API, Supabase schema/RLS and typed SQL foundation (#2); profile photo and bio (#3); frontend design skill (#4). #6 moved email sign-in to a same-tab code. #5 and #7 promoted staging to main. |
| **Review and deployment hardening — Oct 22** | [`eb59490`](https://github.com/Edzona/Hootus/commit/eb59490), [`55f1297`](https://github.com/Edzona/Hootus/commit/55f1297); [October 23 review](code-review-2026-10-23.md) (date in the report) | Fixed campus PUT CORS and stale profile state after cross-tab sign-out. Follow-up simplified Vercel deployment and database connections. The review is historical; its findings do not describe the current tree by default. |
| **Rough2 marketplace and housing — Oct 24–Nov 16** | First Rough2 commit [`b648ebc`](https://github.com/Edzona/Hootus/commit/b648ebc) Oct 24; hub navigation [`384ce91`](https://github.com/Edzona/Hootus/commit/384ce91) and RSVP/listing presentation [`59babfb`](https://github.com/Edzona/Hootus/commit/59babfb) Oct 27; [#8](https://github.com/Edzona/Hootus/pull/8) Oct 29–Nov 16 | Connected the campus, marketplace and real-estate hubs and styled event details and listings. Introduced listing photo uploads and ownership checks, listing completion, and sold history. This cycle also shipped direct messaging and browser push to staging; those two features were subsequently removed by #11. |
| **Admin and role management — Nov 13–16** | [#9](https://github.com/Edzona/Hootus/pull/9) Nov 13–16; [#10](https://github.com/Edzona/Hootus/pull/10) Nov 14–16 | Built the admin-only desk and API for member, listing and feed oversight; added server/database-backed role changes for other members. |
| **Club Studio, partners and digest — Nov 16–17** | [#11](https://github.com/Edzona/Hootus/pull/11) Nov 16–17 | Delivered club page management, posts/events, member workflows, club creation requests and partner onboarding. Unified the listing UI; added explicit seller contact, in-app activity, and an optional daily email digest. Removed messaging, browser push and the student-ID requirement. |
| **Review fixes and moderator workflows — Nov 19–23** | [#12](https://github.com/Edzona/Hootus/pull/12) Nov 19; [#13](https://github.com/Edzona/Hootus/pull/13) Nov 19–23 | #12 corrected digest retry handling, category filtering before pagination, partner contact scope, founder protection, slugs and rejoining, and added admin listing pagination and UI fixes. #13 added the admin club desk, the moderator role, content reports and hide/restore/delete workflows. |
| **Coverage and launch preparation — Nov 23–29** | [#14](https://github.com/Edzona/Hootus/pull/14) Nov 23; [#15](https://github.com/Edzona/Hootus/pull/15) Nov 24; first frontend coverage and report-assignment commits [`e0691fe`](https://github.com/Edzona/Hootus/commit/e0691fe) and [`c995f11`](https://github.com/Edzona/Hootus/commit/c995f11) Nov 26; [#16](https://github.com/Edzona/Hootus/pull/16), [#17](https://github.com/Edzona/Hootus/pull/17) Nov 29 | Split backend unit and integration tests, expanded backend coverage, added frontend campus-data and email-code coverage and frontend CI. Added admin member search, staff reports inbox and admin report assignment. See [testing evidence](TESTING.md) and [requirements traceability](REQUIREMENTS.md) for the launch snapshot. |

## Promotions to main

- **2026-10-22 04:36 UTC — [#5](https://github.com/Edzona/Hootus/pull/5):**
  staging → main after the landing-page merge.
- **2026-10-22 22:09 UTC — [#7](https://github.com/Edzona/Hootus/pull/7):**
  staging → main after the email-code merge. The later deployment configuration
  fix [`55f1297`](https://github.com/Edzona/Hootus/commit/55f1297) is also on main.

PRs #2–#4 targeted main directly; they were not staging promotions. PRs #8–#17
merged into staging, not main. No later main promotion is recorded in the
reviewed Git history. Vercel deployment status and hosted configuration were
not verified.
