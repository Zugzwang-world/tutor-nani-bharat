# TN-03 run log: the Kid Learner Model and Learner Mode for Wispr Flow (unattended, 8 hours)

Brief: `docs/briefs/TN-03-kid-learner-model-8h.md` (it folds in TN-02). Coordinator: one Claude Code session (Opus 5.5). Every call this run makes is a "TN-03 run call" row in `docs/thinking-partner/DECISIONS.md`.

## Start (section 8)

- **Other sessions:** none running. The Flow settings session's last push is 312e33e (DECISIONS 80) and the scout's is 9de5709 (RESEARCH, 30 Nov).
- **T0:** 30 Nov 2026, 02:15 IST, main at 312e33e. **U0:** weekly usage 30% (all models, the app's usage card; resets 4 Dec). **The stop:** 10:15 IST or 60% weekly, whichever comes first.
- **Mac awake:** `caffeinate -dimsu -t 30600` from 02:16.
- **Disk:** 23 GB free on the home volume; the run's floor is 10 GB (brief section 2).
- **Preflight (02:17):** Supabase 200; ElevenLabs 63,799 characters left (107,312 of 171,111 used, creator tier; about 13,800 above the 50,000 reserve); Anthropic `claude-haiku-5-5` 200; Kimi `kimi-k2.6` 200, balance 11.51; `BRAIN_PROVIDER=claude`. The bypass secret is in `apps/web/.env.local`. Two Scribe calls (0.9 s and 7.4 s of audio) moved the character count by 0.
- **Data folder:** `/Users/hrishikesh/code/tutor-nani-bharat-data` (outside the repo; never committed).

## Baseline on production (02:20, before any change)

`python3 -I scripts/selftest/selftest.py script --via flow --runs 1` on https://tutor-nani-bharat.vercel.app:

- **14 of 15** plus step 16. Step 13 failed on its call bubbles: "ringing" and "joined" posted, "ended" did not (a different failure from OPEN 29's, where Nani asked for the roar first). Rerun alone (`--steps 13 --no-reset --no-report`): passed. Wall time 233 s.
- Paste to first sentence heard: median 2,016 ms, p90 2,775 ms (n=11); send to first sentence arrived median 1,621 ms (n=12).
- ElevenLabs characters: 63,799 before, 63,266 after (533 for the whole run).

## Lanes

| Lane | Agent | Branch | Dispatched | Back | Result |
| --- | --- | --- | --- | --- | --- |
| Contract | Coordinator | `lane/contract3` 9224b42 | 02:26 | 02:30 | types, the `word` cue, the `learner` log event, guard and client stubs, the content schemas and placeholders, the profile reset, CONTRACTS |
| L0 Data | builder-fast | `lane/data` | 02:25 | | |
| L1a Models (GPU queue) | builder | `lane/models` | 02:26 | | |
| L2 Cloud, API, Kid Guard | builder | `lane/learner-api` | 02:31 | | |
| L3 Nani | builder | `lane/nani-learner` | 02:32 | | |
| L4 The screen | builder | `lane/wispr-flow-page` | 02:31 | | |
| L6 Docs | builder-fast | `lane/learner-docs` | 02:31 | | |

## GPU queue

## Gates

## Timings
