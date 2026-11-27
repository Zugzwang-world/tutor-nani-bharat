# docs/

An index of this folder. How the app works now is in `CONTRACTS.md` and `spec/`; the working files for the build are in `thinking-partner/`.

## How the app works

- [CONTRACTS.md](CONTRACTS.md): the contracts of record: shared code, tables, Realtime channels, job lines, the child turn contract, and the sandbox and tour contracts.
- [spec/guidance.md](spec/guidance.md): the parents' group chat, the sorter, the four agents and their files, how a change reaches Nani, the report, the evening brief and calls.
- [spec/nani.md](spec/nani.md): Nani's turn loop, the wall and its markers, pre-made audio and waiting, reminders, the presenter and the stage, and what comes next with Wispr Flow.
- [spec/seed.md](spec/seed.md): the content files, the seed, and what `POST /api/reset` restores.
- [LOOKUPS.md](LOOKUPS.md): facts checked on the web, with source, date and status.
- `SELFTEST.md`: self-test results on production, written by `scripts/selftest/selftest.py` (it appears after a run).

## The pitch, the deck and the video

- [pitch/PITCH.md](pitch/PITCH.md): the brief the tech pitch page is built from. The live page is https://tutor-nani-bharat.vercel.app/pitch.html.
- [deck/](deck/): the demo deck's content and numbers (built with `scripts/deck/`).
- [video/](video/): the demo video's edit list and numbers (built with `scripts/video/`).
- [submission.md](submission.md): the submission form text, one heading per portal field.

## Working files (`thinking-partner/`)

The thinking partner reads these live; the Coordinator keeps them current. Names are given without the extension.

- `BRIEF`: the agreed concept and the Decided table.
- `NOW`: where we are: stage, what exists, what is next, blockers.
- `OPEN`: open questions, until they are decided.
- `DECISIONS`: decisions with their reasons, newest last.
- `DEMO`: the path a judge walks, as numbered lines.
- `PLAN`: the work items, their lanes and status.
- `CHECKLIST`: each requirement the organisers state, with its evidence.
- `RESEARCH`: the carry-in and findings.
- `problem.md`: the problem, researched, with sources and dates.
- [briefs/](briefs/): briefs from the thinking partner, one file each; the Coordinator builds from them.

## At the repo root

- `README.md`: what the project is and how to run it.
- `HANDOFF.md`: where a fresh Coordinator resumes: state, open branches, next steps.
- `CLAUDE.md`: the working rules and the product in brief.
