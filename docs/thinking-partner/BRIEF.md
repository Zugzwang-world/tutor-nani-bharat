# BRIEF

<!-- The agreed concept. Changes here are decisions: log them in DECISIONS.md too. -->

## Concept

Tutor Nani Bharat: an AI grandma, Nani, who teaches Indian children aged 5 to 8 English through their home language (Hindi mixed with English), by voice and play, while parents guide her through a group chat with her AI agents.

The child talks and Nani answers in a grandma's voice, Hindi first, then English, in two short sentences and a question, playing the game inside whatever the child says. A wall (a projector or TV) shows what she talks about. Mumma and Papa steer her in plain words in a group chat where four agents (Routine, House rules, Lessons, Memory) apply their changes live, and a progress report shows today, this week, this month and all time. In this build there is no hardware: the child side runs in the browser.

**Decided at office hours (29 Nov 2026):** Wispr Flow is Nani's ears, the one narrow use case. The child presses one key (Caps Lock or a spare mouse button, bound to Flow's hands-free shortcut), speaks, and presses it again; Flow, set to Hinglish with cleanup off, types his words into Nani's line box, and the box sends them the moment they land. The paw tap keeps Scribe for roars and other sounds and is the fallback. Parents can dictate into the group chat with Flow's own keyboard, a bonus that needs no code. Facts: problem.md; the calls: DECISIONS 33 to 49.

## Premises

Agreed as the Coordinator's call at office hours (DECISIONS 44); the founder may refine.

1. The child finishes the main flow by speaking, and Flow is his ears. If Flow cannot carry a 5-to-8-year-old's Hinglish, the fallback in the Approach applies.
2. Flow belongs inside the core flow, not beside it: the judges ask for one narrow use case built with Wispr Flow, so it is the child's hearing on the stage.
3. Nothing new is needed on the server: the `text` path to `/api/turn` already runs end to end (15 of 15 on 28 Nov). Flow adds its own settings and one page change.
4. Losing sounds in Flow does not hurt the core flow: the paw (Scribe) keeps the roars.
5. Nani's teaching never leans on Flow's spelling: Flow's text says what the child meant, not how he said it.
6. Two or three real children finishing the M lesson unaided is the evidence that moves judging point 4 most, and the only evidence on children's voices (no study found).
7. The repo still runs with no keys: Flow is a desktop app and needs nothing in the repo, so the Docker run is unchanged.

## Approach

```
APPROACH A: The Flow line box (minimal)  <- chosen, with two pieces of B
  Summary: Flow on the stage Mac (Hinglish, cleanup None, the kid words in its Dictionary, hands-free on one key)
           types Aarav's line into Nani's line box, which keeps focus while Flow is in use and sends when the
           paste lands. The paw keeps Scribe for sounds.
  Effort:  S to M
  Risk:    low to med (the paste event and children's voices are untested)
  Pros:    the smallest change; reuses the text path that passes 15 of 15; works on the live link for any judge with Flow
  Cons:    Flow is invisible unless the screen shows it; needs Flow on the demo machine; focus clashes with the stage shortcuts (OPEN 23)
  Reuse:   /api/turn text, the stage's line box, /toy?type, the paw and Scribe

APPROACH B: Flow everywhere (ideal)
  Summary: A, plus a visible Flow state on the stage and the wall, a kid-word Dictionary pack generated from content and
           kept in sync, parents dictating on phones in the demo, a "suggestions for Wispr" note from real sessions, and a
           Scribe-versus-Flow comparison logged on every turn.
  Effort:  M to L
  Risk:    med
  Pros:    Flow shows in both halves of the demo; the comparison gives real numbers for the deck; the note is a gift to the sponsor
  Cons:    more moving parts on the last day; the comparison doubles the hearing cost and time; phones add device risk (OPEN 15)
  Reuse:   A, content/, the self-test, the parents' chat

APPROACH C: Flow for the parents only (lateral)
  Summary: Scribe stays the child's ears; parents dictate every bubble live with Flow's keyboard instead of tapping it.
  Effort:  S
  Risk:    low
  Pros:    no code; no child-voice risk on Flow
  Cons:    Flow sits outside the child's core flow, so the narrow use case is weak; the parents' half is already text, so nothing visible changes
  Reuse:   the group chat as it is
```

**Chosen (Coordinator's call, DECISIONS 45):** A, plus two pieces of B: a visible Flow state by the line box, and a kid-word list in `content/` for Flow's Dictionary. It puts Wispr Flow inside the one core flow (judging points 2 and 3) for the least risk, and the real-child sessions (point 4) can run on it at once. **Fallback, decided in advance:** if the real-child test shows Flow cannot carry a 5-to-8-year-old's Hinglish, the paw (Scribe) carries the child, and Flow stays with the parents and in the build story (the founder dictating to Claude Code, DECISIONS 41).

## Event and rules

- **Event:** Build for Bharat, Round 2 (Scaler × Wispr Flow). Theme chosen: **Inclusive education** (one of five).
- **Deadline:** a 3-day build, 27 to 30 Nov 2026. Submit once, by Mon 30 Nov 2026, 11:59 pm IST. Submit is final; drafts can be edited until Submit.
- **After Round 2:** results and the finale shortlist on 2 Dec; the finale on campus on 13 Dec; Round 3 continues the same idea.
- **The brief:** a working voice-first prototype for India: the main task in the product is done by speaking. One core flow that works end to end, not a full product.
- **What is submitted:** a public GitHub repo that starts with Docker Compose and no keys; a YouTube video (public or unlisted, 3 minutes or less) showing the product working; a deck PDF up to 10 MB; an optional live link. Submitted through the Build for Bharat submission form (build type, project name, theme, state, GitHub link, YouTube link, deck PDF, live link, four checks).
- **Stack:** any stack, as long as it runs with Docker Compose; no required Compose template.
- **Source:** the founder's Build for Bharat dashboard, build requirements, Round 2 FAQ and submission form, read 28 Nov 2026 (carry-in section 2; the carry-in is in `inbox/`).

## Judging lens

No weights are published. The dashboard's approach is the lens, in its own order:

1. Judge the idea: is the problem real and frequent, and does voice make it better.
2. Design it voice-first: people finish the main flow by speaking.
3. Build it with a coding tool and Wispr Flow for one narrow use case.
4. Test it: a few real users finish the task unaided.

Plus the brief's bar: one core flow that works end to end. The deck is read for its words, not its pictures.

## Hard constraints

- **Originality:** write your own code during the hackathon, about 300 lines or more; a starter template with only small changes will not pass.
- **Public repo:** a public GitHub project, kept public at least until the Round 2 results, and until Round 3 ends if shortlisted; everything public and working until 2 Dec.
- **Runs with no keys:** a `docker-compose.yml` starts the app with one command; a port in it shows the app, not a default server page; the app starts and shows its main screen without any secret keys, and a feature that needs a key shows a "key not set" message; a `.env.example` with placeholder values, and the app starts without a `.env`.
- **Keys:** no working keys are needed; never commit real keys.
- **Allowed tools and models:** any stack that runs with Docker Compose; built with a coding tool and Wispr Flow. The deck must name what the product depends on (voice tools, AI models, other services).
- **Data rules:** none stated.
- **The founder's rule:** the repo stands on its own, with no references to earlier repositories or deployments.

## Decided

| # | Date | Decision | Why | Source |
| --- | --- | --- | --- | --- |
| 1 | 28 Nov 2026 | Tempo: marathon. Lanes push their branches; the Coordinator merges to main | The build runs three days, 27 to 30 Nov | Founder, at kickoff; carry-in kit notes |
| 2 | 28 Nov 2026 | Kit modules: deck-template and video only. The app, voice and database come in through the Step 0 run | The deck and the video are the two submission pieces the kit makes; the app has its own run | Founder, at kickoff; carry-in kit notes |
| 3 | 28 Nov 2026 | Repo public from the start, with an MIT license | The rules require a public GitHub project | Founder, at kickoff; rules (carry-in section 2) |
| 4 | 29 Nov 2026 | Wispr Flow is the child's hearing: the line box sends when Flow's paste lands; cleanup None; the paw keeps Scribe for sounds; Notetaker out of Round 2; every dependency on the deck | Closes OPEN 1 to 5 | Founder, at office hours (DECISIONS 33 to 37) |
| 5 | 29 Nov 2026 | Flow Pro through the hackathon's free month, to about 29 Dec | No weekly word cap for rehearsals and user sessions | Founder (DECISIONS 38) |
| 6 | 29 Nov 2026 | The one narrow use case is the child's hearing on the stage; the build story (dictating to Claude Code through Flow) covers the other reading | Judging point 3 | Coordinator's call (DECISIONS 40, 41) |
| 7 | 29 Nov 2026 | Approach A with a visible Flow state and a kid-word list; the paw carries the child if Flow cannot | Points 2 and 3 for the least risk | Coordinator's call (DECISIONS 45) |
