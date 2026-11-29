# Checklist

<!-- Every requirement the organisers state, with the evidence that will prove it (a file, URL or command); Status is open, done or unclear. Kept in a sprint too when the rules state requirements. No event: replace the table with the line "No event: no organiser requirements." -->

| # | Requirement (organisers' words) | Where stated | Evidence it is met | Lane | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | A working voice-first prototype for India: the main task in the product is done by speaking | Dashboard, The brief | DEMO.md walked by voice; the video | Coordinator | open |
| 2 | One core flow that works end to end, not a full product | Dashboard, The brief | DEMO.md core flow, verify report in docs/verify/ | Coordinator | open |
| 3 | One of five themes; chosen: Inclusive education | Dashboard, Theme | Submission form, theme field | Coordinator | open |
| 4 | Build with a coding tool and Wispr Flow for one narrow use case | Dashboard, Approach | Wispr Flow as the child's hearing on the stage (DECISIONS 40); the founder dictating to Claude Code through Flow, one shot in the video and one deck line (DECISIONS 41); named first on the dependencies slide | Coordinator | open |
| 5 | Test it: a few real users finish the task unaided | Dashboard, Approach | Notes from two or three sessions with real children and a parent, in `docs/users/` (DECISIONS 48) | Coordinator | open |
| 6 | Public GitHub project | Build requirements, Code | https://github.com/Zugzwang-world/tutor-nani-bharat (public, MIT) | Coordinator | done |
| 7 | A `docker-compose.yml` starts the app with one command | Build requirements, Code | `docker compose up --build` on a fresh clone, 28 Nov 2026: started, all six pages passed in a browser | Coordinator | done |
| 8 | A port in it (for example `3000:3000`) must show the app, not a default server page | Build requirements, Code | `3000:3000`; http://localhost:3000 shows the parents' chat with the seed (fresh clone, 28 Nov) | Coordinator | done |
| 9 | The app starts and shows its main screen without any secret keys; a feature that needs a key shows a "key not set" message | Build requirements, Code | Fresh clone, no `.env`: every page renders with no page errors and a "Running without keys" note; a typed line to Nani answers "key not set" with the missing key names (28 Nov) | Coordinator | done |
| 10 | A `.env.example` with placeholder values; the app starts without a `.env` | Build requirements, Code | `.env.example` at the root, every variable with a "your-" placeholder (counted as not set); the run in row 9 | Coordinator | done |
| 11 | Write your own code during the hackathon, about 300 lines or more; a starter template with only small changes will not pass | Build requirements, Code | `git log` dates and line counts from 27 Nov on: the no-keys mode and Docker alone added about 1,700 lines on 28 Nov; the Wispr Flow layer adds more | Coordinator | open |
| 12 | No working keys are needed; never commit real keys | Round 2 FAQ, Keys | A key-pattern scan of the history before submit | Coordinator | open |
| 13 | Any stack, as long as it runs with Docker Compose | Round 2 FAQ, Stack | Row 7 | Coordinator | done |
| 14 | Demo video on YouTube, public or unlisted, 3 minutes or less, showing the product working | Build requirements, Demo video | `out/video/demo.mp4` length; the YouTube link | Video | open |
| 15 | Deck: a PDF up to 10 MB | Build requirements, Deck | `out/deck/*.pdf` size | Deck | open |
| 16 | Deck covers problem and solution | Build requirements, Deck | The deck slide | Deck | open |
| 17 | Deck covers who it is for and how many users there could be | Build requirements, Deck | The deck slide | Deck | open |
| 18 | Deck covers what it depends on (voice tools, AI models, other services) and what happens if they get costly or stop working | Build requirements, Deck | The dependencies slide | Deck | open |
| 19 | Deck covers the launch plan (how you reach first users and grow) | Build requirements, Deck | The deck slide | Deck | open |
| 20 | Deck covers addressable market | Round 2 FAQ, Deck | The deck slide | Deck | open |
| 21 | Live link (optional): a public URL showing the same prototype as the repo, reachable during evaluation, self-hosted | Build requirements and FAQ, Live link | https://tutor-nani-bharat.vercel.app (public, deployed from `main`) | Coordinator | open |
| 22 | Repo public at least until the Round 2 results, and until Round 3 ends if shortlisted; everything public and working until 2 Dec | FAQ and submission form, Keep public | Repo and links checked on 1 and 2 Dec | Coordinator | open |
| 23 | Submit once, by Mon 30 Nov, 11:59 pm IST; Submit is final | Dashboard and Round 2 FAQ | The form's submitted state | Coordinator | open |
| 24 | Submission form: build type, project name, theme, state, GitHub link, YouTube link, deck PDF, live link | Submission form | Each field filled before Submit (state: Maharashtra, DECISIONS 13) | Coordinator | open |
| 25 | Four checks: repo public and starts without keys; video public or unlisted; deck is a PDF; build instructions read and followed | Submission form | Rows 6 to 10, 14 and 15 done | Coordinator | open |
