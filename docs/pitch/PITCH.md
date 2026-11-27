# PITCH.md: the tech pitch page

The brief the tech pitch page is built from, and what it shows now. The page is one self-contained HTML file, `apps/web/public/pitch.html`, live at https://tutor-nani-bharat.vercel.app/pitch.html.

## What it is

A short pitch deck that explains the concept and the software of Tutor Nani Bharat: Nani, an AI grandma who teaches children aged 5 to 8 English through Hindi, by voice and play, while parents guide her by chatting with her agents. Concise, visual and animated. The core comes first: Nani's loop (hear, think, speak in grandma's voice), guided by the parents' agents. In the vision Nani lives in a soft toy and the projector or TV wall is part of the toy; the page says that once and says plainly that this build runs in the browser.

## Rules

- **One file.** No build step and no JS libraries: inline SVG, CSS and a little vanilla JS. Google Fonts are allowed.
- **Copy:** headlines at most 8 words; body at most 45 words per section; trim freely.
- **Drawings:** no people (children or parents). Draw Nani as a cute, generic plush (round head, round ears, soft body; not a known character), the wall, a phone with chat bubbles, and simple node diagrams.
- **No dates or schedules** on the page.
- **Numbers** are the beta measurements below; the target is always labelled as a target.
- **Software facts** come from the repo: `docs/CONTRACTS.md` ("The child turn contract"), `docs/spec/`, and `docs/LOOKUPS.md`.

## Look and motion

- **Style:** a deck. Marigold `#b0560e` for Nani and teal `#1d6b73` for the cloud and data, on warm paper (`#f6efe3`), with a dark mode (`prefers-color-scheme`, plus a `data-theme` override). Fonts: Bricolage Grotesque for headings, IBM Plex Sans for body, IBM Plex Mono for labels. Full-viewport sections, big type, plenty of space, one idea per section.
- **Navigation:** scroll-snapping sections; arrow keys, PageUp, PageDown and Space step between sections (Home and End jump to the ends); a dot rail on the right; the section number in a corner ("01 / 8").
- **Motion:** animations that explain (flows, pulses, packets moving along lines, lines drawing in, cards lifting). Each section's animation starts when it scrolls into view (IntersectionObserver); explanatory animations loop gently, stepping through their states. Only transforms and opacity animate. With `prefers-reduced-motion` there is no motion and everything shows in its final state.
- **Graphics:** inline SVG with consistent stroke widths; marigold for Nani, teal for the cloud and data.
- **Print:** each section prints on its own landscape page, in its final state.
- **Widths:** works at 1440 px and at 390 px, light and dark, with no overlapping text, no clipped labels and nothing off-screen.

## Sections

### 1 · Title
- Eyebrow: **Tech overview · beta**. Title: **Tutor Nani Bharat**.
- Sub: Nani, an AI grandma who teaches children aged 5 to 8 English through Hindi, by voice and play. Parents guide her by chatting with her agents.
- Note: In the vision, Nani lives in a soft toy and the projector or TV wall is part of the toy. This build runs in the browser.
- Visual: the plush with soft rings pulsing from its tummy (its voice); three small nodes (Nani, Wall with 🥭, Parents' chat) linked by dashed lines, with dots travelling between them.
- Chips: Browser · ElevenLabs · Supabase · Vercel.

### 2 · How it fits together
- **Three pieces, one loop.** Nani hears the child in the browser and answers in her own voice. The cloud thinks, guided by five agent files. The wall shows what Nani talks about. Parents shape it all from one group chat.
- Visual, a system map in four looping steps: Nani ⇄ Cloud (Hear · Think · Speak, and the five files persona.md, heartbeat.md, parent.md, planner.md, brain.md, "one agent per file") → Wall; Parents' chat ⇄ the files. A voice packet goes from Nani to the cloud; audio and a cue come back and the wall shows 🥭; a chat bubble goes from the phone to the files; one file line glows.

### 3 · The core
- **The core: Nani's loop.** Hear, think, speak: in grandma's voice, in the language of home, with English as the goal.
- Numbers row: **≈ 0 s** reaction sound · **2.3 s** first sentence (median, beta) · **≈ 1 s** first word, tagged **Target**.
- Visual: three stations around Nani (Hear: speech to text; Think: the brain + five files; Speak: grandma's voice), a dot circling, small sound waves at Speak.

### 4 · Parents guide by chatting
- **Parents guide it like a group chat.** Each of Nani's five files has its own agent. A parent says it once; the right agent updates its file; Nani follows on her next turn and reports back.
- Agent chips: 👵 Nani persona.md · ⏰ Routine heartbeat.md · 🏠 House rules parent.md · 📚 Lessons planner.md · 📔 Memory brain.md.
- Visual: a phone playing a looped chat ("Nani's family", "5 agents · parents"): the parent writes "Remind him to drink water every 2 hours"; "⏰ Routine is typing…"; Routine replies "Done! Every 2 hours from 10 to 6 💧". Beside it a `heartbeat.md` card (an illustration, not the exact file) gets a new line that types in and glows: `every 2 hours · say · Paani pi lo! Paani piya?`. Nani pulses "Paani piya?", and the chat adds Routine's "He said "Pee liya abhi!" 💧".

### 5 · Browser and cloud
- **One small contract between browser and cloud.** The browser sends what the child said; Nani's sentences stream back one by one, each with its wall cue. No AI keys in the browser.
- Note: `POST /api/turn` → NDJSON stream: `heard` · `say` · `fallback` · `done`. Channels `toy:aarav` and `wall:aarav`. Details: `docs/CONTRACTS.md`, "The child turn contract".
- Visual: an animated sequence diagram with lanes Browser · Cloud · Wall, steps in order: `audio`, `heard`, `say 0 · audio + cue` (the wall shows 🥭), `say 1`, `done · timings`. A side lane `toy:aarav` shows events (reminder, call, clock) arriving.

### 6 · Software stack
- **Built on proven services.** Each layer is swappable by config. The brain moves from Kimi to Claude Haiku with one value.
- Layers sliding in, top to bottom: Child (a browser page: `/toy` for Nani, `/home-base` for the wall) · Edge (Next.js on Vercel, functions in Mumbai `bom1`) · Voice (ElevenLabs Scribe v3 for hearing, Eleven v4 Turbo for the live voice, Eleven v4 for pre-made lines, sound effects, music) · Brain (`kimi-k2.6` now → `claude-haiku-5-5`) · Memory (Supabase: Postgres, Realtime, Storage, Mumbai) · Screens (parents' group chat, the wall, Nani's page).
- Note: the page's Brain row and its sub-line say Kimi now and Haiku next. Production already runs Claude Haiku 5.5 (`BRAIN_PROVIDER=claude`) with Kimi `kimi-k2.6` as the backup on each call (see Facts to use); the page copy is behind the code.

### 7 · Safe and never stuck
- **Safe, and never stuck.** Keys stay in the cloud; the browser holds none. If the brain or the voice stalls, Nani plays a pre-made line instead of going quiet.

### 8 · Close
- **Nani's voice. Play-school learning, in Hindi and English.** The plush with pulsing rings.
- Links: Parents' chat https://tutor-nani-bharat.vercel.app/ · Nani https://tutor-nani-bharat.vercel.app/toy · Wall https://tutor-nani-bharat.vercel.app/home-base. Small: Beta.

## Facts to use

- **Live:** https://tutor-nani-bharat.vercel.app (`/` parents' chat · `/toy` Nani · `/home-base` the wall · `/stage` the one-screen demo).
- **Beta measurements** (the beta self-test on production): the reaction sound plays about 0 s after the send tap; Nani's first sentence, median 2.3 s. The numbers on the page are typed by hand and later runs differ (the tour's tech card in `content/tour.json` quotes a median of 2.45 s to first audio); refresh them from the latest self-test results (`docs/SELFTEST.md`) before claiming newer ones.
- **Target:** first word about 1 s. Always labelled as a target.
- **Stack:** voice `scribe_v3`, `eleven_v4_turbo`, `eleven_v4`; functions in Vercel `bom1` (Mumbai); Supabase in Mumbai (ap-south-1). Brain: `claude-haiku-5-5` live, thinking off, effort low, with `kimi-k2.6` as the backup on each call; `brain.provider` in `content/demo.config.json` is `kimi` and `BRAIN_PROVIDER=claude` overrides it.
- **The five agents and their files:** Nani, `persona.md` · Routine, `heartbeat.md` · House rules, `parent.md` · Lessons, `planner.md` · Memory, `brain.md`.
- **Keys:** every AI key and the Supabase secret key stay on the server; the browser holds only the Supabase publishable key (reads and Realtime).
- **The contract:** `POST /api/turn` returns an NDJSON stream of `heard`, `say` (audio and cues), `fallback` and `done`; channels `toy:aarav` and `wall:aarav`.

## Done when

- All 8 sections are there with their copy; the animations run, and with reduced motion the final states show.
- Arrow keys step through the sections.
- A screenshot check at 1440 × 900 and 390 × 844, in light and dark, shows no overlapping text, no clipped SVG labels and nothing off-screen.
- The page is live at `/pitch.html`.
