import type { CSSProperties } from 'react'
import manifest from '@/content/image-manifest.json'

/** [width, height, average colour] for every image under public/images, written by `npm run images:optimize`. */
type Entry = [number, number, string]
const entries = manifest as unknown as Record<string, Entry>

/** Widths the optimiser writes next to each image, as `name-w640.webp`. */
const WIDTHS = [320, 640, 960, 1440, 2000]

const encode = (p: string) => p.replace(/ /g, '%20').replace(/,/g, '%2C')

export function imageSize(src: string): { width: number; height: number } | undefined {
  const e = entries[src]
  return e ? { width: e[0], height: e[1] } : undefined
}

export function hasImage(src: string): boolean {
  return Boolean(entries[src])
}

/** srcset for a manifest image: the stored widths below its own, then the full file. */
export function srcSetFor(src: string): string | undefined {
  const e = entries[src]
  if (!e) return undefined
  const stem = src.replace(/\.webp$/i, '')
  const list = WIDTHS.filter((w) => w < e[0]).map((w) => `${encode(`${stem}-w${w}.webp`)} ${w}w`)
  list.push(`${encode(src)} ${e[0]}w`)
  return list.join(', ')
}

interface ImgProps {
  /** Public path, as a key in image-manifest.json. */
  src: string
  alt: string
  /** How wide the picture is drawn, for the browser's choice from srcset. */
  sizes?: string
  /** Above the fold: load straight away. */
  priority?: boolean
  /** Box shape (width / height). Defaults to the picture's own. */
  ratio?: number
  fit?: 'cover' | 'contain'
  position?: string
  className?: string
}

/**
 * A picture in a box of known shape, so the page never moves while it loads.
 * The box shows the picture's average colour until it arrives, then the
 * picture fades in (straight away if it was already cached).
 */
export function Img({ src, alt, sizes = '100vw', priority = false, ratio, fit = 'cover', position, className = '' }: ImgProps) {
  const e = entries[src]
  const r = ratio ?? (e ? e[0] / e[1] : 1.5)
  const box: CSSProperties = { aspectRatio: String(r), backgroundColor: e?.[2] }
  return (
    <span className={`img ${className}`.trim()} style={box}>
      <img
        className="img__el"
        src={encode(src)}
        srcSet={srcSetFor(src)}
        sizes={e ? sizes : undefined}
        alt={alt}
        width={e?.[0]}
        height={e?.[1]}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        {...(priority ? { fetchpriority: 'high' } : {})}
        style={{ objectFit: fit, objectPosition: position }}
        ref={(el) => {
          if (el && el.complete && el.naturalWidth) el.dataset.loaded = ''
        }}
        onLoad={(ev) => {
          ev.currentTarget.dataset.loaded = ''
        }}
      />
    </span>
  )
}
