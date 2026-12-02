---
name: ai-wrapped
description: Build a shareable AI Wrapped from this machine's local OpenCode, Codex, Cursor, Grok Build, and Claude Code sessions. Use when the user wants their year in agents, a wrapped link, or a recap of sessions, models, skills, and tools.
---

# AI Wrapped

Build a year-in-review link from local session stores. The script counts. You write three lines of voice. The page renders the link. Prompt text, file contents, and secrets never go in the file or the URL.

The aggregator is `aggregate.mjs` in this skill directory. It needs Node 22 or newer. Do not tally sessions yourself, and do not open `auth.json`, credential databases, OAuth tokens, or `.env` files.

## Steps

1. Run the aggregator for the calendar year the user asked for. Omit `--year` to use the current year. Run it from this skill directory:

```bash
node aggregate.mjs --year 2026
```

This writes `wrapped.json` here. If a harness store is missing or its schema has moved, that harness is skipped and the others still count.

2. Open `wrapped.json`. Edit only these three strings. Leave every number and list alone.

- `voice.title` — at most 40 characters. A name for their year.
- `voice.roast` — at most 140 characters. One sentence, specific to the numbers in the file.
- `voice.badge` — at most 24 characters. A short label for the closing poster.

Write from the stats in the file. Do not read transcripts to invent the lines. If a list is missing, it was empty. Do not print prompt text, paths, or secrets in the voice lines.

3. Encode and show the URL:

```bash
node aggregate.mjs encode
```

`BASE_URL` comes from `config.json` (`baseUrl`), then `WRAPPED_BASE_URL`, then `--base-url`. Give the printed URL to the user. It looks like `https://ai-wrapped-psi.vercel.app/results#...`. The hash is the whole Wrapped. The host only receives `/results`.

## What the counts include

- OpenCode sessions, models, tokens, tools, skill names, project basenames, and line counts.
- Codex rollouts, including zstd files: model, tokens, tool names, skill names, and the working-directory basename.
- Cursor composer sessions (model, mode, line counts) plus tool and skill names counted from bubble transcripts. Transcript text is discarded while reading.
- Grok Build agent sessions in `~/.grok/agent-host-daemon` and `~/.grok/agent-host-daemon-*`: project basename, tool names, and skill names. Transcript text is discarded while reading.
- Cursor agent sessions still stored in `~/.cursor-agents` and `~/.cursor-agents-*`, for installs that have not moved to Grok Build. A session already counted from Cursor's composer database stays on the Cursor harness.
- Claude Code `~/.claude/projects` transcripts when they exist.
- File extensions from Cursor's code-tracking database.
- Session size, when the store has it. `sessionSize` is omitted when none of these were measurable.
  - `duration` is the span from the first timestamp to the last, in milliseconds (`median`, `mean`, `max`). OpenCode uses `time_updated`. Codex uses event timestamps. Cursor uses bubble timestamps. Grok Build uses `updatedAtMs`. Claude uses message timestamps. A single timestamp is not a length.
  - `tokens` is the per-session total of input plus output (`median`, `mean`, `max`) for sessions that reported usage. Context-window snapshots are not counted.
  - `words` counts words in human prompt text. The text is discarded after counting.
  - `prompts` counts human turns that contain text. `total` is the year, and `median`, `mean`, and `max` are per session. `buckets` is four counts: 0–1, 2–3, 4–8, and 9+ prompts. Tool results, developer messages, and subagent transcripts are not human prompts.

Gemini and Copilot are out of scope.
