import type { Art as ArtData } from '../content/types'
import { Img } from './Img'

interface ArtProps {
  art: ArtData
  sizes: string
  className?: string
  eager?: boolean
  /** Decorative where the same picture is described nearby. */
  decorative?: boolean
}

/** A cyanotype from the art kit. It develops from pale to deep blue the first time it is seen. */
export function Art({
  art,
  sizes,
  className = '',
  eager = false,
  decorative = false,
}: ArtProps) {
  return (
    <figure className={`art reveal ${className}`}>
      <Img
        src={art.src}
        alt={decorative ? '' : art.alt}
        sizes={sizes}
        eager={eager}
        className="art__img"
      />
    </figure>
  )
}
