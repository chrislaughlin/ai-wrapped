import assert from "node:assert/strict"
import test from "node:test"
import { decodeWrapped } from "../shared/decode.mjs"
import { encodePayload, gzipSize } from "../skill/encode.mjs"
import {
  clampVoice,
  emptyWrapped,
  finalizeStats,
  sampleWrapped,
  slidesFor,
  trimPayload,
  VOICE_LIMITS,
} from "../shared/wrapped.mjs"

test("finalize counts a streak, the busiest day, and top lists", () => {
  const events = [
    session("opencode", new Date(2026, 3, 1, 23, 10), { model: "qwen3.6", project: "receipt-printer", tokensIn: 10, linesAdded: 4 }),
    session("opencode", new Date(2026, 3, 2, 23, 40), { model: "qwen3.6", project: "receipt-printer", tokensIn: 5, linesAdded: 1 }),
    session("cursor", new Date(2026, 3, 2, 9, 0), { model: "default", project: "movie-score", linesAdded: 8 }),
    session("codex", new Date(2025, 11, 31, 12, 0), { model: "old-model" }),
    { kind: "tool", name: "read" },
    { kind: "tool", name: "read" },
    { kind: "skill", name: "grill-me" },
    { kind: "extension", name: ".TS" },
  ]
  const payload = finalizeStats(events, 2026, { title: "  Night owl  ", roast: "x", badge: "y" })
  assert.equal(payload.sessions, 3)
  assert.equal(payload.activeDays, 2)
  assert.equal(payload.longestStreak, 2)
  assert.equal(payload.busiestDay.date, "2026-04-02")
  assert.equal(payload.busiestDay.sessions, 2)
  assert.equal(payload.peakHour, 23)
  assert.equal(payload.months[3], 3)
  assert.equal(payload.linesAdded, 13)
  assert.equal(payload.tokensIn, 15)
  assert.deepEqual(payload.models, [{ name: "qwen3.6", count: 2 }])
  assert.equal(payload.skills[0].name, "grill-me")
  assert.equal(payload.extensions[0].name, "ts")
  assert.equal(payload.voice.title, "Night owl")
})

test("an empty year still encodes a single card", () => {
  const payload = emptyWrapped(2026)
  assert.equal(payload.sessions, 0)
  assert.deepEqual(slidesFor(payload), [{ kind: "empty" }])
})

test("session size summarizes length, tokens, words, and prompts", () => {
  const events = [
    session("opencode", new Date(2026, 1, 1, 10), { durationMs: 60_000, tokensIn: 100, tokensOut: 20, prompts: 1, words: 40 }),
    session("opencode", new Date(2026, 1, 2, 10), { durationMs: 180_000, tokensIn: 50, tokensOut: 10, prompts: 4, words: 80 }),
    session("cursor", new Date(2026, 1, 3, 10), { prompts: 9, words: 10 }),
    session("claude", new Date(2026, 1, 4, 10), {}),
  ]
  const payload = finalizeStats(events, 2026)
  assert.equal(payload.sessionSize.duration.sessions, 2)
  assert.equal(payload.sessionSize.duration.median, 120_000)
  assert.equal(payload.sessionSize.duration.max, 180_000)
  assert.equal(payload.sessionSize.tokens.sessions, 2)
  assert.equal(payload.sessionSize.tokens.median, 90)
  assert.equal(payload.sessionSize.words.total, 130)
  assert.equal(payload.sessionSize.words.sessions, 3)
  assert.equal(payload.sessionSize.prompts.total, 14)
  assert.equal(payload.sessionSize.prompts.max, 9)
  assert.deepEqual(payload.sessionSize.prompts.buckets, [1, 0, 1, 1])
  const kinds = slidesFor(payload).map((slide) => slide.kind)
  assert.equal(kinds[2], "size")
  assert.equal(kinds[3], "prompts")
})

test("slides omit session size when a session did not report it", () => {
  const payload = finalizeStats([
    session("claude", new Date(2026, 0, 4, 11, 0), { project: "demo" }),
  ], 2026)
  assert.equal(payload.sessionSize, undefined)
})

test("slides omit empty skills and tokens", () => {
  const payload = finalizeStats([
    session("claude", new Date(2026, 0, 4, 11, 0), { project: "demo" }),
  ], 2026)
  const kinds = slidesFor(payload).map((slide) => slide.kind === "ranks" ? slide.list : slide.kind)
  assert.equal(kinds.includes("skills"), false)
  assert.equal(kinds.includes("tokens"), false)
  assert.equal(kinds.at(-2), "poster")
  assert.equal(kinds.at(-1), "share")
})

test("voice clamps to the character limits", () => {
  const voice = clampVoice({
    title: "t".repeat(80),
    roast: "r".repeat(200),
    badge: "b".repeat(40),
  })
  assert.equal(voice.title.length, VOICE_LIMITS.title)
  assert.equal(voice.roast.length, VOICE_LIMITS.roast)
  assert.equal(voice.badge.length, VOICE_LIMITS.badge)
})

test("trim shortens lists, then drops tools, then extensions", () => {
  const payload = {
    ...sampleWrapped,
    models: named("model", 5),
    skills: named("skill", 5),
    tools: named("tool", 5),
    projects: named("project", 5),
    extensions: named("ext", 5),
    harnesses: named("harness", 5),
  }
  const measure = (value) => {
    const lists = ["models", "skills", "tools", "projects", "extensions", "harnesses"]
    return 100 + lists.reduce((sum, key) => sum + (value[key]?.length || 0) * 1000, 0)
  }
  const top3 = trimPayload(payload, measure, 20000)
  assert.equal(top3.models.length, 3)
  assert.equal(top3.tools.length, 3)

  const noTools = trimPayload(payload, measure, 16000)
  assert.equal(noTools.tools, undefined)
  assert.equal(noTools.extensions.length, 3)

  const noExtensions = trimPayload(payload, measure, 13000)
  assert.equal(noExtensions.extensions, undefined)
  assert.equal(noExtensions.models.length, 3)

  const totals = trimPayload(payload, measure, 500)
  assert.equal(totals.sessions, sampleWrapped.sessions)
  assert.equal(totals.models, undefined)
  assert.equal(totals.tools, undefined)
})

test("gzip round-trip keeps the sample story under the cap", async () => {
  assert.ok(gzipSize(sampleWrapped) < 6 * 1024)
  const { url, payload } = encodePayload({
    ...sampleWrapped,
    voice: { title: "x".repeat(90), roast: sampleWrapped.voice.roast, badge: sampleWrapped.voice.badge },
  }, "http://localhost:5173/")
  assert.equal(payload.voice.title.length, VOICE_LIMITS.title)
  assert.match(url, /^http:\/\/localhost:5173\/results#[A-Za-z0-9_-]+$/)
  const decoded = await decodeWrapped(url.split("#")[1])
  assert.equal(decoded.sessions, sampleWrapped.sessions)
  assert.equal(decoded.models.length, 5)
  assert.equal(decoded.sessionSize.prompts.median, sampleWrapped.sessionSize.prompts.median)
  assert.equal(decoded.voice.roast, sampleWrapped.voice.roast)
})

function session(harness, at, extra = {}) {
  return { kind: "session", harness, at, ...extra }
}

function named(prefix, count) {
  return Array.from({ length: count }, (_, index) => ({ name: `${prefix}-${index}`, count: count - index }))
}
