# NOW

<!-- Rewritten by the Coordinator after every merge and at the end of every session, then pushed. The thinking partner reads this first. -->

Updated: 29 Nov 2026, about 18:45 IST, end of run TN-01 (unattended, the Wispr Flow layer)

## Stage

Run TN-01 is done: all three merge candidates are on main and live. Wispr Flow is Nani's hearing layer; a session is spoken from "Hello Nani!" to "Bye Nani!"; parents dictate into the chat; the new turn client is the live path and the old loop is deleted. Next is the founder's voice test with Flow, then the video, the deck and the real-user sessions. Submit by Mon 30 Nov, 11:59 pm IST.

## What exists

- **Live:** https://tutor-nani-bharat.vercel.app, main at 53140e6 plus the end-of-run docs.
  - **The child's input** (`lib/hearing/`, `components/hearing/`): Nani's line box on `/stage` and `/toy` keeps the cursor; a Flow dictation (a paste) sends by itself after a 400 ms quiet gap; a typed line sends on Enter; the paw keeps speech-to-text for roars and as the backup. The Alt shortcuts work from the box; an echo guard drops Nani's own words; a Flow badge; `?flowlog` for the voice test; the page log `window.__nani.log`; every turn tagged `flow`, `paw` or `typed`.
  - **The turn client** (`lib/turn/`) plays Nani's streamed reply with its wall cues; the old `talk-loop.ts`, `use-talk.ts` and `fillers.ts` are deleted.
  - **By voice, start to end:** "Bye Nani!" → Nani says goodbye in Hindi, then English, the stage shows a sleepy Nani and "Phir milenge!", and 📔 Memory posts today's session note (DEMO step 16).
  - **Parents:** a dictated chat message sends after a 2 s "Sending…" countdown (a tap keeps it); Enter sends once; chips never auto-send; the hold-to-record mic stays.
  - **Nani:** never praises pronunciation from text; counts at once with the both-languages marker when asked; a turn after a reminder is its answer only if his words answer it.
- **Measured:** the final main on production passed `script --via flow` 15 of 15 plus step 16, the no-keys Docker check and the build. Paste to first sentence heard: median 1.93 s, p90 2.40 s (n=11), of which 0.4 s is the quiet gap; send to first sentence heard 1.63 s median; no turn started the wait music. The API path's median `firstSayMs` was 2.2 to 2.3 s on the candidates (2.4 s on production at T0). Details: `docs/verify/TN-01-run.md`, docs/SELFTEST.md.
- **Gates:** `python3 -I scripts/selftest/selftest.py script --via flow --runs 1` (C2), the API mode as before, `scripts/selftest/docker-check.sh <ref>` (the no-keys Docker check), the preview bypass from `apps/web/.env.local`.
- **Docs:** the Flow Dictionary and snippets (`docs/wispr/`), the Flow settings sheet (`docs/spec/flow-settings.md`), suggestions for Wispr, README deck sections, `docs/deck/deck.yaml`, the video plan (2:43), the real-user kit (`docs/users/`), LOOKUPS with the Flow API facts, the hearing section in `docs/spec/nani.md`.
- **New code:** 4,105 lines added and 882 deleted in `apps/` and `scripts/` this run; Round 2's own code there is about 5,700 lines (CHECKLIST 11).

## Next

1. The founder applies the Flow settings sheet (or OKs the Coordinator applying it), then the voice test: `/stage?flowlog` on production, the 15 Aarav lines and two parents' lines; Claude Code reads the log into SELFTEST.md, LOOKUPS and OPEN 24, 25, 28.
2. Record the video from `docs/video/shot_list.md`; build the deck PDF from `docs/deck/deck.yaml` and review its text.
3. Two or three children aged 5 to 8 with a parent (`docs/users/`); reset production after each session.
4. Before the video: `script --via flow --runs 3` to re-measure step 13's variance (OPEN 29).

## Blockers

None.

## Founder asks

- Apply the Flow settings sheet, or OK the Coordinator applying it with computer use (it includes importing the Dictionary and the snippets).
- The Flow voice test on `/stage?flowlog`.
- Record the video; review the deck text.
- Ask Wispr for API access (enterprise@wisprflow.ai), if wanted for Round 3.
- Disk: 9 GB free, under the 20 GB floor; none of it is this project's to clean.
