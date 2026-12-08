import SmartImage from '../SmartImage'
import { useRevealOnScroll } from '@/lib/motion'
import { aspectOf, isLogoPath } from './media'

export interface GalleryTile {
  src: string
  /** Index inside the project's full image list, which is what the lightbox opens on */
  index: number
}

interface ProjectGalleryProps {
  tiles: GalleryTile[]
  title: string
  onOpen: (index: number) => void
}

/**
 * Even grid: every tile the same shape, two across on a phone and three on a
 * desktop. A short last row is centred rather than left hanging.
 */
export default function ProjectGallery({
  tiles,
  title,
  onOpen,
}: ProjectGalleryProps) {
  const ref = useRevealOnScroll<HTMLDivElement>({
    targets: '[data-reveal]',
    y: 14,
    stagger: 0.04,
  })

  if (tiles.length === 0) return null

  const single = tiles.length === 1
  // One shape for the whole grid, picked from what most of the photos are. A
  // single image keeps its own shape so nothing is cropped.
  const portraits = tiles.filter(tile => (aspectOf(tile.src) ?? 1) < 1).length
  const shape = single ? '' : portraits * 2 >= tiles.length ? 'aspect-[4/5]' : 'aspect-[4/3]'

  // Two photos sit side by side; one sits alone at a sensible size.
  const columns = single
    ? 'basis-full sm:basis-[min(100%,24rem)]'
    : tiles.length === 2 || tiles.length === 4
      ? 'basis-[calc((100%-0.75rem)/2)] sm:basis-[calc((100%-1rem)/2)]'
      : tiles.length === 3 || tiles.length === 6 || tiles.length === 9
        ? 'basis-[calc((100%-0.75rem)/2)] sm:basis-[calc((100%-2rem)/3)]'
        : 'basis-[calc((100%-0.75rem)/2)] sm:basis-[calc((100%-2rem)/3)] lg:basis-[calc((100%-3rem)/4)]'

  return (
    <div
      ref={ref}
      className={`flex flex-wrap gap-3 sm:gap-4 ${tiles.length === 1 ? '' : 'justify-center'}`}
    >
      {tiles.map((tile, position) => (
        <button
          key={tile.src}
          type="button"
          data-reveal
          onClick={() => onOpen(tile.index)}
          className={`group relative shrink-0 grow-0 overflow-hidden rounded-xl bg-surface ${shape} ${columns}`}
          aria-label={`Open image ${position + 1} of ${tiles.length} for ${title}`}
        >
          <SmartImage
            src={tile.src}
            alt={`${title}: image ${position + 1}`}
            sizes={single ? '(min-width: 640px) 24rem, 92vw' : '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw'}
            className={`${single ? 'h-auto' : 'h-full'} w-full transition-transform duration-slow ease-out-expo group-hover:scale-[1.03] ${
              isLogoPath(tile.src) ? 'object-contain p-6' : 'object-cover'
            }`}
          />
        </button>
      ))}
    </div>
  )
}
