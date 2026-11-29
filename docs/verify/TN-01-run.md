# TN-01 run log: the Wispr Flow layer (unattended)

Brief: `docs/briefs/TN-01-wispr-flow-layer.md`. Coordinator: one Claude Code session (Opus 5.5). Every call this run makes is a "TN-01 run call" row in `docs/thinking-partner/DECISIONS.md`.

## Start (section 8)

- **T0:** 29 Nov 2026, 17:08 IST. Start commit on main: `44c663a` (the brief's own push; office hours' push e4cfc02 is its parent, so no new DECISIONS or OPEN rows to read).
- **U0:** weekly usage 15% (all models, read from the app's usage card; resets 4 Dec). **The stop:** 21:08 IST or 23% weekly, whichever comes first.
- **Mac awake:** `caffeinate -dimsu -t 15300` running from 17:09.
- **Disk:** 9.5 GB free on the home volume, already below the 20 GB floor at T0. This project's own leftovers are next to nothing (no worktrees, no `.next`, `out/` 12 KB; none of the Docker images are this project's), so nothing was cleaned. Founder ask. The run keeps its own use small: linked `node_modules` in every worktree, `.next` deleted after each build, no Docker build below 6 GB free.
- **Preflight (17:12):** Supabase 200; ElevenLabs 90,786 characters left (80,325 of 171,111 used, creator tier); Anthropic `claude-haiku-5-5` 200; Kimi `kimi-k2.6` 200, balance 11.52; `BRAIN_PROVIDER=claude`.
- **Bypass (trap 9):** the project had no Protection Bypass for Automation secret. One was made through the Vercel API (note "TN-01 self-test automation") and kept in `apps/web/.env.local` as `VERCEL_AUTOMATION_BYPASS_SECRET`, never printed. Checked: a protected deployment answers 302 without the header and 200 with it.

## Baseline on production (17:11, before any change)

`python3 -I scripts/selftest/selftest.py script --runs 1` on https://tutor-nani-bharat.vercel.app:

- **13 of 15.** Step 10 (count both) and step 13 (the call after "Haan!") failed.
- Median `firstSayMs` 2,403 ms over 11 voice turns; 4 of 11 would start the wait music; no Kimi stalls; reminder 0.89 s after Routine's reply. Wall time 88 s.
- Step 10: Nani said "Ek, one! Do, two! Teen, three!" with no `[[count … both]]` marker. Step 13: no `[[call mumma]]` after "Haan!" (a cheer instead).
- **Reruns alone** (`--steps N --no-reset --no-report`): step 13 passed; step 10 failed again (no count at all, no House rules note). So step 10 is an existing failure on production, twice in a row; step 13 was variance.
- What follows: no candidate can pass 15 of 15 while step 10 fails on the seed's persona, so the counting line (one attempt) goes in `lane/contract`, ahead of L3's other persona lines (DECISIONS, run calls).

## Gates

(Each gate: candidate, commit, preview, ElevenLabs before and after, G1 score and medians, G2, G3, verdict.)

## Timings

(Paste to first sentence from `--via flow`: median, p90, n; next to the API path's `firstSayMs`.)
