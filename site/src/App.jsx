import { Analytics } from '@vercel/analytics/react'
import { Landing } from "./landing.jsx"
import { Results } from "./results.jsx"

export function App() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/"
  if (path === "/results") return (
    <>
      <Results />
      <Analytics />
    </>
  )
  return (
    <>
      <Landing />
      <Analytics />
    </>
  )
}
