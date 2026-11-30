<!--
GENERATED BLOCKS. The bench script (`uv run scripts/learner/run.py all`) fills each block from the JSON file named in the
source comment just above it. A block is the text between an opening HTML comment `numbers:NAME` and its closing twin
`/numbers:NAME`. The script writes "pending" while a value is null and touches nothing else. Never type a number inside a
block or anywhere else in this file. A block is one sentence or one Markdown table, as its source comment says; a table row
carries n clips, n children and the condition. (The README and the deck get their numbers from another marker, n:KEY, which
`node scripts/wispr/numbers.mjs` fills; the two are never mixed.)
Block names in this file, in order: dataset, heldout-prompts, misread-share, systems, headline, rows-en, rows-hi, snap, examples, judge-test, judge-paper, hypotheses, engine, flow-sample
-->

# Kid Bench

A benchmark of speech-to-text on real Indian children reading aloud: English letters, first words and sentences, and Hindi letters and words. It asks the question that dictation hides. The method, the results and the limits are here; the model it tests is described in [MODEL_CARD.md](MODEL_CARD.md), the screen that shows it is `/wispr-flow`, and every number comes from `content/wispr-bench.json` (and `kid-model.json`, `learner-judge.json`, `learner-engine.json`), written by `uv run scripts/learner/run.py all`.

Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0.

Cite the dataset as: D. Agarwal, J. Gupchup and N. Baghel, "A Dataset for Measuring Reading Levels In India At Scale", ICASSP 2020, DOI 10.1109/ICASSP40776.2020.9053380. Its address is https://github.com/PrathamOrg/ASER-Dataset.

## What it measures, and why

Dictation answers "what did he say?" and fixes it. A child learning English needs a different question answered: **did he say the word he was trying to say?** When a system fixes his mistake, it hides it. We call that a **snap**: the system's text equals the prompt on a clip the examiner marked misread. The bench reports how often each system snaps, next to how well each one hears a child who read correctly. A system that is good at the second and bad at the first is a good dictation tool and a bad teacher.

Two things follow, and the bench tests both:

1. Can a model hear a child's English better than the base model? (The Kid ASR head, H1.)
2. Can a model say whether the word was right, from the audio, instead of trusting the text? (The Learner Judge, H2.)

## The data and the split

The ASER dataset: children aged 6 to 14 reading in a field assessment in 2019, with the examiner's mark of whether each item was read correctly ([LOOKUPS.md](../LOOKUPS.md)). We use children in **classes 1 to 3** from Hindi RJ and Hindi UP, English capital letters (CL), small letters (SL), words (W) and sentences (S), and Hindi letters (L) and words (WD). Classes 1 to 3 stand for "ages 5 to 8"; we do not claim exact ages.

<!-- source: content/wispr-bench.json → dataset.{children,clips,hours,split}; one sentence -->
<!-- numbers:dataset -->
pending
<!-- /numbers:dataset -->

- **Split by child, never by clip.** Children are split 70% train, 10% dev and 20% test, stratified by class and region. The training share is cut again into `asr` (trains the Kid ASR head) and `judge` (trains the judges only, on children the head never saw). Classes 4 and 5 were set aside as extra training data and never as test; after the Mac restarted they were deleted to free disk, so this run does not use them.
- **A manifest** has one row per clip: an anonymised child ID, class, region, language, item type, `que_id`, `que_text`, `isCorrect`, the split, whether the prompt is held out, and the duration. `noOfMistakes` is never used per clip: it is a section total and `200` is a placeholder.
- **Held-out prompts.** The English prompts are few: 24 capital letters, 23 small letters, 28 three-letter words and 22 sentences. About a fifth of the words and of the letters are held out of all training.
- **Two test conditions,** reported apart on every metric: **new children on seen prompts**, and **new children on unseen prompts**. The second shows whether a system learned to hear English or only learned these prompts.

<!-- source: content/wispr-bench.json → dataset.heldoutPrompts; one sentence -->
<!-- numbers:heldout-prompts -->
pending
<!-- /numbers:heldout-prompts -->

**Class balance.** Children misread letters less often than words and sentences, and children in classes 1 to 3 misread more often than the scout's all-classes sample suggested, so the share of misreads differs by item type. Every number carries its class balance; the snap rate is taken from words and sentences first; the judge is scored by balanced accuracy. The share on our test children:

<!-- source: content/wispr-bench.json → dataset.misreadShare; one sentence -->
<!-- numbers:misread-share -->
pending
<!-- /numbers:misread-share -->

**Normalisation.** One module, in Python and TypeScript, passes the same cases ([spec](../spec/learner-mode.md)): case and punctuation; English letter names in Roman letters and in Devanagari; a capital and a small letter are the same letter; for Hindi, Unicode NFC, nukta and chandrabindu variants, and Devanagari to Roman transliteration for comparing across scripts. It decides every metric below.

**Raw clips.** The bench runs on the raw clips. The product trims leading and trailing silence and cuts long pauses before any speech-to-text call, so the bench's hallucination numbers show the problem the trim fixes.

## The systems

Each is run on the same held-out children, with the same normalisation.

- **OpenAI Whisper small and base, in transformers on MPS,** with the same decoding as the Kid ASR head (greedy, no prompt, the language set per item). This is the fair comparison for H1.
- **OpenAI Whisper small through whisper.cpp with Metal, as shipped.** Reported separately, because it is what an app would install.
- **Whisper small through whisper.cpp with the item's text as the prompt** (`--prompt`), which is what a naive app would do. It shows that biasing raises accuracy and the snap rate together.
- **Whisper large-v3-turbo at q5_0,** only if the disk stays above the floor.
- **The Vaani Hindi Whisper small,** for the Hindi items, in transformers on MPS. (Apache-2.0, trained on about 718 hours of Hindi; [LOOKUPS.md](../LOOKUPS.md).)
- **ElevenLabs `scribe_v3`,** without keyterms, and again with that item's text as the keyterm. Scribe runs on a fixed, balanced subset of the clips (every misread clip and as many correct ones, per language and item type, with a cap), so its n and its class balance differ from the other systems; every row carries its own n and the subset is named in its condition.
- **The Kid ASR head** (ours).
- **Wispr Flow,** an indicative sample of 50 clips, below. **It has not been run: it is pending, a founder step.**

<!-- source: content/wispr-bench.json → systems[].{label,kind,runtime,indicative,note}; Markdown table, one row per system that ran (a system that did not run is not listed) -->
<!-- numbers:systems -->
pending
<!-- /numbers:systems -->

## The metrics

All on held-out test children, by language, item type, classes 1 to 3 against all children, and seen against unseen prompts. Next to every number: n clips, n children and the condition.

| Metric | Definition |
|---|---|
| **Exact match** | On clips the examiner marked read correctly: the share where the system's text, normalised, equals the prompt, normalised. |
| **CER** | On the same clips: the character error rate against the prompt, after normalising. |
| **Letter accuracy** | Letters only, on correct readings: the share where the letter identity is right. "em", "M." and "m" all count as M, and so do ए, बी, एम for A, B, M. |
| **Snap rate** | On clips the examiner marked misread: the share where the system's text equals the prompt after normalising, so the mistake is hidden. Lower is better for a teacher. This is the headline for Wispr Flow. |
| **Script** | Hindi items: the share of outputs in Devanagari; the rest are Roman or mixed. |
| **Hallucination rate** | The share of clips whose text is far longer than the speech in the clip allows. The bench states its rule under the table. |
| **Latency** | Per clip on the stage Mac (median and 90th percentile); for a cloud service, the round trip. |

**For the Learner Judge:**

| Metric | Definition |
|---|---|
| **Verdicts** | `correct`, `close` or `wrong`, with a score. |
| **Accuracy** | The share right when `correct` stands for "read correctly" and `close` or `wrong` for "misread". The block below states the rule the bench used. |
| **Balanced accuracy** | The mean of the recall on correct readings and the recall on misreads. The honest number when the classes are uneven. |
| **False-alarm rate** | A correct reading judged `wrong`. This is the number that decides whether a parent would trust Nani. |
| **Misreads caught** | The share of misreads judged `wrong` or `close`. |
| **The shortcut** | What a dictation system implies: "his text equals the prompt" means correct. The judge is compared with this shortcut, using base Whisper small and Scribe. |

## Results

Every number below is filled from the JSON. A value that is not measured says "pending".

### The headline

<!-- source: content/wispr-bench.json → headline; one sentence -->
<!-- numbers:headline -->
pending
<!-- /numbers:headline -->

### English, by system

Letters, words and sentences, classes 1 to 3, new children, seen and unseen prompts.

<!-- source: content/wispr-bench.json → rows where lang = "en"; Markdown table, one row per system, item group, slice and prompts condition, with n clips and n children -->
<!-- numbers:rows-en -->
pending
<!-- /numbers:rows-en -->

### Hindi, by system

Letters and words. Whether each system writes Devanagari or Roman letters is its own column.

<!-- source: content/wispr-bench.json → rows where lang = "hi"; Markdown table -->
<!-- numbers:rows-hi -->
pending
<!-- /numbers:rows-hi -->

### The snap rate, by system (H3)

On clips the examiner marked misread, English words and sentences first. The Kid ASR head is trained on correct readings only, so it may snap more than the base model; if it does, the table shows it.

<!-- source: content/wispr-bench.json → rows' snapRate, one row per system, with n misreads; Markdown table -->
<!-- numbers:snap -->
pending
<!-- /numbers:snap -->

### What dictation hides: examples

Text only. No audio is ever shown or played. Each example is a prompt, the examiner's mark, what each system wrote (after Kid Guard), and the judge's verdict.

<!-- source: content/wispr-bench.json → examples[]; Markdown table -->
<!-- numbers:examples -->
pending
<!-- /numbers:examples -->

### The Learner Judge (H2)

Test children, the examiner's label as the truth, the on-device judge and the cloud judge side by side, and the same numbers for the shortcut with base Whisper small and with Scribe.

<!-- source: content/kid-model.json → judge.test (with judge.test.shortcut), and content/learner-judge.json → metrics.test; Markdown table -->
<!-- numbers:judge-test -->
pending
<!-- /numbers:judge-test -->

**Against the dataset paper.** The paper (arXiv 1912.04381) reports a prediction accuracy of 86% for English, from a random forest on the edit distance and the confidence of a commercial speech-to-text service, and says in its body that the target accuracy for use in the field is greater than 95%. We compare the judge's English-sentence accuracy with both numbers and say how far it is from 95%. The comparison is not like for like: see Limits.

<!-- source: content/wispr-bench.json → headline.{judgeAcc,judgeBalancedAcc,paperBaseline,fieldBar}; one sentence -->
<!-- numbers:judge-paper -->
pending
<!-- /numbers:judge-paper -->

### The hypotheses

H1 to H5, written before training (the claims are in [MODEL_CARD.md](MODEL_CARD.md)). Each is reported whether it held or not.

<!-- source: content/kid-model.json → hypotheses[].{id,held,result}; Markdown table, one row per hypothesis -->
<!-- numbers:hypotheses -->
pending
<!-- /numbers:hypotheses -->

### At scale: the replay

Every held-out test child, replayed through Learner Mode in order: the words mastered, the words still in progress, the mistakes caught that a dictation system hid, and what Kid Guard flagged. The label is "a replay of held-out children from a public dataset". It shows what the loop does at scale; it is not a study of children getting better.

<!-- source: content/learner-engine.json → all fields; one sentence plus a Markdown table -->
<!-- numbers:engine -->
pending
<!-- /numbers:engine -->

## The Wispr Flow sample (pending: a founder step)

Wispr Flow has no bulk API available to us (its API is by approval only, [LOOKUPS.md](../LOOKUPS.md)), so the sample is a live loopback and is marked **indicative**. **Status, 30 Nov 2026: not run.** The brief that resumed the run after the Mac restarted cut the loopback unless the founder sits at the Mac and runs it attended. So everything below says how the sample is taken, the block at the end says "pending", and `/wispr-flow` shows Flow as "sample pending". The founder's step is to press Flow's key for each of the 50 clips on the capture page; nothing else is needed from him.

- **The clips:** 50 from the test children: 20 letters, 15 words and 15 sentences, half read correctly and half misread.
- **The loop, for each clip:** press Flow's key, play the clip with `afplay` at a moderate volume through the Mac's speakers, press the key again, wait for the paste or a timeout, and go to the next clip. The paste lands on a capture page (`/wispr-flow/bench`) that logs each paste with its clip ID and timestamps and sends nothing to Nani. The page plays no audio.
- **The settings,** recorded with the results: Hinglish with auto-detect off, Auto Cleanup None, as the settings sheet set them ([flow-settings.md](../spec/flow-settings.md)).
- **What it is not.** One pass of 50 clips, played through a speaker, so the sound is a recording of a recording. It is not a benchmark of Flow, and no figure from it is used for anything but the snap-rate comparison.
- **Where the audio goes.** Flow transcribes in the cloud ([LOOKUPS.md](../LOOKUPS.md)), so these 50 clips pass through Wispr's servers. "Improve the model for everyone" is off on the stage Mac (DECISIONS 80). The default for Dictation Cloud Storage is not stated on Wispr's page.

<!-- source: content/wispr-bench.json → rows where system = "wispr-flow"; Markdown table with n = 50 and the settings -->
<!-- numbers:flow-sample -->
pending
<!-- /numbers:flow-sample -->

## Limits

- **No human transcripts of misreads.** On a misread clip the examiner's mark is the only truth. A snap can also mean the examiner was wrong. We cannot tell the two apart.
- **The paper's test is not ours.** The dataset paper's 86% is for deciding whether a child is at sentence level, from a commercial service's transcript and confidence, with a random forest, on a train and test split the paper does not state. The judge decides per clip. The two numbers are shown side by side because they are the only reference point there is, not because they are like for like. The paper's own words are that the current solution "can be deployed in the field" while the target for the field is above 95%.
- **Classes 1 to 3 stand for ages 5 to 8,** no exact age is claimed, and the dataset's `ageGroup` field is not used because it contradicts its own README.
- **Letters are misread less often than words and sentences,** so a letter result rests on fewer misreads than a word result, and children in classes 1 to 3 misread more often than the scout's all-classes sample did. The share on our test children is in the class-balance block above. Words and sentences carry the snap rate.
- **The 14-clip spot check is not evidence.** It was a first look at two systems, and no result is quoted from it.
- **One dataset, one year, two states, one app.** Test children are in the same collection as the training children. The only out-of-distribution check would be the indicative Flow sample, which is pending.
- **Reading aloud, not talking** to a grandma. We have not tested any system on conversation.
- **Sending clips to commercial services** (Scribe for the baselines and the cloud judge; Flow for the sample) is non-commercial research on a hackathon: our reading of the licence, not legal advice. ElevenLabs' retention of API audio was not checked, and the Flow sample, if it is run, passes 50 clips through Flow's cloud transcription.
- **A run on this Mac.** Latency is for an Apple M4 with 24 GB, on MPS. It says nothing about a phone.
- **The Flow sample,** when it is run, is 50 clips through a speaker, in one setting, on one day.

## The licence

The data is CC BY-NC-SA 4.0. The audio, the clips, the manifest rows with device IDs and the trained weights stay out of git and off Vercel, on this Mac, in a folder outside the repo. Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0. The numbers and the code are in the repo (MIT). No ASER audio is played on any page. Our reading of the licence, not legal advice ([LOOKUPS.md](../LOOKUPS.md), [MODEL_CARD.md](MODEL_CARD.md)).

## For Wispr Flow

What Flow could ship, and how, with the facts that bear on each. A proposal from outside Flow, built on public research data under a non-commercial licence; nothing here is Flow's roadmap.

1. **A Learner Mode switch.** It returns what he said, what he meant and the gap between them, alongside the text Flow already returns. Flow's own text is what he meant; Learner Mode adds the sound.
2. **Kids' profiles held by a parent, which needs Flow's terms to change.** Flow's consumer terms set the age floor at 13 in the United States and 16 everywhere else, with parental consent only above that floor for under-18s; the business agreement says the service is not for children under 13 ([LOOKUPS.md](../LOOKUPS.md), pages read 30 Nov 2026). In India a child of 5 to 8 is below both. So a profile for him, held by his parent, is not within the terms today. Flow would have to change them, or ship a parent-held child profile, to offer it. We build on that fact; we do not pretend it away.
3. **Default settings for a child's profile.** "Improve the model for everyone" off, and the judge on the device. These are one setting and one choice, not three: Wispr's page says "Improve the model for everyone" was previously called Privacy Mode, so Privacy Mode on and the model-improvement setting off are the same thing. Flow's transcription always happens in the cloud, so the judge on the device is the part that stays at home. What Flow keeps under Dictation Cloud Storage, and its default, are not stated on the page; a child's profile would turn it off, which is our recommendation and not a fact about Flow.
4. **Per-child dictionary context on each turn.** Flow's API takes a `dictionary_context` with each request ([LOOKUPS.md](../LOOKUPS.md); the API is by approval only). The data engine's word profile is what would fill it: the words he is practising.
5. **Kid Guard as a post-processing step.** What a child's speech turns into is screened before anyone sees it: crude words, invented text and personal details ([GUARD.md](GUARD.md)).
6. **The recipe, and the data engine.** Flow can train its own Kid Learner Model on consented data from parents, with the code in this repo ([MODEL_CARD.md](MODEL_CARD.md)). Our weights prove the recipe on public research data under a non-commercial licence; they are not what Flow would ship.

**What the evidence is, and is not.** The bench shows how often each system hides a child's mistake, and whether a model can recover it, on children in a public dataset. It does not show that a child learns faster, that Flow's own model has the problem (the Flow sample is pending, and would be only 50 indicative clips), or that parents want it. Real users are planned, not done.
