# NOW

<!-- Rewritten by the Coordinator after every merge and at the end of every session, then pushed. The thinking partner reads this first. -->

Updated: 28 Nov 2026, about 02:15 IST, Step 0 done

## Stage

Step 0 is done: the working app is in this repo, live on its own Vercel project, runs with Docker and no keys, and the docs are rewritten. Next is office hours, then the Wispr Flow hearing layer (Round 2 work).

## What exists

- **Live:** https://tutor-nani-bharat.vercel.app: `/stage` (the demo), `/` (parents' chat), `/toy`, `/home-base`, `/presenter`, `/pitch.html`, all public. Vercel project `tutor-nani-bharat` (team hrizzup, root `apps/web`, bom1, Node 26), deployed by the Git integration from `main`; seven env vars for Production and Preview, `BRAIN_PROVIDER=claude`.
- **Measured on 28 Nov (Step 0's own numbers, docs/SELFTEST.md):** the stage script 15 of 15 on both runs of the latest self-test, on the live code; median time to Nani's first sentence 2.46 s over 22 voice turns; 0 of 22 turns fell back to Kimi. The run an hour earlier gave 1.97 s with 1 fallback (the first turn after a reset). The very first run was 14 of 15 (step 13, the call to Mumma); one persona line fixed it (DECISIONS 28).
- **Preflight, 28 Nov:** Supabase, ElevenLabs (about 98,000 characters left of 171,111), Anthropic and Kimi (about 11.5 balance) all pass.
- **After a reset the stage shows "Ready"** (1.8 s after the second tap on Reset, on the live code), with no page errors and no no-keys note.
- **No keys and Docker:** on a fresh clone with no `.env`, `docker compose up --build` serves the app on http://localhost:3000; all six pages render in a browser with no page errors and a "Running without keys" note, and a typed line to Nani answers "key not set" with the missing key names. Data runs in memory from the seed; live updates between pages still work. About 1,700 new lines (DECISIONS 29 to 32).
- **Database:** the existing project through env vars, shared with an earlier deployment; a read-only check found everything in place, so no SQL ran. The schema of record is the one baseline migration. Seed dates move with each reset, so the seed always ends yesterday.
- **Docs:** README (fresh), HANDOFF, CLAUDE.md (app sections), docs/CONTRACTS.md, docs/spec/ (guidance, nani, seed), docs/LOOKUPS.md (checked 28 Nov), docs/pitch/PITCH.md, docs/SELFTEST.md, DEMO (the 15 steps with the new URLs), OPEN (rows 9 to 21 added), DECISIONS (13 to 32), RESEARCH (the digest appended), CHECKLIST (rows 7 to 10 and 13 done).
- **Repo hygiene:** no old repository, deployment, project ref or hardware word in the tree or the commit log; all 39 commits are signed, with the no-reply address; every push to `main` was scanned for key patterns first (the two lane branches went up unscanned, and their content was scanned when the Coordinator pushed the merges: no match). The old stacks were not touched (the shared database excepted).

## Next

1. Office hours (`/kit:office-hours`): prior art, then OPEN 1 to 5 on the Wispr Flow hearing layer.
2. The Project steps in `project/FOUNDER_STEPS.md` (the claude.ai Project syncs CLAUDE.md and docs/).
3. Small fixes from OPEN: the stage's chat header title at 1440×900 (OPEN 10), dateless profile examples (OPEN 17).
4. The deck and the video (CHECKLIST 14 to 20); the form's state is Maharashtra.

## Blockers

None.

## Founder asks

- Disk is at about 20 to 22 GB free, near the 20 GB floor: clear old Docker images or Downloads when convenient (OPEN 21).
