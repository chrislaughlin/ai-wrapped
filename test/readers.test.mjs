import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import test from "node:test"
import { finalizeStats } from "../shared/wrapped.mjs"
import { readClaude } from "../skill/readers/claude.mjs"
import { readCodex } from "../skill/readers/codex.mjs"
import { readCursor } from "../skill/readers/cursor.mjs"
import { readOpenCode } from "../skill/readers/opencode.mjs"

const secret = "SECRET PROMPT SHOULD NOT LEAK"

test("opencode counts sessions, skills, and tokens, and drops prompt text", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wrapped-oc-"))
  const dbPath = path.join(dir, "opencode.db")
  const db = new DatabaseSync(dbPath)
  db.exec(`
    CREATE TABLE session (
      id text primary key, directory text, time_created integer, model text,
      tokens_input integer, tokens_output integer, summary_additions integer, summary_deletions integer
    );
    CREATE TABLE part (id text primary key, session_id text, data text);
    CREATE TABLE credential (id text primary key, value text);
  `)
  const inYear = new Date(2026, 4, 2, 15, 0).getTime()
  const outYear = new Date(2024, 1, 2, 15, 0).getTime()
  db.prepare("INSERT INTO session VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
    "s1", "/Users/someone/receipt-printer", inYear, JSON.stringify({ id: "qwen3.6", providerID: "ollama" }),
    0, 0, 12, 3,
  )
  db.prepare("INSERT INTO session VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
    "s-old", "/tmp/old", outYear, "old", 99, 99, 50, 50,
  )
  db.prepare("INSERT INTO part VALUES (?, ?, ?)").run("p1", "s1", JSON.stringify({
    type: "tool", tool: "skill", state: { input: { name: "author-tests", prompt: secret } },
  }))
  db.prepare("INSERT INTO part VALUES (?, ?, ?)").run("p2", "s1", JSON.stringify({
    type: "text", text: secret,
  }))
  db.prepare("INSERT INTO part VALUES (?, ?, ?)").run("p3", "s1", JSON.stringify({
    type: "step-finish", tokens: { input: 40, output: 8 },
  }))
  db.prepare("INSERT INTO part VALUES (?, ?, ?)").run("p4", "s-old", JSON.stringify({
    type: "tool", tool: "leak-tool",
  }))
  db.prepare("INSERT INTO credential VALUES (?, ?)").run("c", secret)
  db.close()

  const events = readOpenCode(dbPath, 2026)
  const payload = finalizeStats(events, 2026)
  const encoded = JSON.stringify(payload)
  assert.equal(payload.sessions, 1)
  assert.equal(payload.models[0].name, "qwen3.6")
  assert.equal(payload.projects[0].name, "receipt-printer")
  assert.equal(payload.skills[0].name, "author-tests")
  assert.equal(payload.tools[0].name, "skill")
  assert.equal(payload.tokensIn, 40)
  assert.equal(payload.linesAdded, 12)
  assert.equal(encoded.includes(secret), false)
  assert.equal(encoded.includes("leak-tool"), false)
})

test("codex uses the last token total and reads zstd rollouts", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wrapped-codex-"))
  const sessions = path.join(dir, "sessions", "2026", "04")
  fs.mkdirSync(sessions, { recursive: true })
  const fixtureDir = path.join(import.meta.dirname, "fixtures")
  fs.copyFileSync(path.join(fixtureDir, "rollout.jsonl"), path.join(sessions, "plain.jsonl"))
  fs.copyFileSync(path.join(fixtureDir, "rollout.jsonl.zst"), path.join(sessions, "packed.jsonl.zst"))

  const events = readCodex(dir, 2026)
  const payload = finalizeStats(events, 2026)
  assert.equal(payload.sessions, 2)
  assert.equal(payload.tokensIn, 60)
  assert.equal(payload.tokensOut, 14)
  assert.equal(payload.models[0].name, "gpt-5.1")
  assert.equal(payload.projects[0].name, "movie-score")
  assert.equal(payload.skills[0].name, "grill-me")
  assert.equal(JSON.stringify(payload).includes(secret), false)
})

test("cursor streams bubbles for tool counts and drops transcript text", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wrapped-cursor-"))
  const statePath = path.join(dir, "state.vscdb")
  const trackingPath = path.join(dir, "tracking.db")
  const state = new DatabaseSync(statePath)
  state.exec("CREATE TABLE cursorDiskKV (key TEXT, value TEXT)")
  const createdAt = new Date(2026, 6, 4, 21, 15).getTime()
  state.prepare("INSERT INTO cursorDiskKV VALUES (?, ?)").run("composerData:c1", JSON.stringify({
    composerId: "c1",
    createdAt,
    unifiedMode: "agent",
    modelConfig: { modelName: "composer-2" },
    totalLinesAdded: 20,
    totalLinesRemoved: 4,
    text: secret,
  }))
  state.prepare("INSERT INTO cursorDiskKV VALUES (?, ?)").run("composerData:old", JSON.stringify({
    composerId: "old",
    createdAt: new Date(2023, 1, 1).getTime(),
    modelConfig: { modelName: "ancient" },
    text: secret,
  }))
  state.prepare("INSERT INTO cursorDiskKV VALUES (?, ?)").run("bubbleId:c1:b1", JSON.stringify({
    type: 1,
    text: secret,
  }))
  state.prepare("INSERT INTO cursorDiskKV VALUES (?, ?)").run("bubbleId:c1:b2", JSON.stringify({
    type: 2,
    text: secret,
    toolFormerData: { name: "read_file_v2", rawArgs: JSON.stringify({ path: `/tmp/${secret}` }) },
  }))
  state.prepare("INSERT INTO cursorDiskKV VALUES (?, ?)").run("bubbleId:c1:b3", JSON.stringify({
    type: 2,
    toolFormerData: { name: "skill", rawArgs: JSON.stringify({ name: "review-security", prompt: secret }) },
  }))
  state.prepare("INSERT INTO cursorDiskKV VALUES (?, ?)").run("bubbleId:old:b1", JSON.stringify({
    toolFormerData: { name: "leak-tool", rawArgs: secret },
  }))
  state.prepare("INSERT INTO cursorDiskKV VALUES (?, ?)").run("mcpOAuth.secret", secret)
  state.close()

  const tracking = new DatabaseSync(trackingPath)
  tracking.exec("CREATE TABLE ai_code_hashes (fileExtension TEXT, timestamp INTEGER, createdAt INTEGER)")
  tracking.prepare("INSERT INTO ai_code_hashes VALUES (?, ?, ?)").run(".tsx", createdAt, createdAt)
  tracking.prepare("INSERT INTO ai_code_hashes VALUES (?, ?, ?)").run(".py", new Date(2020, 1, 1).getTime(), 0)
  tracking.close()

  const events = readCursor({ statePath, trackingPath }, 2026)
  const payload = finalizeStats(events, 2026)
  const encoded = JSON.stringify(payload)
  assert.equal(payload.sessions, 1)
  assert.equal(payload.models[0].name, "composer-2")
  assert.equal(payload.linesAdded, 20)
  assert.equal(payload.linesRemoved, 4)
  assert.equal(payload.skills[0].name, "review-security")
  assert.ok(payload.tools.some((tool) => tool.name === "read_file_v2"))
  assert.equal(payload.extensions[0].name, "tsx")
  assert.equal(encoded.includes(secret), false)
  assert.equal(encoded.includes("leak-tool"), false)
  assert.equal(encoded.includes("ancient"), false)
})

test("claude adapter reads tool uses and ignores an empty directory", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wrapped-claude-"))
  assert.deepEqual(readClaude(dir, 2026), [])
  const project = path.join(dir, "receipt-printer")
  fs.mkdirSync(project)
  fs.writeFileSync(path.join(project, "session.jsonl"), [
    JSON.stringify({ type: "user", timestamp: new Date(2026, 2, 3, 8, 0).toISOString(), message: { role: "user", content: secret } }),
    JSON.stringify({
      type: "assistant",
      timestamp: new Date(2026, 2, 3, 8, 1).toISOString(),
      message: { role: "assistant", content: [{ type: "text", text: secret }, { type: "tool_use", name: "Skill", input: { name: "shape-work", prompt: secret } }] },
    }),
  ].join("\n"))
  fs.writeFileSync(path.join(project, "old.jsonl"), JSON.stringify({
    type: "assistant",
    timestamp: "2022-01-01T00:00:00.000Z",
    message: { content: [{ type: "tool_use", name: "leak-tool", input: {} }] },
  }))
  const payload = finalizeStats(readClaude(dir, 2026), 2026)
  assert.equal(payload.sessions, 1)
  assert.equal(payload.projects[0].name, "receipt-printer")
  assert.equal(payload.skills[0].name, "shape-work")
  assert.equal(JSON.stringify(payload).includes(secret), false)
  assert.equal(JSON.stringify(payload).includes("leak-tool"), false)
})

test("a missing cursor schema returns an empty section", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wrapped-empty-"))
  const statePath = path.join(dir, "state.vscdb")
  const db = new DatabaseSync(statePath)
  db.exec("CREATE TABLE cursorDiskKV (key TEXT, value TEXT)")
  db.close()
  assert.deepEqual(readCursor({ statePath, trackingPath: path.join(dir, "nope.db") }, 2026), [])
})
