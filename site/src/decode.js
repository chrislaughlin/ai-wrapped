import { decodeWrapped } from "../../shared/decode.mjs"
import { sampleWrapped } from "../../shared/wrapped.mjs"

export async function readHash(hash) {
  const raw = String(hash || "").replace(/^#/, "").trim()
  if (!raw) return { payload: sampleWrapped, sample: true }
  const payload = await decodeWrapped(raw)
  return { payload, sample: false }
}
