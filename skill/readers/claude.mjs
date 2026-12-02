import fs from "node:fs"
import path from "node:path"
import { cleanName, durationMs, inYear, parseTime } from "../wrapped.mjs"
import { parseLine, projectBase, skillFromArgs, walkFiles, wordsInContent } from "./common.mjs"

export function readClaude(projectsDir, year) {
  if (!projectsDir) return []
  const events = []
  for (const file of walkFiles(projectsDir, [".jsonl"])) {
    events.push(...readTranscript(file, year))
  }
  return events
}

function readTranscript(file, year) {
  let lines
  try {
    lines = fs.readFileSync(file, "utf8").split("\n")
  } catch {
    return []
  }
  let at = null
  let start = null
  let end = null
  let prompts = 0
  let words = 0
  let tokensIn = 0
  let tokensOut = 0
  const tools = []
  const skills = []
  for (const line of lines) {
    const row = parseLine(line)
    if (!row) continue
    const stamp = parseTime(row.timestamp || row.createdAt || row.date)
    if (stamp) {
      if (!at) at = stamp
      if (!start || stamp < start) start = stamp
      if (!end || stamp > end) end = stamp
    }
    const message = row.message && typeof row.message === "object" ? row.message : row
    if (isHumanTurn(row, message)) {
      const counted = wordsInContent(message.content ?? row.content)
      if (counted > 0) {
        prompts += 1
        words += counted
      }
    }
    addUsage(message.usage, (input, output) => {
      tokensIn += input
      tokensOut += output
    })
    const blocks = contentBlocks(row)
    for (const block of blocks) {
      if (!block || block.type !== "tool_use") continue
      const name = cleanName(block.name)
      if (!name) continue
      tools.push(name)
      if (/skill/i.test(name)) {
        const skill = skillFromArgs(block.input)
        if (skill) skills.push(skill)
      }
    }
  }
  if (!inYear(at, year)) return []
  const project = projectBase(path.basename(path.dirname(file)))
  const session = { kind: "session", harness: "claude", at, project, prompts, words }
  const length = durationMs(start, end)
  if (length != null) session.durationMs = length
  if (tokensIn) session.tokensIn = tokensIn
  if (tokensOut) session.tokensOut = tokensOut
  return [
    session,
    ...tools.map((name) => ({ kind: "tool", name })),
    ...skills.map((name) => ({ kind: "skill", name })),
  ]
}

function isHumanTurn(row, message) {
  const role = message.role || row.role
  return row.type === "user" || role === "user"
}

function addUsage(usage, add) {
  if (!usage || typeof usage !== "object") return
  const input = (Number(usage.input_tokens) || 0)
    + (Number(usage.cache_read_input_tokens) || 0)
    + (Number(usage.cache_creation_input_tokens) || 0)
  const output = Number(usage.output_tokens) || 0
  if (input || output) add(input, output)
}

function contentBlocks(row) {
  const message = row.message && typeof row.message === "object" ? row.message : row
  const content = message.content ?? row.content
  if (Array.isArray(content)) return content
  return []
}
