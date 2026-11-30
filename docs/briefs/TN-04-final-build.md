# TN-04 · Final build: camera polish and final checks

Written 30 Nov 2026, about 18:50 IST, by the thinking partner, from Part A of the Project doc `claude/pending-before-submission.md` and the founder's calls up to 18:33. It is for the Coordinator. Main is at a9e90f4; the last app change is d35ae88 (17:00).

Size: one M lane (the camera polish), plus the Coordinator's S work, the final gates and the founder's rehearsals. Submission (the video, the deck, `docs/submission.md` and the form) is the next chat. This run ends with production reset and the app frozen.

## 0. The founder's calls (18:20 to 18:33)

- Keep everything as built. Remove nothing.
- ElevenLabs stays as it is: no top-up, no key change, and no fal tonight.
- No real-user sessions this round. CHECKLIST 5 stays open; the sessions come before the final demo.
- Build type on the form: an extension of the Round 1 idea (chat 2).
- **The learner moment goes in the video,** filmed with the on-device judge (chat 2 films it). The lion shot (D3, with its card K3) is dropped to make room, so the paw is not featured.
- **The UI/UX polish covers only what the camera shows.**
- The Wispr Flow sample stays parked (OPEN 38).

## 1. Done means

1. Every on-camera screen in §3 looks right at the filming sizes. Nothing is cut off, overlapping or too small to read in a 1080p frame, and no label says work is still running.
2. `/wispr-flow` gives the training as about 1.3 epochs, not 1 (OPEN 42).
3. The final main passes G1, G2 and G3, and production serves main's last commit. CHECKLIST 11, 12 and 21 are done, with evidence.
4. The founder's rehearsals R1 to R4 (§6) are done, and their findings are logged.
5. Production is reset and the app is frozen for chat 2. NOW, HANDOFF, OPEN, DECISIONS and CHECKLIST are current and pushed.

## 2. Limits

- **Display only.** Allowed: CSS, layout, sizes, and on-camera labels that are no longer true. Not allowed: any change to behaviour, timing, focus, shortcuts, the wall bus, the turn, prompts, the persona, the agents or `content/`, except §4. Nani's line box must keep the cursor (DECISIONS 60 and 73).
- **One polish pass and one fix round.** Anything that is not a clean fix stays as it is and goes to OPEN.
- **Paid calls:** only the baseline run, G1 and the founder's rehearsals. Run /preflight before each. G1 needs more than 20,000 characters; the 50,000 rule is lifted for this one run, as agreed.
- **Production has one user at a time.** Never reset it or run a self-test while the founder rehearses on it, and tell him before a self-test starts. The founder's local rehearsal (R2) uses the same Supabase, so it counts too.
- **Docker (G2).** Docker Desktop also starts another project's containers by their restart policy (HANDOFF). If those containers call ElevenLabs on the shared key, they drain Nani's credit, as indore-saathi did this afternoon (OPEN 36). Whether they do is unverified. As soon as Docker is up, stop every container that is not this check's. Quit Docker after the check. Read the balance before and after.
- **Skipped tonight** (log in DECISIONS, keep the OPEN rows):
  - OPEN 13: the three fallback lines play only when something fails, and regenerating them spends credit.
  - OPEN 17: step 9's profile is not filmed.
  - OPEN 18: `content/tour.json` is not rendered. Its only reader, `lib/tour-bus.ts`, has no importers (confirm with a grep).
  - OPEN 34: a persona change on the last evening, not on camera, and step 13 is already sensitive to the brain.

## 3. Camera polish (M: one builder, Opus 5.5 xhigh, own worktree)

### What the camera shows

| Screen | Sizes | States on camera |
| --- | --- | --- |
| `/stage` | 1440×900, and the stage Mac's own full-screen Chrome size (read it on the Mac) | At rest after Reset. A Flow paste in Nani's line box, with the Flow badge and the caption (D1). The moon, the _OON board, its tiles and the cheer (D2). Routine's reply, the job and its countdown on the jobs board, and Nani's reminder caption (the stage side of D4). Lessons' and Memory's replies and today's plan changing to M for Mango (S1). Sleepy Nani, "Phir milenge!" and Memory's session note (D5). Memory's answer with the 📈 card, then the report: today, this week, this month (S2). The word card at one, two and three stars with its line (D7, `?shadow=1`). The chat header (OPEN 10). |
| `/` (the parents' chat) | 390×844 and 412×915 | The header. The composer with a dictated line and the "Sending…" countdown row. Routine's reply and the job (D4, on the phone). |
| `/wispr-flow` | 1440×900 | The hero, then each section from top to bottom. It was fixed after the walkthrough (DECISIONS 107), so check it and change only what is wrong now, starting with item 2 below. |

Out of scope: `/toy`, `/home-base` on its own, `/presenter`, `/pitch.html`, the presenter drawer, the agent profiles, the call and `/wispr-flow/bench`.

### Known items

1. **OPEN 10.** The stage's chat header title truncates at 1440×900 (`components/chat/chat-header.tsx`, in the stage's right half).
2. **`/wispr-flow` says work is still running, which is no longer true.** The runs ended at 17:08 and the Flow sample is parked. Change the wording only; the page must still say plainly what was not run, and no number changes (G5). The video's rule is never to film a page that reads "pending".
   - `components/wispr-flow/fmt.ts`: `STATUS_NOTE.partial` reads "Some numbers still measuring". In `parts.tsx`, the badge's title reads "The run that measures these is still going…". Say instead that it is a partial run: some systems ran on part of the test set, and the notes say which.
   - `parts.tsx`: `Val` shows "measuring" for a missing value. Make it "not run".
   - `bench.tsx` (`FlowPending`) reads "Wispr Flow: sample pending … until then no Flow numbers are shown", and `rest.tsx` reads "The Wispr Flow sample is pending". Make both "not run in this round". Keep the capture-page link and the note that Flow's numbers would be indicative.
3. Whatever the audit finds.

### How

1. **Audit before any change.** Take screenshots of every state in the table. Without keys, use the seed in memory, `?demo=1` on the wall (on `/stage` or `/home-base`) for every cue including the word card, and the 📈 button for the report. With keys, use the baseline run's screenshots (§5, step 2), at 1440×900. List each defect: cut off, overlapping, clipped, too small to read in a 1080p frame, low contrast, misaligned, a layout jump when a card appears, a stray scrollbar, or a label that is no longer true.
2. **Fix in one pass.** Use plain CSS with prefixed class names (CLAUDE.md, Gotchas). Folders, set with /kit:freeze: `apps/web/app/stage/`, `apps/web/components/chat/`, `apps/web/components/report/`, `apps/web/components/wall/`, `apps/web/components/wispr-flow/`. If a fix needs the shared layer (`globals.css`, `layout.tsx`), say so in the hand-back and the Coordinator makes it.
3. **After screenshots** of every fixed state, at the same sizes. Keep them under `out/` and list them in the run log.
4. **Hand-back** in five lines: the branch, the defects with before and after, and anything left.

### The gate for the merge

- `pnpm build` passes.
- A no-keys `next start` renders every page with no page errors.
- G5: every number on `/wispr-flow` still matches `content/*.json`, and no crude word or dataset audio appears.
- The line box still takes the cursor back after a click on a chat bubble (DECISIONS 73).
- G1 (§5, step 6) covers the rest.

## 4. Small fix (S, the Coordinator): OPEN 42

`scripts/learner/kid_card.py` takes the largest logged epoch, 1.0. The head ran 590 steps at 454 steps an epoch, about 1.3.

1. Compute epochs as steps divided by steps per epoch.
2. Regenerate `content/kid-model.json`, and the epochs line that `scripts/learner/fill_docs.py` writes.
3. Run `node scripts/wispr/numbers.mjs`.

The diff may change only the epochs value and the lines that quote it. If anything else moves, revert and leave OPEN 42 open. Run G5 after.

## 5. Order of work

1. **/preflight.** Log the balance.
2. **The baseline run, with screenshots.**
   - Add `--shots <dir>` to `scripts/selftest/stage-page.mjs` (S): a screenshot after each step at 1440×900, into `out/`.
   - Run `python3 -I scripts/selftest/selftest.py script --via flow --runs 1` on production. Its screenshots go to the builder, and its score is the baseline before the polish. If one step fails, rerun that step alone once (DECISIONS 91).
   - Then tell the founder that production is his (R1).
3. **Dispatch the builder (§3).** The Coordinator does §4 meanwhile.
4. **R1 (the founder, on production) while the builder works.** Afterwards, read the `?flowlog` panel into SELFTEST.md and LOOKUPS (OPEN 28). Anything he says looks wrong joins the builder's list if it is on camera.
5. **Merge** the polish and §4 after their gates. Push, and wait for production to deploy.
6. **Final checks on the final main,** in this order:
   1. **G3:** `pnpm build`, then the key scan over the whole history of every branch, with the same patterns as before. This closes CHECKLIST 12. The home path in old commits stays (the founder's call).
   2. **G2:** `scripts/selftest/docker-check.sh <sha>` on a fresh clone, with the Docker guard in §2.
   3. **/preflight.** Then tell the founder production is in use.
   4. **G1:** `script --via flow --runs 1` on production, with `--shots`.
      - Step 13 alone may be rerun once.
      - Any other failure: stop and find the cause. If the polish caused it, revert the polish merge and run G1 again.
      - Then look at the screenshots of the on-camera states. A defect left there is logged, not fixed, unless the fix is one line of CSS; then run the step-1 smoke on production.
   5. **CHECKLIST 11:** count Round 2's own lines in `apps/` and `scripts/` since 27 Nov, write the number, and close the row.
   6. **CHECKLIST 21:** confirm production serves main's last commit, and close the row.
7. **R2 to R4 (the founder),** after G1.
8. **Close.**
   - Reset production.
   - With /kit:freeze, limit the main checkout to `docs/` and the video and deck scripts, so chat 2 cannot change the app.
   - Update NOW, HANDOFF, OPEN, DECISIONS and CHECKLIST, then push.

## 6. The founder's rehearsals

The founder does no code. The Coordinator sets each one up, logs what happens and never resets during one.

- **R1 (production `/stage?flowlog`, after step 2).**
  - The founder binds the Flow key by hand in Flow's settings: Caps Lock or a mouse side button, hands-free (OPEN 24). Computer use cannot press Caps Lock (DECISIONS 80).
  - He resets from the drawer: Alt+P, Reset, then wait for Ready.
  - He says the 15 lines through Flow (OPEN 25 and 28). At step 13, if Nani asks for the roar at once, he says the line again (OPEN 29).
- **R2 (after G1): the learner moment, set up exactly as it will be filmed.**
  - Use a local production build, not `pnpm dev`. Dev mode is slower on a first turn, which can start the wait music on camera, and it can put Next's dev indicator on screen (not checked on 16.4.6). `lib/learner/client.ts` tries `127.0.0.1:8765` on any host, so the on-device judge answers the local build as it does dev.
  - Set-up: `pnpm build`, then start `apps/web` with `next start` on port 3000, then `uv run scripts/learner/serve.py`.
  - The founder opens `http://localhost:3000/stage?shadow=1` full screen and allows Chrome's local-network prompt if it shows (OPEN 37). Through Flow he says "Nani, mun!" until the Moon card shows, then "Phir se!", then "Moooon!".
  - Log what Flow wrote each time, the stars, and which judge answered (the live strip on `/wispr-flow` names it).
  - The judge learned from children's voices, and the founder is an adult. Log what it does with his voice.
  - The fallback, decided in advance: if Flow will not write "Moon" or the on-device judge does not answer, chat 2 films D7 on production with the cloud judge, and the voice-over does not say "on device".
- **R3 (alongside R2).** The Coordinator plays `wait_music` and `slow_brain` once each through the Mac's speaker at the filming volume. The founder says whether they sound right (OPEN 11).
- **R4 (after R2): Flow on the phone for D4.**
  - Production `/stage` is open on the Mac. On the phone, the founder opens production `/` as Mumma and dictates "Remind him to drink water now, and then every 2 hours" through Flow's keyboard or bubble.
  - Log whether the message sent itself after the countdown or needed a tap on Send (DECISIONS 74), and whether Routine replied and Nani's reminder played on the stage.
  - Chat 2 changes D4's action line to match.

## 7. Hand-back to the founder

Five voice-friendly lines:
- what changed on screen;
- G1's score;
- Docker and the key scan;
- the balance;
- what R1 to R4 found, and anything left for chat 2.

## Sources

- The Project doc `claude/pending-before-submission.md` (30 Nov, 18:32) and the founder's message at 18:33.
- `docs/thinking-partner/`: NOW.md (17:20), OPEN 10, 11, 13, 17, 18, 24, 25, 28, 29, 34, 37 and 42, DECISIONS 60, 73, 74, 80, 91, 100, 107, 110 and 113, CHECKLIST 5, 11, 12 and 21. HANDOFF.md, Running (Docker).
- Code read on 30 Nov at a9e90f4:
  - `apps/web/components/wispr-flow/` (`fmt.ts`, `parts.tsx`, `bench.tsx`, `rest.tsx`): the "measuring" and "pending" labels;
  - `apps/web/components/chat/chat-header.tsx`;
  - `apps/web/lib/tour-bus.ts`: no importers;
  - `apps/web/lib/learner/client.ts`: the on-device URL;
  - `apps/web/components/wall/Wall.tsx`: `?demo=1` cycles every cue;
  - `scripts/learner/kid_card.py`: epochs are the largest logged value;
  - `scripts/selftest/stage-page.mjs`: 1440×900, no screenshots.
