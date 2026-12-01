import { useEffect, useState } from "react"
import { readHash } from "./decode.js"
import { Story } from "./story.jsx"

export function Results() {
  const [state, setState] = useState({ status: "loading" })

  useEffect(() => {
    let live = true
    const load = () => {
      readHash(window.location.hash)
        .then((result) => {
          if (live) setState({ status: "ready", ...result })
        })
        .catch(() => {
          if (live) setState({ status: "error" })
        })
    }
    load()
    window.addEventListener("hashchange", load)
    return () => {
      live = false
      window.removeEventListener("hashchange", load)
    }
  }, [])

  if (state.status === "loading") {
    return (
      <main className="stage is-player">
        <section className="device">
          <article className="card" data-tone="black">
            <div className="card-body">
              <h1 className="headline">Opening your year</h1>
            </div>
          </article>
        </section>
      </main>
    )
  }

  if (state.status === "error") {
    return (
      <main className="stage is-player">
        <section className="device">
          <article className="card" data-tone="black">
            <div className="card-body">
              <h1 className="headline">This link could not be read</h1>
              <p className="deck">The hash is missing a story this page understands.</p>
              <a className="share-pill" href="/">Back to the sample</a>
            </div>
          </article>
        </section>
      </main>
    )
  }

  return (
    <main className="stage is-player">
      <Story payload={state.payload} sample={state.sample} />
    </main>
  )
}
