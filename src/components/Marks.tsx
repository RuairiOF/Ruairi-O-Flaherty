// Drafting marks. Each one draws on when its parent is revealed, and always sits next to content.

export function Crosshair({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`mark mark--cross ${className}`}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <line x1="12" y1="1" x2="12" y2="23" pathLength={1} />
      <line x1="1" y1="12" x2="23" y2="12" pathLength={1} />
      <circle cx="12" cy="12" r="5.5" pathLength={1} />
    </svg>
  )
}

/** A hairline ruled across the content width, with a tick at every grid column. */
export function ScaleRule({
  className = '',
  ticks = 12,
}: {
  className?: string
  ticks?: number
}) {
  return (
    <div className={`scale-rule ${className}`} aria-hidden="true">
      <span className="scale-rule__line" />
      {Array.from({ length: ticks + 1 }, (_, i) => (
        <span
          key={i}
          className={`scale-rule__tick${i % 3 === 0 ? ' scale-rule__tick--major' : ''}`}
          style={{ left: `${(i / ticks) * 100}%`, ['--i' as string]: i }}
        />
      ))}
    </div>
  )
}
