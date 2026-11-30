# Tutor Nani Bharat

**with Nani 👵**

> A grandma who teaches the way grandmas do, for every child.
> A group chat that lets parents guide, not control.

Nani is an AI grandma who teaches Indian children aged 5 to 8 English through their home language, Hindi mixed with English, by voice and play. Parents guide her through a group chat with her AI agents, not through settings. Wispr Flow is her ears: the child speaks, Flow types his words into Nani's line box, and Nani answers. Built for Build for Bharat, Round 2 (Scaler × Wispr Flow), theme: Inclusive education.

**[The story](https://tutor-nani-bharat.vercel.app/story)** · **[Live stage](https://tutor-nani-bharat.vercel.app/stage)** · **[Parents' chat](https://tutor-nani-bharat.vercel.app/)** · **[Tech pitch](https://tutor-nani-bharat.vercel.app/pitch.html)**

![The stage: Nani and the wall on the left; the parents' group chat, the five agent files and the jobs board on the right](docs/assets/stage.png)

## Why

> My grandmother taught Marathi and mathematics for 50 years.

Tutor Nani Bharat brings her way of teaching to every child: in the language of home, through play, in a grandma's voice. And it keeps the family in the loop, so every lesson leads back to Mumma and Papa.

- Ages 5 to 8 learn by listening, and the move from the home language to English happens then.
- A phone is the wrong teacher at that age, and good play school is out of reach for most families.
- Parents can't guide a child's AI in real time, and presets can't keep up with a child who changes every day.

> AI already teaches IQ. We build EQ: every lesson becomes a reason to run to Mumma and Papa. Parents guide; they don't control.

## What it does

**1. Nani, the voice agent.** Aarav talks, and Wispr Flow types his words into Nani's line box (the paw tap is the backup, and hears roars). Nani thinks, and answers in a grandma's voice: Hindi first, English next, two short sentences and a question, playing the game inside whatever he says. "Raat ko Papa aayenge" → "Raat ko aasmaan mein aur kaun aata hai?" → "Chand!" → "Chand ko English mein Moon kehte hain. M for Moon!"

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
  kid["🧒 Aarav talks"] -->|"his voice, one key"| flow["Wispr Flow<br/>types his words into Nani's line box"]
  kid -->|"paw tap: roars, and the backup"| stt["ElevenLabs Scribe<br/>speech to text"]
  flow -->|"his words, as text"| brain["Claude Haiku 5.5<br/>thinking off · low effort<br/>Kimi k2.6 as the backup on each call"]
  stt -->|"his words"| brain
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

A child turn is one request, `POST /api/turn`, with his audio or his words as text (and where they came from: `flow`, `paw` or `typed`), answered as a stream of sentences, each with its wall cue ([docs/CONTRACTS.md](docs/CONTRACTS.md), "the child turn contract"). Nani steers the wall with small markers in her reply, like `[[show 🌙 Moon]]` or `[[spell MOON 1 M S T]]`.

**The agent files.** One agent per child, five files, each change stored as a new version.

| File | What it holds | Who writes it |
|---|---|---|
| `persona.md` | Nani's ways: how she talks, the wall, kind rules, and that she is an AI Nani | Set at the start; no agent edits it |
| `heartbeat.md` | Reminders, calls, bedtime and the evening brief, one job per line | ⏰ Routine |
| `parent.md` | House rules: language, tone, examples and what to avoid | 🏠 House rules |
| `planner.md` | Today's plan: the letter of the day, the theme and the play-time steps | 📚 Lessons |
| `brain.md` | Aarav's memory: what he knows, what he loves and what happened lately | 📔 Memory |

## The Wispr Flow layer

Wispr Flow is the one narrow use case this build is made for: Nani's ears, and the parents' pen. A learning session is spoken from "Hello Nani!" to "Bye Nani!".

- **The child.** He presses one key (Caps Lock or a spare mouse button, set in Flow as its hands-free or push-to-talk key), speaks, and presses it again. Flow, set to Hinglish with cleanup off, types his words into Nani's line box on `/stage` or `/toy`. The box sends them by itself the moment they land, with no Enter, and Nani answers in her voice with her wall cues. The page works with Flow in either mode, and shows a small Flow badge and his words as a caption before Nani speaks.
- **What Flow gives Nani is text, not sound.** So she never praises how he said a word: she praises the idea and says the English word back for him to repeat.
- **The paw.** The tap-to-record paw keeps ElevenLabs Scribe for roars and other sounds, and is the backup when Flow is not installed, is slow or fails. A typed line plus Enter works too. A judge with Flow installed can dictate into the same box on the live link.
- **The parents.** Mumma and Papa dictate into the group chat with Flow on a laptop, Flow's iPhone keyboard or Android bubble. A dictated message sends after a short countdown that a tap cancels; Enter sends at once. The chat's hold-to-record mic stays as the backup.
- **A spoken session.** "Bye Nani!" makes Nani say goodbye, the session closes, and 📔 Memory posts the session note in the parents' chat.
- **Set it up.** The settings sheet is [docs/spec/flow-settings.md](docs/spec/flow-settings.md). The words for Flow's Dictionary and the idea bubbles as voice shortcuts are [docs/wispr/dictionary.csv](docs/wispr/dictionary.csv) and [docs/wispr/snippets.json](docs/wispr/snippets.json). They are written from [content/kid-words.json](content/kid-words.json) by `node scripts/wispr/export.mjs`, so they stay in step with the app. Suggestions we have for Wispr: [docs/wispr/SUGGESTIONS.md](docs/wispr/SUGGESTIONS.md).
- **No keys, no Flow.** Flow is a desktop app and needs nothing in the repo, so the Docker run is unchanged.
- **Not yet verified.** Whether Chrome reports Flow's paste as a paste event (the page reads the input type and falls back to a short poll); how Hinglish writes one-word English lines such as "M!"; and how Flow hears a child aged 5 to 8. The `/stage?flowlog` panel logs every insertion for the founder's voice test, and real-child sessions are planned ([docs/users/](docs/users/)).
- **Round 3 ideas, not built or tested.** A Flow API adapter on the server, so a browser would not need the desktop app (the API needs Wispr's approval for an organisation, so it stays dormant without a key); Memory reading the parents' Flow notes through Flow's MCP server; Notetaker bringing a parents' conversation into the chat.

## Learner Mode for Wispr Flow

A dictation tool answers "what did he say?" and fixes it. A child learning English needs a different question answered: did he say the word he was trying to say? Flow writes "Moon" when he said "mun", and a teacher needs to know he said "mun". **Learner Mode** is what Wispr Flow could put in its product to win India's children who are learning English from their home language, and Nani is the first app on it. It measures how often a dictation tool hides a child's mistake (the **snap rate**), runs a model that answers the question from the audio, and screens what a child's speech turns into before anyone sees it. A research prototype, shown on its own screen at `/wispr-flow` (the payoff after the live demo). Method, results and limits: [docs/learner/](docs/learner/); how it works: [docs/spec/learner-mode.md](docs/spec/learner-mode.md).

**The five pieces.**

1. **Kid Bench:** a benchmark on real Indian children reading English letters, first words and sentences, and Hindi letters and words, across OpenAI Whisper, the Vaani Hindi Whisper, ElevenLabs Scribe and an indicative Wispr Flow sample ([BENCH.md](docs/learner/BENCH.md)).
2. **The Kid Learner Model:** OpenAI Whisper small (<!--n:LEARNER_MODEL_BASE-->openai/whisper-base<!--/n-->) with two heads: Kid ASR, a LoRA fine-tune that hears what a child meant, and the Learner Judge, which checks the target word against the audio and says correct, close or wrong. It runs on device, on the stage Mac ([MODEL_CARD.md](docs/learner/MODEL_CARD.md)).
3. **Kid Guard:** crude words, invented text and personal details screened before anyone sees them, and on Nani's own replies ([GUARD.md](docs/learner/GUARD.md)).
4. **The Learner Mode API and the data engine:** `POST /api/learner` in the cloud and the same contract on the Mac at `127.0.0.1:8765`; word profiles per child that improve with use, and a replay of held-out children to show it at scale.
5. **Nani and `/wispr-flow`:** Nani corrects a word gently, once, with the audio as evidence ("Mooon, mere saath bolo"), and the screen shows all of the above.

**The numbers.** Held-out children from a public dataset, in classes 1 to 3 (which stand for ages 5 to 8; no exact ages are claimed). Each is written by the bench into `content/*.json` and copied here by `node scripts/wispr/numbers.mjs`; a value not measured says "not run".

| What | Result |
|---|---|
| Bench size | <!--n:LEARNER_TEST_CHILDREN-->303<!--/n--> held-out children, <!--n:LEARNER_TEST_CLIPS-->4,494<!--/n--> clips |
| Snap rate, a dictation system on misread clips (<!--n:LEARNER_SNAP_SYSTEM-->ElevenLabs Scribe v3 (the item's text as keyterm)<!--/n-->) | <!--n:LEARNER_SNAP_RATE-->9.2%<!--/n--> |
| The Wispr Flow sample (indicative, played through a speaker) | <!--n:LEARNER_FLOW_SAMPLE-->not run in this round<!--/n--> |
| The Learner Judge, English sentences, test children | accuracy <!--n:LEARNER_JUDGE_ACC-->86.8%<!--/n-->, balanced accuracy <!--n:LEARNER_JUDGE_BAL_ACC-->86.6%<!--/n--> |
| ... against the dataset paper's <!--n:LEARNER_PAPER_BASELINE-->86%<!--/n--> (a different test) | <!--n:LEARNER_JUDGE_VS_PAPER-->on par with it (a different test set)<!--/n-->; <!--n:LEARNER_JUDGE_GAP_TO_BAR-->8.2 points<!--/n--> from the <!--n:LEARNER_FIELD_BAR-->95%<!--/n--> the paper says field use needs |
| The judge's false alarms, and misreads it caught | <!--n:LEARNER_FALSE_ALARM-->8.5%<!--/n--> of correct readings judged wrong; <!--n:LEARNER_MISREADS_CAUGHT-->86.8%<!--/n--> of misreads caught |
| Kid Guard, on our own red-team set and on clean transcripts | catches <!--n:LEARNER_GUARD_CATCH-->73.3%<!--/n-->; false alarms <!--n:LEARNER_GUARD_FALSE_ALARM-->1%<!--/n--> |
| On device, per clip | <!--n:LEARNER_ONDEVICE_MS-->64 ms<!--/n--> |
| A replay of held-out children from a public dataset | <!--n:LEARNER_ENGINE_CHILDREN-->303<!--/n--> children, <!--n:LEARNER_ENGINE_WORDS-->4,494<!--/n--> words checked, <!--n:LEARNER_ENGINE_CAUGHT-->1,058<!--/n--> mistakes caught, <!--n:LEARNER_ENGINE_HIDDEN-->18<!--/n--> of them hidden by dictation |
| Hypotheses (written before training) | H1 the Kid ASR head beats base Whisper small: <!--n:LEARNER_H1-->held<!--/n-->. H2 the judge beats "his text equals the prompt": <!--n:LEARNER_H2-->held narrowly<!--/n-->. H3 snap rates reported: <!--n:LEARNER_H3-->did not hold<!--/n-->. H4 Kid Guard on the red-team set: <!--n:LEARNER_H4-->did not hold<!--/n-->. H5 (stretch) per-child gains: <!--n:LEARNER_H5-->was not run<!--/n--> |

The paper's 86% is a different test from ours (it tells whether a child is at sentence level, from a commercial service's transcript, on a split the paper does not state), so the comparison is for reference and is not like for like. All of this is on one dataset, with the examiner's mark as the only truth on a misread clip; the limits are in [BENCH.md](docs/learner/BENCH.md) and the model card.

**Run it.** One command reruns everything, from the manifest to the numbers:

```bash
uv run scripts/learner/run.py all
node scripts/wispr/numbers.mjs   # copies the numbers into this page and the deck
```

The stages can also run on their own. The on-device service for the demo is `uv run scripts/learner/serve.py` (it answers at `http://127.0.0.1:8765/check`); the page reaches it from `pnpm dev`, and from the production page Chrome may block or ask, in which case the cloud judge answers.

**The data.** The licence requires this credit line wherever the numbers show:

> <!--n:LEARNER_CREDIT-->Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0.<!--/n-->

The ASER dataset is at https://github.com/PrathamOrg/ASER-Dataset; its licence is CC BY-NC-SA 4.0 (non-commercial, credit, share-alike), and it asks to be cited as D. Agarwal, J. Gupchup and N. Baghel, "A Dataset for Measuring Reading Levels In India At Scale", ICASSP 2020, DOI 10.1109/ICASSP40776.2020.9053380. **No audio is in this repo,** and none is played on any page: the clips, the manifest (which carries device IDs) and the trained weights stay on the stage Mac in a folder outside the repo, off git and off Vercel. The numbers and the code are here. Wispr Flow would retrain with the same recipe on its own consented data ([model card](docs/learner/MODEL_CARD.md)).

**For Wispr Flow, an honest note on age.** Flow's consumer terms set the minimum age at 13 in the United States and 16 elsewhere, and its business terms say the service is not for children under 13 (read on 30 Nov 2026, [docs/LOOKUPS.md](docs/LOOKUPS.md)). So a child of 5 to 8 cannot hold a Flow account today. What we propose, a Learner Mode switch and a profile for a child held by a parent, needs Flow to change its terms. See the "For Wispr Flow" section of [BENCH.md](docs/learner/BENCH.md).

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
| Hearing, the child and the parents | Wispr Flow (a desktop app and a phone keyboard; Hinglish, cleanup None) | Pro for the hackathon month |
| Hearing, the paw and the chat's mic | ElevenLabs Scribe | `scribe_v3` |
| Nani's voice | ElevenLabs Eleven v4 Turbo (live), Eleven v4 (pre-made lines) | `eleven_v4_turbo`, `eleven_v4` |
| Sounds and music | ElevenLabs sound effects, music | `eleven_text_to_sound_v3`, `music_v2_5` |
| Brain | Claude Haiku 5.5, through @anthropic-ai/sdk | `claude-haiku-5-5` |
| Backup brain | Kimi k2.6 | `kimi-k2.6` |
| Hosting | Vercel, functions in Mumbai | `bom1`, Node 26 |
| Packages | pnpm workspace | `10.33.2` |

Checked on the web on 28 and 29 Nov 2026: [docs/LOOKUPS.md](docs/LOOKUPS.md).

## Measured

On **28 November 2026**, on the production URL, through the self-test (`scripts/selftest/selftest.py script --runs 2`; the source of these numbers is [docs/SELFTEST.md](docs/SELFTEST.md)):

| Check | Result |
|---|---|
| Stage script, steps 1 to 15 | **<!--n:STAGE_STEPS_PASSED-->15<!--/n--> of <!--n:STAGE_STEPS_TOTAL-->15<!--/n-->**, on both runs |
| Median time to Nani's first sentence | **<!--n:MEDIAN_FIRST_SENTENCE_S-->2.46<!--/n--> s** (<!--n:VOICE_TURNS_MEASURED-->22<!--/n--> voice turns) |
| Turns that fell back to Kimi | **<!--n:KIMI_FALLBACK_TURNS-->0<!--/n--> of <!--n:VOICE_TURNS_MEASURED-->22<!--/n-->** |

On 29 November, before the Flow work began, the first run of the same script on production passed <!--n:BASELINE_STEPS_PASSED-->13<!--/n--> of <!--n:STAGE_STEPS_TOTAL-->15<!--/n--> steps (steps 10 and 13 failed; step 13 passed when rerun alone), with a median first sentence of <!--n:BASELINE_MEDIAN_FIRST_SENTENCE_S-->2.40<!--/n--> s. The results after the Flow work, and the time from Flow's paste to Nani's first sentence, are in [docs/SELFTEST.md](docs/SELFTEST.md).

These numbers are copied from [docs/deck/numbers.json](docs/deck/numbers.json) by `node scripts/wispr/numbers.mjs`, the one source for the deck, the video and this README ([where each number comes from](docs/deck/numbers.md)).

## Problem and solution

**The problem.** Indian children aged 5 to 8 learn best through the language of home, but the English apps they meet are built for tapping and typing, and parents can steer them only through settings screens (the founder's framing; we did not research it). The evidence we can state exactly is about reading in general, not English. In ASER 2024 (rural India), <!--n:ASER_ALL_SCHOOLS_PCT-->27.1<!--/n-->% of Class 3 children across all schools, and <!--n:ASER_GOVT_SCHOOLS_PCT-->23.4<!--/n-->% in government schools, could read a Class 2 text. ASER measures foundational reading; the summaries we read do not say in which language. NEP 2020 says the home language should carry teaching until at least Grade <!--n:NEP_HOME_LANGUAGE_MIN_GRADE-->5<!--/n-->, and preferably Grade <!--n:NEP_HOME_LANGUAGE_PREF_GRADE-->8<!--/n--> (read in a Rajya Sabha answer that quotes it). We read these from search summaries of the sources, not the full reports ([docs/thinking-partner/problem.md](docs/thinking-partner/problem.md)).

**The solution.** Nani teaches the way a grandma does: in Hindi first, then the English word, by voice and play, two short sentences and a question. Hindi is the bridge and English is the goal. The child only has to talk, and Wispr Flow is how his voice reaches her. A wall shows what she talks about. And the parents steer her in plain words, in a group chat, so every lesson leads back to Mumma and Papa.

The closest thing we found is Appu from Rocket Learning with Google.org, a voice-first tutor in Hindi for ages 3 to 6 (Google's own announcement). Nani aims at a different spot: English as the target with Hindi as the bridge, children aged 5 to 8, and parents steering in a group chat with a shared wall.

## Who it is for and how many

It is for children aged 5 to 8 in Hindi-speaking homes, and for the parents who want to guide what their child learns without a settings screen.

How many children: the 2011 Census counted about <!--n:CENSUS_AGED_5_9_MILLION-->126.9<!--/n--> million children aged 5 to 9 in India (read in a search summary of the CEIC table; the official census table was not checked, and the count is 15 years old). **Our own arithmetic:** four fifths of that, about <!--n:KIDS_5_8_MILLION_OURS-->101.5<!--/n--> million aged 5 to 8, if the five single ages are equally large. That is unverified. We have no sourced figure for how many of them speak Hindi at home, so we give none.

How many real users so far: none yet. Sessions with two or three children aged 5 to 8, each with a parent, are planned; the kit and the notes template are in [docs/users/](docs/users/).

## What it depends on

Wispr Flow comes first, because it is the one narrow use case. Every dependency has a stand-in or a plain way out.

| Dependency | What it does here | If it gets costly or stops |
|---|---|---|
| **Wispr Flow** | The child's hearing on the stage, and the parents' dictation | The core flow does not stop. The paw (speech-to-text) and a typed line still carry the child, and parents type or use the chat's hold-to-record mic. Cost: Pro is $<!--n:FLOW_PRO_USD_MONTH-->15<!--/n--> a month or $<!--n:FLOW_PRO_USD_YEAR-->144<!--/n--> a year, and we have it free through the hackathon month, to about 29 Dec. The free plan has a weekly word cap (Wispr's pages disagree; about <!--n:FLOW_FREE_WORDS_WEEK-->2,000<!--/n--> words on desktop). A child's line is about five words. Wispr's API is by approval only, so nothing here depends on it. |
| **ElevenLabs** | Nani's voice (Eleven v4 Turbo live, Eleven v4 for pre-made lines), Scribe for the paw and the chat's mic, sound effects and music | The hardest one to replace: without it Nani has no live voice. If a call stalls, Nani plays a pre-made line instead of going quiet. The voice and model are settings in `content/demo.config.json`, so another voice can be set in. The voice is a library stand-in ("Dulari Didi"). |
| **Claude Haiku 5.5** | Nani's brain and the four agents | Kimi k2.6 is the backup on each call, and one setting (`BRAIN_PROVIDER`) switches the main brain. |
| **Kimi k2.6** | The backup brain | It is closed to new accounts, and its retirement is expected in late December 2026, so before Round 3 we need another backup ([docs/LOOKUPS.md](docs/LOOKUPS.md)). Nothing else depends on it. |
| **Supabase** | The agent files, the chat, the progress report and live updates | With no Supabase keys the app keeps its data in memory on the server, from the seed (the no-keys mode). That is fine for a demo, not for a family. |
| **Vercel** | Hosting for the live link | The app is a plain Next.js app: `docker compose up` runs it anywhere. |

## Launch plan

We ran office hours in builder mode: there are no customers, revenue or pricing yet. The plan is steps.

1. **Now (Round 2).** Submit the live link, the public repo, a video of 3 minutes or less and the deck. Run two or three sessions with children aged 5 to 8 and a parent each, and fix what blocks them.
2. **First families.** Families we can sit with in person. Each needs a laptop with a browser and a microphone for the child's side, and a phone for each parent. Flow on the laptop is a plus, never a must: the paw works without it.
3. **Word of mouth between parents.** Every lesson ends by sending the child back to Mumma and Papa, and the progress report is something a parent can show another. That is how we expect it to grow; we have not tested it.
4. **Round 3 (the finale is 13 Dec).** The Flow API adapter and Flow notes through MCP, if Wispr approves access, and a replacement for Kimi as the backup brain.
5. **The vision.** Nani in a soft toy with the wall as a projector or TV. This build has no hardware.

## Addressable market

Sized in children, not rupees (we have no pricing). Three circles, from the widest:

- **All children aged 5 to 8 in India:** about <!--n:KIDS_5_8_MILLION_OURS-->101.5<!--/n--> million, our own arithmetic from the 2011 Census (above, unverified).
- **Those in Hindi-speaking homes:** not sized. We have no sourced share, and we do not guess one.
- **The first wedge:** families with a parent who can dictate on a phone and a laptop for the child's side, in a Hindi-speaking home. Not sized either.

## Honest notes

- Nani's voice is an ElevenLabs library voice ("Dulari Didi") standing in for the family's own grandma, whose voice is not cloned yet.
- In the vision Nani lives in a soft toy and the wall is a projector or TV that belongs to it. This build has no hardware: the child's side runs in the browser (`/toy`, `/home-base`, and both together on `/stage`).
- The earlier weeks in the progress report are sample history; today is live.
- Learner Mode for Wispr Flow is a research prototype on a public dataset of Indian children's reading, under a non-commercial licence: its weights stay on the stage Mac, its Wispr Flow sample was not run in this round (and is only indicative when it is run), and Flow's own terms do not allow an account for a child of 5 to 8 (see the section above).
- Flow has not yet been tested with a child's voice or with Hinglish one-word lines. The founder's voice test and the real-child sessions come first; the paw is the fallback if Flow cannot carry a child (DECISIONS 45).

## Built with Claude Code and Wispr Flow

The founder dictates his work to Claude Code through Wispr Flow, so the product and the way it was built both run on his voice (DECISIONS 41). He runs the build through one Claude Code Coordinator, with builder, expert, reviewer, verifier and scout agents ([CLAUDE.md](CLAUDE.md), [.claude/](.claude/)). Every decision is in [docs/thinking-partner/DECISIONS.md](docs/thinking-partner/DECISIONS.md), one line each with its reason; the docs index is [docs/README.md](docs/README.md).

## Repo map

| Folder | What's there |
|---|---|
| [`apps/web`](apps/web) | The Next.js app: the parents' chat (`/`), the stage (`/stage`), the child's talk page (`/toy`), the wall (`/home-base`), the presenter page (`/presenter`) and the API routes. Shared code in `apps/web/lib`; the tech pitch is `apps/web/public/pitch.html`. |
| [`content`](content) | All demo content: settings, models and voice (`demo.config.json`), the seed files and chat (`seed.json`), the sample progress history, the pre-made audio list, the agent profiles, and the kid-word list for Flow's Dictionary (`kid-words.json`). |
| [`agent/templates`](agent/templates) | One-line first sketches of the five files; the live versions come from `content/seed.json`. |
| [`supabase`](supabase) | The baseline migration (five tables, the public `audio` bucket, Realtime) and the project config. |
| [`scripts`](scripts) | `audio/` makes the pre-made audio, `progress/` writes the sample history, `selftest/` runs the stage script against a live URL; `wispr/` writes Flow's two import files and fills the README's numbers; `learner/` is Learner Mode's data, bench, training and on-device service (`run.py all`); `deck/` and `video/` build the submission deck and video. |
| [`docs`](docs) | How it works ([spec/](docs/spec/)), the contracts, checked facts, the pitch brief, self-test results, the Flow files and suggestions ([wispr/](docs/wispr/)), Learner Mode's model card, bench and guard ([learner/](docs/learner/)), the real-user kit ([users/](docs/users/)), the deck and video plans, and the thinking partner's notes. |
| [`.claude`](.claude) | The Claude Code setup: the expert agent, commands and settings. |

## License

[MIT](LICENSE)
