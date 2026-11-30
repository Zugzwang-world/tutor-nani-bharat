# NOW

<!-- Rewritten by the Coordinator after every merge and at the end of every session, then pushed. The thinking partner reads this first. -->

Updated: 30 Nov 2026, about 19:25 IST, the TN-04 pre-final window (45 minutes, the founder's short list)

## Stage

**TN-04 pre-final window (18:57 to 19:42), done on the founder's short list; nothing else from TN-04 was run:**
- /preflight at 18:58: all four keys work; ElevenLabs 37,581 left, Kimi $11.51.
- `--shots <dir>` added to the self-test's stage page (07bbdb6): a 1440×900 screenshot after every line, paw tap, Alt key and step.
- Baseline `script --via flow --runs 1 --shots` on production: 13 of 15 plus step 16; steps 6 and 7 failed on a dropped connection (RemoteDisconnected), and the rerun of 6 and 7 alone passed, so 15 of 15 plus step 16. 554 characters spent. Screenshots in `out/selftest/tn04-baseline/` (gitignored).
- Key scan of every ref's whole history (36 refs, 204 commits; the exact values of 18 known keys plus 10 key shapes): clean. Closes the scan half of CHECKLIST 12.
- `/wispr-flow` wording (TN-04 §3 item 2), merged at d0c71ba and live: "Partial run" and "not run" (latency: "not timed") instead of "still measuring", "Still running … so far" and "pending"; the Flow sample reads "not run in this round". G5: the same 704 number tokens on production and the new build. Build and no-keys page check passed.
- No-keys Docker check on a fresh clone of d0c71ba: every line passed. Docker Desktop started another project's local Supabase stack (11 `*_experiment` containers, not indore-saathi); all were stopped by 19:16 and Docker was quit. ElevenLabs 37,025 before and after: no drain.
- On-camera audit by the verifier, findings only: `docs/verify/TN-04-audit.md`. 15 findings: 1 blocks the shot (the word card at two and three stars splits the word, "Mang / o", and covers the board's tiles), 7 visible (Nani's caption cut at two lines mid-sentence; the chat header reads "A.." (OPEN 10); the wall keeps the Mumma phone scene through "Phir milenge!"; the "What next?" cards run edge to edge; the top band shifts when a job chip appears; and more), 7 minor. The video must be filmed with keys: a no-keys build shows a "Running without keys" pill. Not reached without keys: the one-star card, the phone chat's Routine reply, the report's live today data, Nani's reminder caption.

Before TN-04: run TN-03 is done. Four merges are on main and live (last d35ae88, 17:00): Learner Mode for Wispr Flow, the Kid Learner Model's numbers, Kid Guard, Nani's learner side and the `/wispr-flow` screen with the verifier's fixes. The evening is the founder's: real users, the video, the deck and the form. Submit by 23:59 IST tonight.

## What exists

- **Live:** https://tutor-nani-bharat.vercel.app: `/stage` (the demo; `/stage?shadow=1` for DEMO v2's learner moment), `/wispr-flow` (the payoff screen), `/wispr-flow/bench` (the Flow sample's capture page).
- **The Kid Learner Model:** whisper-base with a LoRA adapter, trained on this Mac on 792 class 1 to 3 children's correct readings (7,256 clips, 590 steps, about 85 minutes). The weights stay on the Mac (`~/code/tutor-nani-bharat-data/models/kid/base/best`).
  - **H1 held:** English letters and words read correctly, 86.7% exact on seen prompts against 25.2% for untuned Whisper small; 50.6% against 41.5% on unseen prompts (303 test children).
  - **H2 held, narrowly:** the on-device judge's balanced accuracy 86.7% against 60.6% for the dictation shortcut (4,494 clips); English sentences 86.8%, on par with the paper's 86% (a different test set), 8.2 points under the 95% bar; test false alarms 8.5%, above the 5% cap set on dev. The cloud judge on production: 69.7%.
  - **H3 did not hold:** dictation with the word as a hint hid 9.2% of misreads; the judge recovered none of those 15; fine-tuning raised our own head's snap rate to 12.5%.
  - **H4 did not hold:** Kid Guard caught 73% of a held-out red team (bar 90%), with 1.0% false alarms.
  - **H5:** not run. **Latency:** 64 ms a clip on device against 284 ms for Whisper small.
- **Kid Guard** screens every child line before the brain and Nani's own sentences; **Learner Mode API** (`/api/learner`, `/record`, `/profile`) and the on-device twin `serve.py`; the replay of 303 held-out children (1,058 mistakes caught, 18 hidden by dictation).
- **Gates:** candidate 1+2 passed the 15-step self-test (15 of 15 plus step 16), the no-keys Docker check, the build and key scan, the learner smoke, G5 and Kid Guard in the turn; candidates 3a, 3b and 4 (numbers and the page only) passed the build, the scan, G5 and a no-keys check. No final 15-step run on production: ElevenLabs is under the 50,000 line. Details: `docs/verify/TN-03-run.md`; the walkthrough: `docs/verify/TN-03-walkthrough.md`.
- **Docs:** `docs/learner/` (MODEL_CARD, BENCH, GUARD, DEMO-v2), `docs/spec/learner-mode.md`, the README's Learner Mode section, deck slides, the shot list, LOOKUPS; one command: `uv run scripts/learner/run.py all`.

## Next (from TN-04, not yet run)

1. The founder's short Flow check on production (handed over at 19:10).
2. The camera polish from `docs/verify/TN-04-audit.md` (one pass, display only), and OPEN 42 (epochs about 1.3).
3. On the final main: G1 (`script --via flow --runs 1 --shots`), CHECKLIST 11 (Round 2's line count) and CHECKLIST 21 (production serves main's last commit).
4. The rehearsals R2 to R4 (TN-04 §6), then reset production and freeze the app for chat 2 (the video, the deck, the form by 23:59 IST). No real-user sessions this round (the founder's call).

## Blockers

- **ElevenLabs:** 37,025 characters at 19:18, steady since 18:29 (OPEN 36). The founder's call: no top-up tonight.

## Founder asks

- ElevenLabs: pause the other project's runs or top up before the user sessions and the video.
- Optional: the Wispr Flow loopback sample (`scripts/learner/flow_sample.sh` with `/wispr-flow/bench`, about 15 minutes, OPEN 38); the Hugging Face upload (OPEN 39).
