# CLAUDE.md: Tutor Nani Bharat

## Purpose

Tutor Nani Bharat: an AI grandma, Nani, who teaches Indian children aged 5 to 8 English through their home language (Hindi mixed with English), by voice and play, while parents guide her through a group chat with her AI agents. For Build for Bharat Round 2 (Scaler × Wispr Flow), Inclusive education theme.

Repo Zugzwang-world/tutor-nani-bharat, started 28 Nov 2026, tempo **marathon**. Judging lens: no weights are published; the dashboard's approach is the lens: the problem is real and frequent and voice makes it better, the main flow is finished by speaking, it is built with a coding tool and Wispr Flow for one narrow use case, and a few real users finish the task unaided, with one core flow working end to end.

Read first: [docs/thinking-partner/BRIEF.md](docs/thinking-partner/BRIEF.md) (the agreed concept and the Decided table), then NOW.md (where we are), OPEN.md, DECISIONS.md and DEMO.md in the same folder. A marathon also keeps PLAN.md, CHECKLIST.md and RESEARCH.md. A sprint uses only problem, BRIEF, NOW, OPEN, DECISIONS and DEMO, plus RESEARCH.md when kickoff came with a carry-in from an earlier chat. A fresh Coordinator resumes from [HANDOFF.md](HANDOFF.md).

## The product in brief

- **The child talks** on `/toy` (or on `/stage`, the one-screen demo). Nani answers in a grandma's voice, Hindi first, then English, in two short sentences and a question, playing the game inside whatever the child says.
- **The wall** (`/home-base`, a projector or TV in the vision) shows what Nani talks about: pictures, letter tiles, counting in two languages, cheers.
- **The parents' group chat** (`/`) is the guidance system: Mumma and Papa write in plain words; four agents (⏰ Routine, 🏠 House rules, 📚 Lessons, 📔 Memory) each own one of Nani's five files (persona, heartbeat, parent, planner, brain) and apply changes live; Nani follows on her next turn. The 📈 progress report covers today, this week, this month and all time.
- No hardware in this build. How it works now: [docs/spec/](docs/spec/); the contracts (shared code, tables, channels, the child turn): [docs/CONTRACTS.md](docs/CONTRACTS.md); checked facts: [docs/LOOKUPS.md](docs/LOOKUPS.md).

## Stack

- **Web:** Next.js 16.4.6 (cacheComponents on), React 19.3.0, Tailwind 4.3.3, pnpm 10.33.2 workspace (`apps/*`). On Vercel: project `tutor-nani-bharat` in team `hrizzup` (`--scope hrizzup`), root `apps/web`, functions in `bom1`, Node 26. Production: https://tutor-nani-bharat.vercel.app.
- **Data:** Supabase (Postgres and Realtime), supabase-js ^2.119.0. Tables `agent_files`, `messages`, `turns`, `demo_state`, `progress_days`; public bucket `audio`; Realtime postgres_changes plus broadcast channels `toy:<child>`, `wall:<child>`, `chat:<child>`; RLS off. The schema of record is the one baseline migration in `supabase/migrations`. The project is reached only through env vars; it is shared with an earlier deployment, so never run destructive SQL on it.
- **Voice:** ElevenLabs Scribe `scribe_v3` (keyterms, sound tags), Eleven v4 Turbo `eleven_v4_turbo` live, `eleven_v4` for pre-made lines, sound effects v3 and music v2.5. Nani's voice is the library voice "Dulari Didi", a stand-in. Wispr Flow is the coming hearing layer: it types the child's words into Nani's line box and `/api/turn` takes them as `text`.
- **Brain:** Claude Haiku 5.5 `claude-haiku-5-5` through @anthropic-ai/sdk, streaming, thinking off, effort low, no temperature, maxRetries 0. `BRAIN_PROVIDER=claude` (set in Vercel for Production and Preview) overrides `brain.provider` ("kimi") in `content/demo.config.json`. Kimi `kimi-k2.6` is the backup on each call. Code reads provider and model from the switch, never hard-coded.
- **Content:** everything the demo says lives in `content/` (`demo.config.json`, `seed.json`, `progress-seed.json`, `audio.json`, `agents.json`); never hard-code it. `/api/reset` restores the seed with every date moved so it ends yesterday.
- **No keys:** with no `.env` the app runs from the seed in memory, every page renders, and each keyed feature says "key not set".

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
- **Deploys:** only through Vercel's Git integration: `main` goes to production, pushed branches and PRs get previews (preview URLs sit behind the Vercel login; production is public). No `vercel deploy`, no GitHub Actions, no branch protection, no required checks. Env var changes in Vercel apply only to new deployments.
- Done means merged to `main` and checked live, on the production URL or by running it.

After every merge (sprint: every push that lands a lane) the Coordinator rewrites NOW.md and pushes, so the thinking partner stays current.

## Lanes

Each lane edits only its own folders. A lane that needs a contract change (a file format, a script's flags) stops and asks the Coordinator, who changes the contract on main first. The Coordinator writes `.kit/lane.json` into each worktree; the lane guard reads it. `/kit:freeze` sets or clears it.

| Lane | Agent | Folders |
| --- | --- | --- |
| Coordinator | | docs/, CLAUDE.md, HANDOFF.md, .claude/, contract/, design/, README.md, LICENSE; the shared layer: `apps/web/lib/*.ts`, `apps/web/lib/supabase/`, `apps/web/app/layout.tsx`, `apps/web/app/globals.css`, `content/demo.config.json`, `content/seed.json`, `supabase/`, package files and the lockfile |
| Web app (build, no keys, Docker) | builder | apps/web/ (outside the shared layer), Dockerfile, docker-compose.yml, .dockerignore, .env.example |
| Voice loop | expert or builder | apps/web/app/toy/, apps/web/app/api/turn/, apps/web/app/api/say/, apps/web/lib/voice/, content/audio.json, scripts/audio/ |
| Wall | builder | apps/web/components/wall/, apps/web/app/home-base/ |
| Parents' chat | builder | apps/web/components/chat/, apps/web/components/report/, apps/web/app/api/{chat,transcribe,call,progress,brief}/, apps/web/lib/agents/, content/agents.json |
| Stage | builder | apps/web/app/stage/, apps/web/app/presenter/ |
| Self-test | builder-fast | scripts/selftest/, docs/SELFTEST.md |
| Deck | builder-fast | docs/deck/, scripts/deck/ |
| Video | builder-fast | docs/video/, scripts/video/ |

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

## Gotchas

- Never send `temperature` to Claude Haiku 5.5 (it returns 400) or to Kimi k2.6 (its API fixes it).
- Never send parallel brain requests: Kimi throttles bursts. Retry one request at a time, Claude first, then Kimi.
- CSS modules break under the turbopack `*.css` rule in `next.config.ts`. Use plain CSS files with prefixed class names (`toy-*`, `stg-*`).
- On `/stage` the wall is fed through `lib/wall-bus.ts`. Never subscribe to `wall:<child>` twice on one page.
- Only the Coordinator calls `/api/reset` while builders test: it wipes the shared chat and turns.
- Builders share the Playwright browser, so each one opens its own context.
- The self-test modes `script`, `bubbles` and `offscript` append to `docs/SELFTEST.md`; `all` overwrites it.
- Commit `pnpm-lock.yaml` with any package change, or Vercel's frozen install fails.
- `NEXT_PUBLIC_*` values are inlined at build time: client code must read them as literal `process.env.NEXT_PUBLIC_...`, and a build without them is a no-keys build.
- If a key arrives in chat, write it to `apps/web/.env.local` and never echo it. The repo is public.

## Product decisions

- Ages 5 to 8, one simple general level. The home language is Hindi mixed with English, the bridge to English; Nani writes Hindi in Roman letters.
- Nani is open: she answers any question with one true fact, speaks in two short sentences and a question, plays the game inside anything the child says so she never sounds pre-recorded, is kind, and says she is an AI Nani.
- Parents have no settings or toggles: all guidance happens in the group chat. The agents talk casually and never mention files.
- Reminders are always set by a parent, never unprompted. A call to a parent starts only after the child's clear yes.
- Waiting: no spoken fillers, only a calm reaction at the send tap, and soft wait music only when Nani is late (2.5 s; at 8 s she says "Ek baar phir bolo").
- Memory is demo-level ("Yesterday you...", "What did we do today?"). The progress report matters a lot to the founder.
- Every demo moment has a personal touch: Papa's mangoes become M for Mango, and the roar goes to Mumma.
- Honest notes: Nani's voice is a library stand-in, and the earlier weeks in the report are sample history.

## Builder rules

1. **Start from fresh main** in your worktree (`git fetch origin && git checkout -B <branch> origin/main`), then write `.kit/lane.json` with your lane's folders if the Coordinator has not.
2. **Env:** link the main checkout's packages (`ln -s <main>/node_modules node_modules` and the same for `apps/web/node_modules`, or `pnpm install` once if links fail) and copy `<main>/apps/web/.env.local` into your `apps/web/` (gitignored; values may be quoted). Never print, log or commit a key.
3. **Read first:** docs/CONTRACTS.md, the docs/spec/ file for your area, and `apps/web/AGENTS.md` plus the matching guide in `apps/web/node_modules/next/dist/docs/` before writing Next.js code.
4. **Stay in your lane.** Do not edit the shared layer or add dependencies; if you need a shared change, say so in your hand-back and the Coordinator makes it.
5. **Dev server on your own port:** `pnpm --filter web dev --port <port>`.
6. **Supabase is shared with production.** Never call `/api/reset` and never delete rows you did not create. Test rows are fine.
7. **The founder may be asleep.** Never ask questions; pick the simplest option that works on stage and note it in the hand-back.
8. **Before handing back:** `pnpm --filter web build` passes, plus one quick check that proves the feature works; preview URLs sit behind the Vercel login, so test locally. The app must still start with no keys.
9. **Commits** end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (or the model you run on). Do not merge; the Coordinator merges.
10. **Hand back in five lines or fewer:** the branch, what works and the command that shows it, what you measured, anything left.

## Commands

App (from the repo root):

```
pnpm install                      # once; pnpm 10.33.2
pnpm dev                          # http://localhost:3000, keys from apps/web/.env.local
pnpm build                        # what Vercel runs
docker compose up --build         # http://localhost:3000; no .env = no-keys mode, a root .env = with keys
curl -X POST https://tutor-nani-bharat.vercel.app/api/reset            # restore the seed and warm up (Coordinator only)
python3 -I scripts/selftest/selftest.py script --runs 2               # the 15-step stage script on production
python3 -I scripts/selftest/selftest.py bubbles | offscript | all     # one at a time
```

`/preflight` checks the Supabase, ElevenLabs, Anthropic and Kimi keys and the credit left; run it before any demo, then the self-test, then a reset.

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
