# Carry-in: Tutor Nani Bharat, Build for Bharat Round 2 (Scaler × Wispr Flow)

Written on 28 Nov 2026 by the thinking partner, for kit kickoff. The event rules were read on the founder's Build for Bharat dashboard on 28 Nov 2026. The working app comes in afterwards through the Step 0 run, which has its own brief outside the repo.

## 1. The idea

**Problem:** Indian children aged 5 to 8 learn English best through their home language, by voice and play, the way a grandma teaches; today that learning happens by tapping and typing on apps built for adults, and parents can only steer it through settings screens.

**Tutor Nani Bharat** is an AI grandma, Nani, who teaches children English through their home language (Hindi mixed with English), by voice and play. Parents guide her through a group chat with her AI agents, not through settings.

- **The child talks.** Nani answers in a grandma's voice: Hindi first, then English, in two short sentences and a question. She plays the game inside whatever the child says: "Raat ko Papa aayenge" → "Raat ko aasmaan mein aur kaun aata hai?" → "Chand!" → "Chand ko English mein Moon kehte hain. M for Moon!"
- **The wall** (a projector or TV screen) shows what Nani talks about: pictures, letter tiles such as _OON, counting in two languages, and cheers.
- **The parents' group chat is the guidance system.** Mumma and Papa write or speak in plain words. Four agents (⏰ Routine, 🏠 House rules, 📚 Lessons, 📔 Memory) each own one of Nani's files and apply changes live; Nani follows a change on her next turn, and the agents report back casually.
- **The progress report** covers today, this week, this month and all time, as interactive infographics.
- **Beliefs:** AI already teaches IQ; this builds EQ. Every lesson leads back to Mumma and Papa. Parents guide; they don't control.
- **Why:** the founder's grandmother taught Marathi and mathematics for 50 years.
- **Vision vs this build:** in the vision Nani lives in a soft toy. This build has no hardware: the child side runs in the browser.

**Leaning direction for Round 2 (leaning, not decided):** Wispr Flow becomes Nani's hearing layer and the parents' dictation layer (section 6).

## 2. Event rules (Build for Bharat, Scaler × Wispr Flow)

| Rule | Detail | Source |
| --- | --- | --- |
| Round 2 | A 3-day build, 27 to 30 Nov 2026. Submit once, by Mon 30 Nov, 11:59 pm IST. Submit is final; drafts can be edited until Submit | Dashboard and Round 2 FAQ, 28 Nov 2026 |
| After Round 2 | Results and finale shortlist 2 Dec; finale on campus 13 Dec; Round 3 continues the same idea | Dashboard, 28 Nov 2026 |
| The brief | A working voice-first prototype for India: the main task in the product is done by speaking. One core flow that works end to end, not a full product | Dashboard, 28 Nov 2026 |
| Theme | One of five: public infrastructure and civic services, healthcare access, inclusive education, livelihoods and small business, everyday access for all. Chosen: **Inclusive education** | Dashboard; founder, 28 Nov 2026 |
| Approach | Judge the idea (is the problem real and frequent, does voice make it better); design it voice-first (people finish the main flow by speaking); build with a coding tool and Wispr Flow for one narrow use case; test it (a few real users finish the task unaided) | Dashboard, 28 Nov 2026 |
| Code | Public GitHub project. A `docker-compose.yml` starts the app with one command. A port in it (for example `3000:3000`) must show the app, not a default server page. The app starts and shows its main screen without any secret keys; a feature that needs a key shows a "key not set" message. A `.env.example` with placeholder values; the app starts without a `.env`. Write your own code during the hackathon, about 300 lines or more; a starter template with only small changes will not pass | Build requirements, 28 Nov 2026 |
| Keys | No working keys are needed; never commit real keys | Round 2 FAQ, 28 Nov 2026 |
| Stack | Any stack, as long as it runs with Docker Compose. No required Compose template | Round 2 FAQ, 28 Nov 2026 |
| Demo video | YouTube, public or unlisted, 3 minutes or less, showing the product working | Build requirements, 28 Nov 2026 |
| Deck | A PDF up to 10 MB. They read the words, not the pictures. Cover: problem and solution; who it is for and how many users there could be; what it depends on (voice tools, AI models, other services) and what happens if they get costly or stop working; launch plan (how you reach first users and grow). The FAQ adds addressable market | Build requirements and FAQ, 28 Nov 2026 |
| Live link | Optional, a small bonus if it works, never a reason to fail. A public URL showing the same prototype as the repo, reachable during evaluation, self-hosted | Build requirements and FAQ, 28 Nov 2026 |
| Keep public | Repo public at least until the Round 2 results, and until Round 3 ends if shortlisted. Everything public and working until 2 Dec | FAQ and submission form, 28 Nov 2026 |
| Submission form | Build type (extension of the Round 1 idea or a new idea), project name, theme, state, GitHub link, YouTube link, deck PDF, live link, and four checks: repo public and starts without keys; video public or unlisted; deck is a PDF; build instructions read and followed | Submission form, 28 Nov 2026 |

## 3. Decided by the founder (28 Nov 2026)

| Decision | Value |
| --- | --- |
| Name and repo | Tutor Nani Bharat, `tutor-nani-bharat` |
| Visibility | Public from the start, MIT license |
| Theme | Inclusive education |
| Tempo | Marathon |
| Fresh start | The repo stands on its own: no references to earlier repositories or deployments |
| Database | An existing Supabase project, reached only through environment variables |
| Kit modules | deck-template and video. The app, voice and database come in through the Step 0 run |

## 4. Product decisions to keep

- Ages 5 to 8, at one simple general level.
- The home language is Hindi mixed with English, as the bridge to English. Nani writes Hindi in Roman letters.
- Nani is open: she answers any question with one true fact; she speaks in two short sentences and a question; she plays the game inside anything the child says, so she never sounds pre-recorded; she is kind, and says she is an AI Nani.
- Parents have no settings or toggles. All configuration happens in the group chat. The agents talk casually and never mention files.
- Reminders are always set by a parent, never unprompted.
- A call to a parent starts only after the child's clear yes.
- Waiting: no spoken fillers, only a calm reaction at the send tap, and soft wait music only when Nani is late.
- Memory is demo-level: "Yesterday you…", "What did we do today?"
- The progress report matters a lot to the founder.
- Every demo moment has a personal touch: Papa's mangoes become M for Mango, and the roar goes to Mumma.
- Honest notes: Nani's voice is a library stand-in, and the earlier weeks in the report are sample history.

## 5. Stack

| Layer | What | Version or model id |
| --- | --- | --- |
| Web app | Next.js, React, Tailwind CSS | `16.4.6`, `19.3.0`, `4.3.3` |
| Data and live updates | Supabase (Postgres and Realtime), supabase-js | `^2.119.0` |
| Hearing | ElevenLabs Scribe | `scribe_v3` |
| Nani's voice | Eleven v4 Turbo (live), Eleven v4 (pre-made lines) | `eleven_v4_turbo`, `eleven_v4` |
| Sounds and music | ElevenLabs sound effects v3, music v2.5 | `eleven_text_to_sound_v3`, `music_v2_5` |
| Brain | Claude Haiku 5.5, thinking off, effort low, no temperature, maxRetries 0 | `claude-haiku-5-5` |
| Backup brain | Kimi k2.6, thinking off, no temperature, per-call fallback | `kimi-k2.6` |
| Hosting | Vercel, functions in Mumbai | `bom1`, Node 26 |
| Packages | pnpm workspace (`apps/*`) | `10.33.2` |

Model ids were checked in mid-November; mark them unverified until the scout re-checks them.

## 6. Direction for Round 2 (leaning, not decided)

- **Wispr Flow is the hearing layer, with no API.** The child speaks, and Flow on the stage laptop types the words into Nani's line box. The app sends them as text, which skips speech-to-text; that path already works end to end from the stage's text box.
- **The child's button:** a one-key USB pad bound to Flow's hands-free shortcut (Flow accepts custom shortcuts, such as F5 or a mouse button). Press once to start, again to stop, and Flow pastes the words.
- **Flow tidies speech.** It removes filler words and self-corrections, so it can turn a child's "efalent" into "elephant", and Nani would praise a word he didn't say. This is a design point for the tutor.
- **Flow gives text only,** so roars and claps are lost. Scribe stays behind a switch and may listen alongside for sounds.
- **Flow's Dictionary** holds the kid words: bridge words such as Chand, and names such as Aarav, Nani and Mumma. Hinglish is selected by hand in Flow's language settings.
- **Parents** dictate into the group chat with Flow's phone keyboard (Android or iPhone) or the desktop app.
- **Notetaker** captures context: notes from sessions and parents' conversations go into the parents' chat, and the agents update their files.
- **Suggestions for Wispr:** a documented set, from real sessions, of how Flow is best used in India: words with no native equivalent, English loanwords said with Indian sounds, children's speech, mixing languages beyond Hinglish, Roman versus native script. Suggestions for using Flow, not training its model.
- **Real children:** sessions with many children; their shared context improves Nani's teaching and the Flow dictionary. Context, not model training.

## 7. Open questions

| # | Question | Options | Recommendation | Status |
| --- | --- | --- | --- | --- |
| 1 | When Flow pastes the child's words, does the line send by itself? | Send on paste / send on a second key press | Send on paste after a short quiet gap, so the child presses once to start and once to stop; check how Flow's paste lands (unverified) | open |
| 2 | Flow tidies a child's mispronunciation into the right word | Accept Flow's text / ask Nani to confirm the word playfully / run Scribe alongside to compare | Nani never praises pronunciation from Flow's text; she praises the idea and repeats the word back | open |
| 3 | Sounds (roars, claps) are lost with Flow | Scribe alongside behind a switch / drop sounds | Keep Scribe behind a switch, on for the roar moment in the demo | open |
| 4 | Can Notetaker export notes? | Yes / no | Unverified; the scout checks before it is planned | open |
| 5 | Naming tools in the deck: an earlier rule named only Wispr Flow, but the deck must list its dependencies | Name every dependency on the dependencies slide / keep to Wispr Flow only | Name them on the dependencies slide, because the rules ask for it | open |
| 6 | The backup brain (Kimi k2.6) is expected to retire in late December 2026 | Keep for Round 2 / pick another backup now | Keep for Round 2; re-check before the finale (unverified date) | open |
| 7 | Nani's voice is a library stand-in ("Dulari Didi") | Keep / clone the grandma's voice | Keep for Round 2; say so in the honest notes | open |
| 8 | State on the submission form | The founder's state | Founder to say | open |

## 8. Known issues carried in

1. Replies sometimes run to 3 sentences instead of 2. The off-script check varied between 24 and 27 of 30 on Kimi.
2. The stage's chat header title truncates at 1440×900.
3. `wait_music` and the `slow_brain` line have never been heard on a real speaker.
4. Brain calls that don't stream have no Claude stall limit (turn notes, memory answers, the evening brief and the progress report); a stalled call uses the caller's whole timeout. A limit was tried once and dropped; if retried, exempt the warm-up ping or count a `max_tokens` stop as a success.
5. Speech-to-text heard "Nani" as ननी in three pre-made lines: `not_heard`, `offline` and `filler_wait_chashma`.
6. If several phones open the report at once, its "today" brain call runs once per Vercel instance (cached for 60 s per instance).
7. Nani's voice is a library stand-in.
8. Kimi k2.6 is deprecated, with retirement expected in late December 2026.
9. Real devices are untested: a phone's mic in the parents' chat, iPhone audio, and a projector's browser.
10. The judges' guided tour exists only as contracts; its engine is not built.

## 9. Prior art

Not researched yet for this round. Office hours fills it (voice tutors for young children in India, Wispr Flow use in education, parent-guided AI tutors).

## 10. Kit notes

- **Tempo:** marathon (the founder's decision).
- **Visibility:** public from the start.
- **Modules:** deck-template and video only. Do not create a Vercel or Supabase project at kickoff: the Step 0 run creates the Vercel project and reuses an existing database.
- **Expert:** a low-latency voice tutoring loop for children (speech or Wispr Flow text in, Nani's streamed voice and wall cues out), owning latency, the voice path and wall sync.
- **Founder notes:** he prefers parallel Claude Code sessions for independent work; sourcing, research, curation and image generation can go to his Grok bot desk (one group prompt with exact output formats, a zip to Downloads, prompts kept in the repo); videos are made with Remotion.

## Digest carried with the app (voice, agent, parent site)

Condensed on 28 Nov 2026 from the research that shaped the working app. Hardware is out of this project and left out here.

Research date: 16 Nov 2026. Tags: **Core** = part of the demo loop, **Option** = decided in planning, **Later** = at the buildathon switch, **Verify** = check official docs when building. If anything here conflicts with DECISIONS.md, DECISIONS.md wins.

### Already decided
- One agent per child with five .md files and demo-level memory. The research proposed five agents and a full memory vault: cut.
- Live brain: Kimi kimi-k2.6 through the switch in content/demo.config.json, then Claude Haiku 5.5 at the buildathon. The research assumed Claude from the start.
- No Fly.io and no region probes.
- Sarvam deferred to the buildathon day.
- The product runs end to end in the browser: the child's page (/toy), the wall (/home-base, /stage) and the parents' site.

### The voice loop (Core)

```
press   -> open STT stream (keyterms for this round); audio streams while held
release -> play an earcon at once ("Hmmm...") + commit STT -> transcript
        -> referee in code (check_word) -> brain (streamed, short)
        -> sentence splitter -> TTS stream (Nani's clone) -> audio out
        -> wall cue fires with the sentence that mentions the animal
```

The child holds a button on the page to talk; the page does the press and release.

**Hearing: ElevenLabs Scribe realtime**
- `commit_strategy: manual`, committed on release. No waiting for silence detection.
- Open the stream on press, not on release.
- Keyterms per round: at most 50 terms of 20 characters (letter M: Mumbai, Mango, Monkey, Mouse...). Changing keyterms needs a fresh stream, so open one per press.
- Language hint `en` for English rounds. No auto-detect on short child utterances.
- `scribe_v2_realtime` (about 150 ms) supports manual commit. `scribe_v3_live` is more accurate; its manual commit support is **Verify**.
- No benchmark exists for 5 to 8-year-old Indian English. Record about 20 real child utterances and measure.

**Referee before the brain**
- `check_word(letter, category, word)` runs in code, with fuzzy or phonetic matching (Levenshtein 2 or less, or Double Metaphone) against curated lists per letter and category. A child's "Mumbai" may come back as "Bombay" or "mum by".
- Pass the verdict in the user turn ("Child said Monkey for Animal/M: VALID"). This saves a model round trip on every answer.
- Low confidence or no match: Nani asks a yes/no question ("Did you say Monkey?").

**Brain**
- Stream, max about 150 tokens. Game turns get one sentence plus a question; side questions get at most two short sentences. The first token is the bottleneck.
- Slow-brain guard: no first token after 1.2 s, play a pre-made "Let me think, beta..."; at 4 s, play a canned game-safe line ("Let's try another one!") and log it.

**Voice: Eleven v4 Turbo (`eleven_v4_turbo`)**
- Stream over the Text-to-Dialogue WebSocket: `wss://api.elevenlabs.io/v1/text-to-dialogue/stream-input?model_id=eleven_v4_turbo&output_format=pcm_16000&language_code=en`. The regular TTS WebSocket returned HTTP 400 for v4 in a third-party test (Micdrop), while the official reference still says eleven_v3 only: **Verify**.
- Protocol:
  - The first message registers the voice: `{voices:[voiceId], voice_settings:{stability:0.5}}`.
  - Each sentence is sent as `{inputs:[{text, voice_id}], flush:true}`.
  - Replies carry base64 `audio`, `is_final_audio_for_turn` and `is_final`.
- Send `keep_alive` every 15 s, because the server closes after 20 s idle. There is no stop message: to interrupt, close and reopen (about 90 ms).
- Flush every sentence. Micdrop measured first audio at 138 ms with a flush and 355 ms without; on a warm socket the next answer started in 90 to 120 ms.
- Sentence splitter: split on `. ! ?` and on the first comma once there are 3 or more words. Keep "..." inside the sentence, since v4 performs it as a pause.
- v4 reads only the stability setting. SSML `<break>` is disabled. Audio tags like `[laughs]` are performed, so use them sparingly.

**Pre-made audio (`eleven_v4`)**
- Generate these offline and cache them: round intros, "Your turn!", praise, animal-sound reactions, fallback lines and any story. Never generate a story live.
- Keep 5 or 6 earcon variants ("Hmmm...", "Achha!") that play the instant the button is released, so the child hears Nani in under 0.3 s.

**Nani's voice clone**
- Instant and Professional clones both work with v4 Turbo. A clone made before v4 launched must be retrained for v4: in the ElevenLabs voice list, hover over the voice and click the plus. Check that the clone is v4-ready.
- An Instant clone needs 1 to 2 minutes of clean audio.

**Audio format**
- Use one sample rate end to end, 16 kHz or 24 kHz. Never resample in two places.

**Latency (budget; measure every hop)**
- Per hop:
  - STT commit to transcript: 150 to 250 ms.
  - Brain first token: 300 to 600 ms with thinking off (unverified).
  - First sentence: 40 to 100 ms.
  - TTS first audio: 90 to 140 ms.
  - Network, plus a 60 to 120 ms playback buffer.
- Total to the first real word: about 1.0 to 1.6 s. Perceived: under 0.3 s, thanks to the earcon.
- Payoff order:
  1. No thinking latency.
  2. Earcon.
  3. Pre-made audio.
  4. Flush per sentence.
  5. Warm sockets: one TTS socket per session, HTTP keep-alive to the brain, STT opened on press.
  6. Short replies.
  7. Small playback buffer.
- Optional: start the brain on the latest partial transcript when a press lasts over 1.5 s.

**Barge-in (press while Nani talks)**
- The child's page stops playback locally at once.
- The server aborts the brain stream, closes and reopens the TTS socket, and drops queued audio.
- History records only what Nani actually said.

### Game moments (Core)

**Animal-sound imitation ("Roar like a lion!")**
- Skip STT. While the button is held, the server measures loudness (RMS) on 20 ms frames, taking the noise floor from the first 200 ms.
- A sound counts when it totals at least 300 ms above floor + 12 dB. Loudness and duration give a roar score.
- Reply with a pre-made reaction and the wall cue. Then add a synthetic turn such as `[child roared for 1.4 s, loud]`, so the brain keeps context.
- Nothing heard: "I couldn't hear you! Press the button and roar again!"

**Wall sync**
- The brain calls a tool `show_animal(name)`. Backup: an inline marker such as `<<lion>>`, stripped before TTS.
- The cue fires with the next sentence. When that sentence's first audio goes out, broadcast `{animal, delay_ms}`, where delay_ms is the playback buffer plus one-way network (about 250 ms).
- Channel: Supabase Realtime broadcast `room:<deviceId>`. The wall page preloads every clip when it loads.

**Live latency meter (a strong demo visual)**
- The child's page measures release to first sound played on its own clock, so no clock sync is needed. The server adds per-hop timestamps.
- Broadcast on `metrics:<deviceId>`. The wall corner shows:
  - "Nani replied in 1.12 s".
  - A stacked bar: STT, Brain, Voice, Network.
  - A rolling median.
  - "perceived: 0.04 s".

### The agent: one per child, five files (Core)

| File | Holds | Written by |
|---|---|---|
| persona.md (to confirm) | Who Nani is, tone, house rules | Us, static |
| brain.md | The child: name, age, what they know, pronunciations, what works, 2 to 3 line summaries of recent sessions | The end-of-session step only |
| planner.md | This session's plan: letters, detours, difficulty | Replan on a guidance change, or nightly |
| heartbeat.md | Scheduled jobs: tonight's digest, a good-night line at quiet hours. Silent when nothing is due | Us |
| parent.md | Guidance: focus, avoid, tone, keyword responses, quiet hours | The parent site only |

**How the files are used**
- **Session brief:** at session start, load the files once into the brain's system prompt, persona first and then the child files, about 1.5k to 2.5k tokens. Nothing is looked up during a turn. Per-turn state (round letter, scores, referee verdict) goes last, in the user turn.
- **One writer per file:** live Nani never edits her own files. After each session, one step appends a short summary to brain.md. This powers "Yesterday you..." and "What did we do today?".
- **Guidance flow:** a guidance change triggers a replan. The new planner version is swapped in at the next turn boundary, and Nani confirms aloud. Keep every version, so the parent site can show a "what changed" diff.
- **Cheap, visible learning (Option): pronunciation memory.**
  - The referee fuzzy-matches "jiraf" to giraffe.
  - A line goes into brain.md, and "jiraf" joins tomorrow's keyterms.
  - Nani accepts it and models "giraffe".

**House rules in persona.md (product behaviour)**
- Says she is an AI if asked.
- Speaks in one or two short sentences, using words a 5-year-old knows.
- Keeps no secrets from parents: comforts the child, then suggests telling Mummy or Papa.
- Never says she will be lonely or sad when the child leaves.
- Ends by handing the child back to the family ("Go show Mumma your lion roar!").
- Steers back to the game when unsure.
- Follows parent guidance.

**Storage**
- Supabase holds one table for the files (child, file, content, version, updated) plus Realtime broadcast.
- Seed 3 to 5 days of history for the demo child, so Tonight and the map look alive.

### Parent website
**Principle:** guidance, not control. The loop is: guide, see it take effect, connect.

**Look and stack**
- Mobile web, 390 px first, with four tabs: Tonight, Ask, Guide, Grow.
- Warm off-white with one marigold accent, rounded cards, body text of at least 16 px.
- Noto Sans Devanagari for Hindi, with bilingual labels.
- Next.js, Tailwind and shadcn/ui; Motion for arrivals; react-force-graph-2d for the map.

**Tonight (Core)**
- A 3-line summary.
- 3 bedtime conversation starters, each tied to a real moment from today.
- 1 highlight and "New today" chips.
- Never usage-time charts, scores or comparisons with other children.

**Guide (Core): Say it, See it, Hear it**
- **Say it:**
  - A natural-language box.
  - Preset chips: Focus on letters, More places in India, Animal sounds, Calm bedtime, No scary stories, Speak more Hindi.
  - A tone slider, play windows and quiet hours.
- **See it:**
  - The brain parses the text into rule cards using strict JSON: `focus[]`, `avoid[]`, `keyword_responses[{triggers[], response, notify_parent}]`, `tone`, `windows[]`, `quiet_hours`.
  - Then it shows a "Nani will now..." preview.
- **Hear it:**
  - Save, then a progress strip runs: Saved, Updating plan, Ready.
  - Nani says the confirmation aloud.

**Ask (Option)**
- One-sentence answer, 2 to 3 bullets, and evidence chips that point to real moments.
- Says so when evidence is thin, and never gives a diagnosis.

**Grow (Option)**
- A knowledge map shown as clusters: Animals, Places, Letters, Sounds.
- Tapping a cluster opens a small graph of up to 25 nodes. New nodes drop in live during play.

**Soft alert (Option)**
- Rare, calm and actionable: "Worth knowing: ... Nani comforted him. Try tonight: ...".
- Shown as an in-page Realtime toast, with phone push through a Telegram bot (free, quick to set up, deep-link pairing).
- WhatsApp's test number is only a showpiece:
  - It reaches verified recipients only.
  - Templates can take up to 24 h to approve.
  - Free-form messages work only within 24 h of the user writing first.

**Other parent-side notes**
- Connection extras, ranked by the research:
  1. Bedtime starters.
  2. A parent voice note that Nani delivers.
  3. A good-night line at quiet hours.
  4. The child's roar replayed to the parent.
- Onboarding (Option): do the voice clone before the demo. Keep "Hear Nani say Aarav's name" as the emotional moment.
- Realtime free-plan limits are 200 concurrent connections and 100 messages per second, which is plenty.

### Switching the brain to Claude (Later)
- Model `claude-haiku-5-5`. Thinking is adaptive and on by default, which is the main latency risk: the research cites 5.8 s to the first answer token at low effort with thinking on. Use low effort with thinking off, then measure the first token on 20 real turns (**Verify**).
- Prompt caching:
  - A stable prefix with `cache_control`: the persona block, then the child-files block. Per-turn state goes last.
  - The minimum cacheable prompt is 512 tokens.
  - Warm the cache with a 1-token call at session start.
- Call the native Messages API. Anthropic's OpenAI-compatible endpoint drops prompt caching.
- Re-run the latency test after the switch, because Kimi numbers do not carry over. The Anthropic credit fix is open in OPEN.md.
- Indian languages: ElevenLabs v4 covers Hindi (`language_code=hi`); pre-generate Hindi stories with `eleven_v4`. Sarvam translation wraps around this on the buildathon day.

### The wall: home base, as software (Core)
- The /home-base page runs full screen in a browser on a projector or TV.
- Fallback: a laptop running Chrome with `--kiosk --autoplay-policy=no-user-gesture-required`, connected to the projector or a TV over HDMI.
- Preload every clip at page load. If unmuted `play()` is rejected, play the video muted and let the child's page make the animal sound.
- The projector needs a dark room: ask for a dim corner and keep the image small, 60 to 80 cm.

### Fallbacks (Option)
- **ElevenAgents voice fallback:** an agent with Nani's clone on `eleven_v4_turbo`, turn eagerness set to Eager, and a Custom LLM pointing at our brain endpoint (OpenAI-compatible SSE).
  - It has no manual end of turn. Send our own Scribe transcript as a `user_message` and stop forwarding mic audio.
  - It costs about $0.08 per minute.
- **Last resort:** a recorded 60-second video of a good run.

### Cut
- The five-agent team, its Guardian classifier and its full memory vault: bi-temporal knowledge graph, Leitner and BKT mastery, pgvector, job queue, pg_cron.
- Fly.io and region probes, Bedrock, LiveKit, Pipecat and WebRTC.
- Speech-to-speech models: they cannot pair our brain with Nani's voice.
- OpenClaw or any claw runtime, and memory frameworks such as Letta, Zep and Mem0.
- Security hardening, auth and RLS, consent and compliance work, SMS, web push, a native app.
- Sarvam, until the buildathon day.

### Demo beats suggested by the research
1. Name, Place, Animal, Thing with a detour: place, animal, sound, wall clip, child imitates. The map grows live on the parent's phone, and the latency meter runs in the wall corner.
2. The session opens with "Yesterday you..." (demo-level memory).
3. The parent types guidance on the phone and rule cards appear. They tap Save, Nani confirms aloud, and the next turn reflects the change.
4. The child says something worrying ("I'm scared of the dark"). Nani comforts them, and a soft alert reaches the parent with a suggested response.
5. The session ends and Tonight appears with 3 bedtime starters. Optional: Ask with evidence chips, and the "What Nani knows" diff.

## Office hours, 29 Nov 2026: what the scouts found

Two scouts on 28 and 29 Nov 2026; the full tables, with sources and confidence, are in problem.md and docs/LOOKUPS.md. The findings that changed decisions:

- **Flow pastes the whole dictation in one clipboard paste** into the field that has focus, so the page can send the moment it lands (DECISIONS 33). Whether Chrome reports it as a paste is untested (OPEN 22).
- **Flow's Auto Cleanup can be set to None,** which keeps what the speaker said (DECISIONS 34). Whether recognition still snaps a mispronounced word to the right one is not stated.
- **Hinglish is its own language option,** picked by hand, Hindi in Roman letters; Flow records one language per dictation and calls mixed speech less reliable (OPEN 25).
- **Hands-free binds to Caps Lock alone** or to a spare mouse button, so the child's one key needs no extra hardware (OPEN 24).
- **"Press Enter" is an experimental, paid voice command** that needs a trigger phrase, so the page does the sending (DECISIONS 33).
- **Notetaker is a meeting notetaker** whose export is a Markdown copy (DECISIONS 36).
- **The closest prior art is Appu** (Rocket Learning with Google.org): voice-first, Hindi first, ages 3 to 6. Ours: English as the target with Hindi as the bridge, ages 5 to 8, parents in a chat, a shared wall (DECISIONS 42).
- **Pain evidence, stated exactly:** ASER 2024 measures foundational reading (27.1% of Class 3 children read a Class 2 text; the language is not stated), not English; NEP 2020 keeps the home language "until at least Grade 5". No study measures speech recognition on Indian children aged 5 to 8 (DECISIONS 43, 48).

## Scout, 30 Nov 2026: the ASER children's speech data and local Whisper on this Mac

Checked on 30 Nov 2026, 01:30 to 01:55 IST, read-only. Sources are the GitHub API and raw files of the ASER repo, the Hugging Face API and model cards, and local runs on this Mac. Nothing was committed apart from this section. The downloads were 240 sample zips (35 MB) and two model files (488 MB and 967 MB), all in the session scratchpad; the models are deleted.

### The ASER dataset (github.com/PrathamOrg/ASER-Dataset)

- **What it is.** Pratham's ICASSP 2020 dataset. 5,301 children, 81,330 clips and 123.5 hours, recorded in 2019 with an Android app during the ASER reading test. The README says ages 6 to 14 and lists Hindi, Marathi and English. The last push was 13 May 2020, and the repo has 15 stars. Sources: the repo README; the clip and hour totals are summed from the repo's `Complete Vocabulary.xlsx`, and they match the paper.
- **How it is stored.** `Data/` holds three folders: `Hindi RJ` (1,863 zips, 288 MB), `Hindi UP` (2,096 zips, 277 MB) and `Marathi MH` (1,342 zips, 207 MB). Each child is one zip, 160 KB on average, holding every clip that child recorded and one `summary<id>.json`. The repo is 849 MB in all. Its largest file is a 28 MB PDF in `Sample Sets/`.
- **Not in Git LFS.** `.gitattributes` says `.zip filter=lfs`, but without a `*`, so it matches no file. The zips are plain git blobs. All 242 fetched one at a time from `raw.githubusercontent.com/PrathamOrg/ASER-Dataset/master/Data/<folder>/<id>.zip` without error, so the LFS bandwidth risk does not apply.
- **The audio format.** The clips are named `.mp3`, but they are AMR-WB in a 3GPP container: 16 kHz, mono, about 15 kbps. Convert them first: `ffmpeg -i X.mp3 -ar 16000 -ac 1 -c:a pcm_s16le X.wav`. Source: `ffprobe` and `file` on the downloaded clips.
- **The labels.** Each item in `sequenceList` has five fields:
  - `que_id`, in the form language_set_level_count, for example `HI_S1_W_0`. The English levels are `CL` (capital letter), `SL` (small letter), `W` (word) and `S` (sentence). The native levels are `L`, `WD`, `P` and `ST`.
  - `que_text`, the text the child was asked to read.
  - `isCorrect`, the examiner's verdict.
  - `noOfMistakes`. For letters and words this is the total for the whole section, and `200` appears as a placeholder.
  - `recordingName`.

  The summary also carries `ageGroup`, `studClass`, `nativeProficiency`, `englishProficiency`, `deviceID` and `date`.
- **There are no transcripts of what the child said.** A clip marked correct can use `que_text` as its reference. A clip marked misread has no ground truth. `Baseline Solution/english.csv` (5,319 rows) covers English sentences only, and its `Transcript` column is Google en-IN speech output, not a human transcript.
- **The English prompts.** 24 capital letters, 23 small letters, 28 three-letter words (sun, cat, man, red, fan, cow…) and 22 short sentences.

  | Item type | Clips | Hours | Average clip |
  | --- | --- | --- | --- |
  | Capital letters | 22,186 | 14.1 | 2.3 s |
  | Small letters | 17,941 | 10.3 | 2.1 s |
  | Words | 14,611 | 13.0 | 3.2 s |
  | Sentences | 6,224 | 9.8 | 5.7 s |
  | **All English** | **60,962** | **47.3** | |

  Hindi letters are 5,667 clips (4.9 h) and Hindi words are 4,669 clips (5.7 h). Source: `Complete Vocabulary.xlsx`.
- **No English-only subset can be downloaded on its own.** Every child's zip mixes all levels, so you fetch whole zips and keep the `CL`, `SL` and `W` clips. In a random sample of 240 of the 5,301 zips (seed 7, 35 MB):
  - 230 of the 240 children have English clips.
  - English letters and words add up to about 10 clips and 52 KB of audio per child.
  - The examiners marked these clips misread: capital letters 12%, small letters 8%, words 25%, sentences 23%.
- **For our ages, filter on `studClass` 1 to 3, not on `ageGroup`.** The `ageGroup` buckets include "less than 5 years" and "15-18years", which contradicts the README. In the sample, classes 1 to 3 are 82 of 240 children, about 34%. Their ages: 45 are 7-10, 26 are 5-7, 6 are under 5 and 5 are 10-12. Extrapolated, and not measured: about 1,800 children, about 260 MB of zips and about 16,000 English letter and word clips.
- **License.** CC BY-NC-SA 4.0, stated in the README only. There is no LICENSE file, which is why GitHub shows no license. It allows non-commercial use with credit, and anything shared that is built from it must carry the same license. This repo is public and MIT, and these are children's voices with device IDs in the JSON. So the audio and any clips cut from it stay outside git and off Vercel, under `out/` or a folder outside the repo. Use it for local evaluation only.
- **A related dataset.** Pratham's ReadNet on Hugging Face (`PrathamOrgAI/ReadNet`) has about 87 hours of Hindi and Marathi with human transcripts, children aged 5 to 16, CC BY-NC 4.0, as wav URLs. It has no English. Source: the dataset card, read 30 Nov 2026.

### This Mac

An Apple M4 with 10 cores, 24 GB of unified memory, Metal 3 and macOS 15.7.3. Already installed: whisper.cpp 1.9.4 from Homebrew (1.9.5 is out), ffmpeg, and uv 0.13.1 with Python 3.12. The uv cache also holds torch 2.14.1 and transformers 5.18.0.

**Disk is the binding limit, not memory.** 20 to 22 GiB was free out of 460 GiB during the checks, which is at the CLAUDE.md floor of 20 GB. Every model below fits in memory.

### Whisper models: disk needed and whether they run

Download sizes per runtime. The full `openai/whisper-small` repo is 3.9 GB only because it ships four formats.

| Model | Format | Size | Run here on 30 Nov |
| --- | --- | --- | --- |
| whisper-small | whisper.cpp ggml fp16 | 488 MB | **Yes,** Metal |
| whisper-small | ggml q8_0 / q5_1 | 265 / 190 MB | Not run |
| whisper-small | MLX (`mlx-community/whisper-small-mlx`) | 481 MB | Not run |
| whisper-small | transformers safetensors fp32 | 967 MB | Not run; same architecture and size as Vaani small, which ran |
| whisper-large-v3-turbo | ggml fp16 / q8_0 / q5_0 | 1,625 / 874 / 574 MB | Not run |
| Vaani Hindi tiny | safetensors fp32 | 151 MB | Not run |
| Vaani Hindi small | safetensors fp32 | 967 MB | **Yes,** MPS |
| Vaani Hindi medium | safetensors fp32 | 3,056 MB | Not run: over the 1 GB cap |
| Vaani Hindi large-v3 | safetensors fp32, two shards | 6,174 MB | Not run: over the cap and the disk floor |
| Vaani FastConformer Hindi | NeMo `.nemo`, gated (accept the terms) | 1,754 MB | Not run: over the cap |

About the Vaani Hindi Whisper models (Hugging Face, `ARTPARK-IISc/whisper-{tiny,small,medium,large-v3}-vaani-hindi`, read 30 Nov 2026):

- **Terms.** Apache-2.0 and not gated. They are fine-tuned on about 718 hours of Hindi from Vaani, IndicVoices, Fleurs, Common Voice and other sets.
- **Card word error rates.** On Kathbath: tiny 23.9, small 18.7, medium 14.3, large-v3 8.9. On Vaani: tiny 33.3, small 26.6, medium 25.5, large-v3 24.7.
- **Format.** Transformers only. There is no ggml build from ARTPARK, and the third-party conversions were skipped because their source is unknown.
- **Architecture.** Each config.json matches its OpenAI base: small has d_model 768, 12 layers and 80 mel bins; large-v3 has d_model 1280, 32 layers and 128 mel bins. The large-v3 card's `base_model: openai/whisper-small` tag is a metadata error.

**How the runs went, on 14 clips from two children (a class-7 child and a class-2 child). This is a spot check, not a benchmark:**

- **whisper-small, whisper.cpp 1.9.4 with Metal, `-l en`.**
  - Speed: 14 clips took 4.7 s, including loading the model, at 0.8 GB of memory.
  - Results: it got J, p, B and sun right. It heard A as "Hey", h as "Edge", M as "Amen", z as "Dad", cat as "Cut", and "Where is your house?" as "Where is your home?".
  - Spelled-out words: a child who spells before reading comes out as letters ("H.O.T.O.T.").
  - **A hallucination:** on a 14-second clip of "cow" with long pauses, it added "Go, go away honey… go away and die." That matters for a children's product.
  - A prompt that names the expected answers, which Nani knows because she asked, fixed A, cat and the Hindi word नानी (written "Nani"). The run gave one answer list to all 14 clips, not one target per clip. It also turned p into "B" because B was in the list: a snap, and a ready example for TN-02's headline metric.
- **Vaani Hindi small, transformers 5.18 and torch 2.14.1 on MPS fp16, Hindi.**
  - Speed: it loads in 1.2 s, takes about 0.2 s per short clip and 0.5 to 0.7 s for an 11 to 34 second paragraph, at 1.75 GB peak memory.
  - Hindi words: it got हीरा, नानी and पीला right. It wrote कैसा as कोसा, on a clip the examiner marked misread. A clean paragraph came out word for word, apart from one space.
  - English clips: it writes English letter names in Devanagari (ए, जे, एच, पी, बी, जेड, सन), which got 7 of the 13 English clips right, if scored that way. M came out as अनंद and cat as स्कैट.
  - Plain whisper-small in Hindi mode did worse on the same Hindi clips (विरा for हीरा, गुसा for कैसा, and several errors in the clean paragraph).
- **Cost of the runs.** The Vaani run added about 1.3 GB to the uv cache, because uv fetched a fresh torch build. That cache was left in place.

### What this changes for TN-02 (the brief says these findings win where they differ)

- **Download risk is low.** The audio is not in Git LFS, and the zips download one at a time from raw GitHub. The Hugging Face mirror and `Sample Sets/` fallbacks are not needed. (`Sample Sets/` holds two PDFs, Hindi and Marathi, and no audio.)
- **The layout is one zip per child, not one folder.** The zips sit in three region folders, and the clips need an ffmpeg step from AMR-WB to WAV.
- **Split on `studClass`, not on `ageGroup`.**
- **Letter scoring must also accept Devanagari letter names** (ए, बी, एम), because the Vaani model writes them that way. The script metric will show that.
- **The local OpenAI Whisper path is whisper.cpp,** already installed and running on Metal. whisper-small takes 488 MB. Large-v3-turbo takes 874 MB at q8_0 or 574 MB at q5_0, if the disk allows.
- **The snap rate needs care.** The sample's misread share is low for letters (8 to 12%) and higher for words and sentences (about 25%), so balancing the test set will cost most of the correct letter clips.
- **Disk.** The brief says about 8 GB was free at 01:00, with a 5 GB floor. This scout measured 20 to 22 GiB free between 01:30 and 01:55. CLAUDE.md's floor is 20 GB, and TN-02 adds "plus everything in CLAUDE.md". So TN-02 has about 2 GB of headroom under one rule and about 17 GB under the other. Its Coordinator picks one and logs the choice in DECISIONS. The 1.3 GB this scout added to the uv cache is the torch build that the Vaani run in TN-02 needs, so it was left in place.

Sources, all read 30 Nov 2026:
- The repo, https://github.com/PrathamOrg/ASER-Dataset, read through the GitHub API (README, tree, `.gitattributes`).
- The vocabulary sheet, https://raw.githubusercontent.com/PrathamOrg/ASER-Dataset/master/Complete%20Vocabulary.xlsx
- The English sentences file, https://raw.githubusercontent.com/PrathamOrg/ASER-Dataset/master/Baseline%20Solution/english.csv
- The paper, https://arxiv.org/abs/1912.04381. Only its abstract was seen, through a search result, and the paper itself was not opened.
- https://huggingface.co/datasets/PrathamOrgAI/ReadNet
- https://huggingface.co/openai/whisper-small
- https://huggingface.co/ggerganov/whisper.cpp
- https://huggingface.co/mlx-community/whisper-small-mlx
- https://huggingface.co/ARTPARK-IISc/whisper-tiny-vaani-hindi
- https://huggingface.co/ARTPARK-IISc/whisper-small-vaani-hindi
- https://huggingface.co/ARTPARK-IISc/whisper-medium-vaani-hindi
- https://huggingface.co/ARTPARK-IISc/whisper-large-v3-vaani-hindi
- https://huggingface.co/ARTPARK-IISc/Vaani-FastConformer-Hindi
- The local runs: `whisper-cli` and a transformers script on 14 ASER clips, whose outputs are quoted above.
