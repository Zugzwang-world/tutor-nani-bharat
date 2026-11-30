# NOW

<!-- Rewritten by the Coordinator after every merge and at the end of every session, then pushed. The thinking partner reads this first. -->

Updated: 30 Nov 2026, about 13:55 IST, during run TN-03 (resumed under TN-03R after the Mac restarted; the founder is at the Mac)

## Stage

Run TN-03 (the Kid Learner Model and Learner Mode for Wispr Flow) is mid-run. Merge candidates 1 and 2 are on main and live (7dbdd69): the Learner Mode contract, the ASER data scripts, Kid Guard, `/api/learner` with the cloud judge, the on-device `serve.py`, Nani's learner side and the `/wispr-flow` screen (numbers pending). The GPU queue is running baselines; the Kid ASR head (LoRA on whisper-base) trains from about 14:50 to 16:00; the numbers merge (candidate 3) lands before the 18:00 stop. Submit by 23:59 IST tonight.

## What exists

- **Live:** https://tutor-nani-bharat.vercel.app (`/stage`, `/wispr-flow`, `/wispr-flow/bench`).
  - **Kid Guard** screens every child line before the brain (masked `heard`, notes, chat, logs) and Nani's own sentences; a held-out red-team set is caught 22 of 30 (73%) by the synchronous checks, with a Haiku check for borderline lines.
  - **Learner Mode API:** `POST /api/learner` (Scribe verbatim pass, cloud judge, snap, hint, Dictionary words, the word profile), `/api/learner/record`, `/api/learner/profile`; `serve.py` is the on-device twin at 127.0.0.1:8765.
  - **The cloud judge** (partial Scribe subset, test children): balanced accuracy 0.697 against 0.629 for the dictation shortcut, 5.6% false alarms, 93% of misreads caught; English sentences 82.5% (n = 63) beside the paper's 86% on a different test set.
  - **In Nani:** the `learner` field and her gentle correction line, the wall's word card, the shadow recording (opt-in with `?shadow=1`), step 13's tighter call line.
  - **`/wispr-flow`:** 12 sections reading the four `content/` JSON files; pending numbers show as "measuring"; the ASER credit line in the footer.
- **Data (outside the repo):** `/Users/hrishikesh/code/tutor-nani-bharat-data`: 1,515 children in classes 1 to 3 (22,466 clips, 20.8 h), split by child (asr 849, judge 211, dev 152, test 303), plus 179 class 4–5 test children.
- **Gates on candidate 1+2:** the 15-step self-test 15 of 15 plus step 16, the no-keys Docker check, the build and key scan, the learner smoke, no crude word or audio, Kid Guard in the turn; a reviewer pass, whose two findings were fixed. Details: `docs/verify/TN-03-run.md`.

## Next

1. The GPU queue: baselines to about 14:50, training to 16:00, the Kid ASR evaluation and judge features to about 16:30.
2. The judge, the bench JSON, the replay, the model card and the docs' numbers (lane L1b), then merge candidate 3 before 18:00.
3. The evening (founder): real users, the video, the deck, the form.

## Blockers

- **ElevenLabs credit:** 47,982 characters at 13:50, under the 50,000 line that gates the 15-step self-test; another project (indore-saathi) uses the same key at about 13,000 characters an hour (OPEN 36).
- **Power:** the Mac was on battery (75% at 13:40) with the GPU queue running to about 16:30.

## Founder asks

- Plug the Mac into power.
- ElevenLabs: top up, pause the other project's runs, or OK a lower gate reserve for today.
- Optional: the Wispr Flow loopback sample on `/wispr-flow/bench` (OPEN 38); the Hugging Face upload (OPEN 39).
