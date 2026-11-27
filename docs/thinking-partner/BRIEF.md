# BRIEF

<!-- The agreed concept. Changes here are decisions: log them in DECISIONS.md too. -->

## Concept

Tutor Nani Bharat: an AI grandma, Nani, who teaches Indian children aged 5 to 8 English through their home language (Hindi mixed with English), by voice and play, while parents guide her through a group chat with her AI agents.

The child talks and Nani answers in a grandma's voice, Hindi first, then English, in two short sentences and a question, playing the game inside whatever the child says. A wall (a projector or TV) shows what she talks about. Mumma and Papa steer her in plain words in a group chat where four agents (Routine, House rules, Lessons, Memory) apply their changes live, and a progress report shows today, this week, this month and all time. In this build there is no hardware: the child side runs in the browser.

**Leaning, not decided:** Wispr Flow becomes Nani's hearing layer and the parents' dictation layer. The child presses a one-key pad bound to Flow's hands-free shortcut, Flow types the words into Nani's line box and the app sends them as text; Scribe stays behind a switch for sounds. Details in RESEARCH.md, sections 1 and 6.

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
