# Demo path v2

A draft of the next [DEMO.md](../thinking-partner/DEMO.md), written 30 Nov 2026 from brief TN-03, section 5.4, and the contract. The Coordinator moves it into DEMO.md when the lanes have merged and the steps below have been walked once. **Steps 1 to 16 are exactly as in DEMO.md** and are not repeated here. The **15-step gate stays as it is**: steps 1 to 15 gate, step 16 is reported. **Steps 17 to 19 (the learner moment) and the payoff are reported, not gated.**

## Setup, on top of DEMO.md's

- The same Chrome, full screen, on **`/stage?shadow=1`** (the shadow recording is opt-in: without `?shadow=1` a Flow line gets no word check, which is how the 15-step gate runs); the same Flow settings (Hinglish, cleanup None, one key). The one setup tap that unlocks sound and the mic also starts the shadow recording, so Learner Mode has the audio to check. A paw turn is always checked.
- **`/wispr-flow` in a second tab,** ready for the payoff. Its live strip shows each check a few seconds after it happens.
- **Which judge answers.**
  - On the **production link** (what a judge opens), the cloud judge answers, because Chrome may block or ask before a public page can reach the Mac's service at `127.0.0.1:8765`. The check works with keys and says "key not set" without them; the page shows `engine: cloud`.
  - On the **stage Mac, from `pnpm dev`, with `uv run scripts/learner/serve.py` running,** the on-device judge answers and the page shows `engine: on-device`. Use this for the video. If Chrome asks to allow the page to reach devices on the local network, allow it on the stage Mac only, with the service running.
- **Reset (Alt+R) also clears the word profile.** Reset before a take, not between steps 17 and 19.
- Moon must be one of today's words. On the seed it is: step 3 teaches it, and the planner keeps it for the day.

## The learner moment, steps 17 to 19

Step 16 ended the session (a sleepy Nani, "Phir milenge!"). Aarav's next words start a new one and wake her. If the story reads better with the moment before the goodbye, put 17 to 19 between steps 15 and 16; nothing else changes.

17. **The catch.** Aarav says "Nani, mun!" through the Flow key, the way a six-year-old says it, with a short "u". Flow writes "Moon", because it is built to fix what you said.
    - Nani answers at once and normally (her first sentence is no slower: the check runs alongside her reply).
    - A moment later, when the check returns, the wall draws a word card for **Moon**: two stars, **"close"**, and "say it with Nani". It never says "wrong".
    - On `/wispr-flow`, within a few seconds, the live strip shows the check: Moon, close, "mun" heard, "Moon" written by Flow, and which judge answered.
18. **The correction.** Aarav says anything next, for example "Phir se!" or "Nani, aur batao!" through the Flow key. Nani now holds the check in her prompt (`Word check: Moon — he said "mun" (close)`), and says it once, slowly and warmly, in her own words, something like "Mooon! Mere saath bolo: Moon!", and praises the try. Nani corrects a word only once, so do not expect it again.
19. **He says it.** Aarav says "Moooon!" clearly through the Flow key. A second check returns **correct**, the card shows three stars, and Nani praises "Moon" by name.

**Say at step 17:** "Flow wrote Moon. He said mun. A dictation tool fixed his mistake, and a teacher would never know."

**What can go wrong.**
- No word card appears: Flow wrote something that is not a day's word (for example "Mun"), so there was nothing to check. Say it again, or use the paw (click it, say "mun", click again); the paw's text is the line the check starts from, and it keeps its own audio.
- The card shows three stars for "mun": the judge is not perfect. The bench says how often. Say so and go on.
- Chrome blocks the on-device service on production: the cloud judge answers, and nothing visible changes except the engine label.
- The check never blocks Nani. If it fails, she goes on and nothing is shown.

## The payoff: `/wispr-flow`, steps 20 and on

Open the second tab. Say what you point at, then read the number off the page; never quote one from memory, because every number on the page comes from the JSON and may have been refreshed since this was written. Where a number reads "pending", skip the sentence.

20. **The hero.** The three numbers at the top: the snap rate, the judge against the dataset paper's 86%, and the children and clips tested. Say: "This is how often a dictation tool hides a child's mistake, and this is whether a model can win it back."
21. **What dictation hides.** The text examples: the target, what each system wrote, the verdict. Follow the page: say the target of the first example and what dictation wrote for it. Moon itself is the live example from step 17, not one of the page's.
22. **Kid Bench.** One chart, the Kid ASR head against base Whisper small, English letters and words, classes 1 to 3, and the condition written under it: new children, seen prompts and unseen prompts. Point at the Wispr Flow entry. Until the founder has run the 50-clip sample it reads "sample pending": say so, and do not describe a number. Once it has been run, say it is indicative: 50 clips played through a speaker.
23. **The Kid Learner Model.** Its two heads, and that it runs on the Mac, so the child's audio stays there. Point at the on-device latency.
24. **The judge.** Its accuracy against 86% (and against the 95% the paper says field use needs), the false-alarm rate, and the hypotheses: say plainly which held and which did not. Say that the paper's test is a different one.
25. **Kid Guard.** What it blocks and how well it did on our red-team set, and the false alarms on clean transcripts. Never read an example out loud; the page describes them.
26. **At scale.** The replay of held-out children: "a replay of held-out children from a public dataset", with the words mastered, the mistakes caught and the number of those that a dictation tool had hidden.
27. **Live.** Scroll to the strip. Point at the Moon check from step 17.
28. **For Wispr Flow.** What Flow could ship, in the order on the page. Say the honest line out loud: "Flow's own terms put the age floor at 16 in India, so this is a proposal for Flow to take up, not a switch it can flip today."
29. **The footer.** The credit line: Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0. And the honest notes: a research prototype, weights that stay on the Mac, the Flow sample pending (or indicative, once run).

The order follows the page as TN-03 5.5 describes it. If the page as built orders its sections differently, follow the page and renumber.

## Timing

Steps 17 to 19 take about 90 seconds with Nani's replies. The payoff takes about 90 seconds at one section every ten seconds or so; skip 23 and 26 if short.

## If something goes wrong

- **`/wispr-flow` shows "pending":** the numbers are not measured yet. Say what the page is for and go on; do not read a placeholder out.
- **The live strip is empty:** it polls every few seconds. Wait, or run steps 17 to 19 again.
- **Everything else:** DEMO.md's own list.

## Without keys

The `/wispr-flow` page renders from the committed JSON, and `/api/learner` answers "key not set". Steps 17 to 19 need the keys (the speech-to-text call and the brain), so a judge walks them on the production link.
