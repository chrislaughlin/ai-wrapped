export async function decodeWrapped(base64url) {
  const bytes = base64UrlToBytes(base64url)
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))
  const text = await new Response(stream).text()
  const payload = JSON.parse(text)
  if (!payload || payload.version !== 1 || typeof payload.year !== "number") {
    throw new Error("This link is from a different Wrapped.")
  }
  return payload
}

export function base64UrlToBytes(value) {
  const source = String(value || "").replace(/^#/, "").trim()
  if (!source) throw new Error("Missing payload")
  const pad = source.length % 4 === 0 ? "" : "=".repeat(4 - (source.length % 4))
  const binary = atob(source.replace(/-/g, "+").replace(/_/g, "/") + pad)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}
