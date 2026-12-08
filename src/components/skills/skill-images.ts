import type { SkillShowcase } from '@/types'

const basePath = import.meta.env.BASE_URL || '/'
const baseNoSlash = basePath.replace(/\/$/, '')

/** Showcases without photos of their own borrow one here. */
export const skillImageFallbacks: Record<string, string> = {
  'Software Development': `${basePath}images/photos/MeOnALaptop.webp`,
}

/** Strips the deploy base so the path matches an image-manifest key. */
export function toManifestPath(src: string): string {
  return baseNoSlash && src.startsWith(baseNoSlash) ? src.slice(baseNoSlash.length) : src
}

export function withFallbackImage(showcase: SkillShowcase): SkillShowcase {
  if (showcase.images.length > 0) return showcase

  const fallback = skillImageFallbacks[showcase.title]
  if (!fallback) return showcase

  return { ...showcase, images: [fallback] }
}
