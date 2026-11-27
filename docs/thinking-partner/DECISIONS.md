# Decisions

<!-- One line of context, the decision, and the source when it rests on a fact. Newest last. -->

| # | Date | Decision | Why / source |
| --- | --- | --- | --- |
| 1 | 28 Nov 2026 | Kickoff ran in a Claude Code desktop session by following the kit's kickoff steps by hand. Name Tutor Nani Bharat, repo `Zugzwang-world/tutor-nani-bharat`, folder `~/code/tutor-nani-bharat`. | Founder, at kickoff. |
| 2 | 28 Nov 2026 | Tempo: marathon (BRIEF Decided 1). | Founder, at kickoff; carry-in kit notes. |
| 3 | 28 Nov 2026 | Kit modules: deck-template and video only (BRIEF Decided 2). The rules mandate no slide template; the founder picked deck-template for the PDF build. Both modules need no keys, so `.env.example` lists none yet. | Founder, at kickoff; modules' `module.json`. |
| 4 | 28 Nov 2026 | Repo public from the start with an MIT license (BRIEF Decided 3). `LICENSE` names the GitHub owner, Zugzwang-world, as the copyright holder. | Founder, at kickoff; rules (CHECKLIST 6). |
| 5 | 28 Nov 2026 | No Vercel or Supabase project at kickoff: the Step 0 run creates the Vercel project and reuses the existing database through environment variables. | Founder, at kickoff; carry-in sections 3 and 10. |
| 6 | 28 Nov 2026 | The expert agent (`.claude/agents/expert.md`) owns the low-latency voice tutoring loop for children: Wispr Flow text or speech in, Nani's streamed voice and wall cues out; latency, the voice path and wall sync. | Founder, at kickoff; carry-in kit notes. |
| 7 | 28 Nov 2026 | This repo's git email is the GitHub no-reply address (local `user.email`); both kickoff commits carry it and are signed. | Founder, at kickoff. |
| 8 | 28 Nov 2026 | The repo was built locally first and pushed public only after the license, the kit link and a key-pattern scan were in, instead of the script's create-and-push in one step. | So the first public state already had the license and had been scanned. |
| 9 | 28 Nov 2026 | The module scripts' header comments no longer name the earlier project they were generalised from (five one-line edits in `scripts/deck/` and `scripts/video/`). | The founder's rule: the repo stands on its own (carry-in section 3). |
| 10 | 28 Nov 2026 | The kit loads in this repo's Desktop sessions through `.claude/skills/kit`, a committed symlink to the kit's `plugins/kit`, so every lane worktree has it. It loads only once this folder has its own trust record, which the founder writes with one approved command in the Terminal panel; an agent never writes it. | Kit decision 45 and its lesson of 26 Nov 2026. |
| 11 | 28 Nov 2026 | The Step 0 brief sits in `private/` (gitignored) and is never committed or quoted in the repo. The carry-in, which holds the event rules, is verbatim in RESEARCH.md and a copy is in `inbox/`. | Founder, at kickoff. |
| 12 | 28 Nov 2026 | `docs/submission.md` stays as the template: the form's fields carry no character limits, so they are one CHECKLIST row (24) instead of headings. | Kit intake rule: headings only for fields with limits. |
| 13 | 28 Nov 2026 | The state on the submission form is **Maharashtra**. Closes OPEN 8. | Founder, at the start of the Step 0 run. |
