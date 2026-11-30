# Self-test

How the gates of run TN-01 are run, and where their numbers come from. The dated reports below are appended by `scripts/selftest/selftest.py`; this section stays on top (the old `all` mode would rewrite the whole file).

## G1, the 15-step stage script

- **API mode (before the hearing layer, and the cross-check):** `SELFTEST_BASE=<url> python3 -I scripts/selftest/selftest.py script --runs 1`. Aarav's lines are voice recordings posted to `/api/turn`. The key file is `apps/web/.env.local` of the checkout the script runs in, or `SELFTEST_ENV_FILE`; a lane worktree falls back to the main checkout's.
- **A preview behind the Vercel login:** set `SELFTEST_BASE` to the preview URL. If `VERCEL_AUTOMATION_BYPASS_SECRET` is in the env file, every request to that URL carries `x-vercel-protection-bypass`, in the Python calls and in the headless pages (a route for that origin only, never the context's `extraHTTPHeaders`, so Supabase and ElevenLabs never see it). The production URL never gets it. The secret is never printed and reaches node as an env var.
- **`--via flow` (C2, the gate once the hearing layer is on a branch):** `SELFTEST_BASE=<url> python3 -I scripts/selftest/selftest.py script --via flow --runs 1`. The same 15 steps and the same checks (every `stepN` is the same code in both modes), with Aarav's lines entering `/stage` the way Flow's pastes do. It runs one headless /stage page for the whole run (`stage-page.mjs`) and also runs step 16.
  - **Wake:** one click on "Tap to wake Nani", the presenter's setup tap. This page is the one awake child page, so the reminders of steps 6 and 8 fire from it.
  - **Aarav's lines:** the driver waits until Nani is quiet (her face is not thinking, speaking or listening for 0.6 s), then pastes into the line box (`[aria-label="Aarav's line"]`): a real clipboard paste (Meta+V on a Mac), found to work by a probe in a throwaway textarea at the start, else `keyboard.insertText`. If a paste puts nothing in the box in 1.5 s it falls back to `insertText` for that line. The report says which path each line took, and counts the lines for which the box already had the cursor.
  - **Roars (step 5, and the toy's clip in step 13):** the paw. Chrome's fake microphone plays a WAV of the roar (the cached test-voice recording of "Roarrrr!", three times, looped); the driver clicks the paw, holds it for about the roar's length plus 1.5 s, and clicks it again. In step 13 the page starts the call itself on Nani's `[[call mumma]]` (the test starts one only if the page did not), the test joins as Mumma and posts the parent's clip by the API, the toy's clip is the paw roar (the driver reads the page's own `/api/clip` answer), and the call ends with the page's "End call" button.
  - **Step 8:** Alt+2 pressed with the line box focused. Two extra checks: the page stopped the key's default (so no "™" lands on a Mac) with nothing in the box, and `demo_state.clock_offset_ms` moved +2 h.
  - **Step 7:** the page sends the reminder it just played as `lastEvent` itself; the test's made-up one is not sent.
  - **Parents' lines** stay on `/api/chat` (a later lane adds dictation in the chat).
  - **Step 16, reported and never gating:** "Bye Nani!" gets a reply with a `bye` cue, the page logs `bye`, and within 25 s a 📔 Memory message with meta `kind: "brief"` and `session: true` is in the chat.
  - **Where the numbers come from:** the page log, `window.__nani.log` (`lib/nani-log.ts`, CONTRACTS "The page log"), grouped by the page's own `turn`. The driver keeps its own copy of every event, so the page's 400-event cap cannot lose a turn. `firstSayMs` is `say(i=0).at − send.at`; `firstVoiceMs` is `play(i=0).at − send.at`; **paste to first sentence** is `play(i=0).at − insert.at`, the `insert` event of the paste that caused the send (median, p90 and n are in each report). All three are the page's own `performance.now()`, so they include the page's quiet gap before it sends and the audio's start, which the API mode's `firstSayMs` does not. A line the page never sent (no `send` in the log, e.g. an echo drop) is repeated once after 4 s of quiet; a page whose log stays empty fails the run's lines fast with "no `send` in the page log".
  - **Rerun a step alone:** `--steps 5 --no-reset --no-report` (add `--via flow`). A step that fails once is rerun alone, once; twice blocks the merge.
- `selftest.py stagepage` opens /stage, wakes it, finds the line box and probes the paste path without sending a turn. `selftest.py toypage` does the same for /toy.

## G2, the no-keys Docker check

`scripts/selftest/docker-check.sh <git-ref> [port]` (port defaults to 3000; macOS bash 3.2). It refuses to start below 6 GB free on the home volume, makes a fresh `git clone` of origin into `out/docker-check/`, checks out the ref (it must be on origin), gives the clone's compose file its own image tag and your port, and runs `docker compose -p tnb-check-<pid> up --build -d`. Then `docker-pages.mjs` (Playwright, from `scripts/selftest/.cache/pw`) checks that all six pages (`/`, `/stage`, `/toy`, `/home-base`, `/presenter`, `/pitch.html`) render with no page error and the "Running without keys" note (`/pitch.html` is a static file with no layout, so no note), and that on /stage a typed line plus Enter, and a simulated Flow paste with no Enter, each answer "key not set" (a `notice` event in the page log, or the stage caption's "Key not set: Nani needs …"). The paste check passes only on a build whose line box sends a dictation by itself. One line per check, `PASS` or `FAIL`; exit 0 only if all passed (2: it refused or never got going). It uses a private Docker config without a credential helper (the user config's `docker-credential-desktop` needs the keychain and hangs in an unattended shell, which leaves the build stuck at "resolve image config"; `DOCKER_CHECK_USER_CONFIG=1` keeps yours). It always ends with `docker compose down --rmi all -v` for that project and removing the clone; the BuildKit cache and the node base image stay, and nothing is pruned system-wide.



## Script mode · 2026-11-28 01:11 IST · https://tutor-nani-bharat.vercel.app

- Stage script steps 1 to 15, 2 full run(s), one voice per run (adult female (Muskaan), adult male (Amit Bhawani)). Wall time per run: 90 s, 89 s.
- Median time to Nani's first sentence (`firstSayMs`, 22 voice turns incl. retries): 2229 ms (n=22); last self-test: 2300 ms.
- Turns that would start the wait music (no first sentence after 2.5 s, stalls included): 5/22 (23%).
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: [0.86, 0.63] s.

| Step | What | Passed | Need 2/2 |
|---|---|---|---|
| 1 | Hello Nani! → greeting with Aarav and the letter M | 2/2 | ok |
| 2 | raat ko Papa aayenge → a question about the sky or night | 2/2 | ok |
| 3 | Chand! → Moon card and the MOON spelling board | 2/2 | ok |
| 4 | M! → tile M right or a cheer | 2/2 | ok |
| 5 | Lion kaise roar karta hai? + a roar → lion, then a cheer | 2/2 | ok |
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 2/2 | ok |
| 7 | Pee liya abhi! → Routine note within 10 s | 2/2 | ok |
| 8 | +2 h → exactly one more reminder | 2/2 | ok |
| 9 | Mumma bubble: count both → House rules only, parent.md | 2/2 | ok |
| 10 | ginti karein → count both cue, ek and one, House rules note | 2/2 | ok |
| 11 | Papa bubble: mangoes → Lessons and Memory, two files | 2/2 | ok |
| 12 | ab kya khelenge? → mango, surprise kept | 2/2 | ok |
| 13 | Mumma ko roar sunana hai! + Haan! → call cue and the call flow | 0/2 | FAIL |
| 14 | Papa bubble: talk about → Memory, 3 questions, 📈 card | 2/2 | ok |
| 15 | progress report: today, week, month | 2/2 | ok |

| Step | Run 1 | Run 2 |
|---|---|---|
| 1 | ✓ | ✓ |
| 2 | ✓ | ✓ |
| 3 | ✓ | ✓ |
| 4 | ✓ | ✓ |
| 5 | ✓ | ✓ |
| 6 | ✓ | ✓ |
| 7 | ✓ | ✓ |
| 8 | ✓ | ✓ |
| 9 | ✓ | ✓ |
| 10 | ✓ | ✓ |
| 11 | ✓ | ✓ |
| 12 | ✓ | ✓ |
| 13 | ✗ call cue for mumma after "Haan!" | ✗ call cue for mumma after "Haan!" |
| 14 | ✓ | ✓ |
| 15 | ✓ | ✓ |

Failures:

- run 1 step 13 · call cue for mumma after "Haan!" · ['cheer 🦁', 'sound lion']
- run 2 step 13 · call cue for mumma after "Haan!" · ['cheer 🦁']

## Script mode · 2026-11-28 01:17 IST · https://tutor-nani-bharat.vercel.app

- Stage script steps 1 to 15, 2 full run(s), one voice per run (adult female (Muskaan), adult male (Amit Bhawani)). Wall time per run: 82 s, 77 s.
- Median time to Nani's first sentence (`firstSayMs`, 22 voice turns incl. retries): 1968 ms (n=22); last self-test: 2300 ms.
- Turns that would start the wait music (no first sentence after 2.5 s, stalls included): 2/22 (9%).
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: [0.74, 0.18] s.

| Step | What | Passed | Need 2/2 |
|---|---|---|---|
| 1 | Hello Nani! → greeting with Aarav and the letter M | 2/2 | ok |
| 2 | raat ko Papa aayenge → a question about the sky or night | 2/2 | ok |
| 3 | Chand! → Moon card and the MOON spelling board | 2/2 | ok |
| 4 | M! → tile M right or a cheer | 2/2 | ok |
| 5 | Lion kaise roar karta hai? + a roar → lion, then a cheer | 2/2 | ok |
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 2/2 | ok |
| 7 | Pee liya abhi! → Routine note within 10 s | 2/2 | ok |
| 8 | +2 h → exactly one more reminder | 2/2 | ok |
| 9 | Mumma bubble: count both → House rules only, parent.md | 2/2 | ok |
| 10 | ginti karein → count both cue, ek and one, House rules note | 2/2 | ok |
| 11 | Papa bubble: mangoes → Lessons and Memory, two files | 2/2 | ok |
| 12 | ab kya khelenge? → mango, surprise kept | 2/2 | ok |
| 13 | Mumma ko roar sunana hai! + Haan! → call cue and the call flow | 2/2 | ok |
| 14 | Papa bubble: talk about → Memory, 3 questions, 📈 card | 2/2 | ok |
| 15 | progress report: today, week, month | 2/2 | ok |

| Step | Run 1 | Run 2 |
|---|---|---|
| 1 | ✓ | ✓ |
| 2 | ✓ | ✓ |
| 3 | ✓ | ✓ |
| 4 | ✓ | ✓ |
| 5 | ✓ | ✓ |
| 6 | ✓ | ✓ |
| 7 | ✓ | ✓ |
| 8 | ✓ | ✓ |
| 9 | ✓ | ✓ |
| 10 | ✓ | ✓ |
| 11 | ✓ | ✓ |
| 12 | ✓ | ✓ |
| 13 | ✓ | ✓ |
| 14 | ✓ | ✓ |
| 15 | ✓ | ✓ |

## Script mode · 2026-11-28 02:00 IST · https://tutor-nani-bharat.vercel.app

- Stage script steps 1 to 15, 2 full run(s), one voice per run (adult female (Muskaan), adult male (Amit Bhawani)). Wall time per run: 85 s, 81 s.
- Median time to Nani's first sentence (`firstSayMs`, 22 voice turns incl. retries): 2456 ms (n=22); last self-test: 2300 ms.
- Turns that would start the wait music (no first sentence after 2.5 s, stalls included): 7/22 (32%).
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: [1.1, 1.06] s.

| Step | What | Passed | Need 2/2 |
|---|---|---|---|
| 1 | Hello Nani! → greeting with Aarav and the letter M | 2/2 | ok |
| 2 | raat ko Papa aayenge → a question about the sky or night | 2/2 | ok |
| 3 | Chand! → Moon card and the MOON spelling board | 2/2 | ok |
| 4 | M! → tile M right or a cheer | 2/2 | ok |
| 5 | Lion kaise roar karta hai? + a roar → lion, then a cheer | 2/2 | ok |
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 2/2 | ok |
| 7 | Pee liya abhi! → Routine note within 10 s | 2/2 | ok |
| 8 | +2 h → exactly one more reminder | 2/2 | ok |
| 9 | Mumma bubble: count both → House rules only, parent.md | 2/2 | ok |
| 10 | ginti karein → count both cue, ek and one, House rules note | 2/2 | ok |
| 11 | Papa bubble: mangoes → Lessons and Memory, two files | 2/2 | ok |
| 12 | ab kya khelenge? → mango, surprise kept | 2/2 | ok |
| 13 | Mumma ko roar sunana hai! + Haan! → call cue and the call flow | 2/2 | ok |
| 14 | Papa bubble: talk about → Memory, 3 questions, 📈 card | 2/2 | ok |
| 15 | progress report: today, week, month | 2/2 | ok |

| Step | Run 1 | Run 2 |
|---|---|---|
| 1 | ✓ | ✓ |
| 2 | ✓ | ✓ |
| 3 | ✓ | ✓ |
| 4 | ✓ | ✓ |
| 5 | ✓ | ✓ |
| 6 | ✓ | ✓ |
| 7 | ✓ | ✓ |
| 8 | ✓ | ✓ |
| 9 | ✓ | ✓ |
| 10 | ✓ | ✓ |
| 11 | ✓ | ✓ |
| 12 | ✓ | ✓ |
| 13 | ✓ | ✓ |
| 14 | ✓ | ✓ |
| 15 | ✓ | ✓ |

## Script mode · 2026-11-29 17:11 IST · https://tutor-nani-bharat.vercel.app

- Stage script steps 1 to 15, 1 full run(s), one voice per run (adult female (Muskaan)). Wall time per run: 88 s.
- Median time to Nani's first sentence (`firstSayMs`, 11 voice turns incl. retries): 2403 ms (n=11); last self-test: 2300 ms.
- Turns that would start the wait music (no first sentence after 2.5 s, stalls included): 4/11 (36%).
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: [0.89] s.

| Step | What | Passed | Need 1/1 |
|---|---|---|---|
| 1 | Hello Nani! → greeting with Aarav and the letter M | 1/1 | ok |
| 2 | raat ko Papa aayenge → a question about the sky or night | 1/1 | ok |
| 3 | Chand! → Moon card and the MOON spelling board | 1/1 | ok |
| 4 | M! → tile M right or a cheer | 1/1 | ok |
| 5 | Lion kaise roar karta hai? + a roar → lion, then a cheer | 1/1 | ok |
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 1/1 | ok |
| 7 | Pee liya abhi! → Routine note within 10 s | 1/1 | ok |
| 8 | +2 h → exactly one more reminder | 1/1 | ok |
| 9 | Mumma bubble: count both → House rules only, parent.md | 1/1 | ok |
| 10 | ginti karein → count both cue, ek and one, House rules note | 0/1 | FAIL |
| 11 | Papa bubble: mangoes → Lessons and Memory, two files | 1/1 | ok |
| 12 | ab kya khelenge? → mango, surprise kept | 1/1 | ok |
| 13 | Mumma ko roar sunana hai! + Haan! → call cue and the call flow | 0/1 | FAIL |
| 14 | Papa bubble: talk about → Memory, 3 questions, 📈 card | 1/1 | ok |
| 15 | progress report: today, week, month | 1/1 | ok |

| Step | Run 1 |
|---|---|
| 1 | ✓ |
| 2 | ✓ |
| 3 | ✓ |
| 4 | ✓ |
| 5 | ✓ |
| 6 | ✓ |
| 7 | ✓ |
| 8 | ✓ |
| 9 | ✓ |
| 10 | ✗ count cue with both: true |
| 11 | ✓ |
| 12 | ✓ |
| 13 | ✗ call cue for mumma after "Haan!" |
| 14 | ✓ |
| 15 | ✓ |

Failures:

- run 1 step 10 · count cue with both: true · []
- run 1 step 13 · call cue for mumma after "Haan!" · ['cheer 🥭']

## Script mode · 2026-11-29 18:10 IST · https://tutor-nani-bharat-tjotsphh0-hrizzup.vercel.app

- Stage script steps 1 to 15, 1 full run(s), one voice per run (adult female (Muskaan)). Wall time per run: 97 s.
- Median time to Nani's first sentence (`firstSayMs`, 11 voice turns incl. retries): 2205 ms (n=11); last self-test: 2300 ms.
- Turns that would start the wait music (no first sentence after 2.5 s, stalls included): 2/11 (18%).
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: [1.09] s.

| Step | What | Passed | Need 1/1 |
|---|---|---|---|
| 1 | Hello Nani! → greeting with Aarav and the letter M | 1/1 | ok |
| 2 | raat ko Papa aayenge → a question about the sky or night | 1/1 | ok |
| 3 | Chand! → Moon card and the MOON spelling board | 1/1 | ok |
| 4 | M! → tile M right or a cheer | 1/1 | ok |
| 5 | Lion kaise roar karta hai? + a roar → lion, then a cheer | 1/1 | ok |
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 1/1 | ok |
| 7 | Pee liya abhi! → Routine note within 10 s | 1/1 | ok |
| 8 | +2 h → exactly one more reminder | 1/1 | ok |
| 9 | Mumma bubble: count both → House rules only, parent.md | 1/1 | ok |
| 10 | ginti karein → count both cue, ek and one, House rules note | 1/1 | ok |
| 11 | Papa bubble: mangoes → Lessons and Memory, two files | 1/1 | ok |
| 12 | ab kya khelenge? → mango, surprise kept | 1/1 | ok |
| 13 | Mumma ko roar sunana hai! + Haan! → call cue and the call flow | 1/1 | ok |
| 14 | Papa bubble: talk about → Memory, 3 questions, 📈 card | 1/1 | ok |
| 15 | progress report: today, week, month | 1/1 | ok |

| Step | Run 1 |
|---|---|
| 1 | ✓ |
| 2 | ✓ |
| 3 | ✓ |
| 4 | ✓ |
| 5 | ✓ |
| 6 | ✓ |
| 7 | ✓ |
| 8 | ✓ |
| 9 | ✓ |
| 10 | ✓ |
| 11 | ✓ |
| 12 | ✓ |
| 13 | ✓ |
| 14 | ✓ |
| 15 | ✓ |

## Script mode, `--via flow` · 2026-11-29 18:19 IST · https://tutor-nani-bharat-9m1q6h61a-hrizzup.vercel.app

- Stage script steps 1 to 16 (steps 1 to 15 gate, step 16 is reported), 1 full run(s), all through the /stage page: Aarav's lines are pasted into Nani's line box like Wispr Flow's, roars go through the paw (Chrome's fake microphone plays the roar), replies, cues and timings come from `window.__nani.log`; parents' lines stay on /api/chat. Wall time per run: 249 s.
- Input path per line (12 turns incl. retries): paste 11, paw 1. `paste` is a real clipboard paste (Meta+V); `insertText(fallback)` is `keyboard.insertText` after a paste that put nothing in the box; `paw` is a roar through the paw.
- Source the page sent (`send.source`): flow 11, paw 1; different from the input path: 0. Line box had the cursor when the paste came: 11/11 lines. Echo drops: 0. Key-not-set notices: 0.
- **Paste to first sentence heard** (`play(i=0).at − insert.at`, the page's own clock): median 2160 ms, p90 2313 ms, n=11 (paste to send: median 402 ms).
- Send to first sentence arrived (`firstSayMs`, `say(i=0).at − send.at`): median 1756 ms, p90 1968 ms (n=12); send to first sentence heard (`firstVoiceMs`, `play(i=0).at − send.at`): median 1763 ms, p90 1972 ms (n=12). The API mode's `firstSayMs` on 28 Nov: 2400 to 2460 ms.
- Turns that would start the wait music (no first sentence heard after 2.5 s, stalls included): 0/12.
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: [0.86] s.

Input path per line (run · line · how it went in · `send.source` · box had the cursor · paste to first sentence heard):

- run 1 · Hello Nani! · paste · flow · cursor held · 2313 ms
- run 1 · Nani, raat ko Papa aayenge! · paste · flow · cursor held · 2170 ms
- run 1 · Chand! · paste · flow · cursor held · 1902 ms
- run 1 · M! · paste · flow · cursor held · 1761 ms
- run 1 · Lion kaise roar karta hai? · paste · flow · cursor held · 2374 ms
- run 1 · Roarrrr! · paw · paw · n/a · n/a
- run 1 · Pee liya abhi! · paste · flow · cursor held · 2249 ms
- run 1 · Nani, ginti karein! · paste · flow · cursor held · 2160 ms
- run 1 · Nani, ab kya khelenge? · paste · flow · cursor held · 2111 ms
- run 1 · Mumma ko roar sunana hai! · paste · flow · cursor held · 2215 ms
- run 1 · Haan! · paste · flow · cursor held · 1712 ms
- run 1 · Bye Nani! · paste · flow · cursor held · 2158 ms

| Step | What | Passed | Need 1/1 |
|---|---|---|---|
| 1 | Hello Nani! → greeting with Aarav and the letter M | 1/1 | ok |
| 2 | raat ko Papa aayenge → a question about the sky or night | 1/1 | ok |
| 3 | Chand! → Moon card and the MOON spelling board | 1/1 | ok |
| 4 | M! → tile M right or a cheer | 1/1 | ok |
| 5 | Lion kaise roar karta hai? + a roar → lion, then a cheer | 1/1 | ok |
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 1/1 | ok |
| 7 | Pee liya abhi! → Routine note within 10 s | 1/1 | ok |
| 8 | +2 h → exactly one more reminder | 1/1 | ok |
| 9 | Mumma bubble: count both → House rules only, parent.md | 1/1 | ok |
| 10 | ginti karein → count both cue, ek and one, House rules note | 1/1 | ok |
| 11 | Papa bubble: mangoes → Lessons and Memory, two files | 1/1 | ok |
| 12 | ab kya khelenge? → mango, surprise kept | 1/1 | ok |
| 13 | Mumma ko roar sunana hai! + Haan! → call cue and the call flow | 1/1 | ok |
| 14 | Papa bubble: talk about → Memory, 3 questions, 📈 card | 1/1 | ok |
| 15 | progress report: today, week, month | 1/1 | ok |
| 16 | Bye Nani! → bye cue, the session closes, a 📔 Memory session note (reported, not gating) | 1/1 | reported, not gating |

| Step | Run 1 |
|---|---|
| 1 | ✓ |
| 2 | ✓ |
| 3 | ✓ |
| 4 | ✓ |
| 5 | ✓ |
| 6 | ✓ |
| 7 | ✓ |
| 8 | ✓ |
| 9 | ✓ |
| 10 | ✓ |
| 11 | ✓ |
| 12 | ✓ |
| 13 | ✓ |
| 14 | ✓ |
| 15 | ✓ |
| 16 | ✓ |

## Script mode · 2026-11-29 18:21 IST · https://tutor-nani-bharat-9m1q6h61a-hrizzup.vercel.app

- Stage script steps 1 to 15, 1 full run(s), one voice per run (adult female (Muskaan)). Wall time per run: 88 s.
- Median time to Nani's first sentence (`firstSayMs`, 11 voice turns incl. retries): 2277 ms (n=11); last self-test: 2300 ms.
- Turns that would start the wait music (no first sentence after 2.5 s, stalls included): 2/11 (18%).
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: [0.74] s.

| Step | What | Passed | Need 1/1 |
|---|---|---|---|
| 1 | Hello Nani! → greeting with Aarav and the letter M | 1/1 | ok |
| 2 | raat ko Papa aayenge → a question about the sky or night | 1/1 | ok |
| 3 | Chand! → Moon card and the MOON spelling board | 1/1 | ok |
| 4 | M! → tile M right or a cheer | 1/1 | ok |
| 5 | Lion kaise roar karta hai? + a roar → lion, then a cheer | 1/1 | ok |
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 1/1 | ok |
| 7 | Pee liya abhi! → Routine note within 10 s | 1/1 | ok |
| 8 | +2 h → exactly one more reminder | 1/1 | ok |
| 9 | Mumma bubble: count both → House rules only, parent.md | 1/1 | ok |
| 10 | ginti karein → count both cue, ek and one, House rules note | 1/1 | ok |
| 11 | Papa bubble: mangoes → Lessons and Memory, two files | 1/1 | ok |
| 12 | ab kya khelenge? → mango, surprise kept | 1/1 | ok |
| 13 | Mumma ko roar sunana hai! + Haan! → call cue and the call flow | 0/1 | FAIL |
| 14 | Papa bubble: talk about → Memory, 3 questions, 📈 card | 1/1 | ok |
| 15 | progress report: today, week, month | 1/1 | ok |

| Step | Run 1 |
|---|---|
| 1 | ✓ |
| 2 | ✓ |
| 3 | ✓ |
| 4 | ✓ |
| 5 | ✓ |
| 6 | ✓ |
| 7 | ✓ |
| 8 | ✓ |
| 9 | ✓ |
| 10 | ✓ |
| 11 | ✓ |
| 12 | ✓ |
| 13 | ✗ call cue for mumma after "Haan!" |
| 14 | ✓ |
| 15 | ✓ |

Failures:

- run 1 step 13 · call cue for mumma after "Haan!" · ['show 🥭 Mango / aam']

## Script mode, `--via flow` · 2026-11-29 18:35 IST · https://tutor-nani-bharat-j63trmtz4-hrizzup.vercel.app

- Stage script steps 1 to 16 (steps 1 to 15 gate, step 16 is reported), 1 full run(s), all through the /stage page: Aarav's lines are pasted into Nani's line box like Wispr Flow's, roars go through the paw (Chrome's fake microphone plays the roar), replies, cues and timings come from `window.__nani.log`; parents' lines stay on /api/chat. Wall time per run: 241 s.
- Input path per line (12 turns incl. retries): paste 11, paw 1. `paste` is a real clipboard paste (Meta+V); `insertText(fallback)` is `keyboard.insertText` after a paste that put nothing in the box; `paw` is a roar through the paw.
- Source the page sent (`send.source`): flow 11, paw 1; different from the input path: 0. Line box had the cursor when the paste came: 11/11 lines. Echo drops: 0. Key-not-set notices: 0.
- **Paste to first sentence heard** (`play(i=0).at − insert.at`, the page's own clock): median 2037 ms, p90 2867 ms, n=11 (paste to send: median 402 ms).
- Send to first sentence arrived (`firstSayMs`, `say(i=0).at − send.at`): median 1636 ms, p90 2931 ms (n=12); send to first sentence heard (`firstVoiceMs`, `play(i=0).at − send.at`): median 1640 ms, p90 2938 ms (n=12). The API mode's `firstSayMs` on 28 Nov: 2400 to 2460 ms.
- Turns that would start the wait music (no first sentence heard after 2.5 s, stalls included): 2/12.
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: [1.17] s.

Input path per line (run · line · how it went in · `send.source` · box had the cursor · paste to first sentence heard):

- run 1 · Hello Nani! · paste · flow · cursor held · 2867 ms
- run 1 · Nani, raat ko Papa aayenge! · paste · flow · cursor held · 2057 ms
- run 1 · Chand! · paste · flow · cursor held · 1721 ms
- run 1 · M! · paste · flow · cursor held · 1690 ms
- run 1 · Lion kaise roar karta hai? · paste · flow · cursor held · 2050 ms
- run 1 · Roarrrr! · paw · paw · n/a · n/a
- run 1 · Pee liya abhi! · paste · flow · cursor held · 1961 ms
- run 1 · Nani, ginti karein! · paste · flow · cursor held · 1846 ms
- run 1 · Nani, ab kya khelenge? · paste · flow · cursor held · 2037 ms
- run 1 · Mumma ko roar sunana hai! · paste · flow · cursor held · 3588 ms
- run 1 · Haan! · paste · flow · cursor held · 1909 ms
- run 1 · Bye Nani! · paste · flow · cursor held · 2671 ms

| Step | What | Passed | Need 1/1 |
|---|---|---|---|
| 1 | Hello Nani! → greeting with Aarav and the letter M | 1/1 | ok |
| 2 | raat ko Papa aayenge → a question about the sky or night | 1/1 | ok |
| 3 | Chand! → Moon card and the MOON spelling board | 1/1 | ok |
| 4 | M! → tile M right or a cheer | 1/1 | ok |
| 5 | Lion kaise roar karta hai? + a roar → lion, then a cheer | 1/1 | ok |
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 1/1 | ok |
| 7 | Pee liya abhi! → Routine note within 10 s | 1/1 | ok |
| 8 | +2 h → exactly one more reminder | 1/1 | ok |
| 9 | Mumma bubble: count both → House rules only, parent.md | 1/1 | ok |
| 10 | ginti karein → count both cue, ek and one, House rules note | 1/1 | ok |
| 11 | Papa bubble: mangoes → Lessons and Memory, two files | 1/1 | ok |
| 12 | ab kya khelenge? → mango, surprise kept | 1/1 | ok |
| 13 | Mumma ko roar sunana hai! + Haan! → call cue and the call flow | 1/1 | ok |
| 14 | Papa bubble: talk about → Memory, 3 questions, 📈 card | 1/1 | ok |
| 15 | progress report: today, week, month | 1/1 | ok |
| 16 | Bye Nani! → bye cue, the session closes, a 📔 Memory session note (reported, not gating) | 1/1 | reported, not gating |

| Step | Run 1 |
|---|---|
| 1 | ✓ |
| 2 | ✓ |
| 3 | ✓ |
| 4 | ✓ |
| 5 | ✓ |
| 6 | ✓ |
| 7 | ✓ |
| 8 | ✓ |
| 9 | ✓ |
| 10 | ✓ |
| 11 | ✓ |
| 12 | ✓ |
| 13 | ✓ |
| 14 | ✓ |
| 15 | ✓ |
| 16 | ✓ |

## Script mode, `--via flow` · 2026-11-29 18:47 IST · https://tutor-nani-bharat.vercel.app

- Stage script steps 1 to 16 (steps 1 to 15 gate, step 16 is reported), 1 full run(s), all through the /stage page: Aarav's lines are pasted into Nani's line box like Wispr Flow's, roars go through the paw (Chrome's fake microphone plays the roar), replies, cues and timings come from `window.__nani.log`; parents' lines stay on /api/chat. Wall time per run: 249 s.
- Input path per line (12 turns incl. retries): paste 11, paw 1. `paste` is a real clipboard paste (Meta+V); `insertText(fallback)` is `keyboard.insertText` after a paste that put nothing in the box; `paw` is a roar through the paw.
- Source the page sent (`send.source`): flow 11, paw 1; different from the input path: 0. Line box had the cursor when the paste came: 11/11 lines. Echo drops: 0. Key-not-set notices: 0.
- **Paste to first sentence heard** (`play(i=0).at − insert.at`, the page's own clock): median 1934 ms, p90 2397 ms, n=11 (paste to send: median 403 ms).
- Send to first sentence arrived (`firstSayMs`, `say(i=0).at − send.at`): median 1628 ms, p90 2129 ms (n=12); send to first sentence heard (`firstVoiceMs`, `play(i=0).at − send.at`): median 1632 ms, p90 2133 ms (n=12). The API mode's `firstSayMs` on 28 Nov: 2400 to 2460 ms.
- Turns that would start the wait music (no first sentence heard after 2.5 s, stalls included): 0/12.
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: [0.55] s.

Input path per line (run · line · how it went in · `send.source` · box had the cursor · paste to first sentence heard):

- run 1 · Hello Nani! · paste · flow · cursor held · 2537 ms
- run 1 · Nani, raat ko Papa aayenge! · paste · flow · cursor held · 2137 ms
- run 1 · Chand! · paste · flow · cursor held · 1636 ms
- run 1 · M! · paste · flow · cursor held · 1934 ms
- run 1 · Lion kaise roar karta hai? · paste · flow · cursor held · 2220 ms
- run 1 · Roarrrr! · paw · paw · n/a · n/a
- run 1 · Pee liya abhi! · paste · flow · cursor held · 1885 ms
- run 1 · Nani, ginti karein! · paste · flow · cursor held · 2396 ms
- run 1 · Nani, ab kya khelenge? · paste · flow · cursor held · 1682 ms
- run 1 · Mumma ko roar sunana hai! · paste · flow · cursor held · 2397 ms
- run 1 · Haan! · paste · flow · cursor held · 1538 ms
- run 1 · Bye Nani! · paste · flow · cursor held · 1876 ms

| Step | What | Passed | Need 1/1 |
|---|---|---|---|
| 1 | Hello Nani! → greeting with Aarav and the letter M | 1/1 | ok |
| 2 | raat ko Papa aayenge → a question about the sky or night | 1/1 | ok |
| 3 | Chand! → Moon card and the MOON spelling board | 1/1 | ok |
| 4 | M! → tile M right or a cheer | 1/1 | ok |
| 5 | Lion kaise roar karta hai? + a roar → lion, then a cheer | 1/1 | ok |
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 1/1 | ok |
| 7 | Pee liya abhi! → Routine note within 10 s | 1/1 | ok |
| 8 | +2 h → exactly one more reminder | 1/1 | ok |
| 9 | Mumma bubble: count both → House rules only, parent.md | 1/1 | ok |
| 10 | ginti karein → count both cue, ek and one, House rules note | 1/1 | ok |
| 11 | Papa bubble: mangoes → Lessons and Memory, two files | 1/1 | ok |
| 12 | ab kya khelenge? → mango, surprise kept | 1/1 | ok |
| 13 | Mumma ko roar sunana hai! + Haan! → call cue and the call flow | 1/1 | ok |
| 14 | Papa bubble: talk about → Memory, 3 questions, 📈 card | 1/1 | ok |
| 15 | progress report: today, week, month | 1/1 | ok |
| 16 | Bye Nani! → bye cue, the session closes, a 📔 Memory session note (reported, not gating) | 1/1 | reported, not gating |

| Step | Run 1 |
|---|---|
| 1 | ✓ |
| 2 | ✓ |
| 3 | ✓ |
| 4 | ✓ |
| 5 | ✓ |
| 6 | ✓ |
| 7 | ✓ |
| 8 | ✓ |
| 9 | ✓ |
| 10 | ✓ |
| 11 | ✓ |
| 12 | ✓ |
| 13 | ✓ |
| 14 | ✓ |
| 15 | ✓ |
| 16 | ✓ |

## Script mode, `--via flow` · 2026-11-30 19:07 IST · https://tutor-nani-bharat.vercel.app

- Stage script steps 1 to 16 (steps 1 to 15 gate, step 16 is reported), 1 full run(s), all through the /stage page: Aarav's lines are pasted into Nani's line box like Wispr Flow's, roars go through the paw (Chrome's fake microphone plays the roar), replies, cues and timings come from `window.__nani.log`; parents' lines stay on /api/chat. Wall time per run: 315 s.
- Input path per line (11 turns incl. retries): paste 10, paw 1. `paste` is a real clipboard paste (Meta+V); `insertText(fallback)` is `keyboard.insertText` after a paste that put nothing in the box; `paw` is a roar through the paw.
- Source the page sent (`send.source`): flow 10, paw 1; different from the input path: 0. Line box had the cursor when the paste came: 10/10 lines. Echo drops: 0. Key-not-set notices: 0.
- **Paste to first sentence heard** (`play(i=0).at − insert.at`, the page's own clock): median 2119 ms, p90 2848 ms, n=10 (paste to send: median 403 ms).
- Send to first sentence arrived (`firstSayMs`, `say(i=0).at − send.at`): median 1724 ms, p90 2499 ms (n=11); send to first sentence heard (`firstVoiceMs`, `play(i=0).at − send.at`): median 1729 ms, p90 2509 ms (n=11). The API mode's `firstSayMs` on 28 Nov: 2400 to 2460 ms.
- Turns that would start the wait music (no first sentence heard after 2.5 s, stalls included): 2/11.
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: none measured s.

Input path per line (run · line · how it went in · `send.source` · box had the cursor · paste to first sentence heard):

- run 1 · Hello Nani! · paste · flow · cursor held · 2100 ms
- run 1 · Nani, raat ko Papa aayenge! · paste · flow · cursor held · 2132 ms
- run 1 · Chand! · paste · flow · cursor held · 2154 ms
- run 1 · M! · paste · flow · cursor held · 2106 ms
- run 1 · Lion kaise roar karta hai? · paste · flow · cursor held · 2049 ms
- run 1 · Roarrrr! · paw · paw · n/a · n/a
- run 1 · Nani, ginti karein! · paste · flow · cursor held · 2911 ms
- run 1 · Nani, ab kya khelenge? · paste · flow · cursor held · 2473 ms
- run 1 · Mumma ko roar sunana hai! · paste · flow · cursor held · 2848 ms
- run 1 · Haan! · paste · flow · cursor held · 1730 ms
- run 1 · Bye Nani! · paste · flow · cursor held · 1742 ms

| Step | What | Passed | Need 1/1 |
|---|---|---|---|
| 1 | Hello Nani! → greeting with Aarav and the letter M | 1/1 | ok |
| 2 | raat ko Papa aayenge → a question about the sky or night | 1/1 | ok |
| 3 | Chand! → Moon card and the MOON spelling board | 1/1 | ok |
| 4 | M! → tile M right or a cheer | 1/1 | ok |
| 5 | Lion kaise roar karta hai? + a roar → lion, then a cheer | 1/1 | ok |
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 0/1 | FAIL |
| 7 | Pee liya abhi! → Routine note within 10 s | 0/1 | FAIL |
| 8 | +2 h → exactly one more reminder | 1/1 | ok |
| 9 | Mumma bubble: count both → House rules only, parent.md | 1/1 | ok |
| 10 | ginti karein → count both cue, ek and one, House rules note | 1/1 | ok |
| 11 | Papa bubble: mangoes → Lessons and Memory, two files | 1/1 | ok |
| 12 | ab kya khelenge? → mango, surprise kept | 1/1 | ok |
| 13 | Mumma ko roar sunana hai! + Haan! → call cue and the call flow | 1/1 | ok |
| 14 | Papa bubble: talk about → Memory, 3 questions, 📈 card | 1/1 | ok |
| 15 | progress report: today, week, month | 1/1 | ok |
| 16 | Bye Nani! → bye cue, the session closes, a 📔 Memory session note (reported, not gating) | 1/1 | reported, not gating |

| Step | Run 1 |
|---|---|
| 1 | ✓ |
| 2 | ✓ |
| 3 | ✓ |
| 4 | ✓ |
| 5 | ✓ |
| 6 | ✗ step ran |
| 7 | ✗ step ran |
| 8 | ✓ |
| 9 | ✓ |
| 10 | ✓ |
| 11 | ✓ |
| 12 | ✓ |
| 13 | ✓ |
| 14 | ✓ |
| 15 | ✓ |
| 16 | ✓ |

Failures:

- run 1 step 6 · step ran · error: RemoteDisconnected: Remote end closed connection without response
- run 1 step 7 · step ran · error: RemoteDisconnected: Remote end closed connection without response

## Script mode, `--via flow` · 2026-11-30 19:09 IST · https://tutor-nani-bharat.vercel.app

- Stage script steps 6 to 7 (steps 1 to 15 gate, step 16 is reported), 1 full run(s), all through the /stage page: Aarav's lines are pasted into Nani's line box like Wispr Flow's, roars go through the paw (Chrome's fake microphone plays the roar), replies, cues and timings come from `window.__nani.log`; parents' lines stay on /api/chat. Wall time per run: 33 s.
- Input path per line (1 turns incl. retries): paste 1. `paste` is a real clipboard paste (Meta+V); `insertText(fallback)` is `keyboard.insertText` after a paste that put nothing in the box; `paw` is a roar through the paw.
- Source the page sent (`send.source`): flow 1; different from the input path: 0. Line box had the cursor when the paste came: 1/1 lines. Echo drops: 0. Key-not-set notices: 0.
- **Paste to first sentence heard** (`play(i=0).at − insert.at`, the page's own clock): median 1968 ms, p90 1968 ms, n=1 (paste to send: median 404 ms).
- Send to first sentence arrived (`firstSayMs`, `say(i=0).at − send.at`): median 1558 ms, p90 1558 ms (n=1); send to first sentence heard (`firstVoiceMs`, `play(i=0).at − send.at`): median 1564 ms, p90 1564 ms (n=1). The API mode's `firstSayMs` on 28 Nov: 2400 to 2460 ms.
- Turns that would start the wait music (no first sentence heard after 2.5 s, stalls included): 0/1.
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: [0.53] s.

Input path per line (run · line · how it went in · `send.source` · box had the cursor · paste to first sentence heard):

- run 1 · Pee liya abhi! · paste · flow · cursor held · 1968 ms

| Step | What | Passed | Need 1/1 |
|---|---|---|---|
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 1/1 | ok |
| 7 | Pee liya abhi! → Routine note within 10 s | 1/1 | ok |

| Step | Run 1 |
|---|---|
| 6 | ✓ |
| 7 | ✓ |

## Script mode, `--via flow` · 2026-11-30 23:03 IST · https://tutor-nani-bharat.vercel.app

- Stage script steps 1 to 16 (steps 1 to 15 gate, step 16 is reported), 1 full run(s), all through the /stage page: Aarav's lines are pasted into Nani's line box like Wispr Flow's, roars go through the paw (Chrome's fake microphone plays the roar), replies, cues and timings come from `window.__nani.log`; parents' lines stay on /api/chat. Wall time per run: 264 s.
- Input path per line (12 turns incl. retries): paste 11, paw 1. `paste` is a real clipboard paste (Meta+V); `insertText(fallback)` is `keyboard.insertText` after a paste that put nothing in the box; `paw` is a roar through the paw.
- Source the page sent (`send.source`): flow 11, paw 1; different from the input path: 0. Line box had the cursor when the paste came: 11/11 lines. Echo drops: 0. Key-not-set notices: 0.
- **Paste to first sentence heard** (`play(i=0).at − insert.at`, the page's own clock): median 1791 ms, p90 2051 ms, n=11 (paste to send: median 403 ms).
- Send to first sentence arrived (`firstSayMs`, `say(i=0).at − send.at`): median 1460 ms, p90 2200 ms (n=12); send to first sentence heard (`firstVoiceMs`, `play(i=0).at − send.at`): median 1466 ms, p90 2212 ms (n=12). The API mode's `firstSayMs` on 28 Nov: 2400 to 2460 ms.
- Turns that would start the wait music (no first sentence heard after 2.5 s, stalls included): 1/12.
- Kimi stalls (attempts that stalled and were repeated once): 0. Reminder delay after Routine's reply: [0.3] s.

Input path per line (run · line · how it went in · `send.source` · box had the cursor · paste to first sentence heard):

- run 1 · Hello Nani! · paste · flow · cursor held · 1949 ms
- run 1 · Nani, raat ko Papa aayenge! · paste · flow · cursor held · 1964 ms
- run 1 · Chand! · paste · flow · cursor held · 3037 ms
- run 1 · M! · paste · flow · cursor held · 1674 ms
- run 1 · Lion kaise roar karta hai? · paste · flow · cursor held · 1662 ms
- run 1 · Roarrrr! · paw · paw · n/a · n/a
- run 1 · Pee liya abhi! · paste · flow · cursor held · 1782 ms
- run 1 · Nani, ginti karein! · paste · flow · cursor held · 1665 ms
- run 1 · Nani, ab kya khelenge? · paste · flow · cursor held · 1771 ms
- run 1 · Mumma ko roar sunana hai! · paste · flow · cursor held · 1791 ms
- run 1 · Haan! · paste · flow · cursor held · 2040 ms
- run 1 · Bye Nani! · paste · flow · cursor held · 2051 ms

| Step | What | Passed | Need 1/1 |
|---|---|---|---|
| 1 | Hello Nani! → greeting with Aarav and the letter M | 1/1 | ok |
| 2 | raat ko Papa aayenge → a question about the sky or night | 1/1 | ok |
| 3 | Chand! → Moon card and the MOON spelling board | 1/1 | ok |
| 4 | M! → tile M right or a cheer | 1/1 | ok |
| 5 | Lion kaise roar karta hai? + a roar → lion, then a cheer | 1/1 | ok |
| 6 | Mumma bubble: water → Routine only, heartbeat.md, reminder within 3 s | 1/1 | ok |
| 7 | Pee liya abhi! → Routine note within 10 s | 1/1 | ok |
| 8 | +2 h → exactly one more reminder | 0/1 | FAIL |
| 9 | Mumma bubble: count both → House rules only, parent.md | 1/1 | ok |
| 10 | ginti karein → count both cue, ek and one, House rules note | 1/1 | ok |
| 11 | Papa bubble: mangoes → Lessons and Memory, two files | 1/1 | ok |
| 12 | ab kya khelenge? → mango, surprise kept | 1/1 | ok |
| 13 | Mumma ko roar sunana hai! + Haan! → call cue and the call flow | 1/1 | ok |
| 14 | Papa bubble: talk about → Memory, 3 questions, 📈 card | 1/1 | ok |
| 15 | progress report: today, week, month | 1/1 | ok |
| 16 | Bye Nani! → bye cue, the session closes, a 📔 Memory session note (reported, not gating) | 1/1 | reported, not gating |

| Step | Run 1 |
|---|---|
| 1 | ✓ |
| 2 | ✓ |
| 3 | ✓ |
| 4 | ✓ |
| 5 | ✓ |
| 6 | ✓ |
| 7 | ✓ |
| 8 | ✗ exactly one more water reminder after +2 h, no burst |
| 9 | ✓ |
| 10 | ✓ |
| 11 | ✓ |
| 12 | ✓ |
| 13 | ✓ |
| 14 | ✓ |
| 15 | ✓ |
| 16 | ✓ |

Failures:

- run 1 step 8 · exactly one more water reminder after +2 h, no burst · 0: []
