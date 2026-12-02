import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import test from "node:test"
import { finalizeStats } from "../shared/wrapped.mjs"
import { agentHostRoots, readAgentHost, readAgentHosts } from "../skill/readers/agent-host.mjs"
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
      id text primary key, directory text, time_created integer, time_updated integer, model text,
      tokens_input integer, tokens_output integer, summary_additions integer, summary_deletions integer
    );
    CREATE TABLE message (id text primary key, session_id text, data text);
    CREATE TABLE part (id text primary key, message_id text, session_id text, data text);
    CREATE TABLE credential (id text primary key, value text);
  `)
  const inYear = new Date(2026, 4, 2, 15, 0).getTime()
  const outYear = new Date(2024, 1, 2, 15, 0).getTime()
  db.prepare("INSERT INTO session VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
    "s1", "/Users/someone/receipt-printer", inYear, inYear + 30 * 60 * 1000, JSON.stringify({ id: "qwen3.6", providerID: "ollama" }),
    0, 0, 12, 3,
  )
  db.prepare("INSERT INTO session VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
    "s-old", "/tmp/old", outYear, outYear + 1000, "old", 99, 99, 50, 50,
  )
  db.prepare("INSERT INTO message VALUES (?, ?, ?)").run("m1", "s1", JSON.stringify({ role: "user" }))
  db.prepare("INSERT INTO message VALUES (?, ?, ?)").run("m-old", "s-old", JSON.stringify({ role: "user", text: secret }))
  db.prepare("INSERT INTO part VALUES (?, ?, ?, ?)").run("p1", "m1", "s1", JSON.stringify({
    type: "tool", tool: "skill", state: { input: { name: "author-tests", prompt: secret } },
  }))
  db.prepare("INSERT INTO part VALUES (?, ?, ?, ?)").run("p2", "m1", "s1", JSON.stringify({
    type: "text", text: secret,
  }))
  db.prepare("INSERT INTO part VALUES (?, ?, ?, ?)").run("p3", "m1", "s1", JSON.stringify({
    type: "step-finish", tokens: { input: 40, output: 8 },
  }))
  db.prepare("INSERT INTO part VALUES (?, ?, ?, ?)").run("p4", "m-old", "s-old", JSON.stringify({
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
  assert.equal(payload.sessionSize.duration.median, 30 * 60 * 1000)
  assert.equal(payload.sessionSize.prompts.total, 1)
  assert.equal(payload.sessionSize.words.total, 5)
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

test("codex counts human prompts and the rollout span", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wrapped-codex-span-"))
  const sessions = path.join(dir, "sessions", "2026", "05")
  fs.mkdirSync(sessions, { recursive: true })
  const start = "2026-05-02T10:00:00.000Z"
  const end = "2026-05-02T10:12:00.000Z"
  fs.writeFileSync(path.join(sessions, "one.jsonl"), [
    JSON.stringify({ type: "session_meta", timestamp: start, payload: { timestamp: start, cwd: "/work/movie-score" } }),
    JSON.stringify({ type: "response_item", timestamp: start, payload: { type: "message", role: "developer", content: [{ type: "input_text", text: secret }] } }),
    JSON.stringify({ type: "response_item", timestamp: start, payload: { type: "message", role: "user", content: [{ type: "input_text", text: "fix the bridge" }] } }),
    JSON.stringify({ type: "response_item", timestamp: end, payload: { type: "message", role: "user", content: [{ type: "input_text", text: "again" }] } }),
  ].join("\n"))
  const payload = finalizeStats(readCodex(dir, 2026), 2026)
  assert.equal(payload.sessions, 1)
  assert.equal(payload.sessionSize.prompts.total, 2)
  assert.equal(payload.sessionSize.words.total, 4)
  assert.equal(payload.sessionSize.duration.median, 12 * 60 * 1000)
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
    createdAt: new Date(createdAt).toISOString(),
  }))
  state.prepare("INSERT INTO cursorDiskKV VALUES (?, ?)").run("bubbleId:c1:b2", JSON.stringify({
    type: 2,
    text: secret,
    createdAt: new Date(createdAt + 90_000).toISOString(),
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
  assert.equal(payload.sessionSize.prompts.total, 1)
  assert.equal(payload.sessionSize.words.total, 5)
  assert.equal(payload.sessionSize.duration.median, 90_000)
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
      message: {
        role: "assistant",
        usage: { input_tokens: 20, output_tokens: 5, cache_read_input_tokens: 10 },
        content: [{ type: "text", text: secret }, { type: "tool_use", name: "Skill", input: { name: "shape-work", prompt: secret } }],
      },
    }),
    JSON.stringify({
      type: "user",
      timestamp: new Date(2026, 2, 3, 8, 1).toISOString(),
      message: { role: "user", content: [{ type: "tool_result", content: secret }] },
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
  assert.equal(payload.sessionSize.prompts.total, 1)
  assert.equal(payload.sessionSize.words.total, 5)
  assert.equal(payload.sessionSize.duration.median, 60_000)
  assert.equal(payload.tokensIn, 30)
  assert.equal(payload.tokensOut, 5)
  assert.equal(JSON.stringify(payload).includes(secret), false)
  assert.equal(JSON.stringify(payload).includes("leak-tool"), false)
})

test("grok build sessions are counted and cursor-agents stays on the cursor harness", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "wrapped-hosts-"))
  const grokRoot = path.join(home, ".grok", "agent-host-daemon")
  const grokDev = path.join(home, ".grok", "agent-host-daemon-dev")
  const cursorRoot = path.join(home, ".cursor-agents")
  fs.mkdirSync(path.join(home, ".grok", "skills"), { recursive: true })
  fs.mkdirSync(path.join(home, ".cursor-agents-dev"), { recursive: true })
  const createdAt = new Date(2026, 8, 2, 23, 4).getTime()
  writeAgentSession(grokRoot, "g1", {
    at: createdAt,
    project: "duplicate",
    tool: "leak-tool",
    secret,
  })
  writeAgentSession(grokRoot, "g-new", {
    at: createdAt,
    project: "movie-score",
    tool: "Read",
    skill: "review-security",
    secret,
  })
  writeAgentSession(grokRoot, "g-old", {
    at: new Date(2022, 1, 1).getTime(),
    project: "ancient",
    tool: "leak-tool",
    secret,
  })
  writeAgentSession(grokDev, "sub1", {
    at: createdAt,
    project: "receipt-printer",
    tool: "Shell",
    secret,
    subagent: true,
  })
  writeAgentSession(cursorRoot, "c-only", {
    at: createdAt,
    project: "kitchen-dashboard",
    tool: "Grep",
    secret,
  })
  writeAgentSession(cursorRoot, "g1", {
    at: createdAt,
    project: "duplicate",
    tool: "leak-tool",
    secret,
  })

  const roots = agentHostRoots(home)
  assert.deepEqual(roots.grok.map((dir) => path.basename(dir)), ["agent-host-daemon", "agent-host-daemon-dev"])
  assert.deepEqual(roots.cursor.map((dir) => path.basename(dir)), [".cursor-agents", ".cursor-agents-dev"])

  const statePath = path.join(home, "state.vscdb")
  const state = new DatabaseSync(statePath)
  state.exec("CREATE TABLE cursorDiskKV (key TEXT, value TEXT)")
  state.prepare("INSERT INTO cursorDiskKV VALUES (?, ?)").run("composerData:g1", JSON.stringify({
    composerId: "g1",
    createdAt,
    modelConfig: { modelName: "composer-2" },
    totalLinesAdded: 20,
    totalLinesRemoved: 4,
    text: secret,
  }))
  state.prepare("INSERT INTO cursorDiskKV VALUES (?, ?)").run("composerData:c2", JSON.stringify({
    composerId: "c2",
    createdAt,
    modelConfig: { modelName: "composer-2" },
    totalLinesAdded: 3,
    text: secret,
  }))
  state.prepare("INSERT INTO cursorDiskKV VALUES (?, ?)").run("bubbleId:g1:b1", JSON.stringify({
    toolFormerData: { name: "read_file_v2", rawArgs: JSON.stringify({ path: secret }) },
    text: secret,
  }))
  state.close()

  const claimed = new Set()
  const cursorEvents = readCursor({ statePath, collectIds: claimed }, 2026)
  const grok = readAgentHosts(roots.grok, "grok-build", 2026, claimed)
  for (const id of grok.ids) claimed.add(id)
  const cursorAgents = readAgentHosts(roots.cursor, "cursor", 2026, claimed)
  const payload = finalizeStats([...cursorEvents, ...grok.events, ...cursorAgents.events], 2026)
  const encoded = JSON.stringify(payload)
  assert.equal(payload.sessions, 5)
  assert.equal(payload.harnesses.find((item) => item.name === "cursor").count, 3)
  assert.equal(payload.harnesses.find((item) => item.name === "grok-build").count, 2)
  assert.equal(payload.projects.find((item) => item.name === "movie-score").count, 1)
  assert.equal(payload.projects.some((item) => item.name === "duplicate"), false)
  assert.equal(payload.projects.find((item) => item.name === "receipt-printer").count, 1)
  assert.equal(payload.projects.find((item) => item.name === "kitchen-dashboard").count, 1)
  assert.equal(payload.linesAdded, 23)
  assert.equal(payload.sessionSize.prompts.total, 2)
  assert.equal(payload.sessionSize.prompts.sessions, 4)
  assert.equal(payload.models[0].name, "composer-2")
  assert.equal(payload.skills[0].name, "review-security")
  assert.ok(payload.tools.some((tool) => tool.name === "Shell"))
  assert.ok(payload.tools.some((tool) => tool.name === "read_file_v2"))
  assert.equal(encoded.includes(secret), false)
  assert.equal(encoded.includes("leak-tool"), false)
  assert.equal(encoded.includes("ancient"), false)
  assert.deepEqual(readAgentHost(path.join(home, "missing"), "grok-build", 2026), { events: [], ids: new Set() })
})

test("a missing cursor schema returns an empty section", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wrapped-empty-"))
  const statePath = path.join(dir, "state.vscdb")
  const db = new DatabaseSync(statePath)
  db.exec("CREATE TABLE cursorDiskKV (key TEXT, value TEXT)")
  db.close()
  assert.deepEqual(readCursor({ statePath, trackingPath: path.join(dir, "nope.db") }, 2026), [])
})

function writeAgentSession(root, id, { at, project, tool, skill, secret, subagent = false }) {
  const sessionDir = path.join(root, "sessions", id)
  fs.mkdirSync(sessionDir, { recursive: true })
  fs.writeFileSync(path.join(sessionDir, "meta.json"), JSON.stringify({
    schemaVersion: 1,
    sessionId: id,
    createdAtMs: at,
    title: secret,
    workspacePaths: [`/Users/someone/${project}`],
  }))
  const transcript = subagent
    ? path.join(root, "projects", "proj", "agent-transcripts", "parent", "subagents", `${id}.jsonl`)
    : path.join(root, "projects", "proj", "agent-transcripts", id, `${id}.jsonl`)
  fs.mkdirSync(path.dirname(transcript), { recursive: true })
  const tools = [{ type: "tool_use", name: tool, input: { path: secret } }]
  if (skill) tools.push({ type: "tool_use", name: "Skill", input: { name: skill, prompt: secret } })
  fs.writeFileSync(transcript, [
    JSON.stringify({ role: "user", message: { content: [{ type: "text", text: secret }] } }),
    JSON.stringify({ role: "assistant", message: { content: [{ type: "text", text: secret }, ...tools] } }),
  ].join("\n"))
}
