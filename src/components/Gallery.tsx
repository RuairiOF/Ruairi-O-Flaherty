import { useCallback, useEffect, useRef, useState } from 'react'
import type { Photo } from '../content/types'
import { imgInfo } from '../lib/images'
import { Img } from './Img'
import { holdScroll } from '../lib/smooth'

interface GalleryProps {
  photos: Photo[]
  /** Column counts at phone, tablet and desktop widths. Pick counts the photo total divides by. */
  columns?: [number, number, number]
  sizes?: string
  label: string
}

/** An even grid of real photos with a keyboard and swipe lightbox. */
export function Gallery({
  photos,
  columns = [2, 3, 4],
  sizes,
  label,
}: GalleryProps) {
  const [open, setOpen] = useState<number | null>(null)
  const first = imgInfo(photos[0]?.src ?? '')
  const ratio =
    first.width && first.height ? `${first.width} / ${first.height}` : '3 / 4'
  const autoSizes =
    sizes ??
    `(min-width: 1200px) ${Math.round(100 / columns[2])}vw, (min-width: 700px) ${Math.round(100 / columns[1])}vw, ${Math.round(100 / columns[0])}vw`

  return (
    <>
      <ul
        className="gallery"
        aria-label={label}
        style={{
          ['--cols-s' as string]: columns[0],
          ['--cols-m' as string]: columns[1],
          ['--cols-l' as string]: columns[2],
          ['--ratio' as string]: ratio,
        }}
      >
        {photos.map((p, i) => (
          <li
            key={p.src}
            className="gallery__item reveal"
            style={{ ['--i' as string]: i % columns[2] }}
          >
            <button
              type="button"
              className="gallery__button"
              onClick={() => setOpen(i)}
              aria-label={`Open photo: ${p.alt}`}
            >
              <Img
                src={p.src}
                alt={p.alt}
                sizes={autoSizes}
                className="gallery__img"
              />
            </button>
          </li>
        ))}
      </ul>
      {open !== null && (
        <Lightbox
          photos={photos}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  )
}

interface LightboxProps {
  photos: Photo[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
}

function Lightbox({ photos, index, onIndex, onClose }: LightboxProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const count = photos.length
  const go = useCallback(
    (d: number) => onIndex((index + d + count) % count),
    [index, count, onIndex]
  )

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    const opener = document.activeElement as HTMLElement | null
    d.showModal()
    document.documentElement.classList.add('lightbox-open')
    const release = holdScroll()
    return () => {
      document.documentElement.classList.remove('lightbox-open')
      release()
      opener?.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const photo = photos[index]
  const info = imgInfo(photo.src)
  return (
    <dialog
      ref={dialog}
      className="lightbox"
      aria-label="Photo viewer"
      onCancel={e => {
        e.preventDefault()
        onClose()
      }}
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
      onTouchStart={e => {
        const t = e.touches[0]
        touch.current = { x: t.clientX, y: t.clientY }
      }}
      onTouchEnd={e => {
        const s = touch.current
        touch.current = null
        if (!s) return
        const t = e.changedTouches[0]
        const dx = t.clientX - s.x
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(t.clientY - s.y))
          go(dx < 0 ? 1 : -1)
      }}
    >
      <figure
        className="lightbox__figure"
        onClick={e => e.target === e.currentTarget && onClose()}
      >
        <img
          key={photo.src}
          className="lightbox__img"
          src={photo.src}
          srcSet={info.srcSet}
          sizes="(min-width: 1200px) 80vw, 100vw"
          width={info.width || undefined}
          height={info.height || undefined}
          alt={photo.alt}
          decoding="async"
        />
        <figcaption className="lightbox__caption">
          <span>{photo.alt}</span>
          <span className="tnum">
            {index + 1} of {count}
          </span>
        </figcaption>
      </figure>
      <div className="lightbox__controls">
        <button
          type="button"
          className="lightbox__btn"
          onClick={() => go(-1)}
          aria-label="Previous photo"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M15 5 L8 12 L15 19" />
          </svg>
        </button>
        <button
          type="button"
          className="lightbox__btn"
          onClick={() => go(1)}
          aria-label="Next photo"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9 5 L16 12 L9 19" />
          </svg>
        </button>
        <button
          type="button"
          className="lightbox__btn lightbox__close"
          onClick={onClose}
          aria-label="Close"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6 6 L18 18 M18 6 L6 18" />
          </svg>
        </button>
      </div>
    </dialog>
  )
}
