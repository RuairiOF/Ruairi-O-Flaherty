import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { flushSync } from 'react-dom'
import type { Photo } from '../content/types'
import { imgInfo } from '../lib/images'
import { Img } from './Img'
import { holdScroll } from '../lib/smooth'
import { reducedMotion } from '../lib/scroll'
import { useIsoLayoutEffect } from '../lib/iso'

interface GalleryProps {
  photos: Photo[]
  /** Column counts at phone, tablet and desktop widths. Pick counts the photo total divides by. */
  columns?: [number, number, number]
  sizes?: string
  label: string
}

type Transition = { finished: Promise<void> }
type StartTransition = (update: () => Promise<void> | void) => Transition

/**
 * Fly a photo from `from` to whatever `to()` returns once `update` has run, as a view transition. Falls back to a
 * plain update where view transitions are missing, motion is reduced, or the photo is off screen.
 */
function fly(
  from: HTMLElement | null | undefined,
  update: () => void,
  to: () => HTMLElement | null | undefined,
  ready?: () => Promise<unknown>
) {
  const start = (
    document as Document & { startViewTransition?: StartTransition }
  ).startViewTransition?.bind(document)
  const box = from?.getBoundingClientRect()
  const seen =
    box && box.bottom > 0 && box.top < window.innerHeight && box.width > 0
  if (!start || !from || !seen || reducedMotion()) {
    update()
    return
  }
  const html = document.documentElement
  from.style.viewTransitionName = 'photo'
  html.classList.add('vt-photo')
  let target: HTMLElement | null | undefined = null
  const vt = start(async () => {
    from.style.viewTransitionName = ''
    flushSync(update)
    target = to()
    if (target) target.style.viewTransitionName = 'photo'
    // Give the large photo a moment to decode, so it lands sharp rather than blank.
    if (ready)
      await Promise.race([
        ready().catch(() => undefined),
        new Promise(r => setTimeout(r, 400)),
      ])
  })
  // Clean up however it ends: a skipped or timed-out transition still clears its names and never throws.
  const done = () => {
    if (target) target.style.viewTransitionName = ''
    html.classList.remove('vt-photo')
  }
  vt.finished.then(done, done)
}

/** An even grid of real photos, a loupe over it on fine pointers, and a keyboard and swipe lightbox. */
export function Gallery({
  photos,
  columns = [2, 3, 4],
  sizes,
  label,
}: GalleryProps) {
  const [open, setOpen] = useState<number | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const big = useRef<HTMLImageElement>(null)
  const first = imgInfo(photos[0]?.src ?? '')
  const ratio =
    first.width && first.height ? `${first.width} / ${first.height}` : '3 / 4'
  const autoSizes =
    sizes ??
    `(min-width: 1200px) ${Math.round(100 / columns[2])}vw, (min-width: 700px) ${Math.round(100 / columns[1])}vw, ${Math.round(100 / columns[0])}vw`

  const thumb = (i: number) =>
    list.current?.children[i]?.querySelector<HTMLImageElement>('img')

  const openAt = (i: number) =>
    fly(
      thumb(i),
      () => setOpen(i),
      () => big.current,
      () => big.current?.decode() ?? Promise.resolve()
    )

  const close = useCallback(() => {
    const at = open
    if (at === null) return
    fly(
      big.current,
      () => setOpen(null),
      () => thumb(at)
    )
  }, [open])

  return (
    <>
      <ul
        ref={list}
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
              onClick={() => openAt(i)}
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
      <Loupe area={list} />
      {open !== null && (
        <Lightbox
          photos={photos}
          index={open}
          onIndex={setOpen}
          onClose={close}
          imgRef={big}
          focusAfter={i =>
            list.current?.children[i]?.querySelector<HTMLElement>('button')
          }
        />
      )}
    </>
  )
}

const ZOOM = 2.5

/**
 * A square loupe that follows a mouse over the photos and shows them at 2.5x, so the layer lines and finish can be
 * read. It starts from the loaded thumbnail and swaps to a sharper file once that has loaded.
 */
function Loupe({ area }: { area: RefObject<HTMLElement> }) {
  const lens = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = area.current
    const box = lens.current
    if (!el || !box) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    // The lens image exists only with a mouse, and joins the page only once it has a source.
    const img = document.createElement('img')
    img.className = 'loupe__img'
    img.alt = ''
    img.decoding = 'async'
    el.dataset.loupe = 'true'
    let over: HTMLImageElement | null = null
    let x = 0
    let y = 0
    let inside = false

    const hide = () => {
      box.dataset.on = 'false'
      over = null
    }

    const place = () => {
      const hit = document.elementFromPoint(x, y)
      const t = hit
        ?.closest('.gallery__button')
        ?.querySelector<HTMLImageElement>('img')
      if (!t || !el.contains(t)) {
        hide()
        return
      }
      const r = t.getBoundingClientRect()
      const info = imgInfo(t.getAttribute('src') ?? '')
      const aspect =
        info.width && info.height
          ? info.width / info.height
          : t.naturalWidth / Math.max(1, t.naturalHeight) || r.width / r.height
      // The photo as drawn: covering its box, centred.
      const dw = Math.max(r.width, r.height * aspect)
      const dh = dw / aspect
      const dx = r.left + (r.width - dw) / 2
      const dy = r.top + (r.height - dh) / 2
      if (t !== over) {
        over = t
        const w = Math.round(dw * ZOOM)
        img.removeAttribute('srcset')
        img.src = t.currentSrc || t.src
        if (!img.isConnected) box.appendChild(img)
        img.style.width = `${w}px`
        img.style.height = `${Math.round(dh * ZOOM)}px`
        if (info.srcSet) {
          const hi = new Image()
          hi.sizes = `${w}px`
          hi.srcset = info.srcSet
          hi.src = info.src
          hi.decode()
            .then(() => {
              if (over !== t) return
              img.sizes = `${w}px`
              img.srcset = info.srcSet ?? ''
            })
            .catch(() => undefined)
        }
      }
      const half = box.offsetWidth / 2
      box.style.transform = `translate3d(${x - half}px, ${y - half}px, 0)`
      img.style.transform = `translate3d(${half - (x - dx) * ZOOM}px, ${half - (y - dy) * ZOOM}px, 0)`
      box.dataset.on = 'true'
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      x = e.clientX
      y = e.clientY
      inside = true
      place()
    }
    const onLeave = () => {
      inside = false
      hide()
    }
    const onScroll = () => {
      if (inside) place()
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    el.addEventListener('pointerdown', onLeave)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      delete el.dataset.loupe
      img.remove()
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      el.removeEventListener('pointerdown', onLeave)
      window.removeEventListener('scroll', onScroll)
    }
  }, [area])

  return <div ref={lens} className="loupe" data-on="false" aria-hidden="true" />
}

interface LightboxProps {
  photos: Photo[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
  imgRef: RefObject<HTMLImageElement>
  /** Where focus goes when the viewer closes: the photo it was showing last. */
  focusAfter: (index: number) => HTMLElement | null | undefined
}

function Lightbox({
  photos,
  index,
  onIndex,
  onClose,
  imgRef,
  focusAfter,
}: LightboxProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const shown = useRef(index)
  shown.current = index
  const after = useRef(focusAfter)
  after.current = focusAfter
  const count = photos.length
  const go = useCallback(
    (d: number) => onIndex((index + d + count) % count),
    [index, count, onIndex]
  )

  // Open in the same commit, so a view transition sees the photo in place.
  useIsoLayoutEffect(() => {
    const d = dialog.current
    if (!d) return
    const opener = document.activeElement as HTMLElement | null
    d.showModal()
    document.documentElement.classList.add('lightbox-open')
    const release = holdScroll()
    return () => {
      // Close before handing focus back: nothing outside an open modal can take it.
      if (d.open) d.close()
      document.documentElement.classList.remove('lightbox-open')
      release()
      ;(after.current(shown.current) ?? opener)?.focus({ preventScroll: true })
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
        <div
          className="lightbox__frame"
          onClick={e => e.target === e.currentTarget && onClose()}
        >
          <img
            ref={imgRef}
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
        </div>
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
