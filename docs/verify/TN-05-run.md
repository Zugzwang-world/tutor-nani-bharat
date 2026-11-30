# TN-05 run: the story site and the submission pack

Run of 30 Nov 2026, from 22:41 to 23:26 IST, from the brief `docs/briefs/TN-05-story-site-and-submission.md`. Six lanes ran in their own worktrees, all started together: A (frame), B (live chapters), C (Learner Mode chapters), F (camera fixes), V (video) and K (deck).

## Clock

- 22:41: start. Main at 6cc5c81.
- 22:44: /preflight. All four keys work. ElevenLabs has 5,755 characters left (resets 18 Dec), Kimi $11.50, Supabase 200, Anthropic 200. That is under 25,000, so there is no narration and the video ships with captions only.
- 22:53: lane F merged and pushed (2809fd0), the first push after the founder's filming window.
- 22:58: production reset.
- 22:58 to 23:03: the recorded 15-step run on production (see below).
- 23:05: lanes A, B and C merged and pushed (0188371).
- 23:07: lane K merged, and the README numbers refreshed.

## The final checks (TN-05 section 10.5)

- **15-step run, recorded:** `selftest.py script --via flow --runs 1 --record` on production at 2809fd0. Result: 14 of 15 plus step 16. Step 8 failed: "exactly one more water reminder after +2 h, no burst" found 0. Rerunning steps 6 to 8 alone at 23:04 gave the same result (6 and 7 passed, 8 failed with 0 reminders). The water reminder's repeat after +2 h did not fire on the headless toy page in either run. Steps 1 to 7 and 9 to 16 passed. This is the final 15-step result.
- **Build:** `pnpm --filter web build` passes on main after each merge.
- **Story smoke, with keys:** `node scripts/selftest/story-smoke.mjs http://localhost:3200` on a local production build of 0188371. All 19 lines passed: /story and ?chapter=1 to 6 at 1440x900 and 390x844, and the old pages /, /stage, /toy, /home-base and /wispr-flow.
- **Story smoke, no keys:** the same check on a build with no `.env.local` (port 3201). All lines passed.
- **Docker, no keys:** `scripts/selftest/docker-check.sh 0188371` on a fresh clone. All 11 lines passed: clone, build (29 s), serve, the six pages with "Running without keys", and "key not set" on a typed line and on a Flow paste. No other containers were running, and Docker was quit afterwards.
- **Key scan:** every ref's whole history, checked for the exact values of 18 known keys plus 9 key shapes. Clean. (The counts are in the "Close" section below.)
- **Own code (CHECKLIST 11):** from 27 Nov to this run, commits that are not merges added 50,241 lines in `apps/` and `scripts/` and deleted 1,681, over 119 commits. This run added 3,636 by 23:07.
- **Live link (CHECKLIST 21):** see the "Close" section below.

## Lanes

- **F:** all three camera fixes, CSS only: the word card whole on one line and clear of the board; Nani's caption whole (five lines, a taller dock); the stage chat header in two rows. Shots are in `out/tn05/F/`.
- **A:** /story with the rail, six chapters, the landing and its one-minute pitch, Meet Nani with the slider and the plush, the live frame, five stills, the QR and the smoke check.
- **B:** chapter 3 (the step trail, the stage live, "Try saying" chips) and chapter 5 (the family tree with one button per flow, and the parents' chat live on a phone). "Do it for me" is built but switched off (`DO_IT_LIVE = false`), because the one allowed live send had to wait for the recorded run.
- **C:** chapter 4 (the trail, "what dictation hides", and the live strip in a build with keys) and chapter 6 (plates 1 to 7 and Honest notes; "How it is built" cut).
- **K:** `out/deck/deck.pdf`, 22 pages, 818 KB, text kept as text. Unmeasured numbers read "not run", the story slide has the QR, and the real-user slide reads as section 9 says.
- **V:** see the "Close" section below.
