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
