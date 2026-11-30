# Open questions

<!-- Agree these before a brief is written. Move answered rows to DECISIONS.md. -->

<!-- Rows 6 and 7 from the carry-in (section 7, 28 Nov 2026). Rows 1 to 5 and 16 were answered at office hours on 29 Nov 2026: DECISIONS 33 to 37 and 49. -->

| # | Question | Options | Recommendation | Status |
| --- | --- | --- | --- | --- |
| 6 | The backup brain (Kimi k2.6) is expected to retire in late December 2026 | Keep for Round 2 / pick another backup now | Keep for Round 2; re-check before the finale. Scout, 28 Nov 2026 (platform.kimi.ai/docs/models): closed to newly registered accounts, older accounts keep it, deprecation expected late December 2026, no named successor; current models kimi-k3.1-pro, kimi-k3.1-pro-highspeed, kimi-k3. Our key works (preflight, 28 Nov) | open |
| 7 | Nani's voice is a library stand-in ("Dulari Didi") | Keep / clone the grandma's voice | Keep for Round 2; say so in the honest notes | open |

<!-- Rows 9 on: known issues carried with the app, and what the Step 0 run found (28 Nov 2026). -->

| # | Issue | Options | Recommendation | Status |
| --- | --- | --- | --- | --- |
| 9 | Replies sometimes run to 3 sentences instead of 2; the off-script check varied between 24 and 27 of 30 on Kimi | Tighten the prompt / trim after the second sentence | Re-measure on Claude with `selftest.py offscript` before changing anything | open |
| 10 | The stage's chat header title truncates at 1440×900 | Shorter title / smaller type | A small CSS fix in the Stage lane | open |
| 11 | `wait_music` and the `slow_brain` line have never been heard on a real speaker | Test on the stage laptop | Hear both once before the video | open |
| 12 | Brain calls that don't stream (turn notes, memory answers, the evening brief, the progress report) have no Claude stall limit, so a stalled call uses the caller's whole timeout. A limit was tried once and dropped | Retry the limit / leave it | If retried: exempt the warm-up ping, or count a `max_tokens` stop as a success | open |
| 13 | Speech-to-text heard "Nani" as ननी in three pre-made lines: `not_heard`, `offline`, `filler_wait_chashma` | Regenerate the three / leave | Regenerate with `scripts/audio/generate.mjs` when the voice is next touched | open |
| 14 | If several phones open the report at once, its "today" brain call runs once per Vercel instance (cached for 60 s per instance) | Shared cache / leave | Leave for the demo | open |
| 15 | Real devices are untested: a phone's mic on `/`, iPhone audio, and a projector's or TV's browser | Test each | Test before the video and before any real-user session | open |
| 17 | `content/agents.json` profile examples keep fixed dates (14 to 16 Nov) while the seed now moves with the reset day | Make the examples dateless / shift them too | Make them dateless in the Parents' chat lane | open |
| 18 | `content/tour.json` carries a "measured" line with earlier numbers; the rule is one source for numbers | Read it from one numbers file / drop the line | Point it at the numbers file when the deck's numbers file exists | open |
| 19 | Partial keys: with the public Supabase values but no secret key, the browser reads Supabase while the server writes to memory; and in a build with the public values the "Running without keys" note stays hidden even if a voice or brain key is missing (the inline messages still show) | Treat Supabase as all or nothing / leave | Leave: both real setups (all keys, no keys) work; say "all three Supabase values or none" in the README | open |
| 20 | Production now serves `GET /api/local/status`, which lists which keys are set (names only, never values) | Keep / hide it when keys are set | Keep: it helps a judge's Docker run and shows nothing secret | open |
| 21 | Disk: 9.5 GB free at the start of TN-01 (29 Nov), 8 to 10 GB through the run, under the 20 GB floor; Docker Desktop's disk image does not shrink after a prune; none of the space is this project's | Free space / leave | Founder: clear old Docker images, other projects' worktrees or Downloads when convenient (DECISIONS 52) | open |

<!-- Rows 22 on: the hearing layer, from office hours (29 Nov 2026), for /kit:scope. -->

| # | Question | Options | Recommendation | Status |
| --- | --- | --- | --- | --- |
| 22 | Auto-send must fire only when Flow's words land, not on every keystroke: the same box takes typed lines | The `input` event's `inputType` (`insertFromPaste`) / a bare `paste` listener / a quiet gap after any change | `inputType`, then the live test on this Mac: does Flow's simulated Cmd+V arrive in Chrome as a paste (unverified) | closed: DECISIONS 58 and 60 (`lib/hearing/dictation.ts`: inputType, the no-typing-key rule and a value poll); headless Chrome's real Meta+V arrives as `insertFromPaste`. Flow's own paste is row 28 |
| 23 | Keeping focus in the line box blocks the stage's shortcuts: Alt+2, Alt+F, Alt+R and Alt+P are ignored while a text box has focus (`apps/web/app/stage/stage.tsx`), and Space taps the paw only without focus. Stage step 8 uses Alt+2 | Let the Alt shortcuts through while Flow is in use / refocus the box after each shortcut / a Flow toggle in the drawer | Let the Alt shortcuts through and refocus the box after every send and shortcut; the paw becomes a click for roars | closed: the Alt shortcuts work from Nani's box and it takes the cursor back after every send, shortcut and button click; the paw is a click (DECISIONS 60, 73) |
| 24 | Caps Lock as Flow's key may still switch capitals for typed lines; which key the founder binds | Caps Lock / a spare mouse button (Mouse 4 or 5) / a USB pad; hands-free or push-to-talk | The page works with both keys and both modes and sends Caps Lock capitals as typed; the founder picks in his voice test (`docs/spec/flow-settings.md`) | open |
| 25 | One-word English lines ("M!", "Moon") under Hinglish, and a 5-to-8-year-old's voice, are untested on Flow | Dictate the 15 stage lines once / a session with a real child | The founder's voice test on `/stage?flowlog` (the 15 lines), then two or three children with `docs/users/`; the fallback is in BRIEF, Approach | open |
| 26 | Flow's settings (Hinglish, cleanup None, the key, the Dictionary): where the sheet lives and who applies it | A sheet the founder follows / the Coordinator with computer use after his OK | A short sheet in `docs/spec/`; the Coordinator applies it with computer use after the founder's OK (DECISIONS 47) | closed: the sheet is `docs/spec/flow-settings.md`; it is applied only with the founder's OK (DECISIONS 47), by him or by the Coordinator with computer use |
| 27 | What the screen shows while Flow is the child's ears | A small Flow badge by the line box / the child's words as the caption before Nani speaks / both | Both; the caption already shows the child's line | closed: both, built: a Flow badge by the line box and his words as the caption before Nani speaks (DECISIONS 60) |

<!-- Rows 28 on: left open by run TN-01 (29 Nov 2026). -->

| # | Question | Options | Recommendation | Status |
| --- | --- | --- | --- | --- |
| 28 | A real Flow paste into Chrome, and whether the page sees Caps Lock or a mouse side button while Flow runs, are unverified (the gates used Chrome's own clipboard paste) | The founder's voice test / leave | `/stage?flowlog` on production with Flow set from the sheet: the panel shows each insertion's inputType, dictation or typing, key to paste, paste to send and send to first sentence; Claude Code reads it into SELFTEST.md and LOOKUPS | open |
| 29 | Step 13 (the call after "Haan!") is brain variance: it failed once in 1 of 2 runs on production at T0, in the first page run and in candidate 2's API run, and passed on every rerun; Nani sometimes asks for the roar at once instead of offering the call | Tighten the persona / leave | Leave for Round 2 (it passes on a rerun; the demo's fallback is to say "Mumma ko roar sunana hai!" again); re-measure with `script --via flow --runs 3` before the video | open |
| 30 | A parent's own Cmd+V paste in the chat composer also auto-sends after the countdown (it cannot be told from Flow's paste); on phones, insertions with no input event (a chip, maybe Flow's bubble) never auto-send | Leave / a setting | Leave: a tap on the countdown keeps the message; check the Flow bubble on a real Android phone (OPEN 15) | open |
| 31 | On touch devices every insertion into Nani's box on `/toy` auto-sends after the 400 ms gap, so slow phone typing may send part of a word | Leave / longer gap on touch | Untested on a real phone; check with OPEN 15 | open |
| 32 | The Flow API adapter (stretch L6) was not built; access needs Wispr's approval | Ask Wispr / leave for Round 3 | Founder asks enterprise@wisprflow.ai if wanted; the adapter design is in brief TN-01, section 9 item 8 | open |

<!-- Rows 33 on: left open by run TN-03 (30 Nov 2026). -->

| # | Question | Options | Recommendation | Status |
| --- | --- | --- | --- | --- |
| 33 | In the browser, Kid Guard's mask is the word list only: a crude word one letter off the list shows unmasked in the line box for the 400 ms gap, the stage caption until the server's `heard` arrives, and the page log and `?flowlog` panel; only the server's Haiku check catches it | Mask near-misses client-side too / leave | Leave for Round 2 (the server's `heard`, the chat, the notes and the report are masked); extend the list's mishearings when the founder's voice test finds one | open |
| 34 | A Nani sentence with a topic word (ghost, die, dead, bhoot) is dropped whole, so "Bhoot hota hai?" could leave her nearly silent | Rephrase instead of dropping / a persona line to steer away | A persona line ("scary things: I change the game gently") in the next persona pass | open |
| 35 | A child's line with a near-miss of a listed word waits up to 1.5 s for the Haiku check before the brain starts | Shorter cap / run it alongside | Leave; it fires only on near-misses (none in the 15 stage lines) | open |
| 36 | The ElevenLabs key is shared with another project (indore-saathi), whose runs spent about 13,000 characters an hour on 30 Nov and pushed the balance under the 50,000 reserve that gates the self-test | A separate key per project / a top-up / a lower reserve | Founder: a top-up or a separate key before the video and the real-user sessions. Preflight 18:29: 37,581 left (133,530 of 171,111 used, creator tier), unchanged since 17:00, so the other project's drain has stopped | open |
| 37 | The on-device judge (127.0.0.1:8765) from the public https page may trip Chrome's local-network prompt; it works on `pnpm dev` | Run the stage locally for the on-device demo / accept the prompt once | Use `pnpm dev` for the on-device moment; production falls back to the cloud judge | open |
| 38 | The Wispr Flow loopback sample (n = 50) was cut on 30 Nov (TN-03R); `/wispr-flow/bench` and the clip list are ready | The founder runs it attended / leave as "sample pending" | Founder step, about 15 minutes at the Mac, if wanted | open |
| 39 | The Kid ASR adapter's weights stay on the Mac; a Hugging Face token exists, but publishing children's-voice weights is public and hard to undo | Upload under CC BY-NC-SA 4.0 / keep local | Founder's call; the model card gives the one command | open |
| 40 | Kid Bench is `partial`: whisper.cpp as shipped stopped at 3,077 of 4,494 test clips (its rest pass hit a text-decoding error in `asr_cpp.py`), Scribe covers 572 of the 1,500 subset clips (368 with the keyterm); the dev baselines, the class 4 to 5 test children (the "all" slice) and H5 were not run | Rerun the queue's `more` stage and the Scribe batch / leave | After the hackathon: fix the decoding error, then `bash scripts/learner/gpu_queue.sh more` and the rest of the Scribe batch on a separate ElevenLabs key | open |
| 41 | The on-device judge's test false alarms (8.5%) came out above the 5% cap chosen on dev, and the Kid ASR head snaps more than the base models (12.5%); the judge recovers none of the misreads Scribe with the keyterm hid | Recalibrate on more dev children / train the judge on misread audio features / leave | Report as is (done on the page and in the model card); next: more training data and an audio-only feature for the judge | open |
| 42 | `content/kid-model.json` says the head trained 1.0 epochs; it was 590 steps of 454 per epoch (about 1.3) | Fix `kid_card.py` / leave | Fix in the next numbers refresh (conservative as it stands) | open |
