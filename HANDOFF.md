# Handoff

Updated: 28 Nov 2026, about 02:15 IST, after the Step 0 run (the working app brought into this repo).

A fresh Coordinator resumes from this file alone. Read it, then CLAUDE.md, then docs/thinking-partner/NOW.md.

## State

- The working app is on `main` and live: https://tutor-nani-bharat.vercel.app (`/stage` is the demo; `/`, `/toy`, `/home-base`, `/presenter`, `/pitch.html`).
- On 28 Nov the stage script passed 15 of 15 on both runs of the latest self-test, on the live code; the median time to Nani's first sentence was 2.46 s over 22 voice turns, with 0 turns on Kimi (an earlier run: 1.97 s, 1 fallback). Results: docs/SELFTEST.md.
- `/preflight` passed on 28 Nov: Supabase, ElevenLabs (about 98,000 characters left of 171,111), Anthropic (claude-haiku-5-5) and Kimi (about 11.5 in balance).
- No keys and Docker: merged and checked on a fresh clone. `docker compose up --build` with no `.env` serves http://localhost:3000; every page renders from the seed in memory and keyed features say "key not set". The no-keys code: `apps/web/lib/keys.ts` (which keys are set), `apps/web/lib/local/` (in-memory store, query, bus, routes), `apps/web/app/api/local/[...path]/route.ts`, `apps/web/components/key-note/`. Docker: `Dockerfile`, `docker-compose.yml`, `.dockerignore`, README.docker.md. Use `/Applications/Docker.app/Contents/Resources/bin/docker` (the `/usr/local/bin/docker` link is stale).
- Round 2 work (the Wispr Flow hearing layer) has not started; it begins after office hours.

## Running

- **Vercel:** project `tutor-nani-bharat`, team hrizzup (`--scope hrizzup`), root `apps/web`, functions in bom1, Node 26.x, files outside the root on. `main` deploys to production through the Git integration; pushed branches get previews behind the Vercel login. Env vars (Production and Preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `ELEVENLABS_API_KEY`, `ANTHROPIC_API_KEY`, `KIMI_API_KEY`, `BRAIN_PROVIDER=claude`. Env changes apply only to new deployments.
- **Supabase:** the existing project, reached only through those env vars, and shared with an earlier deployment that also writes to it. The schema of record is `supabase/migrations/20261128000000_baseline.sql` (idempotent). Never run destructive SQL on it. A read-only look: `supabase db query --remote=<ref> --read-only "<sql>"` from a scratch folder (the ref is in the project URL in `apps/web/.env.local`).
- **Brain:** `BRAIN_PROVIDER=claude` overrides `brain.provider` ("kimi") in content/demo.config.json. To roll back, set it to `kimi` in Vercel and push any commit. `done.ms` and `turns.timings` carry `brainProvider` and `brainAttempt`.
- **Keys:** `apps/web/.env.local` in the main checkout (gitignored), the same values as Vercel. Never print one. The repo is public.
- **Reset:** `curl -X POST https://tutor-nani-bharat.vercel.app/api/reset` restores the seed (every date moved so it ends yesterday), the sample history and the real clock, then warms the brain, the voice and the database. `?warm=0` skips the warm-up. On the stage: Alt+P, Reset, tap again, "Ready".
- **Self-test, one at a time, against production:** `python3 -I scripts/selftest/selftest.py script --runs 2` (about 3 minutes), then `bubbles`, then `offscript`. Each appends to docs/SELFTEST.md; `all` overwrites it.

## Branches

None open: both Step 0 lanes are merged and deleted. Lanes push `lane/*` branches; the Coordinator merges them into `main` and deletes them.

## Next actions, in order

1. `/kit:scope` on the chosen approach (BRIEF, Approach; office hours done 29 Nov, DECISIONS 33 to 49), with OPEN 22 to 27.
2. Before any demo: `/preflight`, then `selftest.py script --runs 1`, then a reset.
3. The founder's Project steps in `project/FOUNDER_STEPS.md` (the claude.ai Project syncs CLAUDE.md and docs/).
4. Small fixes from OPEN: the chat header title at 1440×900 (OPEN 10), dateless profile examples (OPEN 17).
5. The deck and the video (CHECKLIST 14 to 20), then the submission form (state: Maharashtra).

## Gotchas

See CLAUDE.md, Gotchas. The ones that bite first:
- Never send `temperature` to Claude Haiku 5.5 or Kimi k2.6; never send parallel brain requests.
- Only the Coordinator calls `/api/reset`: it wipes the shared chat and turns.
- Commit `pnpm-lock.yaml` with any package change.
- The Reset button on the stage asks for a second tap.
- Before every push: scan the diff for key patterns; the repo is public.
