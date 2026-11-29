# Flow settings sheet

How to set up Wispr Flow so it carries Aarav's voice into Nani's line box, and so Mumma and Papa can dictate into the group chat. This closes OPEN 26.

**Applied on 30 Nov 2026, about 02:15 IST,** by the Coordinator with computer use, at the founder's request (DECISIONS 47, 80): Hinglish with auto-detect off, Auto Cleanup None, the Dictionary and the snippets imported, and "Improve the model for everyone" turned off. **Not yet done: Caps Lock.** The computer-use tool cannot press Caps Lock, and a synthetic key event did not register in Flow's recorder, so the founder binds it by hand: Settings, General, Shortcuts, Change, the + next to Hands-free mode, then press Caps Lock. The old values are in the "Was" column below. Facts below were read from Wispr's own help pages on 29 Nov 2026; where a page was not opened, the line says so.

Two files go with it, written by `node scripts/wispr/export.mjs` from `content/`: [`docs/wispr/dictionary.csv`](../wispr/dictionary.csv) and [`docs/wispr/snippets.json`](../wispr/snippets.json).

## Before you change anything

Flow's settings belong to one account, and the founder also dictates his own work to Claude Code through it. So:

1. Write down today's value of each setting below (language, cleanup, shortcuts) in the "Was" column of the table at the end. That is the way back.
2. The Dictionary is for the whole account. Every row in `dictionary.csv` will also act on his own dictation. The export keeps variant rows to non-English spellings (see `neverVariant` in `content/kid-words.json`) so this stays harmless. Delete the rows after the sessions if you like.
3. Do this on the stage Mac, in the Flow desktop app.

## The stage Mac (Aarav's ears)

### 1. Language: Hinglish, by hand

Hinglish writes Hindi in Roman letters and spells English normally. Flow never picks it by itself.

- Settings, General (or the Languages entry), click Change next to Languages.
- Turn Auto-detect off.
- Pick Hinglish (searching "hinglish" or "hindi" finds it). Choosing it replaces an earlier Hindi choice.
- Click Save, then close the window. The change applies only after Save.

Flow hears one language per dictation, not per word. A mixed line is "less reliable" by Wispr's own words. (Source: docs.wisprflow.ai, "Use Flow with multiple languages", read 29 Nov 2026.)

Untested: how Hinglish spells one-word English lines like "M!" and "Moon". The voice test below finds out.

### 2. Auto Cleanup: None

None "pastes exactly what you said, including mistakes". The default is Light, which drops fillers and cleans grammar. We want none of that for a child.

- In Flow, open Personalization, then Style.
- Choose None on the tab labelled beta.

Wispr's page does not say whether Backtrack (self-corrections) still works with None. The voice test shows it if a child says "no, I mean...". (Source: "How do I use smart formatting and Backtrack", read 29 Nov.)

Nani never praises how Aarav said a word (DECISIONS 34), because Flow gives her text, not his sound.

### 3. The child's key: Caps Lock first, then a mouse side button

Flow lets you bind a key to hands-free mode (press to start, press to stop) or to push-to-talk (hold to talk). Each action takes up to four bindings. Keep Flow's default hands-free key as one of them so the founder's own dictation keeps working.

First choice, **Caps Lock alone**. Wispr says Caps Lock alone is accepted for Push to talk or Hands-free, and that it "starts dictation instead of turning on all caps". So typed lines should not arrive in capitals. The test confirms it (OPEN 24).

Second choice, **a spare mouse button**: Middle Click, Mouse 4 or Mouse 5 work alone. A mouse binding saves on press. The page tells Chrome not to treat those buttons as Back or Forward.

One thing can block it: another app's Secure Keyboard Entry (a password manager, for example) can stop key-based shortcuts, while modifier-only holds like Fn keep working. If Caps Lock does nothing, quit and reopen that app, or use the mouse button. A USB foot pedal or macro pad that sends Caps Lock or a mouse button should work; that is untested.

The shortcuts are in Flow's settings under Shortcuts. The article read did not name the menu, so look for that word. (Source: "Supported and unsupported keyboard shortcuts", read 29 Nov.)

### 4. Hands-free or push-to-talk: the founder picks in the voice test

The page works with both. Pick the one that feels right for a small child.

| | Hands-free | Push-to-talk |
|---|---|---|
| The child | Presses the key, speaks, presses it again | Holds the key, speaks, lets go |
| Easy to get wrong | Forgetting the second press leaves the mic open while Nani talks | Letting go too early cuts the line |
| Flow's rules | A second press within half a second of starting cancels. No audio heard: nothing is pasted. Shortcuts are ignored while Flow is processing. Stops at 20 minutes | Held-key binding; no cancel window |

If the mic stays open while Nani talks, Flow hears her through the speakers. The page drops a paste that mostly repeats what Nani just said, and logs it as an echo. Turning Nani's volume down a little also helps.

### 5. Import the two files

Bulk import is desktop only.

- Dictionary: import `docs/wispr/dictionary.csv`. It has no header row. Most rows are one word, a few are `variant,Correct` pairs for Roman spellings. <!--n:DICTIONARY_ROWS-->85<!--/n--> rows, well under Flow's 1,000-row and 3 MB limits. A plain row may pull Flow toward its word, and the Dictionary also serves the founder's own dictation: if `aam` ever turns an English "am" into "aam" in his work, delete that row.
- Snippets: import `docs/wispr/snippets.json`. <!--n:SNIPPET_COUNT-->14<!--/n--> snippets, each the full idea-bubble line, each said by a cue that starts with the word "note", for example "note water reminder". The cue starts with "note" because a child does not say it, and a bare cue like "cars" would paste a parent's whole line into Nani's box.
- The menu path for the import button was not read. Look in the Dictionary and Snippets screens.

If the voice test shows Flow turning a mispronounced word into one of the English bridge words (Moon, Mango and so on), rebuild the Dictionary without them: run `node scripts/wispr/export.mjs --hindi-only`, then import the new `dictionary.csv`. Wispr does not say whether Dictionary rows pull recognition toward a word, so this is a precaution.

(Source: "Bulk import of dictionary and snippets", read 29 Nov.)

### 6. "Press enter": off

Flow can press Enter after a paste when the speaker ends with "press enter". It is experimental, needs a paid plan and is off by default (Settings, Experimental). Leave it off on the stage Mac (DECISIONS 33): the page sends the line by itself, and a five-year-old will not say a trigger phrase. A parent's own laptop may turn it on; the chat never sends twice. (Source: Wispr help excerpt; the hands-free article was not re-read for this line.)

### 7. Command Mode: off

Command Mode edits or drafts text from a spoken instruction. It is off by default (Settings, Experimental, Mac and Windows). Its default key is Fn plus Ctrl, so it does not clash with Caps Lock. This build does not use it.

### 8. Other things on the Mac

- Flow needs the Accessibility permission on a Mac to paste. It is already installed on this Mac.
- Pro through the hackathon's free month runs to about 29 Dec (DECISIONS 38). The free plan has a weekly word cap, and Wispr's pages disagree on the number.
- Use Chrome, full screen, as in DEMO.md. Flow pastes into whichever box has the cursor. The page keeps the cursor in Nani's line box.

## Phones (Mumma and Papa)

Parents dictate into the group chat at https://tutor-nani-bharat.vercel.app/ . Two ways to send: dictate and wait for the short "Sending..." countdown, or press Enter. A tap during the countdown keeps the message for editing. (The countdown ships with the parents' dictation work; until it is merged, dictate, then tap send.)

**Android (Flow Bubble)**

1. Install Flow and allow the Flow Bubble.
2. Open the chat in Chrome and tap the message box so the keyboard shows. The bubble needs a focused text field and a visible keyboard.
3. Tap the bubble, speak, tap Done (the checkmark) to put the words in the box.
4. Flow warns at 3:59 and stops at 4:59 and transcribes what it has.

The bubble does not appear in password, phone-number or numeric fields.

**iPhone (Flow keyboard)**

1. Add the Flow keyboard in iOS settings and allow full access if it asks.
2. Open the chat in Safari or Chrome and tap the message box.
3. Switch to the Flow keyboard, tap the microphone, speak, tap the checkmark.
4. Tap X to cancel. A keyboard session stops by itself after 5 minutes. If processing stalls for 60 seconds, Flow saves the recording to History, where Retry is.

Language on a phone: on iOS, Settings, Set language, tap Hinglish (each tap saves). On Android, Add more, pick Hinglish, tap Save; Done alone does not keep it. The parents write mostly English, so English is fine too.

Bulk import is desktop only. Whether the imported Dictionary reaches the phones through the account is untested.

(Source: "Use Flow hands-free", read 29 Nov.)

## The founder's voice test

One sitting, about 15 minutes. It answers OPEN 22, 24 and 25 and the four unknowns: does Chrome see Flow's paste, how Hinglish spells one-word lines, which key works, and whether a child's voice carries.

**Set up**

1. On the stage Mac, in Chrome, open `https://tutor-nani-bharat.vercel.app/stage?flowlog`. The log panel lists every insertion and every send.
2. Alt+P (Option+P), Reset, wait for "Ready". Tap once to allow sound.
3. Click into Nani's line box. Check the Flow badge by it says ready.

**Aarav's lines.** Press the key, say the line like Aarav would, press the key (or release it). Let Nani answer before the next one. The lines are the stage script's, from DEMO.md. Say "Hello Nani!" first, as in the script.

| Step | Say | Notes for the log |
|---|---|---|
| 1 | Hello Nani! | does it send by itself; first line after the Reset |
| 2 | Nani, raat ko Papa aayenge! | Hindi spellings: raat, aayenge |
| 3 | Chand! | one Hindi word; "Chand" or "Chaand" |
| 4 | M! | one letter; how Hinglish writes it |
| 5 | Lion kaise roar karta hai? | then the roar goes through the paw, not Flow: tap the paw, roar, tap again |
| 7 | Pee liya abhi! | "pee" (could come out as the letter P), "liya", "abhi" |
| 10 | Nani, ginti karein! | "ginti", "karein" |
| 12 | Nani, ab kya khelenge? | "khelenge" |
| 13 | Mumma ko roar sunana hai! | then "Haan!" |
| 16 | Bye Nani! | Nani says goodbye and the session closes |

That is every line Aarav speaks in the 15-step script, plus the goodbye. Steps 6, 8, 9, 11, 14 and 15 are the parents' taps, so Flow is not used.

Also try, once each: "Moon" as one word; a mispronounced word on purpose ("moon" said as "mun"); a line with "um" in it. Flow with cleanup None should keep them. This shows whether Flow snaps a word to the right one.

**Two parents' lines**

1. Click into the chat's message box on the right half.
2. Dictate Mumma's line (step 6): "Remind him to drink water now, and then every 2 hours."
3. Dictate Papa's line (step 11): "I'm bringing mangoes for him tonight."
4. Once, say the snippet cue instead: "note mangoes". The full line should appear.

**What to watch**

- Does the line send without a click or an Enter? How long after the paste?
- In the panel, what was the `inputType` of Flow's insertion (`insertFromPaste` or something else), and did it count as a dictation?
- Did the page see the key (a `flowKey` row)? Caps Lock first. Then try a mouse side button. Hands-free first, then push-to-talk.
- Did Nani's own voice get picked up (an echo row)?
- Did Flow spell the words as in `kid-words.json`? New spellings go back into the list.
- Did anything arrive in capitals?

**After the test**

Say "read the Flow log". Claude Code then reads `window.__nani.log` from the open tab (the panel shows the same list), and writes the results into `docs/SELFTEST.md`, `docs/LOOKUPS.md` and OPEN 22, 24 and 25. Tell it which key and which mode you picked.

**If it does not work.** If Flow cannot carry Aarav's Hinglish, the paw (speech-to-text) carries the child, and Flow stays with the parents' dictation and the build story (DECISIONS 45). Nothing else changes.

## The settings at a glance

| Setting | Stage Mac value | Was (before 30 Nov) | Now |
|---|---|---|---|
| Languages | Hinglish, auto-detect off | Auto-detect on, all 99 languages | Hinglish only, auto-detect off |
| Auto Cleanup | None | Light | None |
| Hands-free key | Caps Lock alone, then a mouse side button, plus the default | Double-tap fn; fn+Space | Unchanged: Caps Lock still to bind by hand (see the top) |
| Push-to-talk key | same key, if push-to-talk is chosen | Hold fn | Unchanged |
| Dictionary | `docs/wispr/dictionary.csv` imported | 3 entries (Flow's starter entries and one personal) | 85 rows imported, 88 in all |
| Snippets | `docs/wispr/snippets.json` imported | 3 starter snippets | 14 imported, 17 in all |
| Press enter | off | Off (no shortcut) | Off |
| Command Mode | off | Off (shortcut fn+Ctrl) | Off |
| Improve the model for everyone (Data and Privacy) | off before any child's session | On | Off |
| Dictation cloud storage, Context awareness, Show your public information | not in the sheet | On | Unchanged (on) |
| Plan | Pro (hackathon month, to about 29 Dec) | Pro | Pro (Flow updated itself from 1.6.1631 to 1.6.1655 meanwhile) |
