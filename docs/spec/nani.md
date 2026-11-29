# Nani: the child side

How Nani hears, thinks, speaks and shows things, as built. In the vision she lives in a soft toy and the projector or TV wall is part of the toy; this build runs in the browser. The request and response formats are in `docs/CONTRACTS.md` ("The child turn contract"). Code: `apps/web/lib/hearing/` and `apps/web/components/hearing/` (the hearing), `apps/web/lib/turn/` (the turn client), `apps/web/app/toy/`, `apps/web/app/api/turn/`, `apps/web/lib/voice/`, `apps/web/lib/markers.ts`, `apps/web/components/wall/`, `apps/web/app/stage/`.

## Pages

- **`/toy`**: Nani's face (eyes: idle, listening, thinking, speaking, calling, offline), one big paw button, and the speaker. All sound plays here; the wall plays none. A "Tap to wake Nani" cover comes first. `/toy?type` (or a blocked microphone) adds a text box for typing what Aarav says.
- **`/home-base`**: the wall, dark and simple, for a projector or TV. It listens on `wall:aarav`.
- **`/stage`**: one screen for the demo. Left is Nani's world (the wall, her face, the paw, a caption, a text box for Aarav's line); right is the parents' world (the file strip, the jobs board, the group chat). The same toy core drives it.
- **`/presenter`**: hidden control panel, linked from nowhere.

## The child's turn

**Tap to talk.** The first tap on a fresh page only wakes Nani (it unlocks sound and opens the microphone). After that, one tap starts listening, the next tap sends, and a recording sends itself after 15 s. The space bar taps too, except while typing in a text box. A recording shorter than 250 ms is dropped, and a tap within 400 ms of a send is ignored (a double tap). A tap while Nani is thinking or speaking stops her at once, aborts the request and opens the microphone for the next words. During a call the same taps record the walkie-talkie clip instead.

**A typed line** (`/toy?type`, the stage's text box) takes the same path with `text` instead of `audio`.

**One request per turn** (`POST /api/turn`, streamed), in these steps:

1. **Hear.** Scribe `scribe_v3` in batch mode with `language_code` `hi`, which in testing heard "Aam!" and "Haan!" correctly where auto-detect did not. Today's bridge words from `planner.md` (`## Today`, "Bridge words:", English and Hindi, at most 50) go in as `keyterms`; the files read starts with the request and speech-to-text goes without keyterms after 250 ms rather than wait. `tag_audio_events` is on, so a roar or a laugh comes back as a tag: a press with only a sound becomes "(Aarav made a sound, not words)" and Nani cheers it, while room-noise tags stay "not heard". While a spelling is on the wall, a one-word answer that sounds like a letter snaps to one of the board's tiles ("Em" or "Yes" becomes M or S). An empty transcript ends the turn with the `not_heard` fallback.
2. **Think.** The prompt is built from the latest files (below) and streamed from the brain (Claude Haiku 5.5, Kimi as the per-call backup; `docs/CONTRACTS.md`), at most 150 tokens. No first token in 2.3 s: the request is cancelled and one fresh request starts (up to 3 attempts, one in flight at a time). No first token in 7 s: the `slow_brain` fallback. A stall of 3 s after the first token ends the reply with what has come.
3. **Split.** A sentence ends at `. ! ? … ।`. The first sentence of a reply also ends at its first comma, dash, colon or semicolon once 3 or more words precede it, so the first clip is short and starts sooner; later sentences keep their commas. Nothing splits inside an open marker. Display markers that follow a sentence belong to it; sound and song markers start the next one.
4. **Voice.** Each sentence is cleaned (no emoji, asterisks, brackets or "Nani:" label) and voiced at once by Eleven v4 Turbo (`eleven_v4_turbo`, Nani's voice, `mp3_44100_64`, language `hi`), all in parallel and emitted strictly in order. A sentence's voice has 5 s. A live speech check fails a clip that is empty or much too short for its text (about 14 characters a second expected), and the turn ends with `voice_failed`.
5. **Emit** `say` lines (sentence, its cues, base64 audio), then `done` with the hop timings. A `call` cue is dropped unless Aarav's words were a yes.
6. **Save.** The turn row (texts, cues, file versions, timings) is written after `done`, only when Nani spoke. The outcome note and the song event are decided after the response closes (`docs/spec/guidance.md`).

**On the page**, each sentence plays when it arrives. At its start the page sends its cues to the wall and plays animal sounds, then the speech, then the song if asked for. The page remembers what the wall shows (the spelling and its tiles, the last card) and sends it as `board` with the next turn, along with the last reminder or call as `lastEvent`.

## The brain prompt

The system message is stable across turns so the provider can cache it: `persona.md`, `planner.md`, `parent.md` and `brain.md` in full, a summary of `heartbeat.md` (its jobs, not pasted), the wall marker table and the reply rules. The user message is fresh each turn: the last 8 turns, "Changes since Aarav's last turn" (`docs/spec/guidance.md`), what the wall shows, Nani's last event (a reminder just played means his words are probably the answer), the demo time, and what Aarav said.

Reply rules: one or two short sentences then one simple question, at most 35 words; one or two wall markers, each right after its own sentence; plain spoken words only; a question is answered first, plainly and truly, never guessed; a scared, sad or hurt child is comforted first and told to tell Mumma or Papa, with no call and no cheer; "are you ChatGPT, a robot, real?" gets "I'm an AI Nani"; never repeat an earlier reply.

Nani is open: she answers any question with one true fact, plays the game inside whatever the child says so she never sounds pre-recorded, is kind, and says she is an AI Nani. Hindi is the bridge and English is the goal: when he says a Hindi word she cheers, gives the English word and asks him to say it; she writes Hindi in Roman letters.

## The wall and its markers

Nani drives the wall with markers (full syntax in `docs/CONTRACTS.md`). Markers are never spoken. The wall is dark, one thing at a time, very large, with one bundled colour-emoji font so it looks the same on a projector's Android browser and a Mac.

| Cue | On the wall |
|---|---|
| `[[show 🌙 Moon \| chand \| ⭐]]` | A big emoji, the English word in letter tiles with the first letter lit, the Hindi word under it, up to two small emojis nearby |
| `[[spell MOON 1 M S T]]` | The word with a gap at that letter, and up to three big tiles |
| `[[tile M right]]` / `[[tile S wrong]]` | Right: the tile flies into the gap and glows (with `sfx_tada`). Wrong: it wobbles and fades (`sfx_oops`) |
| `[[count 🥭 1+1 both]]` | Items appear one by one with numbers; sums show "1 + 1 = 2"; `both` adds each number's Hindi and English name |
| `[[choices 🎵 Song, 🔤 Letters, 🔢 Count]]` | Three or four big "What next?" cards |
| `[[cheer 🥭]]` | The emoji jumps, confetti falls (`sfx_cheer`), a sticker joins today's strip |
| `[[sound lion]]` | The animal flashes for 2.5 s while the page plays `animal_lion` |
| `[[song]]` | Dancing emoji while the page plays the counting song "Ek Do Teen, Count With Me" |
| `[[call mumma]]` | A call scene; the toy rings after her reply |

Also on the wall: a thinking scene (Nani with a thought cloud) from the send tap until her first sentence; an idle scene ("Nani is here") after 2 minutes of quiet; a strip of today's stickers along the bottom (up to 12, kept in the browser per day); a small timings corner (stt, brainFirst, voiceFirst, total) that the presenter can show; and a live dot. Cues of one sentence arrive together, so each view stays at least 1.4 s before the next replaces it, and a new turn shows any held cues at once. The first tap goes full screen and keeps the screen awake. `/home-base?demo=1` cycles every cue.

On `/stage` the wall is fed by the page's own bus (`lib/wall-bus.ts`) and the toy core still broadcasts on `wall:aarav` for a projector. A page never hears its own broadcasts, and the wall channel must be subscribed once per page.

## Pre-made audio and waiting

`content/audio.json` lists 65 files in `apps/web/public/audio/`, made by `scripts/audio/generate.mjs`: Nani's lines on `eleven_v4`, effects on `eleven_text_to_sound_v3`, music on `music_v2_5`, every file at about -16 LUFS, and each line checked back with Scribe. The page prefetches them all at load and decodes them on the wake tap, so they start instantly. Ids are in `docs/CONTRACTS.md`.

Waiting has no spoken fillers:
- **At the send tap:** one calm reaction (`reaction_hmm`, `reaction_achha`, `reaction_achha_achha` or `reaction_haanji`, under 1 s, never the same twice in a row), eyes on thinking.
- **At 2.5 s:** if Nani is late, the soft wordless `wait_music` loop fades in over 0.3 s. Her first sentence plays the moment it is ready, with the music fading out under it over 0.25 s.
- **At 8 s:** the page aborts the request and plays `slow_brain` ("Arre, Nani ka dhyaan bhatak gaya! Ek baar phir bolo, beta?").
- **Other fallbacks:** `not_heard` ("Nani ko theek se sunai nahi diya…"), `voice_failed`, and `offline` (the page's own when it has no network).

The spoken learning fillers, the chashma line and the song snippet stay in the manifest but nothing plays them.

## Reminders and calls (the routine clock)

The page reads `heartbeat.md` live (Realtime) and the demo clock (real India time plus `demo_state.clock_offset_ms`), and checks four times a second. A job that comes due waits until the page is awake, Nani is idle (not listening, thinking or speaking) and no call is open, then fires, one at a time. Each due time fires once per child: the page posts it to `POST /api/event` and the unique `turns_job_once` index rejects a second fire from another page, which then plays nothing. A line that appears with its slot already due fires if the slot is at most 2 minutes old. A forward clock jump fires one skipped repeating job once, and a daily or one-off job only if it is at most 30 minutes behind, so +2 h at 18:45 does not replay the 19:00 brief. A held job is dropped after 15 minutes on the demo clock.

By action: `say` voices the line through `/api/say` (cached by text, fetched as soon as the line appears; the good-night line uses the pre-made clip), posts Routine's chat line, and sets `lastEvent` so Aarav's next words are treated as his answer. `call` plays `line_call_mumma` or `line_call_papa` and rings. `brief` calls `POST /api/brief`. `song` plays the song. Reminders are always set by a parent, never unprompted. Calls: see `docs/spec/guidance.md`.

## The presenter and the demo clock

`/presenter` shows the demo clock to the second and has: +30 min, +2 h and Real time; "Fire the next job now"; "Trigger the evening brief"; show or hide the wall's timings; "Reset demo" (asks to confirm; restores the seed, warms up the brain, voice and database, and reloads `/toy`, `/stage` and `/home-base`); a table of the last 10 turns (stt, brain first, voice first, total); and links to `/`, `/toy` and `/home-base`. The API also accepts `jump` to a clock time (`{action: "jump", hhmm}`) for scripts. `/stage` has the same controls in a drawer (the ⋯ handle) with shortcuts Alt+2 (+2 h), Alt+F (fire next job), Alt+R (reset) and Alt+P (the drawer); the stage shows "Ready" after a reset.

## The stage

The top band of the stage's right half holds Nani's five files as chips with their versions (a new version pulses its chip and shows a short toast like "heartbeat.md v5 · Routine added: …"; a tap opens that agent's profile, and the 📈 chip opens the report), then the demo clock and the jobs board with live countdowns on the demo clock, so a +2 h skip visibly jumps. Below it is the group chat with a Mumma or Papa switch (a fixed sender, so no "Who's this?"). The first tap or key anywhere wakes Nani. Everything one half needs from the other goes through the server (calls, clips, chat) or the bus (the wall).

## The hearing: Wispr Flow and the paw (TN-01)

- **Two inputs, no switch (DECISIONS 33 to 35).** Wispr Flow carries words: the child presses the Flow key (Caps Lock or a spare mouse button, hands-free or push-to-talk), speaks, and Flow types his words into Nani's line box. The paw carries roars and other sounds through speech-to-text, and is the backup when Flow is slow or absent. A typed line plus Enter also works.
- **Nani's line box** (`components/hearing/line-box.tsx`, on `/stage` and always on `/toy`) keeps the cursor: after every send, after a paw turn, after a click on a button, when the presenter drawer closes and when the window regains focus, but never taking it from another text field (the chat composer) or a dialog. A dictation (a paste or any insertion not typed key by key, `lib/hearing/dictation.ts`) sends by itself after a 400 ms quiet gap, folding a trailing Enter or a second paste into one send; a typed line sends on Enter. Every turn carries `source`: `flow`, `paw` or `typed`.
- **The Flow key, best effort** (`lib/hearing/flow-key.ts`): if the page sees it, Nani shows she is listening and stops talking at once. **Echo guard** (`lib/hearing/echo.ts`): a dictation of 4 or more words that matches what Nani just said is dropped silently. **Barge-in:** any other dictation while she talks stops her and sends.
- **Shortcuts:** Alt+P, Alt+2, Alt+F and Alt+R work while the box has the cursor; Space types a space there, so the paw is clicked.
- **What the screen shows:** a Flow badge by the box (ready, listening, his words landed, sent) and his words as the caption before Nani speaks. `?flowlog` on `/stage` and `/toy` lists each insertion with its timings for the founder's voice test; the page log is `window.__nani.log` (`docs/CONTRACTS.md`).
- **The turn client** (`lib/turn/`) posts the turn, plays each sentence the moment it arrives with its wall cues, and keeps the waiting rules above. A `[[bye]]` reply closes the session once it has played: a sleepy face, "Phir milenge!", and Memory's session note in the chat; the next words start a new session.
- **Parents** dictate into the chat the same way: a dictated message shows a 2 s "Sending…" countdown and sends itself; a tap keeps it; Enter sends at once.
- Flow's settings for the stage Mac and the phones: `docs/spec/flow-settings.md`. Flow's API exists by approval only and is not used (`docs/LOOKUPS.md`).
