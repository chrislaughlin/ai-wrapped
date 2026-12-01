import { sampleWrapped, slidesFor } from "../../shared/wrapped.mjs"
import { Seal, Story } from "./story.jsx"

const previewIndexes = [0, 1, 3, 5, 11]

export function Landing() {
  const slides = slidesFor(sampleWrapped)
  const frames = previewIndexes.filter((index) => index < slides.length)
  return (
    <main className="stage landing">
      <header className="landing-bar">
        <div className="brand"><Seal /> AI Wrapped</div>
        <div className="brand">{sampleWrapped.year}</div>
      </header>
      <section className="landing-copy">
        <h1>The year your agents put in.</h1>
        <p>Sessions, models, skills, and tools, folded into one story. The link carries the counts. Your prompts stay on the machine.</p>
        <a className="play" href="/results">Play the sample</a>
      </section>
      <div className="phone-row">
        {frames.map((index) => (
          <a className="phone" href="/results" key={index} aria-label={`Play sample card ${index + 1}`}>
            <div className="phone-screen">
              <Story payload={sampleWrapped} sample interactive={false} startAt={index} />
            </div>
          </a>
        ))}
      </div>
      <section className="install">
        <h2>Run it on your sessions</h2>
        <ol>
          <li>
            <span className="step-no">1. Install the skill</span>
            <span>From a checkout of this repo, into the harness you will run it from.</span>
            <code className="command">npx skills add .</code>
          </li>
          <li>
            <span className="step-no">2. Ask the agent</span>
            <span>Tell it to run AI Wrapped. It counts the year, then writes a title, a roast, and a badge.</span>
          </li>
          <li>
            <span className="step-no">3. Open the link</span>
            <span>The URL it prints opens this story. The hash is the whole Wrapped.</span>
          </li>
        </ol>
      </section>
    </main>
  )
}
