/**
 * Drawings for the two projects that have no photographs, in the site's
 * cyanotype style: white lines on cobalt. They are diagrams of what the
 * project page describes, not pictures of anything.
 */

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.25, vectorEffect: 'non-scaling-stroke' as const }

/** Importing: the long route the bikes took to an Irish shop, and the direct one. */
export function RoutePlate() {
  // factory, European company, United States, Europe again, Irish retail
  const pts: [number, number][] = [
    [64, 214],
    [150, 96],
    [258, 150],
    [300, 78],
    [348, 196],
  ]
  const path = `M${pts.map((p) => p.join(' ')).join(' L')}`
  return (
    <svg className="plate__svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d={path} {...S} strokeDasharray="5 5" opacity="0.75" />
      <path d={`M${pts[0].join(' ')} L${pts[4].join(' ')}`} {...S} strokeWidth={2} />
      {pts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={i === 0 || i === 4 ? 9 : 6} {...S} fill="#1747c8" />
          <text x={x} y={y - 16} textAnchor="middle" className="plate__n">
            {i + 1}
          </text>
        </g>
      ))}
      <path d="M64 252v12M348 252v12M64 258h284" {...S} opacity="0.75" />
    </svg>
  )
}

/** Printbot: one job through each stage, from a request to a print. */
export function PipelinePlate() {
  const xs = [40, 110, 180, 250, 320]
  return (
    <svg className="plate__svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {xs.map((x, i) => (
        <g key={x}>
          <rect
            x={x}
            y={124}
            width={40}
            height={52}
            {...S}
            fill="#1747c8"
            strokeDasharray={i === 4 ? '4 4' : undefined}
          />
          <text x={x + 20} y={110} textAnchor="middle" className="plate__n">
            {i + 1}
          </text>
          {i < 4 ? <path d={`M${x + 40} 150h30M${x + 64} 145l6 5-6 5`} {...S} /> : null}
        </g>
      ))}
      <path d="M40 206v12M360 206v12M40 212h320" {...S} opacity="0.75" />
      <path d="M60 176v24M60 200h280v-24" {...S} opacity="0.4" strokeDasharray="2 4" />
    </svg>
  )
}

export function plateFor(slug: string) {
  if (slug === 'electric-dirt-bike-importing') return RoutePlate
  if (slug === 'printbot') return PipelinePlate
  return null
}

/** A drawing plate in a box of the given shape. */
export function Plate({ slug, ratio = 4 / 3 }: { slug: string; ratio?: number }) {
  const Drawing = plateFor(slug)
  if (!Drawing) return null
  return (
    <span className="plate" style={{ aspectRatio: String(ratio) }}>
      <span className="plate__chart" aria-hidden="true" />
      <Drawing />
    </span>
  )
}
