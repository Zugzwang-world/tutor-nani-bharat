# TN-03R · Resume TN-03 after the Mac restarted

Written 30 Nov 2026, 12:35 IST, by the thinking partner. It amends TN-03 for the rest of the run; where they differ, this file wins. The founder is awake today, so this is not an unattended run.

## Where the run stopped

The run started at 02:15 IST (T0; U0 30% weekly usage). The Mac restarted at about 03:00, and every background lane stopped.

**On GitHub:**

| What | Where | State |
| --- | --- | --- |
| The run log, PLAN rows, DECISIONS 81 to 92 | main 9971947 | done |
| The contract (types, the `word` cue, the `learner` page-log event, the guard and client stubs, the JSON schemas and placeholders, the record and profile routes) | `lane/contract3` 9224b42 | done, not merged |
| L0 data: the fetch, clips and manifest build, `normalize.py` with its 192 shared cases. Data lives in `/Users/hrishikesh/code/tutor-nani-bharat-data` | `lane/data` c2cb485 | done, not merged |
| L6 docs: the README section, `numbers.mjs`, BENCH, GUARD, the spec, the model card skeleton, the DEMO v2 draft and LOOKUPS. The generated blocks are still pending. | `lane/learner-docs` 761dd5d | partial |

**Not on GitHub.** These may sit in local worktrees on the Mac:
- L1a, models (`lane/models`);
- L1b, bench, judge and replay;
- L2, the cloud API and Kid Guard (`lane/learner-api`);
- L3, Nani (`lane/nani-learner`);
- L4, the screen (`lane/wispr-flow-page`).

**The GPU queue never started.** It was waiting for L1a's 50-step timing. So there are no baselines, no training, no judge and no bench numbers.

**Budgets at the stop:**
- **Disk:** 7 GB free after deleting the class 4 and 5 clips. That is under the run's 10 GB floor.
- **ElevenLabs:** 63,266 characters left. Scribe calls did not move the count.
- **The manifest:** 1,515 children in classes 1 to 3, about 22,500 clips (20.8 h). Test is 303 children and 4,494 clips. The misread rate is 45% for words and 20% for capital letters.

## What changes for the rest of the run

1. **The new stop.** 18:00 IST, or weekly usage at 60%, whichever comes first. The deadline is 23:59 IST tonight, and the evening belongs to real users, the video, the deck and the form. At the stop, finish the current merge or revert it, then write the report.
2. **Take stock first, and lose nothing.**
   - Run `git worktree list`.
   - For each lane worktree: list the commits not yet pushed and any uncommitted changes. Commit what exists as "WIP before restart" on its lane branch, push it, and note its state in the run log.
   - Re-dispatch each lane from where it stopped, with the cuts in point 4.
3. **Disk before any GPU job.**
   - Measure it.
   - Below 10 GB, ask the founder to approve deletions from a list of the largest folders outside the repo. He is awake. Delete only what he approves.
   - Never start the GPU queue below 10 GB. The cloud lanes can go on meanwhile.
   - Restart the disk monitor and `caffeinate`.
4. **Priorities.** Cut from the bottom when time or usage runs short:
   1. **The GPU path, which is the core of the founder's ask.**
      - The 50-step timing.
      - On test and dev: base whisper-small in transformers (the fair H1 baseline), and whisper.cpp as shipped and with the prompt. Vaani small on the Hindi test clips.
      - Kid ASR training. Size it from the timing so that evaluation and the judge still finish before the stop: at least one epoch, with checkpoints, and pick small or base by the timing.
      - Evaluation (H1), judge features and the Learner Judge (H2, H3), the replay aggregates, the JSON and the model card.
   2. **L2:** the Scribe subset baselines, Kid Guard, the cloud judge, `/api/learner`, and the on-device serve script.
   3. **L4:** a functional, clean `/wispr-flow` that reads the JSON. Polish only what a judge needs to read it easily.
   4. **L3:** Kid Guard in `/api/turn`, Nani's correction from learner checks, and the word card, with shadow recording as one attempt. If it puts the 15-step gate at risk, ship the guard and the correction on the paw path only.
   5. **L6:** docs filled from the final JSON, and DEMO v2.
   
   **Cut for today:**
   - **The Wispr Flow loopback sample, unless the founder is at the Mac and runs it attended.** The capture page and a founder ask are enough; the page marks Flow as "sample pending".
   - H5, large-v3-turbo, ReadNet, and the judge-style walkthrough. One verifier pass of DEMO v2 runs only if time remains before the stop.
5. **Merges.** The order is as in TN-03 §6, with the same gates (§7). The last merge lands before the stop. Run no gate and no production reset after the stop, because the founder's user sessions and the video use production.
6. **Asking the founder.** He is reachable today, so ask him only for:
   - disk approvals;
   - the Flow sample's key presses, if he wants that run;
   - a login or approval Claude Code cannot do.
   
   One line each.
7. **The report at the stop.** It covers TN-03 §10, plus an "evening list": what the founder does next, in order (real users, video, deck, form), with the URLs and the numbers that are ready to use.
