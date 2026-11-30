<!--
GENERATED BLOCKS. The bench script (`uv run scripts/learner/run.py all`) fills each block from the JSON file named in the
source comment just above it. A block is the text between an opening HTML comment `numbers:NAME` and its closing twin
`/numbers:NAME`. The script writes "pending" while a value is null and touches nothing else. Never type a number inside a
block or anywhere else in this file. A block is one sentence or one Markdown table, as its source comment says; a table row
carries n clips, n children and the condition. (The README and the deck get their numbers from another marker, n:KEY, which
`node scripts/wispr/numbers.mjs` fills; the two are never mixed.)
Block names in this file, in order: training, dataset, heldout-prompts, asr-rows, judge-test, judge-dev, hypotheses, misread-share, weights, onDevice
-->

# The Kid Learner Model: model card

A research prototype. It is the model behind Learner Mode for Wispr Flow ([spec](../spec/learner-mode.md)), built for Tutor Nani Bharat on 30 Nov 2026, in one unattended run ([brief TN-03](../briefs/TN-03-kid-learner-model-8h.md)). The numbers are in `content/kid-model.json` and `content/learner-judge.json`; the benchmark they come from is described in [BENCH.md](BENCH.md).

Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0.

The dataset asks to be cited as: D. Agarwal, J. Gupchup and N. Baghel, "A Dataset for Measuring Reading Levels In India At Scale", ICASSP 2020, DOI 10.1109/ICASSP40776.2020.9053380.

## What it is

One base model and two heads.

- **Base:** OpenAI Whisper small (`openai/whisper-small`), or Whisper base if 50 timed training steps showed a useful number of epochs would not fit the training window. The block below says which was used and how long it took.
- **Kid ASR** is a LoRA fine-tune of the base on children's voices. It is for hearing what a child meant. It is trained on clips the examiner marked as read correctly, with the prompt text as the target, the language token set per item and no timestamps.
- **The Learner Judge** is a verifier. It reads the same audio together with the target word, and gives a score and one of three verdicts: `correct`, `close` or `wrong`. It does not transcribe. It is a small classifier trained on the examiner's `isCorrect` label, on features the Kid ASR head computes.

It runs on device, on the stage Mac, on Apple's MPS. The audio never has to leave the machine.

<!-- source: content/kid-model.json → base, lora, training; sentence plus table -->
<!-- numbers:training -->
Base openai/whisper-base; LoRA r 32, alpha 64, dropout 0.05 on k_proj, out_proj, q_proj, v_proj (2,359,296 trainable parameters); trained on 7,256 clips read correctly by 792 children, 590 steps (1.0 epochs, 84.6 minutes, 6.476 s per step); the best checkpoint by dev CER is step 589.

| Step | Dev CER |
| --- | --- |
| 0 | 2.216 |
| 28 | 0.479 |
| 223 | 0.283 |
| 406 | 0.229 |
| 589 | 0.196 |
<!-- /numbers:training -->

## Why

Dictation is built to fix what you said. For a child learning English, the mistake is the point. Flow writes "Moon" when he said "mun", and a teacher needs to know he said "mun". We call a system's text equalling the prompt on a clip the examiner marked misread a **snap**: the system snapped the child's attempt onto the word he was asked to read, and hid the mistake. The model has two jobs: hear a child's English better than the base model does, and say whether the word was right, so that Nani can answer a near miss with "phir se bolo" and not with a wrong word.

Wispr Flow is the customer this is built for. A model like this is what Flow would need to serve children who are learning English from their home language, in India first.

## Intended use, and not

- **Intended:** a demonstration, to show that the idea works and to give Wispr Flow a recipe it can repeat on its own data; and Nani's pronunciation feedback in this repo's demo.
- **Not intended:** grading or ranking a child; any decision about a child's schooling; any use with a child outside a demo with a parent present; any commercial use of the weights (the data licence forbids it); any claim about a child's exact age or about children in general.
- **A verdict is a nudge, not a mark.** Nani says "phir se bolo" for a near miss and never tells a child he is wrong unless the judge is sure (the "wrong" threshold is set so that a correct reading is rarely judged wrong; the rate is in the results).

## Data

The ASER dataset, from Pratham, collected in 2019: children reading aloud in a field assessment, recorded with an Android app, with the examiner's mark of whether each item was read correctly. Its address is https://github.com/PrathamOrg/ASER-Dataset. Its licence is CC BY-NC-SA 4.0 (non-commercial, credit, share-alike). No audio, no clip and no weight is in this repo. [LOOKUPS.md](../LOOKUPS.md) holds what we checked and when.

What we used:

- **Children in classes 1 to 3** from the Hindi RJ and Hindi UP folders (Rajasthan and Uttar Pradesh). Classes 4 and 5 were set aside as extra training data, never as test, and after the Mac restarted were deleted to free disk, so this run does not use them. No Marathi.
- **English:** capital letters, small letters, words (three-letter words such as sun, cat and man) and sentences. **Hindi:** letters and words. No paragraphs or stories.
- **Converted** from the dataset's AMR-WB clips to 16 kHz mono WAV.
- **Anonymised.** Children are `k-0001` and so on; the map back to the dataset's zip names stays in a private file. The dataset's JSON carries device IDs, which are never committed.

<!-- source: content/wispr-bench.json → dataset.{children,clips,hours,split}; one sentence -->
<!-- numbers:dataset -->
Classes 1 to 3 from Hindi RJ and Hindi UP: 1,515 children, 22,466 clips, 20.77 hours of audio; split by child into 849 children who train the Kid ASR head, 211 who train the judges, 152 dev and 303 test children.
<!-- /numbers:dataset -->

**The split is by child, never by clip,** so no child is in two sets. 70% to train, 10% dev and 20% test, stratified by class and region; the 70% is cut into `asr` (trains the Kid ASR head, 56% of children) and `judge` (trains the judges only, 14%, on children the head never saw). `noOfMistakes` is a section total with `200` as a placeholder, so it is never used per clip.

**Held-out prompts.** The English prompt set is small: 24 capital letters, 23 small letters, 28 three-letter words and 22 sentences. So about a fifth of the words and of the letters is held out of all training, and a letter counts in both cases. That gives two test conditions, always reported apart: **new children on seen prompts**, and **new children on unseen prompts**. The second one is the honest test of whether the model learned to hear English, or only learned these 70-odd prompts.

<!-- source: content/wispr-bench.json → dataset.heldoutPrompts; one sentence -->
<!-- numbers:heldout-prompts -->
Distinct prompts held out of all training: 4 capital letters, 5 small letters, 5 English words, 3 English sentences, 3 Hindi letters, 7 Hindi words.
<!-- /numbers:heldout-prompts -->

## Training

- **Method:** LoRA through transformers and peft on MPS, on the attention layers of the encoder and the decoder of the base. The adapter's rank, alpha, dropout and trainable parameters are in the training block above.
- **Which clips:** correct readings of the `asr` children, with `que_text` as the text.
- **Which checkpoint:** the one with the lowest character error rate on the dev children, with early stopping, saving often so a stop loses little. The test children were never looked at before the final evaluation.
- **The judge:** logistic regression or a small gradient-boosted model, trained on the `judge` children's `isCorrect`, on features computed by the Kid ASR head: the log-likelihood of the target text, the log-likelihood of the model's own free decode, the difference between the two, the edit and sound distance between that decode and the target, the clip's duration, the item type and the language. The two thresholds are chosen on the dev children, then the test children are evaluated once.
- **The cloud judge** (the fallback on Vercel) is a logistic regression on features of an ElevenLabs Scribe transcript made without keyterms, trained on the same splits, as JSON weights. It is reported next to the on-device judge.
- **Normalisation.** One module, in Python and TypeScript, passes the same cases in `content/learner-normalize-cases.json`: case and punctuation; English letter names in Roman letters and in Devanagari ("ay", "bee", "em" and ए, बी, एम), since the Vaani Hindi model writes them so; a capital and a small letter count as the same letter; for Hindi, Unicode NFC and the nukta and chandrabindu variants, with Devanagari to Roman transliteration for comparing across scripts.

## Results

Every number below comes from the JSON files. The test conditions are written under each block. The full tables, with n clips, n children and the condition next to each cell, are in [BENCH.md](BENCH.md).

### The hearing head, against the base model (H1)

The fair comparison is the base Whisper small run in the same runtime with the same decoding (greedy, no prompt, the language set per item). On children in classes 1 to 3, for English letters and words read correctly: exact match after normalising, and character error rate, for seen and for unseen prompts.

<!-- source: content/kid-model.json → asr.rows, paired with the base rows of content/wispr-bench.json; Markdown table -->
<!-- numbers:asr-rows -->
| Items | Slice | Prompts | n clips | n children | Kid exact | Base exact | Kid CER | Base CER | Kid snap | Base snap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| capital letters | class1-3 | seen | 1,189 | 286 | 85.8% | 16.4% | 0.152 | 6.025 | 9.2% | 0.8% |
| small letters | class1-3 | seen | 756 | 194 | 87.1% | 16.3% | 0.134 | 4.980 | 8.0% | 1.8% |
| English words | class1-3 | seen | 438 | 120 | 89.3% | 12.8% | 0.081 | 2.963 | 21.0% | 0.0% |
| English sentences | class1-3 | seen | 110 | 39 | 83.9% | 25.8% | 0.097 | 0.286 | 22.9% | 2.1% |
| letters | class1-3 | seen | 1,945 | 287 | 86.3% | 16.4% | 0.144 | 5.603 | 8.8% | 1.1% |
| all items | class1-3 | seen | 2,493 | 289 | 86.6% | 16.2% | 0.135 | 5.091 | 14.0% | 0.8% |
| capital letters | class1-3 | unseen | 214 | 161 | 55.8% | 34.5% | 0.747 | 3.718 | 2.5% | 0.0% |
| small letters | class1-3 | unseen | 204 | 112 | 47.1% | 44.9% | 0.652 | 5.385 | 5.9% | 5.9% |
| English words | class1-3 | unseen | 140 | 57 | 47.4% | 21.8% | 0.380 | 3.393 | 3.2% | 0.0% |
| English sentences | class1-3 | unseen | 26 | 15 | 94.7% | 79.0% | 0.003 | 0.075 | 42.9% | 0.0% |
| letters | class1-3 | unseen | 418 | 241 | 51.2% | 39.9% | 0.698 | 4.582 | 3.5% | 1.8% |
| all items | class1-3 | unseen | 584 | 244 | 52.4% | 38.4% | 0.615 | 4.192 | 5.6% | 0.8% |
| capital letters | class1-3 | all | 1,403 | 287 | 81.1% | 19.2% | 0.244 | 5.668 | 8.2% | 0.7% |
| small letters | class1-3 | all | 960 | 195 | 78.1% | 22.7% | 0.250 | 5.071 | 7.8% | 2.3% |
| English words | class1-3 | all | 578 | 121 | 79.1% | 14.9% | 0.154 | 3.067 | 16.7% | 0.0% |
| English sentences | class1-3 | all | 136 | 39 | 86.4% | 38.3% | 0.075 | 0.236 | 25.4% | 1.8% |
| letters | class1-3 | all | 2,363 | 288 | 79.8% | 20.7% | 0.246 | 5.414 | 8.1% | 1.2% |
| all items | class1-3 | all | 3,077 | 290 | 80.0% | 20.5% | 0.228 | 4.917 | 12.5% | 0.8% |
| Hindi letters | class1-3 | seen | 647 | 167 | 80.3% | 9.3% | 0.235 | 26.598 | 13.8% | 1.1% |
| Hindi words | class1-3 | seen | 451 | 129 | 75.1% | 10.3% | 0.178 | 6.145 | 5.1% | 0.5% |
| letters | class1-3 | seen | 647 | 167 | 80.3% | 9.3% | 0.235 | 26.598 | 13.8% | 1.1% |
| all items | class1-3 | seen | 1,098 | 219 | 78.6% | 9.6% | 0.216 | 19.848 | 8.9% | 0.8% |
| Hindi letters | class1-3 | unseen | 165 | 146 | 14.6% | 10.2% | 0.956 | 29.431 | 0.0% | 0.0% |
| Hindi words | class1-3 | unseen | 154 | 79 | 18.7% | 14.7% | 0.486 | 5.230 | 0.0% | 1.3% |
| letters | class1-3 | unseen | 165 | 146 | 14.6% | 10.2% | 0.956 | 29.431 | 0.0% | 0.0% |
| all items | class1-3 | unseen | 319 | 182 | 16.0% | 11.8% | 0.790 | 20.869 | 0.0% | 0.9% |
| Hindi letters | class1-3 | all | 812 | 168 | 65.6% | 9.5% | 0.397 | 27.234 | 11.9% | 1.0% |
| Hindi words | class1-3 | all | 605 | 130 | 61.4% | 11.4% | 0.253 | 5.922 | 3.7% | 0.7% |
| letters | class1-3 | all | 812 | 168 | 65.6% | 9.5% | 0.397 | 27.234 | 11.9% | 1.0% |
| all items | class1-3 | all | 1,417 | 220 | 64.2% | 10.1% | 0.349 | 20.084 | 7.0% | 0.8% |
<!-- /numbers:asr-rows -->

### The judge (H2)

Test children (held out), the examiner's label as the truth. Accuracy and balanced accuracy (the mean of the recall on correct readings and the recall on misreads), the false-alarm rate (a correct reading judged `wrong`), the share of misreads caught (judged `wrong` or `close`), the verdict counts, and the same numbers for "his text equals the prompt", the shortcut a dictation system implies, with base Whisper small and with Scribe. The on-device judge and the cloud judge are shown side by side. For English sentences it is set against the dataset paper's 86%, which is a different test (see Limits).

<!-- source: content/kid-model.json → judge.test, and content/learner-judge.json → metrics.test; Markdown table -->
<!-- numbers:judge-test -->
| Judge | Condition | n clips | n children | correct / misread | Accuracy | Balanced accuracy | False alarms | Misreads caught |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Learner Judge (on device) | test children (held out), classes 1 to 3, seen and unseen prompts | 4,494 | 303 | 3,275 / 1,219 | 86.6% | 86.7% | 8.5% | 86.8% |
| Shortcut: OpenAI Whisper small (transformers, greedy, no prompt) text equals the prompt | test children (held out), classes 1 to 3, seen and unseen prompts | 4,494 | 303 | 3,275 / 1,219 | - | 60.6% | - | - |
| Shortcut: Kid ASR head (ours: Whisper base + LoRA) text equals the prompt | test children (held out), classes 1 to 3, seen and unseen prompts | 4,494 | 303 | 3,275 / 1,219 | - | 82.6% | - | - |
| Cloud judge (Scribe features) | test children (held out), Scribe v3 without keyterms on raw clips; the credit-limited Scribe subset: whole children, English words and sentences first | 572 | 110 | 303 / 269 | 68.4% | 69.7% | 5.6% | 92.9% |
<!-- /numbers:judge-test -->

The thresholds were chosen on the dev children:

<!-- source: content/kid-model.json → judge.thresholds and judge.dev; one sentence -->
<!-- numbers:judge-dev -->
Chosen on the dev children only (1,852 clips, 152 children, seen prompts): a score under 0.214 is "wrong" (false alarms on dev 5.0%, the cap is 5%), a score of 0.418 or more is "correct", and between is "close"; dev balanced accuracy 89.3%.
<!-- /numbers:judge-dev -->

### The hypotheses

These were written before any training, in brief TN-03 (committed as d78b759 on 30 Nov 2026). A result counts only on held-out children. Each is reported whether it held or not.

- **H1.** On classes 1 to 3, for English letters and words read correctly, the Kid ASR head beats base Whisper small run in the same runtime with the same decoding: higher exact match and lower CER, for seen and unseen prompts.
- **H2.** On test children the Learner Judge has higher balanced accuracy than "his text equals the prompt", using base Whisper small and using Scribe. On English sentences it beats the paper's 86%. Report how far it is from 95%, the bar the paper says field use needs, the false-alarm rate and the share of misreads caught.
- **H3.** Report every system's snap rate. Fine-tuning on correct readings may make the Kid ASR head snap more than the base model; say so if it does. Report how many misreads each dictation system hid that the judge recovers.
- **H4.** Kid Guard catches a red-team set (crude words in Hindi and English, in both scripts, mishearings, invented phrases) with few false alarms on clean test transcripts ([GUARD.md](GUARD.md)).
- **H5.** (Stretch.) Replaying each test child's items in order, with recognition biased by his own earlier words, raises accuracy; report the snap rate it costs.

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

## Limits

Read these before reading any number above.

- **There are no human transcripts of what a child said on a misread clip.** The only truth on a misread clip is the examiner's mark. A clip marked correct can use the prompt as its reference; a clip marked misread cannot. So a snap means "the text equals the prompt on a clip an examiner marked misread". It can also mean the examiner was wrong, or that the clip was marked on something other than the word. We cannot tell which.
- **Letters are misread less often than words and sentences.** In the scout's sample of 240 children across all classes (RESEARCH.md), examiners marked capital letters misread 12% of the time and small letters 8%, against about 25% for words and 23% for sentences. Children in classes 1 to 3 misread more often than that sample did, and the uneven share still makes accuracy easy to inflate, so every metric is reported with its class balance, balanced accuracy is used for the judge, and the snap rate is taken from words and sentences first. The share on our own test children:

<!-- source: content/wispr-bench.json → dataset.misreadShare; one sentence -->
<!-- numbers:misread-share -->
On the test children (classes 1 to 3) the examiners marked misread 19.9% of capital letters, 13.4% of small letters, 44.5% of English words, 40.4% of English sentences, 24.9% of Hindi letters, 49.1% of Hindi words.
<!-- /numbers:misread-share -->
- **Classes 1 to 3 stand for "ages 5 to 8", and no exact age is claimed.** The dataset's `ageGroup` field is unreliable (it has buckets such as "less than 5 years" and "15-18years", against a README that says 6 to 14), so we filter on `studClass`. In the sample, children in classes 1 to 3 were mostly aged 7 to 10, some 5 to 7, a few younger or older.
- **The paper's test set differs from ours.** The dataset paper's 86% is for telling whether a child is at sentence level, from a commercial speech-to-text service's output and confidence, with a random forest, on a split the paper does not state. Our judge answers a different question, per clip, on held-out children. We show both numbers side by side because the paper gives the only reference point, and we never present it as a like-for-like win.
- **The spot check of 14 clips is not evidence.** The scout's first look at whisper.cpp and the Vaani model on 14 clips from two children was only a first look. We never quote it as a result.
- **One dataset, one app, one year.** Test children come from the same collection as the training children: same app, same field assessment, same examiners, two states. We have no test on another dataset or in a classroom. The Wispr Flow sample (50 clips played through a speaker) would be the only out-of-distribution check; it is pending, a founder step, and indicative when it is run.
- **Reading aloud, not talking.** The clips are a child reading a prompt. Nani's turns are conversation. We have not tested the model on a child talking to Nani.
- **Accent is not mistake, and we cannot separate them.** The examiner's mark decides. If examiners were lenient or strict about Indian-English pronunciation, the model learned that.
- **Letters and words only for Hindi, and no Marathi.**
- **Sending clips to a commercial service.** The baselines send test clips to ElevenLabs Scribe (and the Flow sample, if it is run, sends 50 clips through Flow's cloud transcription, with its "Improve the model" setting off). Under the "never send audio anywhere but the call that checks it" rule that is allowed. Whether non-commercial research on a hackathon is within the licence is our reading, not legal advice; ElevenLabs' retention of API audio was not checked; and Flow's default for Dictation Cloud Storage is not stated on its page ([LOOKUPS.md](../LOOKUPS.md)).

## The licence, and what it means

The data is CC BY-NC-SA 4.0: use for non-commercial purposes only, credit required, and anything shared that is built from it carries the same licence. Our reading, not legal advice:

- The audio, the clips cut from it and the trained weights stay out of git and off Vercel. They live on this Mac in a folder outside the repo.
- The weights are a research demo under that licence. They are not uploaded anywhere: publishing weights trained on children's voices is public and hard to undo, so an upload to Hugging Face, under CC BY-NC-SA 4.0, is the founder's decision (DECISIONS 89).
- This repo's code is MIT. The code is not built from the data; the weights are.
- The credit line and the paper's citation, given at the top of this card, go wherever these numbers go: the README, `/wispr-flow`, the deck and the video.

<!-- source: content/kid-model.json → weights.{where,license,huggingFace}; one sentence -->
<!-- numbers:weights -->
The adapter weights are on the stage Mac only, outside the repo (the data folder's models/kid/base/best), under CC BY-NC-SA 4.0; Hugging Face: not uploaded.
<!-- /numbers:weights -->

## How the model runs

`uv run scripts/learner/serve.py` starts the on-device service at `http://127.0.0.1:8765/check`; it speaks the same contract as the cloud route `/api/learner` ([spec](../spec/learner-mode.md), [CONTRACTS.md](../CONTRACTS.md)). Latency per clip on this Mac:

<!-- source: content/kid-model.json → onDevice.latencyMs; one sentence -->
<!-- numbers:onDevice -->
On this Mac the Kid ASR head takes a median of 64 ms per clip (p90 84 ms), timed one clip at a time; the service answers at http://127.0.0.1:8765/check.
<!-- /numbers:onDevice -->

## How Wispr Flow would retrain it

Our weights prove the recipe on public research data under a non-commercial licence. They are not a product. Flow would run the same steps on its own data, with its own consent:

1. **Collect consented reading audio from parents,** for children with a parent present: a prompt, the audio, and a mark of read correctly or not from a parent or a teacher. Flow's own terms put the age floor at 13 in the US and 16 elsewhere, so this needs Flow to change its terms or ship a parent-held profile ([LOOKUPS.md](../LOOKUPS.md)).
2. **Split by child.** One part trains the hearing head, a second trains the judge (children the head never saw), a third picks thresholds, a fourth is looked at once.
3. **Train the hearing head** with LoRA on correct readings, the checkpoint chosen on the dev children.
4. **Train the judge** on features from that head, and pick the "wrong" threshold so that a correct reading is rarely judged wrong.
5. **Test on held-out children,** on seen and unseen prompts, and publish the snap rate next to the accuracy.
6. **Keep it getting better per child.** The data engine's word profiles feed each child's Dictionary and each turn's context; a replay of held-out children shows the loop.

The code for every step is `scripts/learner/`, in this repo under the MIT licence; `uv run scripts/learner/run.py all` runs the stages from the manifest to the JSON.
