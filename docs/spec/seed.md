# Seed and content

Everything the demo says or starts from lives in `content/`; code reads it and never hard-codes it. This file lists what is in each file and what `/api/reset` restores. Formats and tables are in `docs/CONTRACTS.md`.

## `content/demo.config.json`

- **The child and the family:** `childName` "Aarav", `childId` "aarav", `age` 5, `grandmaName` "Nani", `parents` ["Mumma", "Papa"], `homeLanguage` "Hindi", `timezone` "Asia/Kolkata".
- **Nani's voice (`nani`):** `voiceId` is the library voice "Dulari Didi" (a stand-in; in the product the family's own grandma's voice would be cloned), `voiceModel` `eleven_v4_turbo` (live), `premadeModel` `eleven_v4` (pre-made lines), `languageCode` "hi", `outputFormat` `mp3_44100_64`. `testVoices` lists three other voices (adult female, adult male, a child) that the self-test speaks the child's lines with.
- **The brain (`brain`):** `provider` is committed as `kimi`; `providers.kimi` is `kimi-k2.6` at `https://api.moonshot.ai/v1` (key env `KIMI_API_KEY`, thinking off); `providers.anthropic` is `claude-haiku-5-5` (key env `ANTHROPIC_API_KEY`, thinking off, effort `low`). The env var `BRAIN_PROVIDER` (`claude` or `kimi`) overrides `provider` at run time: production sets `claude`, so a rollback is an env change plus a deploy. With Claude live, Kimi is the backup on each call.
- **`bubbles`:** the 14 idea bubbles, each `{id, parent, situation, line, agents, scene, step?, image?}`. A bubble posts its `line` as its `parent`; `step` marks the four that belong to the stage script (the 15-step run in the self-test).

| id | Parent | Line | Agents |
|---|---|---|---|
| `water` (step 6) | Mumma | Remind him to drink water now, and then every 2 hours | Routine |
| `count-both` (9) | Mumma | When you count, count in Hindi and English both | House rules |
| `mangoes` (11) | Papa | I'm bringing mangoes for him tonight | Lessons, Memory |
| `talk-about` (14) | Papa | Coming home soon. What should I talk to him about? | Memory |
| `call-hi` | Papa | Call him in 2 minutes, I want to say hi | Routine |
| `story-time` | Mumma | Every night at 8:30, story time | Routine |
| `no-scary` | Mumma | No scary animals at bedtime | House rules |
| `more-hindi` | Papa | Speak a bit more Hindi with him | House rules |
| `cars` | Mumma | He's crazy about cars this week | Lessons, Memory |
| `sad-gentle` | Mumma | He's a bit sad today, be extra gentle | Lessons, Memory, House rules |
| `learn-today` | Papa | What did he learn today? | Memory |
| `week` | Mumma | How was his week? | Memory |
| `water-check` | Papa | Did he drink water today? | Memory |
| `rainbow` | Mumma | Teach him the colours of the rainbow | Lessons |

## `content/seed.json`

`{childId, asOf, files, chat}`. `asOf` is "2026-11-17": the day the seed was written for, when its newest moments were "yesterday".

**`files`** holds six rows: the five agent files at version 1 (`changed_by` "seed", written 14 Nov) and `parent` version 2.
- **`persona.md` (Nani).** Who she is: Aarav's grandmother (his Mumma's mother) living in his soft toy, an AI Nani who says so. Sections: *How I talk* (Hindi mixed with English; Hindi is the bridge, English the goal; one or two short sentences then one simple question; praise effort, "Almost!" with a hint; use his name), *How I play* (greet him by name with one line about his last day from `brain.md`; make one warm hop from whatever he says to today's letter through a bridge word, never forced; any question gets a short true answer first; scary or rude topics get a gentle turn back to play), *My rules* (say she is an AI Nani; keep no secrets from Mumma and Papa and comfort a sad or scared child first; parents' guidance and today's plan come before her habits; never reveal a surprise; send him back to his family at bye), *Showing things on the wall* (the markers), *Telling the parents* (when to add a `[[note …]]`), and *Examples*.
- **`planner.md` (Lessons).** *What Nani teaches* (language, numbers and thinking, feelings and manners, songs and culture), *Play Time* (seven steps from hello to back to the family), *Today*: Letter M, theme animals and fruits, level simple, and Bridge words: Moon (chand), Mango (aam), Monkey (bandar), Milk (doodh), Mouse (chooha), Mountain (pahaad), Mirror (sheesha), Market (bazaar), Music (gaana), Mummy. The bridge words also go to speech-to-text as keyterms. *Notes* starts empty.
- **`brain.md` (Memory).** *About Aarav* (age 5, lives with Mumma and Papa, Hindi at home, loves lions, cars and colouring, best friend Riya, says "sher" and "aam"), *What he knows* (counts to 5, letters A to L, lion, cow, cat, dog, red, blue, yellow), *Learning now* (M to Z, counting to 10), *Last few days* (14 Nov L for Lion and a roar sent to Mumma; 15 Nov K for Kangaroo and a pretend ladoo shared with Riya; 16 Nov colours and "Thank you, Nani!"), and *Notes from parents*, empty.
- **`heartbeat.md` (Routine).** Two daily jobs: `daily at 19:00 | brief | Evening brief for Mumma and Papa | set by Nani` and `daily at 20:30 | say | Good night, Aarav! Kal phir khelenge. | set by Nani`.
- **`parent.md` (House rules).** *Language* (Hindi at home, English words), *Tone* (warm and playful, gentle when wrong), *Examples to use* (everyday Indian things), *Avoid* (scary stories or animals at bedtime), *From parents*. Version 1 leaves *From parents* empty; version 2 (16 Nov 09:30, by `rules`, note "Papa: cheer him every time he says thank you") adds `- 16 Nov · Papa: cheer him every time he says thank you`, so the seed chat's "what changed" link works.

**`chat`** is seven messages, oldest first (India time): 15 Nov 19:00 Memory (K for Kangaroo, the ladoo, "ask him how a kangaroo moves"); 15 Nov 19:04 Mumma ("he's been jumping around the house"); 16 Nov 09:30 Papa ("Can you get him to say thank you more often?"); 16 Nov 09:30 House rules (the cheer rule, meta `parent` v1 to v2 with the changed line); 16 Nov 19:00 Memory (colours day, "ask him what colour a banana is"); 16 Nov 19:02 Mumma ("So sweet ❤️"); 16 Nov 20:30 Routine ("Said good night to Aarav 🌙").

## `content/progress-seed.json`

`{childId, asOf, days}`: sample history for the progress report, 36 play days between 24 Sep and 16 Nov 2026 (a day with no row is a quiet day). Each day is a `ProgressDayData`: words, letters, counting, areas, moods, tricky spots, routine, highlights, starters and a three-line `summary`. `scripts/progress/seed.mjs` writes it deterministically (a seeded generator, no clock, no brain calls) so it agrees with `brain.md`: letters A to L, counts to 5, 14 Nov the roar for Mumma, 15 Nov the ladoo for Riya, 16 Nov colours and "Thank you, Nani!". With `--upsert` it also writes the rows into `progress_days`. These earlier weeks are sample history, and the report says so ("Days before today are sample history for the demo").

## `content/agents.json`

The text of the agent profiles that open when a parent taps an agent's avatar (`components/chat/profile/`). `steps` has the three-step line ("Parents say it", "I write it in my file", "Nani does it"). For each of the five agents: `oneLiner` (what it does, in its own voice), `flow` (`say`, `write`, `do`: a parent's words, the line it writes, what Nani then does), `listen` (four things it listens for, each `{icon, title, text}`) and `examples` (three `{who, before, after}` cards).

## `content/audio.json` and `scripts/audio/sounds.json`

The pre-made audio manifest: 65 entries (33 fillers, 16 sound effects, 6 reactions, 4 fallbacks, 3 lines, the song, its snippet, the wait music), each `{id, file, kind, area?, text?, duration}` pointing into `apps/web/public/audio/`. `scripts/audio/sounds.json` is its source (the lines, the effect prompts, the song's style and lyrics, the model ids); `node scripts/audio/generate.mjs` makes what is missing and rewrites the manifest. Ids and what the page plays: `docs/CONTRACTS.md` and `docs/spec/nani.md`.

## `content/tour.json`

The guided tour's copy and step structure: the contract is in `docs/CONTRACTS.md` ("Sandbox and tour contracts"). The tour engine is not built.

## What `POST /api/reset` restores

For the child it deletes `turns`, `messages`, `agent_files` and `progress_days`, then inserts the seed files (version 1 of each, plus `parent` v2), the seed chat and the moved progress history, and sets `demo_state` to offset 0 with timings hidden (the clock is real time). Then it warms up the brain, the voice and the database and broadcasts `reset` so `/toy`, `/stage` and `/home-base` reload. Parents' later versions, chat, turns, jobs and today's progress are gone.

**Dates move.** The seed carries `asOf` (2026-11-17), and so does the progress seed. At every reset the shift is the number of whole days from `asOf` to the reset day in India time (`shiftDays` in the response), applied to every date in the seed: ISO dates and times ("2026-11-16", "2026-11-15T19:00:00+05:30"), day labels in the text ("14 Nov:", "16 Nov ·", `once on DD Mon`), the chat's `created_at`, and the progress days. So the seed always ends yesterday: Nani's "last day" in `brain.md` is "kal", and This week and This month look full. The logic is `lib/seed.ts` (`seedRows`, `shiftText`, `shiftDeep`). Reset wipes the shared chat and turns, so only the Coordinator calls it while others test.
