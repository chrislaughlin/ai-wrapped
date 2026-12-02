function Anchor({ style, className = "", children }) {
  return (
    <span className={`anchor ${className}`.trim()} style={style}>
      <span className="center">
        <span className="bloom">{children}</span>
      </span>
    </span>
  )
}

function Spark({ style, size, accent = false }) {
  return (
    <Anchor className="spark" style={style}>
      <span className="live">
        <i className={accent ? "diamond" : "diamond is-ink"} style={{ width: size, height: size }} />
      </span>
    </Anchor>
  )
}

function Bolt({ style, size }) {
  const stroke = Math.max(8, Math.round(size * 0.12))
  return (
    <Anchor style={style}>
      <span className="spin bolt" style={{ width: size, height: size, borderWidth: stroke, borderRadius: size * 0.2 }}>
        <i className="spin-rev core" style={{ width: size * 0.32, height: size * 0.32 }} />
      </span>
    </Anchor>
  )
}

function Win({ style, width, height }) {
  return (
    <Anchor className="window" style={style}>
      <span className="live win" style={{ width, height }}>
        <i className="titlebar" />
      </span>
    </Anchor>
  )
}

function Sheet({ style }) {
  return (
    <Anchor className="page" style={style}>
      <span className="live file" />
    </Anchor>
  )
}

function Bubble({ style, width, height, accent = true }) {
  return (
    <Anchor className="bubble" style={style}>
      <span className={accent ? "live bubble-shape" : "live bubble-shape is-ink"} style={{ width, height }} />
    </Anchor>
  )
}

function Orbits({ style, rings }) {
  const outer = Math.max(...rings.map((ring) => ring.size))
  return (
    <Anchor style={style}>
      <span className="orbit-stage" style={{ width: outer, height: outer }}>
        {rings.map((ring) => (
          <span className="ring-slot" key={ring.size} style={{ width: ring.size, height: ring.size }}>
            <span className={ring.reverse ? "spin-rev ring" : "spin ring"}>
              <i className={ring.hot ? "planet hot" : "planet"} />
            </span>
          </span>
        ))}
        <i className="hub" />
      </span>
    </Anchor>
  )
}

function Bit({ style, size, accent = false }) {
  return (
    <Anchor className="bit" style={style}>
      <span className={accent ? "live token-bit" : "live token-bit is-ink"} style={{ width: size, height: size }} />
    </Anchor>
  )
}

function Skills() {
  return (
    <>
      <Spark style={{ top: 108, right: 42 }} size={40} accent />
      <Spark style={{ top: 68, right: 108 }} size={16} />
      <Spark style={{ top: 164, right: 18 }} size={22} />
      <Spark style={{ top: 154, right: 96 }} size={12} accent />
      <Spark style={{ bottom: 52, left: 40 }} size={28} />
      <Spark style={{ bottom: 28, left: 16 }} size={12} accent />
      <Spark style={{ bottom: 78, left: 78 }} size={10} accent />
    </>
  )
}

function Tools() {
  return (
    <>
      <Bolt style={{ top: 132, right: 28 }} size={104} />
      <Bolt style={{ top: 196, right: 118 }} size={52} />
      <Bolt style={{ bottom: 46, left: 40 }} size={68} />
    </>
  )
}

function Projects() {
  return (
    <>
      <Win style={{ top: 124, right: 28 }} width={186} height={112} />
      <Win style={{ top: 178, right: 86 }} width={146} height={92} />
      <Win style={{ bottom: 116, left: 80 }} width={116} height={76} />
    </>
  )
}

function Harnesses() {
  return (
    <>
      <Orbits
        style={{ top: 158, right: 64 }}
        rings={[
          { size: 86, hot: true },
          { size: 132, reverse: true },
          { size: 184 },
        ]}
      />
      <Orbits
        style={{ bottom: 58, left: 42 }}
        rings={[
          { size: 58, reverse: true, hot: true },
          { size: 96 },
        ]}
      />
    </>
  )
}

function Languages() {
  return (
    <>
      <Sheet style={{ top: 108, right: 72 }} />
      <Sheet style={{ top: 156, right: 30 }} />
      <Sheet style={{ top: 186, right: 108 }} />
      <Sheet style={{ bottom: 112, left: 36 }} />
      <Sheet style={{ bottom: 64, left: 84 }} />
    </>
  )
}

function Size() {
  return (
    <Anchor style={{ top: 132, right: 96 }}>
      <span className="timer">
        <span className="spin face" />
        <span className="spin-rev dashes" />
        <i className="hub" />
      </span>
    </Anchor>
  )
}

function Prompts() {
  return (
    <>
      <Bubble style={{ top: 104, right: 78 }} width={112} height={48} />
      <Bubble style={{ top: 158, right: 40 }} width={74} height={36} accent={false} />
      <Bubble style={{ bottom: 112, left: 72 }} width={96} height={42} />
      <Bubble style={{ bottom: 68, left: 30 }} width={62} height={32} accent={false} />
    </>
  )
}

function Months() {
  return (
    <Anchor style={{ left: "50%", bottom: 146 }}>
      <span className="dial">
        <span className="spin">
          {Array.from({ length: 12 }, (_, index) => (
            <i
              key={index}
              className={index === 5 ? "dial-mark hot" : index % 3 === 0 ? "dial-mark major" : "dial-mark"}
              style={{ "--a": `${index * 30}deg` }}
            />
          ))}
          <i className="sweep" />
        </span>
        <i className="hub" />
      </span>
    </Anchor>
  )
}

function Tokens() {
  return (
    <>
      <Bit style={{ top: 78, left: 28 }} size={20} accent />
      <Bit style={{ top: 64, right: 24 }} size={28} />
      <Bit style={{ top: 132, right: 78 }} size={14} accent />
      <Bit style={{ top: 150, left: 22 }} size={16} />
      <Bit style={{ bottom: 48, right: 28 }} size={24} accent />
      <Bit style={{ bottom: 36, left: 26 }} size={18} />
      <Bit style={{ bottom: 92, left: 62 }} size={12} accent />
    </>
  )
}

const SCENES = {
  skills: Skills,
  tools: Tools,
  projects: Projects,
  harnesses: Harnesses,
  extensions: Languages,
  size: Size,
  prompts: Prompts,
  months: Months,
  tokens: Tokens,
}

export function Backdrop({ motion }) {
  const Scene = SCENES[motion]
  if (!Scene) return null
  return (
    <div className="backdrop" data-motion={motion}>
      <Scene />
    </div>
  )
}
