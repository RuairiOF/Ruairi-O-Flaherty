import type { CSSProperties } from 'react'
import { imgInfo } from '../lib/images'

interface ImgProps {
  src: string
  alt: string
  sizes: string
  className?: string
  eager?: boolean
  style?: CSSProperties
}

/** A responsive image with its size reserved, so nothing shifts when it loads. */
export function Img({
  src,
  alt,
  sizes,
  className,
  eager = false,
  style,
}: ImgProps) {
  const info = imgInfo(src)
  return (
    <img
      className={className}
      src={src}
      srcSet={info.srcSet}
      sizes={info.srcSet ? sizes : undefined}
      width={info.width || undefined}
      height={info.height || undefined}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      {...(eager ? ({ fetchpriority: 'high' } as Record<string, string>) : {})}
      style={style}
    />
  )
}
