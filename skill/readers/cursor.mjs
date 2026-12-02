import fs from "node:fs"
import { cleanName, durationMs, inYear, parseTime } from "../wrapped.mjs"
import { countWords, openDatabase, skillFromArgs } from "./common.mjs"

const SKIP_MODELS = new Set(["default", "unknown"])

export function readCursor({ statePath, trackingPath, skipIds, collectIds } = {}, year) {
  const events = []
  events.push(...readState(statePath, year, { skipIds, collectIds }))
  events.push(...readTracking(trackingPath, year))
  return events
}

function readState(statePath, year, { skipIds, collectIds } = {}) {
  if (!statePath || !fs.existsSync(statePath)) return []
  let db
  try {
    db = openDatabase(statePath)
  } catch {
    return []
  }
  try {
    let rows
    try {
      rows = db.prepare(`
        SELECT key, value FROM cursorDiskKV
        WHERE key LIKE 'composerData:%' OR key LIKE 'bubbleId:%'
      `).all()
    } catch {
      return []
    }
    const composers = new Map()
    const bubbles = []
    for (const row of rows) {
      if (typeof row.key !== "string") continue
      if (row.key.startsWith("composerData:")) composers.set(row.key, row.value)
      else if (row.key.startsWith("bubbleId:")) bubbles.push(row)
    }

    const inYearIds = new Set()
    const drafts = []
    for (const [key, value] of composers) {
      const data = parseJson(value)
      if (!data) continue
      const id = data.composerId || key.slice("composerData:".length)
      if (skipIds?.has(id)) continue
      const at = parseTime(data.createdAt)
      if (!inYear(at, year)) continue
      collectIds?.add(id)
      inYearIds.add(id)
      drafts.push({
        id,
        at,
        model: cursorModel(data),
        linesAdded: Number(data.totalLinesAdded) || 0,
        linesRemoved: Number(data.totalLinesRemoved) || 0,
      })
    }

    const sizes = new Map()
    const events = []
    for (const row of bubbles) {
      const composerId = composerIdFromBubble(row.key)
      if (!composerId || !inYearIds.has(composerId)) continue
      const data = parseJson(row.value)
      if (!data || typeof data !== "object") continue
      noteCursorSize(sizes, composerId, data)
      const tool = data.toolFormerData
      if (!tool || typeof tool !== "object") continue
      const name = cleanName(tool.name)
      if (!name) continue
      events.push({ kind: "tool", name })
      if (/skill/i.test(name)) {
        const skill = skillFromArgs(tool.rawArgs || tool.params)
        if (skill) events.push({ kind: "skill", name: skill })
      }
    }
    for (const draft of drafts) {
      const size = sizes.get(draft.id)
      const length = size ? durationMs(size.start, size.end) : null
      events.push({
        kind: "session",
        harness: "cursor",
        at: draft.at,
        model: draft.model,
        linesAdded: draft.linesAdded,
        linesRemoved: draft.linesRemoved,
        prompts: size?.prompts || 0,
        words: size?.words || 0,
        ...(length == null ? {} : { durationMs: length }),
      })
    }
    return events
  } catch {
    return []
  } finally {
    db.close()
  }
}

function readTracking(trackingPath, year) {
  if (!trackingPath || !fs.existsSync(trackingPath)) return []
  let db
  try {
    db = openDatabase(trackingPath)
  } catch {
    return []
  }
  try {
    let rows
    try {
      rows = db.prepare("SELECT fileExtension, timestamp, createdAt FROM ai_code_hashes").all()
    } catch {
      return []
    }
    const events = []
    for (const row of rows) {
      const at = parseTime(row.timestamp ?? row.createdAt)
      if (!inYear(at, year)) continue
      const name = cleanName(String(row.fileExtension || "").replace(/^\./, "").toLowerCase(), 16)
      if (!name) continue
      events.push({ kind: "extension", name })
    }
    return events
  } catch {
    return []
  } finally {
    db.close()
  }
}

function noteCursorSize(sizes, id, data) {
  let size = sizes.get(id)
  if (!size) {
    size = { prompts: 0, words: 0, start: null, end: null }
    sizes.set(id, size)
  }
  const at = parseTime(data.createdAt)
  if (at) {
    if (!size.start || at < size.start) size.start = at
    if (!size.end || at > size.end) size.end = at
  }
  if (Number(data.type) !== 1) return
  const words = countWords(data.text)
  if (!words) return
  size.prompts += 1
  size.words += words
}

function cursorModel(data) {
  const name = data.modelConfig?.modelName || data.modelInfo?.modelName || ""
  const clean = cleanName(name)
  if (!clean || SKIP_MODELS.has(clean.toLowerCase())) return ""
  return clean
}

function composerIdFromBubble(key) {
  const rest = key.slice("bubbleId:".length)
  const split = rest.indexOf(":")
  if (split <= 0) return ""
  return rest.slice(0, split)
}

function parseJson(value) {
  if (typeof value !== "string") return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}
