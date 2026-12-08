import type { ReactNode } from 'react'
import { CropMarks } from './Marks'

/** A picture (or drawing) in a plain frame with crop marks, and an optional caption under it. */
export function Figure({
  children,
  caption,
  className = '',
  marks = true,
  reveal = false,
}: {
  children: ReactNode
  caption?: ReactNode
  className?: string
  marks?: boolean
  /** Rise into place when scrolled to. */
  reveal?: boolean
}) {
  return (
    <figure className={`fig ${className}`.trim()} data-reveal={reveal ? '' : undefined}>
      <div className="fig__frame">
        {children}
        {marks ? <CropMarks /> : null}
      </div>
      {caption ? <figcaption className="fig__cap">{caption}</figcaption> : null}
    </figure>
  )
}
