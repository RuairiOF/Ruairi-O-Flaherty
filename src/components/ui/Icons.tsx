/** Line icons drawn on a 16 px grid with one stroke weight, so they sit with the type. */

type IconProps = { className?: string; title?: string }

function Svg({ className = '', children, title }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      className={`icon ${className}`.trim()}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="square"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  )
}

export function ArrowRight(p: IconProps) {
  return (
    <Svg {...p} className={`icon--right ${p.className ?? ''}`}>
      <path d="M2 8h11M9 4l4 4-4 4" />
    </Svg>
  )
}

export function ArrowLeft(p: IconProps) {
  return (
    <Svg {...p} className={`icon--left ${p.className ?? ''}`}>
      <path d="M14 8H3M7 4L3 8l4 4" />
    </Svg>
  )
}

export function ArrowUp(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M8 14V3M4 7l4-4 4 4" />
    </Svg>
  )
}

/** Leaves the site. */
export function ArrowOut(p: IconProps) {
  return (
    <Svg {...p} className={`icon--out ${p.className ?? ''}`}>
      <path d="M4.5 11.5l7-7M6 4.5h5.5V10" />
    </Svg>
  )
}

export function Close(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
    </Svg>
  )
}

export function Play(p: IconProps) {
  return (
    <svg className={`icon ${p.className ?? ''}`} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 2.5l9 5.5-9 5.5z" fill="currentColor" />
    </svg>
  )
}

export function Pause(p: IconProps) {
  return (
    <svg className={`icon ${p.className ?? ''}`} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 2.5h2.6v11H4zM9.4 2.5H12v11H9.4z" fill="currentColor" />
    </svg>
  )
}

export function Copy(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3" />
    </Svg>
  )
}

export function Check(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M2.5 8.5l3.5 3.5 7.5-8" />
    </Svg>
  )
}
