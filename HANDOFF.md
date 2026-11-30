# Handoff

Updated: 30 Nov 2026, about 17:20 IST, at the end of run TN-03 (resumed under TN-03R). A fresh Coordinator resumes from this file alone. Read it, then CLAUDE.md, then docs/thinking-partner/NOW.md.

## State

- **Main** is live at https://tutor-nani-bharat.vercel.app (`/stage` is the demo, `/wispr-flow` the Learner Mode screen; `/`, `/toy`, `/home-base`, `/presenter`, `/pitch.html`).
- **Run TN-03** (briefs `docs/briefs/TN-03-kid-learner-model-8h.md` and `TN-03R-resume.md`) merged candidate 1+2 at 7dbdd69: the Learner Mode contract, the ASER data scripts, Kid Guard, `/api/learner` with the cloud judge, `serve.py`, Nani's learner side (Kid Guard in the turn, the correction line, the word card, the opt-in shadow recording) and `/wispr-flow`. Gates: the 15-step self-test 15 of 15 plus step 16, the no-keys Docker check, the build and key scan, the learner smoke, no crude word or audio, Kid Guard in the turn; a reviewer pass whose two findings were fixed. Candidates 3a, 3b and 4 (the numbers, the verifier's fixes on `/wispr-flow`, the GPU queue scripts, the home path scrubbed) landed by 17:00 (d35ae88). H1 and H2 held; H3 and H4 did not; H5 was not run (NOW.md has the numbers).
- **The Kid Learner Model:** whisper-base with a LoRA adapter (r 32), trained 14:21 to 15:46 on the class 1 to 3 `asr` children's correct readings (about 1.3 epochs; dev CER 2.216 → 0.196). The adapter is at `~/code/tutor-nani-bharat-data/models/kid/base/best` (never in git; CC BY-NC-SA 4.0 as a derivative of ASER); the on-device judge at `.../models/kid/judge.json`.
- **The run log:** `docs/verify/TN-03-run.md`; the calls: DECISIONS 81 onwards; new open rows: OPEN 33 to 39.

## Running

- **Data (outside the repo):** `~/code/tutor-nani-bharat-data` (`manifest/clips.csv`, `clips/`, `hf/` as `HF_HOME`, `models/`, `runs/` with every system's outputs, `logs/`, `guard/words.txt`, the plain crude-word list). Never commit or deploy any of it; children are `k-0001`…
- **One command reruns the numbers:** `uv run scripts/learner/run.py all` (its GPU and paid stages need `--gpu` / `--cloud`), then `node scripts/wispr/numbers.mjs` for the README and the deck's numbers.
- **The GPU queue:** `bash scripts/learner/gpu_queue.sh baselines|train|kid|more`, from a frozen worktree (this run used `~/code/tutor-nani-bharat-gpu` at 51cf0b9); every job resumes where it stopped.
- **On-device:** `uv run scripts/learner/serve.py` (127.0.0.1:8765), with `pnpm dev` for the stage; from the public page Chrome may ask for local-network access, and the cloud judge answers instead.
- **Gates:** as in TN-01 (`script --via flow --runs 1` with `SELFTEST_ENV_FILE` and `SELFTEST_BASE`, `scripts/selftest/docker-check.sh <ref>`, the build and key scan) plus G4 to G6 (TN-03 section 7). Docker Desktop is normally off: starting it also starts another project's containers by their restart policy; quit it after the check, and put `/Applications/Docker.app/Contents/Resources/bin` on PATH (the `/usr/local/bin/docker` link is broken).
- **ElevenLabs** is shared with another project (indore-saathi) through the same key; it fell under the 50,000 reserve on 30 Nov (OPEN 36). No 15-step self-test runs below 50,000.

## Branches

Every TN-03 lane branch is pushed and merged into main: `lane/contract3`, `lane/data`, `lane/models`, `lane/learner-api`, `lane/nani-learner`, `lane/wispr-flow-page`, `lane/wispr-flow-page2`, `lane/wispr-flow-page3`, `lane/bench`, `lane/learner-docs`, `cand/12`, `cand/3`, `cand/4`. None holds unmerged work. Delete the merged ones after the run; the lane worktrees under `.claude/worktrees/` and `~/code/tutor-nani-bharat-gpu` can be removed with `git worktree remove`.

## Next actions, in order

1. The evening (founder): real users (`docs/users/`), the video (`docs/video/shot_list.md`, DEMO v2 in DEMO.md), the deck PDF (`docs/deck/deck.yaml`), the submission form by 23:59 IST.
2. If wanted: the Wispr Flow loopback sample on `/wispr-flow/bench` (OPEN 38), the Hugging Face upload (OPEN 39), a top-up or a separate ElevenLabs key (OPEN 36).
3. The founder's Flow voice test of the learner moment on `/stage?shadow=1`.

## Gotchas

See CLAUDE.md, Gotchas. New in TN-03: the shadow recording is opt-in (`?shadow=1`); the self-test's Chrome never records; a near-miss crude word shows unmasked in the browser until the server's `heard` arrives (OPEN 33); keep the stage Mac on power for any GPU job (a battery run throttled training and forced an early stop).
