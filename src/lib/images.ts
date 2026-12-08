import sizes from '../content/image-sizes.json'

type Entry = number[]
const table = sizes as Record<string, Entry>

export interface ImgInfo {
  src: string
  width: number
  height: number
  srcSet?: string
}

/** Width, height and the responsive variants made by `npm run images:optimize`. */
export function imgInfo(src: string): ImgInfo {
  const entry = table[src]
  if (!entry) return { src, width: 0, height: 0 }
  const [width, height, ...variants] = entry
  const stem = src.replace(/\.webp$/, '')
  const parts = variants.map(w => `${stem}-w${w}.webp ${w}w`)
  parts.push(`${src} ${width}w`)
  return { src, width, height, srcSet: parts.join(', ') }
}

export function ratio(src: string): number {
  const { width, height } = imgInfo(src)
  return width && height ? width / height : 3 / 2
}
