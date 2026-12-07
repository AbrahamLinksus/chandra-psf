# STATE — chandra-psf

> Source of truth for resuming. Updated after every task.

| Field | Value |
|---|---|
| Problem | Mobile-first post-service feedback (PSF) system for Chandra Honda: WhatsApp links → step form → admin analytics + alerts. Demo phase = clickable UI on mock data, built to become fully interactive later. |
| Repo | AbrahamLinksus/chandra-psf (public) |
| Local folder | C:/Users/Jake/chandraProject (Windows 11, Git Bash; worktrees in C:/Users/Jake/chandraProject-wt/; start sessions in C:/Users/Jake/chandraProject) |
| Status | In progress (CR-4 merge blocked) |
| Stage | 7 Build — M7 approved (D-59) |
| Design | one design step (one Next.js app, no outside services) |
| Plugin | dev-team-setup 1.1.0 |
| Runners | on |
| Owner mode | developer |
| Size | large (phase 2) · signals: backend, auth, database, multi-user, deployment · 31 tasks |
| Milestone | M8 · Overall score (CR-4) — CR approved, not merged |
| Next step | CR-4 (docs only) cannot merge: check.sh fails on 6-7 older e2e specs since 2026-12-07 (admin-overview, advisorReportPeriod, admin-alerts, admin-responses, walkthrough screens) on an idle machine; suspected date drift. Debug on main, fix, then merge CR-4 and build T-53 (wip/T-53 created from main, needs sync after CR-4). |
| Started | 2026-11-21 17:35 +05:30 · Budget 0 (no cap) |
| Approval mode | batch-low-risk (D-49 overnight autopilot ended at the handover card, which needs the owner) |
| Cost mode | fast (owner 2026-11-26: speed until the demo; minors later) |
| Visuals | installed (capture.py ready) |
| Last updated | 2026-11-26 07:29 +05:30 (handover approved, project complete) |

## Team
| Agent | Model | Why on this project |
|---|---|---|
| frontend-coder | Sonnet | all screens, shadcn/ui, Recharts |
| backend-coder | Sonnet | domain fns, data layer, store, seed script |
| tester | Sonnet | Vitest + Playwright (multi-tab, 360px) |
| reviewer | Opus (Sonnet low-risk, balanced) | read-only review |
| debugger | Opus (Sonnet low-risk, balanced) | failures |
| docs | Haiku | README, handover |
| devops | Sonnet | Vercel deploy |

## Open work
- Tasks in progress live on `wip/*` branches (see `taskgit.sh list`); their step states are in each branch's TASK_PROGRESS.md.

## Batch queue (low-risk cards waiting for the batch card)
- empty

## Open decisions (waiting for the owner)
- none

## How to run
```bash
pnpm install
git config core.hooksPath .githooks          # once per clone (pre-commit hook)
PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=ubuntu24.04-x64 pnpm exec playwright install chromium   # Arch fallback
pnpm dev                                     # http://localhost:8000
CHECK_NO_COVERAGE=1 scripts/check.sh         # all quality gates
# gitleaks v8.30.1 lives at ~/.cache/chandra-psf/tools/gitleaks (shared by all worktrees; new machine: copy it there)
```

## Known minors
- Lockout counts failures per email for 15 min and a correct sign-in does not reset them — confirm against SPEC (≈5 min check)
| Task | Where | Fix | Size |
|---|---|---|---|
| T-15 | src/server/env.ts | drop runtime DATABASE_URL_UNPOOLED requirement (review m-8; src + test change) | ≈5 min |
| T-15 | review minors m-3, m-11, m-13, m-17 | optional/larger items in .results T-15 review (copied below at merge) | ≈10 min |
| T-15 | T-24/T-25 erasure | must use SET LOCAL for psf.redact on pooled connections (review m-2) | ≈2 min |
| T-15 | docs/LLD-phase2.md §16 | getDb returns Promise<Db>, LLD says Db (review m-4) | ≈2 min |
| T-18 | src/server/rpc clientIp | trusts first X-Forwarded-For entry; confirm Vercel overwrites XFF or use x-real-ip / request.ip | ≈5 min |
| T-18 | src/server/rpc auth.ts | signOut / signInAsDemo marked public vs LLD | ≈2 min |
| T-18 | src/server/rateLimit.ts | move flood constant (300/h) to src/domain/constants.ts | ≈2 min |
| T-18 | src/data/remote/rpcClient.ts kindOf | guesses read/write from method name; derive from the registry | ≈10 min |
| T-18 | src/server/rpc handleRpc | hard-wires its ctx; inject for testability | ≈5 min |
| T-18 | eslint.config.mjs (gate, env-setup) | server-package import ban skips .js/.mjs | ≈2 min |
| T-10b | src/features/account/* (360 px) | long email overflows My account sideways on the support page | ≈3 min |
| T-10b | src/server/repos/users.ts move audit | a branch move is audited only under the new branch | ≈3 min |
| T-10b | last-admin FOR UPDATE lock | untested under real concurrency (PGlite serialises); verify once on Neon dev with the T-19 lock | ≈5 min |
| T-10b | branch picker cache fix | debugger fix for "Add a branch first" shown wrongly not re-reviewed; include in M3 batched review | ≈5 min |
| T-21 | src/server/repos/advisors.ts | imports isUniqueViolation from the branches repo; move to a shared db helper | ≈3 min |
| T-21 | src/server/repos/branches.ts updateBranch | empty patch calls .set({}); return early | ≈2 min |
| T-21 | branch deactivation | ends sessions one user at a time (N+1); one delete by branch | ≈5 min |
| T-21 | FirstRunCard | fetches branches for every role; only for main admins | ≈2 min |
| T-21 | vitest.config.ts (gate) | 28-core machine runs ~28 PGlite workers at once; if timeouts return, cap maxWorkers 4–8 | ≈2 min |
| T-20 | src/server/repos/users.ts (T-10b) | Reset password must call clearSignInFailures(tx, email) so an admin reset clears the lock (DoD) | ≈3 min |
| T-20 | src/server/repos/auth.ts parallel-caps fix | debugger fix (slot reserved under advisory lock) not re-reviewed; include in M3 batched review | ≈5 min |
| T-20 | src/features/account ChangePasswordForm | Retry button resends the wrong password; clear the field on WRONG_PASSWORD | ≈3 min |
| T-20 | src/server/auth/attempts.ts (new) | move clearSignInFailures out of repos | ≈5 min |
| T-20 | email normalisation | normalised in 3 places; use one emailKey helper | ≈3 min |
| T-10b | src/server/repos/users.ts:272 applyUpdate | overlapping edits can undo each other (set from a snapshot read outside the tx); write only changed fields (M3 review m1) | ≈5 min |
| T-10b | src/features/admin-users/pickerConfig.ts:44 | listBranches error shows "Add a branch first"; show a load error instead (m2) | ≈3 min |
| T-10b | tests (branch picker) | no regression test that useBranchOptions(false) never writes ["branches","list"] (m3) | ≈10 min |
| T-20 | tests/e2e/account/account.spec.ts:74 | wrong-current-password e2e uses the shared admin; 5 step-up failures end its sessions → flake; use a throwaway user (m4) | ≈5 min |
| T-20 | src/server/repos/auth.ts:243 doChangePassword | doesn't refuse users still on a one-time password (m5) | ≈2 min |
| T-20/T-10b | stepUp.ts, userRules.ts, scripts/admin.ts | lockout/OTP constants duplicated; move to src/domain/constants.ts (m6) | ≈3 min |
| T-20 | src/features/account/AccountDetails.tsx:3 | ROLE_LABELS duplicates admin-users/userForm.ts (m7) | ≈2 min |
| T-19 | tests/support/e2e.ts:108-128 | stale-OTP retry loop can lock the shared admin if marker write fails (m8) | ≈3 min |
| T-21 | src/server/repos/advisors.ts | writes audit `advisor.rename`; AuditAction/auditFormat only know `advisor.update` (M3 as-built) | ≈3 min |
| T-22s | src/config/env.ts:21 | DEFAULT_POLL_SECONDS belongs in src/domain/constants.ts | ≈2 min |
| T-22s | src/config/env.ts:26 | accepts fractional poll seconds (0.01); require integer ≥ 1 | ≈2 min |
| T-22s2 | docs/CONVENTIONS.md §1 l.14, §5 l.50 | still say config env uses zod; reword (D-34) | ≈2 min |
| T-03b | src/server/repos/jobCards.ts:123, 259-262 | "Feedback already received" check runs outside the update tx; move it inside (review #5) | ≈5 min |
| T-03b | src/server/repos/jobCards.ts:139 / jobCardRules.ts inputOf | merge re-validates every stored field; legacy null name/reg no blocks edits (review #2) | ≈3 min |
| T-03b | tests/unit/server/jobCards/jobCardRepo.test.ts:216 | new test doesn't assert the jobcard.update audit row | ≈1 min |
| T-03b | src/server/repos/jobCardRules.ts:1 | missing `import "server-only"` | ≈1 min |
| T-03b | src/server/repos/jobCards.ts:~86 getJobCard | main admin: limit(1) picks an arbitrary branch when numbers collide | ≈3 min |
| T-03b | src/features/support/JobCardForm.tsx msgFor | VALIDATION on an unrendered field shows nowhere; fall back to SaveState | ≈3 min |
| T-03b | src/features/support/useJobCardForm.ts:81 | unused `today`; use as date max or drop | ≈1 min |
| T-03b | src/features/support/FoundCardSection.tsx | takes whole hook return; NO_ADVISORS / "Feedback already received" copy duplicated client+server | ≈4 min |
| T-10b | src/features/admin-users/UserRow.tsx:24,26 | long emails overflow at 360 px: min-w-0 on grid span, break-all on email | ≈2 min |
| T-03c | src/features/support/LinkActions.tsx:142 | expired/no-phone link: no button shown and Resend disabled though the URL could be copied | ≈3 min |
| T-20 | tests/e2e/account change-password success | test.fixme until T-10b can create a throwaway user | ≈5 min |
| T-02b | src/components/shared/RoleGuard.tsx m6 | usePathname drops the query string, so next= loses it on mid-page session end; add useSearchParams | ≈3 min |
| T-02b | src/server/auth/password.ts m7 | no import "server-only" (tsx scripts import it); record the exemption | ≈1 min |
| T-19 | scripts/admin.ts m4 | validate --name / --email with zod (CONVENTIONS §1) | ≈3 min |
| T-19 | scripts/admin.ts + scripts/migrate.ts m5 | extract shared scripts/lib/openDb.ts (PGlite/Neon opening duplicated) | ≈5 min |
| T-19 | scripts/admin.ts m6 | use pathToFileURL(process.argv[1]).href | ≈1 min |
| T-19 | playwright.config.ts m8 (gate, env-setup) | reuseExistingServer: false + comment on real start order (webServer before globalSetup; safe only while DB opens lazily) | ≈2 min |
| T-19 | scripts/admin.ts m1 lock | advisory lock untested under real concurrency (PGlite serialises); verify once on Neon dev | ≈5 min |
| T-19 | tests/support/e2e.ts M1 fix | debugger fix for admin lockout (once-per-run OTP switch via marker/lock files) was not re-reviewed; include in M3 batched review | ≈5 min |
| T-01b | SupportShell import order, UserRow roleLabel wrapper | tidy | ≈1 min |
| T-01b | src/data/access/repos/jobCards.ts, src/server/rpc/jobCards.ts (T-03b) | remove unused listFreshJobCards from repo interface + rpc | ≈3 min |
| T-01b | src/server/env.ts APP_URL | kept on purpose (production https check); README/docs still mention DEMO_PASSWORD, NEXT_PUBLIC_APP_URL, exceljs → M3 docs pass | ≈5 min |
| T-17 | src/server/{ctx,scope,audit}.ts, auth/{session,cookies}.ts | add `import "server-only"` (CONVENTIONS §2) or an exemption comment like log.ts | ≈2 min |
| T-16 | docs/LLD-phase2.md §25 | retention cut-off says `<`; code + SPEC use inclusive `<=` (12 Feb 2027 example) | ≈1 min |
| T-16 | src/domain/commonPasswords.ts | ~900 hand-built entries, not a real top-1000 list | ≈5 min |
| T-31s | src/app/layout.tsx nonce script | beforeInteractive nonce script may be blocked under strict-dynamic on Safari/Firefox; check on the preview | ≈5 min |
| T-31s | src/proxy.ts dev CSP | dev connect-src `ws: wss:` allows any host; limit to localhost | ≈2 min |
| T-31s | src/proxy.ts buildCsp | move buildCsp + sonner style hashes to src/config/csp.ts; re-derive hashes on any sonner upgrade | ≈5 min |
| T-31s | nonce-script comment | wording | ≈1 min |
| T-31s | e2e RPC budget | full e2e suite uses ~286 of the 300/h public-RPC limit; any new spec may trip it (raise limit in test env or share sessions) | ≈10 min |
| T-31s | currentUser errors | any error incl. RATE_LIMITED shows "Your session has ended" (product wording) | ≈5 min |
| T-31s | e2e suite | 136 skipped tests per run; confirm they are all intended test.fixme specs | ≈5 min |
| T-33s | .env.example + LLD-phase2 §15.5 | AUTH_HASH_TIMING missing; add the LLD row first (config.test.ts reads it), then .env.example → M3 docs pass | ≈3 min |
| T-33s | tests/support/e2e.ts | RATE_LIMITED-only retry for shared-admin sign-in under parallel workers; watch for masking real lockout regressions | ≈2 min |
| T-32 | src/features/admin-*/use{Branch,User}List.ts | use the exported list-key constants (review minor) | ≈2 min |
| T-32 | useRefreshingMutation.ts / useUsersMutation.ts | near-duplicate hooks; merge (optional) | ≈10 min |
| T-32 | tests/e2e/admin-users/sharedAdmin.ts | one shared admin session per run to stay under the 5-per-email sign-in limit; little headroom left → flake risk | ≈5 min |
| T-32 | tests/unit/server/{auth-limits/parallelLimits,auth/signInTransaction}.test.ts | two unused eslint-disable warnings | ≈1 min |
| Windows | scripts/check.sh (gate, env-setup) | set the Ubuntu Playwright override only when `uname -s` is Linux | ≈2 min |
| T-03d | src/components/shared/ConfirmDialog.tsx | add a confirmDisabled prop so Cancel's confirm button is disabled while saving (ref guard already blocks a 2nd request) | ≈3 min |
| T-03d | src/components/shared/SaveState.tsx | add canRetry prop; drop the ActionStatus wrapper in LinkActions.tsx:51-61 | ≈5 min |
| T-03d | src/features/support/useLinkActions.ts:80-81 | move reset() inside the try block (tidy) | ≈1 min |
| T-03d | tests/e2e/admin-users uniq() | Date.now() names collide under --repeat-each (NAME_IN_USE); fix must keep names short (360 px row) | ≈5 min |
| Windows | vitest | V8 out-of-memory in a worker on this machine; run check.sh with NODE_OPTIONS=--max-old-space-size=4096 | ≈0 |
| T-04b | src/data/access/repos/feedback.ts submitFeedback | submissionId optional only for old tests; make it required (LLD §17.2) | ≈3 min |
| T-04b | src/features/{feedback-form,privacy}/contact.ts + PrivacyNotice | duplicated (depcruise bans feature→feature); move to a shared module | ≈5 min |
| T-04b | src/server/repos/feedback.ts | openedAt can be overwritten by a racing markOpened; small race windows vs erasure/Resend during submit | ≈5 min |
| T-04b | src/server/repos/feedback.ts rate limits | local limit constants → src/domain/constants.ts; hitLinkLimit duplicates hitIpLimit | ≈5 min |
| T-04b | src/features/feedback-form draft id | crypto.randomUUID has no fallback (old browsers / http) | ≈2 min |
| T-04b | src/domain/answers.ts (validation) | duplicate multi-select options are not rejected | ≈2 min |
| T-04b | review | 10 minors total; the rest were in the git-ignored review report that approve deleted (Windows) | — |
| T-04b debug | playwright.config.ts (gate) | `workers: Number(process.env.E2E_WORKERS ?? 8)` to stop CPU starvation in the first wave | ≈2 min |
| T-04b debug | tests/e2e admin-users.spec.ts:85, admin-branches.spec.ts:39-41 | test.slow() on s15; call listBranches before the 5 s waitFor (keep-alive ECONNRESET) | ≈3 min |
| T-07b | src/server/repos/alerts.ts:111-126 | no row lock: a response deleted mid-transaction still gets its alert updated (m7) | ≈5 min |
| T-07b | src/server/repos/alerts.ts LIST_LIMIT | list silently truncated at the 500 newest alerts; move to src/domain/constants.ts and add paging or a "showing 500 newest" note | ≈5 min |
| T-07b | tests/e2e/admin-alerts | audit alert.status asserted only at unit level; add the e2e check once T-09b's audit.listAudit lands | ≈3 min |
| T-07b | e2e suite | close to the 300/h anonymous (per-IP) limit; new specs that sign in more may trip it — merge sign-ins or add a test-only limit | ≈10 min |
| T-07b | src/data/access/repos/alerts.ts | rework rewrote the whole file (diff noise); repo has 321 CRLF files under src — consider a .gitattributes eol policy | ≈5 min |
| T-09b | src/server/rpc/audit.ts | access "staff" → "admin" (defense in depth; repo already refuses support) | ≈3 min |
| T-09b | src/server/repos/audit.ts cursor | non-numeric cursor silently returns page 1 | ≈3 min |
| T-09b | src/features/admin-audit | list rows, not a literal table; first page not live-refreshed; Load more error has no retry | ≈25 min |
| T-09b | tests/e2e/admin-audit | Load more (>100 rows) not e2e-tested; alert.status audit asserted in unit only | ≈10 min |
| T-09b | src/data/access/index.ts | audit types not re-exported (shared file); imported from repos/audit directly | ≈2 min |
| T-09b | check output | pre-existing "admin failed: refused" line | ≈5 min |
| T-06b | src/server/rpc/analytics.ts | ISO-date check for from/to (rpc/args.ts) and uuid check for branchId | ≈5 min |
| T-06b | src/server/repos/analytics.ts | no row limit on the loaded period | ≈30 min |
| T-06b | src/features/admin-overview | advisors carry no branch name; useOverview duplicates setFilters; skeleton hides the filter bar while loading | ≈25 min |
| T-06b | src/data/access/index.ts | AnalyticsFilters not re-exported (shared file) | ≈2 min |
| T-06b | tests/e2e/admin-overview | "All branches" 70 % not asserted in e2e (shared DB; unit covers it) | ≈5 min |
| T-06b | src/server/rateLimit.ts | catches a missing getPublicFloodLimitOverride (test mocks); cleaner: add it to the vi.mock factories in handler.test.ts and ipLimit.test.ts, drop the catch | ≈5 min |
| T-06b | playwright.config.ts | redundant `?? "100000"` for PUBLIC_FLOOD_LIMIT_OVERRIDE | ≈1 min |
| T-06b | src/components/ui/chart.tsx | nonce undefined on server render; works only while the chart mounts on the client (true today) | ≈5 min |
| T-08b | src/server/repos/responses.ts lists | capped at 500 rows; add paging or a "showing 500 newest" note | ≈15 min |
| T-08b | src/server/repos/alerts reevaluate | narrow alert-version race on edit | ≈10 min |
| T-08b | tests/e2e/admin-responses/rework.spec.ts | still test.fixme | ≈20 min |
| T-08b | review | 5 minors total; rest in the git-ignored review report (deleted on approve) | — |
| T-36 | scripts/golive-check.ts (T-29) | must flag CONTACT_PLACEHOLDERS from src/config/env.ts | ≈5 min |
| T-36 | docs/SPEC.md G-12 + docs/DEPLOY.md | G-12 interim name → "Your Company Name" (D-41); DEPLOY: previews show placeholders unless the three keys are set | ≈3 min |
| T-36 | src/features/feedback-form PrivacyNotice | hardcodes "Chandra Honda" after the company name | ≈3 min |
| T-36 | docs/LLD-phase2.md l.101 | remove the "Known gap" note | ≈1 min |
| T-24 | src/server/repos/customers.ts search | rows newest first (Lakshmi above Ramesh; criterion lists Ramesh first); `erased` flag on search rows always false | ≈5 min |
| T-24 | src/server/repos/customers.ts export | unknown ids dropped silently; no cap on ids per export | ≈5 min |
| T-24 | tests/e2e/admin-customers | branch-admin check accepts a redirect or "Not allowed" | ≈3 min |
| e2e | tests/e2e/admin-branches/admin-branches.spec.ts:15 | ECONNRESET flake seen again on T-24's first sync (see T-04b debug row) | ≈3 min |
| T-25 | src/server/erasure.ts | check CSV-export "customer" audit rows carry no personal data (not redacted on erase) | ≈5 min |
| T-25 | scripts/admin.ts reapply-erasures | logs source "request" | ≈2 min |
| T-25 | tests | `busy2` variable name; no post-fix reviewer pass (speed mode) | ≈2 min |
| T-27 | src/server/repos/users.ts createUser | branch admin passing another branch's branchId silently creates the user in their own branch (no error); LLD §19 silent | ≈5 min |
| T-27 | src/server/repos/jobCards.ts createJobCard | into another branch is blocked with a generic error, not NOT_FOUND/FORBIDDEN | ≈3 min |
| T-27 | tests/unit/server/scope-matrix | listFreshJobCards row still expects its stub (remove with T-01b minor) | ≈1 min |
| T-26 | src/server/jobs/cleanup.ts | rate-limit rows use the login-attempts retention constant; give them their own | ≈3 min |
| T-26 | src/server/jobs/cleanup.ts | unbatched single deletes and one audit row per purged id (fine at demo scale) | ≈15 min |
| T-28 | docs/DEPLOY.md l.141 | wrongly says Preview DB keys may be unset; Preview needs its own Neon branch (db:migrate needs DATABASE_URL_UNPOOLED) | ≈1 min |
| T-28 | docs/DEPLOY.md | title still "Deploying the preview"; step 1: a second Vercel project on this repo must not build main (set its Production Branch elsewhere or an Ignored Build Step) | ≈3 min |
| T-28 | docs/DEPLOY.md step 10 | Neon backup-branch behaviour after restore unverified (LLD §26) | ≈10 min |
| T-11b | src/app/admin/customers | branch admin sees the page shell (heading, search) and gets "Not allowed" only after Search | ≈5 min |
| T-11b | src/features/admin-users | hidden aria-hidden native selects have no label | ≈3 min |
| T-11b | tests/e2e/walkthrough | clean-up deletion by clock not e2e-testable (job cards refuse service dates >60 days); unit covers the cut-offs | — |
| T-29 | scripts/golive-check.ts | DEALER_PHONE_PLACEHOLDER duplicates DEV_FALLBACK_DEALER_PHONE; export it from src/config/env.ts | ≈3 min |
| T-29 | tests/unit/golive | "setup data allowed" case can't feed setup counts (script only reads customer tables) | ≈5 min |
| T-29 | scripts/golive-check.ts | never run against a real Neon DB (pglite dry run only) — run once before launch | ≈5 min |
| T-29 | docs/PRODUCTION.md | phase-1 rows G-W4, G-W6 stale ("no server / no database") | ≈2 min |
| T-29 | docs/SPEC.md US-01 | says 5 wrong passwords lock; T-20 locks on the 6th — align wording or code | ≈3 min |
| T-30 | .github/workflows/ci.yml | gitleaks sha256 pinned but not re-checked against the release; actionlint not run; CI never run on GitHub yet — check the first run | ≈5 min |
| T-30 | docs/SPEC.md l.338 | privacy notice text still "{Company name} (Chandra Honda) collects…" — owner to confirm wording | ≈2 min |
| T-30 | docs/DEMO-SCRIPT.md | "temporary password shown for new user" wording not verified against the UI | ≈2 min |
| T-30 | vercel.json | no `git` key any more: whether main auto-deploys is set per Vercel project | ≈2 min |
| M5 review | docs/DEPLOY.md:20 | says no APP_URL → browser address; phase 2 falls back to localhost (tokens.ts) — mark phase-1 only | ≈2 min |
| M5 review | README.md:92-95, docs/DEMO-SCRIPT.md step 0 | tsx scripts may not load .env; verify on a fresh clone, add --env-file=.env if needed | ≈5 min |
| M5 review | docs/DEMO-SCRIPT.md step 3 | admin types the temporary password; the app doesn't show one — reword | ≈1 min |
| M5 review | tests/e2e/admin-customers-erase | conditional Q14 assertion can pass silently — make it unconditional | ≈2 min |
| M5 review | tests/unit/golive | D-43 test is tautological — assert EMPTY_TABLES contents | ≈3 min |
| M5 review | scripts/golive-check.ts | invalid APP_URL shows only "ZodError" — report as a finding | ≈5 min |
| M5 review | docs/PRODUCTION.md G-6 | says T-23 "still Backlog" (D-44 closed it) | ≈1 min |
| T-38 | docs/SPEC.md F-3, US-10 | thank-you callback line says "soon"; app shows the chosen slot ("Our team will call you: Evening 3 PM–6 PM") — align SPEC | ≈2 min |
| T-38 | tests/e2e/preview/loop.preview.ts | updated to v2 but never run (needs a deployed preview) | ≈5 min |
| T-38 | scripts/adminClear.ts | production refusal (VERCEL_ENV=production) not shown in a run; covered by unit test only | ≈3 min |
| T-40 | src/data/access ResponseListRow.q12 | field still named q12 (holds Q1, shown as "Overall") — rename to q1 | ≈5 min |
| T-40 | src/server/repos/customers.ts CSV | rating cells are numbers 1–5, not words | ≈5 min |
| T-40 | alert reconcile | Q10 No→Yes edit on an already Resolved alert keeps it Resolved (updated reasons) — existing rule; confirm with owner | ≈2 min |
| T-39 | src/domain/metrics weighted score | re-normalises weights over answered questions; SPEC (D-47) says plain weighted mean — same when all answered; align SPEC or code | ≈5 min |
| T-39 | src/features/admin-overview tiles | tile says "Responses", SPEC says "Responses received" | ≈1 min |
| T-39 | src/domain/constants.ts | RECENT_COMMENTS constant now unused — remove | ≈1 min |
| T-39 | docs/SPEC.md §3 US-14, US-15 | still describe the old blocks (problem breakdown selector, recent comments) — update to D-47 | ≈3 min |
| T-41 | docs/LLD-phase2.md | ~433 lines, over the 400-line cap — split or trim | ≈15 min |
| T-41 | docs/WALKTHROUGH.md | §1 items 6–8, §2 steps 1–8, §3–§6 still describe the phase-1 local store — phase-2 rewrite | ≈30 min |
| T-41 | tests/unit/server/auth-limits, tests/unit/server/auth | two unused eslint-disable directives | ≈1 min |
| Windows | vitest | default worker count can hit V8 out-of-memory; check.sh runs need VITEST_MAX_WORKERS=3 | ≈2 min |

<!-- M7 known minors -->
| T-48 | src/features/admin-advisor-reports/matrix (360 px) | a long advisor name makes the sticky column cover the latest month cell; truncate or max-width the name column | ≈3 min |
| T-48 | matrix review minors | main admin briefly treated as branch admin until options load; branchId URL param unvalidated (server enforces); th scope/row header; band word only in title; legend hardcodes 75/50 instead of bands.ts; duplicated options query key | ≈15 min |
| T-47 | AdvisorTrendChart rows | key by label can collide across years; tooltip pointer-only (sr table covers) | ≈3 min |
| T-46 | src/server/repos/analyticsRows.ts:271-278 | report query loads phone/reg no into server memory (never returned); select only needed columns; 6 more minors in the T-46 review | ≈10 min |
| T-45 | src/domain/metrics | matrix recomputes every metric per cell; trend.ts duplicates nextMonthStart; stringly typed category metric | ≈10 min |
| T-50/T-51 | tests | vacuous NaN check in server S-32; fixed 700 ms wait in journey.spec.ts:191; print no-name check should also assert the name shows on screen | ≈10 min |

## Owner actions (outside the repo)
- DONE 2026-11-26 (D-48) on the preview (Neon dev): 7 branches (Head Office, RS Puram, Vadavalli, Thondamuthur, PN Palayam, TVS Nagar, Thudiyalur; city Coimbatore) and 14 advisors entered through the app. Thondamuthur has no advisor yet (support can't create job cards there until one is added). Test branch "Velachery (test)" left as is. Staff accounts: add when emails exist. Production: same entries before launch.
- After M6 (questionnaire v2) is approved: on the preview (Neon dev) run `pnpm admin clear-feedback --confirm-delete-all-feedback --database-host <host>` (dev/preview only; host = the part after @ and before / in the Neon dev direct URL; keeps job cards, branches, users, audit) before sending v2 links, or v2 submits fail.
- Before the demo (D-44): on the deployed site, sign in as support, generate a link, open it on a real phone, submit with Q15 = Yes; the laptop must show Opened → Completed without reload and the branch admin the alert. If the link opens the wrong site or a Vercel login: fix APP_URL / Deployment Protection.
- T-28 (approved 2026-11-26, main → Vercel Production ON): set Production env on the new project — DATABASE_URL + DATABASE_URL_UNPOOLED (Neon production), CRON_SECRET, IP_HASH_PEPPER (32+ chars each), APP_URL (new https .vercel.app), NEXT_PUBLIC_DEALER_PHONE; recommended the 3 contact keys; redeploy; run `pnpm admin init` against Neon production (docs/DEPLOY.md step 6); run the cron once in Vercel → 200 + audit system.cleanup. Until then main builds fail before touching any DB.
- Neon: project chandra-psf (Singapore) done; branches `production` (= LLD "main") and `dev`; compute 0.25 CU. Docs/tasks saying Neon `main` mean `production`.
- Set the real dealer phone on Vercel (NEXT_PUBLIC_DEALER_PHONE, Production + Preview) and redeploy — see docs/DEPLOY.md. After T-36 also set NEXT_PUBLIC_COMPANY_NAME, NEXT_PUBLIC_PRIVACY_PHONE, NEXT_PUBLIC_PRIVACY_EMAIL (D-41: unset shows "Your Company Name" and placeholder contacts).
- T-33s (D-30): after the next preview deploy, set AUTH_HASH_TIMING=1 on Vercel Preview, sign in ~20×, check the log: hash ≥100 ms and p95 sign-in <1 s; then unset it. Below 100 ms or p95 ≥1 s → retune task.
- Redeploy to Vercel to publish M2 (the live site is still the T-05 build).

## Context additions
<!-- note: planner assigned docs/** files to devops in some tasks; devops scope excludes docs/** — route those edits to the docs agent -->
| Role | Also read | Why (from gap report) |
|---|---|---|
| frontend-coder, backend-coder | <wt>/AGENTS.md + node_modules/next/dist/docs/ (relevant guide) | Next 16.4 has breaking API changes vs training data |
| architect | <plugin root>/.devteam default scopes.json | needed to decide whether to override scopes |
| docs | <wt>/src/config/env.ts + full STATE.md | README env keys and run steps (M3 gap) |
| reviewer (server/public tasks) | src/domain/visibility.ts, src/server/rpc/schemas.ts, src/server/rpc/args.ts, src/server/db/schema/responses.ts, src/components/shared/SaveState.tsx | verify validation and unique constraints (T-04b gap) |
| debugger, tester (e2e) | tests/e2e/admin-users/sharedAdmin.ts, tests/e2e/support-links/helpers.ts, playwright.config.ts | shared e2e lock/session helpers (T-03d gap) |
| task-runner, devops | (rule) | the hook blocks git push, gh and vercel for agents: the Orchestrator pushes wip/* and checks Vercel builds, then resumes the runner |

## Notes for the next session
- 2026-12-06: M7 (CR-3 advisor reports) approved; main at the M7-docs merge. wip/demo-v2 fast-forwarded to main so the demo Preview shows the reports. Local runs: VITEST_MAX_WORKERS=6, PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=win64, NODE_OPTIONS=--max-old-space-size=4096, one full check at a time; agents ASCII-only comments. Old worktree folders .old-T-* in chandraProject-wt can be deleted.
- 2026-12-06: T-44 done. On this 28-core Windows machine run check.sh / taskgit sync / approve with VITEST_MAX_WORKERS=6 (plus PORT, PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=win64, NODE_OPTIONS=--max-old-space-size=4096): default Vitest workers time out the PGlite server tests. T-44 minors: optional shared ScoreText for card + panel; null band uses bg-muted-foreground (harmless).
- PAUSED 2026-11-25: weekly usage ~10% left. DEADLINE MODE (owner): working model first; fix only what breaks the app, loses data or leaks personal data; everything else → Known minors. Save usage: one task at a time, short briefs, no agent re-reads of whole docs, batch pushes (each wip/* push is a Vercel build). wip/T-23: suite hardened (trace/video off, sentinel test 0 hits; never run on the preview). Its local full check was skipped on the 2026-11-25 merge, so the sync must run it. Owner can sign in at https://chandra-psf-preview-git-wip-t-23-abrahamlinksus-projects.vercel.app (Vercel limit cleared). Neon dev password reset still unconfirmed. T-06b/T-08b/T-09b branches were opened and closed the same day with no code.
- As of 2026-11-25 the PREVIEW works for sign-in, job cards, links, customer form, live refresh and alerts; Overview, Responses, Audit log and Customers (privacy) server methods are not built (RPC answers UNAVAILABLE).
- END OF DAY 2026-11-24: M4-docs approved (as-built LLD-phase2 incl. §17.4 alerts, README/DEPLOY pass, D-40 architect write grant fixed in .devteam/scopes.json). Owner's Neon dev connection string was pasted in chat — owner advised to reset the neondb_owner password and update Vercel Preview DATABASE_URL/_UNPOOLED; confirm with the owner. pnpm admin needs BOTH $env:DATABASE_URL and $env:DATABASE_URL_UNPOOLED set to the dev direct URL (no quotes in Read-Host). vercel.json already disables main deploys; only wip/* pushes build previews (each checkpoint push uses build quota).
- PAUSED 2026-11-24: owner moving to another Claude account (still Windows, Git Bash, not WSL). M4: T-22, T-03d, T-04b, T-07b approved; open: wip/T-23 only (implement ✅ by tester after devops lacked tests/** scope; owner run pending). T-35 (cloud scripts) dropped by owner — keep things simple. Windows setup that worked: clone to C:/Users/<you>/chandraProject; npm i -g pnpm@11.24.0; pnpm install; git config core.hooksPath .githooks; set PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=win64 and pnpm exec playwright install chromium; gitleaks 8.30.1 windows_x64 → ~/.cache/chandra-psf/tools/gitleaks.exe (checksum from the release's checksums.txt); ~/bin/python3 shim → a real Python (the WindowsApps python3 is a Store stub; the plugin's scope guard needs python3); run sync/approve with PORT=<task port>, PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=win64, NODE_OPTIONS=--max-old-space-size=4096, one full check at a time.
- 2026-11-24 Windows lessons: (1) if the pre-commit hook blocks a checkpoint, the next agent's `taskgit scope` reverts the previous agent's uncommitted files — get each step committed (fix lint first) before the next agent runs; never run scope while two agents' work is uncommitted. (2) `taskgit approve` deletes the worktree incl. .results (cards/reports gone) and leaves locked node_modules/.next folders in C:/Users/Jake/chandraProject-wt/<id> — copy anything needed before approving; delete leftovers when no server runs. (3) Agents can't set PORT; the Orchestrator runs sync/approve with PORT, PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=win64 and NODE_OPTIONS=--max-old-space-size=4096.
- RESUMED 2026-11-24 on Windows 11 (Git Bash, not WSL; owner's choice). Setup: pnpm 11.24.0 via npm -g, gitleaks.exe 8.30.1 in ~/.cache/chandra-psf/tools/, ~/bin/python3 shim → Anaconda python (the WindowsApps python3 is a Store stub; taskgit scope + the scope-guard hook need python3). main 40d207c made the spawned-CLI tests Windows-safe. check.sh still defaults PLAYWRIGHT_HOST_PLATFORM_OVERRIDE to ubuntu24.04-x64, so on Windows run it with `export PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=win64` (agents may need the Orchestrator to run it). T-04b/T-03d merged main with TASKGIT_SKIP_CHECK=1 so their testers get both fixes.
- PAUSED 2026-11-24 14:48 +05:30. Owner switching OS (Linux → Windows); resume on the new machine with `/setup-project resume chandra-psf`. M4: done T-03b, T-03c, T-22s, T-22s2 (+ M3 approved). Open wip branches (all pushed):
  - wip/T-22 — TASK READY, sync ✅ (PORT=8022), card in Batch queue; only the approve is left (Windows: re-run sync first, worktree is new).
  - wip/T-04b — backend-coder stopped mid-implement; partial files checkpointed (src/server/repos/feedback.ts, src/server/rpc/feedback.ts, src/data/access/repos/feedback.ts, NEW src/server/repos/linkAccess.ts — not in Files; add it or have the coder fold it in). Restart a fresh runner `Resume at: implement`, tell the backend-coder to inspect the partial files first.
  - wip/T-03d — backend-coder found no gaps (T-03c met every server criterion); restart at the frontend-coder step, then test+review. Customer newer-link/"Link not valid" pages may need T-04b's src/app/f/**.
  - Runners can't set PORT (their Bash blocks env prefixes): tell them not to sync; the Orchestrator runs `PORT=<port> taskgit sync/approve`.
  - New machine (Windows) setup: taskgit.sh, check.sh and .githooks are bash — run Claude Code in WSL2 (recommended) or Git Bash; clone into the WSL filesystem, not /mnt/c (PGlite + Playwright are slow there). Then `pnpm install`, `git config core.hooksPath .githooks`, `pnpm exec playwright install chromium` (no Arch override needed on Ubuntu/WSL), gitleaks v8.30.1 to ~/.cache/chandra-psf/tools/gitleaks. .results/ is git-ignored, so old cards/screens stay on the Linux machine; the Batch queue line above has what T-22's card needs.
- 2026-11-24 M3 approved (37a3695). Lessons: never run two agent steps in one worktree at once (except tester+reviewer): `step done` for one reverted the other's files. STATE.md edits only on main (taskgit reverts them in task branches). Owner granted architect write on docs/LLD-phase2.md (.devteam/scopes.json). README run order (db:migrate → admin init) verified on scratch PGlite. approve/sync need PORT set to avoid 8000 collisions (runners can't set it: their Bash blocks env prefixes, so the Orchestrator runs sync with PORT when a runner reports BLOCKED on e2e timeouts).
- PAUSED 2026-11-23 14:39 +05:30. Phase 2 M3: 11/13 done (T-13..T-21, T-01b, T-02b, T-19, T-20, T-21 approved). In flight: T-10b (wip/T-10b) — owner approved "fix last-admin race, then approve"; race fixed + tests done; sync failed on the order-dependent T-21 first-run e2e. The debugger's fix was REVERTED by the scope check (e2e files are tester-owned, not debugger). Restart a fresh tester step `fix-e2e-order` (brief: apply .results/T-10b/debug-sync-debugger.md fix + FirstRunCard unit test, check.sh twice), then `taskgit sync` (PORT=8010), record + approve with no new card. Then T-05b.
- Lesson: route e2e/test fixes to the tester, not the debugger (debugger scope excludes tests/e2e and tests/support). Owner meeting brief published: https://claude.ai/artifact/X52xXkAVNinb4uaW5XuhfY (meeting/psf-owner-brief.html outside the repo).
- PAUSED 2026-11-22 21:08 +05:30. Phase 2 (CR-1) build: M3 4/13 done (T-13, T-14, T-15, T-16). In flight: T-17 (wip/T-17) — runner stopped during implement; restart with a fresh runner `Resume at: implement` and tell the backend-coder to inspect partial files first. Batch queue empty. Owner Neon setup done (branches production + dev, 0.25 CU). Role limits learned: tests → tester, gate files → env-setup, docs/** → docs, .env* → Orchestrator with owner OK.
- Owner's input spec is saved verbatim in docs/SPEC-input.md. Owner wants a dummy/clickable UI first, architected so it can be made "very interactive" later.

- PAUSED 2026-11-21 22:08 +05:30. Both open tasks are mid-rework, branches checkpointed (wip/T-03, wip/T-04).
  - T-03 rework (owner-approved): WhatsApp green token + icon, hide actions on another user's link (VisitSummary.isMine — backend DONE), truncate long URL, minors ≤5 min. Resume at `rework-frontend` (frontend-coder was stopped mid-step; check partial files), then test+review (Sonnet reviewer, rework diff only), sync. T-03 Files temporarily include src/app/globals.css and src/data/access/repos/visits.ts.
  - T-04 rework (owner-approved): red progress/selected states, expired-mid-form → Expired page, close animation, grapheme-safe 1,000-char cut. Backend, frontend and debug rounds DONE. Resume at `test+review`: tester fixes 3 stale unit tests + adds regression tests; reviewer (Sonnet) on rework diff; sync; retake screenshots after animations settle.
  - After both: M1 left = T-05 Vercel preview (owner must sign in to Vercel + link). T-06 (M2) waits until M1 ends.
  - Cost tool (cost.py) reports $0 — costs shown as "not measured".
  - 2026-11-22: T-03 and T-04 approved. Plugin quirk: `taskgit step done` scope check reverts files merged in from main (fixed by hand with `git checkout main -- <files>`); after any catchup/merge, diff the worktree against main before approving.
  - Live demo: https://chandra-psf.vercel.app (Vercel project abrahamlinksus-projects/chandra-psf; linked from the T-05 worktree, re-link from main with `vercel link --yes --project chandra-psf` for redeploys). APP_URL unset on purpose.
  - T-08 must pass the new 4th argument `meId` to `toVisitSummary` (from M1 LLD sync).
  - Handover: fix SPEC S-09 wording ("rate still reads 75%") to match D-17; seed has no CUST-014 / "Priya S." alert (walkthrough uses r-s005 Kavitha P).
  - Batch queue: empty. Known plugin quirks: guard splits Files on commas (no {a,b} or commas in parens); guard sometimes blocks harmless shell commands; check.sh needs PORT per task to avoid port 8000 collisions.
