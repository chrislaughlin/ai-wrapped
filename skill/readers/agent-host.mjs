import fs from "node:fs"
import path from "node:path"
import { cleanName, durationMs, inYear, parseTime } from "../wrapped.mjs"
import { parseLine, projectBase, skillFromArgs, walkFiles, wordsInContent } from "./common.mjs"

export function agentHostRoots(home) {
  return {
    grok: childDirs(path.join(home, ".grok"), "agent-host-daemon"),
    cursor: childDirs(home, ".cursor-agents"),
  }
}

export function readAgentHosts(roots, harness, year, skipIds = new Set()) {
  const ids = new Set()
  const events = []
  for (const root of roots || []) {
    const found = readAgentHost(root, harness, year, skipIds)
    events.push(...found.events)
    for (const id of found.ids) ids.add(id)
  }
  return { events, ids }
}

export function readAgentHost(root, harness, year, skipIds = new Set()) {
  const ids = new Set()
  if (!root || !fs.existsSync(root)) return { events: [], ids }
  const sessionsDir = path.join(root, "sessions")
  if (!fs.existsSync(sessionsDir)) return { events: [], ids }

  let entries = []
  try {
    entries = fs.readdirSync(sessionsDir, { withFileTypes: true })
  } catch {
    return { events: [], ids }
  }

  const transcripts = indexTranscripts(root)
  const events = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const meta = readMeta(path.join(sessionsDir, entry.name, "meta.json"))
    if (!meta) continue
    const id = cleanId(meta.sessionId) || entry.name
    if (!id || ids.has(id)) continue
    ids.add(id)
    if (skipIds.has(id)) continue
    const at = parseTime(meta.createdAtMs ?? meta.createdAt)
    if (!inYear(at, year)) continue
    const transcript = transcripts.get(id)
    const found = transcript ? readTranscript(transcript) : null
    const subagent = Boolean(transcript && transcript.includes(`${path.sep}subagents${path.sep}`))
    const session = {
      kind: "session",
      harness,
      at,
      project: sessionProject(meta),
    }
    const length = durationMs(meta.createdAtMs ?? meta.createdAt, meta.updatedAtMs ?? meta.updatedAt)
    if (length != null) session.durationMs = length
    if (found && !subagent) {
      session.prompts = found.prompts
      session.words = found.words
    }
    events.push(session)
    if (found) events.push(...found.events)
  }
  return { events, ids }
}

function childDirs(parent, prefix) {
  if (!parent || !fs.existsSync(parent)) return []
  let entries = []
  try {
    entries = fs.readdirSync(parent, { withFileTypes: true })
  } catch {
    return []
  }
  return entries
    .filter((entry) => entry.isDirectory() && (entry.name === prefix || entry.name.startsWith(`${prefix}-`)))
    .map((entry) => path.join(parent, entry.name))
    .sort()
}

function indexTranscripts(root) {
  const index = new Map()
  const projects = path.join(root, "projects")
  if (!fs.existsSync(projects)) return index
  for (const file of walkFiles(projects, [".jsonl"])) {
    const id = path.basename(file, ".jsonl")
    const ownFile = path.basename(path.dirname(file)) === id
    const previous = index.get(id)
    if (!previous || (ownFile && !previous.ownFile)) index.set(id, { file, ownFile })
  }
  return new Map([...index].map(([id, item]) => [id, item.file]))
}

function readTranscript(file) {
  let lines
  try {
    lines = fs.readFileSync(file, "utf8").split("\n")
  } catch {
    return { events: [], prompts: 0, words: 0 }
  }
  const events = []
  let prompts = 0
  let words = 0
  for (const line of lines) {
    const row = parseLine(line)
    if (!row) continue
    if (row.role === "user") {
      const counted = wordsInContent(row.message?.content ?? row.content)
      if (counted > 0) {
        prompts += 1
        words += counted
      }
    }
    for (const block of contentBlocks(row)) {
      if (!block || block.type !== "tool_use") continue
      const name = cleanName(block.name)
      if (!name) continue
      events.push({ kind: "tool", name })
      if (/skill/i.test(name)) {
        const skill = skillFromArgs(block.input)
        if (skill) events.push({ kind: "skill", name: skill })
      }
    }
  }
  return { events, prompts, words }
}

function contentBlocks(row) {
  const message = row.message && typeof row.message === "object" ? row.message : row
  const content = message.content ?? row.content
  return Array.isArray(content) ? content : []
}

function sessionProject(meta) {
  const paths = Array.isArray(meta.workspacePaths) ? meta.workspacePaths : []
  const dir = paths.find((item) => typeof item === "string" && item.trim()) || meta.cwd
  return projectBase(dir)
}

function readMeta(file) {
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"))
    if (!data || typeof data !== "object" || Array.isArray(data)) return null
    return data
  } catch {
    return null
  }
}

function cleanId(value) {
  return typeof value === "string" ? value.trim() : ""
}
