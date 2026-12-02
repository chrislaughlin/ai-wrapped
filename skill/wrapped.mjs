export const VERSION = 1
export const COMPRESSED_LIMIT = 6 * 1024
export const VOICE_LIMITS = { title: 40, roast: 140, badge: 24 }

const LIST_KEYS = ["models", "skills", "tools", "projects", "extensions", "harnesses"]
const SKIP_MODELS = new Set(["default", "unknown", "null", "undefined"])

export const sampleWrapped = {
  version: VERSION,
  year: 2026,
  voice: {
    title: "Night-shift agent",
    roast: "You opened more sessions after midnight than before lunch.",
    badge: "Terminal romantic",
  },
  sessions: 428,
  activeDays: 186,
  longestStreak: 23,
  linesAdded: 48210,
  linesRemoved: 19044,
  tokensIn: 18400000,
  tokensOut: 2100000,
  busiestDay: { date: "2026-06-04", sessions: 17 },
  peakHour: 23,
  busiestWeekday: 2,
  months: [12, 18, 22, 30, 40, 55, 48, 36, 41, 44, 50, 32],
  harnesses: [
    { name: "cursor", count: 210 },
    { name: "opencode", count: 120 },
    { name: "codex", count: 86 },
    { name: "claude", count: 12 },
  ],
  models: [
    { name: "composer", count: 140 },
    { name: "gpt-5.1", count: 86 },
    { name: "deepseek-v4", count: 70 },
    { name: "big-pickle", count: 42 },
    { name: "qwen3.6", count: 18 },
  ],
  skills: [
    { name: "construct-work", count: 24 },
    { name: "grill-me", count: 16 },
    { name: "author-tests", count: 11 },
    { name: "review-security", count: 8 },
    { name: "shape-work", count: 6 },
  ],
  tools: [
    { name: "read", count: 640 },
    { name: "edit", count: 410 },
    { name: "exec", count: 220 },
    { name: "grep", count: 140 },
    { name: "skill", count: 65 },
  ],
  projects: [
    { name: "receipt-printer", count: 48 },
    { name: "kitchen-dashboard", count: 36 },
    { name: "movie-score", count: 29 },
    { name: "nidc-2026", count: 22 },
    { name: "ai-wrapped", count: 14 },
  ],
  extensions: [
    { name: "ts", count: 180 },
    { name: "tsx", count: 140 },
    { name: "py", count: 70 },
    { name: "swift", count: 44 },
    { name: "css", count: 28 },
  ],
}

export function cleanName(value, max = 48) {
  if (typeof value !== "string") return ""
  const name = value.replace(/\s+/g, " ").trim()
  if (!name) return ""
  return name.length > max ? name.slice(0, max) : name
}

export function clampVoice(voice = {}) {
  return {
    title: clip(voice.title, VOICE_LIMITS.title),
    roast: clip(voice.roast, VOICE_LIMITS.roast),
    badge: clip(voice.badge, VOICE_LIMITS.badge),
  }
}

function clip(value, max) {
  if (typeof value !== "string") return ""
  const text = value.replace(/\s+/g, " ").trim()
  return text.length > max ? text.slice(0, max).trim() : text
}

export function parseTime(value) {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = value < 1e12 ? value * 1000 : value
    const date = new Date(ms)
    return Number.isNaN(date.getTime()) ? null : date
  }
  if (typeof value === "string" && value.trim()) {
    if (/^\d+$/.test(value.trim())) return parseTime(Number(value.trim()))
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? null : date
  }
  return null
}

export function inYear(date, year) {
  return date instanceof Date && date.getFullYear() === year
}

export function dayKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

function bump(map, name) {
  const clean = cleanName(name)
  if (!clean) return
  map.set(clean, (map.get(clean) || 0) + 1)
}

function topList(map, limit = 5) {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }))
}

function longestStreak(dayKeys) {
  const days = [...new Set(dayKeys)].sort()
  let best = 0
  let run = 0
  let previous = null
  for (const day of days) {
    if (previous && nextDay(previous) === day) run += 1
    else run = 1
    best = Math.max(best, run)
    previous = day
  }
  return best
}

function nextDay(key) {
  const [year, month, day] = key.split("-").map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + 1)
  return dayKey(date)
}

export function emptyWrapped(year, voice) {
  return {
    version: VERSION,
    year,
    voice: clampVoice(voice),
    sessions: 0,
    activeDays: 0,
    longestStreak: 0,
    linesAdded: 0,
    linesRemoved: 0,
    busiestDay: null,
    peakHour: null,
    busiestWeekday: null,
    months: Array(12).fill(0),
    harnesses: [],
    models: [],
    tools: [],
    projects: [],
    extensions: [],
  }
}

export function finalizeStats(events, year, voice) {
  const sessions = []
  const tools = new Map()
  const skills = new Map()
  const extensions = new Map()
  const models = new Map()
  const projects = new Map()
  const harnesses = new Map()

  for (const event of events || []) {
    if (!event || typeof event !== "object") continue
    if (event.kind === "session") {
      const at = parseTime(event.at)
      if (!inYear(at, year)) continue
      const harness = cleanName(event.harness, 24).toLowerCase()
      if (!harness) continue
      sessions.push({
        harness,
        at,
        model: modelName(event.model),
        project: cleanName(event.project),
        linesAdded: number(event.linesAdded),
        linesRemoved: number(event.linesRemoved),
        tokensIn: number(event.tokensIn),
        tokensOut: number(event.tokensOut),
      })
      continue
    }
    if (event.kind === "tool") bump(tools, event.name)
    else if (event.kind === "skill") bump(skills, event.name)
    else if (event.kind === "extension") bump(extensions, String(event.name || "").replace(/^\./, "").toLowerCase())
  }

  if (sessions.length === 0) return emptyWrapped(year, voice)

  const dayCounts = new Map()
  const hourCounts = new Map()
  const weekdayCounts = new Map()
  const months = Array(12).fill(0)
  let linesAdded = 0
  let linesRemoved = 0
  let tokensIn = 0
  let tokensOut = 0

  for (const session of sessions) {
    const day = dayKey(session.at)
    dayCounts.set(day, (dayCounts.get(day) || 0) + 1)
    hourCounts.set(session.at.getHours(), (hourCounts.get(session.at.getHours()) || 0) + 1)
    weekdayCounts.set(session.at.getDay(), (weekdayCounts.get(session.at.getDay()) || 0) + 1)
    months[session.at.getMonth()] += 1
    harnesses.set(session.harness, (harnesses.get(session.harness) || 0) + 1)
    if (session.model && !SKIP_MODELS.has(session.model.toLowerCase())) bump(models, session.model)
    if (session.project) bump(projects, session.project)
    linesAdded += session.linesAdded
    linesRemoved += session.linesRemoved
    tokensIn += session.tokensIn
    tokensOut += session.tokensOut
  }

  const payload = {
    version: VERSION,
    year,
    voice: clampVoice(voice),
    sessions: sessions.length,
    activeDays: dayCounts.size,
    longestStreak: longestStreak([...dayCounts.keys()]),
    linesAdded,
    linesRemoved,
    busiestDay: modeEntry(dayCounts, (date, count) => ({ date, sessions: count })),
    peakHour: modeKey(hourCounts),
    busiestWeekday: modeKey(weekdayCounts),
    months,
    harnesses: topList(harnesses),
    models: topList(models),
    tools: topList(tools),
    projects: topList(projects),
    extensions: topList(extensions),
  }
  const skillList = topList(skills)
  if (skillList.length) payload.skills = skillList
  if (tokensIn || tokensOut) {
    payload.tokensIn = tokensIn
    payload.tokensOut = tokensOut
  }
  return payload
}

function modelName(value) {
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (trimmed.startsWith("{")) {
      try {
        return modelName(JSON.parse(trimmed))
      } catch {
        return cleanName(trimmed)
      }
    }
    return cleanName(trimmed)
  }
  if (value && typeof value === "object") return cleanName(value.id || value.name || value.slug || "")
  return ""
}

function number(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.round(n)
}

function modeKey(map) {
  let bestKey = null
  let best = -1
  for (const [key, count] of map) {
    if (count > best || (count === best && key < bestKey)) {
      best = count
      bestKey = key
    }
  }
  return bestKey
}

function modeEntry(map, build) {
  let bestKey = null
  let best = -1
  for (const [key, count] of map) {
    if (count > best || (count === best && String(key) < String(bestKey))) {
      best = count
      bestKey = key
    }
  }
  return bestKey == null ? null : build(bestKey, best)
}

export function trimPayload(payload, measure, limit = COMPRESSED_LIMIT) {
  const fits = (value) => measure(value) <= limit
  if (fits(payload)) return payload
  let next = shorten(payload, 3)
  if (fits(next)) return next
  next = drop(next, "tools")
  if (fits(next)) return next
  next = drop(next, "extensions")
  if (fits(next)) return next
  for (const key of ["models", "skills", "projects", "harnesses"]) next = drop(next, key)
  if (fits(next)) return next
  const error = new Error("Wrapped payload is still over 6KB after trimming lists")
  error.code = "PAYLOAD_TOO_LARGE"
  throw error
}

function shorten(payload, count) {
  const next = clone(payload)
  for (const key of LIST_KEYS) {
    if (Array.isArray(next[key])) next[key] = next[key].slice(0, count)
  }
  return next
}

function drop(payload, key) {
  const next = clone(payload)
  delete next[key]
  return next
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

export function slidesFor(payload) {
  if (!payload || !payload.sessions) return [{ kind: "empty" }]
  const slides = [{ kind: "title" }, { kind: "sessions" }]
  if (payload.busiestDay) slides.push({ kind: "busiest" })
  slides.push({ kind: "months" })
  if (payload.harnesses?.length) slides.push({ kind: "ranks", list: "harnesses", title: "Your harnesses" })
  if (payload.models?.length) slides.push({ kind: "ranks", list: "models", title: "Your models" })
  if (payload.skills?.length) slides.push({ kind: "ranks", list: "skills", title: "Your skills" })
  if (payload.tools?.length) slides.push({ kind: "ranks", list: "tools", title: "Your tools" })
  if (payload.projects?.length) slides.push({ kind: "ranks", list: "projects", title: "Your projects" })
  if (payload.extensions?.length) slides.push({ kind: "ranks", list: "extensions", title: "Your languages" })
  if (payload.tokensIn || payload.tokensOut) slides.push({ kind: "tokens" })
  slides.push({ kind: "poster" }, { kind: "share" })
  return slides
}

export function posterColumns(payload) {
  const columns = []
  const push = (label, list, items) => {
    if (items?.length) columns.push({ label, list, items: items.slice(0, 5) })
  }
  push("Models", "models", payload.models)
  push("Skills", "skills", payload.skills)
  push("Projects", "projects", payload.projects)
  push("Languages", "extensions", payload.extensions)
  return columns.slice(0, 2)
}
