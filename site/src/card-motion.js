import { animate, createScope, stagger } from "animejs"

const OUT = "outExpo"
const LOOP = "inOutSine"

// Entrance tweens bring type and art into the card. Backdrop loops keep
// running for as long as that card stays on screen.
export function bindCardMotion(rootRef) {
  const root = rootRef.current
  if (!root) return () => {}

  const scope = createScope({
    root: rootRef,
    mediaQueries: { reduce: "(prefers-reduced-motion: reduce)" },
  }).add((self) => {
    if (self.matches.reduce) return

    const nodes = (selector) => [...root.querySelectorAll(selector)]
    const play = (targets, params) => {
      if (targets.length) animate(targets, params)
    }

    const held = new Set(nodes(".token-copy .enter"))
    play(nodes(".card-body .enter, .share-row .enter").filter((node) => !held.has(node)), {
      opacity: [0, 1],
      y: [22, 0],
      delay: stagger(42, { start: 70 }),
      duration: 640,
      ease: OUT,
    })
    play(nodes(".enter-fade"), {
      opacity: [0, 1],
      delay: stagger(40, { start: 70 }),
      duration: 640,
      ease: OUT,
    })
    play([...held], {
      opacity: [0, 1],
      y: [14, 0],
      delay: stagger(64, { start: 760 }),
      duration: 520,
      ease: OUT,
    })
    play(nodes(".prompt-bars .bar"), {
      scaleY: [0, 1],
      delay: stagger(60, { start: 220 }),
      duration: 700,
      ease: OUT,
    })
    play(nodes(".bloom"), {
      scale: [0, 1],
      delay: stagger(48, { start: 30 }),
      duration: 680,
      ease: "outBack",
    })
    play(nodes(".pop"), {
      scale: [0, 1],
      delay: stagger(40, { start: 120 }),
      duration: 540,
      ease: "outBack",
    })
    play(nodes(".draw"), {
      strokeDashoffset: [1, 0],
      delay: stagger(26, { start: 80 }),
      duration: 480,
      ease: OUT,
    })

    const art = root.querySelector(".art-in")
    if (art) {
      const fromX = root.querySelector(".ribbon") ? -64 : root.querySelector(".timeline") ? 26 : 0
      animate(art, {
        opacity: [0, 1],
        x: [fromX, 0],
        duration: 780,
        ease: OUT,
      })
    }

    play(nodes(".ribbon .drift"), {
      y: [-12, 16],
      duration: 4200,
      loop: true,
      alternate: true,
      ease: LOOP,
    })
    play(nodes(".beat"), {
      scale: [1, 1.18],
      duration: 1100,
      loop: true,
      alternate: true,
      ease: LOOP,
    })
    const field = root.querySelector(".model-field")
    if (field) {
      animate(field, {
        y: [-6, 8],
        duration: 3400,
        loop: true,
        alternate: true,
        ease: LOOP,
      })
    }
    const dots = root.querySelector(".dots-drift")
    if (dots) {
      animate(dots, {
        y: [0, -28],
        duration: 1800,
        loop: true,
        ease: "linear",
      })
    }

    const motion = root.querySelector(".backdrop")?.dataset.motion
    if (motion === "skills") {
      play(nodes(".spark .live"), {
        rotate: [-14, 14],
        scale: [0.86, 1.12],
        delay: stagger(80),
        duration: 1800,
        loop: true,
        alternate: true,
        ease: LOOP,
      })
    }
    if (motion === "tools" || motion === "size" || motion === "months" || motion === "harnesses") {
      const spinDuration = motion === "size" ? 3200 : motion === "months" ? 18000 : motion === "harnesses" ? 7000 : 6400
      play(nodes(".spin"), {
        rotate: 360,
        duration: stagger(1600, { start: spinDuration }),
        loop: true,
        ease: "linear",
      })
      play(nodes(".spin-rev"), {
        rotate: -360,
        duration: stagger(1400, { start: Math.round(spinDuration * 0.72) }),
        loop: true,
        ease: "linear",
      })
    }
    if (motion === "projects") {
      play(nodes(".window .live"), {
        y: [-14, 16],
        delay: stagger(160),
        duration: 3200,
        loop: true,
        alternate: true,
        ease: LOOP,
      })
    }
    if (motion === "extensions") {
      play(nodes(".page .live"), {
        y: [-16, 18],
        rotate: [-8, 8],
        delay: stagger(110),
        duration: stagger(480, { start: 2600 }),
        loop: true,
        alternate: true,
        ease: LOOP,
      })
    }
    if (motion === "prompts") {
      play(nodes(".bubble .live"), {
        y: [-18, 20],
        delay: stagger(140),
        duration: stagger(360, { start: 2400 }),
        loop: true,
        alternate: true,
        ease: LOOP,
      })
    }
    if (motion === "tokens") {
      play(nodes(".bit .live"), {
        y: [-20, 22],
        rotate: [-18, 18],
        delay: stagger(90),
        duration: stagger(420, { start: 2200 }),
        loop: true,
        alternate: true,
        ease: LOOP,
      })
    }
  })

  return () => scope.revert()
}
