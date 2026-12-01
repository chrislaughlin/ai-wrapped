import fs from "node:fs"
import { cleanName } from "../../shared/wrapped.mjs"
import { inYear, parseTime } from "../../shared/wrapped.mjs"
import { emitTool, openDatabase, projectBase, skillFromArgs } from "./common.mjs"

export function readOpenCode(dbPath, year) {
  if (!dbPath || !fs.existsSync(dbPath)) return []
  const db = openDatabase(dbPath)
  try {
    const sessions = db.prepare(`
      SELECT id, directory, time_created, model, tokens_input, tokens_output,
             summary_additions, summary_deletions
      FROM session
    `).all()
    const kept = new Map()
    for (const row of sessions) {
      const at = parseTime(row.time_created)
      if (!inYear(at, year)) continue
      kept.set(row.id, {
        at,
        project: projectBase(row.directory),
        model: cleanName(modelId(row.model)),
        linesAdded: Number(row.summary_additions) || 0,
        linesRemoved: Number(row.summary_deletions) || 0,
        tokensIn: Number(row.tokens_input) || 0,
        tokensOut: Number(row.tokens_output) || 0,
      })
    }
    if (kept.size === 0) return []

    const extraTokens = new Map()
    const events = []
    let parts = []
    try {
      parts = db.prepare("SELECT session_id, data FROM part").all()
    } catch {
      parts = []
    }
    for (const part of parts) {
      if (!kept.has(part.session_id)) continue
      let data
      try {
        data = JSON.parse(part.data)
      } catch {
        continue
      }
      if (!data || typeof data !== "object") continue
      if (data.type === "tool" && data.tool) {
        const tool = emitTool(events, data.tool)
        if (tool) {
          const skill = skillFromArgs(data.state?.input)
          if (skill) events.push({ kind: "skill", name: skill })
        }
      }
      if (data.type === "step-finish" && data.tokens) {
        const current = extraTokens.get(part.session_id) || { tokensIn: 0, tokensOut: 0 }
        current.tokensIn += Number(data.tokens.input) || 0
        current.tokensOut += Number(data.tokens.output) || 0
        extraTokens.set(part.session_id, current)
      }
    }

    for (const [id, session] of kept) {
      const extra = extraTokens.get(id)
      const tokensIn = session.tokensIn || extra?.tokensIn || 0
      const tokensOut = session.tokensOut || extra?.tokensOut || 0
      events.push({
        kind: "session",
        harness: "opencode",
        at: session.at,
        model: session.model,
        project: session.project,
        linesAdded: session.linesAdded,
        linesRemoved: session.linesRemoved,
        tokensIn,
        tokensOut,
      })
    }
    return events
  } finally {
    db.close()
  }
}

function modelId(value) {
  if (typeof value !== "string") return ""
  try {
    const parsed = JSON.parse(value)
    if (parsed && typeof parsed === "object") return parsed.id || parsed.name || ""
  } catch {
    return value
  }
  return value
}
