import type { ReactNode } from 'react'

/**
 * A section's heading: a dimension line across the page, the section's number
 * and name on the left, and a plain sentence as the heading.
 */
export function SectionHead({
  index,
  label,
  title,
  id,
  aside,
}: {
  index?: string
  label: string
  title: ReactNode
  id?: string
  aside?: ReactNode
}) {
  return (
    <header className="shead">
      <span className="dim" aria-hidden="true" data-reveal />
      <p className="shead__label" data-reveal>
        {index ? <span className="shead__n num">{index}</span> : null}
        {label}
      </p>
      <h2 className="shead__title t-h2" id={id} data-reveal>
        {title}
      </h2>
      {aside ? (
        <div className="shead__aside" data-reveal>
          {aside}
        </div>
      ) : null}
    </header>
  )
}

/**
 * The top of an inner page: the title on the left, a short introduction on
 * the right, and a dimension line underneath with one plain fact on it.
 */
export function PageHead({
  title,
  lead,
  meta,
  crumb,
}: {
  title: ReactNode
  lead?: ReactNode
  meta?: ReactNode
  crumb?: ReactNode
}) {
  return (
    <header className="phead wrap">
      {crumb ? <div className="phead__crumb">{crumb}</div> : null}
      <div className="phead__grid">
        <h1 className="phead__title t-h1">{title}</h1>
        {lead ? <p className="phead__lead t-lead">{lead}</p> : null}
      </div>
      <div className="phead__rule">
        <span className="dim" aria-hidden="true" />
        {meta ? <p className="phead__meta t-label">{meta}</p> : null}
      </div>
    </header>
  )
}
