# TN-05 · The story site and the submission pack

Written 30 Nov 2026, about 22:45 IST, by the thinking partner, for the Coordinator. It turns the Indore Saathi thinking partner's story-site brief (30 Nov, 22:25) into one run for this repo. Main is at e777bfc; the last app change is d0c71ba. TN-04 was a draft and is superseded: only its three camera fixes are carried here (lane F).

**Size:** L, as six lanes in their own worktrees, started together. **One run, with a hard stop 45 minutes after you start.** The form closes tonight at 23:59 IST. Say the start time when you begin.

## 0. The founder's calls (22:02 to 22:21)

- The separate links become one story website that is also the pitch. The video and the deck are made from it.
- Copy Indore Saathi's structure, visitor flow, story pattern, chapter layout and kinds of infographic. The look is Tutor Nani's own.
- The hard part is built. The site is a beautiful arrangement of what exists: every live panel is a page or component that already works. Rebuild nothing and remove nothing.
- Spend the run on the site first, and still finish everything the form needs.
- Do not open the organisers' site to check rules. Section 1 has them. If the form shows a field that is not listed there, stop and ask the founder.
- Earlier calls stand: no real-user sessions this round, no ElevenLabs top-up or key change, build type "extension of the Round 1 idea".

## 1. What the run delivers

| # | Deliverable | Where | The organisers' rule (CHECKLIST row) |
| --- | --- | --- | --- |
| 1 | The story site | `/story`, live on production | The live link shows the same prototype as the repo (21). The app still starts with no keys (9). |
| 2 | The demo video | `out/video/demo.mp4` | On YouTube, public or unlisted, 3:00 or less, the product working (14). This run keeps it at 2:50 or less. |
| 3 | The deck | `out/deck/deck.pdf` | A PDF of 10 MB or less. It covers problem and solution, who it is for and how many, what it depends on and what happens if that gets costly or stops, the launch plan and the addressable market (15 to 20). |
| 4 | The form's values | `docs/submission.md` | Build type, project name, theme, state, GitHub link, YouTube link, deck PDF, live link, and four checks (24, 25). |
| 5 | The final checks | `docs/verify/TN-05-run.md` | No keys in git (12). Starts without keys (9). Our own code (11). The live link matches the repo (21). |

## 2. The clock and the rules

**The clock, counted from your start. These are stops, not targets.**

| Minute | Stop |
| --- | --- |
| 12 | Production passes from the founder to the recorder (see "Production" below). |
| 25 | The last moment for a founder's clip to be in `inbox/` or `~/Downloads`. |
| 30 | The merge cut-off: the last change to `apps/` or `content/` is on main. A lane that is not merged is dropped, and the frame's fallbacks cover it. |
| 38 | The last video render and the last deck build start, from whatever exists. |
| 45 | Hard stop. Stop every lane and hand back. |

One later push is allowed up to minute 45 if it only adds files under `apps/web/public/story/`.

**A finished file at every moment.**
- Deck: build the PDF from the deck as it stands before improving it.
- Video: render the safety cut as soon as the first product footage exists. Every later render goes to a new name and replaces `demo.mp4` only after its check passes.
- Site: lane A's frame alone is a complete page (section 4, "Fallbacks").

**Rules.**
- **Additive only.** `/`, `/stage`, `/toy`, `/home-base`, `/wispr-flow`, `/presenter` and `/pitch.html` stay as they are, apart from lane F's three display fixes.
- **Production has one user at a time.** The founder may film one take on production in minutes 0 to 12. Do not reset it, run a self-test or record on it before minute 12, unless he says he is not filming. Only the Coordinator resets.
- **No push to main while the recorded run is in flight.** A deploy can drop a turn.
- **Paid calls.** Run /preflight first. This run may spend about 600 characters on one recorded stage run and at most 2,000 on narration, through a ledger `out/spend/video.jsonl`. If any read shows under 25,000 characters, skip narration and ship captions only.
- **Indore Saathi is read-only:** `~/code/indore-saathi`, main at `10f22fa`. Read and copy files out. Never edit or push there, never read its `.env`, and never run its scripts against its URLs. To look at its site for free: https://indore-saathi.vercel.app/?mock=1 (`?chapter=N` jumps).
- **No people,** drawn or photographed, children above all. Nani is the plush from `pitch.html`. No logos and no screenshots of anyone else's product.
- **Numbers are never typed.** The site reads them through the existing `components/wispr-flow/` components and `content/*.json`. The deck and the video use `{{KEY}}` from `docs/deck/numbers.json`.
- **Nothing reads "pending" or "still running".** Say "not run in this round".
- **Honest notes stay visible:**
  - Nani's voice is a library stand-in.
  - The earlier weeks in the report are sample history.
  - No real children have used it yet; the kit is ready and the sessions come before the final demo.
  - H1 held, H2 held narrowly, H3 and H4 did not hold, and H5 was not run.
  - On the live link the cloud judge answers; the on-device model runs on the stage Mac.
- **No reviewer pass.** The smoke check is the review. Log the exception in DECISIONS.
- CLAUDE.md's builder rules hold: fresh main, linked packages, `.env.local` copied, own port, never reset. Set each lane's folders with /kit:freeze. Read the Next.js guide in `apps/web/node_modules/next/dist/docs/` before writing App Router code.
- Docker: stop every container that is not the check's as soon as Docker is up, and quit Docker after.

## 3. Lanes

| Lane | Agent | Folders | Delivers |
| --- | --- | --- | --- |
| A · frame, landing, Meet Nani | builder (Opus 5.5 xhigh) | `apps/web/app/story/`, `apps/web/components/story/` (not `ch3`, `ch4`, `ch5`, `learn`), `content/story/`, `apps/web/public/story/`, `scripts/selftest/story-smoke.mjs` | The frame, chapters 1 and 2, the words file, the stills, the QR, the smoke check |
| B · the two live chapters | builder (Opus 5.5 xhigh) | `apps/web/components/story/ch3/`, `ch5/` | Chapter 3 (the stage) and chapter 5 (the parents' chat), with "Do it for me" |
| C · the Learner Mode chapters | builder (Opus 5.5 xhigh) | `apps/web/components/story/ch4/`, `learn/` | Chapter 4 and chapter 6's plates |
| F · camera fixes | builder-fast (Sonnet 5.5 xhigh) | `apps/web/components/wall/wall.css`, `apps/web/app/stage/stage.css`, `apps/web/components/chat/chat-header.tsx`, `apps/web/app/stage/who-switch.tsx` | Section 7. Merge it first. |
| V · video | builder (Opus 5.5 xhigh) | `scripts/video/`, `scripts/reel/`, `docs/video/`, `scripts/selftest/stage-page.mjs` and `selftest.py` (the `--record` flag only), `apps/web/public/story/reel/` | Section 8 |
| K · deck | builder-fast (Sonnet 5.5 xhigh) | `docs/deck/`, `scripts/deck/`, `scripts/wispr/numbers.mjs` | Section 9 |
| Coordinator | | `docs/`, `README.md` | Section 10 |

Lane A pushes its branch `lane/story-frame` as soon as the frame renders six chapters. Lanes B and C write against the contract in section 4 from the start, and rebase onto that branch when it appears to test inside the real frame. They do not wait for it.

## 4. The story site: the contract

**Copy from Indore (paths under `web/src/`), adapt, and mark every component `'use client'`:**
- The frame: `pages/StoryPage.tsx`, `lib/story.ts`, `components/story/Rail.tsx`, `story.css`, `PanelBoundary.tsx`.
- The landing: `components/story/landing/` (`Landing.tsx`, `Pitch.tsx`, `Hook.tsx`, `content.ts`, `landing.css`, `pitch.css`).
- The patterns: `scene/GameSlider.tsx` and `slider.css` (chapter 2), `citizen/StepTrail.tsx` (chapters 3 and 4), `ops/OpsTree.tsx` and `tree.css` (chapter 5), `learn/Plate.tsx`, `reveal.ts` and `learn.css` (chapter 6).
- Scripts: `scripts/gate/smoke.mjs`, `scripts/reel/`, `scripts/video/capture.py`, `scripts/video/make_vo.py`.
- Do not copy Indore's mechanics or content: the 3D scene, the map, City Ops, rooms, its model, its API, its media.

**Files.**

```
apps/web/app/story/page.tsx                  A  server: metadata, the three fonts, <StoryLoader wf={REAL} />
apps/web/components/story/loader.tsx         A  'use client'; next/dynamic(() => import("./story-app"), { ssr: false })
apps/web/components/story/story-app.tsx      A  the frame: rail, six sections, which chapter is in view, ?chapter=N
apps/web/components/story/chapter.tsx        A  the shared Chapter layout
apps/web/components/story/live-frame.tsx     A  the live panel: a scaled iframe in a device frame
apps/web/components/story/rail.tsx           A
apps/web/components/story/panel-boundary.tsx A  an error boundary around every Info and live panel
apps/web/components/story/types.ts           A  the text below, verbatim (B and C add the same file, identical)
apps/web/components/story/story.css          A  tokens, primitives, frame layout, all under .sty
apps/web/components/story/landing/           A  chapter 1
apps/web/components/story/ch2/index.tsx      A
apps/web/components/story/ch3/index.tsx      B  (A ships a stub)
apps/web/components/story/ch4/index.tsx      C  (A ships a stub)
apps/web/components/story/ch5/index.tsx      B  (A ships a stub)
apps/web/components/story/learn/index.tsx    C  chapter 6 (A ships a stub)
content/story/story.json                     A  section 5, verbatim
```

On a "both added" conflict in `ch3`, `ch4`, `ch5` or `learn`, the chapter lane's file wins over lane A's stub.

**`types.ts`, verbatim:**

```ts
import type { ComponentType } from "react";
import type { WfData } from "@/components/wispr-flow/data";

export type LiveSpec = {
  src: string; // a path in this app, for example "/stage"
  w: number; // the size the page is laid out at inside the iframe
  h: number;
  frame: "screen" | "phone";
  label: string; // for example "Live: the stage"
  open: { href: string; text: string }[]; // full-screen links, opened in a new tab
  still?: string; // a file under /story/stills/, shown on phones for a "screen" panel
};

export type InfoProps = { active: boolean; wf: WfData };

export type ChapterModule = {
  Info: ComponentType<InfoProps>; // the infographic; active is true while the chapter is in view
  Live?: ComponentType<InfoProps>; // a native live panel (chapters 4 and 6), used when there is no iframe
  live?: LiveSpec; // an iframe live panel
  wide?: boolean; // the live panel takes the full width under the infographic
  doIt?: { label: string; run: (frame: HTMLIFrameElement) => Promise<void> }[]; // "Do it for me" steps, in order
};
// Every chapter folder's index.tsx: export default { ... } satisfies ChapterModule;
```

`REAL` and `WfData` come from `components/wispr-flow/data`. If that file's names differ, follow the file. The server page passes `REAL` down as `wf`, the way `app/wispr-flow/page.tsx` passes it to its view.

**Tokens** (in `.sty`; take the values and the plush drawing from `apps/web/public/pitch.html`, light theme only):

```
--sty-paper (#f6efe3)   --sty-card   --sty-ink   --sty-muted   --sty-line
--sty-nani (#b0560e, marigold: Nani and the child)      --sty-nani-soft
--sty-cloud (#1d6b73, teal: parents' agents, cloud, data, the model)   --sty-cloud-soft
--sty-good   --sty-warn   --sty-radius
--sty-font-head (Bricolage Grotesque)   --sty-font-body (IBM Plex Sans)   --sty-font-mono (IBM Plex Mono)
```

Load the three fonts with `next/font/google` in `app/story/page.tsx`. Primitives every lane may use: `.sty-card`, `.sty-chip[data-tone="nani|cloud|honest"]`, `.sty-kicker`. Each chapter's own classes take its own prefix: `sc2-`, `sc3-`, `sc4-`, `sc5-`, `sc6-`. Plain CSS files only, never CSS modules.

**The Chapter layout** (Indore's, unchanged):
- A mono kicker ("03 · He speaks"), the headline (8 words at most), one sentence (20 words at most), then the buttons.
- Below: the infographic on the left (about 42%) and the live panel on the right. A `wide` chapter puts the infographic above as one row and the live panel across the full width.
- At 767 px and below everything stacks, with no sideways scroll at 360 or 390.
- The rail has six stops: down the left on a desktop, across the top on a phone. The stop in view glows and passed stops are filled. A tap jumps there. `?chapter=N` opens a chapter.

**The live panel (`LiveFrame`).**
- The iframe is laid out at `w` × `h` and scaled with a CSS transform to fit the panel. Give it `allow="microphone; autoplay; clipboard-read; clipboard-write"`.
- **Only the chapter in view mounts its iframe,** and it unmounts when the chapter is off screen. Two Nani pages open at once would speak twice.
- Under it: the `open` links and a chip "Shared live demo".
- On a phone, a `screen` panel shows its still and the open links; a `phone` panel stays live.
- The story page itself never calls `/api/reset` and never spends by itself. "Start over" scrolls to the top.

**Motion.** CSS only, transform and opacity only, started by `active`. With reduced motion, show the final state. Infographics loop gently while their chapter is in view. /kit:motion fits here.

**Fallbacks.** Lane A's stubs render the chapter's caption as a card plus its links. If a chapter lane is dropped, the page is still complete. Chapter 6's stub is a `screen` live panel of `/wispr-flow`.

**Not in this run, on purpose:** sandbox rooms, "Do it all for me", lock cards, the portrait reel, a share image, dark mode, a trail that mirrors the live turn, "Back to the story" on the old pages.

## 5. The words: `content/story/story.json`, verbatim

```json
{
  "name": "Tutor Nani Bharat",
  "line": "An AI grandma who teaches children English through Hindi, by voice and play.",
  "thread": "One letter, start to end: M. Moon on the wall, mun in his mouth, mangoes from Papa.",
  "url": "https://tutor-nani-bharat.vercel.app/story",
  "hook": [
    { "seconds": 7, "title": "Today, the teacher is a phone.", "draw": "A phone redrawn as a feed of grey video tiles that only scrolls. English words drift past. Nothing listens back.", "label": "Redrawn in our own words" },
    { "seconds": 7, "title": "And parents get settings, not a say.", "draw": "A settings screen redrawn: Level, Minutes a day, Topics. A cursor flips a switch. Nothing changes for the child.", "label": "Redrawn in our own words" },
    { "seconds": 6, "bold": ["A grandma who teaches the way grandmas do.", "For every child in Bharat."] }
  ],
  "captions": {
    "2": "Meet Nani. She teaches by play, Hindi first.",
    "3": "He speaks. Wispr Flow types it. Nani answers.",
    "4": "He said mun. Flow wrote Moon. Learner Mode hears the difference.",
    "5": "Mumma and Papa guide her in a group chat.",
    "6": "A small model, trained on children's voices, runs on the Mac."
  },
  "chapters": [
    { "n": 1, "rail": "Land", "headline": "Tutor Nani Bharat", "sentence": "An AI grandma who teaches children English through Hindi, by voice and play." },
    { "n": 2, "rail": "Meet Nani", "headline": "Meet Nani, a grandma who plays", "sentence": "She answers in Hindi first, then English, and the wall shows what she is talking about." },
    { "n": 3, "rail": "He speaks", "headline": "He speaks. Wispr Flow is her ears.", "sentence": "One key: Flow types Aarav's words into Nani's box, and she answers out loud." },
    { "n": 4, "rail": "What Flow hides", "headline": "He said mun. Flow wrote Moon.", "sentence": "Dictation fixes a child's mistake. Learner Mode listens to the sound and tells Nani what he really said." },
    { "n": 5, "rail": "Parents guide", "headline": "Parents guide her in a group chat", "sentence": "Mumma and Papa say it once. The right agent updates Nani, and she follows on her next turn." },
    { "n": 6, "rail": "Nani learns", "headline": "Nani learns to hear children", "sentence": "A small model trained on children's voices runs on the Mac, and we say plainly what held." }
  ],
  "slider": [
    { "title": "Learning by play", "line": "Nani plays the game inside whatever he says." },
    { "title": "Home language first", "line": "Hindi carries him to English, one word at a time." },
    { "title": "The wall shows it", "line": "A moon, letter tiles, counting in two languages." },
    { "title": "A grandma's voice", "line": "Two short sentences and a question. Always kind." }
  ],
  "lines3": ["Hello Nani!", "Nani, raat ko Papa aayenge!", "Chand!", "M!"],
  "trail3": [
    { "title": "One key", "line": "He presses the Flow key and speaks." },
    { "title": "Flow types", "line": "His words land in Nani's box and send themselves." },
    { "title": "Kid Guard", "line": "Every child line is screened before the brain." },
    { "title": "Nani thinks", "line": "Claude Haiku 5.5, guided by her five files." },
    { "title": "Nani speaks", "line": "Hindi first, then English." },
    { "title": "The wall shows it", "line": "The moon, then the _OON board." }
  ],
  "trail4": [
    { "title": "He says mun", "line": "The way a six-year-old says it." },
    { "title": "Flow writes Moon", "line": "Dictation is built to fix what you said." },
    { "title": "Learner Mode checks the sound", "line": "His audio, not Flow's text." },
    { "title": "The wall: Moon, close", "line": "Two stars. Never the word wrong." },
    { "title": "Nani says it once", "line": "Mooon! Mere saath bolo: Moon!" },
    { "title": "He says Moon", "line": "Three stars, and praise by name." }
  ],
  "flows5": [
    { "agent": "Routine", "emoji": "⏰", "file": "heartbeat.md", "say": "Remind him to drink water now, and then every 2 hours", "then": "The job appears with its countdown, and Nani reminds him." },
    { "agent": "House rules", "emoji": "🏠", "file": "parent.md", "say": "When you count, count in Hindi and English both", "then": "Ek, one! Do, two! Teen, three!" },
    { "agent": "Lessons", "emoji": "📚", "file": "planner.md", "say": "I'm bringing mangoes for him tonight", "then": "Today's plan changes to M for Mango, and Nani keeps the surprise." },
    { "agent": "Memory", "emoji": "📔", "file": "brain.md", "say": "Coming home soon. What should I talk to him about?", "then": "Today's real moments, three bedtime questions and the progress report." }
  ],
  "honest": {
    "voice": "Nani's voice is a library stand-in.",
    "report": "Earlier weeks in the report are sample history. Today is live.",
    "users": "No real children have used it yet. The kit is ready, and the sessions come before the final demo.",
    "flow": "No Wispr Flow on this device? Type his line, or tap the paw.",
    "shared": "One shared live demo. You may see someone else's turns.",
    "judge": "On this link the cloud judge answers. The on-device model runs on the stage Mac."
  },
  "links": [
    { "text": "The stage", "href": "/stage" },
    { "text": "Parents' chat", "href": "/" },
    { "text": "Nani", "href": "/toy" },
    { "text": "The wall", "href": "/home-base" },
    { "text": "Learner Mode for Wispr Flow", "href": "/wispr-flow" },
    { "text": "Presenter", "href": "/presenter" },
    { "text": "Tech pitch", "href": "/pitch.html" },
    { "text": "GitHub", "href": "https://github.com/Zugzwang-world/tutor-nani-bharat" }
  ]
}
```

## 6. The chapters

| # | Infographic (left) | Live panel (right) | Buttons | Lane |
| --- | --- | --- | --- | --- |
| 1 Land | The top fifth: the name, the line, the thread line, the QR, Start, Watch the minute, and the first five links. Below it, the one-minute pitch: the hook's three scenes drawn in HTML and CSS, then a montage of the five chapter stills with their captions. It plays muted, only while 40% of it is on screen. | The pitch is the panel. | Start (to chapter 2) · Watch the minute · Start over | A |
| 2 Meet Nani | The slider of four motion cards (`slider`), advancing by itself and pausing when pointed at, with the plush Nani beside it. Chip: `honest.voice`. | `screen`: `/home-base?demo=1` at 1280×720, the wall cycling its scenes. It costs nothing and works without keys. | Open Nani (`/toy`) · Open the wall (`/home-base`) | A |
| 3 He speaks | `wide`. The step trail `trail3`, six steps lighting in order on a timer. Chips: `honest.flow`, `honest.voice`. | `screen`: `/stage` at 1440×900. Still: the moon and the _OON board. | Do it for me: sends `lines3` one at a time into Nani's line box · Open the stage | B |
| 4 What Flow hides | The step trail `trail4`. Chip: `honest.judge`. | Native: the "what dictation hides" examples (`Hides`) and the live strip (`Live`) from `components/wispr-flow/`, inside the same root and CSS that `view.tsx` uses. | Open Learner Mode (`/wispr-flow`) · Try it on the stage (`/stage?shadow=1`) | C |
| 5 Parents guide | The family tree in motion: the parents' chat on top; under it Nani (`persona.md`) and the four agents with their files; then Nani and the wall. One button per flow in `flows5`: its bubble blinks, a pulse runs down the tree, and `then` shows as the caption. Chip: `honest.report`. | `phone`: `/` at 390×844. | Do it for me: taps the water line in the chat · Open the parents' chat · Open the report (`/stage`, then 📈) | B |
| 6 Nani learns | No left column: a deck of plates across the full width, each playing once in view. | The plates are the panel. | Open Learner Mode · the links | C |

**Chapter 1's stills.** Take five from the screenshots already on the Mac, in the main checkout: `out/selftest/tn04-baseline/` and `out/tn04-audit/`. Crop away the cut-off caption and the "A.." header. Save them as JPEGs of 200 KB or less under `apps/web/public/story/stills/`. Use the same files for the phone stills. If lane V's reel exists at `/story/reel/reel.json`, the player uses it; check the content type before parsing.

**The QR** is a static SVG of the story's URL at `apps/web/public/story/qr.svg`, made once (for example with `uv run --with segno`). Add no npm package.

**"Do it for me" (lane B).** The iframe is same-origin, so act on its document.
- Chapter 3: wake Nani if the wake overlay shows, put the next line into Nani's line box and send it. The selectors are in `scripts/selftest/stage-page.mjs` (`BOX`, "Tap to wake Nani").
- Chapter 5: tap the water line.
- In a build without keys, the button is off and says it needs the live link.
- If it is not reliable when the lane hands back, ship the lines as "Try saying" chips instead.

**Chapter 6's plates (lane C), in order.** A plate frames an existing section, which keeps its own title and numbers. The plate adds a number, a chip and the reveal.
1. The three hero numbers (`Hero`). Chip: Measured.
2. The Kid Learner Model (`KidModel`). Chip: Measured.
3. Kid Bench (`KidBench`). Chip: Partial run.
4. The judge against the dataset paper (`Judge`). Chip: Measured.
5. Kid Guard (`Guard`). Chip: Measured.
6. At scale: the replay (`Scale`) and the data engine (`Engine`). Chip: A replay of a public dataset.
7. What Wispr Flow can ship (`ForFlow`).
8. How it is built: the stack as layered rows, from PITCH.md section 6 plus Wispr Flow as the ears and Learner Mode. Cut this plate first.
9. Honest notes (`Notes`), `honest.users`, then the closing: "A grandma for every child in Bharat", every link in `links`, and the dataset credit that `Notes` already shows.

**The smoke check (lane A, then the Coordinator on the merged main).** Adapt Indore's `smoke.mjs` as `scripts/selftest/story-smoke.mjs`.
- Routes: `/story` and `/story?chapter=1` to `6`, at 1440×900 and 390×844.
- Pass: no console or page errors, six chapter headings, no sideways scroll at 390, and `?chapter=4` lands on chapter 4.
- Banned in the page text: "pending", "still measuring", "Indore", "Saathi", "Rajwada", "lorem", "TODO".
- The old pages (`/`, `/stage`, `/toy`, `/home-base`, `/wispr-flow`) still load with no page errors.
- Run it on a local production build with keys, and once with no keys.

## 7. Lane F: three camera fixes

From `docs/verify/TN-04-audit.md`, findings 1 to 3. Display only. Skip any fix that is not a clean CSS change.

1. The word card splits "Moo / n" and covers the board's tiles: `.wall-wordcard` in `components/wall/wall.css`.
2. Nani's caption is cut at two lines: the clamp in `app/stage/stage.css`. Let the sentence show whole.
3. The stage's chat header reads "A..": give the title room in `chat-header.tsx` and `who-switch.tsx`. The phone sizes must stay as they are.

Gate: `pnpm build`, then screenshots at 1440×900 of the word card at two and three stars (`/stage?demo=1`), a long caption, and the header; and `/` at 390×844 unchanged. Nani's line box must still keep the cursor.

## 8. Lane V: the video

**The cut: 2:50 at most, planned at about 2:35, 1920×1080.** Rewrite `docs/video/edit.yaml` to this list, then run `uv run scripts/video/video_kit.py docs`.

| Shot | Kind | Seconds | Source | Words (`say`: narration and burnt-in captions) |
| --- | --- | --- | --- | --- |
| H1 | screen | 14 | The story's landing: the hook's three scenes | "For a five-year-old in India today, the teacher is often a phone. And parents get settings, not a say." |
| C1 | card | 5 | Title card. Foot: "Build for Bharat · Round 2 · Inclusive education · Synthetic narration" | "Meet Nani: an AI grandma who teaches children English through Hindi, by voice and play." |
| M2 | screen | 9 | `/story?chapter=2`: the slider and the wall cycling | "She answers in Hindi first, then English, and a wall shows what she is talking about." |
| K1 | card | 4 | "One key" / "Wispr Flow is Nani's ears" | "One key. Wispr Flow types his words into Nani's box, and they send themselves." |
| D1 | camera | 38 | The founder's take if a clip arrives by minute 25. Otherwise the recorded run's steps 1 to 4, with Nani's own sound. | None. On the recorded version only, a top caption: "Aarav's lines are replayed by our self-test, pasted the way Wispr Flow pastes them." |
| L4 | screen | 20 | `/story?chapter=4`, then `/wispr-flow` scrolled from "what dictation hides" to the judge | "But dictation fixes what a child says. He said mun, and Flow wrote Moon. So we built Learner Mode: it listens to the sound, and Nani corrects him once, kindly." Then one sentence with numbers, copied from the deck slide "The judge against the dataset paper", as `{{KEY}}`. |
| D4 | camera | 26 | The recorded run's step 6 (water) and steps 11 to 12 (mangoes), with Nani's own sound | None. A top caption: "Mumma asks for a water reminder. Papa says he is bringing mangoes, and today's lesson becomes M for Mango." |
| S2 | screen | 12 | The recorded run's steps 14 to 15: the report | "The progress report shows today, this week, this month and all time. The earlier weeks are sample history. Today is filled in live." |
| N6 | screen | 15 | `/story?chapter=6`: the plates, scrolled slowly | "Underneath, a small model trained on children's reading voices runs on the Mac. Some of our hypotheses held and some did not, and the site says which." |
| K6 | card | 5 | "Built the same way" / "Claude Code, spoken through Wispr Flow" | "All of it was built the same way: spoken to Claude Code through Wispr Flow." |
| C2 | card | 6 | "A grandma for every child" / the story's URL / the repo | "Try Nani on the link, with Flow or without it." |

**How to make it.**
1. **Tools.** Copy Indore's real-time recorder (`scripts/reel/record.mjs`: Chromium's screencast frames, cut by their timestamps) and `scripts/video/capture.py` and `make_vo.py`. `record_page.py` here is frame-stepped and silent: use it only for the plain scrolls (`/wispr-flow`, chapter 6) and for stills.
2. **One recorded run on production, after minute 12 and after lane F is live (do not wait past minute 14).**
   - Add `--record <dir>` to `scripts/selftest/stage-page.mjs`, passed through by `selftest.py` the way `--shots` is: the screencast of the whole run at a 16:9 size, with each step's start and end times.
   - The Coordinator resets, then runs `python3 -I scripts/selftest/selftest.py script --via flow --runs 1 --record <dir>`.
   - This run is also the final 15-step check. If a step fails, rerun that step alone with `--record`.
3. **Nani's own sound on D1 and D4.** The recorder has no audio. The `/api/turn` stream carries each sentence's audio as base64 in its `say` events (`lib/turn/client.ts`), and the page's log has when each sentence started playing (`lib/nani-log.ts`, which the self-test already reads). Save each sentence's audio, place it at its play time and mux it. A clip named `D1.mp4` or `D4.mp4` in the work inbox is treated as a camera clip and keeps its sound.
   - If this is not working by minute 30: make D1 and D4 `screen` shots and narrate them. D1: "Aarav says hello, and Nani starts today's letter, M. Chand becomes Moon on the wall." D4: its caption line.
4. **The safety cut.** As soon as the recorded run exists, render the cards plus D1, D4 and S2 to `out/video/demo.mp4`. Then improve.
5. **The site shots (H1, M2, L4, N6)** from a local production build of the merged main, after minute 30. If the site is not merged, H1 and M2 become cards with the same words, L4 uses `/wispr-flow` alone and N6 scrolls `/wispr-flow`'s model and judge sections.
6. **Narration.** Captions are always burnt in. Voice each `say` line once through ElevenLabs with `make_vo.py`, on this repo's own key and the ledger, capped at 2,000 characters, with the premade narrator voice named in Indore's `web/content/voice.json`. Name the files after their shots in a work inbox (`out/video/inbox/`, passed with `--inbox`). If voicing fails or the balance rule stops it, ship captions only. If the founder drops a voice memo in `inbox/`, his voice wins. (The voice and model names are from the two repos' own records, not re-checked on the web tonight.)
7. **The founder's clip.** At minute 25, look in `inbox/` and `~/Downloads` for a video newer than the start. If there is one, copy it to the work inbox as `D1.mov` and trim it to 38 s or less.
8. **The check for every render.** `ffprobe`: 170 s or less, 1920×1080, an audio stream, and the file opens. If it is too long, trim N6 first, then M2.
9. **If time is left:** a 30 to 40 s reel for the landing, cut from the same footage with the five captions, 1280×720, 5 MB or less, muted, as `apps/web/public/story/reel/reel.mp4` with `reel.json` and a poster.

Never film a page that shows the "Running without keys" pill. Delete the frame folders after each cut.

## 9. Lane K: the deck

1. **The template.** There is no `docs/deck/template.pptx`, and the organisers gave none. Make a plain 16:9 one with python-pptx's default layouts, on warm paper with marigold titles, and commit it. Fix the layout names in `deck.yaml` after `--list-layouts`.
2. **Build the PDF from the deck as it stands,** before any change:
   - `uv run scripts/deck/build_deck.py --template docs/deck/template.pptx --content docs/deck/deck.yaml --out out/deck/deck.pptx`
   - `uv run scripts/deck/render_deck.py out/deck/deck.pptx --max-mb 10`
3. **Numbers.** In `scripts/wispr/numbers.mjs`, a value that was not measured reads "not run", and the Flow sample reads "not run in this round". Run `node scripts/wispr/numbers.mjs`. No slide may read "pending".
4. **The real-user slide** ("Testing it with real users"), replace its bullets with:
   - No real children have used Nani yet. We say so plainly.
   - The kit is ready in docs/users/: the consent form, the child's and the parent's task sheets, and the notes template.
   - Next, before the final demo: two or three children aged 5 to 8, each with a parent, finish the M lesson by speaking, unaided.
   - We will note where they got stuck, and what Flow typed against what they said.
5. **The story in the deck.**
   - Put the story's URL on the title slide and the closing slide.
   - Add slide 2, "One story, one link": the URL, the QR and the six chapter names with their sentences from `story.json`.
   - If chapter screenshots exist by minute 38 (`record_page.py still` on the local build, 1440×900), add them to the slides they match.
6. **Check.** The PDF is 10 MB or less with its text kept as text. The slides for CHECKLIST 16 to 20 are all present, the hypotheses read as in section 2, and the ASER credit line is there. /kit:deck fits here.
7. If the PDF exists before the last media push, copy it to `apps/web/public/story/deck.pdf` and tell the Coordinator, so the closing plate can link it.

## 10. The Coordinator

1. **Start.** Say the start time. /preflight. Create the six worktrees and dispatch every lane at once, each with sections 2 and 3 and its own sections.
2. **`docs/submission.md`,** one heading per field:
   - Build type: Extension of the Round 1 idea
   - Project name: Tutor Nani Bharat
   - Theme: Inclusive education
   - State: Maharashtra
   - GitHub link: https://github.com/Zugzwang-world/tutor-nani-bharat
   - YouTube link: (after the upload)
   - Deck PDF: `out/deck/deck.pdf`, with its size
   - Live link: https://tutor-nani-bharat.vercel.app/story
   - The four checks: repo public and starts without keys; video public or unlisted; deck is a PDF; build instructions read and followed.
3. **README:** add "The story" as the first link in the links row.
4. **Merge order:** F, then A, then B and C. Push after each merge that passes `pnpm build`, except while the recorded run is in flight.
5. **After the merge cut-off, on the final main:**
   - `pnpm build`, and the story smoke check with keys and with no keys.
   - The key scan of every ref's whole history, as at 19:15. Close CHECKLIST 12.
   - `scripts/selftest/docker-check.sh <sha>` on a fresh clone, with the Docker rule in section 2. Run it beside the video render.
   - Production serves main's last commit, and `/story` opens there at 1440×900 and 390×844. Close CHECKLIST 21.
   - Round 2's own line count since 27 Nov. Close CHECKLIST 11.
   - The recorded run's score is the final 15-step result.
6. **If the Docker check or the no-keys smoke fails** and the fix is not one line: revert the story merges, keep lane F, and set the form's live link to `/stage`. The video and the deck still ship.
7. **Docs, in one push at the stop:** `docs/verify/TN-05-run.md`, NOW.md, CHECKLIST rows 9, 11, 12, 14 to 21, and one DECISIONS row for this run (TN-05 supersedes TN-04; the story site; the recorded run as the final check; narration; no reviewer pass). HANDOFF.md if time allows.

## 11. If time runs short, cut in this order

1. Dark mode, the landing's reel video and the deck copy in `public/` (the montage and the PDF remain).
2. Chapter 6's "How it is built" plate.
3. "Do it for me" (the chips remain).
4. Nani's own sound on the recorded shots (narration replaces it).
5. Narration (captions remain).
6. Lane F's fixes that are not clean.

Never cut: `/story` with six chapters, the video file, the deck PDF, `docs/submission.md`, and the checks in section 10.5.

## 12. After the hard stop, on the founder's word

1. Open `out/video/demo.mp4` for the founder to watch once.
2. Upload it to YouTube as unlisted in Chrome, with his login. Title: "Tutor Nani Bharat: an AI grandma who teaches English through Hindi". The description carries the story link, the repo link, "Narration is a synthetic voice" if it is, and "Nani's voice is a stand-in".
3. Write the YouTube link into `docs/submission.md` and push.
4. Reset production.
5. Fill the form in Chrome from `docs/submission.md`, attach the deck PDF and tick the four checks. Stop there. The founder presses Submit once.

## 13. Hand-back at the stop

Six voice-friendly lines:
- the story's link, and what is in it;
- the video's path and length, and whose voice it uses;
- the deck's path, pages and size;
- the 15-step score, the Docker check and the key scan;
- the ElevenLabs balance;
- what was cut, and anything the founder must know before he submits.

## Sources

- The founder's messages of 30 Nov, 22:02 and 22:21.
- "Story site brief" from the Indore Saathi thinking partner, 30 Nov, about 22:25 (sections 1, 3, 4, 5 and 7).
- This repo at e777bfc, read 30 Nov at 22:25:
  - NOW.md (19:25), CHECKLIST rows 5, 9, 11, 12 and 14 to 25, DEMO.md, `docs/verify/TN-04-audit.md`;
  - `docs/pitch/PITCH.md` (the look), `docs/video/edit.yaml`, `scripts/video/` (`record_page.py` is frame-stepped with no audio; `video_kit.py` matches files named after shots);
  - `docs/deck/deck.yaml` (20 slides, no template in the repo), `docs/deck/numbers.json`, `scripts/wispr/numbers.mjs` (its "pending" wording);
  - `apps/web/next.config.ts` (no frame headers), `apps/web/components/wispr-flow/` (the sections chapter 4 and the plates reuse), `apps/web/components/wall/Wall.tsx` (`?demo=1`), `apps/web/lib/turn/client.ts` (audio in the `say` events), `scripts/selftest/stage-page.mjs`.
- Not checked tonight: that `next/dynamic` with `ssr: false` must sit in a Client Component on Next 16.4.6 (from the Indore brief, which checked nextjs.org on 30 Nov; read the local Next docs first), and the narrator voice's name.
