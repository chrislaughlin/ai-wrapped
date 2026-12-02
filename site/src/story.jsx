import { useEffect, useRef, useState } from "react"
import { Backdrop } from "./backdrops.jsx"
import { bindCardMotion } from "./card-motion.js"
import CursorIcon from "@lobehub/icons/es/Cursor/components/Mono.mjs"
import GrokIcon from "@lobehub/icons/es/Grok/components/Mono.mjs"
import ClaudeIcon from "@lobehub/icons/es/Claude/components/Color.mjs"
import CodexIcon from "@lobehub/icons/es/Codex/components/Color.mjs"
import OpenCodeIcon from "@lobehub/icons/es/OpenCode/components/Mono.mjs"
import { formatDay, formatDuration, formatHour, formatNumber, itemLabel, monthName, peakMonth, weekdayName } from "./format.js"
import { posterColumns, slidesFor } from "../../shared/wrapped.mjs"
import { fileTypeIcon } from "./file-types.js"
import { cardImageName, shareCardImage } from "./share-card.js"

const RANK_TONES = ["mint", "yellow", "lavender", "coral"]
const PROMPT_LABELS = ["0–1", "2–3", "4–8", "9+"]

function rankUnit(list) {
  if (list === "harnesses" || list === "models" || list === "projects") return "sessions"
  if (list === "skills" || list === "tools") return "uses"
  if (list === "extensions") return "files tracked"
  return ""
}

export function Story({ payload, sample = false, interactive = true, startAt = 0 }) {
  const slides = slidesFor(payload)
  const [index, setIndex] = useState(Math.min(startAt, slides.length - 1))
  const [shareState, setShareState] = useState("idle")
  const cardRef = useRef(null)
  const busyRef = useRef(false)
  const feedbackTimer = useRef(0)
  const slide = slides[index]
  const tone = toneFor(slide, index)
  const label = shareLabel(slide.kind, interactive ? shareState : "idle")
  const busy = interactive && shareState === "busy"

  useEffect(() => bindCardMotion(cardRef), [index])

  useEffect(() => () => window.clearTimeout(feedbackTimer.current), [])

  useEffect(() => {
    setShareState("idle")
    window.clearTimeout(feedbackTimer.current)
  }, [index])

  useEffect(() => {
    if (!interactive) return undefined
    const onKey = (event) => {
      if (busyRef.current) return
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault()
        setIndex((current) => Math.min(slides.length - 1, current + 1))
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault()
        setIndex((current) => Math.max(0, current - 1))
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [interactive, slides.length])

  function go(next) {
    if (busyRef.current) return
    setIndex(Math.max(0, Math.min(slides.length - 1, next)))
  }

  function showStatus(state) {
    setShareState(state)
    window.clearTimeout(feedbackTimer.current)
    feedbackTimer.current = window.setTimeout(() => setShareState("idle"), 1600)
  }

  async function share(event) {
    event.stopPropagation()
    if (slide.kind === "share") {
      try {
        await navigator.clipboard.writeText(window.location.href)
        showStatus("copied")
      } catch {
        setShareState("failed")
      }
      return
    }
    if (busyRef.current) return
    const card = cardRef.current
    if (!card) return
    busyRef.current = true
    setShareState("busy")
    try {
      const result = await shareCardImage(card, {
        filename: cardImageName(payload.year, slide, index),
        title: `AI Wrapped ${payload.year}`,
      })
      if (result === "saved") showStatus("saved")
      else setShareState("idle")
    } catch {
      setShareState("failed")
    } finally {
      busyRef.current = false
    }
  }

  return (
    <section
      className="device"
      aria-roledescription="story"
      aria-label={sample ? "Sample AI Wrapped" : `AI Wrapped ${payload.year}`}
      onTouchStart={interactive ? rememberTouch : undefined}
      onTouchEnd={interactive ? (event) => swipe(event, go, index) : undefined}
    >
      <article ref={cardRef} className="card" data-tone={tone} data-kind={slide.kind} data-list={slide.list || ""} key={interactive ? index : startAt}>
        <Shapes kind={slide.kind} list={slide.list} payload={payload} />
        <div className="chrome">
          <div className="ticks" role="tablist" aria-label="Story progress">
            {slides.map((item, i) => (
              <button
                key={`${item.kind}-${i}`}
                className={i === index ? "tick on" : "tick"}
                role="tab"
                aria-selected={i === index}
                aria-label={`Card ${i + 1} of ${slides.length}`}
                onClick={(event) => {
                  event.stopPropagation()
                  if (interactive) go(i)
                }}
                tabIndex={interactive ? 0 : -1}
              />
            ))}
          </div>
          {sample ? <span className="sample-flag">Sample</span> : null}
          {interactive ? (
            <a className="close" href="/" aria-label="Close story">
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <path d="M4 4l10 10M14 4 4 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </a>
          ) : null}
        </div>
        <div className={`card-body${slide.kind === "poster" ? " poster" : ""}`}>
          <Slide payload={payload} slide={slide} shareState={shareState} label={label} busy={busy} onShare={share} interactive={interactive} />
        </div>
        {slide.kind === "share" ? null : (
          <div className="share-row">
            {shareState === "failed" ? <p className="share-note" role="status">Could not make the image</p> : null}
            <ShareStatus state={shareState} />
            <ShareButton interactive={interactive} label={label} busy={busy} onShare={share} />
          </div>
        )}
        {interactive ? (
          <>
            <button className="zone left" aria-label="Previous card" onClick={() => go(index - 1)} />
            <button className="zone right" aria-label="Next card" onClick={() => go(index + 1)} />
          </>
        ) : null}
      </article>
    </section>
  )
}

function Slide({ payload, slide, shareState, label, busy, onShare, interactive }) {
  if (slide.kind === "empty") {
    return (
      <>
        <h1 className="headline enter">No sessions in {payload.year}</h1>
        <p className="deck enter">The harnesses this skill reads had nothing in that year.</p>
      </>
    )
  }
  if (slide.kind === "title") {
    return (
      <>
        <h1 className="display enter">{payload.voice?.title || "Your year in agents"}</h1>
        {payload.voice?.roast ? <p className="deck enter">{payload.voice.roast}</p> : null}
      </>
    )
  }
  if (slide.kind === "size") {
    const size = payload.sessionSize || {}
    const rows = []
    if (size.duration) rows.push([formatDuration(size.duration.median), "typical length"])
    if (size.tokens) rows.push([formatNumber(size.tokens.median), "tokens, typical session"])
    if (size.words) rows.push([formatNumber(size.words.median), "words you wrote"])
    return (
      <>
        <h1 className="headline enter">A typical session</h1>
        <ul className="size-stats">
          {rows.map(([value, label]) => (
            <li className="enter" key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
            </li>
          ))}
        </ul>
        {size.duration ? <p className="deck enter">The longest ran {formatDuration(size.duration.max)}.</p> : null}
      </>
    )
  }
  if (slide.kind === "prompts") {
    const prompts = payload.sessionSize.prompts
    return (
      <>
        <p className="display enter">{formatNumber(prompts.median)}</p>
        <h1 className="headline enter">prompts in a typical session</h1>
        <p className="deck enter">
          {formatNumber(prompts.total)} prompts across {formatNumber(prompts.sessions)} sessions.
          {prompts.max > 0 ? ` The longest thread took ${formatNumber(prompts.max)}.` : ""}
        </p>
        <PromptBars buckets={prompts.buckets} />
      </>
    )
  }
  if (slide.kind === "sessions") {
    return (
      <>
        <p className="display enter">{formatNumber(payload.sessions)}</p>
        <h1 className="headline enter">sessions this year</h1>
        <p className="deck enter">{formatNumber(payload.activeDays)} active days<br />{formatNumber(payload.longestStreak)}-day streak</p>
      </>
    )
  }
  if (slide.kind === "busiest") {
    return (
      <>
        <h1 className="headline enter">Your biggest day was {formatDay(payload.busiestDay.date)}</h1>
        <p className="display enter">{formatNumber(payload.busiestDay.sessions)}</p>
        <p className="deck enter">
          sessions that day.
          {payload.busiestWeekday != null ? ` ${weekdayName(payload.busiestWeekday)} is when you show up most.` : ""}
        </p>
      </>
    )
  }
  if (slide.kind === "months") {
    const peak = peakMonth(payload.months)
    return (
      <>
        <YearCalendar months={payload.months} peak={peak} />
        <h1 className="headline enter">{monthName(peak)} was the peak</h1>
        {payload.peakHour != null ? <p className="deck enter">You usually show up at {formatHour(payload.peakHour)}.</p> : null}
      </>
    )
  }
  if (slide.kind === "ranks") {
    const items = payload[slide.list] || []
    const marked = slide.list === "harnesses" || slide.list === "extensions"
    const unit = rankUnit(slide.list)
    return (
      <>
        <h1 className="headline enter">{slide.title}</h1>
        <div className="rank-block">
          {unit ? <p className="rank-unit enter">{unit}</p> : null}
          <ol className="ranks">
            {items.map((item, i) => (
              <li key={`${item.name}-${i}`} className={marked ? "has-mark enter" : "enter"}>
                <span className="rank">#{i + 1}</span>
                {marked ? <RankMark list={slide.list} name={item.name} /> : null}
                <span className="rank-name">{itemLabel(slide.list, item)}</span>
                <span className="rank-count">
                  {formatNumber(item.count)}
                  {unit ? <span className="sr-only"> {unit}</span> : null}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </>
    )
  }
  if (slide.kind === "tokens") {
    const total = (payload.tokensIn || 0) + (payload.tokensOut || 0)
    return (
      <div className="token-stage">
        <div className="token-bar" aria-hidden="true" />
        <div className="token-shards" aria-hidden="true">
          {TOKEN_SHARDS.map((shard) => (
            <span key={shard.id} style={{ "--x": shard.x, "--y": shard.y, "--delay": shard.delay }} />
          ))}
        </div>
        <div className="token-copy">
          <p className="display compact enter">{formatNumber(total)}</p>
          <h1 className="headline enter">tokens through the models</h1>
          <p className="deck enter">{formatNumber(payload.tokensIn)} in. {formatNumber(payload.tokensOut)} out.</p>
        </div>
      </div>
    )
  }
  if (slide.kind === "poster") {
    const columns = posterColumns(payload)
    return (
      <>
        <div className="poster-top">
          <p className="year-rail enter-fade">{payload.year}</p>
          <div>
            <h1 className="headline badge enter">{payload.voice?.badge || "Your year"}</h1>
            <div className="columns">
              {columns.map((column) => (
                <div key={column.label}>
                  <p className="col-label enter">{column.label}</p>
                  {column.items.map((item, i) => (
                    <p className="col-item enter" key={`${column.label}-${item.name}`}>
                      <span>{i + 1}</span>
                      <span>{itemLabel(column.list, item)}</span>
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="poster-stats">
          <p className="enter"><span>Sessions</span><strong>{formatNumber(payload.sessions)}</strong></p>
          <p className="enter"><span>Lines added</span><strong>{formatNumber(payload.linesAdded)}</strong></p>
        </div>
      </>
    )
  }
  return (
    <>
      <h1 className="display enter">{payload.voice?.badge || "Share my wrapped"}</h1>
      <p className="deck enter">The link carries the stats, not your prompts.</p>
      <ShareStatus state={shareState} />
      <ShareButton interactive={interactive} label={label} busy={busy} onShare={onShare} />
      {shareState === "failed" ? <ShareFallback /> : null}
    </>
  )
}

function PromptBars({ buckets = [] }) {
  const counts = PROMPT_LABELS.map((_, index) => Number(buckets[index]) || 0)
  const max = Math.max(...counts, 1)
  return (
    <ol className="prompt-bars" aria-label="Sessions by how many times you prompted">
      {PROMPT_LABELS.map((label, index) => (
        <li className="enter" key={label}>
          <span className="bar-track">
            <span className="bar" style={{ height: counts[index] ? `${Math.max((counts[index] / max) * 100, 8)}%` : "0%" }} />
          </span>
          <span className="bar-count">{formatNumber(counts[index])}</span>
          <span className="bar-label">{label}</span>
        </li>
      ))}
    </ol>
  )
}

function shareLabel(kind, state) {
  if (kind === "share") return state === "copied" ? "Copied" : "Share my wrapped"
  if (state === "busy") return "Preparing…"
  if (state === "saved") return "Saved"
  return "Share this story"
}

function ShareStatus({ state }) {
  const message = state === "copied" ? "Link copied" : state === "saved" ? "Image saved" : ""
  return <span className="sr-only" role="status">{message}</span>
}

function ShareButton({ interactive, label, busy, onShare }) {
  if (!interactive) return <span className="share-pill enter">{label}</span>
  return (
    <button className="share-pill enter" type="button" onClick={onShare} disabled={busy} aria-busy={busy}>
      <UploadIcon />
      {label}
    </button>
  )
}

function ShareFallback() {
  return (
    <input className="share-fallback" readOnly value={window.location.href} aria-label="Story link" onFocus={(event) => event.target.select()} />
  )
}

function YearCalendar({ months = [], peak }) {
  return (
    <ol className="year-cal" aria-label={`Year calendar, ${monthName(peak)} highlighted`}>
      {months.map((count, i) => (
        <li key={monthName(i)} className={[i === peak ? "peak" : count === 0 ? "is-empty" : "", "enter"].filter(Boolean).join(" ")}>
          {monthName(i).slice(0, 3)}
        </li>
      ))}
    </ol>
  )
}

function YearTimeline({ months = [] }) {
  const series = months.length === 12 ? months : Array(12).fill(0)
  const max = Math.max(...series, 1)
  const peak = peakMonth(series)
  const cx = 32
  const step = 48
  const air = 3.6
  const tail = 12
  const ring = 1.1
  const draft = series.map((count, index) => {
    const hot = index === peak && count > 0
    if (hot) {
      const disc = 15.6
      const halo = 20
      return { index, hot, empty: false, disc, halo, edge: halo + ring }
    }
    const radius = count > 0 ? 12.4 + (count / max) * 2.8 : 7.2
    return { index, hot: false, empty: count <= 0, radius, edge: radius + ring }
  })
  const origin = draft[0].edge + air + tail + 2
  const nodes = draft.map((node, index) => ({ ...node, y: origin + index * step }))
  const first = nodes[0]
  const last = nodes[nodes.length - 1]
  const segments = [[first.y - first.edge - air - tail, first.y - first.edge - air]]
  for (let index = 0; index < nodes.length - 1; index += 1) {
    const from = nodes[index].y + nodes[index].edge + air
    const to = nodes[index + 1].y - nodes[index + 1].edge - air
    if (to > from) segments.push([from, to])
  }
  segments.push([last.y + last.edge + air, last.y + last.edge + air + tail])
  const height = last.y + last.edge + air + tail + 2

  return (
    <svg className="timeline" viewBox={`0 0 64 ${height}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {segments.map(([y1, y2], index) => (
        <line key={`spine-${index}`} className="timeline-spine draw" pathLength="1" strokeDasharray="1" strokeDashoffset="1" x1={cx} y1={y1} x2={cx} y2={y2} />
      ))}
      {nodes.map((node) => (
        node.hot ? (
          <g className="pop" key={monthName(node.index)}>
            <circle className="timeline-halo" cx={cx} cy={node.y} r={node.halo} />
            <circle className="timeline-peak beat" cx={cx} cy={node.y} r={node.disc} />
          </g>
        ) : (
          <circle
            key={monthName(node.index)}
            className={node.empty ? "timeline-node is-empty pop" : "timeline-node pop"}
            cx={cx}
            cy={node.y}
            r={node.radius}
          />
        )
      ))}
    </svg>
  )
}

function ModelField({ models = [] }) {
  const items = models.slice(0, 5)
  const max = Math.max(...items.map((item) => item.count), 1)
  return (
    <svg className="model-field" viewBox="0 0 260 150" aria-hidden="true">
      {items.map((item, i) => {
        const radius = 18 + (item.count / max) * 40
        return (
          <circle
            className="pop"
            key={`${item.name}-${i}`}
            cx={72 + i * 36}
            cy={96 - (item.count / max) * 36}
            r={radius}
            fill={i % 2 ? "#ff2f6a" : "#09090b"}
          />
        )
      })}
    </svg>
  )
}

const TOKEN_SHARDS = [
  { id: "n", x: "0px", y: "-120px", delay: "0ms" },
  { id: "ne", x: "108px", y: "-78px", delay: "30ms" },
  { id: "e", x: "140px", y: "6px", delay: "10ms" },
  { id: "se", x: "100px", y: "90px", delay: "40ms" },
  { id: "s", x: "0px", y: "124px", delay: "20ms" },
  { id: "sw", x: "-104px", y: "86px", delay: "50ms" },
  { id: "w", x: "-146px", y: "0px", delay: "15ms" },
  { id: "nw", x: "-100px", y: "-82px", delay: "35ms" },
]

function RankMark({ list, name }) {
  if (list === "harnesses") return <HarnessMark name={name} />
  return <LanguageMark name={name} />
}

const HARNESS_ICONS = {
  cursor: CursorIcon,
  "grok-build": GrokIcon,
  claude: ClaudeIcon,
  codex: CodexIcon,
  opencode: OpenCodeIcon,
}

function HarnessMark({ name }) {
  const Icon = HARNESS_ICONS[name]
  if (Icon) return <Icon className="provider-mark" aria-hidden="true" />
  return (
    <svg className="provider-mark" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="currentColor" />
      <text x="14" y="18" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">{(name || "?").slice(0, 1).toUpperCase()}</text>
    </svg>
  )
}

function LanguageMark({ name }) {
  const raw = String(name || "").replace(/^\./, "")
  const src = fileTypeIcon(raw)
  if (src) return <img className="lang-mark" src={src} alt="" aria-hidden="true" />
  const label = raw.slice(0, 5) || "?"
  return (
    <svg className="lang-mark" viewBox="0 0 32 36" aria-hidden="true">
      <path d="M5 2h13l9 9v21a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="#16141c" />
      <path d="M18 2v9h9" fill="#fff" opacity="0.92" />
      <text x="16" y="29" textAnchor="middle" fontSize={label.length > 4 ? 6 : label.length > 2 ? 7 : 10} fontWeight="800" fill="#fff">{label}</text>
    </svg>
  )
}

function sceneryFor(kind, list) {
  if (kind === "size") return "size"
  if (kind === "prompts") return "prompts"
  if (kind === "months") return "months"
  if (kind === "tokens") return "tokens"
  if (kind === "ranks" && list && list !== "models") return list
  return ""
}

function Shapes({ kind, list, payload }) {
  if (kind === "poster") {
    return (
      <div className="shapes" aria-hidden="true">
        <div className="art-in">
          <div className="dots"><div className="dots-drift" /></div>
        </div>
      </div>
    )
  }
  if (kind === "sessions") {
    return (
      <div className="shapes" aria-hidden="true">
        <div className="art-in">
          <YearTimeline months={payload.months} />
        </div>
      </div>
    )
  }
  if (kind === "ranks" && list === "models") {
    return (
      <div className="shapes" aria-hidden="true">
        <div className="art-in">
          <ModelField models={payload.models} />
        </div>
      </div>
    )
  }
  const scenery = sceneryFor(kind, list)
  if (scenery) {
    return (
      <div className="shapes" aria-hidden="true">
        <div className="art-in">
          <Backdrop motion={scenery} />
        </div>
      </div>
    )
  }
  if (kind === "title" || kind === "busiest" || kind === "share" || kind === "empty") {
    return (
      <div className="shapes" aria-hidden="true">
        <div className="art-in">
          <svg className="ribbon" viewBox="0 0 400 260">
            <g className="drift">
              <path d="M-30 48C70 10 130 130 210 86c78-42 108 48 220 8v72c-96 48-150-28-214 18-78 56-150-20-246 18Z" fill="#ff2f6a" />
              <path d="M-20 132c86-36 150 70 236 18 70-42 110 36 194-4v58c-78 42-140-20-204 22-78 50-140-8-226 16Z" fill="#ff5a36" />
            </g>
          </svg>
        </div>
      </div>
    )
  }
  return (
    <div className="shapes" aria-hidden="true">
      <div className="art-in">
        <svg className="stairs" viewBox="0 0 220 150">
          {[0, 1, 2, 3, 4].map((step) => (
            <rect key={step} x={step * 32} y={118 - step * 22} width="78" height="16" rx="2" fill={step % 2 ? "#ff2f6a" : "#09090b"} opacity={step % 2 ? 1 : 0.9} />
          ))}
        </svg>
      </div>
    </div>
  )
}

function UploadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.5v8.2M4.8 4.7 8 1.5l3.2 3.2M2.5 10.5v2.2c0 .7.6 1.3 1.3 1.3h8.4c.7 0 1.3-.6 1.3-1.3v-2.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Seal() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="16" fill="#09090b" />
      <circle cx="18" cy="18" r="8" fill="none" stroke="#ffe14a" strokeWidth="3" />
      <circle cx="18" cy="18" r="3.2" fill="#ff3b78" />
    </svg>
  )
}

function toneFor(slide, index) {
  if (slide.kind === "sessions") return "yellow"
  if (slide.kind === "size") return "mint"
  if (slide.kind === "prompts") return "lavender"
  if (slide.kind === "months") return "coral"
  if (slide.kind === "poster") return "paper"
  if (slide.kind === "ranks") return RANK_TONES[index % RANK_TONES.length]
  if (slide.kind === "tokens") return "lavender"
  return "black"
}

let touchX = 0
function rememberTouch(event) {
  touchX = event.changedTouches[0]?.clientX || 0
}
function swipe(event, go, index) {
  const next = event.changedTouches[0]?.clientX || 0
  const delta = next - touchX
  if (delta < -48) go(index + 1)
  if (delta > 48) go(index - 1)
}
