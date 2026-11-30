# Learner Mode

How Learner Mode for Wispr Flow works. The brief is [TN-03](../briefs/TN-03-kid-learner-model-8h.md), which folds in [TN-02](../briefs/TN-02-learner-mode-for-wispr-flow.md); the formats, routes and field names are in [CONTRACTS.md](../CONTRACTS.md), "Learner Mode and Kid Guard (TN-03)", and this page does not repeat them. The numbers are in [`docs/learner/`](../learner/) and come from `content/*.json`; none is typed here.

**Status of this page.** It was written on 30 Nov 2026, while the lanes were still building, from the brief and the contract. Where a sentence says what a piece does, it is what the contract fixes; the Coordinator checks each piece against the merged code and edits this page after the merges. Nothing here has been run on production yet.

## The idea in three sentences

A dictation tool answers "what did he say?" and fixes it for you. A child learning English needs a different question answered: did he say the word he was trying to say? Dictation hides that answer, so Learner Mode measures how often (the snap rate), runs a model that answers it, and screens what a child's speech turns into before anyone sees it.

An example. Aarav tries "Moon" and says "mun". Flow, which is built to fix mistakes, types "Moon". A teacher would need to know he said "mun". Learner Mode hears the audio, keeps "mun", and tells Nani that the word was close.

## The five pieces

| # | Piece | What it is | Where it lives |
|---|---|---|---|
| 1 | Kid Bench | A benchmark on real Indian children reading English letters, first words and sentences, and Hindi letters and words. It tests several speech-to-text systems on the same held-out children and reports how often each one hides a mistake | `scripts/learner/`, `content/wispr-bench.json`, [BENCH.md](../learner/BENCH.md) |
| 2 | The Kid Learner Model | OpenAI Whisper small (or base, if training time forces it) with two heads. **Kid ASR** is a LoRA fine-tune on children's voices that hears what he meant. The **Learner Judge** reads the audio next to the target word and says correct, close or wrong. It runs on the stage Mac | `scripts/learner/`, `content/kid-model.json`, [MODEL_CARD.md](../learner/MODEL_CARD.md) |
| 3 | Kid Guard | Screens what children's speech turns into (crude words, invented text, personal details) before a person sees it, and screens Nani's own replies | `apps/web/lib/learner/guard.ts` and its Python twin, [GUARD.md](../learner/GUARD.md) |
| 4 | The Learner Mode API and the data engine | `POST /api/learner` in the cloud, `POST http://127.0.0.1:8765/check` on the Mac, one contract; per-child word profiles that improve with use; a replay of held-out children to show it at scale | `apps/web/app/api/learner/`, `apps/web/lib/learner/`, `scripts/learner/serve.py`, `content/learner-engine.json` |
| 5 | Nani, and the `/wispr-flow` screen | Nani is the first app on it: she corrects a word gently, with the audio as evidence. The screen shows the bench, the model, the guard and the replay | `lib/hearing/`, `lib/turn/`, `components/wall/`, `app/api/turn/`; `apps/web/app/wispr-flow/` |

## The two judges, and which answers when

There are two judges behind one contract.

- **The on-device judge** is the real one. It is the Kid Learner Model, running on MPS on the stage Mac through `uv run scripts/learner/serve.py`. Its features come from the model itself: the log-likelihood of the target text given the audio, the log-likelihood of the model's own free decode, the difference between the two, the edit and sound distance between that decode and the target, the clip's duration, the item type and the language. A small classifier, trained on the examiner's `isCorrect`, turns them into a score. Two thresholds chosen on the dev children cut the score into three verdicts.
- **The cloud judge** is the fallback on production. It lives inside `/api/learner` as TypeScript. It reads a Scribe `scribe_v3` verbatim transcript made with no keyterms, computes features with `apps/web/lib/learner/features.ts` (the only copy of the feature code, so the trained judge and the live judge cannot drift), and applies the logistic-regression weights in `content/learner-judge.json`. It trains on the same splits, on Scribe-without-keyterms transcripts, the transcript the live route gets. No Python runs on Vercel.

**Which answers.** The browser's learner client asks the on-device service first and the cloud route second; the answer carries `engine: "on-device"` or `engine: "cloud"`, and the page shows which. On production the cloud judge answers (Chrome may stop the page reaching the Mac, below). On `pnpm dev` on the stage Mac, the on-device judge answers. The bench reports both judges next to each other.

**Three verdicts.** `correct`, `close` and `wrong`. The "wrong" threshold is chosen on the dev children so that false alarms (a correct reading judged wrong) stay low, and that rate is reported. Between the two thresholds the verdict is `close`, and Nani says "phir se bolo". She never says a child is wrong unless the judge is sure, and the wall never shows "close" as wrong.

**The data splits behind them** (children, never clips; classes 1 to 3, Hindi RJ and UP): `asr` trains the Kid ASR head; `judge` trains the two judges only, on children the head never saw, so the judge does not learn from clips the head has already fitted; `dev` picks checkpoints and thresholds; `test` is looked at once, at the end. Classes 4 and 5 (`extra`) were for training only, and were deleted to free disk after the restart, so this run does not use them. The reasons and numbers are in [BENCH.md](../learner/BENCH.md).

## The learner client's order

`checkLearner` in `apps/web/lib/learner/client.ts`, in this order, and it never throws:

1. Ask `GET http://127.0.0.1:8765/health` once per page, with a 300 ms timeout, and remember the answer.
2. If the service answered, post the check to its `/check` (3 s timeout). The result is then posted to `POST /api/learner/record` so the child's word profile has it (text and verdicts, no audio).
3. Otherwise, or if that failed, post to `/api/learner` in the cloud.
4. If neither answered, it returns nothing, and the turn goes on without a word check.

**The turn never waits for the check.** It runs alongside Nani's reply. When it returns, the page sends a `word` cue to the wall (a word card: the target, one to three stars, "say it with Nani"), and the next turn carries the latest checks to `/api/turn` in the `learner` field, which puts one line in Nani's prompt, for example `Word check: Moon — he said "mun" (close)`. So Nani's first sentence is not slower, and she corrects on her next reply. She corrects a word once, and only a day's word with a check behind it; with no check, the older rule stands and she praises the idea.

Without keys the cloud route answers 503 "key not set", the judge's weights still load, and every page still renders.

## On-device at 127.0.0.1:8765, and Chrome

The on-device service answers `GET /health` and `POST /check`, and sends `Access-Control-Allow-Origin: *` and `Access-Control-Allow-Private-Network: true`.

- **On `pnpm dev`** the page runs on the stage Mac, next to the service, and the contract says it works.
- **From the production page** (`https://tutor-nani-bharat.vercel.app`) Chrome may block the call or ask the person for permission. Chrome's Local Network Access prompt launched in Chrome 142; whether a call to `127.0.0.1` needs its own permission, and how Chrome treats a page served from `localhost`, were not confirmed ([LOOKUPS.md](../LOOKUPS.md), 30 Nov). Nobody had run the call from production when this was written. The brief asks for one attempt and a note. If Chrome blocks it, the cloud judge answers on production, and the demo's on-device moment runs from `pnpm dev` on the stage Mac.
- The two fallbacks are in [DEMO-v2.md](../learner/DEMO-v2.md) and the shot list.

## Kid Guard, and where it runs

The detail is in [GUARD.md](../learner/GUARD.md). In one line: a word list (stored only as hashes), a check for invented text (words per second of detected speech, text on a near-silent clip, repeated phrases), masking of phone numbers and addresses, and a Claude Haiku check only for borderline text. It returns `{text_safe, flags[]}` and never throws.

It runs before `/api/turn`'s brain sees any child text (from Flow, typed or the paw), on Nani's reply before it is spoken, first in `/api/learner`, and on every text a person can see: the stage caption, the line box, the `?flowlog` panel, the chat, the report and the page log. Masked text everywhere. Before any speech-to-text call in the product path, the audio has its leading and trailing silence trimmed and its long pauses cut, which removes the conditions under which Whisper invents text; the bench runs on the raw clips, so its numbers show the problem the trim fixes.

## The word profile

Each check adds to the child's word profile: text and verdicts only, never audio. It is stored in `progress_days` rows whose `child_id` is `"<child>:learner"`, one row per IST day, and the profile is computed from them (`/api/reset` deletes them; the report's own rows are untouched). `GET /api/learner/profile?child=aarav` returns the latest 50 checks, the words mastered, the words in progress, the snaps caught, practice words and suggested Dictionary words. The rule for "mastered" and "in progress" lives in the code under `apps/web/lib/learner/`, not here, so the two cannot disagree. It works without keys from the in-memory store.

The profile does three things:

- It suggests words for Flow's Dictionary: `docs/wispr/dictionary.csv` gains a per-child section from `scripts/wispr/export.mjs`.
- It hands the Lessons agent's planner the words in progress, so Nani practises those next.
- Later, when Flow's API is open to us, it can send those words as the `dictionary_context` of each turn (the API is by approval only, [LOOKUPS.md](../LOOKUPS.md)).

## The data engine

Two loops.

- **Per child.** Every check updates his profile; the profile steers Flow's Dictionary and Nani's plan; the next check is better informed.
- **Across children.** The replay takes every held-out test child, in order, through Learner Mode: the profile after each check, the words mastered, the words still in progress, the mistakes caught that a dictation system hid. The aggregates are in `content/learner-engine.json`, labelled "a replay of held-out children from a public dataset". It shows what the loop does; it is not a study of children getting better.

## The shadow recording rules

Flow gives Nani text, not sound. To check a word Learner Mode needs the audio, so the page keeps a short recording of the mic on the side.

- **Only after the one setup tap** on `/stage` or `/toy` (the tap that already unlocks sound and the mic). Flow and Chrome can share the Mac's mic.
- **A short rolling buffer, in memory.** When Flow's paste lands, the page cuts one line out of it: from the end of Nani's last audio (or about 12 s back) up to the paste, with leading and trailing silence trimmed. If there is less than 0.3 s of speech, there is no check.
- **Never Nani.** The cut starts after her audio ends, so the buffer never holds her voice.
- **Never stored.** The audio is sent to the check, which is the model call that needs it, and then dropped. Only text and verdicts are kept. No session audio is stored anywhere, and no child's audio goes anywhere else. Paw turns already have their audio and use it the same way.
- **Never played.** ASER audio is never played on any page.

The Wispr Flow sample is the one place clips are played, and it is played through the Mac's speakers with `afplay`, not on a page ([BENCH.md](../learner/BENCH.md)).

## Hinglish and the transliteration

Flow is set to Hinglish, which writes Hindi in Roman letters ([flow-settings.md](flow-settings.md)). If Flow writes Devanagari anyway, the learner client transliterates to Roman before it matches words, using the one normalisation module (`scripts/learner/normalize.py` and `apps/web/lib/learner/normalize.ts`, which pass the same cases in `content/learner-normalize-cases.json`). Nothing else changes.

## Where the numbers and the credit come from

Every number on `/wispr-flow`, in the README, the deck and the video comes from `content/wispr-bench.json`, `kid-model.json`, `learner-judge.json` and `learner-engine.json`, written by `uv run scripts/learner/run.py all`. A value not yet measured is `null` and shows as "pending". Wherever the numbers show, so does the credit the ASER licence requires: "Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0."

## What it is not

A research prototype. The weights stay on the stage Mac under the dataset's non-commercial licence. Nobody under 16 can be a Wispr Flow user under Flow's own terms in India ([LOOKUPS.md](../LOOKUPS.md)), so this is a proposal for Flow to take up, not a feature it can switch on today. The Wispr Flow sample (50 clips played through speakers, indicative) is pending: a founder step.
