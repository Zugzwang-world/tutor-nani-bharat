# Run Tutor Nani Bharat with Docker

One command at the repo root:

```
docker compose up --build
```

Then open http://localhost:3000. Port 3000 on your machine maps to port 3000 in the container.

## Without keys (the default)

With no `.env` file the app still starts, and every page renders:

| Page | What it is |
| --- | --- |
| `/` | The parents' group chat with Nani's agents |
| `/stage` | The one-screen demo: Nani's wall and face on the left, the chat on the right |
| `/toy` | Nani's face and the paw the child taps to talk (`/toy?type` adds a text box) |
| `/home-base` | The wall a projector or TV would show |
| `/presenter` | The demo controls: the clock, the next routine job, reset |
| `/pitch.html` | The tech pitch, as one page |

The data comes from `content/seed.json` and `content/progress-seed.json` and lives in memory. The dates move so the sample history ends yesterday. Live updates between pages still work. A restart, or Reset on `/presenter`, brings the seed back.

A small note on each page says the app is running without keys. Features that need a key say "key not set" where you use them:

- Typing or talking to Nani needs her voice (ElevenLabs) and her brain (Claude or Kimi).
- A parent's message is saved. A system line then says the agents need a brain key to answer.

The progress report works without keys. It uses its plain lines.

## With keys

1. Copy `.env.example` to `.env` at the repo root.
2. Fill in the keys you have. A value that is empty or still starts with `your-` counts as not set, so you can add keys one at a time.
3. Run `docker compose up --build` again.

The two `NEXT_PUBLIC_SUPABASE_*` values are baked into the browser code when the image builds, so rebuild after you change them. Every other key is read when the container starts. No env file is copied into the image.

To stop the app, run `docker compose down`.
