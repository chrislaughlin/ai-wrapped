#!/usr/bin/env node
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { finalizeStats } from "./wrapped.mjs"
import { encodePayload } from "./encode.mjs"
import { agentHostRoots, readAgentHosts } from "./readers/agent-host.mjs"
import { readClaude } from "./readers/claude.mjs"
import { readCodex } from "./readers/codex.mjs"
import { readCursor } from "./readers/cursor.mjs"
import { readOpenCode } from "./readers/opencode.mjs"

const skillDir = path.dirname(fileURLToPath(import.meta.url))

const args = parseArgs(process.argv.slice(2))
const command = args._[0] === "encode" ? "encode" : "aggregate"

try {
  if (command === "encode") {
    const inPath = path.resolve(args.in || path.join(skillDir, "wrapped.json"))
    const raw = JSON.parse(fs.readFileSync(inPath, "utf8"))
    const { url } = encodePayload(raw, resolveBaseUrl(args))
    process.stdout.write(`${url}\n`)
  } else {
    const year = Number(args.year || new Date().getFullYear())
    if (!Number.isInteger(year) || year < 2000 || year > 3000) {
      throw new Error("Pass a four-digit --year")
    }
    const paths = resolvePaths(args)
    const events = []
    const claimed = new Set()
    const readers = [
      ["opencode", () => readOpenCode(paths.opencode, year)],
      ["codex", () => readCodex(paths.codex, year)],
      ["cursor", () => readCursor({
        statePath: paths.cursorState,
        trackingPath: paths.cursorTracking,
        collectIds: claimed,
      }, year)],
      ["grok-build", () => {
        const found = readAgentHosts(paths.grokRoots, "grok-build", year, claimed)
        for (const id of found.ids) claimed.add(id)
        return found.events
      }],
      ["cursor-agents", () => readAgentHosts(paths.cursorAgentRoots, "cursor", year, claimed).events],
      ["claude", () => readClaude(paths.claude, year)],
    ]
    for (const [name, read] of readers) {
      try {
        events.push(...read())
      } catch (error) {
        console.error(`ai-wrapped: skipped ${name}: ${error.message}`)
      }
    }
    const payload = finalizeStats(events, year)
    const outPath = path.resolve(args.out || path.join(skillDir, "wrapped.json"))
    fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`)
    console.error(`ai-wrapped: ${payload.sessions} sessions in ${year}. Fill voice in ${outPath}, then run encode.`)
  }
} catch (error) {
  console.error(`ai-wrapped: ${error.message}`)
  process.exitCode = 1
}

function resolveBaseUrl(argv) {
  if (argv["base-url"]) return argv["base-url"]
  if (process.env.WRAPPED_BASE_URL) return process.env.WRAPPED_BASE_URL
  try {
    const config = JSON.parse(fs.readFileSync(path.join(skillDir, "config.json"), "utf8"))
    if (config.baseUrl) return config.baseUrl
  } catch {
    // Fall through to the published site.
  }
  return "https://ai-wrapped-psi.vercel.app"
}

function resolvePaths(argv) {
  const home = os.homedir()
  const discovered = agentHostRoots(home)
  return {
    opencode: argv.opencode || path.join(home, ".local", "share", "opencode", "opencode.db"),
    codex: argv.codex || path.join(home, ".codex"),
    cursorState: argv["cursor-state"] || cursorStatePath(home),
    cursorTracking: argv["cursor-tracking"] || path.join(home, ".cursor", "ai-tracking", "ai-code-tracking.db"),
    grokRoots: argv.grok ? [path.resolve(argv.grok)] : discovered.grok,
    cursorAgentRoots: argv["cursor-agents"] ? [path.resolve(argv["cursor-agents"])] : discovered.cursor,
    claude: argv.claude || path.join(home, ".claude", "projects"),
  }
}

function cursorStatePath(home) {
  if (process.platform === "darwin") {
    return path.join(home, "Library", "Application Support", "Cursor", "User", "globalStorage", "state.vscdb")
  }
  if (process.platform === "win32") {
    const appData = process.env.APPDATA || path.join(home, "AppData", "Roaming")
    return path.join(appData, "Cursor", "User", "globalStorage", "state.vscdb")
  }
  return path.join(home, ".config", "Cursor", "User", "globalStorage", "state.vscdb")
}

function parseArgs(argv) {
  const parsed = { _: [] }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (!token.startsWith("--")) {
      parsed._.push(token)
      continue
    }
    const key = token.slice(2)
    const next = argv[i + 1]
    if (next == null || next.startsWith("--")) parsed[key] = true
    else {
      parsed[key] = next
      i += 1
    }
  }
  return parsed
}
