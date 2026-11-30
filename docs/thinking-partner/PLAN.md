# Plan

<!-- Marathon only. Mark an item doing when you start it and done when it is merged. Add, split or drop items whenever it helps. -->

| # | Item | Size (S/M/L) | Lane | Judging criterion it moves | Status |
| --- | --- | --- | --- | --- | --- |
| L0 | Gates: the bypass in `selftest.py` and `toy-page.mjs`; `script --via flow`; `scripts/selftest/docker-check.sh`; paste-to-first-sentence in SELFTEST.md | M | Self-test (builder-fast) | Judging 2 (the main flow done by speaking, proven through the page) | done |
| L1 | Hearing: `lib/hearing/`, `components/hearing/`, the line box with focus home, dictation detection and auto-send, echo guard, barge-in, Alt shortcuts, Flow badge, `?flowlog`, the page log in the old loop, the bye page side | L | Hearing (builder) | Judging 2 and 3 (Flow is Nani's ears) | done |
| L2 | Turn client: `lib/turn/`, behind `?core=v2`, then the default with the old loop deleted | L | Turn client (builder) | Judging 2; the founder's direction (fresh modules) | done |
| L3 | Nani's side: `source` on `/api/turn`, the persona lines (counting, pronunciation, bye), `[[bye]]`, the session note | M | Coordinator plus a builder | Judging 2 (a session spoken end to end) | done |
| L4 | Parents' dictation in the chat composer | M | Parents' chat (builder) | Judging 2 and 3 (parents steer by voice) | done |
| L5 | Words and docs: kid-word list, Flow files, settings sheet, SUGGESTIONS, README, deck, video plan, real-user kit, LOOKUPS | M | Words and docs (builder-fast) | Judging 1 to 4; CHECKLIST 4, 5, 14 to 20 | done |
| L6 | Flow API adapter (stretch, dormant without `WISPR_API_KEY`) | M | Hearing (builder) | Judging 3 (Round 3) | cut (usage stop) |
| T3-C | Contract: Learner Mode types, the `word` cue, the `learner` log event, guard and client stubs, the content schemas | S | Coordinator | All (the base the lanes build on) | done |
| T3-L0 | Data: ASER fetch, convert, the manifest and split by child, held-out prompts, normalisation and its shared cases | M | Data (builder-fast) | Done 1 and 2 (the bench and the model rest on it) | done |
| T3-L1 | Bench and models: baselines, the Kid ASR head (LoRA on whisper-small), the Learner Judge, evaluation, the replay, the model card | L | Bench and models (builder, the GPU queue) | Done 1, 2 and 4 (the founder's direction: actually trained, beats benchmarks) | done |
| T3-L2 | Cloud and API: Kid Guard and its twin, the Scribe baselines, the cloud judge, `/api/learner`, the learner client, the word profile | L | Cloud and API (builder) | Done 3 and 4 | done |
| T3-L3 | Nani: Kid Guard in `/api/turn`, the shadow recording, the word card, the correction line, step 13's line | L | Nani (builder plus the Coordinator) | Done 5; judging 2 (the main flow by voice) | done |
| T3-L4 | The `/wispr-flow` screen and the `/wispr-flow/bench` capture page | M | The screen (builder) | Done 6 | done |
| T3-L5 | The Wispr Flow sample (n = 50, indicative) | M | Coordinator, computer use | Done 7 | cut (TN-03R; founder step, OPEN 38) |
| T3-L6 | Docs: README, the spec, the model card, BENCH and GUARD prose, DEMO v2, deck, shot list, LOOKUPS | M | Docs (builder-fast) | Done 8; CHECKLIST 4, 16 to 20 | done |
| T3-L7 | Stretch: H5, large-v3-turbo, ReadNet Hindi | M | builder | H5 | cut (TN-03R) |
