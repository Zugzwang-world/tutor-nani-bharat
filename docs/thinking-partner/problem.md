# Problem: Tutor Nani Bharat, the Wispr Flow hearing layer

<!-- From carry-in: tutor-nani-bharat-carry-in.md, 28 Nov 2026. The scout checks unverified rows and fills empty sections only. -->

Checked 28 Nov 2026 by two scouts at /kit:office-hours (format: the kit's office-hours reference). "Fetched" means the page was opened; "excerpt" means the fact came from a search summary of that page, not the opened page; "unverified" means no checked page says it. The app's stack and its known issues are in CLAUDE.md and OPEN 9 to 21; this file covers what Round 2 adds.

## The pain, in one paragraph

Indian children aged 5 to 8 learn best in their home language, and English reaches them through apps built for tapping and typing adults, while parents can steer those apps only through settings screens (the founder's framing, carry-in section 1). The evidence so far is about foundational reading in general, not English: in ASER 2024 (rural), 23.4% of Class 3 children in government schools could read a Class 2 text, and 27.1% across all schools; the report summaries do not say in which language (excerpt). NEP 2020 says the home language should be the medium of instruction "until at least Grade 5, but preferably till Grade 8" (excerpt, a Rajya Sabha answer quoting it). India had about 126.9 million children aged 5 to 9 in the 2011 Census (excerpt, CEIC); about 101 million aged 5 to 8 is our own arithmetic, unverified.

## Prior art

| Thing | What it does | What it lacks that we would show | Source |
| --- | --- | --- | --- |
| Appu (Rocket Learning with Google.org) | A voice-first GenAI tutor for ages 3 to 6 in India; launches in Hindi, 20 more languages planned; one session a day on basic phones; caregivers join in; aimed at Anganwadi centres and pre-schools by 2030 | Its page does not mention English as the target, Hindi as the bridge to English, ages 5 to 8, parents steering in a chat, or a shared wall. Not on the page is not a confirmed gap: never claim Appu lacks voice or a caregiver role | blog.google (fetched) |
| Sambhav (Bengaluru, a student's project) | An AI speech coach for young English learners: reading practice, not a conversation; reported in use by 15,000 children (self-reported, sponsored article) | Conversation, play inside what the child says, parents | outlookindia.com (excerpt) |
| Supernova (ElevenLabs blog) | An AI English tutor that talks with learners in their own language (Hindi, Tamil, Telugu named) | Built for learners in general, not young children (excerpt); no parents, no wall | elevenlabs.io/blog/supernova (excerpt) |
| OckyPocky | An AI phonetics tool that explains English words through Hindi and Marathi | No source page found | unverified |
| Wispr Flow in children's learning | None found in this pass | | not found |

## Feasibility of the core trick: Flow as Nani's ears

The plan: the child presses one key, speaks, presses again; Flow types the words into Nani's line box; the page sends them to `/api/turn` as `text`, a path that already works. Flow has no public API (docs/LOOKUPS.md).

| Piece | What Flow does | Limits | Verdict | Source |
| --- | --- | --- | --- | --- |
| Insertion | Pastes the whole dictation through the clipboard into the field that has focus, in one paste; moving focus during dictation misplaces it or fails ("Select a textbox first"); Mac needs Accessibility permission | Whether Chrome fires a paste or input event the page can catch: unverified. In busy apps the clipboard can hold the text for about 7 s | Send when the paste lands; test once on this Mac | docs.wisprflow.ai accuracy and known limitations (fetched); fix text not pasting (excerpt) |
| Sending | A "Press Enter" voice command: experimental, off by default, Mac and Windows, needs a paid plan, presses Enter after the paste | No general auto-send setting found | The page sends, not Flow; Press Enter stays off (DECISIONS 33) | Flow help centre (excerpt, article not opened) |
| The child's key | Hands-free binds to Caps Lock alone, or to Middle, Mouse 4 or Mouse 5 alone; standalone letters and numbers are refused; up to four bindings per action | A USB foot pedal or macro pad: unverified (one that sends Caps Lock or a mouse button should work, untested); macOS Secure Keyboard Entry can block Flow shortcuts | Caps Lock or a spare mouse button is the one key | docs.wisprflow.ai supported shortcuts (excerpt) |
| Cleanup | Auto Cleanup: None (exactly what was said, mistakes included), Light (default: drops fillers, cleans grammar), Medium (also edits for clarity) | Whether None also turns off Backtrack, and whether recognition snaps a mispronounced word to a Dictionary word: unverified | Set None for the child | docs.wisprflow.ai smart formatting (excerpt) |
| Language | Hinglish is its own option and writes Hindi in Roman letters; it must be picked by hand (auto-detect never gives Hinglish); Flow records one language per dictation, and mixed speech "is less reliable"; Hindi is among its strongest languages | One-word English lines ("M!", "Moon") under Hinglish: untested | Pick Hinglish by hand; dictate the stage lines once to check | docs.wisprflow.ai multiple languages (excerpt); accuracy page (fetched) |
| Children's voices | Flow's docs say nothing about children's or accented speech. No 2024 to 2026 study measures speech recognition on Indian children aged 5 to 8; code-switching raises error rates in every study found | | Only a session with a real child tells us (CHECKLIST 5) | accuracy page (fetched); HiACC, CoSE-E, arXiv 2502.08587 (excerpts) |
| Latency | No measured figure; a 700 ms design target in an engineering post; transcription runs in the cloud, and a new dictation queues behind one still processing | An outage slowed all platforms on 24 Feb 2026 | Measure stop-to-paste on this Mac | wisprflow.ai/post/technical-challenges; incident article (excerpts) |
| Plan | Free on desktop: 2,000 words a week (sources conflict: 3,000 on Android, a 5,000 hard ceiling that resets Sunday midnight PT). Pro $15 a month, or $12 a month yearly. Students 50% off. No hackathon offer found | A child's line is about 5 words, so the free plan covers a few hundred turns a week; parents' dictation counts too | Pro, through the hackathon's free month to about 29 Dec (founder, 29 Nov; DECISIONS 38) | docs.wisprflow.ai plans; wisprflow.ai/pricing (excerpts) |
| Notetaker | A meeting notetaker (beta); copy as Markdown (notes, chat, full transcript) on Mac and Windows, no file download; share links show the summary only; a read-only connector to Claude on the free plan; stored in Wispr's cloud with no opt-out | Built for meetings, not a child's session | Not in Round 2 (OPEN 4) | docs.wisprflow.ai sharing meeting notes; wisprflow.ai/notetaker (excerpts) |

## Risky unknowns

| Risk | Why it could bite on demo day | How we would find out cheaply |
| --- | --- | --- |
| The line box loses focus | The stage blurs its line box after every send (`apps/web/app/stage/stage.tsx`, so the space bar taps the paw again), and `/toy` shows a box only with `?type`; Flow's next paste then has no target | Keep focus in the line box while Flow is in use; dictate two lines in a row on the stage. Keeping focus also blocks the stage's Alt shortcuts (OPEN 23) |
| The paste is not seen | If Chrome fires no paste or input event for Flow's paste, the line never sends | One dictation into the stage box on this Mac, with the events logged |
| Hinglish one language per dictation | "Chand!" or "M!" could come out wrong | Dictate the 15 stage lines once each and count |
| A child's voice | Flow is untested on children aged 5 to 8 | One session with a real child before the video |
| Flow tidies or snaps words | Nani praises a word the child did not say | Cleanup None, and Nani never praises pronunciation from text |
| Pro's free month ends | Pro runs to about 29 Dec (DECISIONS 38); after that the free plan's weekly cap returns | Re-check before Round 3 |
| Flow's cloud is slow or down | No words reach Nani | Keep the paw (Scribe) and typing as fallbacks; measure stop-to-paste |
| Judges on the live link without Flow | They cannot use the hearing layer | The paw and typing still work; with Flow installed they dictate into the same box |

## What this means for the build

The wedge is narrow and mostly configuration: Flow on the stage Mac with Hinglish picked, Cleanup None, the kid words in its Dictionary and hands-free on one key, plus a page change so Nani's line box keeps focus and sends the moment Flow's paste lands. Scribe stays on the paw for roars and as the fallback; parents can dictate into the chat with Flow's own keyboard, which needs no code. Avoid claiming pronunciation feedback from Flow's text, presenting ASER as English reading, or saying Appu lacks voice or caregivers.

## Sources

All checked 28 Nov 2026.

1. Wispr Flow, what to expect: accuracy and known limitations, https://docs.wisprflow.ai/articles/4048537120-what-to-expect-from-flow-accuracy-and-known-limitations (fetched)
2. Wispr Flow, fix text not pasting after dictation, https://docs.wisprflow.ai/articles/7971211038-fix-text-not-pasting-after-dictation (excerpt)
3. Wispr Flow, smart formatting and Backtrack, https://docs.wisprflow.ai/articles/5373093536-how-do-i-use-smart-formatting-and-backtrack (excerpt)
4. Wispr Flow, multiple languages, https://docs.wisprflow.ai/articles/3191899797-use-flow-with-multiple-languages (excerpt)
5. Wispr Flow, supported shortcuts, https://docs.wisprflow.ai/articles/2612050838-supported-unsupported-keyboard-hotkey-shortcuts (excerpt)
6. Wispr Flow, Secure Keyboard Entry, https://docs.wisprflow.ai/articles/8841649969-Fix-Flow-shortcuts-blocked-by-macOS-Secure-Keyboard-Entry-/-Secure-Event-Input (title only)
7. Wispr Flow, plans, https://docs.wisprflow.ai/articles/9559327591-flow-plans-and-what-s-included; Android limits, https://docs.wisprflow.ai/articles/4877130308-plans-upgrades-and-word-limits-on-android; pricing, https://wisprflow.ai/pricing; students, https://wisprflow.ai/students (excerpts)
8. Wispr Flow, Notetaker, https://wisprflow.ai/notetaker and https://docs.wisprflow.ai/articles/5073796184-sharing-meeting-notes-from-notetaker-beta (excerpts)
9. Wispr Flow, technical challenges, https://wisprflow.ai/post/technical-challenges; incident 24 Feb 2026, https://docs.wisprflow.ai/articles/8176915730-transcription-degradation-across-platforms-02-24-26 (excerpts)
10. Appu, https://blog.google/intl/en-in/transforming-early-childhood-education-with-appu-the-genai-powered-learning-companion/ (fetched)
11. Sambhav, https://www.outlookindia.com/xhub/featured-insights/sambhav-a-bengaluru-student-vidushee-shekhar-ai-speech-coach-for-young-english-learners (excerpt)
12. Supernova, https://elevenlabs.io/blog/supernova (excerpt)
13. ASER 2024 rural, https://ruralindiaonline.org/en/library/resource/annual-status-of-education-report-rural-2024; ThePrint on ASER 2024, https://theprint.in/india/education/govt-schools-in-rural-india-outperform-private-in-bouncing-back-from-covid-19-learning-loss/2467287 (excerpts)
14. NEP 2020 as quoted in Rajya Sabha answer PQ 255, 8 Dec 2021, https://rsdebate.nic.in/bitstream/123456789/722179/1/PQ_255_08122021_U1123_p124_p124.pdf (excerpt)
15. Census 2011 by age group, https://ceicdata.com/en/india/census-population-by-age-group (excerpt; the official table C-14 not checked)
16. Children's and code-switched speech recognition: https://arxiv.org/html/2502.08587v1, https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12329218/, https://arxiv.org/pdf/2609.35645 (excerpts)
