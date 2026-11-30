# NOW

<!-- Rewritten by the Coordinator after every merge and at the end of every session, then pushed. The thinking partner reads this first. -->

Updated: 30 Nov 2026, about 17:20 IST, end of run TN-03 (resumed under TN-03R after the Mac restarted)

## Stage

Run TN-03 is done. Four merges are on main and live (last d35ae88, 17:00): Learner Mode for Wispr Flow, the Kid Learner Model's numbers, Kid Guard, Nani's learner side and the `/wispr-flow` screen with the verifier's fixes. The evening is the founder's: real users, the video, the deck and the form. Submit by 23:59 IST tonight.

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

## Next (the founder's evening, in order)

1. **Real users:** two or three children aged 5 to 8 with a parent (`docs/users/`), on production `/stage`; reset production after each.
2. **The video:** `docs/video/shot_list.md` with DEMO v2 (DEMO.md): steps 1 to 16, the learner moment on `/stage?shadow=1` (for the on-device judge: `pnpm dev` plus `uv run scripts/learner/serve.py` on this Mac), then `/wispr-flow`.
3. **The deck PDF** from `docs/deck/deck.yaml` (its numbers are filled by `node scripts/wispr/numbers.mjs`), under 10 MB.
4. **The form** by 23:59 IST: GitHub, the YouTube link, the deck PDF, the live link, state Maharashtra.

## Blockers

- **ElevenLabs:** 37,581 characters at 17:00, drained by another project on the same key (about 10,000 to 13,000 an hour this afternoon). Nani's voice for the users and the video needs it (OPEN 36).

## Founder asks

- ElevenLabs: pause the other project's runs or top up before the user sessions and the video.
- Optional: the Wispr Flow loopback sample (`scripts/learner/flow_sample.sh` with `/wispr-flow/bench`, about 15 minutes, OPEN 38); the Hugging Face upload (OPEN 39).
