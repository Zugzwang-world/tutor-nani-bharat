# Plan

<!-- Marathon only. Mark an item doing when you start it and done when it is merged. Add, split or drop items whenever it helps. -->

| # | Item | Size (S/M/L) | Lane | Judging criterion it moves | Status |
| --- | --- | --- | --- | --- | --- |
| L0 | Gates: the bypass in `selftest.py` and `toy-page.mjs`; `script --via flow`; `scripts/selftest/docker-check.sh`; paste-to-first-sentence in SELFTEST.md | M | Self-test (builder-fast) | Judging 2 (the main flow done by speaking, proven through the page) | done |
| L1 | Hearing: `lib/hearing/`, `components/hearing/`, the line box with focus home, dictation detection and auto-send, echo guard, barge-in, Alt shortcuts, Flow badge, `?flowlog`, the page log in the old loop, the bye page side | L | Hearing (builder) | Judging 2 and 3 (Flow is Nani's ears) | done |
| L2 | Turn client: `lib/turn/`, behind `?core=v2`, then the default with the old loop deleted | L | Turn client (builder) | Judging 2; the founder's direction (fresh modules) | doing |
| L3 | Nani's side: `source` on `/api/turn`, the persona lines (counting, pronunciation, bye), `[[bye]]`, the session note | M | Coordinator plus a builder | Judging 2 (a session spoken end to end) | done |
| L4 | Parents' dictation in the chat composer | M | Parents' chat (builder) | Judging 2 and 3 (parents steer by voice) | done |
| L5 | Words and docs: kid-word list, Flow files, settings sheet, SUGGESTIONS, README, deck, video plan, real-user kit, LOOKUPS | M | Words and docs (builder-fast) | Judging 1 to 4; CHECKLIST 4, 5, 14 to 20 | done |
| L6 | Flow API adapter (stretch, dormant without `WISPR_API_KEY`) | M | Hearing (builder) | Judging 3 (Round 3) | cut (usage stop) |
