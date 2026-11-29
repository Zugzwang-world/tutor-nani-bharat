# Suggestions for Wispr

From a team that used Wispr Flow as the hearing layer of a tutor for children aged 5 to 8 (Tutor Nani Bharat, Build for Bharat Round 2). Written on 29 Nov 2026.

How to read the labels:

- **Docs show:** a Wispr help or API page says it. The page is named.
- **Tested:** this run's own test showed it. Nothing is in this class yet: the founder's voice test (`docs/spec/flow-settings.md`) has not run when this was written. It adds rows here.
- **Untested:** a guess from the product's shape. Treat it as a question, not a finding.

These are suggestions for using and shaping Flow. They are not a request to train Wispr's model on children's voices.

## 1. A learner mode that never snaps a child's word to the right one

A tutor must hear what a child said, not what he meant. If a child says "mun" for "moon", the teacher needs "mun", so she can say "Moon!" back for him to repeat.

- **Docs show:** Auto Cleanup has a None level that "pastes exactly what you said, including mistakes". The Dictionary takes words, and `misspelling,correction` pairs.
- **Docs do not say:** whether recognition itself leans toward a Dictionary word, or whether None also turns off Backtrack.
- **Ask:** a documented verbatim mode. No Dictionary pull toward words, no self-correction, no filler removal, for a named profile. We would turn it on for the child's profile only.
- **Status:** untested. Our precaution until then: the Nani persona never praises how a word sounded, and the export can leave the English bridge words out of the Dictionary (`node scripts/wispr/export.mjs --hindi-only`).

## 2. Push-to-talk made for children

- **Docs show:** a push-to-talk binding; Caps Lock or a mouse button works alone; hands-free cancels if the key is pressed a second time within half a second; shortcuts are ignored while Flow is processing; no audio means nothing is pasted.
- **Docs do not say:** anything about children's or accented speech. We found no study of speech recognition on Indian children aged 5 to 8.
- **Ask:** a mode for small hands. No cancel window. A short buffer before the key press, so the first syllable is not lost when a child starts talking as he presses. A clear on-screen sign that Flow is listening. A longer silence allowance.
- **Status:** untested. The voice test with Aarav's lines and then the real-child sessions (`docs/users/`) are where this would show.

## 3. Hinglish with one-word English lines

Children say "Chand!" and "M!" and "Moon!". Hindi mixed with English, in one or two words at a time.

- **Docs show:** Hinglish is its own language, picked by hand, writes Hindi in Roman letters and formats English normally. Flow hears one language per dictation, not per word. Auto-detect never gives Hinglish.
- **Docs do not say:** how very short lines come out.
- **Ask:** say how short mixed lines are handled, and let a profile prefer Hinglish for them. A test set of Hindi-English words from Indian homes would help.
- **Status:** untested until the voice test. It is OPEN 25.

## 4. Paste events in browsers

- **Docs show:** Flow pastes the whole dictation through the clipboard into the field that has the cursor, in one paste, and restores the clipboard after.
- **Docs do not say:** what a web page sees. Whether Chrome fires a `paste` event, an `input` event with `insertFromPaste`, or nothing at all.
- **Ask:** document it, per browser. Our page reads `inputType`, then falls back to a short value poll, because we cannot count on a `paste` event.
- **Also useful:** a way for a web page to say "this field takes a dictation and sends it", or a small browser hook with a "dictation landed" event.
- **Status:** untested. The `?flowlog` panel records the `inputType` of every insertion, so the voice test gives the answer.

## 5. An API with a dictionary per turn, open to small teams

- **Docs show:** the REST API takes `context` with `dictionary_context`, `textbox_contents` and `app`, per request. There is a WebSocket for streaming and a client-key endpoint for lower latency. Access is exclusive: the organisation must be approved first (enterprise@wisprflow.ai). Billing is per token, with no published rates and no caps in the dashboard.
- **Docs do not say:** how a browser gets a client key, how long it lives, or what `language: ["hi","en"]` does. The REST page and the OpenAPI file also disagree on where `language` sits.
- **Ask:** a way for hackathon teams and students to get a key. A documented browser flow for client keys.
- **Our use if we had it:** each turn would send today's bridge words and the child's name in `dictionary_context`, and Nani would hear him without a desktop app. That adapter is a Round 3 idea. It is not built or tested here.
- **Status:** docs show the shape; our use is untested.

## 6. MCP for family notes

- **Docs show:** an official remote MCP server. It is read-only. It gives Notetaker meetings, summaries, transcripts and attendees, and calendar events. It needs Notetaker and MCP access on Mac or Windows. It cannot read dictation history.
- **Ask:** the same kind of read access to a person's own dictated notes, if they choose it, so a family assistant could read what a parent dictated about the child.
- **Our use if we had it:** the Memory agent would read the parents' notes and fold them into Aarav's brain file. A Round 3 idea. Untested.
- **Status:** the MCP page is in Docs show; the family-notes use is untested.

## 7. Bulk import on phones

- **Docs show:** bulk import of the Dictionary and Snippets is desktop only.
- **Ask:** import on iOS and Android, or say that a desktop import reaches the phones through the account.
- **Status:** the first is in the docs; whether the account carries it across is untested. Parents dictate on phones, so it matters to us.

## 8. Shareable Dictionary packs

- **Ask:** let a Dictionary be shared as a pack, so the kid words of Indian homes (Hindi words in Roman letters, family names) could be one import for every family. We give ours as `docs/wispr/dictionary.csv`, written from `content/kid-words.json`.
- **Status:** untested. It is a product idea, not a finding.

## Command Mode

One line. Command Mode (edit or draft text by voice, off by default, Mac and Windows) is not built into this product. A parent might one day say "make this gentler" in the chat, and we did not try it.
