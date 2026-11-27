# Guidance: how parents guide Nani

Parents guide Nani by talking to her agents in one group chat, the way bots work in a group. There are no settings, toggles, tabs or forms on the parent side: everything happens by saying it. The chat lives at `/` (and on the right half of `/stage`). Code: `apps/web/lib/agents/`, `apps/web/app/api/chat/route.ts`, `apps/web/components/chat/`. The routes, tables and channels are in `docs/CONTRACTS.md`.

## The members and their files

| Agent | Key | Owns | Picks up |
|---|---|---|---|
| 👵 Nani | `nani` | `persona.md` | Greetings and chit-chat; posts Aarav's big moments; offers calls |
| ⏰ Routine | `routine` | `heartbeat.md` | Anything with a time or a repeat: reminders, scheduled calls, daily jobs |
| 🏠 House rules | `rules` | `parent.md` | Rules, corrections, tone, language mix, things to avoid |
| 📚 Lessons | `lessons` | `planner.md` | Life news (family plans, events, mood) and what to teach next |
| 📔 Memory | `memory` | `brain.md` | Facts about Aarav; answers questions about him; the evening brief |

- Each agent is the only writer of its own file. `persona.md` never changes from the chat.
- Colours: Nani marigold, Routine blue, House rules green, Lessons purple, Memory pink.
- The files have fixed `##` sections. `heartbeat.md`: `## Jobs`. `parent.md`: `## Language`, `## Tone`, `## Examples to use`, `## Avoid`, `## From parents`. `planner.md`: `## What Nani teaches`, `## Play Time`, `## Today` (letter, theme, level, bridge words), `## Notes`. `brain.md`: `## About Aarav`, `## What he knows`, `## Learning now`, `## Last few days`, `## Notes from parents`.

## How the agents talk

Casual, warm and short: one or two lines, at most about 25 words, first person, plain words, at most one emoji. They say what they did and what happened with Aarav; never file names, versions or system words. They answer in the language the parent used (English, Hindi or a mix). A vague request gets a sensible default that the reply states ("a reminder with no start begins now"), not a question back. A reply opens with the substance, never "Done", "Got it" or "Noted" (the server also strips those). Only Nani speaks as the grandma; the others call her Nani.

| Parent says | Agent | Reply |
|---|---|---|
| Remind him to drink water now, and then every 2 hours | ⏰ Routine | Nani reminds him right now, and every 2 hours after that 💧 |
| Don't use real money in examples, use shells | 🏠 House rules | The rule, said plainly |
| I'm bringing mangoes for him tonight | 📚 Lessons, then 📔 Memory | Mangoes are today's play; the surprise stays secret 🤫 |
| What did he learn today? | 📔 Memory | Real moments from today, then one thing to ask him, with a 📈 card |
| Call him at 7, Papa wants to say hi | ⏰ Routine | At 7 Nani says "Papa ka call!" and the call opens here 📞 |
| Hi everyone | 👵 Nani | A warm hello, with one real moment if there is one |

## The chat screen

- Header "Aarav's Nani" with the avatars; an agent's avatar shows a typing pill while it works (from the `working` broadcast). Tapping an avatar opens that agent's profile: what it does, example requests, and every version of its file (copy from `content/agents.json`).
- The parent's messages on the right; agents on the left with avatar, name and colour. Nani's messages have ▶ to hear them in her voice (`/api/say`).
- The input is a text box and a hold-to-record mic (slide off to cancel). A voice note is stored and transcribed by `/api/transcribe`, shows as an audio bubble with its words, and goes to the sorter as text.
- "Try saying" chips sit above the input on phones; on wide screens the idea bubbles float beside the chat. Both use the lines in `content/demo.config.json`; tapping one posts it as its parent.
- First visit on a device: Nani asks "Who's this? Mumma, Papa, or someone else?" The answer is the sender name on that device (`localStorage` key `tg_sender`); it is never sent to the sorter.
- Under any reply that changed a file, a small "what changed" link opens a sheet for judges: the friendly file name, the new lines highlighted and removed lines struck through, who changed it and when, and the version list.
- A 📈 button opens the progress report. Messages and file changes arrive by Supabase Realtime, so two phones on the chat see the same thing.

## The sorter: `POST /api/chat`

One streamed brain call (JSON mode) gets the new message and its sender, the five current files (each agent's editable sections listed), the last 10 chat messages, today's turns and the demo clock to the second. It returns `{"bots": [...], "actions": [{bot, kind, edit, reply}]}`, where `kind` is `task`, `rule`, `news`, `question` or `chat`, and `edit` is `{section, add?, remove?, newSection?}` or `null`. Each action is handled as soon as its JSON object closes, so the first agent can answer while the brain is still writing the next. Two tries; with Claude primary, the second runs on Kimi. If both fail, Nani posts "Sorry, say that again?".

Routing:
- A time or a repeat: Routine adds a job line (format in `docs/CONTRACTS.md`). "Stop the water reminder" removes that line. "Now", "in 2 minutes" and "at 7" become exact times from the demo clock; a clock time with no day is today if still ahead, else tomorrow; "at 7" means 19:00.
- A rule, correction, tone, language or something to avoid: House rules adds a dated line under `## From parents` (`- 17 Nov · Mumma: speak a bit more Hindi with him`), or makes no edit and says it is already in place.
- Life news: Lessons updates `## Today` and Memory adds a dated line under `## Notes from parents`; both reply, Lessons first. A request to teach something goes to Lessons only.
- A question about Aarav: Memory answers, no edit. Greetings and the rest: Nani, no edit.
- One message can lead to several actions, each agent at most once. A surprise stays secret unless the parent says "tell him": Lessons writes it into `## Today` so Nani knows, and Memory marks it secret.

## Edits and versions

- An edit is checked (`guardEdit`): Nani never edits; an agent edits only its own file; the section must be one of that file's existing `##` headings; the body may not carry other headings; `heartbeat.md` keeps only valid job lines. `add` lines go at the end of the section (a line already there is not added twice); `remove` lines match exactly, else one unambiguous partial match.
- Every write stores the full new content as a new version (`agent_files`, version + 1) with `changed_by` set to the agent and `change_note` set to the parent's words ("Mumma: remind him to drink water every 2 hours", cut at 120 characters). An edit that changes nothing writes nothing. The latest version is re-read just before the write and retried on a clash (up to 4 times), so two quick edits to one file never overwrite each other. Edits to the same file run one after another; different files run in parallel.
- Replies are posted in order, each after its own edit lands, 0.8 to 1.6 s apart. A reply that changed its file carries `{file, fromVersion, toVersion, changedLines, removedLines?}`.

## How a change reaches Nani's next turn

- Every child turn reads the latest version of all five files; nothing is cached between turns. `turns.file_versions` records the versions each turn used.
- The turn prompt carries "Changes since Aarav's last turn": the parent changes (grouped by the message that caused them) whose file versions are newer than the previous talk turn used, in the parent's own words, plus up to 3 earlier ones not yet seen in play (within 5 talk turns, never Routine-only ones), and a short "follow these now" block. A change Routine made is listed as "Routine will do it on time", so Nani does not act on it herself. Parents' guidance and today's plan come before Nani's habits.
- If a change affects Aarav (a new rule, news, a routine), Nani may say so naturally on her next turn ("Aaj hum aam ke baare mein seekhenge!"). She never reveals a surprise.
- When Aarav's next words answer a reminder, the turn knows: the page sends the reminder as `lastEvent` once.

## Outcome notes: the agents report back

After a turn's response has closed, the server posts at most one note, in this order, so a note never slows Nani:
1. **A reminder was answered** (within 15 minutes): Routine quotes Aarav ("Reminded Aarav at 12. He said "Pee liya abhi!" 💧"). No brain call.
2. **A change was put into practice**: one small JSON brain call decides whether this turn clearly followed a pending parent change. If so, the agent that owns that change posts one casual line (at most 16 words) naming the real moment. Each change is reported once (`meta.forVersions`).
3. **A big moment**: Nani's own `[[note nani: …]]` or `[[note memory: …]]` hint, at most one per 5 talk turns, never on a song turn.

System events post on their own: Routine says what it did when a job fires ("Reminded Aarav: …", "Said good night to Aarav 🌙", "Calling Mumma now 📞", "Played the song for Aarav 🎵"); Nani posts "Sang 'Ek Do Teen' with Aarav 🎵" after a turn with the song; calls post their own lines.

## Memory: answers, the brief and the report

- **Answers.** A question to Memory gets one brain call grounded in today's turns (with their cues), Nani's notes and `brain.md`: at most 30 words, a real moment or two, one thing to ask him. If the brain takes more than 7 s the sorter's own reply stands. "What should I talk to him about?" gets the moments plus "Ask him at bedtime:" and three numbered questions, falling back to the report's plain lines. Memory never invents a moment, never scores or compares him with other children, and never gives minutes or ratings.
- **The evening brief.** `POST /api/brief`, fired by the `brief` job (seed: daily at 19:00) or the presenter. One brain call over today's turns, notes and `brain.md` returns three short lines about today, three bedtime starters and a two-sentence summary. Memory posts "Evening! Here's Aarav's day with Nani 🌙", the three lines and "Ask him at bedtime:" with the starters, and logs the summary as one dated line under `## Last few days` (a second brief the same day replaces the first). A day with no turns gets a gentle quiet-evening line and logs nothing. Today's progress row is refreshed afterwards.
- **The progress report** (📈, `GET /api/progress?view=`): Today, This week (7 days), This month (30 days), All time. It shows three plain lines, the words he met (English, Hindi, emoji, his own quote), letters, how far he counts, moments in the four areas (language, numbers, feelings, culture) as a shape and never a score, a calendar of play, feelings with what helped, tricky spots with a tip, routine (water asked and done, calls, stories), best moments and conversation starters. Today is built from the day's turns, cues and notes, with one brain call (about 6.5 s, plain fallback) for the lines, feelings and starters, cached in `progress_days` for 60 s. Earlier days are the sample history in `content/progress-seed.json` (honest note: they are sample history).

## Calls

A call to a parent starts only after the child's clear yes. Nani offers in words first ("Mumma ko dikhaoge?") and uses `[[call mumma]]` only after he says yes; the server drops the cue unless his words were a yes, and the toy rings once her reply has finished playing. A Routine `call` job plays `line_call_mumma` or `line_call_papa`, then rings. Either way `/api/call` posts Nani's call bubble ("📞 Aarav wants to show you something!") with Join; Join opens a sheet with a hold-to-talk button, the toy's clips play as they arrive, and either side can End. It is a walkie-talkie: clips are short 16 kHz WAV files stored in the `audio` bucket and announced on `toy:aarav`. The call ends on End, or when the toy or the parent's panel sees 2 minutes with no clip, and Nani posts "Call with Mumma ended ❤️".

## Principles

Reminders are always set by a parent, never unprompted. Parents have no settings: all guidance is the chat. The agents never mention files. Nani keeps no secrets from Mumma and Papa, comforts a sad or scared child first, then suggests telling a parent.
