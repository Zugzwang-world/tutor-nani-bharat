# Problem

<!-- From carry-in: tutor-nani-bharat-carry-in.md, 28 Nov 2026. The scout checks unverified rows and fills empty sections only. -->

<!-- Research-first file, written by the Coordinator from the scout's facts at /kit:office-hours (format: plugins/kit/skills/office-hours/reference/problem.md). Every claim carries a source and a date; anything unconfirmed says unverified. -->

## The pain, in one paragraph

Indian children aged 5 to 8 learn English best through their home language, by voice and play, the way a grandma teaches; today that learning happens by tapping and typing on apps built for adults, and parents can only steer it through settings screens.

Source: carry-in section 1, 28 Nov 2026 (the founder's framing; not yet backed by research).

## Prior art

Not researched yet for this round. Office hours fills it (voice tutors for young children in India, Wispr Flow use in education, parent-guided AI tutors).

| Thing | What it does | What it lacks that we would show | Source |
| --- | --- | --- | --- |

## Feasibility of the core trick

The stack carried in (carry-in section 5). Model ids were checked in mid-November; mark them unverified until the scout re-checks them.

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

## Risky unknowns

Known issues carried in (carry-in section 8, 28 Nov 2026), in its words:

| # | Known issue |
| --- | --- |
| 1 | Replies sometimes run to 3 sentences instead of 2. The off-script check varied between 24 and 27 of 30 on Kimi. |
| 2 | The stage's chat header title truncates at 1440×900. |
| 3 | `wait_music` and the `slow_brain` line have never been heard on a real speaker. |
| 4 | Brain calls that don't stream have no Claude stall limit (turn notes, memory answers, the evening brief and the progress report); a stalled call uses the caller's whole timeout. A limit was tried once and dropped; if retried, exempt the warm-up ping or count a `max_tokens` stop as a success. |
| 5 | Speech-to-text heard "Nani" as ननी in three pre-made lines: `not_heard`, `offline` and `filler_wait_chashma`. |
| 6 | If several phones open the report at once, its "today" brain call runs once per Vercel instance (cached for 60 s per instance). |
| 7 | Nani's voice is a library stand-in. |
| 8 | Kimi k2.6 is deprecated, with retirement expected in late December 2026. |
| 9 | Real devices are untested: a phone's mic in the parents' chat, iPhone audio, and a projector's browser. |
| 10 | The judges' guided tour exists only as contracts; its engine is not built. |

## What this means for the build

## Sources

- Carry-in `tutor-nani-bharat-carry-in.md`, written 28 Nov 2026 by the thinking partner (verbatim in RESEARCH.md; a copy in `inbox/`).

Also in RESEARCH.md: the product decisions to keep (section 4), the Round 2 direction for Wispr Flow in full (section 6), and the kit and founder notes (section 10).
