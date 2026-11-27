# NOW

<!-- Rewritten by the Coordinator after every merge and at the end of every session, then pushed. The thinking partner reads this first. -->

Updated: 28 Nov 2026, about 01:30 IST, during the Step 0 run

## Stage

Step 0 in progress: the working app is in this repo and live on its own Vercel project. The no-keys mode and Docker are being built in a lane; the docs lane is merged.

## What exists

- **Live:** https://tutor-nani-bharat.vercel.app: `/stage` (the demo), `/` (parents' chat), `/toy`, `/home-base`, `/presenter`, `/pitch.html`, all public. Vercel project `tutor-nani-bharat` (team hrizzup, root `apps/web`, bom1, Node 26), deployed by the Git integration from `main`.
- **Measured on 28 Nov (Step 0's own numbers):** the stage script 15 of 15 on both self-test runs; median time to Nani's first sentence 1.97 s over 22 voice turns; 1 of 22 turns fell back to Kimi (the first after the reset). The first pass was 14 of 15 (step 13, the call to Mumma); one persona line fixed it. Source: docs/SELFTEST.md.
- **Preflight, 28 Nov:** Supabase, ElevenLabs (about 98,000 characters left), Anthropic and Kimi all pass.
- **After a reset the stage shows "Ready"** (2.3 s after the second tap), with no page errors.
- **Database:** the existing project through env vars (shared with an earlier deployment); a read-only check found everything in place, so no SQL ran. The schema of record is the one baseline migration.
- **Seed dates** move with each reset, so the seed always ends yesterday.
- **Docs:** CLAUDE.md (app sections added), HANDOFF.md, docs/CONTRACTS.md, docs/spec/ (guidance, nani, seed), docs/LOOKUPS.md (checked 28 Nov), docs/pitch/PITCH.md, DEMO (the 15 steps with the new URLs), OPEN (rows 9 to 18 added), DECISIONS (14 to 28), RESEARCH (digest appended).

## Next

1. Merge the no-keys and Docker lane, then the fresh-clone Docker check.
2. README, the done checks and the morning report.

## Blockers

None.

## Founder asks

None so far.
