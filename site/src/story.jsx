import { useEffect, useState } from "react"
import { formatDay, formatHour, formatNumber, itemLabel, monthName, peakMonth, weekdayName } from "./format.js"
import { posterColumns, slidesFor } from "../../shared/wrapped.mjs"

const RANK_TONES = ["mint", "yellow", "lavender", "coral"]

export function Story({ payload, sample = false, interactive = true, startAt = 0 }) {
  const slides = slidesFor(payload)
  const [index, setIndex] = useState(Math.min(startAt, slides.length - 1))
  const [copied, setCopied] = useState(false)
  const [shareFailed, setShareFailed] = useState(false)
  const slide = slides[index]
  const tone = toneFor(slide, index)

  useEffect(() => {
    if (!interactive) return undefined
    const onKey = (event) => {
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
    setIndex(Math.max(0, Math.min(slides.length - 1, next)))
  }

  async function share(event) {
    event.stopPropagation()
    const url = window.location.href
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setShareFailed(false)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setShareFailed(true)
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
      <article className="card" data-tone={tone} key={interactive ? index : startAt}>
        <Shapes kind={slide.kind} />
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
          <Slide payload={payload} slide={slide} copied={copied} shareFailed={shareFailed} onShare={share} interactive={interactive} />
        </div>
        {slide.kind === "share" ? null : (
          <div className="share-row">
            {shareFailed ? <ShareFallback /> : <ShareButton interactive={interactive} copied={copied} onShare={share} />}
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

function Slide({ payload, slide, copied, shareFailed, onShare, interactive }) {
  if (slide.kind === "empty") {
    return (
      <>
        <h1 className="headline">No sessions in {payload.year}</h1>
        <p className="deck">The harnesses this skill reads had nothing in that year.</p>
      </>
    )
  }
  if (slide.kind === "title") {
    return (
      <>
        <h1 className="display">{payload.voice?.title || "Your year in agents"}</h1>
        {payload.voice?.roast ? <p className="deck">{payload.voice.roast}</p> : null}
      </>
    )
  }
  if (slide.kind === "sessions") {
    return (
      <>
        <p className="display">{formatNumber(payload.sessions)}</p>
        <h1 className="headline">sessions this year</h1>
        <p className="deck">{formatNumber(payload.activeDays)} active days<br />{formatNumber(payload.longestStreak)}-day streak</p>
      </>
    )
  }
  if (slide.kind === "busiest") {
    return (
      <>
        <h1 className="headline">Your biggest day was {formatDay(payload.busiestDay.date)}</h1>
        <p className="display">{formatNumber(payload.busiestDay.sessions)}</p>
        <p className="deck">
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
        <MonthRing months={payload.months} peak={peak} />
        <h1 className="headline">{monthName(peak)} was the peak</h1>
        {payload.peakHour != null ? <p className="deck">You usually show up at {formatHour(payload.peakHour)}.</p> : null}
      </>
    )
  }
  if (slide.kind === "ranks") {
    const items = payload[slide.list] || []
    return (
      <>
        <h1 className="headline">{slide.title}</h1>
        <ol className="ranks">
          {items.map((item, i) => (
            <li key={`${item.name}-${i}`}>
              <span className="rank">#{i + 1}</span>
              <span className="rank-name">{itemLabel(slide.list, item)}</span>
              <span className="rank-count">{formatNumber(item.count)}</span>
            </li>
          ))}
        </ol>
      </>
    )
  }
  if (slide.kind === "tokens") {
    return (
      <>
        <p className="display compact">{formatNumber((payload.tokensIn || 0) + (payload.tokensOut || 0))}</p>
        <h1 className="headline">tokens through the models</h1>
        <p className="deck">{formatNumber(payload.tokensIn)} in. {formatNumber(payload.tokensOut)} out.</p>
      </>
    )
  }
  if (slide.kind === "poster") {
    const columns = posterColumns(payload)
    return (
      <>
        <div className="poster-top">
          <p className="year-rail">{payload.year}</p>
          <div>
            <h1 className="headline badge">{payload.voice?.badge || "Your year"}</h1>
            <div className="columns">
              {columns.map((column) => (
                <div key={column.label}>
                  <p className="col-label">{column.label}</p>
                  {column.items.map((item, i) => (
                    <p className="col-item" key={`${column.label}-${item.name}`}>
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
          <p><span>Sessions</span><strong>{formatNumber(payload.sessions)}</strong></p>
          <p><span>Lines added</span><strong>{formatNumber(payload.linesAdded)}</strong></p>
        </div>
      </>
    )
  }
  return (
    <>
      <h1 className="display">{payload.voice?.badge || "Share this story"}</h1>
      <p className="deck">The link carries the stats, not your prompts.</p>
      <ShareButton interactive={interactive} copied={copied} onShare={onShare} />
      {shareFailed ? <ShareFallback /> : null}
    </>
  )
}

function ShareButton({ interactive, copied, onShare }) {
  if (!interactive) return <span className="share-pill">Share this story</span>
  return (
    <button className="share-pill" type="button" onClick={onShare}>
      <UploadIcon />
      {copied ? "Copied" : "Share this story"}
    </button>
  )
}

function ShareFallback() {
  return (
    <input className="share-fallback" readOnly value={window.location.href} aria-label="Story link" onFocus={(event) => event.target.select()} />
  )
}

function MonthRing({ months, peak }) {
  const radius = 78
  const circumference = 2 * Math.PI * radius
  return (
    <div className="ring-wrap">
      <svg viewBox="0 0 220 220" role="img" aria-label={`Sessions by month, peak in ${monthName(peak)}`}>
        {months.map((count, i) => {
          const slice = circumference / 12
          const dash = slice * 0.78
          const hot = i === peak && count > 0
          return (
            <circle
              key={monthName(i)}
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke={hot ? "#ff2f6a" : "currentColor"}
              strokeWidth={hot ? 22 : 14}
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference - dash}`}
              transform={`rotate(${i * 30 - 90} 110 110)`}
              opacity={count === 0 ? 0.28 : 1}
            />
          )
        })}
        <text className="ring-label" x="110" y="106" textAnchor="middle">{monthName(peak).slice(0, 3)}</text>
        <text className="ring-label" x="110" y="128" textAnchor="middle">peak</text>
      </svg>
    </div>
  )
}

function Shapes({ kind }) {
  if (kind === "poster") return <div className="shapes"><div className="dots" /></div>
  if (kind === "months" || kind === "tokens" || kind === "ranks") return null
  if (kind === "title" || kind === "busiest" || kind === "share" || kind === "empty") {
    return (
      <div className="shapes" aria-hidden="true">
        <svg className="ribbon" viewBox="0 0 400 260">
          <path d="M-30 48C70 10 130 130 210 86c78-42 108 48 220 8v72c-96 48-150-28-214 18-78 56-150-20-246 18Z" fill="#ff2f6a" />
          <path d="M-20 132c86-36 150 70 236 18 70-42 110 36 194-4v58c-78 42-140-20-204 22-78 50-140-8-226 16Z" fill="#ff5a36" />
        </svg>
      </div>
    )
  }
  return (
    <div className="shapes" aria-hidden="true">
      <svg className="stairs" viewBox="0 0 220 150">
        {[0, 1, 2, 3, 4].map((step) => (
          <rect key={step} x={step * 32} y={118 - step * 22} width="78" height="16" rx="2" fill={step % 2 ? "#ff2f6a" : "#09090b"} opacity={step % 2 ? 1 : 0.9} />
        ))}
      </svg>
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
