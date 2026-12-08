import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap, useScrollLock } from '../lib/dialog'
import { srcSetFor } from './ui/Img'
import { ArrowLeft, ArrowRight, Close } from './ui/Icons'

export interface LightboxItem {
  src: string
  alt: string
  caption?: string
}

interface Props {
  items: LightboxItem[]
  index: number | null
  onClose: () => void
  onNavigate: (index: number) => void
}

const encode = (p: string) => p.replace(/ /g, '%20')

/**
 * One photo at a time, as large as the screen allows, on a dark ground.
 * Arrow keys, swipes and the buttons move between photos; Escape, Close or
 * a click outside the photo returns to the page.
 */
export function Lightbox({ items, index, onClose, onNavigate }: Props) {
  const open = index !== null && index >= 0 && index < items.length
  const rootRef = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  const swapped = useRef(false)
  useScrollLock(open)
  useFocusTrap(rootRef, open)

  useEffect(() => {
    if (!open) {
      setShown(false)
      swapped.current = false
      return
    }
    const id = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(id)
  }, [open])

  const count = items.length
  const go = (d: number) => {
    if (index === null) return
    swapped.current = true
    onNavigate((index + d + count) % count)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // the next and previous photos, ready before they are asked for
  useEffect(() => {
    if (!open || index === null || count < 2) return
    for (const d of [1, -1]) {
      const it = items[(index + d + count) % count]
      const img = new Image()
      img.sizes = '100vw'
      const set = srcSetFor(it.src)
      if (set) img.srcset = set
      img.src = encode(it.src)
    }
  }, [open, index, items, count])

  const touch = useRef<{ x: number; y: number } | null>(null)

  if (!open || index === null) return null
  const item = items[index]
  const many = count > 1

  return createPortal(
    <div
      ref={rootRef}
      className={`lb on-dark${shown ? ' is-in' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
    >
      <div className="lb__bar wrap">
        <p className="lb__count num" aria-live="polite">
          {many ? `${index + 1} of ${count}` : ''}
        </p>
        <button type="button" className="lb__close" onClick={onClose} data-autofocus>
          Close
          <Close />
        </button>
      </div>
      <div
        className="lb__stage"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose()
        }}
        onTouchStart={(e) => {
          const t = e.touches[0]
          touch.current = { x: t.clientX, y: t.clientY }
        }}
        onTouchEnd={(e) => {
          const start = touch.current
          touch.current = null
          if (!start || !many) return
          const t = e.changedTouches[0]
          const dx = t.clientX - start.x
          const dy = t.clientY - start.y
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1)
        }}
      >
        <img
          key={item.src}
          className={`lb__img${swapped.current ? ' is-swap' : ''}`}
          src={encode(item.src)}
          srcSet={srcSetFor(item.src)}
          sizes="100vw"
          alt={item.alt}
          decoding="async"
        />
        {many ? (
          <>
            <button type="button" className="lb__nav lb__nav--prev" onClick={() => go(-1)} aria-label="Previous photo">
              <ArrowLeft />
            </button>
            <button type="button" className="lb__nav lb__nav--next" onClick={() => go(1)} aria-label="Next photo">
              <ArrowRight />
            </button>
          </>
        ) : null}
      </div>
      <div className="lb__foot wrap">
        <p>{item.caption ?? item.alt}</p>
        {many ? (
          <div className="lb__foot-nav">
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo">
              <ArrowLeft />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next photo">
              <ArrowRight />
            </button>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}
