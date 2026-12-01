import fs from "node:fs"
import path from "node:path"
import { decompress } from "../vendor/fzstd.mjs"
import { cleanName } from "../../shared/wrapped.mjs"
import { inYear, parseTime } from "../../shared/wrapped.mjs"
import { parseLine, projectBase, skillFromArgs, walkFiles } from "./common.mjs"

export function readCodex(codexDir, year) {
  if (!codexDir) return []
  const sessionsDir = path.join(codexDir, "sessions")
  const files = walkFiles(sessionsDir, [".jsonl", ".zst"])
  const events = []
  for (const file of files) {
    events.push(...readRollout(file, year))
  }
  return events
}

function readRollout(file, year) {
  let text
  try {
    const bytes = fs.readFileSync(file)
    text = file.endsWith(".zst")
      ? new TextDecoder().decode(decompress(new Uint8Array(bytes)))
      : bytes.toString("utf8")
  } catch {
    return []
  }

  const draft = {
    at: null,
    model: "",
    project: "",
    tokensIn: 0,
    tokensOut: 0,
    tools: [],
    skills: [],
  }
  for (const line of text.split("\n")) {
    const row = parseLine(line)
    if (!row) continue
    const payload = row.payload && typeof row.payload === "object" ? row.payload : {}
    if (row.type === "session_meta") {
      if (!draft.at) draft.at = parseTime(payload.timestamp)
      if (!draft.project) draft.project = projectBase(payload.cwd)
    } else if (row.type === "turn_context") {
      const model = modelOf(payload.model)
      if (model) draft.model = model
    } else if (row.type === "event_msg" && payload.type === "token_count") {
      const usage = payload.info?.total_token_usage || payload.info?.last_token_usage
      if (usage) {
        draft.tokensIn = Number(usage.input_tokens) || 0
        draft.tokensOut = Number(usage.output_tokens) || 0
      }
    } else if (row.type === "response_item") {
      const call = payload.type === "function_call" || payload.type === "custom_tool_call"
      if (!call) continue
      const name = cleanName(payload.name)
      if (!name) continue
      draft.tools.push(name)
      if (/skill/i.test(name)) {
        const skill = skillFromArgs(payload.arguments || payload.input)
        if (skill) draft.skills.push(skill)
      }
    }
  }
  if (!inYear(draft.at, year)) return []
  return [
    {
      kind: "session",
      harness: "codex",
      at: draft.at,
      model: draft.model,
      project: draft.project,
      tokensIn: draft.tokensIn,
      tokensOut: draft.tokensOut,
    },
    ...draft.tools.map((name) => ({ kind: "tool", name })),
    ...draft.skills.map((name) => ({ kind: "skill", name })),
  ]
}

function modelOf(value) {
  if (typeof value === "string") return cleanName(value)
  if (value && typeof value === "object") return cleanName(value.id || value.name || value.slug || "")
  return ""
}
