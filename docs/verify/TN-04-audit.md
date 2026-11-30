# TN-04 camera audit (findings only)

Mon 30 Nov 2026, 19:30 IST. Commit d0c71ba. Sources: a local no-keys production build on http://localhost:3100 (seed in memory, `?demo=1` wall cycle, the 📈 report, the `/` chat, `/wispr-flow`) plus tonight's with-keys baseline screenshots in `out/selftest/tn04-baseline/` (31 PNGs) and `out/selftest/tn04-baseline-rerun67/`. My own screenshots are in `/Users/hrishikesh/code/tutor-nani-bharat/out/tn04-audit/` (names below are relative to that folder). Nothing was changed, production was never opened.

Sizes used: 1440×900, and 1440×932. This Mac's display is 2880×1864 Retina, which I read as 1440×932 logical points (the "looks like" line was not printed, so that is inferred, unverified). Full-screen Chrome on a notched display may give a little less than 932 high. Every `/stage` state looked the same at 1440×900 and 1440×932; there is no stray scrollbar at either size (document height equals window height). `/` was checked at 390×844 and 412×915, `/wispr-flow` at 1440×900.

Important note for the shoot: the local build runs without keys, so it shows a floating pill "Running without keys · Voice and brain: key not set · Data: in memory" on `/stage` (top left of the wall), on `/` (floats over the chat, covers the "Papa" label at 390 and 412) and on `/wispr-flow` (floats over headings such as "The Kid Learner Model"). The with-keys baseline shows no pill anywhere. So the pill is not a defect with keys, but the video must be shot with keys. At the "5+3" counting scene (`stage-1440x900-demo-09.png`) the top row of stars starts at about y=25 and sits right under that pill.

Total: 1 blocks the shot, 7 visible, 7 minor.

## Findings, most severe first

### Blocks the shot

**1. Word card breaks the word in half and covers the board tiles.**
Screen `/stage`, 1440×900 and 1440×932, state: word card at two and three stars (the `?demo=1` cue after `_OON`). Category: clipped / overlapping. The card is too narrow for its word: the two-star card reads "Moo" then "n" on a second line, and the three-star card reads "Mang" then "o". The card also sits on top of the N and T tiles of the spelling board (the N tile is half hidden behind it, the T tile too), so the board and the card fight each other. Cause in the CSS: `.wall-wordcard` has `width: min(30cqmin, 26cqw)` and sits at `right: 3cqmin`, centred vertically (`apps/web/components/wall/wall.css` around line 606). Severity: blocks the shot (D7). Screenshots: `stage-1440x900-demo-17.png` (two stars, "Moo / n"), `stage-1440x900-demo-18.png` (three stars on the board, "Mang / o"), `stage-1440x900-demo-19.png` (three stars over Nani's face, same break), and the 932 versions `stage-1440x932-demo-17.png`, `-18.png`. The one-star card (wrong) cannot be reached without keys, see the not-reached list.

### Visible

**2. Nani's caption is cut off with an ellipsis in the middle of her sentence.**
Screen `/stage`, 1440×900, every state where Nani speaks. Category: cut off. The caption under the face is clamped to two lines (`-webkit-line-clamp: 2` in `apps/web/app/stage/stage.css` line 97) and the sentence is cut: "Ab batao, sher ko English mein Lio…", "Raat ko aasmaan mein aur…", "Ab batao, Moon ko Hindi mein kya…", "Tum bhi roar karke dikhao, sher k…". The caption is the thing the viewer reads in the video, so the cut shows in nearly every Nani shot. Severity: visible, high. Screenshots: `out/selftest/tn04-baseline/005-run1-step02-end.png` ("Raat ko aasmaan mein aur…"), `009-run1-step04-end.png` ("Ab batao, Moon ko Hindi mein kya…"), `010-line-Lion-kaise-roar-karta-hai.png` ("Tum bhi roar karke dikhao, sher k…"), `013-run1-step06-end.png` and `016-run1-step08-end.png` ("Lio…").

**3. Chat header title is squeezed to nothing (OPEN 10 confirmed).**
Screen `/stage`, 1440×900 (and 932), at rest and in every state. Category: cut off. The header reads "A.." over "Yo.." where it should read "Aarav's Nani" over "You, Nani and her 4 helpers". The text column is only 24 px wide (the text needs 108 and 160 px) because the avatar stack, the 📈 button and the Mumma|Papa switch take the row. The cause is the stage's `headerSlot` (the Mumma|Papa switch from `apps/web/app/stage/who-switch.tsx`) added to `apps/web/components/chat/chat-header.tsx`, whose `h1` and subtitle use `truncate`. The same header is fine on the phone sizes (390 and 412 show the full title and subtitle). Severity: visible (it is in every stage frame). Screenshot: `stage-1440x900-01-rest.png` (crop the top of the chat column).

**4. The wall keeps showing the Mumma phone scene after the call has ended, including at "Phir milenge!".**
Screen `/stage`, with keys (baseline). Category: a label that is no longer true. After End call and through "Bye Nani" the wall still shows the big grey phone and the word "Mumma", while the dock caption reads "Phir milenge!". The sleepy Nani is then only the small eyes-closed face in the dock; the big face is not on the wall, so the sleepy-Nani shot is weak. The wall goes idle only after its 120 s idle timer, which is longer than the shot. Likely file: `apps/web/components/wall/Wall.tsx` (the call cue has no end cue). I could not check whether it is intended. Severity: visible (D5). Screenshots: `out/selftest/tn04-baseline/026-endcall.png`, `029-run1-step15-end.png`, `030-line-Bye-Nani.png`, `031-run1-step16-end.png` (the last two read "Phir milenge!" over the phone).

**5. The "What next?" choice cards run edge to edge on the wall.**
Screen `/stage`, 1440×900, the choices cue. Category: cut off / misaligned. The four cards (Song, Letters, Count, Animals; Mango, Letters, Count, Animals in the baseline) fill the whole wall width: the left card touches the left edge, the right card touches the divider, and the word "Animals" fills its card with no padding. Likely `apps/web/components/wall/wall.css` (the choices row) and `scenes.tsx`. Severity: visible. Screenshots: `stage-1440x900-demo-11.png`, `out/selftest/tn04-baseline/021-line-Nani-ab-kya-khelenge.png`.

**6. The top band: titles truncate and re-flow when the job chip appears, and the sub-lines are too small.**
Screen `/stage`, 1440×900, from Routine's job onward. Category: cut off / layout jump / too small. At rest there are two chips with whole titles ("Good night, Aarav! Kal phir khelenge."). When Routine's job is added there are three chips and every title and sub-line is cut: "Aarav beta, paani pi lo th…", "Good night, Aarav! Kal p…", "Evening brief for Mumma…", "next 23:04 · Mu…", "tmrw 20:30 · Na…". The existing chips shrink and re-truncate at that moment (a layout jump). The sub-lines ("Mon 30 Nov", "next 20:30 · Nani · daily") are 8.91 px, which is hard to read in a 1080p frame. The countdowns (about 20 px) are fine. Likely files: `apps/web/app/stage/band.css`, `jobs-board.tsx`, `top-band.tsx`. Severity: visible (D4). Screenshots: `stage-1440x900-01-rest.png` (two chips), `out/selftest/tn04-baseline/013-run1-step06-end.png` and `016-run1-step08-end.png` (three chips, with the "+2 h" pill under the clock).

**7. Nani's reminder caption was not seen in any baseline frame.**
Screen `/stage`, with keys. Category: not confirmed. The reminder reached the chat ("Reminded Aarav: Aarav beta, paani pi lo thoda! Paani piya?", from playtime, twice, once at once and once after the +2 h jump), but in the frames 013 to 017 the wall caption is still the older "Ab batao, sher ko English mein Lio…" line. If the reminder caption only shows for a moment while Nani speaks, the screenshot could have missed it; I cannot tell from stills. Severity: visible if it never shows (D4 stage side), otherwise none. Screenshots: `out/selftest/tn04-baseline/014-run1-step07-end.png`, `015-alt-Digit2.png`, `016-run1-step08-end.png`, `017-run1-step09-end.png`.

**8. Line box placeholder is cut off at rest.**
Screen `/stage`, 1440×900, at rest after Reset. Category: cut off. The placeholder reads "Aarav's line: speak with" and the rest ("Flow, or type") is cut; the input is 227 px wide at 18 px. When a Flow paste lands the words fit and the badge "Got his words" then "Sent to Nani" shows correctly, so only the empty box looks unfinished. Likely `apps/web/app/stage/stage.css` or the `hear-input` rule (components/hearing is outside the listed folders). Severity: visible, low. Screenshots: `stage-1440x900-01-rest.png`, `stage-1440x900-flow-1-landed.png`, `stage-1440x900-flow-2-sent.png`.

### Minor

**9. "Today's stickers" is low contrast and is a large empty strip.** `/stage`, 1440×900, at rest and in most states. Dark grey text on near-black, roughly 2 to 1, in a band about 100 px tall; stickers appear in it as the session goes (small, about 35 px). Screenshot: `stage-1440x900-01-rest.png`.

**10. The orange glow of the highlighted parent card spills over the divider onto the wall's right edge.** `/stage`, 1440×900, visible as an orange vertical glow at x about 715 to 720, y about 140 to 350 in many wall frames (`stage-1440x900-demo-02.png`, `-05.png`). Minor.

**11. The presenter handle "⋯" at the bottom right of the dock is faint but visible in every frame.** `/stage`, about (697, 884). It belongs to the presenter drawer, which is out of scope; noted only because it is on camera. Screenshot: `stage-1440x900-01-rest.png`.

**12. The "TRY SAYING" chip is cut at the screen edge on the phone.** `/` at 390×844 and 412×915: "Remind him to drink water now, and then e…" runs off the right edge (a scrolling chip row, so likely by design). It disappears when the composer has text and the "Sending…" row shows. Screenshots: `chat-390x844-01b-who.png`, `chat-412x915-01b-who.png`.

**13. `/wispr-flow` spacing and alignment.** At 1440×900: in "Why kids, why now" the paragraph "Today Flow's terms keep children off their own accounts…" sits directly under the footnote "The three figures above come from search excerpts…" with no gap, and in "Honest notes" the list is indented about 10 px further than its heading. Screenshots: `wispr-flow-vp-16.png` ("Why kids, why now") and `wispr-flow-vp-17.png` ("Honest notes") (the closing sections; use `wispr-flow-full.png` for the whole page, 14,253 px tall).

**14. `/wispr-flow` "Live from this session" panel reads "Waiting for the first word."** Followed by "When Aarav reads a word on the stage, it shows here within a few seconds." It is a true empty state, not a claim that work is running, but it is the one waiting-style line left on a page the video rule says must not read "pending". Screenshot: `wispr-flow-vp-14.png` (the "Live from this session" section; the full-page file also shows it).

**15. The report scrolls and its first screen cuts the "What he explored" panel at the fold.** `/stage` 📈 report, 1440×900. The overlay is 2,740 px (today), 2,984 px (week) and 3,323 px (month) tall and scrolls inside itself, so the camera has to scroll it; the first screen ends in the middle of the petal chart ("Language and letters", "Numbers and thinking"). The top of each of the three periods is clean and legible. In the scrolled shots the page header looks translucent, so content may slide under the title "Aarav's progress"; I did not check this at full size. Screenshots: `stage-1440x900-report-today.png`, `-week.png`, `-month.png` and the `-s1`, `-s2`, `-s3` scrolled shots.

## States I could not reach, and why

- Word card at one star (verdict "wrong"): `?demo=1` only cycles "close" (two stars) and "correct" (three stars). The real path (`?shadow=1`) needs the mic buffer and the Scribe key. Not audited; by reading the CSS, `.wall-wordcard[data-verdict="wrong"]` exists, but the same narrow card width will apply.
- With-keys replies from Routine, Lessons and Memory, and today's plan changing to "M for Mango": seen only in the baseline stills (frames 013 to 024); the chat shows them, the cards fly in, no overlap found there, but I did not rebuild them locally (agents do not answer without keys).
- Memory's answer with the 📈 card and the report with today's real data: the 📈 card ("Aarav's progress, Today, with his week and month") is in the baseline (028 to 031) and is clean; the report I could only open locally, where "today" is empty ("No playtime with Nani yet today."), so the with-keys "today" content was not seen. The `rerun67` folder has no report frames.
- Nani's reminder caption on the wall: see finding 7.
- Phone chat: Routine's reply and the job on the 390 and 412 phone were not reachable without keys (the local agents answer with "Key not set: Nani's agents need KIMI_API_KEY to answer."). Only the header, the composer, the typed line and the "Sending…" countdown row were checked.
- 1440×932 was run for the wall cycle and the at-rest view only; the flow paste and the report were run at 1440×900 only.

## Screens that are clean

- `/` at 390×844 and 412×915: header (title "Aarav's Nani", "You, Nani and her 4 helpers", the 📈 button, the avatar stack), the who-is-this prompt, the typed line in the composer, and the "Sending…  Tap to edit" row (it replaces the TRY SAYING row, so nothing jumps). No horizontal scroll at either size. Nothing wrong apart from the no-keys pill and finding 12.
- `/stage` at rest: both columns, the clock and the chips, the chat and the six parent cards (the only defects are 3, 8, 9 and 11).
- `/stage` Flow paste: the badge goes "Flow ready", "Got his words", "Sent to Nani", then back to "Flow ready"; the line box and the Say button behave.
- The wall scenes in the demo cycle: Mango, spelling board with tiles (the S wrong and M right tile moves), Moon with "chand", Monkey with "bandar", counting 3 mangoes (ek, do, teen), 5+3, 1+1, cheer with confetti, the song with animals, the call "Mumma": all readable, nothing clipped except finding 5.
- The report's top screen for today, this week and this month: clean and readable at 1440×900.
- `/wispr-flow` at 1440×900: nothing says work is still running. I searched the page text for "pending", "measuring", "still going", "running", "coming", "wait" and "loading". The only hits are: the hero and Kid Bench badges "Partial run: some systems on part of the test set"; "Wispr Flow: not run in this round" (Kid Bench); "The Wispr Flow sample was not run in this round" (Honest notes); "not run: the stretch was cut for today" (H5); "Still in progress 1,499" (a count of child-word pairs, not a status); "running on this Mac" (the model); and finding 14. The hero, the tables, the charts, the data-engine diagram, the downloads and the notes show no overlap or cut text.
