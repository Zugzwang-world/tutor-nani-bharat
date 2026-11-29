# NOW

<!-- Rewritten by the Coordinator after every merge and at the end of every session, then pushed. The thinking partner reads this first. -->

Updated: 29 Nov 2026, about 18:25 IST, TN-01 run (unattended), after the second merge

## Stage

Run TN-01 (the Wispr Flow layer) is under way from brief `docs/briefs/TN-01-wispr-flow-layer.md`. Two merge candidates are on main and live: Wispr Flow is Nani's hearing layer, a session is spoken from "Hello Nani!" to "Bye Nani!", and parents dictate into the chat. Usage is the binding stop (20% weekly at 18:22 against 23%; T0 17:08, U0 15%); with every builder done it held, so the third candidate (the new turn loop as the default, the old loop deleted) is being built, one attempt.

## What exists

- **Merge 2 (b487fec), live:** "Bye Nani!" → Nani says goodbye in Hindi, then English, the stage shows a sleepy Nani and "Phir milenge!", and 📔 Memory posts today's session note; `source` (`flow`, `paw`, `typed`) is logged on every turn; Nani never praises pronunciation from text; a turn after a reminder counts as its answer only if his words answer it; a dictated parent message sends after a 2 s "Sending…" countdown (a tap keeps it), Enter sends once, chips never auto-send. Gate: through the page (`--via flow`) 15 of 15 plus step 16; the API mode 14 of 15 with step 13 passing on its rerun; Docker and build clean; production smoke passed.
- **Merge 1 (e4f708b):** https://tutor-nani-bharat.vercel.app. On `/stage` and `/toy`, Nani's line box keeps the cursor, and a Flow dictation (a paste) sends by itself after a 400 ms quiet gap, tagged `source: flow`; a typed line sends on Enter; the paw keeps speech-to-text for roars and as the backup. The Alt shortcuts work from the box; an echo guard drops Nani's own words; a Flow badge and a `?flowlog` panel for the founder's voice test; the page log `window.__nani.log`.
- **Gates for this merge, on the merged tree:** the 15-step self-test 15 of 15 on the preview (median first sentence 2.21 s; production's baseline at T0 was 13 of 15, with step 10 failing twice, fixed by a counting line in the persona); the no-keys Docker check 11 of 11; the build and key scan clean; a smoke line through `/stage` on production passed (paste to first sentence heard 1.84 s).
- **Through the page (`script --via flow`), not yet gating:** on the first candidate, 13 of 15 with real Meta+V pastes; paste to first sentence heard median 1.88 s, p90 2.60 s (n=11). Step 10 showed a real stage flaw (the page passes step 8's reminder as the last event, so "Nani, ginti karein!" was logged as the answer to the water reminder); the fix is on `lane/nani`. Step 13 was brain variance.
- **Docs on main:** the Flow Dictionary and snippets (`docs/wispr/`, from `scripts/wispr/export.mjs`), the Flow settings sheet (`docs/spec/flow-settings.md`), suggestions for Wispr, README deck sections, `docs/deck/deck.yaml` (13 slides, numbers from `docs/deck/numbers.json`), the video plan (2:43), the real-user kit (`docs/users/`), LOOKUPS corrected (the Flow API exists, by approval).

## Next

1. Merge candidate 3 if its gate passes: the new turn client (`lib/turn/`) as the default and the old loop deleted (`lane/turn-default`).
2. The founder's voice test (`docs/spec/flow-settings.md`): apply the Flow settings, then `/stage?flowlog` with the 15 lines.
3. Record the video from `docs/video/shot_list.md`; review the deck text; submit by Mon 30 Nov, 11:59 pm IST.

## Blockers

None in the code. Weekly usage is near this run's stop line.

## Founder asks

- Disk: 8 GB free, under the 20 GB floor; nothing of this project's to clean. Free space when convenient.
- Apply the Flow settings sheet, or OK the Coordinator applying it.
- Ask Wispr for API access (enterprise@wisprflow.ai) if wanted for Round 3.
