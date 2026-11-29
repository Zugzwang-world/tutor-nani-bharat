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
| 21 | Disk: about 20 to 22 GB free after the Docker check (the floor is 20); Docker Desktop's disk image does not shrink after a prune | Free space / leave | Founder: clear old Docker images or Downloads when convenient | open |

<!-- Rows 22 on: the hearing layer, from office hours (29 Nov 2026), for /kit:scope. -->

| # | Question | Options | Recommendation | Status |
| --- | --- | --- | --- | --- |
| 22 | Auto-send must fire only when Flow's words land, not on every keystroke: the same box takes typed lines | The `input` event's `inputType` (`insertFromPaste`) / a bare `paste` listener / a quiet gap after any change | `inputType`, then the live test on this Mac: does Flow's simulated Cmd+V arrive in Chrome as a paste (unverified) | open |
| 23 | Keeping focus in the line box blocks the stage's shortcuts: Alt+2, Alt+F, Alt+R and Alt+P are ignored while a text box has focus (`apps/web/app/stage/stage.tsx`), and Space taps the paw only without focus. Stage step 8 uses Alt+2 | Let the Alt shortcuts through while Flow is in use / refocus the box after each shortcut / a Flow toggle in the drawer | Let the Alt shortcuts through and refocus the box after every send and shortcut; the paw becomes a click for roars | open |
| 24 | Caps Lock as Flow's key may still switch capitals for typed lines | Caps Lock / a spare mouse button (Mouse 4 or 5) / a USB pad | Test Caps Lock first, then a spare mouse button; a pad only if one is at hand | open |
| 25 | One-word English lines ("M!", "Moon") under Hinglish, and a 5-to-8-year-old's voice, are untested on Flow | Dictate the 15 stage lines once / a session with a real child | Both, the stage lines first; the fallback is in BRIEF, Approach | open |
| 26 | Flow's settings (Hinglish, cleanup None, the key, the Dictionary): where the sheet lives and who applies it | A sheet the founder follows / the Coordinator with computer use after his OK | A short sheet in `docs/spec/`; the Coordinator applies it with computer use after the founder's OK (DECISIONS 47) | open |
| 27 | What the screen shows while Flow is the child's ears | A small Flow badge by the line box / the child's words as the caption before Nani speaks / both | Both; the caption already shows the child's line | open |
