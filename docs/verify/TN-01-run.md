# TN-01 run log: the Wispr Flow layer (unattended)

Brief: `docs/briefs/TN-01-wispr-flow-layer.md`. Coordinator: one Claude Code session (Opus 5.5). Every call this run makes is a "TN-01 run call" row in `docs/thinking-partner/DECISIONS.md`.

## Start (section 8)

- **T0:** 29 Nov 2026, 17:08 IST. Start commit on main: `44c663a` (the brief's own push; office hours' push e4cfc02 is its parent, so no new DECISIONS or OPEN rows to read).
- **U0:** weekly usage 15% (all models, read from the app's usage card; resets 4 Dec). **The stop:** 21:08 IST or 23% weekly, whichever comes first.
- **Mac awake:** `caffeinate -dimsu -t 15300` running from 17:09.
- **Disk:** 9.5 GB free on the home volume, already below the 20 GB floor at T0. This project's own leftovers are next to nothing (no worktrees, no `.next`, `out/` 12 KB; none of the Docker images are this project's), so nothing was cleaned. Founder ask. The run keeps its own use small: linked `node_modules` in every worktree, `.next` deleted after each build, no Docker build below 6 GB free.
- **Preflight (17:12):** Supabase 200; ElevenLabs 90,786 characters left (80,325 of 171,111 used, creator tier); Anthropic `claude-haiku-5-5` 200; Kimi `kimi-k2.6` 200, balance 11.52; `BRAIN_PROVIDER=claude`.
- **Bypass (trap 9):** the project had no Protection Bypass for Automation secret. One was made through the Vercel API (note "TN-01 self-test automation") and kept in `apps/web/.env.local` as `VERCEL_AUTOMATION_BYPASS_SECRET`, never printed. Checked: a protected deployment answers 302 without the header and 200 with it.

## Baseline on production (17:11, before any change)

`python3 -I scripts/selftest/selftest.py script --runs 1` on https://tutor-nani-bharat.vercel.app:

- **13 of 15.** Step 10 (count both) and step 13 (the call after "Haan!") failed.
- Median `firstSayMs` 2,403 ms over 11 voice turns; 4 of 11 would start the wait music; no Kimi stalls; reminder 0.89 s after Routine's reply. Wall time 88 s.
- Step 10: Nani said "Ek, one! Do, two! Teen, three!" with no `[[count … both]]` marker. Step 13: no `[[call mumma]]` after "Haan!" (a cheer instead).
- **Reruns alone** (`--steps N --no-reset --no-report`): step 13 passed; step 10 failed again (no count at all, no House rules note). So step 10 is an existing failure on production, twice in a row; step 13 was variance.
- What follows: no candidate can pass 15 of 15 while step 10 fails on the seed's persona, so the counting line (one attempt) goes in `lane/contract`, ahead of L3's other persona lines (DECISIONS, run calls).

## Lanes

| Lane | Branch, last commit | Back | Result |
| --- | --- | --- | --- |
| Contract (Coordinator) | `lane/contract` ae2b32a | 17:20 | `source`, the page log, `[[bye]]`, the dictation interface, the counting line |
| L5 Words and docs | `lane/docs` 94e3a44 | 17:43 | all 8 items |
| L1 Hearing | `lane/hearing` f8ccc47, then 5228060 (the reviewer's focus fix, by the Coordinator) | 17:48 | 30 of 30 and 28 of 28 checks without keys |
| L0 Gates | `lane/gates` df799dc | 17:51 | the bypass, `--via flow`, `docker-check.sh` |
| L2 Turn client | `lane/turn` a265985, then `lane/turn-default` 3019cb3 | 17:55, 18:28 | 15 harness cases; then the default, old loop deleted |
| L3 Nani's side (Coordinator) | `lane/nani` 5c2ab92, a079433 | 17:24, 18:12 | checked on its preview (bye, source, the session note); the reminder-answer fix |
| L4 Parents' dictation | `lane/chat-dictation` cbfa6ac | 18:12 | 98 checks without keys |
| L6 Flow API | not started | | cut (usage) |

## Gates

ElevenLabs characters: 90,786 at 17:12, 87,770 before candidate 1's gate, 86,056 before its second tree, 82,741 at 18:36 and 81,466 at the end (about 9,300 used by the whole run; the reserve is 50,000).

| Candidate | Tree | G3 (build, scan) | G2 (no-keys Docker) | G1 | Verdict |
| --- | --- | --- | --- | --- | --- |
| 1 (contract, L0, L1, L5) | 0b93892 | pass | 10 of 10 | API mode 15 of 15 (first attempt crashed in 2 s: the candidate's worktree had no env file, nothing written); median `firstSayMs` 2,082 ms; `--via flow` (not gating) 13 of 15 | rebuilt after the reviewer's blocker |
| 1, rebuilt with the focus fix | cab1a33 | pass | 11 of 11 | API mode 15 of 15, median `firstSayMs` 2,205 ms (n=11), wait music 2 of 11; a page check: the box takes the cursor back after button clicks, the composer keeps it | **merged 18:10** (e4f708b); production smoke: step 1 through `/stage` passed, paste to first sentence heard 1,839 ms |
| 2 (L3, L4, reminder fix) | 03f6a3b | pass | pass | **`--via flow` 15 of 15 plus step 16**; the API mode once: 14 of 15 (step 13, no call cue), step 13 passed on its rerun; API median `firstSayMs` 2,277 ms | **merged 18:21** (b487fec); production smoke passed (2,157 ms) |
| 3 (L2 default, old loop deleted) | b593201 | pass | pass | **`--via flow` 15 of 15 plus step 16** | **merged 18:35** (405ee7f); production smoke passed (2,884 ms, one sample) |

Production was reset after each smoke check, and after the L3 checks on its preview (trap 8).

**The final main on production (53140e6, 18:43 to 18:49):**
- **Through the page:** `script --via flow --runs 1` on https://tutor-nani-bharat.vercel.app passed **15 of 15 plus step 16**. Paste to first sentence heard: median 1,934 ms, p90 2,397 ms (n=11). `firstSayMs`: median 1,628 ms, p90 2,129 ms (n=12). `firstVoiceMs`: median 1,632 ms. No turn started the wait music (0 of 12).
- **Docker and build:** `docker-check.sh main` passed every check, in 36 s. `pnpm build` passed.
- **The parents' dictation, with keys:** checked on production `/stage` before that run. A dictation into the chat composer showed the countdown. It sent exactly once, as Mumma, and House rules replied. The cursor then went back to Nani's line box. The self-test's reset then cleared the message, and production was reset again at the end.

**Gate cycle time:** a full cycle takes about 6 to 7 minutes on this machine: G3 (build and scan) about 10 s, G2 about 45 s, and G1 through the page about 4 to 5 minutes, or about 1.5 minutes in the API mode. The first cycle, candidate 1 at 17:52 to 17:56 in the API mode, took about 5 minutes including its crashed first attempt.

**End:** weekly usage 21% (U0 15%, stop 23%), at 18:50 IST. The run ended early because the work list was done, with L6 not started, not at the stop line.

## Timings (through the page, `--via flow`, real Meta+V pastes)

| Tree | Paste to first sentence heard | Send to first sentence arrived (`firstSayMs`) | Send to first sentence heard (`firstVoiceMs`) | Paste to send |
| --- | --- | --- | --- | --- |
| Candidate 1, old loop (0b93892) | median 1,880 ms, p90 2,600 (n=11) | median 1,586, p90 2,569 (n=12) | median 1,604, p90 2,575 | 402 ms |
| Candidate 2, old loop (03f6a3b) | median 2,160, p90 2,313 (n=11) | median 1,756, p90 1,968 (n=12) | median 1,763, p90 1,972 | 402 ms |
| Candidate 3, new turn client (b593201) | median 2,037, p90 2,867 (n=11) | median 1,636, p90 2,931 (n=12) | median 1,640, p90 2,938 | 402 ms |

The API path's `firstSayMs` (the self-test posts `/api/turn` directly with audio, so it includes speech-to-text): 2,403 ms at T0 on production, 2,082 and 2,205 on candidate 1, 2,277 on candidate 2. Through the page a Flow line skips speech-to-text, so send to first sentence is about 0.5 s shorter; the 400 ms quiet gap before the send adds most of it back. Parity for the new client: its medians sit within the spread of the two old-loop runs (1,586 to 1,756 ms `firstSayMs`), so no worse beyond noise. Key to paste was not measured: the page saw no Flow key in the gates (Chrome's paste has none); the founder's voice test measures it.

## Line count

From T0 (44c663a) to main (405ee7f): in `apps/` and `scripts/`, 4,105 lines added and 882 deleted across 42 files (19 new files; `talk-loop.ts`, `use-talk.ts` and `fillers.ts` deleted); `apps/` alone 2,714 added and 843 deleted; in the whole repo 5,962 added and 967 deleted. Round 2's own code in `apps/` and `scripts/` since 27 Nov: 1,561 lines on 28 Nov (no keys and Docker) plus this run's 4,105, about 5,700 (CHECKLIST 11).
