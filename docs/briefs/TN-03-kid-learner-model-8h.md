# TN-03 · The Kid Learner Model and Learner Mode for Wispr Flow (8-hour unattended run)

Written 30 Nov 2026, about 02:15 IST, by the thinking partner (the claude.ai Project). Size **L**. Mode: **unattended**, about 8 hours, in a fresh Claude Code session. **TN-03 is the run to execute.** It folds in TN-02 (Learner Mode for Wispr Flow): where the two differ, TN-03 wins, and TN-02's sections are cited for detail. UI and UX polish happen tomorrow, not in this run.

## 0. How to read this brief

**Read first:**
- In `docs/thinking-partner/`: NOW.md, DECISIONS.md, OPEN.md, CHECKLIST.md, DEMO.md, and RESEARCH.md, especially "Scout, 30 Nov 2026: the ASER children's speech data and local Whisper on this Mac".
- Then this brief, then docs/briefs/TN-02-learner-mode-for-wispr-flow.md and TN-01 (gates and run control).
- Then CLAUDE.md, docs/CONTRACTS.md, docs/spec/nani.md and docs/spec/flow-settings.md.

**Names, which are easy to mix up:**
- **Wispr Flow** is the company and its dictation product. It is the customer here.
- **OpenAI Whisper** is the open speech model we build on and test against.
- In the founder's voice notes, "Whisper" means Wispr Flow.
- **ASER** means the public children's reading dataset `PrathamOrg/ASER-Dataset`, not the ASER 2024 survey.

**When two things disagree:** (1) the hard limits in §2 win; (2) then the founder's direction in §1; (3) then DECISIONS.md; (4) then this brief; (5) then TN-02. Log every conflict and every call as a DECISIONS row that starts "TN-03 run call:".

**The founder is asleep.** Ask nothing. The one exception is the Wispr Flow key presses in TN-02 §5.6, and only if computer use cannot press them; even then, leave a founder ask and carry on.

## 1. Goal

### The founder's direction (30 Nov, 01:55)

- **What to build.** A backend model for Wispr Flow, aimed at children aged 5 to 8 in India who are learning English from their home language. It must actually work, be actually trained, and beat benchmarks that prove we did better in this niche.
- **Why Wispr Flow cares.** With a model like this, Wispr Flow could win this market. The children who start with it will use Flow for much else.
- **Scale.** It works with many children and gets better as each child uses it.
- **Guardrails.** It guards everything a children's product needs.
- **India.** The Indian side, Hindi to English, is covered. That is why Wispr Flow runs this hackathon in India.

### The agreed answers (founder, 01:55)

1. **The story.** The headline is Wispr Flow. The demo still walks a live Nani session first, and `/wispr-flow` is the payoff at the end.
2. **"The AI actually working"** means the Learner Judge and Nani's correction, plus the hearing: Flow in Hinglish and screening crude words. It also covers step 13's random failures.
3. **UI and UX in this run:** only the `/wispr-flow` screen, plus fixes the walkthrough finds.

### What we build: Learner Mode for Wispr Flow

**The insight.** Dictation answers "what did he say?" and fixes it for you. A child learning English needs a different question answered: did he say the word he was trying to say? Dictation hides that answer. We measure how often (the snap rate), train a model that answers it, and guard everything a children's product needs.

**The five pieces:**
1. **Kid Bench.** A benchmark on real Indian children reading English letters, first words and sentences, and Hindi letters and words. It covers OpenAI Whisper small (and large-v3-turbo if disk allows), the Vaani Hindi Whisper, ElevenLabs Scribe and a Wispr Flow sample.
2. **The Kid Learner Model.** It is built on OpenAI Whisper small and has two heads:
   - **Kid ASR,** a LoRA fine-tune on children's voices, which hears what he meant;
   - **the Learner Judge,** which verifies the target word against the audio.
   
   It runs on device on the stage Mac.
3. **Kid Guard.** It screens what children's speech turns into before anyone sees it: crude words, hallucinations and personal details.
4. **The Learner Mode API and the data engine.** Per-child profiles get better with use. A replay of hundreds of held-out children shows it working at scale.
5. **Nani as the first app on it, and the `/wispr-flow` screen.**

### Done means (in priority order; what lands first is what counts most)

1. **Kid Bench numbers in `content/wispr-bench.json`.** Held-out children, and the class 1 to 3 slice, for every system available.
2. **The Kid Learner Model trained and evaluated** against the hypotheses in §4.3, with a model card. The weights stay on this Mac (§2, licence).
3. **Kid Guard built and measured.**
4. **The API live,** with the cloud judge on Vercel and the on-device service on this Mac, **and the data-engine replay done.**
5. **Nani corrects gently with audio evidence,** and Kid Guard screens her input.
6. **`/wispr-flow` is live, functional and clean,** with polish tomorrow. Every number on it comes from the JSON.
7. **The Wispr Flow sample is in the bench.**
8. **A walkthrough as a judge would do it, fixes, the final gates on production, and the morning report.**

## 2. Hard limits

- **Every TN-01 and TN-02 hard limit still applies.**
  - Main always works.
  - Lanes build on branches; merge only after the gates in §7 pass.
  - One attempt per risky fix.
  - Commit at real time; scan for keys before every push.
  - Never touch other projects.
  - Never change Wispr Flow settings beyond the sheet.
  - No session audio is stored.
  - CLAUDE.md applies throughout.
- **The stop.** 8 hours, or weekly usage at the start plus 30 points, whichever comes first. At the stop, finish the current merge or revert it.
- **Disk.**
  - Free space was 20 to 22 GiB at 01:55.
  - **For this run the floor is 10 GB, not CLAUDE.md's 20 GB.** That is a run call, so log it. The founder may free more before the start.
  - Keep data, models and caches in one folder outside the repo, and delete what this run no longer needs.
  - Clean only this run's own files.
- **The ASER licence is CC BY-NC-SA 4.0** (README):
  - non-commercial use only;
  - credit required;
  - anything shared that is built from it carries the same licence.
  
  Therefore:
  - The audio, the clips and the trained weights stay out of git and off Vercel (under `out/` or the data folder), as the scout advised.
  - The ASER JSON carries device IDs, so they are never committed. Children are anonymised (`k-001` and so on).
  - The README, the model card and the page carry one credit line: "Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0." The licence requires it, which outranks the "no credits" call for the page.
  - The weights are a research demo under that licence. Wispr Flow would retrain with our recipe on its own consented data (§5.6).
- **Children's audio and safety:**
  - Never play ASER audio on any page.
  - Never send any child's audio anywhere except the speech-to-text or model call that checks it.
  - Never show crude or hallucinated text from a child's turn to the child or the parents.
- **ElevenLabs:** batch Scribe work stops if credit falls below what Nani needs to speak (TN-01's 50,000-character reserve).
- **The Mac:** keep it awake and on power. Run one GPU job at a time (§8).

## 3. Decided going in

**What TN-02 already settled.** TN-02's calls C1 to C8 stand. C4 is replaced by the licence credit line in §2. C8 changes as described under C2 below.

**TN-03 calls (log each one):**

- **C1. The Kid Learner Model builds on `openai/whisper-small`** with LoRA through transformers and peft on MPS. Time 50 training steps first:
  - if a useful number of epochs fits the training window, use small;
  - otherwise use whisper-base;
  - log the choice and the timing.
- **C2. M2 is no longer a stretch.** It is the Kid ASR head, trained on this Mac. The M4 with 24 GB runs Vaani small on MPS at about 0.2 s a clip (scout).
- **C3. The judge is a verifier.** It reads the audio together with the target and gives a score:
  - **features:** the kid model's log-likelihood of the target text, the log-likelihood of its own free decode, the difference between the two, the edit and sound distance between that decode and the target, the duration, the item type and the language;
  - **classifier:** a small one, trained on `isCorrect`, with thresholds chosen on the dev children.
- **C4. Never tell a child he's wrong unless sure.** Pick the "wrong" threshold on dev so that false alarms (a correct reading judged wrong) stay low, and report that rate. Between the thresholds, the verdict is "close": Nani says "phir se bolo", never "wrong".
- **C5. Two judges.**
  - The **on-device judge** (the Kid Learner Model, this Mac) is the real one.
  - The **cloud judge** (Scribe transcript features, TypeScript inside `/api/learner`, TN-02 C2 and C3) is the fallback on production.
  - The bench reports both.
- **C6. Classes 1 to 3 stand for "ages 5 to 8".** The dataset's `ageGroup` field is unreliable, so filter on `studClass`, as the scout said. Report the class 1 to 3 slice as "children in classes 1 to 3", and don't claim exact ages.
- **C7. New children, and some new prompts.** The English prompt set is small: 24 capital letters, 23 small letters, 28 three-letter words and 22 sentences. So hold out some prompts entirely, about a fifth of the words and of the letters. Report two test conditions: new children on seen prompts, and new children on unseen prompts.
- **C8. The weights stay on this Mac and the numbers go in git.** Upload to Hugging Face only if a token is already on the Mac, under CC BY-NC-SA 4.0. Otherwise leave it as a founder ask.

## 4. The science

### 4.1 Data

**Fetch.** The ASER zips come from raw GitHub, one per child. They are not in LFS.
- Start with all children in classes 1 to 3: about 1,800 children and about 260 MB of zips, per the scout's estimate.
- Add class 4 to 5 children to the training set only if training needs more clips and the disk allows.

**Convert.** The clips are AMR-WB in a 3GPP container, so convert each one to 16 kHz mono WAV with ffmpeg.

**Keep:**
- English: capital letters (CL), small letters (SL), words (W) and sentences (S);
- Hindi: letters (L) and words (WD);
- no Marathi;
- no paragraphs or stories, except as a stretch.

**Split by child:**
- train 70%, dev 10%, test 20%;
- stratify by class and region;
- write a manifest with one row per clip: an anonymised child ID, class, region, language, item type, `que_id`, `que_text`, `isCorrect`, `noOfMistakes`, the split, whether the prompt is held out, and the duration.
- `noOfMistakes` is a section total, and `200` is a placeholder, so never use it per clip.

**Normalise once, in one module.** Python and TypeScript must both pass one shared file of test cases, `content/learner-normalize-cases.json`. It covers:
- case and punctuation;
- English letter names in Roman letters ("ay", "bee", "em" for A, B, M) and in Devanagari (ए, बी, एम), since the Vaani model writes them that way;
- a capital and a small letter count as the same letter;
- Hindi: Unicode NFC and nukta and chandrabindu variants, plus Devanagari to Roman transliteration for comparing across scripts.

**Balance the test set.** Children misread only 8 to 12% of letters, against about 25% of words and sentences. Report the class balance with every metric, and get the snap-rate set from words and sentences first.

### 4.2 Systems and metrics (Kid Bench)

**Systems:**
- OpenAI Whisper small, base, in two runtimes:
  - through transformers on MPS, with the same decoding as the Kid ASR head (greedy, no prompt, the language set per item). This is the fair comparison for H1.
  - through whisper.cpp with Metal, as shipped. Report it separately.
- OpenAI Whisper small through whisper.cpp with the item's text as the prompt (`--prompt`), which is what a naive app would do. It shows biasing raising accuracy and the snap rate together.
- OpenAI Whisper large-v3-turbo at q5_0 (574 MB), only if disk stays above the floor.
- Vaani Hindi small, for the Hindi items, through transformers on MPS.
- ElevenLabs `scribe_v3`, without keyterms, and again with that item's text as the keyterm.
- The Kid ASR head (ours).
- Wispr Flow: the indicative loopback sample, n = 50 (TN-02 §5.6).

**Metrics, by language, item type, class 1 to 3 versus all, and seen versus unseen prompts:**
- **Accuracy on correct readings:** exact match after normalising, and CER.
- **Letter accuracy.**
- **Snap rate on misreads:** how often the system's text equals the prompt, which hides the mistake.
- **Script:** for Hindi, Devanagari versus Roman letters.
- **Hallucination flags:** text much longer than the speech in the clip.
- **Latency per clip on this Mac.**

**Next to every number,** write n clips, n children and the condition.

### 4.3 Hypotheses (set before training; a result counts only on held-out children)

- **H1, Kid ASR.** On classes 1 to 3, for English letters and words read correctly, the Kid ASR head beats base OpenAI Whisper small run in the same runtime with the same decoding: higher exact match and lower CER. Report it for seen and unseen prompts, and next to every other system.
- **H2, the judge.** On test children, the Learner Judge gets higher balanced accuracy than the shortcut a dictation system implies ("his text equals the prompt"), using base Whisper small and using Scribe. On English sentences it beats the 86% baseline from the dataset's paper; note that their test set differs. Report how far it is from 95%, the bar the paper says field use needs. Also report the false-alarm rate and the share of misreads caught.
- **H3, snaps.** Report every system's snap rate. Fine-tuning on correct readings may make the Kid ASR head snap more than the base model; report that honestly. Report how many of the misreads each dictation system hid that the judge recovers.
- **H4, Kid Guard.** Report the catch rate on a red-team set: crude words in Hindi and English, in both scripts, including the paw's mishearing on 29 Nov and hallucination-like phrases such as the scout's "go away and die". Report false alarms on clean test transcripts.
- **H5, stretch: getting better per child.** Replay each test child's items in order, biasing recognition with his own earlier words (keyterms or a prompt). Report the accuracy gained and the snap rate it costs.

**The scout's spot check of 14 clips is not evidence.** Never quote it as a result.

### 4.4 Training recipes

**The Kid ASR head:**
- LoRA on whisper-small, on the attention layers of the encoder and the decoder.
- Train on clips read correctly from the train children, with `que_text` as the text, the language token per item and no timestamps.
- Pick the checkpoint on dev CER, and stop early.
- Checkpoint often, so a stop loses little.
- Never look at the test split before the final evaluation.

**The Learner Judge head (C3, C4):**
- Features come from the Kid ASR head on train, dev and test clips.
- Train a classifier (logistic regression or a small gradient-boosted model) on the train children's `isCorrect`. Choose the thresholds on dev, then evaluate once on test.
- **Three verdicts:** correct, close or wrong.

**The cloud judge:** TN-02 §5.2, trained on Scribe-without-keyterms features from the same splits, as JSON weights for the route. Report it next to the on-device judge.

**Kid Guard:**
- **What it checks:**
  - a word list of crude terms in Hindi, English and Hinglish, in both scripts, including common mishearings; it lives in a file that is never shown on any page;
  - a hallucination check: words per second of detected speech, and text on a near-silent clip;
  - personal details: phone numbers and addresses, masked;
  - a Claude Haiku check for borderline text, with no temperature parameter.
- **What it returns:** `{text_safe, flags[]}`.
- **Where it runs:** before `/api/turn`'s brain sees any child text (Flow or paw), before the chat, the report or the page log store or show it, and on Nani's own replies (word list and topic rules).

### 4.5 Outputs

- **Numbers, in git:**
  - `content/wispr-bench.json`: every bench number, with its schema in CONTRACTS.md;
  - `content/learner-judge.json`: the cloud judge's weights and metrics;
  - `content/kid-model.json`: the model's summary (base, LoRA config, data counts, metrics, where the weights live);
  - `content/learner-engine.json`: the replay aggregates.
- **Docs:** `docs/learner/MODEL_CARD.md`, `docs/learner/BENCH.md` (method, results, limits, the licence) and `docs/learner/GUARD.md`.
- **One command reruns everything** from the manifest to the JSON: `uv run scripts/learner/run.py all`, with stages that can also run on their own.

## 5. The product

### 5.1 The Learner Mode API

- **The cloud route** `POST /api/learner` works as in TN-02 §5.3, with three changes:
  - Kid Guard runs first;
  - the response adds `engine: "on-device" | "cloud"`;
  - it adds `guard: {flags}`.
- **Trim silence first.** Before any speech-to-text call in the product path, trim leading and trailing silence and cut long pauses. The scout's "go away and die" came from a clip with long pauses. The bench runs on the raw clips, so its hallucination numbers show the problem the trim fixes.
- **The on-device service.** `scripts/learner/serve.py`, at `http://127.0.0.1:8765/check`, speaks the same contract and runs the Kid Learner Model on MPS.
- **The browser's learner client:**
  - It tries the on-device service first, with a short timeout, then the cloud route.
  - Make one attempt to reach the local service from the production page; Chrome may ask for local-network permission.
  - If that is blocked, the on-device path works when the stage runs locally (`pnpm dev`). Write that into `docs/spec/learner-mode.md` and the shot list.
- **Without keys:** the cloud route answers "key not set", and the page still renders.

### 5.2 The data engine

- **Per child:** TN-02 §5.5. Profiles update and suggest Dictionary words for Flow, and the Lessons agent's planner gets practice words.
- **At scale:** replay every test child through Learner Mode in order:
  1. per-child profiles: words mastered, words in progress, mistakes caught that dictation hid;
  2. aggregates in `content/learner-engine.json`: children, words checked, a mastery curve, snaps caught and guard flags;
  3. the label "a replay of held-out children from a public dataset".

### 5.3 In Nani

TN-02 §5.4, plus:
- **Kid Guard in `/api/turn`** for both the Flow and paw paths. Masked text everywhere a person could see it, including the `?flowlog` panel.
- **The correction persona line** (TN-02 §5.4, C5), using the judge's three verdicts. "Close" means "phir se bolo", never "wrong".
- **Step 13's random failure (OPEN 29), one attempt.** One persona line: after "Haan!" to a call offer, the call marker comes in that same reply, with no new request for a roar. DECISIONS 28 already holds a similar line, so tighten it rather than add one.
- **Hinglish.** Read the Flow settings session's result. If Flow still writes Devanagari, the learner client transliterates before matching (§4.1); nothing else changes.

### 5.4 DEMO v2 (the Coordinator writes it; agreed story 1)

1. **Steps 1 to 16 as today,** through Flow.
2. **A new learner moment:** Aarav says "mun" for Moon. Flow writes "Moon". Learner Mode catches it. Nani gently says "Mooon, mere saath bolo", and the wall shows the word card with "close".
3. **`/wispr-flow`, the payoff:** Kid Bench, the model's results, Kid Guard, the replay at scale, and what Flow can ship.

The 15-step gate stays as it is. The new steps are reported, not gated.

### 5.5 The `/wispr-flow` screen (functional and clean tonight; polish tomorrow)

**Sections.** TN-02 §5.7's sections, plus three new ones:
- **The Kid Learner Model:** its two heads, the results against every baseline, and on-device (audio stays on the Mac).
- **Kid Guard:** what it blocks and how well; examples are described, never quoted crudely.
- **At scale:** the replay of the held-out children.

**How to build it:**
- Read the dataviz skill before building the charts.
- Every number comes from the `content/` JSON.
- Show the credit line from §2 in the footer.
- Label the test conditions under each chart.
- It must render without keys.

### 5.6 For Wispr Flow (a section on the page and in BENCH.md)

What Flow can ship, and how:
- **A Learner Mode switch.** It returns what he said, what he meant and the gap, alongside the text.
- **Kids' profiles held by a parent,** inside Flow's own terms: business terms say not for under-13; consumer terms say under-18s may need a parent.
- **Default settings for a child:** "Improve the model" off, Privacy Mode on, and the judge on device.
- **Per-child dictionary context on each turn.**
- **Kid Guard as a post-processing step.**
- **The recipe plus the data engine,** so Flow can train its own Kid Learner Model on consented data from parents. Our weights prove the recipe on public research data under a non-commercial licence.

## 6. Lanes, in priority order

**The GPU queue (§8)** runs on the Coordinator's own worktree, frozen at one commit, with jobs started in the background.

| # | Lane | Agent | Folders | Work |
| --- | --- | --- | --- | --- |
| L0 | Data | builder-fast | `scripts/learner/data*`, the data folder outside the repo | §4.1: fetch, convert, the manifest, the split, normalisation and its test cases |
| L1 | Bench and models | builder (the GPU queue) | `scripts/learner/`, `content/*.json`, `docs/learner/` | §4.2 to §4.5: baselines, Kid ASR, the judge, evaluation, the model card |
| L2 | Cloud and API | builder | `apps/web/app/api/learner/`, `apps/web/lib/learner/`, Scribe batch runs | the Scribe baselines and cloud judge, §5.1, the serve script's contract, Kid Guard code (`apps/web/lib/learner/guard.ts` and a Python twin with the same test file) |
| L3 | Nani | builder, plus the Coordinator for the persona and the shared layer | `lib/hearing/`, `lib/turn/`, `components/wall/`, `app/api/turn/`, `content/seed.json` | §5.3 and TN-02 §5.4 |
| L4 | The screen | builder | `apps/web/app/wispr-flow/`, `apps/web/components/wispr-flow/` | §5.5 and §5.6; it starts at once against the JSON schemas |
| L5 | The Wispr Flow sample | the Coordinator, with computer use | `/wispr-flow/bench` | TN-02 §5.6, once the test clips exist |
| L6 | Docs | builder-fast (text work) | README.md, `docs/spec/learner-mode.md`, DEMO v2 text, `docs/deck/deck.yaml`, the shot list, LOOKUPS.md | §10 docs |
| L7 | Stretch | builder | — | H5; the large-v3-turbo baseline; ReadNet Hindi with human transcripts, if disk allows (CC BY-NC 4.0, local evaluation only) |

**Merge candidates, each gated:**
1. **The base:** the contract (`lane/contract3`: the learner API and its on-device twin, the guard, the JSON schemas, the page log `learner` event, the `learner` field on `/api/turn`, the `bye` and word cues), L0's scripts, L2's guard and API without models, and L4's page on placeholder JSON.
2. **Nani:** L3 (Nani's correction and the guard in `/api/turn`), and the cloud judge's weights once trained.
3. **The numbers:** L1's real JSON and docs, L5's sample, and L6.
4. **The fixes** from the walkthrough (§9).

Rebase each candidate on main before its gate.

## 7. Gates

These are TN-02 §7's gates G1 to G4, plus:
- **G5. The numbers on the page.** Every number on `/wispr-flow` matches `content/*.json`. No ASER audio, device ID or crude word appears in the repo, on the page or in the build output: grep the diff and the built pages.
- **G6. Kid Guard in the turn.** `/api/turn` with a red-team line returns a masked `heard`, and Nani's reply contains none of it, on the preview with keys.

## 8. Run control

**Start:**
1. **Check no other session is still working.** The Flow settings and scout sessions are done when NOW.md or the git log shows their last push. If one is still pushing, wait.
2. **Note T0 and U0.** The stop is T0 + 8 h or U0 + 30 points. Run `caffeinate -dimsu -t 30600 &`.
3. **Check the disk** against the 10 GB floor.
4. **Run `/preflight`** and check the bypass secret.
5. **Baseline:** `script --via flow --runs 1` on production.
6. **The contract** goes on `lane/contract3`. Write the PLAN rows, then dispatch L0, L2, L4 and L6 at once. L3 follows after the contract.

**The GPU queue, one job at a time, in this order:**
1. Time 50 training steps (C1).
2. Base whisper-small on test and dev: in transformers (the fair H1 baseline), and in whisper.cpp as shipped and with the prompt. Then Vaani small on the Hindi test and dev clips.
3. Kid ASR training.
4. Kid ASR on test and dev, plus judge features on train, dev and test.
5. Stretch jobs.

Cloud work (Scribe, the API, the page, Nani, docs) runs alongside the queue.

**During:** check time, usage and disk before every dispatch, every GPU job and every gate. After every merge, rewrite NOW.md and push.

**Wind-down:**
- Time the first full gate cycle.
- When the time or usage left is less than one gate cycle plus the end-of-run docs, start nothing new.
- Finish or revert the current merge, and push unfinished lanes on their branches.
- Stop any GPU job that would run past the stop, keeping its last checkpoint.

## 9. The walkthrough, as a judge would do it

Once merge candidate 3 is on main and the time allows:
1. **The verifier walks DEMO v2 and `/wispr-flow` on production** as a judge would.
2. **It writes `docs/verify/TN-03-walkthrough.md`:** what a judge sees, what breaks, and what looks weak or unclear, worst first.
3. **The Coordinator fixes the worst items,** one attempt each, as merge candidate 4, through the gates.

## 10. End of run: the morning report

**Docs:**
- Rewrite NOW.md and HANDOFF.md.
- DECISIONS.md gets the run calls.
- OPEN.md gets the new rows.
- LOOKUPS.md gets: the ASER facts and licence, Kid-Whisper, Vaani, Wispr Flow's terms, and the facts behind Kid Guard.
- CONTRACTS.md.
- `docs/learner/`.
- README: a "Learner Mode for Wispr Flow" section with its numbers, the credit line and the one command.
- deck.yaml slides for Learner Mode and the bench.
- The shot list.
- `docs/verify/TN-03-run.md`.

**The report, in the session, short and voice-friendly:**
1. What was built.
2. **H1 to H5, each with its number and whether it held.** Say so plainly when one did not.
3. The judge against 86%, and how far it is from 95%.
4. The snap rates, and the Wispr Flow sample.
5. Kid Guard's catch rate and false alarms.
6. Where the weights are.
7. Each check, pass or fail.
8. The URLs: `/wispr-flow` and `/stage`.
9. Line counts.
10. Merged versus on branches.
11. Time, usage, disk and ElevenLabs used.
12. **What the founder does next:**
    - UI/UX polish;
    - the Flow voice test of the learner moment;
    - real users;
    - the video, the deck and the form;
    - the Hugging Face upload, if wanted.

## Sources

- RESEARCH.md, "Scout, 30 Nov 2026" (the ASER data, its licence and layout, this Mac, the model sizes, the spot checks), and its source list.
- The ASER paper (its abstract has the 86% baseline and the 95% bar for field use): https://arxiv.org/abs/1912.04381
- Kid-Whisper: https://arxiv.org/abs/2309.07927
- Wispr Flow's terms and data controls: https://wisprflow.ai/terms, https://wisprflow.ai/legal/msa, https://wisprflow.ai/data-controls
- TN-01 and TN-02 (their own Sources sections).
