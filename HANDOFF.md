# Handoff

Updated: 29 Nov 2026, about 18:45 IST, after run TN-01 (the Wispr Flow layer, unattended).

A fresh Coordinator resumes from this file alone. Read it, then CLAUDE.md, then docs/thinking-partner/NOW.md.

## State

- Main (the end-of-run docs on top of 53140e6) is live at https://tutor-nani-bharat.vercel.app (`/stage` is the demo; `/`, `/toy`, `/home-base`, `/presenter`, `/pitch.html`).
- Run TN-01 merged three candidates, each gated on its merged tree (the 15-step self-test, the no-keys Docker check, the build and key scan): (1) the contract, the gates, the hearing layer and the docs; (2) Nani's side (`source`, "Bye Nani!" and the session note, the persona lines, the reminder-answer fix) and the parents' dictation; (3) the new turn client as the default, the old loop deleted. The final main on production: `script --via flow` 15 of 15 plus step 16, the Docker check and the build all passed; the parents' dictation was checked with keys on production `/stage`. The run log: `docs/verify/TN-01-run.md`; the calls: DECISIONS 50 to 78.
- Production at T0 scored 13 of 15 (step 10 failing twice); the counting line in the persona fixed it. Step 13 (the call after "Haan!") is brain variance (OPEN 29).
- `/preflight` at the end: Supabase, Anthropic and Kimi working; ElevenLabs 81,466 characters left (reserve 50,000).
- Not built: the Flow API adapter (OPEN 32). Unverified: a real Flow paste into Chrome and whether the page sees the Flow key (OPEN 28), children's voices on Flow (OPEN 25), real phones (OPEN 15, 30, 31).

## Running

- **Vercel:** project `tutor-nani-bharat`, team hrizzup, root `apps/web`, bom1, Node 26.x. `main` deploys to production through the Git integration; pushed branches get previews behind the Vercel login. Protection Bypass for Automation exists (note "TN-01 self-test automation"); its secret is `VERCEL_AUTOMATION_BYPASS_SECRET` in `apps/web/.env.local` (never print it; the key scan greps for it).
- **Supabase:** shared with an earlier deployment; never destructive SQL. A reset from a preview writes that branch's seed into the database production reads: after a preview gate that does not end in a merge, reset production.
- **Brain:** `BRAIN_PROVIDER=claude` in Vercel; Kimi is the per-call backup.
- **Gates, one at a time, from a worktree of the candidate:**
  - `SELFTEST_ENV_FILE=<main checkout>/apps/web/.env.local SELFTEST_BASE=<preview> python3 -I scripts/selftest/selftest.py script --via flow --runs 1` (the gate; step 16 is reported). The env file setting is needed in any worktree outside `.claude/worktrees/`.
  - The API mode: the same without `--via flow`.
  - `scripts/selftest/docker-check.sh <ref> [port]` (the no-keys Docker check on a fresh clone; it cleans up after itself; it refuses below 6 GB free).
  - `pnpm build` and the key scan of `git diff origin/main..HEAD`.
- **Worktrees:** a symlinked `node_modules` breaks Turbopack (every page 500, or "Could not find the Next.js package"); run `pnpm install --frozen-lockfile --offline` in the worktree instead (store hardlinks, seconds).
- **Docker:** the Desktop credential helper hangs in an unattended shell; `docker-check.sh` uses a private config without it.

## Branches

None open: every lane and candidate branch of TN-01 is merged and deleted. `lane/turn`'s history is in main through `lane/turn-default`.

## Next actions, in order

1. The founder's Flow setup and voice test (`docs/spec/flow-settings.md`); read `/stage?flowlog` into SELFTEST.md, LOOKUPS and OPEN 24, 25, 28.
2. Before the video: `/preflight`, then `script --via flow --runs 3` on production, then a reset.
3. The video (`docs/video/shot_list.md`), the deck PDF from `docs/deck/deck.yaml` (`node scripts/wispr/numbers.mjs` refreshes the numbers), then the submission form (state: Maharashtra).
4. Real-user sessions (`docs/users/`), resetting production after each.

## Gotchas

See CLAUDE.md, Gotchas. New in TN-01: Playwright's `insertText` and `fill()` count as Flow dictations (a typed line in a test is `keyboard.type` plus Enter); a React-controlled field must act on a dictation in `onChange`; the page sends the last reminder once as `lastEvent`, so a turn right after a reminder is checked for answering words before Routine quotes it.
