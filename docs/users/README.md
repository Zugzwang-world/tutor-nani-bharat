# Real users: the session kit

Judging asks for evidence that a few real users finish the task unaided (CHECKLIST 5, DECISIONS 48). This folder is the kit: what each person is asked to do, the consent line, and the notes template. The founder arranges two or three children aged 5 to 8, each with a parent. A session is about 15 minutes.

| File | What it is |
|---|---|
| [child-task.md](child-task.md) | What the child does, and what "unaided" means |
| [parent-task.md](parent-task.md) | What the parent does |
| [consent.md](consent.md) | The consent line to read to the parent first |
| [notes-template.md](notes-template.md) | Copy it once per session, fill it in as you watch |
| "Sessions at a glance", below | One row per session. The deck's real-user slide reads from here |

## Before the first session

1. Set up the Mac as in [docs/spec/flow-settings.md](../spec/flow-settings.md), and run the founder's voice test first, so Flow is known to work on this Mac.
2. Open `https://tutor-nani-bharat.vercel.app/stage?flowlog` in Chrome, full screen. Alt+P (Option+P), Reset, wait for "Ready", tap once to allow sound. The Coordinator resets the shared data; ask them to, rather than calling the reset yourself.
3. Check the key works with you first: one "Hello Nani!" through Flow.
4. Read the consent line to the parent. Do not start without a yes.

## While it runs

- One person watches and writes notes. Do not help, except as the "unaided" rule says.
- The `?flowlog` panel shows what Flow typed. After each turn, write down what the child said, in your own words, before you look at the panel, so your note is not copied from Flow.
- If Flow does not work for a child, do not stop: tap over to the paw for that child and note it. That is a result too (DECISIONS 45: the paw carries the child).

## After

1. **Clear the session at once.** The stage on the live link writes the child's turns, the session note and Memory's lines into the shared app, which anyone can open. Right after each session, ask the Coordinator to reset production (`/api/reset`; only the Coordinator calls it). Copy what the notes need first. Do this before the next child sits down, and before you leave the session.
2. Save the notes as `docs/users/session-1.md`, `session-2.md` and so on, copied from the template.
3. Add a row to "Sessions at a glance", below.
4. Anything recorded (audio, video, photos) stays in `private/` (gitignored) and never goes in the repo, the deck or the video without a parent's separate yes.
5. Tell the Coordinator, so the deck's real-user slide and the video plan are updated.

## Sessions at a glance

Fill a row as soon as the notes are written, and never with a guess. An empty table means no session has run yet.

| Session | Date | Child (label, age) | Finished the M lesson unaided | Flow or the paw | Parent finished unaided | Main place they got stuck | Notes file |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

Totals, after the last session:

- Children who finished unaided with Flow: __ of __
- Children who finished with the paw: __ of __
- Parents who dictated into the chat and got a reply, unaided: __ of __

## Rules for this public repo

- No names. Write "Child A, 6" and "Parent A". No school, no street, no photo.
- No audio of a child in the repo.
- Quote a child or parent only if it cannot point to them, and only with their yes.
- If a note reveals something about a child that a parent would not expect to see public, leave it out.
