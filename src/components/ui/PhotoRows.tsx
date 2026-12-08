import { useLayoutEffect, useRef, useState } from 'react'
import { imageSize, Img } from './Img'

export interface RowPhoto {
  src: string
  alt: string
  caption?: string
}

interface Props {
  photos: RowPhoto[]
  /** Row height to aim for, in px, at a given container width. */
  rowHeight: (width: number) => number
  onOpen?: (index: number) => void
  className?: string
  /** Gap between photos, px (matches --rs-gap). */
  gap?: number
  /** How many photos from the start are on screen at once, so load straight away. */
  eager?: number
}

const aspectOf = (src: string) => {
  const d = imageSize(src)
  return d ? d.width / d.height : 1.5
}

/**
 * Photos in rows of equal height, each shown whole (nothing cropped). Rows
 * are filled until they would be taller than the target; a short last row
 * keeps the same height rather than stretching.
 */
export function PhotoRows({ photos, rowHeight, onOpen, className = '', gap = 12, eager = 0 }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  // a first guess from the window, corrected before the first paint
  const [width, setWidth] = useState(() => Math.min(1600, window.innerWidth - 40))

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const w = Math.round(el.clientWidth)
      if (w > 0) setWidth((prev) => (Math.abs(prev - w) > 1 ? w : prev))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const target = rowHeight(width)
  const rows: { items: number[]; sum: number }[] = []
  let current: number[] = []
  let sum = 0
  photos.forEach((p, i) => {
    current.push(i)
    sum += aspectOf(p.src)
    const rowWidth = sum * target + (current.length - 1) * gap
    if (rowWidth >= width) {
      rows.push({ items: current, sum })
      current = []
      sum = 0
    }
  })
  if (current.length) rows.push({ items: current, sum })

  return (
    <div ref={ref} className={`rowsets ${className}`.trim()} style={{ ['--rs-gap' as string]: `${gap}px` }}>
      {rows.map((row, r) => {
        const last = r === rows.length - 1
        const full = row.sum * target + (row.items.length - 1) * gap >= width * 0.85
        return (
          <div key={r} className="rowset">
            {row.items.map((i) => {
              const p = photos[i]
              const a = aspectOf(p.src)
              const share = `${a} ${a} 0`
              const content = (
                <Img src={p.src} alt={p.alt} sizes={`${Math.ceil(a * target)}px`} priority={i < eager} />
              )
              return onOpen ? (
                <button
                  key={p.src}
                  type="button"
                  className="rowset__item"
                  style={{ flex: share }}
                  onClick={() => onOpen(i)}
                  aria-label={`Open photo: ${p.alt}`}
                >
                  {content}
                </button>
              ) : (
                <span key={p.src} className="rowset__item" style={{ flex: share }}>
                  {content}
                </span>
              )
            })}
            {last && !full ? (
              // keeps a short last row at the same height as the rest
              <span
                aria-hidden="true"
                style={{ flex: `${Math.max(0, (width - (row.sum * target + (row.items.length - 1) * gap)) / target)} 1 0` }}
              />
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
