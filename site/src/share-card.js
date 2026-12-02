import { domToBlob } from "modern-screenshot"

// Player chrome stays in the layout so the picture matches the card, but it is
// not part of the story. Entrance tweens are forced to their settled frame
// because a capture can land mid-animation.
const HIDDEN = ".chrome, .zone, .share-row"

export async function cardToBlob(card) {
  const rect = card.getBoundingClientRect()
  const width = Math.round(rect.width)
  const height = Math.round(rect.height)
  if (width < 20 || height < 20) throw new Error("Card is not on screen")
  const scale = Math.min(3, Math.max(2, window.devicePixelRatio || 2))
  return domToBlob(card, {
    width,
    height,
    scale,
    backgroundColor: getComputedStyle(card).backgroundColor,
    onCloneNode(clone) {
      if (!(clone instanceof HTMLElement)) return
      clone.style.setProperty("position", "relative", "important")
      clone.querySelectorAll(HIDDEN).forEach((node) => {
        node.style.setProperty("visibility", "hidden", "important")
      })
      clone.querySelectorAll(".enter, .enter-fade, .art-in").forEach((node) => {
        node.style.setProperty("opacity", "1", "important")
      })
      clone.querySelectorAll(".enter, .art-in, .bloom, .pop, .prompt-bars .bar").forEach((node) => {
        node.style.setProperty("transform", "none", "important")
      })
      clone.querySelectorAll(".draw").forEach((node) => {
        node.style.setProperty("stroke-dashoffset", "0", "important")
      })
      // The token bar bursts and fades. A capture mid-burst covers the numbers,
      // so the picture keeps the settled card.
      clone.querySelectorAll(".token-bar, .token-shards span").forEach((node) => {
        node.style.setProperty("animation", "none", "important")
        node.style.setProperty("opacity", "0", "important")
      })
    },
  })
}

export function cardImageName(year, slide, index) {
  const list = slide.list ? `-${slide.list}` : ""
  const safeYear = String(year || "story").replace(/[^\w.-]+/g, "")
  return `ai-wrapped-${safeYear}-${index + 1}-${slide.kind}${list}.png`
}

export async function shareCardImage(card, { filename, title }) {
  const blob = await cardToBlob(card)
  const file = new File([blob], filename, { type: "image/png" })
  const data = { files: [file], title }
  if (typeof navigator.canShare === "function" && navigator.canShare(data)) {
    try {
      await navigator.share(data)
      return "shared"
    } catch (error) {
      if (error?.name === "AbortError") return "aborted"
    }
  }
  downloadBlob(blob, filename)
  return "saved"
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
