import fs from "node:fs"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { cleanName } from "../wrapped.mjs"

export function openDatabase(file) {
  return new DatabaseSync(file, { readOnly: true, timeout: 1500 })
}

export function readJsonl(file) {
  const text = fs.readFileSync(file)
  return text.toString("utf8").split("\n")
}

export function parseLine(line) {
  const trimmed = line.trim()
  if (!trimmed) return null
  try {
    return JSON.parse(trimmed)
  } catch {
    return null
  }
}

export function walkFiles(dir, extensions) {
  if (!dir || !fs.existsSync(dir)) return []
  const found = []
  const visit = (current) => {
    let entries = []
    try {
      entries = fs.readdirSync(current, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) visit(full)
      else if (extensions.some((ext) => entry.name.endsWith(ext))) found.push(full)
    }
  }
  visit(dir)
  return found
}

export function projectBase(dir) {
  if (typeof dir !== "string" || !dir.trim()) return ""
  const base = path.basename(dir)
  if (!base || base === "." || base === ".." || base === path.sep) return ""
  return cleanName(base)
}

export function skillFromArgs(raw) {
  let value = raw
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw)
    } catch {
      return ""
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return ""
  const name = value.name || value.skill || value.skillName
  return typeof name === "string" ? cleanName(name) : ""
}

export function countWords(value) {
  if (typeof value !== "string") return 0
  const text = value.trim()
  if (!text) return 0
  return text.split(/\s+/).length
}

export function wordsInContent(content) {
  if (typeof content === "string") return countWords(content)
  if (!Array.isArray(content)) return 0
  let words = 0
  for (const block of content) {
    if (!block || typeof block !== "object") continue
    if (block.type !== "text" && block.type !== "input_text") continue
    words += countWords(block.text)
  }
  return words
}

export function emitTool(events, name) {
  const tool = cleanName(name)
  if (!tool) return
  events.push({ kind: "tool", name: tool })
  if (/skill/i.test(tool)) return tool
  return ""
}
