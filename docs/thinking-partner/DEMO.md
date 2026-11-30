# Demo path

<!-- The path a judge walks, as numbered lines. The verifier walks them on the live preview and reports pass or fail per line. Each line: one action, then what must be visible. Keep the opening moment first. -->

The stage script, 15 steps, on one screen: **https://tutor-nani-bharat.vercel.app/stage** (Chrome, full screen, 16:9). Left half: Nani's world (the wall, her face, the talk button, a caption, a typed-line box). Right half: the parents' world (the file strip and jobs board on top, the group chat in the middle, idea bubbles on both sides).

## Links

- Stage: https://tutor-nani-bharat.vercel.app/stage (presenter drawer: Alt+P, Option+P on a Mac, or the small handle in a corner)
- Parents' chat on phones: https://tutor-nani-bharat.vercel.app/ (pick Mumma or Papa)
- The child's talk page: https://tutor-nani-bharat.vercel.app/toy (`?type` adds a text box)
- The wall: https://tutor-nani-bharat.vercel.app/home-base (`?demo=1` cycles the cues)
- Presenter page: https://tutor-nani-bharat.vercel.app/presenter
- Tech pitch: https://tutor-nani-bharat.vercel.app/pitch.html
- Reset from a terminal: `curl -X POST https://tutor-nani-bharat.vercel.app/api/reset`

**Shortcuts on the stage** (they also work while Nani's line box has the cursor, never while the chat composer has it): Alt+P drawer · Alt+2 +2 h · Alt+F fire the next job · Alt+R reset. Space starts and sends like a tap only when no text field has the cursor; Nani's line box keeps it, so click the paw for roars.

**Setup:** open the stage in Chrome, full screen. Press Alt+P, then Reset, and wait for "Ready". Tap once to allow sound and the mic. Optional: phones on `/` as Mumma or Papa. You speak as Aarav through Wispr Flow: press the Flow key, say his line, press it again; Flow types it into Nani's line box, which sends it by itself (the box keeps the cursor). Roars: click the paw to start and again to send. Or type his line in the box and press Enter.

## The path

1. Aarav says "Hello Nani!" → Nani greets him by name, remembers yesterday and starts today's letter, M.
2. Aarav says "Nani, raat ko Papa aayenge!" → Nani turns it into the game: "Raat ko aasmaan mein aur kaun aata hai?"
3. Aarav says "Chand!" → "Chand ko English mein Moon kehte hain. M for Moon!" A moon on the wall, then the board _OON with three tiles.
4. Aarav says "M!" → the tile flies in and the wall cheers.
5. Aarav asks "Lion kaise roar karta hai?", then roars → the lion on the wall; Nani asks for his roar and cheers it.
6. Tap Mumma's bubble "Remind him to drink water now, and then every 2 hours" → ⏰ Routine replies, the job appears with its countdown, and Nani reminds Aarav at once.
7. Aarav says "Pee liya abhi!" → Routine posts his answer 💧.
8. Presenter: +2 h (Alt+2) → the clock jumps two hours and Nani reminds him again.
9. Tap Mumma's bubble "When you count, count in Hindi and English both" → 🏠 House rules replies. Tap its avatar: its profile shows the new line and every version.
10. Aarav says "Nani, ginti karein!" → "Ek, one! Do, two! Teen, three!" The wall counts in both languages, and House rules reports it.
11. Tap Papa's bubble "I'm bringing mangoes for him tonight" → 📚 Lessons and 📔 Memory reply, and today's plan changes.
12. Aarav asks "Nani, ab kya khelenge?" → Nani moves to M se Mango and keeps the surprise.
13. Aarav says "Mumma ko roar sunana hai!", then "Haan!" → a call bubble appears in the chat: join as Mumma, roar, hear her reply, end the call.
14. Tap Papa's bubble "Coming home soon. What should I talk to him about?" → 📔 Memory answers with today's real moments and three bedtime questions, plus a 📈 progress card.
15. Papa opens the progress card → the report: today, then this week and this month.
16. Aarav says "Bye Nani!" → Nani says goodbye in Hindi, then English; the stage shows a sleepy Nani and "Phir milenge!", and 📔 Memory posts today's session note in the parents' chat. (Checked and reported by the self-test; the founder's gate stays at steps 1 to 15.)

Open floor: anyone taps Nani and asks anything, or taps any bubble.

**Say at step 15:** the earlier weeks are sample history; today is filled in live from what you just saw.

## If something goes wrong

- Nani says "Ek baar phir bolo": say the same line again.
- Flow is slow or absent: click the paw and say the line (speech-to-text), or type it in Nani's line box and press Enter.
- A Flow paste went somewhere else: click Nani's line box, then dictate again.
- A reminder didn't fire: Alt+F.
- Start over: Alt+R. This resets the chat too.

## How it behaves

- Tap to talk: one tap starts listening ("Listening… tap to send"), the next tap sends. It sends by itself after 15 s. A tap while Nani speaks stops her.
- If Nani is slow (no first sentence after 2.5 s), soft music plays under the thinking scene and fades the moment she speaks. After 8 s she asks him to say it again.
- Reminders run on the real clock: "now" fires within about 2 s of Routine's reply, and the jobs board counts down to the next one.
- Tap any file chip (or an agent's name in the chat) for that agent's profile; tap 📈 for Aarav's progress report.

## Without keys (the Docker run)

`docker compose up` with no `.env`, then http://localhost:3000. Every page renders from the seed in memory, and the voice, brain and database features say "key not set". The live path above needs the keys, so judges walk it on the production URL.

## DEMO v2 (TN-03): the learner moment and the Wispr Flow payoff

The story leads with Wispr Flow, but the demo still walks a live Nani session first (agreed story 1, 30 Nov). The full script, with what to say and what can go wrong, is `docs/learner/DEMO-v2.md`.

1. **Steps 1 to 16 as above,** through Flow, on `/stage?shadow=1`. The 15-step gate stays as it is; the new steps are reported, not gated.
2. **The learner moment (17 to 19).** Aarav says "Nani, mun!"; Flow writes "Moon"; Learner Mode checks the audio and the wall shows a Moon word card, two stars, "close" (never "wrong"). On his next line Nani says "Mooon! Mere saath bolo: Moon!"; when he says it clearly, three stars and praise by name. On production the cloud judge answers; on the stage Mac with `pnpm dev` and `uv run scripts/learner/serve.py`, the on-device judge does (the video).
3. **The payoff, `/wispr-flow`:** the snap rate, Kid Bench, the Kid Learner Model and its hypotheses, the Learner Judge against the paper's 86%, Kid Guard, the replay at scale, the live strip with the Moon check, what Flow can ship, and the credit line.
