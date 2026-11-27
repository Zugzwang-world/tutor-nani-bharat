# Tutor Nani Bharat

**with Nani 👵**

> A grandma who teaches the way grandmas do, for every child.
> A group chat that lets parents guide, not control.

Nani is an AI grandma who teaches Indian children aged 5 to 8 English through their home language, Hindi mixed with English, by voice and play. Parents guide her through a group chat with her AI agents, not through settings. Built for Build for Bharat, Round 2 (Scaler × Wispr Flow), theme: Inclusive education.

**[Live stage](https://tutor-nani-bharat.vercel.app/stage)** · **[Parents' chat](https://tutor-nani-bharat.vercel.app/)** · **[Tech pitch](https://tutor-nani-bharat.vercel.app/pitch.html)**

![The stage: Nani and the wall on the left; the parents' group chat, the five agent files and the jobs board on the right](docs/assets/stage.png)

## Why

> My grandmother taught Marathi and mathematics for 50 years.

Tutor Nani Bharat brings her way of teaching to every child: in the language of home, through play, in a grandma's voice. And it keeps the family in the loop, so every lesson leads back to Mumma and Papa.

- Ages 5 to 8 learn by listening, and the move from the home language to English happens then.
- A phone is the wrong teacher at that age, and good play school is out of reach for most families.
- Parents can't guide a child's AI in real time, and presets can't keep up with a child who changes every day.

> AI already teaches IQ. We build EQ: every lesson becomes a reason to run to Mumma and Papa. Parents guide; they don't control.

## What it does

**1. Nani, the voice agent.** Aarav taps and talks. Nani hears him, thinks, and answers in a grandma's voice: Hindi first, English next, two short sentences and a question, playing the game inside whatever he says. "Raat ko Papa aayenge" → "Raat ko aasmaan mein aur kaun aata hai?" → "Chand!" → "Chand ko English mein Moon kehte hain. M for Moon!"

**2. The wall.** A projector or TV shows what Nani talks about: a moon, a lion, the letter tiles for _OON, counting in two languages, a cheer when he gets it.

**3. The heart: the parents' group chat.** Mumma and Papa write in plain words, whenever they like. Four AI agents listen: ⏰ **Routine**, 🏠 **House rules**, 📚 **Lessons** and 📔 **Memory**. Each owns one of Nani's files and applies the change live; Nani follows it on her very next turn, and the agent reports back in the chat. A 📈 progress report shows today, this week, this month and all time.

> Parents say it → the agent writes it in its file → Nani does it, and reports back in the chat.

| Moment | What happens | How it brings the family closer |
|---|---|---|
| **Chand → Moon** | "Nani, raat ko Papa aayenge!" becomes a game about the night sky, then M for Moon on the wall. | The English word grows out of his own Hindi word, and out of waiting for Papa. |
| **Mumma's water reminder** | From work, Mumma writes "Remind him to drink water now, and then every 2 hours". ⏰ Routine adds the job; Nani reminds him at once and again two hours later, and Routine posts his answer 💧. | Mumma's care reaches him in Nani's voice, and she hears back that he drank. |
| **Counting in Hindi and English** | Mumma: "When you count, count in Hindi and English both." 🏠 House rules adds the line. "Ek, one! Do, two! Teen, three!" | The home language stays next to English, by the family's own rule. |
| **Papa's mangoes → M for Mango** | Papa writes "I'm bringing mangoes for him tonight". 📚 Lessons changes today's plan and 📔 Memory notes it; Nani moves to M se Mango and keeps the surprise. | Papa's gift tonight becomes today's lesson. |
| **The roar for Mumma** | Aarav roars like the lion on the wall. "Mumma ko roar sunana hai!" After his "Haan!", a call opens in the chat and Mumma joins to hear it. | A lesson becomes a reason to run to Mumma. |
| **"What should I talk to him about?"** | On his way home, Papa asks. 📔 Memory answers with today's real moments and three bedtime questions, plus a 📈 progress card. | Papa walks in knowing what to ask him. |

The full stage script, step by step: [docs/thinking-partner/DEMO.md](docs/thinking-partner/DEMO.md).

## How it works

```mermaid
flowchart LR
  kid["🧒 Aarav taps and talks"] -->|"speech"| stt["ElevenLabs Scribe<br/>speech to text"]
  stt -->|"his words"| brain["Claude Haiku 5.5<br/>thinking off · low effort<br/>Kimi k2.6 as the backup on each call"]
  brain -->|"sentences"| tts["ElevenLabs Eleven v4 Turbo<br/>Nani's voice"]
  tts -->|"audio, sentence by sentence"| kid
  brain -->|"markers: show, spell, sound"| rt["Supabase Realtime<br/>child, wall and chat channels"]
  rt -->|"cues"| wall["🖼️ The wall"]

  parents["👩 Mumma and 👨 Papa<br/>parents' group chat"] -->|"a message"| sorter["Sorter<br/>one fast brain call"]
  sorter --> agents["⏰ Routine · 🏠 House rules<br/>📚 Lessons · 📔 Memory"]
  agents -->|"each edits only its own file"| files[("Agent files in Supabase<br/>persona · brain · planner · heartbeat · parent<br/>every version kept")]
  agents -->|"replies"| rt
  rt -->|"live chat"| parents
  files -->|"read on Nani's next turn"| brain
```

A child turn is one request, `POST /api/turn`, with his audio or his words as text, answered as a stream of sentences, each with its wall cue ([docs/CONTRACTS.md](docs/CONTRACTS.md), "the child turn contract"). Nani steers the wall with small markers in her reply, like `[[show 🌙 Moon]]` or `[[spell MOON 1 M S T]]`.

**The agent files.** One agent per child, five files, each change stored as a new version.

| File | What it holds | Who writes it |
|---|---|---|
| `persona.md` | Nani's ways: how she talks, the wall, kind rules, and that she is an AI Nani | Set at the start; no agent edits it |
| `heartbeat.md` | Reminders, calls, bedtime and the evening brief, one job per line | ⏰ Routine |
| `parent.md` | House rules: language, tone, examples and what to avoid | 🏠 House rules |
| `planner.md` | Today's plan: the letter of the day, the theme and the play-time steps | 📚 Lessons |
| `brain.md` | Aarav's memory: what he knows, what he loves and what happened lately | 📔 Memory |

**Coming next: Wispr Flow as Nani's ears.** The child presses one key bound to Flow's hands-free shortcut, Flow types his words into Nani's line box, and the app sends them as text, the path the stage's typed-line box already uses. Parents dictate into the group chat with Flow too.

## Run it yourself

### With Docker, no keys (one command)

```bash
docker compose up --build
```

Open http://localhost:3000. With no `.env` the app runs from the seed in memory (`content/seed.json`): every page renders, live updates between pages still work, and each feature that needs a key (Nani's voice and hearing, the brain) says "key not set" where you use it. Try `/`, `/stage`, `/toy`, `/home-base`, `/presenter` and `/pitch.html`. More in [README.docker.md](README.docker.md).

### With Docker and your own keys

```bash
cp .env.example .env
```

Fill in `.env` (Supabase, ElevenLabs, Anthropic, and Kimi as the backup), apply [`supabase/migrations`](supabase/migrations) to your Supabase project, then run `docker compose up --build` again and seed it once:

```bash
curl -X POST http://localhost:3000/api/reset
```

### Without Docker

```bash
pnpm install
pnpm dev
```

pnpm `10.33.2`, Node 24 or later. Keys go in `apps/web/.env.local` (copy `.env.example` there); without them the app runs in the same no-keys mode.

## Stack

| Layer | What | Version or model id |
|---|---|---|
| Web app | Next.js, React, Tailwind CSS | `16.4.6`, `19.3.0`, `4.3.3` |
| Data and live updates | Supabase (Postgres and Realtime), supabase-js | `^2.119.0` |
| Hearing | ElevenLabs Scribe | `scribe_v3` |
| Nani's voice | ElevenLabs Eleven v4 Turbo (live), Eleven v4 (pre-made lines) | `eleven_v4_turbo`, `eleven_v4` |
| Sounds and music | ElevenLabs sound effects, music | `eleven_text_to_sound_v3`, `music_v2_5` |
| Brain | Claude Haiku 5.5, through @anthropic-ai/sdk | `claude-haiku-5-5` |
| Backup brain | Kimi k2.6 | `kimi-k2.6` |
| Hosting | Vercel, functions in Mumbai | `bom1`, Node 26 |
| Packages | pnpm workspace | `10.33.2` |

Checked on the web on 28 Nov 2026: [docs/LOOKUPS.md](docs/LOOKUPS.md).

## Measured

On **28 November 2026**, on the production URL, through the self-test (`scripts/selftest/selftest.py script --runs 2`; the source of these numbers is [docs/SELFTEST.md](docs/SELFTEST.md)):

| Check | Result |
|---|---|
| Stage script, steps 1 to 15 | **15 of 15**, on both runs |
| Median time to Nani's first sentence | **2.46 s** (22 voice turns) |
| Turns that fell back to Kimi | **0 of 22** |

These are the latest run, on the code that is live. The run before it, an hour earlier, gave 1.97 s with 1 of 22 turns on Kimi (the first turn after a reset).

## Honest notes

- Nani's voice is an ElevenLabs library voice ("Dulari Didi") standing in for the family's own grandma, whose voice is not cloned yet.
- In the vision Nani lives in a soft toy and the wall is a projector or TV that belongs to it. This build has no hardware: the child's side runs in the browser (`/toy`, `/home-base`, and both together on `/stage`).
- The earlier weeks in the progress report are sample history; today is live.

## Built with Claude Code

The founder runs the build by voice through one Claude Code Coordinator, with builder, expert, reviewer, verifier and scout agents ([CLAUDE.md](CLAUDE.md), [.claude/](.claude/)). Every decision is in [docs/thinking-partner/DECISIONS.md](docs/thinking-partner/DECISIONS.md), one line each with its reason; the docs index is [docs/README.md](docs/README.md).

## Repo map

| Folder | What's there |
|---|---|
| [`apps/web`](apps/web) | The Next.js app: the parents' chat (`/`), the stage (`/stage`), the child's talk page (`/toy`), the wall (`/home-base`), the presenter page (`/presenter`) and the API routes. Shared code in `apps/web/lib`; the tech pitch is `apps/web/public/pitch.html`. |
| [`content`](content) | All demo content: settings, models and voice (`demo.config.json`), the seed files and chat (`seed.json`), the sample progress history, the pre-made audio list and the agent profiles. |
| [`agent/templates`](agent/templates) | One-line first sketches of the five files; the live versions come from `content/seed.json`. |
| [`supabase`](supabase) | The baseline migration (five tables, the public `audio` bucket, Realtime) and the project config. |
| [`scripts`](scripts) | `audio/` makes the pre-made audio, `progress/` writes the sample history, `selftest/` runs the stage script against a live URL; `deck/` and `video/` build the submission deck and video. |
| [`docs`](docs) | How it works ([spec/](docs/spec/)), the contracts, checked facts, the pitch brief, self-test results, and the thinking partner's notes. |
| [`.claude`](.claude) | The Claude Code setup: the expert agent, commands and settings. |

## License

[MIT](LICENSE)
