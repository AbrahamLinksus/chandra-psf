# High-level design — Chandra Honda PSF (phase 2: production)

> CR-1. System view only; module detail is in `docs/LLD-phase2.md` (sections 15–27) and `docs/LLD-phase2-reports.md` (section 28), phase-1 modules in `docs/LLD.md` (§0–§14). Product rules: `docs/SPEC.md`. Diagram source: `.results/lld/dataflow-phase2.mmd`.

## Problem & goal
Turn the browser-only demo into the dealership's production system: one shared server and database, real staff sign-in, several branches whose data is kept apart, job cards typed in by support, customer links that work on any phone, DPDP basics (notice, 3-year retention, access/erasure, backups). Starts empty: question set v1 + one main admin.

## Users & main use cases
| User | Main use cases (SPEC) |
|---|---|
| Customer (anonymous) | Open `/f/<code>`, answer, submit once (US-07–11) |
| Support (one branch) | Sign in, find/enter job card, generate/resend/regenerate/cancel link, watch status (US-01–06, 26) |
| Branch admin (one branch) | Analytics, alerts, responses, audit, advisors, support users of their branch (US-12–21, 25, 27) |
| Main admin (all branches) | All of the above across branches + branches, admin accounts, privacy requests (US-24, 30) |
| Maintainer (not an app role) | Setup, first admin, recovery, migrations, restore (US-23, 32) |
| Vercel Cron (machine) | Daily clean-up (US-31) |

## Scope
- In: SPEC phase 2 (31 production stories), go-live gate §12.1; CR-3 adds US-33 – US-36 (advisor reports, section below).
- Out: SPEC §11 (email/SMS, DMS, WhatsApp API, custom domain at launch, bulk export, 2FA).

## Success metrics
SPEC §12 Definition of done; customer form < 2 s on 4G; staff lists < 1 s; Overview < 2 s; US$ 0 until the gate, ≈ US$ 20–45/month after.

## Parts
| Part | Runs on | Responsibility | Talks to |
|---|---|---|---|
| Next.js app — pages | Vercel (static + client JS) | Same phase-1 screens (client components) over the `DataAccess` interface | RPC route |
| Next.js app — `src/proxy.ts` | Vercel (Node) | Optimistic check only: no session cookie on a staff path → redirect `/sign-in?next=`; never touches the DB | — |
| Next.js app — RPC route `/api/rpc/[repo]/[method]` | Vercel Functions (Node) | The only data door: origin check, input zod, session verify + touch, role + branch scope, rate limits, then the server repo | Neon |
| Next.js app — cron route `/api/cron/daily` | Vercel Functions, called by Vercel Cron 1×/day | Retention erasure, purge deleted, expire sessions/attempts; bearer `CRON_SECRET` | Neon |
| Neon Postgres | Neon (region nearest India, e.g. Singapore) | All data; schema only by versioned migrations; point-in-time restore (6 h free, 7 days paid) | — |
| Maintainer scripts `scripts/admin.ts`, `scripts/migrate.ts` | Maintainer laptop / Vercel build | Setup on empty DB, one-time password re-issue, recovery; migrations | Neon (direct URL) |
| WhatsApp | Customer's/staff phone | `wa.me` deep link only; no account | — |

## Data flow
```mermaid
flowchart LR
  subgraph Staff_device[Staff browser]
    SUI[Support / admin screens] --> RDA[Remote DataAccess + poller]
  end
  subgraph Customer_phone[Customer phone]
    FORM[/f/code form/]
  end
  subgraph Vercel
    PX[proxy.ts: cookie present?] -.redirect.-> SUI
    RPC[/api/rpc/repo/method: verify session, scope, rate limit/]
    SRV[Server repos §17 + domain §1]
    CRON[/api/cron/daily: Bearer CRON_SECRET/]
  end
  DB[(Neon Postgres: branches, users, sessions, job_cards, visits, link_tokens, responses, alerts, audit)]
  RDA -- POST JSON + session cookie --> RPC
  FORM -- POST JSON, code in body --> RPC
  RPC --> SRV --> DB
  VC[Vercel Cron 03:00 IST] --> CRON --> DB
  SUI -- wa.me link with /f/code --> WA[WhatsApp] --> FORM
  MT[Maintainer scripts] -- direct URL --> DB
  SRV -. erasure ids, no personal data .-> LOGS[(Host logs)]
```

## Trust boundaries
| Boundary | Who crosses | Allowed | Controls |
|---|---|---|---|
| Internet → public | anyone with a link | `feedback.getVisitByToken/markOpened/submitResponse`, `auth.signIn`, `auth.currentUser`, `/privacy` | Code = 32 random bytes, only its SHA-256 stored; returns only that visit's name, model, reg. no, date; per-link limits 30 opens + 5 submits/h, 300 req/h per IP; `Referrer-Policy: no-referrer` |
| Internet → staff | signed-in staff | every other RPC | httpOnly Secure SameSite=Lax session cookie; token hashed in DB; idle 2 h / 12 h, 7 d max; JSON-only POST + Origin check (CSRF); role + branch scope on every call; out of scope → `NOT_FOUND`/`FORBIDDEN`, no partial data |
| Staff → sensitive action | admins | edit/delete/restore response, erase customer | Step-up password on the server; 5 wrong/15 min → signed out; audit |
| Vercel Cron → cron route | scheduler | clean-up only | `Authorization: Bearer CRON_SECRET`, constant-time compare; idempotent, batched |
| Maintainer → DB | maintainer | setup, re-issue, recovery, migrations, restore | Direct URL held only by maintainer; `init` refuses when users exist; every action audited as `system` |
| App → providers | Vercel, Neon | store and process data | Secrets only in Vercel env; data may be outside India (stated in the notice) |

## Branch scoping model
Every staff request gets a `Scope` from the session user, never from the client: `support`/`branch_admin` → `{ branch: user.branchId }`; `main_admin` → `{ all }`, optionally narrowed by a `branchId` filter. Every server query on branch-owned rows (`job_cards`, `visits`, `responses` via visit, `alerts`, `advisors`, `users`, `audit_log`) adds the scope predicate through one helper (LLD §19). A row outside scope is indistinguishable from a missing row (`NOT_FOUND`). Links belong to the branch (G-8): any support user of the branch acts on any of its links.

## Auth & session model
Hand-rolled DB sessions (LLD §18): sign-in checks an argon2id hash → random 32-byte token in the cookie, SHA-256 of it in `sessions`. Each RPC re-reads the session (no trust in the proxy or layouts). The idle clock moves only on user activity (writes, or reads the client flags as user-driven), not on background polling, so an unattended desk signs out on time. Sessions are deleted on sign-out, deactivation, password reset, role/branch change and own password change (other sessions). Lockout: 5 failed sign-ins per email per 15 min, cleared by an admin reset; 30 per IP per 15 min. Temporary and one-time passwords force "Set your password".

## Live refresh
Polling, not push: every 30 s (`NEXT_PUBLIC_POLL_SECONDS`) only while the tab is visible and used in the last 15 min; once on return. No polling on public pages. Lets Neon sleep at night (G-6).

## Free now, paid later (no code change)
| Item | Free (build + test, staff test data only) | Paid (go-live gate) | Change needed |
|---|---|---|---|
| Hosting | Vercel Hobby (non-commercial only) | Vercel Pro | Plan in dashboard |
| Database | Neon Free: 1 GB, 100 CU-h/month, 6 h restore, autosuspend | Neon Launch: 7-day restore window | Plan + history-retention setting in Neon console; same connection string |
| Cron | Daily, ±1 h | Same entry, precise | None |
| Function logs | short retention (~1 h, unverified) | ~1 day (unverified) | None: erasure re-apply uses the DB journal, LLD §26 |
| Backups | Neon 6 h restore only; no real data allowed | Neon point-in-time restore 7 days; rehearsal | None (LLD §26) |
| Poll cadence | 30 s | 30 s or lower | Env var only |

## Go-live gate (SPEC §12.1) — technical checks
1. Vercel Pro + Neon paid; Neon history retention = 7 days; a partial restore rehearsed (DEPLOY.md).
2. Env: `APP_URL` = production address; `NEXT_PUBLIC_COMPANY_NAME`, `NEXT_PUBLIC_PRIVACY_PHONE`, `NEXT_PUBLIC_PRIVACY_EMAIL`, `NEXT_PUBLIC_DEALER_PHONE` hold real values (`pnpm golive:check` fails on placeholders).
3. First main admin created and has set their password.
4. Demo Vercel project taken offline (LLD §27).
5. Privacy notice legally checked (owner, outside the app).

## Milestones
| # | Milestone | Outcome |
|---|---|---|
| M3 | Empty system you can sign into | Schema + migration, server data access + RPC, auth/sessions/lockout, branches, advisors, users, setup script, proxy; deployed on free plans |
| M4 | Support → customer loop across devices | Job card entry, hashed links with resend, public form on any phone, alerts, polling |
| M5 | Admin console, privacy, clean-up, go-live readiness | Scoped analytics/alerts/responses/audit, customer search/export/erase, daily cron, DEPLOY.md, demo code removed, gate checks |

| M7 | Advisor reports (CR-3, D-54) | An admin opens any advisor of their scope, picks 7 days – 12 months or custom dates and sees numbers vs the previous period, trend, category cards and flagged responses; Matrix of advisors × months coloured by score band; clean print / PDF |

## CR-3 · Advisor reports (analytics extension, no new tables)
Goal: a numeric per-advisor performance report over days, weeks or months (client request, D-54). Scope in: SPEC US-33 – US-36, F-11, S-31 – S-38. Scope out (unchanged non-goals plus): stored or scheduled reports, emailed PDFs, a Matrix print layout, bulk export, new tables or materialised totals.

Success metrics: report and Matrix answer < 2 s for any period up to 3 years / 24 months, all branches (SPEC §9); every number equals the Overview's number for the same advisor and dates (same metric functions); zero out-of-scope data in any response (S-34).

| Module | Responsibility | Talks to |
|---|---|---|
| Domain metrics (extend `src/domain/metrics`) | Pure functions: period resolution (presets 7/30/90/365 days, previous same-length period), bucket choice (day ≤ 31 d, week ≤ 92 d, month), per-advisor report (core, volume, problems, category scores, flagged list) and the advisors × months matrix, reusing the existing score, category and response-rate functions (no 3-response minimum here); score band function (≥ 75 / 50–74 / < 50) shared with the Overview cards | — (pure) |
| Server analytics repo (extend) | Load the advisor's (or the scope's) job cards, visits, live responses and alerts for the period and the previous period by **service date**, apply the branch `Scope` predicate (LLD §19), return the report / matrix shapes; unknown or out-of-scope advisor → `NOT_FOUND` | Neon |
| RPC (`/api/rpc/analytics/advisorReport`, `…/advisorMatrix`, names for the architect) | Admin-only (support → 403), zod input (advisor id, period or from/to, months, branch, metric), session + scope as every admin call | Server analytics repo |
| Data access interface + client hook | New methods on the analytics part of `DataAccess`; TanStack Query hooks with the G-6 refresh rule | RPC |
| Feature `admin-advisor-reports` (new screens) | Tabs Matrix / Advisor report, pickers in the URL, headline groups, trend chart, category cards + side panel reused from T-44, flagged list, Matrix table, print stylesheet | Data access |
| Admin shell + Overview (small changes) | "Advisor reports" menu item; advisor name links in the Overview Advisor performance table | — |

Data flow:
```mermaid
flowchart LR
  OV[Overview advisor table: name link] --> RP
  NAV[Admin menu: Advisor reports] --> MX
  subgraph Browser[Admin browser]
    MX[Matrix tab: metric, months, branch] -- tap name/cell --> RP[Advisor report: period picker]
    RP -- Print --> PR[Print layout: A4, no names]
  end
  MX -- advisorMatrix --> RPC[/RPC: session, admin role, Scope, zod/]
  RP -- advisorReport --> RPC
  RPC --> REPO[Server analytics repo: rows by service date, scope predicate]
  REPO --> DB[(Neon: job_cards, visits, responses, alerts — existing tables)]
  REPO --> DM[Domain metrics: period, buckets, scores, bands]
  DM --> RPC
```
(Source also in `.results/hld/hld.mmd`.)

Story → module mapping:
| Story | Modules |
|---|---|
| US-33 period numbers vs previous | Domain metrics, Server analytics repo, RPC, Data access, Feature screens |
| US-34 trend, category cards, flagged list | Domain metrics, Server analytics repo, Feature screens (T-44 card grid + side panel reused) |
| US-35 Matrix | Domain metrics (matrix, bands), Server analytics repo, RPC, Feature screens |
| US-36 print, navigation, scope | Feature screens (print stylesheet), Admin shell + Overview, RPC (scope, 403 / NOT_FOUND) |

Risks & assumptions (CR-3):
- Computing in TypeScript over raw rows (as the Overview does) for a 24-month all-branches Matrix may approach the 2 s target; measure on preview data, then move the per-month aggregation into SQL or add an index on `job_cards (branch, advisor, service_date)` (a migration, architect's call; no new table).
- The report and the Overview must agree to the digit: both must call the same metric functions; only the 3-response minimum differs (Overview ranking keeps it, SPEC F-5).
- Browser print differs between Chrome and Safari; the print layout is checked by a screenshot of the print media in Chrome only *(assumed)*.
- Personal data: the screen list shows customer names (as Responses does); the print layout drops names and phones, so a saved PDF holds no customer identity.

## Risks & assumptions
- Vercel Hobby forbids commercial use: real customers only on Pro (already the gate).
- Neon Free 100 CU-h: polling during ~12 staff hours/day fits only just; the idle-tab rule is mandatory.
- Hobby function-invocation allowance vs polling (unverified): fine for test traffic; real traffic runs on Pro.
- `@node-rs/argon2` on Vercel not verified first-hand: preview smoke test in M3; fallback `@noble/hashes` argon2id.
- Raw link codes appear in Vercel request logs (URL path), kept briefly; accepted (only hashes in the DB).
- Analytics computed in TypeScript over the filtered period's rows; a 3-year all-branches range may exceed 2 s (move aggregation to SQL if measured).
- Drizzle 0.45 → v1 later changes the migration folder format (one planned upgrade).
