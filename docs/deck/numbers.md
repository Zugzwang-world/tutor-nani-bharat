# Where each number comes from

The numbers live in [numbers.json](numbers.json) and nowhere else. The deck reads them as `{{KEY}}`, the video reads the same file through a symlink (`docs/video/numbers.json`), and the README is filled by one command:

```
node scripts/wispr/numbers.mjs          # refresh derived numbers, fill the README
node scripts/wispr/numbers.mjs --check  # fail if anything is stale
```

Why a script fills the README and the Flow settings sheet: the deck and video have builders that read `{{KEY}}`; those two files have none, so `scripts/wispr/numbers.mjs` rewrites each value between its `<!--n:KEY-->...<!--/n-->` markers. Nobody types a number twice (CLAUDE.md, habits for long work).

"Excerpt" means the fact came from a search summary of the page, not the opened page (problem.md). "Ours" means our own arithmetic.

| Key | Value | What it is | Source | Status |
|---|---|---|---|---|
| `ASER_ALL_SCHOOLS_PCT` | 27.1 | Class 3 children in rural India, all schools, who could read a Class 2 text, ASER 2024 | problem.md, sources 13 (ruralindiaonline.org, theprint.in) | Excerpt. ASER measures foundational reading, not English; the summaries read do not say in which language |
| `ASER_GOVT_SCHOOLS_PCT` | 23.4 | The same, in government schools | problem.md, sources 13 | Excerpt |
| `NEP_HOME_LANGUAGE_MIN_GRADE` | 5 | NEP 2020: the home language should be the medium "until at least Grade 5" | problem.md, source 14 (Rajya Sabha answer PQ 255, 8 Dec 2021) | Excerpt |
| `NEP_HOME_LANGUAGE_PREF_GRADE` | 8 | "...but preferably till Grade 8" | problem.md, source 14 | Excerpt |
| `CENSUS_AGED_5_9_MILLION` | 126.9 | Children aged 5 to 9 in the 2011 Census | problem.md, source 15 (CEIC) | Excerpt; the official table C-14 was not checked; the census is from 2011 |
| `KIDS_5_8_MILLION_OURS` | 101.5 | **Ours:** 126.9 x 4 / 5. Assumes the five single ages 5 to 9 are equally large | Computed by `scripts/wispr/numbers.mjs` | Unverified |
| `STAGE_STEPS_PASSED`, `STAGE_STEPS_TOTAL` | 15, 15 | Stage script steps passed on both runs of the self-test, 28 Nov 2026 | docs/SELFTEST.md | Measured (refresh after the TN-01 gates) |
| `MEDIAN_FIRST_SENTENCE_S` | 2.46 | Median seconds from the send to Nani's first sentence, 22 voice turns, 28 Nov 2026 | docs/SELFTEST.md | Measured (refresh after the TN-01 gates) |
| `VOICE_TURNS_MEASURED` | 22 | Voice turns in that run | docs/SELFTEST.md | Measured |
| `KIMI_FALLBACK_TURNS` | 0 | Turns that fell back to Kimi in that run | docs/SELFTEST.md | Measured |
| `BASELINE_STEPS_PASSED` | 13 | Steps passed by the first run of the 29 Nov 2026 baseline on production, before the Flow work (steps 10 and 13 failed; step 13 passed on rerun) | docs/SELFTEST.md (29 Nov 17:11); docs/verify/TN-01-run.md | Measured |
| `BASELINE_MEDIAN_FIRST_SENTENCE_S` | 2.40 | Median seconds to the first sentence in that run, 11 voice turns | docs/SELFTEST.md (29 Nov 17:11) | Measured |
| `FLOW_PRO_USD_MONTH` | 15 | Wispr Flow Pro, dollars a month | problem.md, plan row (wisprflow.ai/pricing) | Excerpt |
| `FLOW_PRO_USD_YEAR` | 144 | Pro paid yearly, dollars a year | docs/LOOKUPS.md, plans row | Excerpt |
| `FLOW_FREE_WORDS_WEEK` | 2,000 | Free desktop plan, words a week. Sources conflict (3,000 on Android; a 5,000 ceiling) | problem.md, plan row | Excerpt; conflicting |
| `DICTIONARY_ROWS` | 89 | Rows in `docs/wispr/dictionary.csv` | Counted by `scripts/wispr/numbers.mjs` | Derived |
| `SNIPPET_COUNT` | 14 | Entries in `docs/wispr/snippets.json` | Counted by `scripts/wispr/numbers.mjs` | Derived |
| `VIDEO_MAX_MINUTES` | 3 | The organisers' limit for the video | RESEARCH.md, event rules | Rule |
| `DECK_MAX_MB` | 10 | The organisers' limit for the deck PDF | RESEARCH.md, event rules | Rule |

## The Learner Mode keys (`LEARNER_*`)

Written by `scripts/wispr/numbers.mjs` from `content/*.json` (the path of each is in its `LEARNER_KEYS` table). TN-05 wording: a value the bench did not measure reads `not run`; the Wispr Flow sample, which was not run, reads `not run in this round`; a hypothesis with no verdict reads `was not run`, and one the bench marks "Held, narrowly" reads `held narrowly`. `LEARNER_HYPOTHESES` is the five verdicts in one sentence ("H1 held, H2 held narrowly, H3 and H4 did not hold, H5 was not run"), computed, never typed. `LEARNER_JUDGE_VS_PAPER` reads "on par with it (a different test set)" when the judge is within one point of the paper's 86%, as the bench's own H2 text says.

## Rebuilding the deck

`scripts/deck/final.sh DEST [PUBLIC]` refreshes the numbers, builds the template if it is missing, builds the .pptx, renders the PDF (under 10 MB, text kept as text) and checks it: it opens, one page per slide, words on every page, none of the banned words, and the required lines present (the hypotheses sentence, the story URL, the ASER credit, the slides for CHECKLIST 16 to 20). DEST is replaced only when every check passes. Chapter screenshots (`scripts/deck/shots.py` writes `out/story-shots/chN.png` from a local build; the ones in use are saved as `docs/deck/media/shots/chN.jpg`) appear on their slides only when the file exists (`when_image` in `deck.yaml`).

## To add after the TN-01 gates

The paste-to-first-sentence time (median, p90, n) from the `script --via flow` runs goes into `docs/SELFTEST.md`. When it is there, add a key for it here (for example `FLOW_PASTE_TO_SAY_MEDIAN_S`), refresh `MEDIAN_FIRST_SENTENCE_S`, `STAGE_STEPS_PASSED` and `VOICE_TURNS_MEASURED` from the final self-test, and run the command above. Then use the key in the deck as `{{KEY}}` and in the README between markers.

## Not sourced, so not used

- The share of Indian children aged 5 to 8 who speak Hindi at home. No sourced figure; a scout can find one (the Census 2011 language tables are the natural place).
- Households, rupees, revenue, pricing or customers. Office hours ran in builder mode (DECISIONS 39), so the talk has none.
