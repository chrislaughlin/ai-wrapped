const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const HARNESSES = { cursor: "Cursor", "grok-build": "Grok Build", opencode: "OpenCode", codex: "Codex", claude: "Claude" }

export function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(Number(value) || 0)
}

export function formatDuration(ms) {
  const n = Number(ms)
  if (!Number.isFinite(n) || n <= 0) return ""
  const minutes = Math.round(n / 60000)
  if (minutes < 1) return "under a minute"
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours < 48) return rest ? `${hours} hr ${rest} min` : `${hours} hr`
  const days = Math.max(2, Math.round(hours / 24))
  return `${days} days`
}

export function formatHour(hour) {
  if (hour == null) return ""
  const suffix = hour >= 12 ? "pm" : "am"
  const face = hour % 12 || 12
  return `${face}${suffix}`
}

export function formatDay(iso) {
  if (!iso) return ""
  const [year, month, day] = iso.split("-").map(Number)
  return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "long", day: "numeric" })
}

export function monthName(index) {
  return MONTHS[index] || ""
}

export function weekdayName(index) {
  return WEEKDAYS[index] || ""
}

export function itemLabel(list, item) {
  if (list === "harnesses") return HARNESSES[item.name] || item.name
  if (list === "extensions") return `.${item.name}`
  return item.name
}

export function peakMonth(months = []) {
  let index = 0
  let best = -1
  months.forEach((count, i) => {
    if (count > best) {
      best = count
      index = i
    }
  })
  return index
}
