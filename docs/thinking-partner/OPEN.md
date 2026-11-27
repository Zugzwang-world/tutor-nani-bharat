# Open questions

<!-- Agree these before a brief is written. Move answered rows to DECISIONS.md. -->

<!-- Rows 1 to 7 from the carry-in (section 7, 28 Nov 2026), in its words. -->

| # | Question | Options | Recommendation | Status |
| --- | --- | --- | --- | --- |
| 1 | When Flow pastes the child's words, does the line send by itself? | Send on paste / send on a second key press | Send on paste after a short quiet gap, so the child presses once to start and once to stop; check how Flow's paste lands (unverified) | open |
| 2 | Flow tidies a child's mispronunciation into the right word | Accept Flow's text / ask Nani to confirm the word playfully / run Scribe alongside to compare | Nani never praises pronunciation from Flow's text; she praises the idea and repeats the word back | open |
| 3 | Sounds (roars, claps) are lost with Flow | Scribe alongside behind a switch / drop sounds | Keep Scribe behind a switch, on for the roar moment in the demo | open |
| 4 | Can Notetaker export notes? | Yes / no | Unverified; the scout checks before it is planned | open |
| 5 | Naming tools in the deck: an earlier rule named only Wispr Flow, but the deck must list its dependencies | Name every dependency on the dependencies slide / keep to Wispr Flow only | Name them on the dependencies slide, because the rules ask for it | open |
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
| 16 | The judges' guided tour (`/tour`) is not built: only its contracts are here (`lib/child.ts`, `lib/child-context.tsx`, `lib/tour-bus.ts`, `content/tour.json`, docs/CONTRACTS.md). The Step 0 run checked: no engine exists anywhere to carry | Build it in Round 2 / drop it | Decide at office hours; the stage script covers the demo without it | open |
| 17 | `content/agents.json` profile examples keep fixed dates (14 to 16 Nov) while the seed now moves with the reset day | Make the examples dateless / shift them too | Make them dateless in the Parents' chat lane | open |
| 18 | `content/tour.json` carries a "measured" line with earlier numbers; the rule is one source for numbers | Read it from one numbers file / drop the line | Point it at the numbers file when the deck's numbers file exists | open |
| 19 | Partial keys: with the public Supabase values but no secret key, the browser reads Supabase while the server writes to memory; and in a build with the public values the "Running without keys" note stays hidden even if a voice or brain key is missing (the inline messages still show) | Treat Supabase as all or nothing / leave | Leave: both real setups (all keys, no keys) work; say "all three Supabase values or none" in the README | open |
| 20 | Production now serves `GET /api/local/status`, which lists which keys are set (names only, never values) | Keep / hide it when keys are set | Keep: it helps a judge's Docker run and shows nothing secret | open |
| 21 | Disk: about 20 to 22 GB free after the Docker check (the floor is 20); Docker Desktop's disk image does not shrink after a prune | Free space / leave | Founder: clear old Docker images or Downloads when convenient | open |
