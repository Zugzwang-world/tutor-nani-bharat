# TN-01 · The Wispr Flow layer (unattended run)

Written 29 Nov 2026, about 17:00 IST, by the thinking partner (the claude.ai Project). Size **L**. Mode: **unattended**: one fresh Claude Code session is the Coordinator, for up to 4 hours. It builds on office hours (DECISIONS 33 to 49, BRIEF's Premises and Approach, OPEN 22 to 27) and on the founder's direction of 29 Nov. It stands in for the `/kit:scope` step that NOW.md lists next.

## 0. How to read this brief

- **Read first:** in `docs/thinking-partner/`: NOW.md, BRIEF.md, DECISIONS.md, OPEN.md, problem.md, RESEARCH.md, CHECKLIST.md, DEMO.md. Then HANDOFF.md and docs/LOOKUPS.md. Then CLAUDE.md, docs/CONTRACTS.md, docs/spec/nani.md and docs/spec/guidance.md.
- **When two things disagree:** (1) the hard limits in §2 win; (2) then the founder's direction in §1; (3) then office hours' calls in DECISIONS.md; (4) then this brief's calls in §3. Log every conflict.
- **Where the founder's direction is wider than office hours.** Office hours chose Approach A, the smallest build. The founder's direction widens it in four places, and the direction wins in each; log each one as a conflict resolved by precedence:
  - fresh modules for the hearing, the turn loop and the parents' dictation;
  - the parents' dictation built in code (DECISIONS 40 called it a no-code bonus);
  - a session ended by voice;
  - small, additive server changes (BRIEF Premise 3 said none).
- **Log your calls:** every call this run makes goes into DECISIONS.md as a row that starts "TN-01 run call:", so the founder can refine it later.
- **The founder is away.** Ask nothing. Make the call, log it and keep moving.

## 1. Goal

The best voice-first Wispr Flow build of Tutor Nani Bharat, ready to submit on Mon 30 Nov. Flow is Nani's hearing layer and the parents' dictation layer. A learning session with Nani is done by speaking, from start to end.

**The founder's direction.** The Round 2 code is new work written in this run, not light edits of what exists. Rewrite the voice-first core around Flow as fresh modules:

1. **The child's input path:** the Flow key, auto-send when Flow's words land, and the paw tap (speech-to-text) for sounds and as the backup.
2. **The turn loop:** it sends the child's words to Nani, then plays her streamed reply with its wall cues.
3. **The parents dictating into the group chat.**

Replace the old child-side modules once the new path passes, then delete what is dead. Keep everything else working.

### Done means

1. **Flow drives the stage.** On `/stage`, a Flow dictation (Flow's paste into Nani's line box) sends by itself. The box keeps the cursor across turns, and Nani answers with her voice and wall cues. The 15-step stage script passes in a real browser through simulated Flow pastes, with the roars going through the paw.
2. **The backups still work.** The paw (speech-to-text) works for roars and as Flow's backup, and a typed line plus Enter works.
3. **A session is spoken end to end.** It starts with "Hello Nani!" and ends with "Bye Nani!": Nani says goodbye, the session closes, and 📔 Memory posts the session note in the parents' chat.
4. **Parents send by voice.** In the parents' chat, a message dictated with Flow sends without typing. That covers Flow on a laptop, Flow's phone keyboard and Flow's "press enter". The chat's hold-to-record mic stays as the backup.
5. **The new modules are the live path.** `lib/hearing/`, `components/hearing/`, `lib/turn/` and the chat's dictation module serve /stage and /toy, and the old child-side modules they replace are deleted.
6. **The final main passes every gate (§7):** the 15-step self-test through the page on production, the no-keys Docker check, and the build.
7. **Measured and written down:** the time from Flow's paste to Nani's first sentence, in SELFTEST.md; and the line count of new code.
8. **Docs current:** NOW.md, HANDOFF.md, DECISIONS.md (the run calls), OPEN.md, LOOKUPS.md and PLAN.md are updated, and the session ends with the report in §10.

Not everything may land before the stop. §6 sets the order, so that whatever lands first is the most valuable.

## 2. Hard limits (the founder's, plus the ones already in CLAUDE.md)

- **Main always works.** Lanes build on branches. The Coordinator merges only when the gates in §7 pass on a preview or on production. The founder's gate is the 15-step self-test plus the no-keys Docker check.
- **One attempt per risky fix.** If it fails, revert it or leave it unmerged, and log it.
- **The stop.** Stop at 4 hours, or when weekly usage reaches its level at the start plus 8 points, whichever comes first. At the stop, finish the current merge or revert it.
- **Commits.** Commit at real time. Scan for key patterns before every push, lane branches included.
- **Boundaries.**
  - Never touch other projects: other repos, other Vercel projects in team hrizzup, other Docker images, or other folders.
  - Never change the founder's Wispr Flow settings or account (DECISIONS 47). The run writes the settings sheet; the founder applies it, or OKs the Coordinator applying it, in his voice test.
  - Keep the Mac awake.
- **Already in CLAUDE.md:**
  - Only the Coordinator calls `/api/reset`.
  - No destructive SQL on the shared database.
  - No `vercel deploy`: deploys come only through the Git integration.
  - Never Fable or Mythos models, and never set `CLAUDE_CODE_EFFORT_LEVEL`.
  - Never print a key, and never send parallel brain requests.
  - Commit `pnpm-lock.yaml` with any package change.
- **Budgets:**
  - **Disk:** keep 20 GB free; clean up only this project's own leftovers.
  - **ElevenLabs:** keep 50,000 characters in reserve for the video, the real-user sessions and judging (§7).

## 3. Decided going in

### Office hours (DECISIONS.md is the record)

| Record | Call |
| --- | --- |
| DECISIONS 33 (OPEN 1) | The line box sends the moment Flow's paste lands. The child presses the one key to start and again to stop, and the key is Caps Lock or a spare mouse button. Flow's "Press Enter" stays off: the page does the sending. |
| DECISIONS 34 (OPEN 2) | Auto Cleanup is None for the child. Nani never praises pronunciation from text: she praises the idea and says the word back for him to repeat. |
| DECISIONS 35 (OPEN 3) | Two inputs, no switch. The Flow key carries words; the paw (Scribe) carries roars and is the fallback. |
| DECISIONS 36 (OPEN 4) | Notetaker is out of Round 2. One deck line names it as a Round 3 idea. |
| DECISIONS 37 (OPEN 5) | The dependencies slide runs: Wispr Flow first, then ElevenLabs, Claude Haiku 5.5, Kimi k2.6, Supabase and Vercel. |
| DECISIONS 38 | Flow Pro comes through the hackathon's free month, to about 29 Dec. |
| DECISIONS 40, 41 | The narrow use case is the child's hearing on the stage. "Built with Wispr Flow" is read both ways: the founder dictates his work to Claude Code through Flow, so the video gets one shot of it and the deck one line. |
| DECISIONS 42, 45 | Approach A plus two pieces of B: a visible Flow state by the line box, and a kid-word list in `content/` for Flow's Dictionary. The fallback, if Flow cannot carry a real child: the paw carries the child, and Flow stays with the parents and in the build story. |
| DECISIONS 47 | Flow's settings go into a sheet and change only with the founder's OK. |
| DECISIONS 48 | Real users are two or three children aged 5 to 8, each with a parent; the notes go in `docs/users/`. |
| OPEN 22 to 27 | This run takes their recommendations. 22: detect by `inputType`, then the live test. 23: the Alt shortcuts go through, and the box gets focus back after every send and shortcut; the paw becomes a click. 24: Caps Lock first, then a mouse side button. 25: the 15 lines, then a real child. 26: a settings sheet, applied after the founder's OK. 27: a Flow badge plus the caption. |

### Calls in this brief (log each one as a run call)

- **C1. The page works in either key mode.** DECISIONS 33 sets press to start and press to stop, which is Flow's hands-free mode. The page must work the same with push-to-talk (hold, then release), because the founder may switch in his voice test. In hands-free mode, a second press within half a second cancels the dictation, and the mic stays open while Nani talks if the child forgets to stop it.
- **C2. The gate runs through the page.** The 15-step self-test drives `/api/turn` directly, so it cannot see a rewrite of the child's page. This run adds `script --via flow`: the same 15 steps and the same checks, with Aarav's lines entering /stage as simulated Flow pastes. One run then covers the founder's gate and the new client path.
- **C3. The rewrite is client-side.** The rewrite covers the child's input, the client turn loop and the parents' dictation. The server route `/api/turn` and its contract stay the seam: they are tuned (median first sentence 2.46 s on 28 Nov) and the self-test covers them. Server changes are additive only.
- **C4. The session ends by voice.** "Bye Nani!" ends the session and Memory posts the session note. This becomes DEMO step 16. It is checked and reported, but it does not gate: the founder's gate stays at 15 steps.
- **C5. Dictated parent messages send themselves.** They send after a short countdown, and a tap keeps the message for editing. Enter sends at once. A parent's own laptop may use Flow's "press enter"; it stays off on the stage Mac (DECISIONS 33). The composer's mic, chips and waveform stay as they are.
- **C6. The docs lane runs from the start.** It runs in parallel on Sonnet instead of waiting for the core. The deck, README and video plan are needed on Monday either way, and they touch no app code.
- **C7. The Flow API adapter is a stretch, and it stays dormant.** If the run gets to it, the adapter sits behind `WISPR_API_KEY`. Access to Wispr's API needs Wispr's approval, and the founder asks for it separately. Without the key the adapter does nothing, so it cannot change the gates.
- **C8. Docs-only work rides along.** Docs-only lanes merge inside the next code merge, which passes the full gates. No gate is spent on docs alone.

## 4. Wispr Flow, as checked on 29 Nov 2026

Correct LOOKUPS.md with these facts. It says "no public API", which is out of date: an API exists, but it needs approval.

| Surface | What it does | How this run uses it | Source |
| --- | --- | --- | --- |
| Desktop dictation, hands-free | Press the hands-free shortcut to start (default Fn+Space on a Mac), and press it again to stop. The words then paste into the active text field. Pressing again within half a second of starting cancels. Flow ends with nothing pasted if it hears no audio, and it ignores shortcuts while it is processing. | The child's ears on /stage and /toy, and parents on a laptop | docs.wisprflow.ai "Use Flow hands-free" (fetched 29 Nov) |
| Push-to-talk | Hold the shortcut, talk, and release to paste | An option for the child; the founder picks in his voice test (C1) | Same article; problem.md |
| "press enter" | Ending a dictation with "press enter" removes the phrase and presses Enter after a successful paste. It is experimental and needs a paid plan. | Off on the stage Mac (DECISIONS 33). A parent's own laptop may use it; the composer never sends twice. | Same article (excerpt); problem.md |
| Dictionary import | Desktop only. A CSV with no header row: one word per row, or a `misspelling,correction` pair. Up to 1,000 entries and 3 MB. | `docs/wispr/dictionary.csv` (§9) | docs.wisprflow.ai bulk import (fetched) |
| Snippets import | A JSON array of `{"name","text"}`, where `name` is at most 60 characters and `text` at most 4,000 | `docs/wispr/snippets.json`: the idea bubbles as voice shortcuts (§9) | Same |
| Phones | Android: tap the Flow Bubble to start and tap Done to insert. iPhone: tap the Flow keyboard's mic, then the checkmark. Both stop at 5 minutes. | Parents dictate into the chat on their phones | "Use Flow hands-free" |
| Command Mode | Hold a shortcut and speak an instruction to edit or draft text. It is turned on in Settings → Experimental, needs a paid plan, and sends the text box's contents along with the instruction. | Not built; one line in SUGGESTIONS.md | docs.wisprflow.ai command mode; tldv review (excerpts) |
| Flow API | REST: `POST https://platform-api.wisprflow.ai/api/v1/dash/api` with a Bearer key. The body carries base64 16 kHz WAV (at most 25 MB or 6 minutes), a `language` list, and `context` with `dictionary_context`, `textbox_contents` and `app`. The response gives `text`, `detected_language` and `total_time`. A WebSocket exists for streaming, and client tokens for browsers. Access is "exclusive": the organisation must be approved (enterprise@wisprflow.ai). | Stretch only (C7). Today's bridge words would go in `dictionary_context`. | api-docs.wisprflow.ai quickstart, rest_api_transcribe, websocket_api (fetched) |
| Flow MCP | An official remote MCP server, read-only: Notetaker meetings, transcripts, Scratchpad notes and calendar events. It needs Notetaker and MCP access, on Mac or Windows. | Round 3: Memory reads the parents' Flow notes. One line in the deck. | docs.wisprflow.ai MCP articles; the mcp.so listing (excerpts) |

Unverified, so mark them that way where used:

- Whether Chrome fires a `paste` event for Flow's paste.
- How Hinglish mode writes one-word English lines ("M!", "Moon").
- Which push-to-talk keys Flow accepts.
- What the API does with `language: ["hi","en"]`.

## 5. Design

### 5.1 The child's input (new: `apps/web/lib/hearing/`, `apps/web/components/hearing/`)

- **The line box keeps the cursor ("focus home").** Nani's line box gets the focus back:
  - after every send;
  - after a paw turn;
  - when the presenter drawer closes;
  - when the window regains focus.
  
  It never takes focus away from another text field the person chose, such as the chat composer on the stage. The box replaces the stage's typed-line form, which calls `blur()` after every send (`app/stage/stage.tsx`), and it appears on `/toy` always, not only with `?type`.
- **Telling dictation from typing.** An insertion counts as a dictation when the person did not type it key by key:
  - `inputType` is `insertFromPaste`, `insertFromDrop` or `insertReplacementText`;
  - or it is any `insert…` with no plain typing key (one printable character without Cmd, Ctrl or Alt) in roughly the previous 100 ms.
  
  A short value poll is a safety net for insertion paths that fire no input event. On touch devices there are no reliable key events, so any insertion into the child's box auto-sends after a short quiet gap.
- **Auto-send.** A dictation sends after a short quiet gap: long enough to fold a trailing Enter (Flow's "press enter") or a second paste into the same send, and never two sends. A typed line sends on Enter.
- **The Flow key, best effort.** The page may or may not see Flow's key, so never rely on it. If it does see the key (Caps Lock key events, or mouse button 3 or 4):
  - Nani shows she is listening;
  - she stops at once if she is talking (barge-in);
  - the time from key to paste is recorded.
  
  For mouse side buttons, call `preventDefault` on mouseup so that Chrome does not go Back or Forward.
- **Echo guard.** Drop a paste whose words mostly match what Nani said in the last few seconds: Flow heard her through the speakers. Log it. If she has already finished speaking, treat it as not heard.
- **Barge-in.** A dictation that lands while Nani is talking stops her and sends, unless it is an echo.
- **Source tag.** Every turn sends `source`: `flow`, `paw` or `typed`.
- **The paw.** Tap to record and tap to send, through speech-to-text as now. It carries roars and is the backup.
- **Presenter shortcuts (OPEN 23).** On /stage, Alt+P, Alt+2, Alt+F and Alt+R work while the line box has focus, and the box gets focus back after every shortcut. Match them by `event.code` with `altKey`, and call `preventDefault`, because Option+P would type "π" into the box. Space types a space; the paw is clicked. Stage step 8 depends on Alt+2.
- **The visible Flow state (DECISIONS 45, OPEN 27).** A small Flow badge by the line box shows where Flow is: ready, listening (when the page sees the key), his words landed, sent. His words show as the caption before Nani speaks, as the stage already does for typed lines.
- **Caps Lock as the key (OPEN 24).** A typed line may then arrive in capitals. Send it as typed: Nani reads either case.
- **`?flowlog` panel.** A panel on /stage and /toy for the founder's voice test. It lists each insertion with:
  - its `inputType` and text;
  - whether it counted as dictation or typing;
  - key to paste, paste to send, and send to the first sentence heard;
  - any echo drops.

### 5.2 The turn client (new: `apps/web/lib/turn/`; replaces `app/toy/talk-loop.ts` and `app/toy/use-talk.ts`)

- **Input and request.** It takes text (Flow or typed) or audio (the paw) and posts `/api/turn` exactly as docs/CONTRACTS.md says, plus `source`.
- **Playback.** It reads the NDJSON stream and plays each sentence in order the moment it arrives. Each sentence's cues go to the wall when that sentence starts.
- **Today's waiting rules stay:** a calm reaction at the send; wait music at 2.5 s, fading out under the first sentence; `slow_brain` at 8 s, with the request aborted.
- **Also kept:**
  - barge-in aborts the request;
  - call markers fire after playback;
  - the "key not set" notice;
  - the stats.
- **The bar is parity with today.** The gate's median `firstSayMs` and `firstVoiceMs` must not get worse beyond noise. Report both against the baseline.
- **The flag.** It lives behind `?core=v2` until it passes, then becomes the default. In the same merge, the old loop and whatever only it used are deleted. Delete a file only once nothing imports it and the build passes.

### 5.3 Nani's side (`/api/turn`, the persona in `content/seed.json`, `lib/markers.ts`)

- **`source`.** `/api/turn` accepts `source` and logs it in `turns.timings` and in `done.ms`. The change is additive.
- **Persona line on pronunciation, one attempt.** "I hear Aarav only as words, never his sound: I never praise or correct how he said a word; I praise the idea and say the English word back for him to repeat." It must fit inside her two sentences and a question. Keep the step 13 line from DECISIONS 28.
- **Persona line on goodbye, one attempt.** The existing bye line ("Jao, Mumma ko dikhao!") gains the `[[bye]]` marker. Nani says goodbye in Hindi and then English, and adds `[[bye]]`.

### 5.4 A session by voice, start to end

- **Setup.** The presenter's one setup tap stays, because it unlocks sound.
- **Start.** After setup, the session starts with Aarav's first words. A dictation wakes a sleeping Nani.
- **End.** On `[[bye]]`, once her reply has played:
  - the page closes the session: a sleepy face and a "Phir milenge!" caption;
  - after the response closes, the server has 📔 Memory post today's session note in the parents' chat. Reuse the evening brief or the report's "today" code, whichever path is cheapest and most reliable; one attempt.
- **The next session.** A new "Hello Nani" starts it.
- **DEMO.md.** Add step 16: "Bye Nani!" → Nani says goodbye and the session note appears in the chat (C4).

### 5.5 The parents' dictation (new: `apps/web/lib/hearing/dictation.ts`, used by `components/chat/`)

- **Detection.** The same rule as 5.1. On touch devices, a dictation is an insertion of two or more words in one input event, because the Flow keyboard and the Flow Bubble insert the whole transcript at once.
- **In the composer:**
  - a dictated message shows a short "Sending…" countdown, and a tap keeps it for editing;
  - Enter sends at once, which covers Flow's "press enter" on a laptop, and never sends twice;
  - typed text sends on Enter as today;
  - the hold-to-record mic stays.
- **Same everywhere.** It works the same on the stage's chat and on phones.
- **Snippets.** The idea bubbles also become Flow snippets (§9): a parent says the short cue, Flow inserts the full line, and the countdown sends it.

### 5.6 The page log (a contract and a test hook)

- **Where.** `window.__nani.log` is an array of events appended by the hearing and turn modules.
- **Events:**
  - `insert {at, inputType, text, dictation}`
  - `flowKey {at, down}`
  - `send {at, text, source}`
  - `echoDrop {at, text}`
  - `heard {text}`
  - `say {at, i, text, cues}`
  - `play {at, i}`
  - `fallback {at, id}`
  - `done {at, ms}`
  - `bye {at}`
- **Who emits it.** Both loops: L1 adds it to the old loop through its adapter.
- **Who reads it.** `script --via flow` and the `?flowlog` panel. It is harmless in production.

### 5.7 Contract changes (the Coordinator, on `lane/contract`, before dispatch)

Every lane starts from `lane/contract`, and the branch merges to main together with the first lane's merge.

- **docs/CONTRACTS.md:** `source` on `/api/turn`, the page log, the `[[bye]]` marker and the session note.
- **`lib/types.ts` and `lib/markers.ts`:** the `bye` cue. The wall ignores cue types it does not know (`Wall.tsx` has a default case); confirm that.
- **`lib/keys.ts` and `.env.example`:** `WISPR_API_KEY`, only if the stretch adapter starts.
- **After the first merge:** docs/spec/nani.md, where "Coming next: Wispr Flow" becomes the real hearing section.

### 5.8 Known traps

1. **The stage drops the cursor.** The stage blurs the line box after every send, so Flow's next paste has nowhere to land.
2. **Shortcuts and a focused box (OPEN 23).** The stage's shortcuts are skipped while a text box has focus, and Option+P types "π" into a focused box.
3. **Mouse side buttons** send Chrome Back or Forward unless mouseup is prevented.
4. **Hands-free mode.** A second press within half a second cancels, and shortcuts are ignored while Flow is processing. The mic stays open while Nani talks, which causes echo (C1, the echo guard).
5. **Flow's paste.** Flow pastes once, through the clipboard. A `paste` event is unverified, so detect through input events plus the poll.
6. **Two text boxes on the stage.** Focus home is Nani's box, but never take the focus from the composer when the presenter clicks into it.
7. **Autoplay.** Keep the presenter's setup tap.
8. **The shared database.** A reset from a preview writes that branch's seed, including the persona, into the database production reads. After every gate on a preview that does not end in a merge and deploy, reset production: `curl -X POST https://tutor-nani-bharat.vercel.app/api/reset`.
9. **Previews sit behind the Vercel login.**
   - Use Protection Bypass for Automation: the header `x-vercel-protection-bypass`, plus `x-vercel-set-bypass-cookie: true` in the browser.
   - If the project has no secret, create one through the Vercel API.
   - Keep it in `apps/web/.env.local` as `VERCEL_AUTOMATION_BYPASS_SECRET`, and never print it.
10. **One run at a time.** Brain requests are never parallel, gate runs go one at a time, and only the Coordinator resets.
11. **ElevenLabs characters are finite.** About 98,000 were left on 28 Nov. Keep the reserve in §2.
12. **Disk.** About 20 to 22 GB was free on 28 Nov.
13. **macOS.** There is no `timeout` (use perl's `alarm`), and scripts run under bash 3.2. `NEXT_PUBLIC_*` values are inlined at build.
14. **Persona lines move every reply.** Each persona line is one attempt, and the gate decides.

## 6. Lanes, in priority order

The Coordinator writes `.kit/lane.json` for each lane. Run at most three builders at once, plus the text lane.

| # | Lane | Agent | Folders | Work | Starts |
| --- | --- | --- | --- | --- | --- |
| L0 | Gates | builder-fast | `scripts/selftest/`, `docs/SELFTEST.md`, `docs/verify/` | The bypass in `selftest.py` and `toy-page.mjs`; `script --via flow` (§7); `scripts/selftest/docker-check.sh`; the paste-to-first-sentence section of SELFTEST.md | At once |
| L1 | Hearing | builder | `apps/web/lib/hearing/`, `apps/web/components/hearing/`, `apps/web/app/stage/`, `apps/web/app/toy/` (wiring) | 5.1, the page log in the old loop, `?flowlog`; `dictation.ts` lands early for L4 | At once |
| L2 | Turn client | builder | `apps/web/lib/turn/`, then `app/toy/` wiring after L1 merges | 5.2; a reviewer pass before its gate | At once, isolated |
| L3 | Nani's side | the Coordinator (persona, markers) plus a builder for `/api/turn` | `apps/web/app/api/turn/`, `content/seed.json`, `lib/markers.ts` | 5.3 and 5.4 | After `lane/contract` |
| L4 | Parents' dictation | builder | `apps/web/components/chat/` | 5.5 | When `dictation.ts` is on main |
| L5 | Words and docs | builder-fast, text work | `content/kid-words.json`, `scripts/wispr/`, `docs/wispr/`, `docs/spec/flow-settings.md`, `docs/deck/`, `docs/video/`, `docs/users/`, README.md, `docs/LOOKUPS.md` | §9, items 1 to 7 (C6) | At once |
| L6 | Flow API (stretch) | builder | `lib/hearing/flow-api.ts` (server), `app/api/transcribe/`, the hearing step of `app/api/turn/` | §9, item 8 | Only with the core merged and the budget left |

**Merge candidates, in order:**

1. `lane/contract`, L0 and L1, plus L5 so far. Flow is then the hearing layer on main.
2. L3 and L4, plus L5. The session ends by voice, and the parents dictate.
3. L2 as the default, with the old loop deleted, in one gate.
4. L6, if it was started.

Rebase each candidate on main before its gate, so the tree that was tested is the tree that gets merged.

## 7. Gates: merge only when all three pass

**G1. The 15-step self-test, 15 of 15.**
- Before L0 lands: `python3 -I scripts/selftest/selftest.py script --runs 1`, with `SELFTEST_BASE` set to the candidate's preview and the bypass on.
- From then on: `script --via flow --runs 1` (C2), the same steps and checks driven through /stage:
  - Aarav's lines enter as simulated Flow pastes: a real clipboard paste where Playwright supports it, otherwise `insertText`. The page's detection accepts both.
  - Roars go through the paw, with Chrome's fake mic playing the roar.
  - Parents' lines enter the stage's chat by the same simulated dictation once L4 is in.
  - Replies, cues and timings are read from `window.__nani.log`.
  - Step 16 is reported, not gated.
- The first time `--via flow` is the gate, also run the API mode once and check that the two agree.
- A step that fails once is rerun alone, once. A step that fails twice blocks the merge.

**G2. The no-keys Docker check, on a fresh clone of the candidate.**
- `docker compose up --build` serves http://localhost:3000.
- All six pages render, with no page errors and the "Running without keys" note.
- On /stage, a typed line and a simulated Flow paste both answer "key not set".
- Afterwards, remove this project's containers and images (`docker compose down --rmi local -v`) and the clone. Never prune Docker system-wide.

**G3. The build and the scan.** `pnpm build` passes, and the key-pattern scan of the diff is clean.

**After a merge:**
- Production deploys from main. Send one line through /stage on production as a smoke check, not a full run. Then rewrite NOW.md and push.
- If the smoke check fails: `git revert -m 1` the merge, push, reset production and log it.

**Rules:**
- One attempt per risky fix. That covers each persona line, the bye flow and the switch to v2.
- After a failed gate on a preview, reset production (trap 8).
- Before every G1, read the ElevenLabs characters left (`/preflight`). Below 50,000, run no more G1s: keep working on whatever needs no gate (docs, branches), and report it.
- Gates run one at a time.

## 8. Run control

**Start:**

1. **Office hours' push** is on main (commit e4cfc02, 29 Nov 16:45). If main has moved since, read the new DECISIONS and OPEN rows first.
2. **The stop line.** Note the start time T0 and the weekly usage U0, from `/usage` or the kit's usage status line. The stop is T0 + 4 h or U0 + 8 points, whichever comes first. Write both into `docs/verify/TN-01-run.md`.
3. **Keep the Mac awake** for the whole run: `caffeinate -dimsu -t 15300 &`.
4. **Disk.** Check free space on the home volume. Below 20 GB, clean up only this project's own leftovers, and log it as a founder ask.
5. **Preflight.** Run `/preflight` for Supabase, ElevenLabs (characters left), Anthropic and Kimi, and log the results.
6. **The bypass secret** (trap 9).
7. **Baseline.** Run `script --runs 1` on production and log the score and the medians. If production already fails, log it before you change anything.
8. **Dispatch.** Write the PLAN.md rows for L0 to L6, make the contract changes on `lane/contract`, then dispatch L0, L1, L2 and L5.

**During:** check time and usage before every dispatch and every gate. After every merge, rewrite NOW.md and push.

**Wind-down:**
- Time the first full gate cycle (G1 + G2).
- When the time or usage left is less than one gate cycle plus the end-of-run docs, dispatch nothing new.
- Finish the current merge, or revert it.
- Push unfinished lanes on their branches, with a line each in NOW.md.

**Stop:** at T0 + 4 h or U0 + 8 points, do only §10.

## 9. If time allows (L5 runs items 1 to 7 from the start, C6)

1. **The kid-word list and the two Flow files.** The list lives in `content/kid-words.json` (DECISIONS 42, 45). `scripts/wispr/export.mjs` writes the two Flow files from `content/`, so they stay in step with the app.
   - **`docs/wispr/dictionary.csv`:**
     - No header row, one word per row: names, today's bridge words from the seed's planner, and the Hindi words of the stage script, all taken from the kid-word list.
     - `variant,Correct` rows only for Roman spellings of Hindi words. Never use a row that turns a child's mispronunciation into the right English word.
   - **`docs/wispr/snippets.json`:** the idea bubbles from `content/demo.config.json`, as `{name, text}`. Names are short and easy to say, at most 60 characters.
2. **The Flow settings sheet, `docs/spec/flow-settings.md` (OPEN 26).** The run writes it and never applies it (DECISIONS 47).
   - The stage Mac's Flow settings: Hinglish picked by hand; Auto Cleanup None; the child's key, Caps Lock first, then a mouse side button (OPEN 24); hands-free or push-to-talk (C1); importing the two files; "press enter" off (DECISIONS 33); Command Mode off.
   - Phones, for the parents: Android and iPhone.
   - The founder's voice test (§10).
3. **`docs/wispr/SUGGESTIONS.md`: suggestions for Wispr.** Only what this run's tests or Wispr's docs show; mark the rest as untested. Topics:
   - a learner mode that never snaps a child's word to the right one;
   - children's push-to-talk;
   - Hinglish with one-word English lines;
   - paste events in browsers;
   - an API with dictionary context per turn;
   - MCP for family notes.
4. **README sections for the deck topics:**
   - Sections: problem and solution; who it is for and how many; what it depends on, and what happens if each dependency gets costly or stops (Wispr Flow first); the launch plan; the addressable market.
   - **Numbers:** only sourced numbers from problem.md and RESEARCH.md, with our own arithmetic labelled.
   - **Claims to avoid:** ASER measures foundational reading, not English. Never say Appu lacks voice or a caregiver role.
   - One line on how it was built: the founder dictates his work to Claude Code through Wispr Flow (DECISIONS 41).
5. **`docs/deck/deck.yaml`:** the same topics as slides, with numbers through `numbers.json`; a slide on the Flow layer; a Round 3 line on the Flow API and Flow notes through MCP.
6. **The video plan.** `docs/video/shot_list.md` and `docs/video/edit.yaml`, for a video of 3 minutes or less that the founder records with Flow live, ending a little under 3:00. Shots:
   - the Flow key and the paste landing;
   - Nani with the wall;
   - the roar through the paw;
   - a parent dictating on a phone;
   - "Bye Nani!";
   - the report;
   - one shot of the founder dictating to Claude Code through Flow (DECISIONS 41).
7. **`docs/users/`, a real-user kit (DECISIONS 48):**
   - the child's task: two or three children aged 5 to 8, each with a parent, finish the M lesson by speaking through Flow;
   - one task for a parent: steer Nani by dictating into the chat;
   - a consent line;
   - a notes template: finished unaided yes or no, where they got stuck, and what Flow typed against what they said.
8. **Stretch L6: the Flow API adapter (C7).** It stays dormant without the key and is marked untested in the README.
   - Server-side REST, per §4.
   - `dictionary_context` carries today's bridge words and the names.
   - With `WISPR_API_KEY` set, the parents' hold-to-record mic (`/api/transcribe`) uses Flow. The paw stays on speech-to-text, for the sounds.
   - "Key not set" appears in `/api/local/status`.
9. **Timing.** Paste to first sentence (median, p90, n) goes into SELFTEST.md from the `--via flow` runs, next to the API path's `firstSayMs` (L0).

## 10. End of run

**Docs:**
- Rewrite NOW.md and HANDOFF.md.
- DECISIONS.md holds every run call.
- OPEN.md: close what the run settles among OPEN 22 to 27, and add new rows for whatever is still open.
- LOOKUPS.md gets the §4 facts, dated.
- PLAN.md statuses.
- `docs/verify/TN-01-run.md`: every gate, number and timing.

**Report in the session**, short and voice-friendly:
- What was built.
- The line count of new code: insertions and deletions in `apps/` and `scripts/` from the T0 commit to main, plus the new files, and the Round 2 total since 27 Nov for CHECKLIST 11.
- Each check, pass or fail, with its numbers.
- The live URL, https://tutor-nani-bharat.vercel.app.
- What is merged and what sits on branches.
- Time, usage and ElevenLabs characters used.
- What the founder must do:
  1. Apply the Flow settings sheet (`docs/spec/flow-settings.md`), or OK the Coordinator applying it with computer use. That includes importing the dictionary and the snippets.
  2. The Flow test with his voice: `/stage?flowlog` on production, the 15 Aarav lines and two parents' lines. Claude Code reads the log and writes the results into SELFTEST.md, LOOKUPS.md and OPEN 22, 24 and 25.
  3. Record the video from the shot list.
  4. Review the deck text.
  5. Ask Wispr for API access, if not done yet.

## Sources (checked 29 Nov 2026)

- Wispr Flow, Use Flow hands-free: https://docs.wisprflow.ai/articles/6391241694-use-flow-hands-free
- Wispr Flow, Bulk import of dictionary and snippets: https://docs.wisprflow.ai/articles/8955301725-how-do-i-bulk-import-for-dictionary-and-snippets
- Wispr Flow, Command Mode: https://docs.wisprflow.ai/articles/4816967992-how-to-use-command-mode
- Wispr Flow API: https://api-docs.wisprflow.ai/quickstart.md, https://api-docs.wisprflow.ai/rest_api_transcribe.md, https://api-docs.wisprflow.ai/websocket_api, https://api-docs.wisprflow.ai/usage_billing.md
- Wispr Flow MCP: https://docs.wisprflow.ai/articles/4759919286-how-to-connect-wispr-flow-to-claude-chatgpt-and-other-ai-tools-mcp; https://mcp.so/servers/wispr-flow (third-party listing)
- Vercel, Protection Bypass for Automation: https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation
- Earlier facts: problem.md and docs/LOOKUPS.md (28 Nov)
