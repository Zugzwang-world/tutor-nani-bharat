# Lookups: facts checked on the web

Facts the app, the scripts or the plans rely on, checked on the web on 28 Nov 2026 (the scout, official docs and registries). "Confirmed" means the source states it. "Unverified" means the source does not state it, or it was not checked. Re-check before relying on any of these later; versions and limits move.

| Fact | Value | Source | Checked | Status |
|---|---|---|---|---|
| Claude Haiku 5.5: model | `claude-haiku-5-5` is active; released 7 Oct 2026 | platform.claude.com/docs/en/models/haiku-5-5/overview | 2026-11-28 | Confirmed |
| Claude Haiku 5.5: parameters | Effort is set with `output_config.effort`. Thinking can be disabled only at high effort or below. Omit `temperature`, `top_p` and `top_k`. Prefill and `budget_tokens` return 400. | platform.claude.com/docs/en/models/haiku-5-5/overview; platform.claude.com/docs/en/models/haiku-5-5/migration-guide | 2026-11-28 | Confirmed |
| Claude Haiku 5.5: sampling values | Whether only non-default `temperature`, `top_p` and `top_k` values fail, or any value does (the app omits all three) | platform.claude.com/docs/en/models/haiku-5-5/migration-guide | 2026-11-28 | Unverified |
| Kimi `kimi-k2.6`: availability | No longer available to newly registered accounts; accounts registered before 1 Nov keep it; deprecation is expected in late December 2026 | platform.kimi.ai/docs/models | 2026-11-28 | Confirmed |
| Kimi: successor to `kimi-k2.6` | No successor is named. The current models are `kimi-k3.1-pro`, `kimi-k3.1-pro-highspeed` and `kimi-k3`, but which one replaces `kimi-k2.6` is not stated | platform.kimi.ai/docs/models | 2026-11-28 | Unverified |
| Kimi: API | Base URL `https://api.moonshot.ai/v1`, OpenAI-compatible | platform.kimi.ai/docs/api/overview | 2026-11-28 | Confirmed |
| ElevenLabs Scribe: models | `scribe_v3` (batch) and `scribe_v3_live` (realtime) | elevenlabs.io/docs/eleven-api/guides/how-to/speech-to-text/batch/keyterm-prompting | 2026-11-28 | Confirmed |
| ElevenLabs Scribe: keyterms | Up to 1,000 keyterms in batch (50 characters and 5 words each) and up to 100 in realtime | elevenlabs.io/docs/eleven-api/guides/how-to/speech-to-text/batch/keyterm-prompting | 2026-11-28 | Confirmed |
| ElevenLabs Scribe: `tag_audio_events` | The parameter exists; which models support it is not stated | elevenlabs.io/docs/api-reference/speech-to-text/convert | 2026-11-28 | Unverified |
| ElevenLabs Scribe: `no_verbatim` | Supported by `scribe_v3` | elevenlabs.io/docs/api-reference/speech-to-text/convert | 2026-11-28 | Confirmed |
| ElevenLabs text to speech | `eleven_v4` is the highest quality; `eleven_v4_turbo` is for real-time agents; launch blog 28 Sep 2026 | elevenlabs.io/docs/overview/capabilities/text-to-speech/eleven-v4; elevenlabs.io/blog/eleven-v4 | 2026-11-28 | Confirmed |
| ElevenLabs sound effects | Pass `model_id: eleven_text_to_sound_v3` explicitly: the v2 default is deprecated, with removal on 1 Mar 2027 | elevenlabs.io/docs/api-reference/text-to-sound-effects/convert | 2026-11-28 | Confirmed |
| ElevenLabs music | Pass `model_id: music_v2_5` explicitly: the default is `music_v1` | elevenlabs.io/docs/api-reference/music/compose | 2026-11-28 | Confirmed |
| Next.js | 16.4.6 is the npm `latest`. `output: "standalone"` is documented: it writes `.next/standalone` with `server.js`, and a `.env` present at build is copied into it | registry.npmjs.org/-/package/next/dist-tags; nextjs.org/docs/app/api-reference/config/next-config-js/output (last updated 2026-11-18) | 2026-11-28 | Confirmed |
| `@supabase/supabase-js` | Latest 2.119.2 | registry.npmjs.org/-/package/@supabase/supabase-js/dist-tags | 2026-11-28 | Confirmed |
| `@anthropic-ai/sdk` | Latest 1.14.0; the range `^1.12.0` resolves to it | registry.npmjs.org/-/package/@anthropic-ai/sdk/dist-tags | 2026-11-28 | Confirmed |
| Vercel: Node | Node 26.x is selectable and is the default | vercel.com/docs/functions/runtimes/node-js/node-js-versions | 2026-11-28 | Confirmed |
| Vercel: regions | `bom1` is Mumbai (ap-south-1) | vercel.com/docs/regions | 2026-11-28 | Confirmed |
| Docker Compose | `env_file` accepts `required: false` since Compose 2.24.0 (the build machine runs 2.40.3) | docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/ | 2026-11-28 | Confirmed |
| Wispr Flow: API | No public API; an API exists by exclusive access, through an enterprise contact | api-docs.wisprflow.ai/quickstart | 2026-11-28 | Confirmed |
| Wispr Flow: hands-free | A desktop shortcut on Mac and Windows (default Fn+Space on Mac, Ctrl+Win+Space on Windows); Android has a hands-free bubble lock; iOS uses tap controls | docs.wisprflow.ai/articles/6391241694-use-flow-hands-free | 2026-11-28 | Confirmed |
| Wispr Flow: Dictionary | On Mac, Windows, iOS and Android; desktop import up to 3 MB and 1,000 items | docs.wisprflow.ai/articles/4052411709-teach-flow-your-words-with-the-dictionary | 2026-11-28 | Confirmed |

## What follows from them

- **Brain.** Haiku 5.5 takes no sampling parameters and no prefill, so the brain call sends none (`lib/brain.ts`). Kimi `kimi-k2.6` is closed to new accounts and expected to retire in late December 2026, so on production it is only the per-call backup, and its replacement is an open question.
- **Hearing.** The keyterm limits leave plenty of room for the day's bridge words (at most 50 are sent). The docs do not say whether `tag_audio_events` works on `scribe_v3`; `/api/turn` sends it and copes with a transcript with or without tags.
- **Wispr Flow.** With no public API, the plan is dictation into a text box, not an API call. Hands-free is a desktop shortcut on Mac and Windows, so starting Flow with one key depends on a desktop shortcut on Mac or Windows; phones use tap controls.
