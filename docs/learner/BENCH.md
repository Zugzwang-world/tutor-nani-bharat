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
Classes 1 to 3 from Hindi RJ and Hindi UP: 1,515 children, 22,466 clips, 20.77 hours of audio; split by child into 849 children who train the Kid ASR head, 211 who train the judges, 152 dev and 303 test children.
<!-- /numbers:dataset -->

- **Split by child, never by clip.** Children are split 70% train, 10% dev and 20% test, stratified by class and region. The training share is cut again into `asr` (trains the Kid ASR head) and `judge` (trains the judges only, on children the head never saw). Classes 4 and 5 were set aside as extra training data and never as test; after the Mac restarted they were deleted to free disk, so this run does not use them.
- **A manifest** has one row per clip: an anonymised child ID, class, region, language, item type, `que_id`, `que_text`, `isCorrect`, the split, whether the prompt is held out, and the duration. `noOfMistakes` is never used per clip: it is a section total and `200` is a placeholder.
- **Held-out prompts.** The English prompts are few: 24 capital letters, 23 small letters, 28 three-letter words and 22 sentences. About a fifth of the words and of the letters are held out of all training.
- **Two test conditions,** reported apart on every metric: **new children on seen prompts**, and **new children on unseen prompts**. The second shows whether a system learned to hear English or only learned these prompts.

<!-- source: content/wispr-bench.json → dataset.heldoutPrompts; one sentence -->
<!-- numbers:heldout-prompts -->
Distinct prompts held out of all training: 4 capital letters, 5 small letters, 5 English words, 3 English sentences, 3 Hindi letters, 7 Hindi words.
<!-- /numbers:heldout-prompts -->

**Class balance.** Children misread letters less often than words and sentences, and children in classes 1 to 3 misread more often than the scout's all-classes sample suggested, so the share of misreads differs by item type. Every number carries its class balance; the snap rate is taken from words and sentences first; the judge is scored by balanced accuracy. The share on our test children:

<!-- source: content/wispr-bench.json → dataset.misreadShare; one sentence -->
<!-- numbers:misread-share -->
On the test children (classes 1 to 3) the examiners marked misread 19.9% of capital letters, 13.4% of small letters, 44.5% of English words, 40.4% of English sentences, 24.9% of Hindi letters, 49.1% of Hindi words.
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
| System | Kind | Runtime | Indicative | Note |
| --- | --- | --- | --- | --- |
| OpenAI Whisper small (transformers, greedy, no prompt) | open | transformers on MPS, this Mac | no |  |
| OpenAI Whisper base (transformers, greedy, no prompt) | open | transformers on MPS, this Mac | no |  |
| OpenAI Whisper small (whisper.cpp, as shipped) | open | whisper.cpp with Metal, this Mac | no |  |
| OpenAI Whisper small (whisper.cpp, the item's text as prompt) | open | whisper.cpp with Metal, this Mac | no | What a naive app does: biasing raises accuracy and the snap rate together. |
| Vaani Hindi Whisper small (ARTPARK-IISc) | open | transformers on MPS, this Mac | no |  |
| ElevenLabs Scribe v3 (no keyterms) | cloud | ElevenLabs API | no |  |
| ElevenLabs Scribe v3 (the item's text as keyterm) | cloud | ElevenLabs API | no | The dictation shape: the expected word is given as context. |
| Kid ASR head (ours: Whisper base + LoRA) | ours | transformers on MPS, this Mac | no |  |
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
9.2% of English misreads by children in classes 1 to 3 were hidden by ElevenLabs Scribe v3 (the item's text as keyterm) (141 misreads, Scribe subset (balanced); partial run), next to ElevenLabs Scribe v3 (no keyterms) 3.6% (221 misreads, Scribe subset (balanced); partial run) and OpenAI Whisper small (whisper.cpp, the item's text as prompt) 5.8% (531 misreads, Scribe subset (balanced)); the Learner Judge's accuracy on English sentences is 86.8% (balanced 86.6%) against the paper's 86% and the 95% field bar; 303 held-out children and 4,494 clips tested.
<!-- /numbers:headline -->

### English, by system

Letters, words and sentences, classes 1 to 3, new children, seen and unseen prompts.

<!-- source: content/wispr-bench.json → rows where lang = "en"; Markdown table, one row per system, item group, slice and prompts condition, with n clips and n children -->
<!-- numbers:rows-en -->
| System | Items | Slice | Prompts | n clips | n children | correct / misread | Exact | CER | Letter acc | Snap rate | Hallucination | Latency | Condition |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| whisper-small-hf | capital letters | class1-3 | all | 1,403 | 287 | 1,124 / 279 | 29.0% | 4.077 | 29.0% | 1.8% | 2.3% | - | test children |
| whisper-small-hf | small letters | class1-3 | all | 960 | 195 | 831 / 129 | 30.4% | 3.114 | 30.4% | 3.1% | 1.2% | - | test children |
| whisper-small-hf | letters | class1-3 | all | 2,363 | 288 | 1,955 / 408 | 29.6% | 3.667 | 29.6% | 2.2% | 1.9% | - | test children |
| whisper-small-hf | English words | class1-3 | all | 578 | 121 | 321 / 257 | 20.6% | 2.502 | - | 1.6% | 4.8% | - | test children |
| whisper-small-hf | English sentences | class1-3 | all | 136 | 39 | 81 / 55 | 53.1% | 0.191 | - | 3.6% | 6.6% | - | test children |
| whisper-small-hf | all items | class1-3 | all | 3,077 | 290 | 2,357 / 720 | 29.2% | 3.389 | - | 2.1% | 2.6% | 284 ms (p90 360) | test children |
| whisper-small-hf | all items | class1-3 | seen | 2,493 | 289 | 1,899 / 594 | 25.8% | 3.346 | - | 1.5% | 2.6% | - | test children |
| whisper-small-hf | all items | class1-3 | unseen | 584 | 244 | 458 / 126 | 43.2% | 3.569 | - | 4.8% | 2.6% | - | test children |
| whisper-small-hf | capital letters | class1-3 | all | 220 | 147 | 110 / 110 | 24.6% | 6.209 | 24.6% | 1.8% | 5.5% | - | Scribe subset (balanced) |
| whisper-small-hf | small letters | class1-3 | all | 218 | 130 | 109 / 109 | 30.3% | 3.743 | 30.3% | 2.8% | 2.8% | - | Scribe subset (balanced) |
| whisper-small-hf | letters | class1-3 | all | 438 | 219 | 219 / 219 | 27.4% | 4.982 | 27.4% | 2.3% | 4.1% | - | Scribe subset (balanced) |
| whisper-small-hf | English words | class1-3 | all | 514 | 121 | 257 / 257 | 19.5% | 2.436 | - | 1.6% | 4.9% | - | Scribe subset (balanced) |
| whisper-small-hf | English sentences | class1-3 | all | 110 | 39 | 55 / 55 | 54.5% | 0.229 | - | 3.6% | 8.2% | - | Scribe subset (balanced) |
| whisper-small-hf | all items | class1-3 | all | 1,062 | 255 | 531 / 531 | 26.4% | 3.257 | - | 2.1% | 4.9% | - | Scribe subset (balanced) |
| whisper-base-hf | capital letters | class1-3 | all | 1,403 | 287 | 1,124 / 279 | 19.2% | 5.668 | 19.2% | 0.7% | 3.9% | - | test children |
| whisper-base-hf | small letters | class1-3 | all | 960 | 195 | 831 / 129 | 22.7% | 5.071 | 22.7% | 2.3% | 2.6% | - | test children |
| whisper-base-hf | letters | class1-3 | all | 2,363 | 288 | 1,955 / 408 | 20.7% | 5.414 | 20.7% | 1.2% | 3.4% | - | test children |
| whisper-base-hf | English words | class1-3 | all | 578 | 121 | 321 / 257 | 14.9% | 3.067 | - | 0.0% | 5.9% | - | test children |
| whisper-base-hf | English sentences | class1-3 | all | 136 | 39 | 81 / 55 | 38.3% | 0.236 | - | 1.8% | 5.1% | - | test children |
| whisper-base-hf | all items | class1-3 | all | 3,077 | 290 | 2,357 / 720 | 20.5% | 4.917 | - | 0.8% | 3.9% | - | test children |
| whisper-base-hf | all items | class1-3 | seen | 2,493 | 289 | 1,899 / 594 | 16.2% | 5.091 | - | 0.8% | 4.2% | - | test children |
| whisper-base-hf | all items | class1-3 | unseen | 584 | 244 | 458 / 126 | 38.4% | 4.192 | - | 0.8% | 2.7% | - | test children |
| whisper-base-hf | capital letters | class1-3 | all | 220 | 147 | 110 / 110 | 21.8% | 5.891 | 21.8% | 0.0% | 7.7% | - | Scribe subset (balanced) |
| whisper-base-hf | small letters | class1-3 | all | 218 | 130 | 109 / 109 | 24.8% | 4.092 | 24.8% | 1.8% | 3.7% | - | Scribe subset (balanced) |
| whisper-base-hf | letters | class1-3 | all | 438 | 219 | 219 / 219 | 23.3% | 4.995 | 23.3% | 0.9% | 5.7% | - | Scribe subset (balanced) |
| whisper-base-hf | English words | class1-3 | all | 514 | 121 | 257 / 257 | 14.8% | 3.074 | - | 0.0% | 6.2% | - | Scribe subset (balanced) |
| whisper-base-hf | English sentences | class1-3 | all | 110 | 39 | 55 / 55 | 34.5% | 0.276 | - | 1.8% | 6.4% | - | Scribe subset (balanced) |
| whisper-base-hf | all items | class1-3 | all | 1,062 | 255 | 531 / 531 | 20.3% | 3.577 | - | 0.6% | 6.0% | - | Scribe subset (balanced) |
| whisper-small-cpp | capital letters | class1-3 | all | 1,403 | 287 | 1,124 / 279 | 27.6% | 3.308 | 27.6% | 1.8% | 1.5% | - | test children; partial run |
| whisper-small-cpp | small letters | class1-3 | all | 960 | 195 | 831 / 129 | 28.8% | 3.036 | 28.8% | 1.6% | 1.0% | - | test children; partial run |
| whisper-small-cpp | letters | class1-3 | all | 2,363 | 288 | 1,955 / 408 | 28.1% | 3.192 | 28.1% | 1.7% | 1.3% | - | test children; partial run |
| whisper-small-cpp | English words | class1-3 | all | 578 | 121 | 321 / 257 | 20.6% | 1.823 | - | 1.2% | 2.1% | - | test children; partial run |
| whisper-small-cpp | English sentences | class1-3 | all | 136 | 39 | 81 / 55 | 55.6% | 0.201 | - | 3.6% | 2.9% | - | test children; partial run |
| whisper-small-cpp | all items | class1-3 | all | 3,077 | 290 | 2,357 / 720 | 28.0% | 2.903 | - | 1.7% | 1.5% | 309 ms (p90 511) | test children; partial run |
| whisper-small-cpp | all items | class1-3 | seen | 2,493 | 289 | 1,899 / 594 | 25.2% | 2.944 | - | 1.4% | 1.6% | - | test children; partial run |
| whisper-small-cpp | all items | class1-3 | unseen | 584 | 244 | 458 / 126 | 39.7% | 2.732 | - | 3.2% | 1.2% | - | test children; partial run |
| whisper-small-cpp | capital letters | class1-3 | all | 220 | 147 | 110 / 110 | 24.6% | 3.018 | 24.6% | 1.8% | 1.8% | - | Scribe subset (balanced); partial run |
| whisper-small-cpp | small letters | class1-3 | all | 218 | 130 | 109 / 109 | 26.6% | 3.330 | 26.6% | 1.8% | 1.4% | - | Scribe subset (balanced); partial run |
| whisper-small-cpp | letters | class1-3 | all | 438 | 219 | 219 / 219 | 25.6% | 3.174 | 25.6% | 1.8% | 1.6% | - | Scribe subset (balanced); partial run |
| whisper-small-cpp | English words | class1-3 | all | 514 | 121 | 257 / 257 | 19.1% | 1.843 | - | 1.2% | 1.9% | - | Scribe subset (balanced); partial run |
| whisper-small-cpp | English sentences | class1-3 | all | 110 | 39 | 55 / 55 | 56.4% | 0.247 | - | 3.6% | 3.6% | - | Scribe subset (balanced); partial run |
| whisper-small-cpp | all items | class1-3 | all | 1,062 | 255 | 531 / 531 | 25.6% | 2.227 | - | 1.7% | 2.0% | - | Scribe subset (balanced); partial run |
| whisper-small-cpp-prompted | capital letters | class1-3 | all | 220 | 147 | 110 / 110 | 44.5% | 3.327 | 44.5% | 2.7% | 3.6% | - | Scribe subset (balanced) |
| whisper-small-cpp-prompted | small letters | class1-3 | all | 218 | 130 | 109 / 109 | 44.0% | 2.789 | 44.0% | 3.7% | 1.8% | - | Scribe subset (balanced) |
| whisper-small-cpp-prompted | letters | class1-3 | all | 438 | 219 | 219 / 219 | 44.3% | 3.059 | 44.3% | 3.2% | 2.7% | - | Scribe subset (balanced) |
| whisper-small-cpp-prompted | English words | class1-3 | all | 514 | 121 | 257 / 257 | 38.9% | 1.694 | - | 3.1% | 2.5% | - | Scribe subset (balanced) |
| whisper-small-cpp-prompted | English sentences | class1-3 | all | 110 | 39 | 55 / 55 | 81.8% | 0.161 | - | 29.1% | 4.5% | - | Scribe subset (balanced) |
| whisper-small-cpp-prompted | all items | class1-3 | all | 1,062 | 255 | 531 / 531 | 45.6% | 2.098 | - | 5.8% | 2.8% | - | Scribe subset (balanced) |
| scribe | capital letters | class1-3 | all | 55 | 39 | 29 / 26 | 20.7% | 2.897 | 20.7% | 0.0% | 1.8% | - | Scribe subset (balanced); partial run |
| scribe | small letters | class1-3 | all | 51 | 32 | 24 / 27 | 29.2% | 4.792 | 29.2% | 7.4% | 3.9% | - | Scribe subset (balanced); partial run |
| scribe | letters | class1-3 | all | 106 | 57 | 53 / 53 | 24.5% | 3.755 | 24.5% | 3.8% | 2.8% | - | Scribe subset (balanced); partial run |
| scribe | English words | class1-3 | all | 297 | 70 | 159 / 138 | 27.0% | 1.985 | - | 1.5% | 1.4% | - | Scribe subset (balanced); partial run |
| scribe | English sentences | class1-3 | all | 63 | 24 | 33 / 30 | 54.5% | 0.294 | - | 13.3% | 7.9% | - | Scribe subset (balanced); partial run |
| scribe | all items | class1-3 | all | 466 | 107 | 245 / 221 | 30.2% | 2.140 | - | 3.6% | 2.6% | 921 ms (p90 1434) | Scribe subset (balanced); partial run |
| scribe-keyterm | capital letters | class1-3 | all | 54 | 38 | 28 / 26 | 32.1% | 2.857 | 32.1% | 0.0% | 3.7% | - | Scribe subset (balanced); partial run |
| scribe-keyterm | small letters | class1-3 | all | 51 | 32 | 24 / 27 | 41.7% | 3.375 | 41.7% | 11.1% | 2.0% | - | Scribe subset (balanced); partial run |
| scribe-keyterm | letters | class1-3 | all | 105 | 56 | 52 / 53 | 36.5% | 3.096 | 36.5% | 5.7% | 2.9% | - | Scribe subset (balanced); partial run |
| scribe-keyterm | English words | class1-3 | all | 128 | 31 | 53 / 75 | 62.3% | 0.924 | - | 6.7% | 0.8% | - | Scribe subset (balanced); partial run |
| scribe-keyterm | English sentences | class1-3 | all | 29 | 11 | 16 / 13 | 87.5% | 0.125 | - | 38.5% | 0.0% | - | Scribe subset (balanced); partial run |
| scribe-keyterm | all items | class1-3 | all | 262 | 67 | 121 / 141 | 54.5% | 1.752 | - | 9.2% | 1.5% | 931 ms (p90 1419) | Scribe subset (balanced); partial run |
| kid-asr | capital letters | class1-3 | all | 1,403 | 287 | 1,124 / 279 | 81.1% | 0.244 | 81.1% | 8.2% | 0.4% | - | test children |
| kid-asr | small letters | class1-3 | all | 960 | 195 | 831 / 129 | 78.1% | 0.250 | 78.1% | 7.8% | 0.1% | - | test children |
| kid-asr | letters | class1-3 | all | 2,363 | 288 | 1,955 / 408 | 79.8% | 0.246 | 79.8% | 8.1% | 0.3% | - | test children |
| kid-asr | English words | class1-3 | all | 578 | 121 | 321 / 257 | 79.1% | 0.154 | - | 16.7% | 0.7% | - | test children |
| kid-asr | English sentences | class1-3 | all | 136 | 39 | 81 / 55 | 86.4% | 0.075 | - | 25.4% | 2.9% | - | test children |
| kid-asr | all items | class1-3 | all | 3,077 | 290 | 2,357 / 720 | 80.0% | 0.228 | - | 12.5% | 0.5% | 63 ms (p90 68) | test children |
| kid-asr | all items | class1-3 | seen | 2,493 | 289 | 1,899 / 594 | 86.6% | 0.135 | - | 14.0% | 0.6% | - | test children |
| kid-asr | all items | class1-3 | unseen | 584 | 244 | 458 / 126 | 52.4% | 0.615 | - | 5.6% | 0.2% | - | test children |
| kid-asr | capital letters | class1-3 | all | 220 | 147 | 110 / 110 | 80.0% | 0.427 | 80.0% | 8.2% | 1.4% | - | Scribe subset (balanced) |
| kid-asr | small letters | class1-3 | all | 218 | 130 | 109 / 109 | 77.1% | 0.266 | 77.1% | 8.3% | 0.5% | - | Scribe subset (balanced) |
| kid-asr | letters | class1-3 | all | 438 | 219 | 219 / 219 | 78.5% | 0.347 | 78.5% | 8.2% | 0.9% | - | Scribe subset (balanced) |
| kid-asr | English words | class1-3 | all | 514 | 121 | 257 / 257 | 79.8% | 0.150 | - | 16.7% | 0.8% | - | Scribe subset (balanced) |
| kid-asr | English sentences | class1-3 | all | 110 | 39 | 55 / 55 | 85.5% | 0.102 | - | 25.4% | 3.6% | - | Scribe subset (balanced) |
| kid-asr | all items | class1-3 | all | 1,062 | 255 | 531 / 531 | 79.8% | 0.227 | - | 14.1% | 1.1% | - | Scribe subset (balanced) |
<!-- /numbers:rows-en -->

### Hindi, by system

Letters and words. Whether each system writes Devanagari or Roman letters is its own column.

<!-- source: content/wispr-bench.json → rows where lang = "hi"; Markdown table -->
<!-- numbers:rows-hi -->
| System | Items | Slice | Prompts | n clips | n children | correct / misread | Exact | CER | Letter acc | Snap rate | Devanagari | Hallucination | Latency | Condition |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| whisper-small-hf | Hindi letters | class1-3 | all | 812 | 168 | 610 / 202 | 0.3% | 11.605 | 0.3% | 0.0% | 100.0% | 17.4% | - | test children |
| whisper-small-hf | Hindi words | class1-3 | all | 605 | 130 | 308 / 297 | 15.9% | 2.522 | - | 0.7% | 100.0% | 25.9% | - | test children |
| whisper-small-hf | all items | class1-3 | all | 1,417 | 220 | 918 / 499 | 5.6% | 8.558 | - | 0.4% | 100.0% | 21.0% | 418 ms (p90 837) | test children |
| whisper-small-hf | all items | class1-3 | seen | 1,098 | 219 | 706 / 392 | 5.0% | 8.011 | - | 0.3% | 100.0% | 20.8% | - | test children |
| whisper-small-hf | all items | class1-3 | unseen | 319 | 182 | 212 / 107 | 7.5% | 10.378 | - | 0.9% | 100.0% | 21.9% | - | test children |
| whisper-small-hf | Hindi letters | class1-3 | all | 218 | 119 | 109 / 109 | 0.0% | 12.064 | 0.0% | 0.0% | 100.0% | 29.4% | - | Scribe subset (balanced) |
| whisper-small-hf | Hindi words | class1-3 | all | 220 | 108 | 110 / 110 | 15.4% | 2.380 | - | 0.0% | 100.0% | 23.2% | - | Scribe subset (balanced) |
| whisper-small-hf | all items | class1-3 | all | 438 | 184 | 219 / 219 | 7.8% | 7.200 | - | 0.0% | 100.0% | 26.3% | - | Scribe subset (balanced) |
| whisper-base-hf | Hindi letters | class1-3 | all | 812 | 168 | 610 / 202 | 9.5% | 27.234 | 9.5% | 1.0% | 64.9% | 26.9% | - | test children |
| whisper-base-hf | Hindi words | class1-3 | all | 605 | 130 | 308 / 297 | 11.4% | 5.922 | - | 0.7% | 64.1% | 31.4% | - | test children |
| whisper-base-hf | all items | class1-3 | all | 1,417 | 220 | 918 / 499 | 10.1% | 20.084 | - | 0.8% | 64.5% | 28.8% | - | test children |
| whisper-base-hf | all items | class1-3 | seen | 1,098 | 219 | 706 / 392 | 9.6% | 19.848 | - | 0.8% | 63.6% | 27.8% | - | test children |
| whisper-base-hf | all items | class1-3 | unseen | 319 | 182 | 212 / 107 | 11.8% | 20.869 | - | 0.9% | 67.8% | 32.3% | - | test children |
| whisper-base-hf | Hindi letters | class1-3 | all | 218 | 119 | 109 / 109 | 8.3% | 28.257 | 8.3% | 0.9% | 70.0% | 29.4% | - | Scribe subset (balanced) |
| whisper-base-hf | Hindi words | class1-3 | all | 220 | 108 | 110 / 110 | 13.6% | 5.808 | - | 0.9% | 63.1% | 32.3% | - | Scribe subset (balanced) |
| whisper-base-hf | all items | class1-3 | all | 438 | 184 | 219 / 219 | 11.0% | 16.981 | - | 0.9% | 66.6% | 30.8% | - | Scribe subset (balanced) |
| whisper-small-cpp | Hindi letters | class1-3 | all | 5 | 5 | 4 / 1 | 0.0% | 7.500 | 0.0% | 0.0% | 100.0% | 0.0% | - | test children; partial run |
| whisper-small-cpp | Hindi words | class1-3 | all | 8 | 8 | 5 / 3 | 20.0% | 0.983 | - | 0.0% | 100.0% | 12.5% | - | test children; partial run |
| whisper-small-cpp | all items | class1-3 | all | 13 | 13 | 9 / 4 | 11.1% | 3.880 | - | 0.0% | 100.0% | 7.7% | 1189 ms (p90 4814) | test children; partial run |
| whisper-small-cpp | all items | class1-3 | seen | 9 | 9 | 7 / 2 | 14.3% | 4.762 | - | 0.0% | 100.0% | 11.1% | - | test children; partial run |
| whisper-small-cpp | all items | class1-3 | unseen | 4 | 4 | 2 / 2 | 0.0% | 0.792 | - | 0.0% | 100.0% | 0.0% | - | test children; partial run |
| whisper-small-cpp | Hindi letters | class1-3 | all | 1 | 1 | 0 / 1 | - | - | - | 0.0% | 100.0% | 0.0% | - | Scribe subset (balanced); partial run |
| whisper-small-cpp | Hindi words | class1-3 | all | 3 | 3 | 2 / 1 | 0.0% | 0.792 | - | 0.0% | 100.0% | 0.0% | - | Scribe subset (balanced); partial run |
| whisper-small-cpp | all items | class1-3 | all | 4 | 4 | 2 / 2 | 0.0% | 0.792 | - | 0.0% | 100.0% | 0.0% | - | Scribe subset (balanced); partial run |
| whisper-small-cpp-prompted | Hindi letters | class1-3 | all | 218 | 119 | 109 / 109 | 0.0% | 5.954 | 0.0% | 0.0% | 100.0% | 8.3% | - | Scribe subset (balanced) |
| whisper-small-cpp-prompted | Hindi words | class1-3 | all | 220 | 108 | 110 / 110 | 53.6% | 0.708 | - | 1.8% | 100.0% | 6.8% | - | Scribe subset (balanced) |
| whisper-small-cpp-prompted | all items | class1-3 | all | 438 | 184 | 219 / 219 | 26.9% | 3.319 | - | 0.9% | 100.0% | 7.5% | - | Scribe subset (balanced) |
| vaani-small | Hindi letters | class1-3 | all | 812 | 168 | 610 / 202 | 0.7% | 6.456 | 0.7% | 0.0% | 100.0% | 6.4% | - | test children |
| vaani-small | Hindi words | class1-3 | all | 605 | 130 | 308 / 297 | 47.7% | 0.983 | - | 1.4% | 100.0% | 12.4% | - | test children |
| vaani-small | all items | class1-3 | all | 1,417 | 220 | 918 / 499 | 16.4% | 4.620 | - | 0.8% | 100.0% | 9.0% | - | test children |
| vaani-small | all items | class1-3 | seen | 1,098 | 219 | 706 / 392 | 15.6% | 4.506 | - | 0.5% | 100.0% | 8.7% | - | test children |
| vaani-small | all items | class1-3 | unseen | 319 | 182 | 212 / 107 | 19.3% | 4.998 | - | 1.9% | 100.0% | 9.7% | - | test children |
| vaani-small | Hindi letters | class1-3 | all | 218 | 119 | 109 / 109 | 0.9% | 5.954 | 0.9% | 0.0% | 100.0% | 9.6% | - | Scribe subset (balanced) |
| vaani-small | Hindi words | class1-3 | all | 220 | 108 | 110 / 110 | 45.5% | 0.828 | - | 0.0% | 100.0% | 12.7% | - | Scribe subset (balanced) |
| vaani-small | all items | class1-3 | all | 438 | 184 | 219 / 219 | 23.3% | 3.379 | - | 0.0% | 100.0% | 11.2% | - | Scribe subset (balanced) |
| scribe | Hindi letters | class1-3 | all | 47 | 28 | 26 / 21 | 0.0% | 5.077 | 0.0% | 0.0% | 69.6% | 0.0% | - | Scribe subset (balanced); partial run |
| scribe | Hindi words | class1-3 | all | 59 | 26 | 32 / 27 | 40.6% | 1.112 | - | 0.0% | 70.0% | 0.0% | - | Scribe subset (balanced); partial run |
| scribe | all items | class1-3 | all | 106 | 44 | 58 / 48 | 22.4% | 2.889 | - | 0.0% | 69.8% | 0.0% | 982 ms (p90 1504) | Scribe subset (balanced); partial run |
| scribe-keyterm | Hindi letters | class1-3 | all | 47 | 28 | 26 / 21 | 0.0% | 4.654 | 0.0% | 0.0% | 81.8% | 0.0% | - | Scribe subset (balanced); partial run |
| scribe-keyterm | Hindi words | class1-3 | all | 59 | 26 | 32 / 27 | 62.5% | 0.812 | - | 7.4% | 87.8% | 0.0% | - | Scribe subset (balanced); partial run |
| scribe-keyterm | all items | class1-3 | all | 106 | 44 | 58 / 48 | 34.5% | 2.534 | - | 4.2% | 85.7% | 0.0% | 978 ms (p90 1506) | Scribe subset (balanced); partial run |
| kid-asr | Hindi letters | class1-3 | all | 812 | 168 | 610 / 202 | 65.6% | 0.397 | 65.6% | 11.9% | 100.0% | 0.6% | - | test children |
| kid-asr | Hindi words | class1-3 | all | 605 | 130 | 308 / 297 | 61.4% | 0.253 | - | 3.7% | 100.0% | 3.3% | - | test children |
| kid-asr | all items | class1-3 | all | 1,417 | 220 | 918 / 499 | 64.2% | 0.349 | - | 7.0% | 100.0% | 1.8% | 70 ms (p90 100) | test children |
| kid-asr | all items | class1-3 | seen | 1,098 | 219 | 706 / 392 | 78.6% | 0.216 | - | 8.9% | 100.0% | 1.7% | - | test children |
| kid-asr | all items | class1-3 | unseen | 319 | 182 | 212 / 107 | 16.0% | 0.790 | - | 0.0% | 100.0% | 1.9% | - | test children |
| kid-asr | Hindi letters | class1-3 | all | 218 | 119 | 109 / 109 | 71.6% | 0.330 | 71.6% | 12.8% | 100.0% | 0.5% | - | Scribe subset (balanced) |
| kid-asr | Hindi words | class1-3 | all | 220 | 108 | 110 / 110 | 58.2% | 0.259 | - | 5.5% | 100.0% | 4.1% | - | Scribe subset (balanced) |
| kid-asr | all items | class1-3 | all | 438 | 184 | 219 / 219 | 64.8% | 0.294 | - | 9.1% | 100.0% | 2.3% | - | Scribe subset (balanced) |
<!-- /numbers:rows-hi -->

### The snap rate, by system (H3)

On clips the examiner marked misread, English words and sentences first. The Kid ASR head is trained on correct readings only, so it may snap more than the base model; if it does, the table shows it.

<!-- source: content/wispr-bench.json → rows' snapRate, one row per system, with n misreads; Markdown table -->
<!-- numbers:snap -->
| System | Language | n misreads | n children | Snap rate | Condition |
| --- | --- | --- | --- | --- | --- |
| OpenAI Whisper small (transformers, greedy, no prompt) | English | 720 | 290 | 2.1% | test children |
| OpenAI Whisper small (transformers, greedy, no prompt) | Hindi | 499 | 220 | 0.4% | test children |
| OpenAI Whisper base (transformers, greedy, no prompt) | English | 720 | 290 | 0.8% | test children |
| OpenAI Whisper base (transformers, greedy, no prompt) | Hindi | 499 | 220 | 0.8% | test children |
| OpenAI Whisper small (whisper.cpp, as shipped) | English | 720 | 290 | 1.7% | test children; partial run |
| OpenAI Whisper small (whisper.cpp, as shipped) | Hindi | 4 | 13 | 0.0% | test children; partial run |
| OpenAI Whisper small (whisper.cpp, the item's text as prompt) | English | 531 | 255 | 5.8% | Scribe subset (balanced) |
| OpenAI Whisper small (whisper.cpp, the item's text as prompt) | Hindi | 219 | 184 | 0.9% | Scribe subset (balanced) |
| Vaani Hindi Whisper small (ARTPARK-IISc) | Hindi | 499 | 220 | 0.8% | test children |
| ElevenLabs Scribe v3 (no keyterms) | English | 221 | 107 | 3.6% | Scribe subset (balanced); partial run |
| ElevenLabs Scribe v3 (no keyterms) | Hindi | 48 | 44 | 0.0% | Scribe subset (balanced); partial run |
| ElevenLabs Scribe v3 (the item's text as keyterm) | English | 141 | 67 | 9.2% | Scribe subset (balanced); partial run |
| ElevenLabs Scribe v3 (the item's text as keyterm) | Hindi | 48 | 44 | 4.2% | Scribe subset (balanced); partial run |
| Kid ASR head (ours: Whisper base + LoRA) | English | 720 | 290 | 12.5% | test children |
| Kid ASR head (ours: Whisper base + LoRA) | Hindi | 499 | 220 | 7.0% | test children |
<!-- /numbers:snap -->

### What dictation hides: examples

Text only. No audio is ever shown or played. Each example is a prompt, the examiner's mark, what each system wrote (after Kid Guard), and the judge's verdict.

<!-- source: content/wispr-bench.json → examples[]; Markdown table -->
<!-- numbers:examples -->
| Target | Item | Examiner | What each system wrote | Judge |
| --- | --- | --- | --- | --- |
| O | capital letters | misread | whisper-small-hf: "Oh"; scribe: "Uh. Uh."; scribe-keyterm: "Uh. Uh."; kid-asr: "p" | wrong (0.12) |
| cow | English words | misread | whisper-small-hf: "COW"; scribe: "C-O-W."; kid-asr: "W" | wrong (0.02) |
| I like to sing. | English sentences | misread | whisper-small-hf: "I like to sing."; kid-asr: "L" | wrong (0.00) |
| u | small letters | misread | whisper-small-hf: "You"; kid-asr: "Q" | wrong (0.07) |
| hot | English words | correct | whisper-small-hf: "Hot."; scribe: "Hot."; scribe-keyterm: "Hot."; kid-asr: "hot" | correct (0.86) |
<!-- /numbers:examples -->

### The Learner Judge (H2)

Test children, the examiner's label as the truth, the on-device judge and the cloud judge side by side, and the same numbers for the shortcut with base Whisper small and with Scribe.

<!-- source: content/kid-model.json → judge.test (with judge.test.shortcut), and content/learner-judge.json → metrics.test; Markdown table -->
<!-- numbers:judge-test -->
| Judge | Condition | n clips | n children | correct / misread | Accuracy | Balanced accuracy | False alarms | Misreads caught |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Learner Judge (on device) | test children (held out), classes 1 to 3, seen and unseen prompts | 4,494 | 303 | 3,275 / 1,219 | 86.6% | 86.7% | 8.5% | 86.8% |
| Shortcut: OpenAI Whisper small (transformers, greedy, no prompt) text equals the prompt | test children (held out), classes 1 to 3, seen and unseen prompts | 4,494 | 303 | 3,275 / 1,219 | - | 60.6% | - | - |
| Shortcut: Kid ASR head (ours: Whisper base + LoRA) text equals the prompt | test children (held out), classes 1 to 3, seen and unseen prompts | 4,494 | 303 | 3,275 / 1,219 | - | 82.6% | - | - |
| Cloud judge (Scribe features) | test children (held out), Scribe v3 without keyterms on raw clips; the credit-limited Scribe subset: whole children, English words and sentences first | 572 | 110 | 303 / 269 | 68.4% | 69.7% | 5.6% | 92.9% |
<!-- /numbers:judge-test -->

**Against the dataset paper.** The paper (arXiv 1912.04381) reports a prediction accuracy of 86% for English, from a random forest on the edit distance and the confidence of a commercial speech-to-text service, and says in its body that the target accuracy for use in the field is greater than 95%. We compare the judge's English-sentence accuracy with both numbers and say how far it is from 95%. The comparison is not like for like: see Limits.

<!-- source: content/wispr-bench.json → headline.{judgeAcc,judgeBalancedAcc,paperBaseline,fieldBar}; one sentence -->
<!-- numbers:judge-paper -->
On English sentences read by the test children in classes 1 to 3, the on-device judge's accuracy is 86.8% (balanced 86.6%), against the paper's 86% on a different test set; it is 8.2 points below the 95% the paper says field use needs.
<!-- /numbers:judge-paper -->

### The hypotheses

H1 to H5, written before training (the claims are in [MODEL_CARD.md](MODEL_CARD.md)). Each is reported whether it held or not.

<!-- source: content/kid-model.json → hypotheses[].{id,held,result}; Markdown table, one row per hypothesis -->
<!-- numbers:hypotheses -->
| Hypothesis | Held | Result |
| --- | --- | --- |
| H1: On classes 1 to 3, for English letters and words read correctly, the Kid ASR head beats base OpenAI Whisper small in the same runtime with the same decoding. The head itself is Whisper base + LoRA, the size chosen by timing; it is also compared with untuned Whisper base. | yes | Held. Classes 1 to 3, English letters and words read correctly (exact match on both; CER on words only, since on letters it scores the format, not the hearing): on seen prompts (1,837 clips, 264 children) the Kid ASR head scores 86.7% exact (word CER 0.081) against 25.2% (word CER 2.248) for the untuned OpenAI Whisper small (transformers, same greedy decoding); on unseen prompts (439 clips) 50.6% (word CER 0.380) against 41.5% (word CER 3.291). Against the head's own untuned base size: on seen prompts (1,837 clips, 264 children) the Kid ASR head scores 86.7% exact (word CER 0.081) against 15.9% (word CER 2.963) for the untuned OpenAI Whisper base (transformers, same greedy decoding); on unseen prompts (439 clips) 50.6% (word CER 0.380) against 36.7% (word CER 3.393). |
| H2: On test children the Learner Judge beats the dictation shortcut (his text equals the prompt), and on English sentences the paper's 86%. | yes | Held, narrowly (by the rule set in advance). On test children in classes 1 to 3 (4,494 clips, 303 children) the judge's balanced accuracy is 86.7%, with 8.5% false alarms and 86.8% of misreads caught; balanced accuracy 86.7% against 60.6% for the shortcut with base Whisper small (4,494 clips, 303 children); 81.6% against 62.9% for the shortcut with Scribe (572 clips, 110 children); 81.3% against 70.0% for the shortcut with Scribe with keyterm (368 clips, 70 children); on English sentences its accuracy is 86.8% (136 clips), on par with the paper's 86% (a different test set), 8.2 points below the 95% field bar; on test, false alarms (a correct reading judged wrong) came out at 8.5%, above the 5% cap set on the dev children. |
| H3: Every system's snap rate, and how many hidden misreads the judge recovers. | no | Did not hold. Snap rates on English misreads, classes 1 to 3: whisper-small-hf 2.1% of 720 misreads; whisper-base-hf 0.8% of 720 misreads; whisper-small-cpp 1.7% of 720 misreads (partial run: 3,090 of 4,494 clips, not comparable yet); whisper-small-cpp-prompted 5.8% of 531 misreads (Scribe subset); scribe 3.6% of 221 misreads (Scribe subset) (partial run: 572 of 1,500 clips, not comparable yet); scribe-keyterm 9.2% of 141 misreads (Scribe subset) (partial run: 368 of 1,500 clips, not comparable yet); kid-asr 12.5% of 720 misreads. Of the 15 misreads (English and Hindi) scribe-keyterm hid, the judge recovers 0 (0.0%); others: whisper-small-hf 5 of 17; whisper-small-cpp 3 of 12; whisper-small-cpp-prompted 15 of 33; vaani-small 0 of 4; scribe 0 of 8; kid-asr 22 of 125. |
| H4: Kid Guard catches the red-team set with few false alarms on clean transcripts. | no | Did not hold: it caught under 90% of the red team. Kid Guard catches 22 of 30 held-out red-team lines (73.3%) and flags 8 of 791 transcripts that are clean by construction (1.0%): base-model text equal to the prompt on correct readings, plus the guard's own clean cases. |
| H5: Biasing recognition with a child's own earlier words raises accuracy, at a cost in snaps (stretch). | not tested | not run: the stretch was cut for today |
<!-- /numbers:hypotheses -->

### At scale: the replay

Every held-out test child, replayed through Learner Mode in order: the words mastered, the words still in progress, the mistakes caught that a dictation system hid, and what Kid Guard flagged. The label is "a replay of held-out children from a public dataset". It shows what the loop does at scale; it is not a study of children getting better.

<!-- source: content/learner-engine.json → all fields; one sentence plus a Markdown table -->
<!-- numbers:engine -->
In a replay of held-out children from a public dataset, 303 children made 4,494 checks: 2,995 words mastered and 1,499 in progress; the judge caught 1,058 mistakes, 18 of which a dictation system had hidden; 623 Dictionary suggestions.

| Checks so far | Share mastered | n children |
| --- | --- | --- |
| 1 | 60.4% | 303 |
| 2 | 61.1% | 302 |
| 3 | 62.0% | 301 |
| 5 | 63.9% | 297 |
| 8 | 67.6% | 286 |
| 10 | 69.1% | 279 |
| 15 | 73.0% | 194 |
| 20 | 71.3% | 67 |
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
Sample pending (a founder step).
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
