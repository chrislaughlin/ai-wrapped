import fs from "node:fs"
import { cleanName, durationMs, inYear, parseTime } from "../wrapped.mjs"
import { countWords, emitTool, openDatabase, projectBase, skillFromArgs } from "./common.mjs"

export function readOpenCode(dbPath, year) {
  if (!dbPath || !fs.existsSync(dbPath)) return []
  const db = openDatabase(dbPath)
  try {
    const sessions = loadSessions(db)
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
        durationMs: durationMs(row.time_created, row.time_updated),
      })
    }
    if (kept.size === 0) return []

    const userMessages = loadUserMessages(db, kept)
    const extraTokens = new Map()
    const words = new Map()
    const events = []
    const parts = loadParts(db)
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
      if (data.type === "text" && userMessages.ids.has(part.message_id)) {
        words.set(part.session_id, (words.get(part.session_id) || 0) + countWords(data.text))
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
      const event = {
        kind: "session",
        harness: "opencode",
        at: session.at,
        model: session.model,
        project: session.project,
        linesAdded: session.linesAdded,
        linesRemoved: session.linesRemoved,
        tokensIn,
        tokensOut,
      }
      if (session.durationMs != null) event.durationMs = session.durationMs
      if (userMessages.measured) {
        event.prompts = userMessages.counts.get(id) || 0
        event.words = words.get(id) || 0
      }
      events.push(event)
    }
    return events
  } finally {
    db.close()
  }
}

function loadSessions(db) {
  try {
    return db.prepare(`
      SELECT id, directory, time_created, time_updated, model, tokens_input, tokens_output,
             summary_additions, summary_deletions
      FROM session
    `).all()
  } catch {
    return db.prepare(`
      SELECT id, directory, time_created, model, tokens_input, tokens_output,
             summary_additions, summary_deletions
      FROM session
    `).all()
  }
}

function loadParts(db) {
  try {
    return db.prepare("SELECT message_id, session_id, data FROM part").all()
  } catch {
    try {
      return db.prepare("SELECT session_id, data FROM part").all()
    } catch {
      return []
    }
  }
}

function loadUserMessages(db, kept) {
  const counts = new Map()
  const ids = new Set()
  let rows = []
  try {
    rows = db.prepare("SELECT id, session_id, data FROM message").all()
  } catch {
    return { measured: false, counts, ids }
  }
  for (const row of rows) {
    if (!kept.has(row.session_id)) continue
    let data
    try {
      data = JSON.parse(row.data)
    } catch {
      continue
    }
    if (!data || data.role !== "user") continue
    counts.set(row.session_id, (counts.get(row.session_id) || 0) + 1)
    ids.add(row.id)
  }
  return { measured: true, counts, ids }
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
