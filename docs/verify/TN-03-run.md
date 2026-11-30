# TN-03 run log: the Kid Learner Model and Learner Mode for Wispr Flow (unattended, 8 hours)

Brief: `docs/briefs/TN-03-kid-learner-model-8h.md` (it folds in TN-02). Coordinator: one Claude Code session (Opus 5.5). Every call this run makes is a "TN-03 run call" row in `docs/thinking-partner/DECISIONS.md`.

## Start (section 8)

- **Other sessions:** none running. The Flow settings session's last push is 312e33e (DECISIONS 80) and the scout's is 9de5709 (RESEARCH, 30 Nov).
- **T0:** 30 Nov 2026, 02:15 IST, main at 312e33e. **U0:** weekly usage 30% (all models, the app's usage card; resets 4 Dec). **The stop:** 10:15 IST or 60% weekly, whichever comes first.
- **Mac awake:** `caffeinate -dimsu -t 30600` from 02:16.
- **Disk:** 23 GB free on the home volume; the run's floor is 10 GB (brief section 2).
- **Preflight (02:17):** Supabase 200; ElevenLabs 63,799 characters left (107,312 of 171,111 used, creator tier; about 13,800 above the 50,000 reserve); Anthropic `claude-haiku-5-5` 200; Kimi `kimi-k2.6` 200, balance 11.51; `BRAIN_PROVIDER=claude`. The bypass secret is in `apps/web/.env.local`. Two Scribe calls (0.9 s and 7.4 s of audio) moved the character count by 0.
- **Data folder:** `~/code/tutor-nani-bharat-data` (outside the repo; never committed).

## Baseline on production (02:20, before any change)

`python3 -I scripts/selftest/selftest.py script --via flow --runs 1` on https://tutor-nani-bharat.vercel.app:

- **14 of 15** plus step 16. Step 13 failed on its call bubbles: "ringing" and "joined" posted, "ended" did not (a different failure from OPEN 29's, where Nani asked for the roar first). Rerun alone (`--steps 13 --no-reset --no-report`): passed. Wall time 233 s.
- Paste to first sentence heard: median 2,016 ms, p90 2,775 ms (n=11); send to first sentence arrived median 1,621 ms (n=12).
- ElevenLabs characters: 63,799 before, 63,266 after (533 for the whole run).

## Lanes

| Lane | Agent | Branch | Dispatched | Back | Result |
| --- | --- | --- | --- | --- | --- |
| Contract | Coordinator | `lane/contract3` 9224b42 | 02:26 | 02:30 | types, the `word` cue, the `learner` log event, guard and client stubs, the content schemas and placeholders, the profile reset, CONTRACTS |
| L0 Data | builder-fast | `lane/data` c2cb485 | 02:25 | 02:47 | 1,515 children, 22,466 clips (class 1–3), 192 of 192 normalisation cases |
| L1a Models (GPU queue) | builder | `lane/models` | 02:26 | | |
| L2 Cloud, API, Kid Guard | builder | `lane/learner-api` | 02:31 | | |
| L3 Nani | builder | `lane/nani-learner` | 02:32 | | |
| L4 The screen | builder | `lane/wispr-flow-page` | 02:31 | | |
| L6 Docs | builder-fast | `lane/learner-docs` | 02:31 | | |

## The restart (02:47 to 12:28) and the resume (TN-03R)

- The Mac restarted at about 02:47 and every background lane stopped; the session came back at 12:28. No GPU job had started (L1a had not yet timed training). Disk was 5.6 GB at 02:45 (a macOS update snapshot took most of it; this run's data was about 6 GB), and 7 GB after deleting the `extra` clips.
- **Stock at 12:28:** every lane worktree's uncommitted work was committed as "WIP before restart" and pushed: `lane/learner-api` e017823, `lane/nani-learner` 5498c09, `lane/models` e80c713 (first commit), `lane/wispr-flow-page` b859762 (first commit), `lane/bench` 0b23160 (first commit), `lane/learner-docs` c270aa5; `lane/data` c2cb485 and `lane/contract3` 9224b42 were already pushed. Nothing was lost.
- **Disk:** this project's own leftovers were nearly nothing (no `.next`, no renders, no ASER zips, no Docker images of its own; 33 MB of worktree node_modules removed). Free was 34 GB at 12:32 (the update snapshot had cleared). With the founder's approval: the Docker build cache (3.7 GB on disk), a pnpm store prune, a uv cache prune (4.3 GiB of files), and the npm, Chrome and chrome-devtools-mcp caches: 42 GB free at 12:50. Checking Docker meant starting Docker Desktop, which restarted another project's containers by their restart policies; Docker was quit again both times.
- **Resume (brief TN-03R, 12:50):** the stop is 18:00 IST or 60% weekly (usage 33% at 12:50). `caffeinate -dimsu -t 20400` and the disk monitor restarted. Lanes resumed in TN-03R's order: L1a (the GPU path), L2, L4, L3, L1b, L6. Cut for today: the Wispr Flow loopback sample (the page says "sample pending"), H5, large-v3-turbo, ReadNet and the judge-style walkthrough.

- **Merged:** candidate 1+2 to main at 7dbdd69 (13:47). Production smoke (13:49): `script --via flow --steps 1 --no-reset` passed; `/wispr-flow` 200. ElevenLabs 47,982 after.

## GPU queue

Frozen worktree `~/code/tutor-nani-bharat-gpu` at 51cf0b9 (lane/models); a driver runs `gpu_queue.sh` stages one at a time; logs in `$DATA/logs/` (`queue.log`, `driver.log`).

- **Timing (L1a, 12:53 to 13:20):** whisper-small 9.45 s a step at batch 8 (about 144 min an epoch; batch 16 out of memory), whisper-base 6.23 s at batch 16 (about 47 min an epoch, loss 3.24 to 0.76 in 50 steps, 8.8 GB). C1 → whisper-base.
- **Baselines (13:25 to 14:21, class 1 to 3 test):** transformers whisper-small 4,494 clips in 1,344 s; transformers whisper-base 4,494 in 445 s; whisper.cpp as shipped stopped at 2,550 (battery). Scribe (L2, cloud): 1,065 clips without keyterms (judge 313, dev 180, test 572) and 368 with the keyterm.
- **Training:** whisper-base LoRA from 14:21. The first 28 steps were slow (memory pressure after the baselines were cut: about 3.8 GB of swap); from step 40, 6.1 to 6.6 s a step. Dev CER on the fixed 320-clip dev subset: step 0 (plain whisper-base) 2.216 (English 1.077, Hindi 5.788, EM 0.119); step 28 0.479; step 223 0.283; step 406 0.229; **step 589 0.196 (seen prompts 0.108, unseen 0.353; English 0.143, Hindi 0.364; EM 0.647)**. Stopped at 15:46 after the step-589 evaluation (about 1.3 epochs of 454 steps), not 16:00, because the Mac was still on battery (21%, about 45 minutes left) and the evaluation had to finish first.
- **Kid ASR evaluation:** from 15:46 (class 1 to 3 test, judge, dev, with the judge features; then a latency sample). The leftover baselines (whisper.cpp prompted, Vaani, the other latency samples, the rest of whisper.cpp as shipped) run only on AC power.

## Gates

### Candidate 1+2 (`cand/12`): the contract, L0 data, L2 Kid Guard and API with the cloud judge, L3 Nani, L4 the screen, L6 docs

Integrated in `.claude/worktrees/cand12` from origin/main 13:12 to 13:38; no merge conflicts. G1 ran on 1ebce0e; L2's last two guard fixes and `serve.py` (034cfcc) came after it, and G3, G4, G5 and G6 ran on 034cfcc.

- **G1** (`script --via flow --runs 1` on the preview, 13:33 to 13:38, at 1ebce0e): **15 of 15** plus step 16. Paste to first sentence heard median 2,058 ms, p90 2,480 ms (n=11; baseline 2,016 / 2,775); send to first sentence arrived median 1,663 ms. ElevenLabs 50,275 before, 48,963 after (the other project's drain included).
- **G2** (`docker-check.sh 1ebce0e 3011`): all 13 checks passed in 123 s (six pages, no page errors, the no-keys note, a typed line and a Flow paste answer "key not set"); cleaned up. Plus the no-keys `next start` of the candidate build: `/wispr-flow` and `/wispr-flow/bench` 200 with "measuring", `/api/learner` 503 "key not set", `/api/learner/profile` 200.
- **G3:** `pnpm build` passed at 1ebce0e and 034cfcc; the key scan of each push is clean.
- **G4** (034cfcc preview, 20 held-out class 1–3 English word and sentence clips, Flow text = the prompt): 20 of 20 verdicts, engine cloud, median 1,037 ms; agreement with the labels 13 of 20: all 10 misreads judged close or wrong, 3 of 10 correct readings judged correct (the cloud judge is cautious by design: it never says "correct" without the word in the transcript); 17 snaps flagged. A smoke check, not a metric: the judge's numbers are on the test children in content/learner-judge.json.
- **G5:** no listed crude word (196 words of 4+ letters) in 253 built files or the diff, no audio files, and "deviceID" appears only as the field's name in a doc row and a comment.
- **G6** (034cfcc preview): two crude red-team lines and a phone-number line through `/api/turn`: `heard` equals the expected masked text, and Nani's replies carry none of the masked words or the number.

### Candidate 3a (`cand/3`): the numbers so far (L1b's content and docs, L4's second pass, the README and deck numbers)

Built 16:05 from origin/main, `lane/wispr-flow-page2` 4a991db and `lane/bench` a3818fb; merged 16:06 at 846ccf5.

- **G3:** `pnpm build` passed; the key scan is clean.
- **G5:** no listed crude word in 253 built files or the diff; no audio files, child ids or device id values in the diff. The page reads every number from `content/*.json` at build time.
- **No-keys check:** `next start` of the candidate build: `/wispr-flow`, `/wispr-flow/bench` and `/stage` 200; the page shows the H1 number (86.7%), the headline snap rate (9.2%) and the credit line.
- **Not run:** G1 (the candidate changes no file outside `/wispr-flow` in the app, and ElevenLabs was under the 50,000 line); G2's Docker build (the Mac was on battery at 18%; the no-keys `next start` check stands in).
- **Production (16:07):** `/wispr-flow` serves the numbers and the credit line; `/stage` 200.

### Candidate 3b (16:12, c243641) and candidate 4 (17:00, d35ae88)

- **3b:** lane/bench a1fb3c0 (the judge, H2 and H3, the replay, the model card and docs numbers). G3 build and key scan; G5 clean (253 built files); no-keys `next start`: `/wispr-flow` shows the judge's 86.7% and the sentences' 86.8%.
- **4:** lane/models (the GPU queue scripts), lane/wispr-flow-page3 (the verifier's fixes), lane/bench 5726d00 (final numbers, every run that ended), the Coordinator's path scrub, the capture page's clip list and `flow_sample.sh`. G3 build and key scan; G5 clean, and no home path in the build, the diff or the repo; no-keys `next start`: `/wispr-flow`, `/wispr-flow/bench`, `/wispr-bench-clips.json` and `/stage` 200, the fixes visible.
- **Not run on 3a, 3b and 4:** G1 (no stage file changed after candidate 1+2, and ElevenLabs stayed under the 50,000 line: 47,982 at 13:50, 38,398 at 15:20, 37,581 at 17:00, drained by another project on the same key) and G2's Docker build (on battery for 3a; the no-keys `next start` check stood in for all three).
- **Final production (17:01):** `/`, `/stage`, `/wispr-flow`, `/wispr-flow/bench` and `/wispr-bench-clips.json` 200; `/wispr-flow` shows the final numbers and no home path. The last 15-step run is candidate 1+2's on its preview (15 of 15 plus step 16), plus the step-1 smoke on production after that merge; no final 15-step run on production (the credit rule).

## The numbers (final, `content/*.json`)

- **Kid Bench:** 8 systems, 265 rows, 303 class 1 to 3 test children, 4,494 clips. Whisper.cpp as shipped stopped at 3,077 of 4,494 (its rest pass hit a decoding error) and Scribe covers 572 of the 1,500 subset clips (368 with the keyterm), so the file is `partial`. Not run: the dev baselines and the class 4 to 5 test children (the "all" slice), H5, the Wispr Flow sample.
- **H1 held:** classes 1 to 3, English letters and words read correctly, the Kid ASR head (whisper-base + LoRA, 590 steps, about 1.3 epochs, 85 minutes) 86.7% exact on seen prompts against 25.2% for untuned Whisper small (1,837 clips, 264 children); 50.6% against 41.5% on unseen prompts (439 clips); word CER lower on both.
- **H2 held, narrowly:** the on-device judge's balanced accuracy 86.7% (4,494 clips, 303 children) against 60.6% for the dictation shortcut with Whisper small; 81.6% against 62.9% with Scribe and 81.3% against 70.0% with Scribe and the keyterm; English sentences 86.8% (136 clips), on par with the paper's 86% on a different test set, 8.2 points under the 95% field bar; test false alarms 8.5%, above the 5% cap set on dev. The cloud judge (production): 69.7% (572 clips), 5.6% false alarms.
- **H3 did not hold:** snap rates on English misreads: Scribe with the keyterm 9.2% (141), whisper.cpp prompted 5.8% (531), Scribe 3.6% (221), Whisper small 2.1% (720), the Kid ASR head 12.5% (720: fine-tuning raised it). The judge recovers 0 of the 15 misreads Scribe with the keyterm hid and 15 of the 33 whisper.cpp prompted hid.
- **H4 did not hold:** Kid Guard caught 22 of 30 held-out red-team lines (73%, bar 90%), with 1.0% false alarms on 791 clean-by-construction transcripts.
- **H5:** not run (cut).
- **Latency per clip on this Mac (median):** the Kid ASR head 64 ms, Whisper small (transformers) 284 ms, whisper.cpp 309 ms.
- **Replay:** 303 children, 4,494 checks, 1,058 mistakes caught (18 of them hidden by dictation), 623 Dictionary suggestions.

## Timings

- T0 02:15; the Mac restarted about 02:47; resumed 12:28 (TN-03R); stop 18:00. Last merge 17:00; end-of-run docs 17:00 to 17:20.
- Candidate 1+2's gate cycle (G1, G2, G3 and G4 to G6, with the reviewer's pass): 13:33 to 13:47.
- **Usage:** 30% weekly at T0, 33% at 12:50, 39% at 17:01 (stop line 60%).
- **ElevenLabs:** 63,799 at T0; 56,312 at 12:53; 37,581 at 17:00. This run spent about 3,000 (the production baseline, one 15-step gate, the G6 and smoke turns); the rest went to another project on the same key. Scribe draws no characters.
- **Disk:** 23 GB free at T0, 5.6 GB at the 02:45 low (a macOS update snapshot), 42 GB after the founder-approved cleanup, 39 GB at the end; the data folder is 5.1 GB.
- **Code:** about 16,700 lines added in `apps/` and `scripts/` from 312e33e to d35ae88 (9,300 in `apps/`, 7,400 in `scripts/`; 67 new files, tests and the hashed word list included); 102 commits on main.
