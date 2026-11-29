# TN-02 · Learner Mode for Wispr Flow

> **Not run on its own.** Brief TN-03 (`docs/briefs/TN-03-kid-learner-model-8h.md`, 30 Nov) folds this brief into the 8-hour run and wins where the two differ. TN-03 cites this brief's sections 5.2 to 5.7 for detail.

Written 30 Nov 2026, about 02:00 IST, by the thinking partner (the claude.ai Project). Size **L**. Mode: **unattended**. The Coordinator runs it after the scout and the Flow settings work (both sent at about 01:40) are pushed.

## 0. How to read this brief

- **Read first:** in `docs/thinking-partner/`: NOW.md, DECISIONS.md, OPEN.md, RESEARCH.md (the scout's ASER findings land here), CHECKLIST.md, DEMO.md. Then docs/briefs/TN-01-wispr-flow-layer.md (this run reuses its gates and run control), CLAUDE.md, docs/CONTRACTS.md, docs/spec/nani.md, docs/spec/flow-settings.md.
- **Names.** These four words are easy to mix up:
  - **Wispr Flow** is the company and the dictation product. It is the customer this brief builds for.
  - **OpenAI Whisper** is an open speech-to-text model. It is only one of the systems we test.
  - In the founder's voice notes, "Whisper" means Wispr Flow.
  - **ASER** means the public children's reading dataset (GitHub `PrathamOrg/ASER-Dataset`). The ASER 2024 survey in problem.md is a separate thing.
- **When two things disagree:** (1) the hard limits in §2 win; (2) then the founder's direction in §1; (3) then DECISIONS.md; (4) then this brief's calls in §3. Log every conflict.
- **Log your calls.** Every call goes into DECISIONS.md as a row that starts "TN-02 run call:".
- **The founder is away.** Ask nothing, with one exception: the Wispr Flow key presses in §5.6, and only if computer use cannot press them. Make the call, log it and keep moving.

## 1. Goal

**What we build.** "Learner Mode for Wispr Flow" is something Wispr Flow can put in its product to win India's children: kids learning English through their home language, who will go on to use Flow for everything else.

**Why it is needed.** Dictation is built to fix what you said. For a child learning English, the mistake is the point. Flow writes "Moon" when he said "mun", and a teacher needs to know he said "mun".

**What Learner Mode does.** Wispr Flow types what the child meant. Learner Mode hears how he said it, says whether he got the word right, and gets better for each child over time.

**Nani is the first app on it.** She now corrects pronunciation gently, because she has the audio as evidence.

**The founder's direction (29 and 30 Nov):**

- **Who it is for.** The target customer is Wispr Flow, the company. The headline is the solution they can use, not Nani's AI.
- **What to build.** Version A: a children's speech benchmark, a trained Learner Judge, the Learner Mode API and the data engine, all shown on their own screen at `/wispr-flow`. That screen is a sibling of the kids' 📈 report.
- **Pronunciation.** Nani corrects pronunciation.
- **Which audio goes where.** ASER's clips are for training and the benchmark. Clips from Nani's sessions with real children are for the demo only and never train anything.
- **Testing Flow itself.** Flow can't be tested in bulk without its API. The founder has given Claude Code access to the page and the Mac to run a Flow sample itself (§5.6).
- **ElevenLabs** has enough API credit.

### Done means

1. **The Kid Bench runs on ASER clips, split by child.** It covers OpenAI Whisper, the Vaani Hindi Whisper for Hindi clips, ElevenLabs Scribe with and without its word list, and a Wispr Flow sample. For each system it reports:
   - accuracy on clips the child read correctly;
   - letter accuracy;
   - the snap rate on misread clips;
   - for Hindi, which script the system writes in.
   
   Every number is in `content/wispr-bench.json`, written by one command.
2. **The Learner Judge (M1) is trained on ASER's labels and runs live inside the app.** Its accuracy on held-out children is reported next to the 86% baseline from the dataset's paper.
3. **`POST /api/learner` works with keys and answers "key not set" without them.**
4. **The data engine works.** Each check updates the child's word profile, and the profile writes suggested words for Flow's Dictionary. Text and verdicts are stored; audio is never stored.
5. **In Nani,** a Flow dictation or a paw turn also gets a Learner Mode check on the day's words. The wall shows a word card, and Nani corrects gently on her next line. Her first sentence is not slower.
6. **`/wispr-flow` is live and polished, and renders without keys** from the committed JSON.
7. **The Wispr Flow sample is in the bench,** marked "indicative".
8. **The final main passes the gates in §7 on production.** Docs and the end-of-run report are done (§10).

§6 sets the order, so that whatever lands first is the most valuable.

## 2. Hard limits

- **TN-01's hard limits all apply.** Main always works. Lanes build on branches, and the Coordinator merges only when the gates in §7 pass on a preview or on production. One attempt per risky fix. Commit at real time. Scan for keys before every push. Never touch other projects. Keep the Mac awake. Plus everything in CLAUDE.md.
- **Stop rule, the same as TN-01:** 4 hours, or weekly usage at the start plus 8 points, whichever comes first. At the stop, finish the current merge or revert it.
- **Disk:** about 8 GB was free at 01:00.
  - Never let free space fall below 5 GB.
  - Keep the ASER subset, the models and their caches in one folder outside the repo, and delete what this run no longer needs.
  - Clean only this run's own files.
  - If a step needs more disk than that allows, skip it and log it.
- **Children's audio:**
  - Never store audio from a session; store text and verdicts only.
  - Never play ASER audio on any page.
  - Never send any child's audio anywhere except the speech-to-text call that checks it.
- **ElevenLabs:** batch Scribe work stops if credit falls below what Nani needs to speak (TN-01's reserve of 50,000 characters).
- **Wispr Flow settings:** change none except those the settings sheet already applied with the founder's OK (DECISIONS 47).
- **Playing clips through the speakers at night:** keep the volume moderate.

## 3. Calls in this brief (log each as a run call)

- **C1. Where the numbers come from.** `content/wispr-bench.json` holds every bench number, and `content/learner-judge.json` holds the judge's weights, feature list and metrics. The page, the README, the deck and the video read them. They are refreshed by one command.
- **C2. One copy of the feature code.** The features live only in `apps/web/lib/learner/features.ts`. Training reads features computed by that code, so the live judge and the trained judge can never drift apart. The model is small enough to run inside the Next.js route, such as logistic regression or a few shallow trees exported as JSON. No Python on Vercel.
- **C3. The live judge uses the same hearing it was trained on.** It trains on Scribe transcripts made without a word list, which is the transcript the live route gets. OpenAI Whisper features are an offline extra only.
- **C4. Talking about the data.**
  - The page and the pitch say "a public dataset of Indian children reading aloud". There is no credits block (founder, 30 Nov).
  - The README's data note and the download script give the dataset's address, because the script needs it and a benchmark must say where its clips came from.
  - The founder may strike the README line.
- **C5. Pronunciation feedback replaces DECISIONS 34 when there is audio evidence.** Nani corrects only the day's words, once per word, warmly, on her next line. With no audio check, the old rule stands: praise the idea.
- **C6. The check never slows Nani.** It runs alongside her reply. The wall card appears when the check returns, and Nani's next turn gets the result as context.
- **C7. The Wispr Flow sample is a live loopback, marked "indicative".** Clips play through the Mac's speakers into Flow with the settings as the sheet set them (Hinglish), on a capture page that does not send anything to Nani.
- **C8. M2, a kid-adapted OpenAI Whisper, is a stretch.** It runs only if a cloud GPU account is already set up on this Mac. Otherwise it is skipped and logged.

## 4. The data: ASER

What is known on 30 Nov (the scout's RESEARCH.md findings win where they differ):

- **What it is.** 5,301 children aged 6 to 14, 81,330 labelled clips, about 123 hours: Hindi 53.7 h, Marathi 22.5 h, English 47.3 h. In English, the children read sentences, words, capital letters and small letters. In Hindi and Marathi, they read stories, paragraphs, words and letters.
- **Layout.** `Data/` holds one folder per child, with audio files and one JSON file. Each JSON has `ageGroup`, `studClass`, `nativeProficiency`, `englishProficiency`, and a `sequenceList` of items. Each item has `que_id`, `que_text` (the text to read), `isCorrect`, `noOfMistakes` and `recordingName` (the clip). There are also `Sample Sets/` and `Complete Vocabulary.xlsx`.
- **The baseline to beat.** The dataset's paper used a commercial speech-to-text service plus a random forest: 86% accuracy on English sentences, and it says field use needs over 95%.
- **Download risk.** The repo has a `.gitattributes` file, so the audio is probably in Git LFS, and a repo's LFS bandwidth can run out. If the audio cannot be fetched:
  1. look for a public mirror (for example on Hugging Face);
  2. try `Sample Sets/`;
  3. if neither works, build the page, the API and Nani's correction on live sessions alone, mark the bench as pending, log it and put it first among the founder asks.

**The subset to use, sized to the disk:**
- English: all four item types.
- Hindi: letters and words.
- No Marathi.
- Hold out about a fifth of the children for test, split by child folder so no child is in both sets.
- Balance correct and misread items in the test set and report the balance.

## 5. Design

### 5.1 Kid Bench (`scripts/learner/`, output under `out/learner/`, numbers in `content/wispr-bench.json`)

- **Systems:**
  - OpenAI Whisper small, run locally with whatever the scout found works on this Mac (whisper.cpp, MLX or faster-whisper). Large-v3-turbo too, only if the disk allows.
  - The Vaani Hindi Whisper small for the Hindi clips.
  - ElevenLabs Scribe `scribe_v3` without keyterms, and again with that item's word as a keyterm. The difference shows whether biasing towards the word hides mistakes.
  - Wispr Flow: the indicative sample from §5.6.
- **Metrics, per system, by language and item type:**
  - **Accuracy on correct readings:** an exact match after normalising, plus WER and CER against `que_text`.
  - **Letter accuracy:** count "em", "M." and "m" all as M.
  - **Snap rate:** on clips marked misread, how often the system's text equals `que_text`, so the mistake is hidden. This is the headline metric for Wispr Flow.
  - **Script:** for Hindi, the share of outputs in Devanagari versus Roman letters.
  - **Latency:** where it can be measured.
- **What to record.** Write n, the number of children, the ages and the split next to every number.

### 5.2 The Learner Judge, M1 (`apps/web/lib/learner/`, `scripts/learner/train_judge.*`, `content/learner-judge.json`)

- **Input:** the target text and Scribe's transcript of the clip made without a word list. Use duration and word timings if the response has them.
- **Output:** correct, close or wrong, with a score and the closest word heard.
- **Features** (C2): normalised character and word edit distance, a phonetic match such as Double Metaphone or one shared letter-to-sound rule implemented once, a length ratio, whether the target was found as a separate word, and Hindi-for-English. That last one means he said the Hindi word in place of the English one (Chand for Moon); keep a small table of the bridge words for it.
- **Model:** a small classifier trained on `isCorrect`, with "close" taken from `noOfMistakes` where it is 1, or a score band. Evaluate on held-out children: accuracy, balanced accuracy and F1, overall and by item type. Compare English sentences like for like with the 86% baseline.
- **Model card:** `docs/learner/MODEL_CARD.md` covers the data, the split, the metrics, the limits, and the label "research prototype".

### 5.3 The Learner Mode API (`apps/web/app/api/learner/route.ts`, `apps/web/lib/learner/`)

- **Request:**
  - `audio`, a 16 kHz mono WAV or WebM;
  - `flowText`, the text Flow (or the paw) produced;
  - `targets`, optional (by default, today's bridge words from the planner and any it finds in `flowText`);
  - `lang`;
  - `child`, which defaults to aarav.
- **Steps:** a Scribe verbatim pass with no keyterms, then the judge on each target, snap detection (Flow's text has the target but the verbatim pass does not), a one-line hint ("oo lamba: Mooon"), and suggested Dictionary words.
- **Response:** `{verbatim, intended, checks: [{target, verdict, score, heard, snap, hint}], dictionary: [...], ms}`.
- **Storage:** the result, text only, goes into the child's word profile (§5.5).
- **Without keys:** it answers "key not set" for ElevenLabs. The judge's weights still load, and the page still renders.
- **Contract:** write this in docs/CONTRACTS.md first, on `lane/contract2`, before any lane starts.

### 5.4 In Nani (`lib/hearing/`, `lib/turn/`, the wall, `/api/turn`, the persona)

- **Shadow recording.**
  - On /stage and /toy, keep a short rolling buffer of the mic after the setup tap. Flow and Chrome can share the Mac's mic.
  - When Flow's paste lands, cut the line: from the end of Nani's last audio, or about 12 s back, up to the paste. Trim silence. Skip it if there is under 0.3 s of speech.
  - Paw turns already have their audio.
- **The check.** Post to `/api/learner` alongside the turn; the turn never waits for it (C6).
- **The wall.** A word card shows the target, a 1 to 3 star verdict and "say it with Nani". Add it as a new wall cue type that the wall renders.
- **The next turn.** The client sends the latest checks as a `learner` field, an additive change to `/api/turn`. The prompt gets one line: "Word check: Moon — he said 'mun' (close)".
- **Persona line (C5, one attempt).** "When a word check says he said today's word close or wrong, say it once slowly and warmly and ask him to say it with you ('Mooon! Mere saath bolo: Moon!'); praise the try. When it says correct, praise it by name. Never correct a word more than once, never correct anything without a check." The step 13 line (DECISIONS 28) and the counting line stay.
- **Page log.** A new `learner` event: `{at, target, verdict, heard, snap, ms}`.

### 5.5 The data engine

- **The per-child loop.** Each check updates Aarav's word profile: words he says well, words in progress, how he says them, and the snaps caught. The profile writes:
  - suggested words for Flow's Dictionary (`docs/wispr/dictionary.csv` gets a per-child section from `scripts/wispr/export.mjs`);
  - a line for the Lessons agent's planner (more practice on words in progress);
  - and, later, the Flow API's `dictionary_context` for each turn once access exists (TN-01 §4).
- **The loop across all children.** The bench, the judge and the anonymised session counts feed the findings for Wispr Flow on the page.
- **Storage.** Use existing tables if the profile fits (for example JSON on the turn row or a progress row). Otherwise add one table through the baseline migration, idempotent and non-destructive. Make it work in the no-keys in-memory store too.

### 5.6 The Wispr Flow sample (the Coordinator, with computer use; C7)

- **A capture page.** `/wispr-flow/bench` is a focused text box that logs each paste with its clip ID and timestamps, and sends nothing to Nani.
- **The clips.** Fifty from the test children: 20 letters, 15 words and 15 sentences, half read correctly and half misread.
- **The loop, for each clip:**
  1. press Flow's key (the one the settings sheet set);
  2. play the clip with `afplay` at moderate volume;
  3. press the key again;
  4. wait for the paste or a timeout;
  5. go to the next clip.
- **Record** Flow's settings (language, cleanup) with the results.
- **One attempt at the automation.** If computer use cannot start Flow, keep the capture page ready, add a founder ask ("press the Flow key for each of 50 clips on /wispr-flow/bench"), and carry on.
- **The results** go into `content/wispr-bench.json` as "Wispr Flow (indicative, n = 50, played through speakers, Hinglish)".

### 5.7 The screen: `/wispr-flow` (`apps/web/app/wispr-flow/`, `apps/web/components/wispr-flow/`)

A polished, public page, linked from the stage's top band (beside 📈) and from `/pitch.html`. It must look right full screen at 1440×900 and render without keys. Read the dataviz skill and the frontend-design skill before building it. Sections, in order:

1. **Hero.** "Learner Mode for Wispr Flow", one line on what it does, and three numbers: the snap rate, the judge's accuracy against 86%, and the children and clips tested.
2. **What dictation hides.** A short explanation of the snap, with three text examples: the target word, what each system wrote, and the verdict.
3. **Kid Bench.** Charts by system, item type and language, with n, the number of children and the split under every chart. Flow is labelled indicative.
4. **The Learner Judge.** What it does, accuracy on held-out children against the baseline, a small confusion chart, and a link to the model card.
5. **The data engine.** An animated diagram of the per-child loop and the loop across all children (§5.5).
6. **Live.** The Learner Mode checks from this session as they happen, over Realtime: word, verdict, what Flow wrote, what he said.
7. **For Wispr Flow.** What Flow could ship: a Learner Mode switch (what he said, what he meant, and the gap); children's profiles held by a parent; per-child dictionary context on each turn; the judge as a post-processor. Then the API card and downloads (dictionary CSV, judge JSON, bench JSON).
8. **Why kids, and why now.** India's children learning English by voice, with only sourced numbers from problem.md. Flow's own terms put children behind a parent's account (business terms: not for children under 13; consumer terms: under-18s may need a parent to accept), and Learner Mode is built for exactly that. Sources go in LOOKUPS.md.
9. **Honest notes.** It is a research prototype. The Flow numbers are indicative. The clips come from a public dataset of Indian children reading aloud. No session audio is stored.

### 5.8 Known traps

- **Everything in TN-01 §5.8 still applies,** especially:
  - the shared database (reset production after any preview gate that does not end in a merge);
  - the preview bypass;
  - one gate at a time;
  - persona lines move every reply.
- **The mic buffer must never record Nani.** Start the cut after her audio ends.
- **Bench runs are long, so run them from a frozen worktree** (CLAUDE.md, long runs on frozen code), and write results as they go so a stop loses nothing.
- **Normalisation decides every metric.** Write it once (case, punctuation, letter names, Hindi script) and use it everywhere.

## 6. Lanes, in priority order

Run at most three builders at once, plus the text lane.

| # | Lane | Agent | Folders | Work |
| --- | --- | --- | --- | --- |
| L0 | Data and bench | builder-fast | `scripts/learner/`, `out/learner/`, `content/wispr-bench.json` | §4 subset and split; §5.1 runs and metrics |
| L1 | Learner Judge | builder | `apps/web/lib/learner/`, `scripts/learner/train_judge.*`, `content/learner-judge.json`, `docs/learner/` | §5.2; it needs L0's Scribe transcripts |
| L2 | Learner Mode API and the data engine | builder | `apps/web/app/api/learner/`, `apps/web/lib/learner/` (with L1), storage per §5.5 | §5.3, §5.5 |
| L3 | The screen | builder (frontend-design) | `apps/web/app/wispr-flow/`, `apps/web/components/wispr-flow/` | §5.7; it can start at once against the JSON shapes in the contract |
| L4 | In Nani | builder, plus the Coordinator for the persona and the shared layer | `lib/hearing/`, `lib/turn/`, `components/wall/`, `app/api/turn/`, `content/seed.json` | §5.4 |
| L5 | The Wispr Flow sample | the Coordinator, with computer use | `/wispr-flow/bench` (L3 builds the page) | §5.6, after L0 has the test clips |
| L6 | Docs | builder-fast (text work) | README.md, `docs/spec/learner-mode.md`, `docs/deck/deck.yaml`, `docs/video/shot_list.md`, docs/LOOKUPS.md | §10 docs |
| L7 | M2 (stretch) | builder | `scripts/learner/m2/` | C8, only with a cloud GPU |

**Merge candidates, in order:**

1. `lane/contract2`, L0, L1 and L3, plus L6 so far. The `/wispr-flow` page goes live with real numbers.
2. L2 and L4. Nani corrects pronunciation, and the live strip works.
3. L5's numbers, as a JSON update, plus the docs.
4. L7, if it ran.

Rebase each candidate on main before its gate.

## 7. Gates (TN-01 §7, plus G4)

- **G1. The 15-step self-test through the page, 15 of 15** (`script --via flow --runs 1` on the preview, bypass on). Step 16 is reported. It must still pass with the shadow recording and the persona line in.
- **G2. The no-keys Docker check on a fresh clone,** now with `/wispr-flow` among the pages: it renders from the committed JSON with no page errors. `/api/learner` answers "key not set".
- **G3. `pnpm build` and the key scan.**
- **G4. Learner smoke (with keys, on the preview).**
  - `/api/learner` runs on 20 held-out ASER clips and returns a verdict for each, and the agreement with the labels is reported.
  - The page's live strip shows a check from one line typed through `/stage`'s Flow path.
- **The rest is as in TN-01:** after a merge, a one-line production smoke and NOW.md; a failed smoke means `git revert -m 1`.

## 8. Run control

As in TN-01 §8, with these changes:

1. **Before anything else,** read the scout's ASER and Mac findings in RESEARCH.md. If they are missing, run the scout first: read-only, and nothing over 1 GB.
2. **Note T0 and U0,** keep the Mac awake for the whole run, check the disk (§2), run `/preflight`, and check the bypass secret.
3. **The baseline:** `script --via flow --runs 1` on production.
4. **Write the contract on `lane/contract2`,** add the PLAN rows, then dispatch L0 and L3 at once. Dispatch L1 when L0 has transcripts, L2 with L1, and L4 after the contract. L5 runs when the test clips exist.
5. **Wind-down and stop,** as in TN-01.

## 9. Stretch, only with the core merged and budget left

1. **M2 (C8).** LoRA on OpenAI Whisper small, using clips read correctly with `que_text` as the transcript. Report WER on held-out children before and after, and the snap rate before and after, because training on correct readings may hide more mistakes. Report it honestly either way.
2. **A "Words he said" card in the parents' 📈 report,** from the word profile.
3. **Run the bench on the Hindi letters with the Hinglish versus Devanagari question,** for the Wispr Flow suggestions.

## 10. End of run

**Docs:**
- Rewrite NOW.md and HANDOFF.md.
- DECISIONS.md gets the run calls, plus a row noting that DECISIONS 34 is replaced (C5).
- OPEN.md gets new rows.
- LOOKUPS.md gets the ASER facts, Wispr Flow's age terms, the Kid-Whisper numbers and the Vaani models, each with a date and a source.
- CONTRACTS.md and `docs/spec/learner-mode.md`.
- README section "Learner Mode for Wispr Flow", with its numbers and the one command that reruns the bench.
- deck.yaml gets a Learner Mode slide.
- The shot list gets the `/wispr-flow` shot.
- `docs/verify/TN-02-run.md` records the gates, the numbers and the timings.

**Report in the session**, short and voice-friendly:
- what was built;
- the headline bench numbers: the snap rate for each system, letter accuracy, and the judge against 86%;
- the Wispr Flow sample result;
- each check, pass or fail;
- the live URLs (`/wispr-flow` and `/stage`);
- new code line counts;
- what is merged and what sits on branches;
- time, usage, disk and ElevenLabs used;
- what the founder must do.

## Sources (checked 29 and 30 Nov 2026)

- **ASER dataset:**
  - the paper: https://arxiv.org/pdf/1912.04381
  - the repo: https://github.com/PrathamOrg/ASER-Dataset
- **Kid-Whisper** (fine-tuning OpenAI Whisper on children's speech): https://github.com/ahmedadelattia/whisperKids; https://arxiv.org/abs/2309.07927
- **Project Vaani open speech models:** https://vaani.iisc.ac.in/models
- **Wispr Flow's terms:**
  - consumer terms: https://wisprflow.ai/terms
  - business agreement: https://wisprflow.ai/legal/msa
  - data controls: https://wisprflow.ai/data-controls
- **The Wispr Flow facts in TN-01** (its Sources section).
