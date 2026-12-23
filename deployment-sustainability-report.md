# Deployment & Sustainability Report — Vercel Free + Supabase Free (Singapore) / 500 Users

Date: 2026-11-04
Scope: `synapsemed-portal` — Next.js 14.2.24 + Drizzle (`postgres-js`) + Supabase Auth + Postgres + S3-compatible storage (Supabase Storage S3 / Cloudflare R2). Target: Vercel Hobby + Supabase Free, DB region Singapore, max ~500 users, zero-touch after launch.

## Verdict

Sustainable for 500 users, but not shippable as-is. Two defects are hard blockers that will cause a security incident or silent data loss in the first week, and three more will cause the classic "works locally, breaks in prod" exam-day failure. Fix the P0 list (about one focused pass), apply the P1 hardening, and the free tier comfortably holds 500 users with headroom. Without the fixes, do not deploy — you will be touching it constantly.

Expected steady state after fixes: monthly cost Rs 0, DB well under 500 MB for years, bandwidth well under Vercel Hobby caps for text-heavy PYQ/quiz traffic. The binding constraints are not storage or MAUs — they are serverless connection fan-out, cross-region latency, Supabase Free project pausing, and the mock/fallback paths that hide outages.

---

## 1. What the free tiers actually give you

### Vercel Hobby (frontend + Server Actions + API routes)

- ~100 GB bandwidth/month, ~100 GB-hours serverless execution, 10s default function timeout (configurable up to 60s on Hobby).
- No guaranteed region colocation. Default deployments run in `iad1` (US East) unless you pin `regions`. Every DB round-trip then pays US → Singapore latency (~180–250 ms per query).
- Ephemeral, read-only filesystem at runtime. Anything written to `public/mock-storage` or local disk disappears between invocations.
- Build minutes and function concurrency are throttled. A whole cohort opening a quiz at the same minute is the worst-case shape for this plan.

### Supabase Free (Singapore / ap-southeast-1)

- 500 MB database, 1 GB storage, ~2 GB pooled egress/month, 50,000 MAUs.
- Connection handling via Supavisor pooler (`:6543`). Direct Postgres (`:5432`) from serverless will exhaust connections fast.
- Free projects pause after ~7 days without traffic. First request after a pause triggers a restore (tens of seconds to minutes) during which queries fail.
- No point-in-time recovery, no standby, short log retention. You get one shot at backups — automate them or accept loss.

### 500-user math (text-heavy medical PYQ + quiz app, no video)

- 500 MAUs is 1% of the 50k auth cap. Fine.
- Data volume: even 2,000 PYQs with long model answers (~4 KB each) is under 10 MB. 500 students × 30 attempts × ~2 KB `answers_json` is ~30 MB. Indexes add modest overhead. You stay under 500 MB for several years unless you store PDFs in Postgres (you do not — they go to R2/Storage).
- Bandwidth: PYQ pages and quiz JSON are kilobytes per request. 500 active students doing 100 page views/month at ~200 KB each is ~10 GB — an order of magnitude under Vercel's 100 GB and within Supabase's pooled egress if queries stay lean. PDFs are the exception: serving large PDFs through Next.js instead of presigned URLs would blow both caps. The presigned-URL design is correct — keep it.
- Concurrency, not totals, is the risk. 500 registered users with 100–200 opening the same quiz in a 10-minute exam window means 100–200 concurrent serverless instances × DB connections × cross-region RTT. That is where the current code breaks.

---

## 2. Strengths worth keeping

- `src/db/index.ts:13-20` uses `prepare: false` with the pooler URL. That is the correct setting for Supavisor transaction mode.
- `src/lib/r2.ts:32-59` generates presigned PUT/GET URLs so PDF bytes never proxy through Next.js memory. This is the single most important cost control in the design.
- Quiz creation (`src/actions/quizzes.ts:51-82`) and bulk PYQ import (`src/actions/pyq.ts:547-564`) use transactions with chunked inserts. Good.
- Bulk student import (`src/actions/students.ts:108-111`) dedupes in-app and checks existence in one `inArray` query instead of N+1. Good.
- Middleware (`src/middleware.ts:45-59`) short-circuits unauthenticated requests before calling `supabase.auth.getUser()`. Saves a Singapore round-trip on every anonymous hit.

---

## 3. P0 — fix before any production deploy

### P0-1. `demo_role` cookie is a full auth bypass in production

`src/middleware.ts:17-40` trusts a `demo_role` cookie before checking Supabase, and `src/lib/auth.ts:25-46` does the same in `getCurrentUser()`. `loginAsDemo` is gated to non-production (`src/actions/auth.ts:195-196`), but the check side is not. Anyone who sets `demo_role=admin` manually in devtools gets admin without credentials on the live site.

Fix: delete the `demo_role` branches from `middleware.ts` and `auth.ts`, and delete `loginAsDemo`. Gate any demo path behind an env flag that is unset in Vercel production, never behind a client-settable cookie.

### P0-2. Quiz answers are shipped to the browser before submission

`getQuizForRunner` (`src/actions/attempts.ts:140-149`) selects full `quizQuestions` rows including `correctOption` and `explanation`, and `TakeQuizPage` (`src/app/(student)/dashboard/quizzes/[quizId]/take/page.tsx:13`) passes them straight into the client `QuizRunner`. Any student can read correct answers from the network tab or page source.

Fix: project out answer columns for the runner, e.g. select only `id, quizId, questionNumber, questionText, optionA-D, marks, negativeMarks, chapterSlug`. Fetch `correctOption` only inside `submitQuizAttempt` and in the result view.

### P0-3. Role is trusted from `user_metadata`, which the user can influence

`src/lib/auth.ts:60-73` returns role from `user_metadata.role` without a DB hit, and `src/middleware.ts:82` routes admin vs student from the same claim. `signupStudentAction` writes `role: "student"` into metadata, but Supabase users can call `auth.updateUser` on their own metadata unless you have locked it down. One crafted metadata update turns a student into an admin in middleware's eyes.

Fix: make Postgres `users.role` the single source of truth. Either look it up on every auth check (one indexed `eq(users.email)` query, cheap) or mirror it into metadata only via a privileged trigger/admin API and re-validate against DB in `requireAdmin`. At minimum, `requireAdmin` must query the DB; never trust the JWT claim for elevation.

### P0-4. Mock/fallback paths turn outages into silent data corruption

Nearly every read catches errors and returns fake success data: fallback syllabus (`src/actions/pyq.ts:347-376`), fallback questions (`src/actions/pyq.ts:395-399`), sample quizzes (`src/actions/quizzes.ts:196-222`, `src/app/(student)/dashboard/quizzes/page.tsx:91-119`), mock grading with `success: true` (`src/actions/attempts.ts:53-65`), demo attempt injection (`src/actions/attempts.ts:248-263`), empty roster (`src/actions/students.ts:62-64`). Dashboard counts swallow errors (`src/app/(student)/dashboard/page.tsx:25-27`).

In production this means: DB paused or pooler exhausted → students see plausible fake quizzes, submit attempts that are never stored, and see a fake score. You will hear about it days later with no logs.

Fix: keep fallbacks only under `NODE_ENV !== "production"`. In production, throw or return `{ success: false }` and render an explicit "service unavailable, your answers are saved on this device, retry" state. The quiz runner already preserves answers in `localStorage` — pair that with a real error instead of a fake success.

---

## 4. P1 — exam-day failures you will hit at 100+ concurrent users

### P1-1. Connection fan-out will exhaust the Supabase Free pooler

`src/db/index.ts:15-20` sets `max: 10` per serverless instance. Vercel spins up one pool per instance, so 20 concurrent instances already want 200 connections against a Free pooler that tolerates far fewer. Combined with US → Singapore RTT holding connections open longer, quiz-start bursts will produce `connect_timeout` / pooler rejections.

Fix: set `max: 1` (2 at most) for the serverless client, keep `prepare: false`, keep `idle_timeout` short (5–10s), and confirm `DATABASE_URL` uses the `:6543` pooler in transaction mode. Move the seed script (`scripts/seed.ts:32` uses `max: 1` — correct) and any one-off admin jobs off the app pool.

### P1-2. No server-side exam deadline; timer is client-trusted

`quiz-runner.tsx:31-56` keeps `timeLeft` in `localStorage`, and `handleFinalSubmit` (`quiz-runner.tsx:64`) computes `timeTaken` from the client clock. `submitQuizAttempt` accepts any `timeTakenSeconds`. A student can freeze or edit `localStorage`, reload, or replay the action to get unlimited time.

Fix for a zero-touch posture: record `started_at` on first fetch (or use `quizAttempts.submittedAt` + a server `attempts` window table), enforce `submittedAt - startedAt <= durationMinutes + grace` in `submitQuizAttempt`, and reject late submits server-side. Even a simple server-issued start timestamp stored in the attempt row closes the hole.

### P1-3. Retake/double-submit races on the unique index

`quiz_attempts` has a unique index on `(quizId, studentId)` (`src/db/schema.ts:158`), the UI shows "Retake" (`src/app/(student)/dashboard/quizzes/page.tsx:208-214`), but `submitQuizAttempt` does a blind `insert` (`src/actions/attempts.ts:95-105`). A second submit — legitimate retake, double-click, or timer auto-submit racing a manual submit — throws a raw unique-violation error.

Fix: decide the policy explicitly. Either allow multiple attempts (drop the unique index, add `attempt_number`, show best/latest) or enforce single-attempt with `onConflictDoNothing` / upsert and a clear "already submitted" response. Add idempotency (client-generated attempt key, disable submit button while `isSubmitting` — already partially done) so the exam-minute thundering herd does not produce 500s.

### P1-4. Cross-region waterfall on every page

Without a pinned Vercel region, each page pays 180–250 ms per sequential query to Singapore. `getQuizResultBreakdown` (`src/actions/attempts.ts:223-245`) runs the quiz fetch then the attempt fetch sequentially; middleware adds a `getUser()` round-trip on protected routes. Individually fine, collectively near the Hobby timeout under burst load.

Fix: set `"regions": ["sin1"]` in `vercel.json` so functions run next to the DB. Parallelize independent queries with `Promise.all` (already done in several places — extend it to the result breakdown), and cache the role lookup per request (the existing `cache()` wrapper helps; keep DB as truth but cache it for the request lifetime).

### P1-5. Storage env is ambiguous and mock routes will fail on Vercel

`.env.example` offers two R2 modes (Supabase S3 vs Cloudflare R2) with overlapping variable names, and `src/lib/r2.ts:39-46` falls back to `/api/mock-r2-upload` when creds are missing. The mock upload path writes to local disk, which is ephemeral/read-only on Vercel — uploads silently vanish, and views generate synthetic PDFs (`src/app/api/mock-r2-view/route.ts:71-107`).

Fix: choose one backend (Supabase Storage S3 keeps everything in one Free quota and one dashboard). Require the storage env at build/startup with a loud throw instead of mock fallback in production. Verify `R2_BUCKET_NAME`, CORS, and presigned-URL clock skew before launch.

---

## 5. P2 — zero-touch hardening (do once, then leave it alone)

- Pin the region. Add `vercel.json` with `{ "regions": ["sin1"] }`. There is currently no `vercel.json` at all.
- Remove `rollNumber` race. `users.roll_number` has no unique constraint (`src/db/schema.ts:34`); only the app pre-check (`src/actions/auth.ts:96-106`) guards it. Two simultaneous signups with the same roll number both pass. Add a partial unique index or accept duplicates explicitly.
- Normalize email uniqueness. The app lowercases before insert, which is good, but add a functional unique index on `lower(email)` so the DB enforces what the app assumes.
- Replace hardcoded `"batch-2025"` (spread across `quizzes.ts`, `pyq.ts`, `students.ts`, seed). One `DEFAULT_BATCH` constant or a real `batches` table; otherwise next year's cohort requires a code change — the opposite of zero-touch.
- Fix the seed for reruns. `scripts/seed.ts:121-159` inserts subjects/chapters unconditionally; a second run duplicates them or hits the `chapters.slug` unique constraint. Make it idempotent (`ON CONFLICT DO NOTHING` / lookup-then-insert) and remove credential `console.log` lines before the file ever runs in CI.
- Add the missing pieces Vercel Hobby + Supabase Free assume you have: Sentry or equivalent error tracking (server actions currently `console.error` and continue), a Supabase backup schedule (Free has no PITR — `pg_dump` to R2 weekly via a local cron), and a keep-alive ping to prevent the 7-day pause (a scheduled GitHub Action hitting a health route every few days, or accept the first-load restore delay and make it a loud error instead of fake data).
- Set function timeouts and caching headers deliberately. Quiz/PYQ reads should be `force-dynamic` with short `revalidate` where safe; static shells (login, landing) should stay static. Right now auth-gated pages are all dynamic with no cache policy stated — fine for correctness, but state it so a future edit does not accidentally cache per-student data.
- Rate-limit auth and submit actions. `loginAction`, `signupStudentAction`, and `submitQuizAttempt` have no throttling. At 500 users you do not need DDoS protection; you need protection against one misbehaving script retrying submits in a loop and burning Hobby execution hours.

---

## 6. Pre-launch checklist (action order)

1. Remove demo bypass (`middleware.ts`, `auth.ts`, `loginAsDemo`).
2. Strip `correctOption`/`explanation` from the runner payload.
3. Make `users.role` in Postgres authoritative; re-check in `requireAdmin`.
4. Gate all fallback/mock data behind non-production; production fails loudly.
5. Set DB client `max: 1`, confirm pooler URL, pin `vercel.json` regions to `sin1`.
6. Decide single vs multiple attempts; implement upsert/idempotency + server-side deadline.
7. Commit to one storage backend; fail fast when storage env is missing in prod.
8. Make seed idempotent; add `lower(email)` and `roll_number` constraints; centralize batch constant.
9. Add error tracking, backup cron, and pause-prevention ping.
10. Load-test the exam burst: 100 concurrent quiz opens + submits from one cohort against the Singapore project before announcing the launch.

After those ten, the architecture fits the free tier with margin, and the failure modes that remain (Supabase pause restores, Vercel Hobby throttles under extreme burst) degrade into visible errors with preserved client state rather than silent wrongness — which is the actual requirement for a system you never want to touch again.
