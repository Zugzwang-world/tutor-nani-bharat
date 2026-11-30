# Contracts

The contracts of record for Tutor Nani Bharat: the shared code, the tables, the Realtime channels, the job line format, the child turn, and the sandbox and tour contracts. The code is the source: types live in `apps/web/lib/types.ts`, and where this file and the code differ, the code wins. A change to a contract goes through the Coordinator first (CLAUDE.md, Lanes). Production: https://tutor-nani-bharat.vercel.app.

## Shared code (`apps/web/lib`)

Use these; do not write a second copy.

| File | Gives you | Where |
|---|---|---|
| `config.ts` | `config` (all of `content/demo.config.json`), `CHILD_ID` ("aarav"), `BUBBLES`, `brainSettings(provider?)` (the committed provider's settings; the live choice is `brainProvider()` in `brain.ts`) | both |
| `types.ts` | `FileName`, `BotKey`, `BOTS`, `BOT_OF_FILE`, `Message`, `MessageMeta`, `Turn`, `TurnTimings`, `Cue`, `Note`, `Job`, `TurnEvent`, `FallbackId`, `BoardState`, `NaniEvent`, `AudioEntry`, `Bubble`, `ProgressDayData`, `TurnSource` (`flow`, `paw`, `typed`), `channelName`, the event unions | both |
| `supabase/server.ts` | `supabaseAdmin()` (secret key) | server |
| `supabase/browser.ts` | `supabaseBrowser()` (publishable key: reads, Realtime and broadcast only) | client |
| `files.ts` | `getLatest`, `getAllLatest`, `getHistory`, `getChangesSince`, `replaceSection`, `writeFile`; `WriteResult` = `{file, fromVersion, toVersion, changedLines, removedLines, changed}` | server |
| `files-pure.ts` | `getSection`, `sectionLines`, `replaceSectionText`, `diffLines`, `removedLines` | both |
| `messages.ts` | `post(child, sender, senderKind, text, meta?, audioUrl?)`, `recent(child, n)`, `updateMeta(id, meta)` | server |
| `markers.ts` | `parseMarker`, `parseMarkers(text)` → `{speech, cues, notes, invalid}`, `stripMarkers`, `hasOpenMarker`, `cueToMarker` | both |
| `jobs.ts` | `parseJobs`, `parseJobLine`, `parseWhen`, `formatJob`, `jobKey`, `stampOnceDate`, `jobSecondsOn(job, "17 Nov")` (seconds after midnight), `jobTimesOn` (minutes), `toSeconds`, `fromSeconds`, `summarizeJobs` | both |
| `routine/index.ts` | the pure routine scheduler: `dueJobs`, `catchUpJobs`, `nextJob`, `nextSlot`, `RoutineScheduler`, `fireId` | both |
| `clock.ts` | `clockParts(date)` → `{hhmm, minutes, dayLabel, dateKey, label}` in India time, `demoNow(offsetMs)`, `offsetToJumpTo("12:00", offsetMs)` | both |
| `demo-state.ts` | `getDemoState(child)`, `setDemoState(child, {clock_offset_ms?, show_timings?})` | server |
| `brain.ts` | `brainProvider()`, `brainComplete`, `brainJson`, `brainStream`, `brainStreamRetry` (see "The brain switch") | server |
| `eleven.ts` | `stt(blob, {filename?, languageCode?, keyterms?, signal?})` (`scribe_v3`), `ttsStream`, `tts` (Nani's voice, `eleven_v4_turbo`) | server |
| `broadcast.ts` | `broadcast(topic, event, payload)`, `broadcastSafe(...)` (REST, secret key) | server |
| `audio.ts` | `AUDIO`, `audioById(id)`, `audioByKind(kind, area?)` | both |
| `seed.ts` | `seedRows(child)`, `resetToSeed(child)`, `seedShiftDays`, `shiftText`, `shiftDeep` | server |
| `wall-bus.ts` | `createWallBus()`, `WallBus`: the in-page wall feed used on `/stage` | client |
| `nani-log.ts` | `naniLog(ev)`, `naniLogSnapshot()`, `NaniLogEvent`: the page log `window.__nani.log` (see "The page log") | client |
| `voice/` | `player.ts` (`NaniPlayer`, Web Audio), `split.ts` (`SentenceSplitter`), `speech.ts` (`cleanSpeech`, `checkClip`), `pauses.ts` | both |
| `call/` | `shared.ts` (names and limits), `client.ts` (clip recorder, WAV, `callApi`), `listen.ts` | client |
| `agents/` | the guidance system: `sorter`, `apply`, `prompt`, `changes`, `memory`, `memory-answer`, `memory-brief`, `turn-notes` (see `docs/spec/guidance.md`) | server |
| `learner/` | `content-types.ts` (the content schemas), `guard.ts` (Kid Guard), `client.ts` (the learner client), and the cloud judge (see "Learner Mode and Kid Guard") | both |
| `child.ts`, `child-context.tsx`, `tour-bus.ts` | the sandbox and tour contracts (see the last section) | both |

Theme tokens in `globals.css`: `cream paper ink muted line marigold(-soft) routine(-soft) rules(-soft) lessons(-soft) memory(-soft) wall`. The `.emoji` class uses the bundled Noto Color Emoji.

Next.js is 16.4.6 with `cacheComponents` on. Pages that show live data are client components that read Supabase in the browser. API routes run on Node (never `edge`); the long ones set `maxDuration` (60 s for `turn`, `chat`, `say`, `brief`, `transcribe`; 30 s for `progress`, `call`, `clip`).

### Environment variable names

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `ELEVENLABS_API_KEY`, `ANTHROPIC_API_KEY`, `KIMI_API_KEY`, and `BRAIN_PROVIDER` (`claude`, `anthropic` or `kimi`; it wins over `brain.provider` in `content/demo.config.json`). `NEXT_PUBLIC_*` values are inlined at build time.

### The brain switch (`lib/brain.ts`)

- The live provider is `BRAIN_PROVIDER`, else `brain.provider` from the config (committed as `kimi`; production sets `claude`). Provider, model and key name come from `brain.providers` in the config, never from code.
- Claude: `claude-haiku-5-5` through `@anthropic-ai/sdk`, streaming, thinking disabled, `output_config.effort` from the config (`low`), no `temperature` (Haiku 5.5 returns 400), `maxRetries: 0`.
- Kimi: `kimi-k2.6` on `https://api.moonshot.ai/v1` (OpenAI-style), thinking disabled; no `temperature` (the API fixes it).
- With Claude primary, attempt 1 of a call is Claude and every later attempt is Kimi; a failed non-stream call, an empty reply or bad JSON goes to Kimi once. Never two requests in flight for one call, and never a switch after the first token.
- `brainStreamRetry` cancels a request with no first token after `retryAfterMs` and starts one fresh request (`/api/turn`: 2.3 s, up to 3 attempts; the sorter: 4 s). `onServed` reports `{provider: "claude" | "kimi", attempt}` for the first token.

## Database (Supabase, RLS off)

The schema of record is `supabase/migrations/20261128000000_baseline.sql`. Every statement is idempotent.

- `agent_files(id, child_id, name, version, content, changed_by, change_note, created_at)`: `name` is one of `persona`, `planner`, `brain`, `heartbeat`, `parent`; unique `(child_id, name, version)`; the latest file is the highest `version` per `(child_id, name)`. `changed_by` is `seed`, an agent key, or a name.
- `messages(id, child_id, sender, sender_kind, text, audio_url, meta, created_at)`: `sender_kind` is `parent`, `bot` or `system`; order by `id`. `sender` is a `BotKey` for agents and the parent's name for parents.
- `turns(id, child_id, session_id, kind, child_text, nani_text, cues, file_versions, timings, meta, created_at)`: `kind` is `talk`, `job`, `call` or `song` (nothing writes `song` today). A talk turn is written only when Nani spoke: `nani_text` is the spoken sentences joined, `cues` all the cues sent, `file_versions` the version of each file the prompt used, `timings` the per-hop milliseconds plus `brainProvider` and `brainAttempt`, `meta` holds `reply`, `notes`, `invalid`, `board`, `lastEvent`, `newChanges` and, when they happened, `voiceFailed` or `brainError`.
- `turns_job_once`: a unique partial index on `(child_id, meta->>'jobKey', meta->>'dueAt')` where `kind = 'job'`. Each routine job fires once per child per due time, even with several pages open.
- `demo_state(child_id, clock_offset_ms, show_timings, updated_at)`: one row per child.
- `progress_days(child_id, day, data, updated_at)`, primary key `(child_id, day)`: `data` is `ProgressDayData`. Not in the Realtime publication.
- Browser: read with `supabaseBrowser()` and subscribe with `postgres_changes`, filter `child_id=eq.aarav`. `messages`, `agent_files`, `turns` and `demo_state` are in the `supabase_realtime` publication with full replica identity. Writes happen only in API routes, with the server helpers.
- Storage bucket `audio` (public). Paths: `voice/<uuid>.<ext>` (parent voice notes), `say/<sha1 of voice|model|text>.mp3` (cached Nani lines), `clips/<callId>/<ms since epoch>.<ext>` (call clips; the clients send 16 kHz mono WAV so every browser can play them). Public URL: `${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/audio/<path>`.

## Job lines (heartbeat.md, `## Jobs`; `lib/jobs.ts`)

One line per job: `- <when> | <action> | <text> | set by <Who>`. Times are India time, 24-hour.

- `daily at HH:MM[:SS]`
- `every N minutes|hours from HH:MM[:SS] to HH:MM[:SS]`: a window, every day.
- `every N minutes|hours from HH:MM[:SS]`: no end. Due at the start, then every N until the end of each day, until the line is removed. "Now, and then every 2 hours" is `every 2 hours from <now>`.
- `once on DD Mon at HH:MM[:SS]`: one day only.
- `once at HH:MM[:SS]`: the old form with no date, today only; `/api/chat` stamps today's date on new ones (`stampOnceDate`).

`<action>` is `say` (Nani says the text on the toy), `call` (rings the toy; the text names who: Mumma or Papa), `brief` (the evening brief) or `song`. To remove a job, delete its line. Invalid lines are skipped. A job's key is `jobKey(line)` (`job_<hash>`), stable while the line is unchanged; a fire's `dueAt` is `YYYY-MM-DDTHH:MM` on the demo clock.

## Wall markers and cues (`lib/markers.ts`, `Cue` in `types.ts`)

Markers sit inside Nani's reply and are never spoken. An invalid marker is dropped.

| Marker | Cue |
|---|---|
| `[[show 🌙 Moon \| chand \| ⭐ 🌟]]` (everything after the first `\|` is optional; at most 2 extras) | `{type:"show", emoji, word, hindi?, extras?}` |
| `[[spell MOON 1 M S T]]` (gap is 1-based; up to 3 tiles) | `{type:"spell", word, gap, tiles}` |
| `[[tile M right]]` / `[[tile S wrong]]` | `{type:"tile", letter, result}` |
| `[[count 🥭 3]]`, `[[count 🥭 1+1]]`, either with a trailing `both` | `{type:"count", emoji, a, b?, both?}` (`both`: each number shows its Hindi and English names) |
| `[[choices 🎵 Song, 🔤 Letters, 🔢 Count]]` (2 to 4 items) | `{type:"choices", items}` |
| `[[cheer 🥭]]` | `{type:"cheer", emoji}` |
| `[[sound lion]]` | `{type:"sound", name}`: plays `animal_<name>` |
| `[[song]]` | `{type:"song"}`: plays `song` |
| `[[call mumma]]` / `[[call papa]]` | `{type:"call", who}`: starts a call; `/api/turn` drops it unless the child's words were a yes |
| `[[bye]]` | `{type:"bye"}`: Nani said goodbye. Never shown on the wall (the wall ignores it). Once the reply has played, the page closes the session; after the response closes, the server has 📔 Memory post today's session note (see "The session by voice") |
| `[[note routine: text]]` (agents: `routine`, `rules`, `lessons`, `memory`, `nani`) | `Note {bot, text}`: a hint for the parents' chat, not sent to the wall |

## Idea bubbles and progress data

- **Idea bubbles** (`bubbles` in the config, `Bubble` in `types.ts`, `BUBBLES` in `config.ts`): `{id, parent, situation, line, agents: BotKey[], scene, step?, image?}`. A bubble always sends as its `parent`. The phone's "Try saying" chips use the same lines.
- **Progress data** (`progress_days`, `ProgressDayData`): `words`, `letters`, `counting`, `areas`, `moods`, `tricky`, `routine`, `highlights`, `starters`, and an optional `summary` (the day's three lines). History comes from `content/progress-seed.json` (`ProgressSeed`); today is built live by `/api/progress`.

## API routes

| Route | Request | Response |
|---|---|---|
| `POST /api/chat` | JSON `{sender, text, audioUrl?, clientId?}` | `{ok, actions: [{bot, kind, changed, file?, toVersion?}], ms}` once every reply is posted |
| `POST /api/transcribe` | multipart `file` (webm, ogg, mp4, m4a, aac, mp3 or wav) | `{text, audioUrl}`; the audio is stored at `voice/…`, and `audioUrl` is `null` if only the upload failed |
| `POST /api/say` | JSON `{text, voiceId?}` | `{url, cached}`: a public mp3 in Nani's voice, cached by hash |
| `POST /api/turn` | multipart, see "The child turn contract" | an NDJSON stream of `TurnEvent` lines |
| `POST /api/event` | JSON `{bot, text?, meta?, turn?: {kind, child_text?, nani_text?, meta?}}` | `{ok, turnId?, messageId?}`, or `{ok: true, duplicate: true}` |
| `POST /api/call` | JSON `{action: "start"\|"join"\|"end", callId?, who?, sender?, reason?}` | `{ok, callId, who, state, …}` |
| `POST /api/clip` | multipart `file`, `callId`, `from` ("toy" or "parent"), `sender` | `{ok, url, ms: {store, broadcast}}` |
| `POST /api/brief` | none | `{ok, messageId, toVersion}`: Memory posts the evening brief |
| `GET /api/progress` | `?view=today\|week\|month\|all[&quick=1]` | `ReportData` (`components/report/types.ts`), `Cache-Control: no-store` |
| `POST /api/presenter` | JSON `{action: "clock", addMs}`, `{action: "jump", hhmm}`, `{action: "real"}`, `{action: "timings", show}` or `{action: "fire_next"}` | `{ok, state}` |
| `POST /api/reset` | none; `?warm=0` skips the warm-up | `{ok, ready: true, files, messages, progressDays, shiftDays, warm: {brainMs, voiceMs, dbMs} \| null}` |

**`/api/chat`.**
1. The parent's message is posted first (`sender_kind` "parent", meta `{clientId}`; a voice note adds `kind: "voice"`, `transcript`, and `audio_url`).
2. `chat:aarav` gets `working`. `bots` is the full set writing now (replace, do not merge); `on: false` clears all. At the start it lists all five agents; once the sorter has chosen, only those still to reply.
3. Each agent's reply is posted as soon as its edit has landed, with a typing gap of 0.8 to 1.6 s after the previous one. When its file changed, the reply's meta carries `{file, fromVersion, toVersion, changedLines, removedLines?}`. A removal has empty `changedLines` and the removed line in `removedLines`. Memory's replies to "what did he learn", "how was his week" and "what should I talk to him about" also carry `progress: {view}`.
4. If the sorter yields nothing usable twice, Nani posts "Sorry, say that again?".

**`/api/event`.** Posts `text` as that bot (message meta `{kind: "event", …meta}`). With `turn`, it also writes a `turns` row. A job fire sends `turn: {kind: "job", meta: {jobKey, dueAt, action, text}}`; a second fire of the same `jobKey` and `dueAt` returns `duplicate: true` and posts nothing.

**`/api/reset`.** Restores the seed for the child (files at their seed versions, the seed chat, no turns, the progress history, the clock at real time; see `docs/spec/seed.md`), warms up (one tiny brain call, one voice call and one database read, side by side, each capped at 8 s; a failure shows as text in `warm`), then broadcasts `reset` on `toy:aarav` and `wall:aarav`. Only the Coordinator calls it: it wipes the shared chat and turns.

**`/api/call`.** `start` posts Nani's call bubble ("📞 Aarav wants to show you something!", meta `{kind: "call", callId, callState: "ringing", who, startedAt}`), closes any call left ringing or open, and broadcasts `call ringing` on the toy channel. `join` moves ringing to open and posts "<name> joined the call 📞". `end` moves to ended, posts "Call with <name> ended ❤️" and writes a `turns` row (`kind: "call"`, meta `{callId, who, clips, reason}`). `join` and `end` change the row only if its state still allows it, so two devices racing produce one post. The message row's meta is the only call state. The route never times a call out: the toy and the parent's call panel each end it after 2 minutes with no clip either way (`CALL_IDLE_MS`, counted from ringing). Clips are 0.3 to 30 s.

## Realtime channels

Topics come from `channelName` in `types.ts`. A browser sends with `channel.send({type: "broadcast", event, payload})` after subscribing; servers use `broadcast()`. One page must never subscribe to the same topic twice (supabase-js returns the same channel object, and listeners cannot be added after it has joined): on `/stage` the wall reads the in-page bus instead of `wall:<child>`.

- `chat:aarav` (server sends): `working {bots, on}`.
- `wall:aarav` (the toy page sends, the wall listens): `cue {cue, turnId?}` (one per cue, as its sentence starts), `thinking {on}`, `speaking {on}`, `timings {show, ms?}` (the presenter sends `{show}`, the toy adds `ms` after each turn), `reset {}`.
- `toy:aarav`: `clock {offsetMs}`, `reset {}`, `fire_next_job {}`, `call {callId, state, who}`, `clip {callId, from, url, sender}`, and `job {job, dueAt}` (typed in `ToyEvent` and listened for, but nothing sends it today).
- `reset` on the toy or the wall means `location.reload()` (the wall also clears today's stickers first).

## Messages meta (`MessageMeta`)

- An agent reply with an edit: `{file, fromVersion, toVersion, changedLines, removedLines?}` shows the "what changed" link. A brief that logged the day carries the same.
- `kind`: `voice` (with `transcript`, and `audio_url` set), `call` (with `callId`, `callState`), `call_clip`, `note` (an outcome note from a turn, with `reason` "reminder", "followed" or "moment", plus `forVersions` or `forEvent`), `event` (a system line: a reminder played, the song, a call joined or ended), `brief`.
- `progress: {view}` on Memory's replies that carry a 📈 card.

## Audio manifest (`content/audio.json`)

A JSON array of `AudioEntry {id, file, kind, area?, text?, duration}`, written by `scripts/audio/generate.mjs`; `file` is a public path under `/audio/`, `duration` is in seconds. Code skips a missing id quietly. Kinds: `reaction`, `filler`, `fallback`, `line`, `sfx`, `sting`, `song`, `snippet`, `music`. The ids:

- Reactions: `reaction_ooh`, `reaction_achha`, `reaction_hmm`, `reaction_haanji`, `reaction_oho`, `reaction_achha_achha`. Only `hmm`, `achha`, `achha_achha` and `haanji` are played (calm ones).
- Fillers: `filler_<area>_<n>` for areas `numbers`, `animals`, `letters`, `fruits`, `body`, `colours`, `shapes`, `manners`, `feelings`, `review`, and `filler_wait_chashma` (area `wait`). Kept in the manifest; nothing plays them any more.
- Fallbacks (id = the `TurnEvent` fallback id): `not_heard`, `voice_failed`, `slow_brain`, `offline`.
- Lines: `line_call_mumma`, `line_call_papa`, `line_good_night`.
- Animal sounds (`sfx`, area `animals`): `animal_lion`, `animal_cow`, `animal_cat`, `animal_dog`, `animal_elephant`, `animal_monkey`, `animal_duck`, `animal_sheep`, `animal_horse`, `animal_rooster`.
- Effects (`sfx`): `sfx_ticktock`, `sfx_tada`, `sfx_pop`, `sfx_whoosh`, `sfx_cheer`, `sfx_oops`. Played: `tada` and `oops` on a tile, `cheer` on a cheer, `pop` when a call connects.
- `song` (the full song) and `song_snippet` (6 to 8 s; not played). `wait_music` (kind `music`, a 10 s loop).

Eye states on the toy: `idle`, `listening`, `thinking`, `speaking`, `calling`, `offline`.

## The child turn contract

One child turn is one request: `POST /api/turn`. The `/toy` page and the stage's toy core speak it; any other client can.

### Request

`multipart/form-data`:

| Field | Value |
|---|---|
| `audio` | The recorded speech (webm/opus, mp4/aac, ogg or wav). The page records with the first supported of `audio/webm;codecs=opus`, `audio/webm`, `audio/mp4`, `audio/ogg;codecs=opus`. |
| `text` | What the child said, instead of `audio`. It skips speech-to-text (`stt` is 0 in the timings). Used by typed turns (`/toy?type`, the stage's text box), by the self-test, and by the coming Wispr Flow hearing layer. |
| `sessionId` | Any string; the page makes one per load. |
| `board` | JSON `BoardState`: what the wall shows, e.g. `{"spell":{"word":"MOON","gap":1,"tiles":["M","S","T"],"filled":false}}`, or `{}`. |
| `lastEvent` | JSON `NaniEvent` or `null`: the last thing Nani did that was not a reply, e.g. `{"kind":"reminder","text":"Aarav beta, paani pi lo!","jobKey":"job_…","at":"<ISO>"}`. The page sends it once. |
| `clockOffsetMs` | The presenter's demo clock offset (`demo_state.clock_offset_ms`, or the latest `toy:aarav` `clock`). `0` is real time. |
| `source` | Optional, additive (TN-01): where the words came from, `flow` (Wispr Flow's dictation into the line box), `paw` (the paw's recording, with `audio`) or `typed` (a typed line plus Enter). The server logs it in `turns.timings.source` and in `done.ms.source`; a missing or unknown value is logged as nothing. |

With neither a non-empty `text` nor a non-empty `audio`, `heard` is empty and the `not_heard` fallback follows. There is no `child` field: the route serves `CHILD_ID`.

### Response

`application/x-ndjson`, streamed, one `TurnEvent` per line:

1. `{"t":"heard","text":"…"}`: the transcript, always first. An empty `text` is followed by `{"t":"fallback","id":"not_heard"}`.
2. `{"t":"say","i":0,"text":"Wah, Aarav!","cues":[…],"audio":"<base64 mp3>"}`, then `i` = 1, 2, …: one sentence each, strictly in order. `i` counts the lines actually sent. `text` is the speakable text (markers and emoji removed). `audio` is a base64 mp3 (44.1 kHz, 64 kbps, mono) to play as soon as it arrives, back to back, or `""` for a cue-only line (a reply of only `[[song]]` or `[[sound lion]]`). `cues` (possibly empty) go to the wall when that sentence starts playing.
3. `{"t":"fallback","id":"not_heard"|"voice_failed"|"slow_brain"|"offline"}`: play the pre-made line `/audio/<id>.mp3`. It can come after some `say` lines (`voice_failed` when one sentence's voice is empty, far too short for its text, or later than 5 s); play it after the sentence that is playing. `slow_brain` means no usable reply (the brain gave no first token in 7 s, errored, or the files could not be read). `offline` is the page's own, when the request itself fails with no network.
4. `{"t":"done","ms":{"stt":…,"brainFirst":…,"voiceFirst":…,"total":…,"brainProvider":"claude","brainAttempt":1,"source":"flow"}}`: last. A step that did not run is `-1`. `brainProvider` ("claude" or "kimi") and `brainAttempt` (1 is the first request, 2 or more a retry or the Kimi backup) say which request gave the first token; both are missing when no token came. If a stream ends without `done`, the page ends the turn itself.

The server also saves the turn row after `done` (only when Nani spoke), and decides the outcome note and the song event once the response has closed, so they never slow a turn. When the client goes away (a barge-in), the brain and the voice stop at once.

### What the page does around it

- At the send tap it plays one calm reaction (under 1 s), puts the eyes on `thinking` and sends `thinking {on: true}` to the wall.
- No first sentence 2.5 s after the tap: the soft `wait_music` fades in. The first sentence starts the moment it is ready, with the music fading out under it.
- No first sentence at 8 s: the page aborts the request and plays `slow_brain` ("Ek baar phir bolo").
- At the start of each sentence it sends that sentence's cues to `wall:aarav` and plays any animal sound, then the speech, then the song if asked for.
- A tap while Nani speaks stops playback, aborts the request and starts recording.

### The page log (`lib/nani-log.ts`, TN-01)

`window.__nani.log` is an array of events appended by the hearing and turn modules on `/stage` and `/toy`, through `naniLog(ev)`. Every `at` is `performance.now()` in ms, rounded. The turn client in `lib/turn/` emits the turn events and Nani's line box (`components/hearing/`) the insert, Flow key and echo events. `selftest.py script --via flow` and the `?flowlog` panel read it. It keeps the last 400 events and is harmless in production.

| Event | Fields | When |
|---|---|---|
| `insert` | `at, inputType, text, dictation` | text landed in Nani's line box; `dictation` per the rule below |
| `flowKey` | `at, down` | the page saw the Flow key (Caps Lock, mouse button 3 or 4); best effort |
| `send` | `at, turn, text, source` | a turn left the page; the first event of every turn (`text` is `""` for a paw recording) |
| `echoDrop` | `at, text` | a dictation dropped as an echo of Nani's own words |
| `heard` | `at, turn, text` | the server's `heard` line |
| `say` | `at, turn, i, text, cues` | a `say` line arrived |
| `play` | `at, turn, i` | that sentence started playing (the first `play` is when Nani is heard) |
| `fallback` | `at, turn, id` | a fallback line ended the turn |
| `notice` | `at, turn, text` | the server answered "key not set" |
| `done` | `at, turn, ms` | the server's `done` line |
| `bye` | `at, turn` | a `[[bye]]` reply finished playing and the page closed the session |

`turn` is the page's own turn counter, the same for every event of one turn. Paste to first sentence is `play(i=0).at − insert.at` for the insert that caused the send.

**Test hooks (stable selectors).** Nani's line box keeps `aria-label="Aarav's line"` on `/stage` and `/toy`; the paw keeps its labels ("Tap to talk to Nani", "Listening. Tap to send"); the chat composer's text field keeps `aria-label="Message"`.

### Telling dictation from typing (`lib/hearing/dictation.ts`, TN-01)

One framework-free module, used by Nani's line box (`components/hearing/`) and the chat composer (`components/chat/`). The interface, so the composer can be built against it:

```ts
export interface InsertInfo { at: number; inputType: string; text: string; dictation: boolean }
/** Watch one field. Calls onInsert for every insertion (the inserted text, not the whole value). */
export function watchDictation(
  el: HTMLInputElement | HTMLTextAreaElement,
  onInsert: (i: InsertInfo) => void,
  opts?: { touchRule?: "any" | "multiword" },
): { dispose(): void };
export function isTouchDevice(): boolean;
```

- On a desktop, an insertion is a dictation when `inputType` is `insertFromPaste`, `insertFromDrop` or `insertReplacementText`, or it is any `insert…` with no plain typing key (one printable character without Cmd, Ctrl or Alt) in about the previous 100 ms. A short value poll catches insertions that fire no input event.
- On a touch device there are no reliable key events: `touchRule: "any"` (Nani's box) counts every insertion; `"multiword"` (the composer) counts an insertion of two or more words in one input event (the Flow keyboard and the Flow Bubble insert the whole transcript at once).
- In a React-controlled field, the `onInsert` callback must not set the field's state itself (React would redraw the old text and lose the words): act in `onChange`, as the composer does.
- What happens next belongs to the caller: Nani's box auto-sends a dictation after a short quiet gap (folding a trailing Enter or a second paste into one send); the composer shows a short "Sending…" countdown that a tap cancels, and Enter sends at once, never twice.

### The session by voice (TN-01)

- After the presenter's one setup tap (it unlocks sound), the session starts with Aarav's first words; a dictation wakes a sleeping Nani.
- "Bye Nani!" → Nani says goodbye in Hindi, then English, and adds `[[bye]]`. `/api/turn` drops a `bye` cue unless Aarav's words say goodbye (bye, tata, good night, alvida…), as a call cue needs a yes. Once that reply has played, the page closes the session (a sleepy face and a "Phir milenge!" caption) and logs `bye`. The next words start a new session (a new `sessionId`).
- After the response closes, `/api/turn` has 📔 Memory post today's session note in the parents' chat (one brain call, never alongside another brain call for the same turn; message meta `kind: "brief"`, `session: true`). Without the brain key, nothing is posted.

### The other contracts the page uses

- **`toy:aarav`**: see "Realtime channels". `reset` reloads the page, `clock` moves the demo clock, `fire_next_job` fires the next routine job now, `call` and `clip` drive a call.
- **Routine jobs** fire on the page: `POST /api/event` with `{bot: "routine", text, turn: {kind: "job", meta: {jobKey, dueAt, action, text}}}`. A reply with `duplicate: true` means another page fired it. Otherwise play the line (`POST /api/say {text}` returns `{url}`).
- **Calls**: `POST /api/call {"action":"start","who":"mumma"}` returns `{callId}`; `join` and `end` take `{callId, sender}`. A clip is `POST /api/clip` with `file` (16 kHz mono WAV), `callId`, `from: "toy"` and `sender: "Aarav"`; the parent's phone plays it at once.

## Learner Mode and Kid Guard (TN-03)

Brief: `docs/briefs/TN-03-kid-learner-model-8h.md` (it folds in TN-02). The shared types are in `apps/web/lib/types.ts` (`LearnerVerdict`, `LearnerEngine`, `LearnerCheck`, `GuardFlag`, `GuardResult`, `LearnerResult`, `LearnerTurnCheck`, the `word` cue); the content schemas are in `apps/web/lib/learner/content-types.ts`.

### The data (outside the repo)

- `DATA=/Users/hrishikesh/code/tutor-nani-bharat-data` holds the ASER subset, the WAV clips, the manifest, the models (`HF_HOME=$DATA/hf`), the runs and the logs. Nothing in it is ever committed or deployed: the ASER licence is CC BY-NC-SA 4.0 and the summaries carry device IDs. Children are `k-0001`…; the map to the zip names is only in `$DATA/manifest/private_children.csv`.
- `$DATA/manifest/clips.csv`, one row per clip: `clip_id, child, class, region, lang (en|hi), item (CL|SL|W|S|L|WD), que_id, que_text, is_correct, split (asr|judge|dev|test|extra), prompt_heldout, duration, wav, scribe_subset, flow_sample`. Classes 1 to 3 (Hindi RJ and UP) are split by child: `asr` 56% (trains the Kid ASR head), `judge` 14% (trains the judges only), `dev` 10%, `test` 20%; `extra` is classes 4 and 5, for training only. `prompt_heldout` marks the prompts held out of all training (a fifth per item type; a letter in both cases). `noOfMistakes` is never used.
- Every speech-to-text call in the product path trims leading and trailing silence and cuts long pauses first. The bench runs on the raw clips.

### Normalisation (one module, two languages)

`scripts/learner/normalize.py` and `apps/web/lib/learner/normalize.ts` give `norm_text(s, lang)`, `letter_of(s)`, `to_roman(s)`, `script_of(s)`, `match(output, target, item, lang)` and `cer(output, target, lang)` (TS: camelCase, `normText`, `letterOf`, `toRoman`, `scriptOf`, `match`, `cer`). Both must pass every case in `content/learner-normalize-cases.json` (`{version, cases: [{fn, …inputs, out}]}`): `uv run scripts/learner/normalize.py --test` and `node apps/web/lib/learner/normalize.test.mjs`.

### Kid Guard (`apps/web/lib/learner/guard.ts`, twin `scripts/learner/guard.py`)

- `guardText(text, {who?, audioSec?, speechSec?}) → GuardResult` is synchronous, browser and server safe; `guard(…)` adds a Claude Haiku check (no temperature, max one request, server only) only when the synchronous checks call the text borderline. It never throws.
- What it checks: a word list of crude terms in Hindi, English and Hinglish, in both scripts, with common mishearings; a hallucination check (words per second of detected speech, text on a near-silent clip, repeated phrases); personal details (phone numbers, addresses), masked; for `who: "nani"`, the word list and the topic rules.
- The word list is stored only as hashes (`apps/web/lib/learner/guard-words.json`: FNV-1a 64-bit of a salt plus each normalised, Roman-transliterated 1-, 2- and 3-word sequence), so no crude word appears in the public repo, the build or any page. The shared cases (`content/kid-guard-cases.json`) keep their inputs base64-encoded. `flags[].detail` names the rule, never the text.
- Where it runs: in `/api/turn` before the brain sees any child text (Flow, typed or paw) and on Nani's reply before it is spoken; in `/api/learner` first; on every text a person can see (the stage caption, the line box, the `?flowlog` panel, the chat, the report, the page log). Masked text everywhere.

### `POST /api/learner` (cloud) and `POST http://127.0.0.1:8765/check` (on-device)

The two speak one contract. The cloud route runs the cloud judge (TypeScript, `apps/web/lib/learner/judge.ts`, weights from `content/learner-judge.json`, features only from `apps/web/lib/learner/features.ts`) on a Scribe verbatim pass with no keyterms. The on-device service (`uv run scripts/learner/serve.py`) runs the Kid Learner Model on MPS on this Mac.

- Request, `multipart/form-data`: `audio` (16 kHz mono WAV or WebM; never stored), `flowText` (what Flow or the paw wrote), `targets` (optional JSON array of words; by default today's bridge words found in `flowText`), `item` (optional `CL|SL|W|S|L|WD`; by default a single letter is `CL`, one word `W`, more `S`), `lang` (`en|hi|auto`, default `auto`), `child` (default `aarav`).
- Steps: Kid Guard on `flowText`; trim silence; the verbatim pass; the judge on each target; a snap when `flowText` matches the target but the verbatim pass does not; a one-line hint ("oo lamba: Mooon"); suggested Dictionary words; Kid Guard on the verbatim text; the check is added to the child's word profile (text and verdicts only).
- Response: `LearnerResult` `{verbatim, intended, checks: [{target, verdict, score, heard, snap, hint}], dictionary, engine, guard: {flags}, ms}`.
- Without the ElevenLabs key the cloud route answers 503 "key not set" (`lib/keys.ts`); the judge's weights still load and every page renders.
- The on-device service also answers `GET /health` → `{ok, model, engine: "on-device"}`, and sends `Access-Control-Allow-Origin: *` and `Access-Control-Allow-Private-Network: true` (Chrome's local-network check). From the production page Chrome may block or ask; on `pnpm dev` it works.

- **Recording and reading the profile.** `POST /api/learner/record` with JSON `{result: LearnerResult, child?}` stores an on-device result in the profile (the cloud route stores its own), with no audio. `GET /api/learner/profile?child=aarav` → `{child, checks: [...latest 50], mastered: string[], inProgress: string[], snapsCaught, practice: string[], dictionary: string[]}`; the `/wispr-flow` live strip polls it every few seconds (no Realtime channel), and it works without keys from the in-memory store.

### The learner client (`apps/web/lib/learner/client.ts`)

`checkLearner({audio?, flowText, targets?, lang?, child?, signal?}) → Promise<LearnerResult | null>`: `GET 127.0.0.1:8765/health` once per page (300 ms timeout, cached), then the on-device `/check` (3 s), else `/api/learner`. Never throws. The turn never waits for it (TN-02 C6).

### In Nani

- **The `word` cue** `{type: "word", target, verdict, heard?, hint?}` is never a Nani marker: the page sends it to the wall (the in-page bus on `/stage`, `wall:aarav` on `/toy`) when a check returns. The wall draws a word card (the target, 1 to 3 stars, "say it with Nani"); "close" is never shown as wrong.
- **The `learner` field on `/api/turn`** (optional, additive): JSON `LearnerTurnCheck[]`, the latest checks, newest last (at most 3; each sent once). The prompt gets one line per check, e.g. `Word check: Moon — he said "mun" (close)`.
- **`audioSec` and `speechSec` on `/api/turn`** (optional, additive; the paw sends them): the clip's length and its seconds of detected speech, for Kid Guard's hallucination check. A paw transcript flagged as a hallucination is treated as not heard.
- **The shadow recording is opt-in:** on `/stage` and `/toy` only with `?shadow=1` (DEMO v2's learner moment). Without it a Flow line gets no word check, which is how the 15-step gate runs; paw turns are always checked. Word checks target only an English bridge word (or a single letter) that Flow wrote; a Hindi answer is never checked against its English word.
- **The page log** gains `learner {at, turn, target, verdict, heard, snap, ms, engine}`.
- **The word profile** is stored in `progress_days` rows with `child_id = "<child>:learner"` and the IST day, `data = {checks: [{at, target, verdict, heard, snap, engine}]}` (text and verdicts only); the profile is computed from those rows. `/api/reset` deletes them. The report's own rows (`child_id = "<child>"`) are untouched.

### The numbers (`content/`, written by `uv run scripts/learner/run.py all`)

`wispr-bench.json` (`WisprBench`: every Kid Bench row, the systems, text examples, Kid Guard's metrics, the headline), `learner-judge.json` (`LearnerJudgeFile`: the cloud judge's features, scaler, weights, thresholds and metrics), `kid-model.json` (`KidModelFile`: base, LoRA, training, the two heads' metrics, H1 to H5, where the weights live), `learner-engine.json` (`LearnerEngineFile`: the replay of the held-out children). A value not yet measured is `null` and shows as pending. Each file carries `status` (`placeholder`, `partial`, `measured`). Every number on `/wispr-flow`, in the README, the deck and the video comes from these files. The credit line, shown wherever the numbers are: "Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0."

### Pages

`/wispr-flow` (the payoff screen, renders without keys from the committed JSON) and `/wispr-flow/bench` (the capture page for the Wispr Flow sample: a focused text box that logs each paste with its clip id and timestamps and sends nothing to Nani). ASER audio is never played on any page.

## Sandbox and tour contracts

The judges' guided tour at `/tour` is planned. The `/tour` engine itself is not built: there is no `app/tour`, no `lib/tour/`, no replay route and no recorded tape. What exists is the shared contract code and the tour's copy. The contract code is defined but not yet wired: no page or route reads `child` today, and every route serves `CHILD_ID` ("aarav"). `/api/reset` takes only `?warm=0`.

**Child ids (`lib/child.ts`).** The default child is `aarav`; a tour sandbox is `t-` plus 6 lowercase letters or digits (`CHILD_RE = /^(aarav|t-[a-z0-9]{6})$/`). `isChildId`, `cleanChild(v)` (a valid id, else `CHILD_ID`), `childFromUrl(url)` (reads `?child=`) and `newSandboxId()`. `lib/child-context.tsx` gives `<ChildProvider child=…>` and `useChild()`; with no provider the child is `CHILD_ID`.

**Already per child.** `seedRows(child)` and `resetToSeed(child)` take a child, and the `turns_job_once` index is per child, so a second child can be restored and can fire its jobs independently.

**Intended wiring (not built).**
- `?child=<id>` on `/stage`, `/`, `/toy`, `/home-base` and `/presenter`; JSON bodies and multipart forms carry `child`; `GET` routes and `/api/reset` take `?child=`; every route runs `cleanChild(...)` at its edge; channel names and `postgres_changes` filters use the child.
- One sandbox per browser tab (`sessionStorage`, made with `newSandboxId()`). On load: reset that child with the warm-up, jump the sandbox clock with `POST /api/presenter {action: "jump", hhmm}`, then mount the stage.
- Each chapter starts at its own demo time: 08:30, 09:30, 12:00, 15:00, 17:30, 19:30 (chosen to avoid the seed jobs at 19:00 and 20:30 and the water job's two-hour slots).

**The tour's stage hook (`lib/tour-bus.ts`).** A module-level bus: with no listener every emit is a no-op, so `/stage` behaves as before. Nothing calls it yet.
- Events (`onTour(fn)`, `tourEmit`): `nani {on, source}`, `saying {i, text}`, `heard {text}`, `cue {cue}`, `chat {message}`, `turnDone {heard, said, fallback?, aborted}`, `sayAgain {fallback}`, `status {awake, listening, busy, mic}`, `profile {agent | null}`, `report {view | null}`.
- Commands (`tour.*`, registered with `registerTourCommand`): `sendLine(text, {ms})`, `typeLine(text)`, `tapPaw()`, `tapBubble(id)`, `playTurn(events)` (plays a recorded turn through the stage's own talk loop; `RecordedTurnEvent` lets a `say` carry `audioUrl` instead of base64), `wake({mic})`, `stop()`. `tourReady(name)` says whether the stage has registered.
- No `data-tour` attributes are placed on the stage or the chat yet.

**The tour's copy (`content/tour.json`).** `version`, `rail`, `sayThis`, `phoneGate`, `opening` (5 cards), `anatomy` (3), `story`, `chapters` (6), `finale`, `tech`, `explore`. Each chapter is `{id, emoji, time, clock, title, steps, helps}`; a step is `{mode: "watch"|"turn"|"auto", kind, speaker, line, bubble?, beat?, target, waitFor?, note?}` (watch steps name a `beat`; turn steps wait for the visitor). Copy changes only through the Coordinator.
