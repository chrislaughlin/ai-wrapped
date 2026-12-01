import fs from "node:fs"
import path from "node:path"
import { cleanName, inYear, parseTime } from "../../shared/wrapped.mjs"
import { parseLine, projectBase, skillFromArgs, walkFiles } from "./common.mjs"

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
  const tools = []
  const skills = []
  for (const line of lines) {
    const row = parseLine(line)
    if (!row) continue
    if (!at) at = parseTime(row.timestamp || row.createdAt || row.date)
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
  return [
    { kind: "session", harness: "claude", at, project },
    ...tools.map((name) => ({ kind: "tool", name })),
    ...skills.map((name) => ({ kind: "skill", name })),
  ]
}

function contentBlocks(row) {
  const message = row.message && typeof row.message === "object" ? row.message : row
  const content = message.content ?? row.content
  if (Array.isArray(content)) return content
  return []
}
