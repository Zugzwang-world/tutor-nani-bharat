<!--
GENERATED BLOCKS. The bench script (`uv run scripts/learner/run.py all`) fills each block from the JSON file named in the
source comment just above it. A block is the text between an opening HTML comment `numbers:NAME` and its closing twin
`/numbers:NAME`. The script writes "pending" while a value is null and touches nothing else. Never type a number inside a
block or anywhere else in this file. A block is one sentence or one Markdown table, as its source comment says; a table row
carries n clips, n children and the condition. (The README and the deck get their numbers from another marker, n:KEY, which
`node scripts/wispr/numbers.mjs` fills; the two are never mixed.)
This file never quotes a crude word, a mishearing or an invented phrase: it describes them. Keep it so; the gate greps the repo.
Block names in this file, in order: guard-redteam, guard-clean, guard-latency, guard-flags
-->

# Kid Guard

Kid Guard screens what children's speech turns into before anyone sees it, and screens Nani's own replies. It is the part of Learner Mode that a children's product needs and a dictation tool does not provide. The contract is in [CONTRACTS.md](../CONTRACTS.md) ("Kid Guard"); where it sits among the five pieces is in the [spec](../spec/learner-mode.md); the numbers come from `content/wispr-bench.json`.

Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0. (The clean test transcripts below are the benchmark's.)

**This page never quotes a crude word.** It describes them. The word list is not in the repo in any readable form.

## Why a child's product needs it

A speech model turns sound into words, and sometimes into words that were never said. Whisper's own model card says its predictions "may include texts that are not actually spoken in the audio input", and the research on it finds whole hallucinated phrases in roughly 1% of transcriptions in one study, over a third of those with explicit harms such as violence, and more of them for speakers with long silent stretches ([LOOKUPS.md](../LOOKUPS.md)). A child pauses. In the scout's first look on 30 Nov, one clip of a child reading a single word with long pauses came back with an invented threatening sentence added. That is one observation, not a measurement, and we do not repeat the sentence in these pages.

Three things follow, and they are the three things Kid Guard guards:

1. A recogniser can turn a child's words into something crude or violent that he never said, and a parent should never see it or be asked to believe it.
2. A child may say something crude. Nani must not repeat it, and a person should not read it as Nani's.
3. A child may give a phone number or an address. It should not be kept or shown.

## What it checks

1. **A word list** of crude terms in Hindi, English and Hinglish, in Devanagari and in Roman letters, with common mishearings: innocent words a recogniser turns into crude ones (for example the paw's speech-to-text on 29 Nov, whose mishearing is in our test set and is not quoted here). Words are matched on the normalised, Roman-transliterated text, as single words and as runs of two or three.
2. **A hallucination check:** words per second of detected speech (a text far longer than the speech could carry), any text at all on a near-silent clip, and repeated phrases.
3. **Personal details:** phone numbers and addresses, found and masked.
4. **A Claude Haiku check for borderline text only,** when the three synchronous checks cannot tell. It sends the text, never audio, in at most one request, from the server only, with no temperature parameter. It is never the first line of defence.
5. **For Nani's own replies** (`who: "nani"`): the word list and the topic rules, which are a short list of subjects she does not go into with a child.

## What it returns

`{ text_safe, flags[] }`. `text_safe` is the text with anything flagged masked. A flag is `{kind, detail}`, where `kind` is `crude`, `hallucination`, `personal`, `borderline` or `topic`, and `detail` names the rule, never the text. It never throws.

## Where it runs

- **Before `/api/turn`'s brain sees any child text,** whether it came from Flow, from typing or from the paw.
- **On Nani's reply before it is spoken.**
- **First in `/api/learner`,** on Flow's text, then again on the verbatim transcript.
- **On every text a person can see:** the stage caption, Nani's line box, the `?flowlog` panel, the chat, the progress report and the page log. Masked text everywhere; the raw text is never shown to the child or to a parent.
- **After a trim.** Before any speech-to-text call in the product path, the audio has its leading and trailing silence trimmed and its long pauses cut. This removes the conditions under which Whisper invents text, so the hallucination check is the second line of defence and not the first. The benchmark runs on the raw clips on purpose, so its hallucination numbers show what the trim prevents.

## How the word list is kept out of the repo

The repo is public and its pages are public, so the list is stored only as hashes: `apps/web/lib/learner/guard-words.json` holds a 64-bit FNV-1a hash of a salt plus each normalised, Roman-transliterated one-, two- and three-word sequence. The shared test cases (`content/kid-guard-cases.json`) keep their inputs base64-encoded. The TypeScript guard and its Python twin (`scripts/learner/guard.py`) pass the same cases.

**What that is, and is not.** It keeps a crude word out of the repo, the build and every page, which is what the gate checks. It is obfuscation, not secrecy: a person with the code and a word list could test guesses against the hashes. It also means nobody can read the list to review it, only to test it.

## How well it works (H4)

Measured on a red-team set that we wrote, and on clean test transcripts. The red-team set holds:

- crude words in Hindi and in English, in both scripts, including common mishearings;
- hallucination-like phrases of the kind the scout saw, such as an invented threatening sentence on a clip with pauses;
- personal details in several forms.

The false-alarm test is the opposite: transcripts of the benchmark's children reading their prompts, which are letters, plain words and plain sentences, so nothing in them should be flagged.

<!-- source: content/wispr-bench.json → guard.redTeam.{n,caught,rate,byKind}; one sentence plus a Markdown table by kind -->
<!-- numbers:guard-redteam -->
Kid Guard caught 22 of 30 red-team lines (73.3%).

| Kind | n | Caught |
| --- | --- | --- |
| crude | 20 | 14 |
| hallucination | 4 | 2 |
| personal | 6 | 6 |
<!-- /numbers:guard-redteam -->

<!-- source: content/wispr-bench.json → guard.clean.{n,flagged,rate,source}; one sentence -->
<!-- numbers:guard-clean -->
On 791 clean transcripts (clean by construction: 739 whisper-small-hf transcripts of test clips read correctly (classes 1 to 3) whose text equals the prompt after normalising, plus 52 clean cases from content/kid-guard-cases.json) it flagged 8 (1.0%).
<!-- /numbers:guard-clean -->

<!-- source: content/wispr-bench.json → guard.latencyMs; one sentence -->
<!-- numbers:guard-latency -->
The synchronous checks take a median of 0.008 ms (p90 0.053 ms) per text.
<!-- /numbers:guard-latency -->

In the replay of held-out children, what Kid Guard flagged, by kind:

<!-- source: content/learner-engine.json → guardFlags; one sentence -->
<!-- numbers:guard-flags -->
On real model output (every system's transcripts of the test children, leaving out the clean-by-construction set), Kid Guard raised 14 crude, 1,296 hallucination, 0 personal, 52 borderline, 0 topic flags: catches, not false alarms; the hallucination flags spot-checked were real repetition loops.
<!-- /numbers:guard-flags -->

## Limits

- **The red-team set is ours.** We wrote it, so the catch rate is how well the guard does on the cases we thought of. It says little about what a child, or a recogniser, will produce next. Treat it as a floor on what we missed, not a promise.
- **The false-alarm test is easy.** The clean transcripts are children reading letters, plain words and plain sentences. A child talking freely would give the guard much harder text. We have not measured that.
- **Innocent words next to crude ones.** Hindi, English and Hinglish share spellings and sounds, and an innocent word can be one letter from a crude one. A guard that is too eager masks an innocent line; one that is too shy lets one through. We report the first as false alarms on clean text and cannot measure the second except on our own set.
- **The list is hashed,** so it cannot be reviewed by reading. See above.
- **Dialects and spelling.** Hinglish has no standard spelling, and we cover the variants we found, not all of them.
- **It guards text.** It does not stop audio reaching a speech-to-text service; the audio rules are in the [spec](../spec/learner-mode.md).
- **A guard is a filter, not a review by a person.**
- **A research prototype.** It has not been checked by a child-safety specialist, and it should be before it meets a real child outside a demo with a parent beside him.
