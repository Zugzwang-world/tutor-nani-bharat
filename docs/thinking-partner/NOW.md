# NOW

<!-- Rewritten by the Coordinator after every merge and at the end of every session, then pushed. The thinking partner reads this first. -->

Updated: 29 Nov 2026, about 18:15 IST, TN-01 run (unattended), after the first merge

## Stage

Run TN-01 (the Wispr Flow layer) is under way from brief `docs/briefs/TN-01-wispr-flow-layer.md`. The first merge candidate is on main and live: Wispr Flow is Nani's hearing layer. Usage is the binding stop: 20% weekly at 18:10 against a stop at 23% (T0 17:08, U0 15%), so the run dispatches nothing new and aims for one more merge (Nani's side, plus the parents' dictation if it lands in time).

## What exists

- **Live on main (e4f708b):** https://tutor-nani-bharat.vercel.app. On `/stage` and `/toy`, Nani's line box keeps the cursor, and a Flow dictation (a paste) sends by itself after a 400 ms quiet gap, tagged `source: flow`; a typed line sends on Enter; the paw keeps speech-to-text for roars and as the backup. The Alt shortcuts work from the box; an echo guard drops Nani's own words; a Flow badge and a `?flowlog` panel for the founder's voice test; the page log `window.__nani.log`.
- **Gates for this merge, on the merged tree:** the 15-step self-test 15 of 15 on the preview (median first sentence 2.21 s; production's baseline at T0 was 13 of 15, with step 10 failing twice, fixed by a counting line in the persona); the no-keys Docker check 11 of 11; the build and key scan clean; a smoke line through `/stage` on production passed (paste to first sentence heard 1.84 s).
- **Through the page (`script --via flow`), not yet gating:** on the first candidate, 13 of 15 with real Meta+V pastes; paste to first sentence heard median 1.88 s, p90 2.60 s (n=11). Step 10 showed a real stage flaw (the page passes step 8's reminder as the last event, so "Nani, ginti karein!" was logged as the answer to the water reminder); the fix is on `lane/nani`. Step 13 was brain variance.
- **Docs on main:** the Flow Dictionary and snippets (`docs/wispr/`, from `scripts/wispr/export.mjs`), the Flow settings sheet (`docs/spec/flow-settings.md`), suggestions for Wispr, README deck sections, `docs/deck/deck.yaml` (13 slides, numbers from `docs/deck/numbers.json`), the video plan (2:43), the real-user kit (`docs/users/`), LOOKUPS corrected (the Flow API exists, by approval).

## Next

1. Merge candidate 2: `lane/nani` (`source` logged, "Bye Nani!" ends the session and Memory posts the session note, the pronunciation line, the reminder-answer fix) plus `lane/chat-dictation` (parents dictate into the chat) if it lands in time; gate with `--via flow`.
2. The founder's voice test (`docs/spec/flow-settings.md`): apply the Flow settings, then `/stage?flowlog` with the 15 lines.
3. Record the video from `docs/video/shot_list.md`; review the deck text; submit by Mon 30 Nov, 11:59 pm IST.

## Blockers

None in the code. Weekly usage is near this run's stop line.

## Founder asks

- Disk: 8 GB free, under the 20 GB floor; nothing of this project's to clean. Free space when convenient.
- Apply the Flow settings sheet, or OK the Coordinator applying it.
- Ask Wispr for API access (enterprise@wisprflow.ai) if wanted for Round 3.
