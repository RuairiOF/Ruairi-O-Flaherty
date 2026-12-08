import type { SpanRow } from '../../content/derived'

export type TimelineRow = SpanRow

/** Today, in years (2026.93 is early December 2026). */
export function yearNow(d = new Date()): number {
  const start = Date.UTC(d.getUTCFullYear(), 0, 1)
  const end = Date.UTC(d.getUTCFullYear() + 1, 0, 1)
  return d.getUTCFullYear() + (d.getTime() - start) / (end - start)
}

/**
 * Roles drawn to scale against the years, like a programme chart: one row
 * each, a bar for the time it ran, and a dashed line for today.
 */
export function Timeline({ rows, from, to }: { rows: TimelineRow[]; from: number; to: number }) {
  const now = yearNow()
  const end = Math.max(to, Math.ceil(now))
  const x = (y: number) => `${(((y - from) / (end - from)) * 100).toFixed(3)}%`
  const years: number[] = []
  for (let y = from; y <= end; y++) years.push(y)
  const quarters: number[] = []
  for (let q = from; q < end; q += 0.25) if (q % 1 !== 0) quarters.push(q)
  return (
    <figure className="tl" aria-label={`Timeline from ${from} to today`}>
      <div className="tl__axis" aria-hidden="true">
        <div className="tl__track">
          {quarters.map((q) => (
            <span key={q} className="tl__tick" style={{ left: x(q) }} />
          ))}
          {years.map((y, i) => (
            <span
              key={y}
              className={`tl__tick tl__tick--year${i === 0 ? ' is-first' : ''}${i === years.length - 1 ? ' is-last' : ''}`}
              style={{ left: x(y) }}
            >
              <span className="tl__year num">{y}</span>
            </span>
          ))}
        </div>
      </div>
      <ol className="tl__rows">
        {rows.map((r) => {
          const a = r.span[0]
          const b = r.span[1] === 'now' ? now : r.span[1]
          return (
            <li key={r.key} className="tl__row">
              <p className="tl__label">
                {r.label}
                {r.sub ? (
                  <>
                    {' '}
                    <span className="tl__sub">{r.sub}</span>
                  </>
                ) : null}
              </p>
              <div className="tl__track" aria-hidden="true">
                <span
                  className={`tl__bar${r.span[1] === 'now' ? ' is-ongoing' : ''}`}
                  style={{ left: x(a), width: `calc(${x(b)} - ${x(a)})` }}
                />
              </div>
            </li>
          )
        })}
      </ol>
      <div className="tl__now" aria-hidden="true">
        <div className="tl__track">
          <span className="tl__now-line" style={{ left: x(now) }}>
            <span className="tl__now-label">Now</span>
          </span>
        </div>
      </div>
    </figure>
  )
}
