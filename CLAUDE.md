# CLAUDE.md: Tutor Nani Bharat

## Purpose

Tutor Nani Bharat: an AI grandma, Nani, who teaches Indian children aged 5 to 8 English through their home language (Hindi mixed with English), by voice and play, while parents guide her through a group chat with her AI agents. For Build for Bharat Round 2 (Scaler × Wispr Flow), Inclusive education theme.

Repo Zugzwang-world/tutor-nani-bharat, started 28 Nov 2026, tempo **marathon**. Judging lens: no weights are published; the dashboard's approach is the lens: the problem is real and frequent and voice makes it better, the main flow is finished by speaking, it is built with a coding tool and Wispr Flow for one narrow use case, and a few real users finish the task unaided, with one core flow working end to end.

Read first: [docs/thinking-partner/BRIEF.md](docs/thinking-partner/BRIEF.md) (the agreed concept and the Decided table), then NOW.md (where we are), OPEN.md, DECISIONS.md and DEMO.md in the same folder. A marathon also keeps PLAN.md, CHECKLIST.md and RESEARCH.md. A sprint uses only problem, BRIEF, NOW, OPEN, DECISIONS and DEMO, plus RESEARCH.md when kickoff came with a carry-in from an earlier chat.

## Working style

- A prototype, not production. No security, compliance, licensing or production hardening, and no tests, reviews or gates beyond what the demo or the judging needs. Whatever the judges score or the demo shows is product, not overhead.
- Key handling is the one exception: keys never pass through chat or git, and no script prints a key value. Keys live in `~/.config/kit/keys.env`; `machine/key-pull NAME...` in the kit puts the ones this repo needs into `.env` (gitignored). Ask the founder to run `machine/key-add NAME` for any key that is missing.
- When an instruction does not fit reality, pick the sensible option, log it in DECISIONS.md and keep moving.
- Never use Fable or Mythos models. Never set `CLAUDE_CODE_EFFORT_LEVEL`: it overrides the `effort` in every agent file (`machine/check.sh` fails while it is set).

## Roster

The kit plugin supplies the agents; the idea's own expert lives in `.claude/agents/expert.md`.

| Role | Model | Job |
| --- | --- | --- |
| Coordinator | Opus 5.5 xhigh (main session) | Plans, dispatches, merges, keeps the thinking-partner files current |
| builder | Opus 5.5 xhigh, own worktree | M and L lane work |
| builder-fast | Sonnet 5.5 xhigh, own worktree | Well-specified lanes, data, text, batch work |
| reviewer | Opus 5.5 xhigh, read-only | Quick pass before merging L work: does it run, does it break the demo |
| verifier | Sonnet 5.5 xhigh | Walks DEMO.md on the live preview; writes only under docs/verify/ |
| scout | Haiku 5.5 xhigh, web and read only | Facts with date and source; never fills gaps from memory |
| scene-builder | Opus 5.5 xhigh, own worktree | A new Stage scene |
| player-builder | Opus 5.5 max, own worktree | Builds the Stage player (only when the idea needs it) |
| expert | Opus 5.5 xhigh | This idea's domain questions |

The advisor is Opus 5.5. Text work (decks, copy) runs on Sonnet 5.5 xhigh.

## Sizing

- **S**: one file or a small fix; the Coordinator does it directly, no brief.
- **M**: a module or a feature across a few files; a builder in a worktree, or the Coordinator if nothing runs in parallel.
- **L**: a cross-cutting feature or a new subsystem; a builder in a worktree, then a reviewer pass before merge.

## Git and shipping

`main` always runs. Lanes work in their own worktree and commit small logical steps.

- **Sprint**: lanes rebase and push straight to main. Ship = `git fetch origin && git rebase origin/main`, run the build, then `git push origin HEAD:main`. Push rejected: fetch, rebase, build, push again. Main deploys on every push, so it must deploy cleanly at all times: get it working end to end with placeholders, then improve in place.
- **Marathon**: lanes commit on their own branch. The Coordinator merges when the piece runs, integrates on main and pushes.
- **Local dry run** (kickoff `--local`, no origin): lanes commit on their worktree branch; the Coordinator merges into main locally and pushes nothing.

After every merge (sprint: every push that lands a lane) the Coordinator rewrites NOW.md and pushes, so the thinking partner stays current.

## Lanes

Each lane edits only its own folders. A lane that needs a contract change (a file format, a script's flags) stops and asks the Coordinator, who changes the contract on main first. The Coordinator writes `.kit/lane.json` into each worktree; the lane guard reads it. `/kit:freeze` sets or clears it.

| Lane | Agent | Folders |
| --- | --- | --- |
| Coordinator | | docs/, CLAUDE.md, .claude/, contract/, design/, README.md, LICENSE |
| Deck | builder-fast | docs/deck/, scripts/deck/ |
| Video | builder-fast | docs/video/, scripts/video/ |

The app lanes (web app, voice loop, wall, parents' chat) are added when the Step 0 run brings the app in.

Only the Coordinator edits docs/thinking-partner/ and this file. The thinking partner writes briefs into docs/briefs/.

## Thinking-partner habit

The claude.ai Project reads this repo live and has docs/ and CLAUDE.md synced as the fallback. At the end of every work session and after every merge:

1. Rewrite `docs/thinking-partner/NOW.md`: date and time, stage, what exists, what is next, blockers, founder asks.
2. Update DECISIONS.md, OPEN.md or DEMO.md when they changed; new findings go to RESEARCH.md (marathon).
3. Commit and push.

Briefs from the thinking partner land in `docs/briefs/`. Build from the brief you are given and say so in the hand-back.

## Founder communication

- The founder is the only human. He works by voice, does no coding and no clerical work, and supervises.
- Reports are short and voice-friendly: plain sentences, no tables or code unless asked.
- Ask him only for what you cannot do: logins, browser approvals and keys. One line each.
- His files (AirDrop, Downloads) land in `inbox/` and `private/`; names never matter, read them by content. Both are gitignored: never commit them or put them on Vercel.

## Verify before relying

Check every CLI name, version, endpoint, model ID, frontmatter key and free-tier limit on the web (or with the scout) before relying on it, and note the date and source. Mark anything you could not confirm as unverified.

## Habits for long work

- **Long runs on frozen code.** Renders, sweeps and evals run from their own worktree at a fixed commit (`git worktree add ../<name>-run <commit>`), never from the live checkout, so edits cannot change a run in flight.
- **Shared caches.** Downloaded assets, model weights and package caches live in one folder outside the repo, shared by every worktree, never rebuilt per worktree. A lane worktree links `web/node_modules` to the main checkout's (`ln -s`) instead of installing again.
- **One source for numbers.** Every number in a deck, video or README is read from one source file and refreshed by one command; never typed by hand in two places.
- **Spend ledgers with hard stops.** Paid APIs go through their module's ledger (`out/spend/<module>.jsonl`) and refuse a call past the cap. No paid call outside it.
- **Disk.** Keep at least 20 GB free on the home volume; delete renders and `node_modules` copies you no longer need.
- Generated output goes under `out/` (gitignored). Large releases go to Hugging Face, not git.
- macOS has no `timeout`: use `perl -e 'alarm N; exec @ARGV' cmd ...`. Shell scripts must run under the system bash 3.2.

## Commands

The app's run commands (Docker Compose, pnpm) come in with the Step 0 run.

Deck (deck-template module):

```
uv run scripts/deck/build_deck.py --template docs/deck/template.pptx --list-layouts
uv run scripts/deck/build_deck.py --template docs/deck/template.pptx --content docs/deck/deck.yaml --out out/deck/deck.pptx
uv run scripts/deck/render_deck.py out/deck/deck.pptx --max-mb 10
```

Video (video module):

```
uv run scripts/video/video_kit.py docs
scripts/video/make_video.sh --placeholders
scripts/video/make_video.sh
```

Kit commands: `/kit:office-hours`, `/kit:scope`, `/kit:shotgun`, `/kit:freeze`, `/kit:verify`, `/kit:deck`, `/kit:motion`, `/kit:learn`.
