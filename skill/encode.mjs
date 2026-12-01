import zlib from "node:zlib"
import { COMPRESSED_LIMIT, clampVoice, trimPayload } from "../shared/wrapped.mjs"

export function gzipSize(payload) {
  return zlib.gzipSync(Buffer.from(JSON.stringify(payload))).length
}

export function encodePayload(payload, baseUrl) {
  const prepared = {
    ...payload,
    voice: clampVoice(payload.voice),
  }
  const trimmed = trimPayload(prepared, gzipSize, COMPRESSED_LIMIT)
  const gzip = zlib.gzipSync(Buffer.from(JSON.stringify(trimmed)))
  const hash = gzip.toString("base64").replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "")
  const base = String(baseUrl || "").replace(/\/+$/, "")
  return {
    payload: trimmed,
    url: `${base}/results#${hash}`,
  }
}
