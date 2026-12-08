import type { Project } from '../types'
import { getAllProjects } from './cv'
import { galleryPhotos } from './photos'
import { hasImage, imageSize } from '../components/ui/Img'

const isVideo = (src: string) => /\.(mp4|webm|mov)$/i.test(src)
const isLogo = (src: string) => src.includes('/images/logos/')
const clean = (src: string) => (src.startsWith('/') ? src : `/${src}`)

export interface ProjectMedia {
  /** Photos in gallery order (logos and missing files left out). */
  photos: string[]
  videos: string[]
  /** The picture for the top of the page and the list: the chosen cover, else the first landscape photo. */
  cover?: string
  /** The project's own logo, when it has one. */
  logo?: string
}

export function mediaFor(project: Project): ProjectMedia {
  const raw = (project.gallery ?? []).map(clean)
  const videos = raw.filter(isVideo)
  const photos = raw.filter((s) => !isVideo(s) && !isLogo(s) && hasImage(s))
  const logo = project.image && isLogo(clean(project.image)) && hasImage(clean(project.image)) ? clean(project.image) : undefined
  const chosen = project.cover ? clean(project.cover) : undefined
  const landscape = photos.find((s) => {
    const d = imageSize(s)
    return d ? d.width / d.height >= 1.2 : false
  })
  const cover = (chosen && photos.includes(chosen) ? chosen : undefined) ?? landscape ?? photos[0]
  return { photos, videos, cover, logo }
}

/** Every project in the order the site lists them. */
export const PROJECTS = getAllProjects()

/** The first sentence of a description, for one-line lists. */
export function firstSentence(text: string): string {
  const t = text.trim()
  const end = t.indexOf('. ')
  return end > 40 ? t.slice(0, end + 1) : t
}

export interface ProjectLink {
  label: string
  href: string
}

/** The project's own links, once each, with plain names. */
export function linksFor(project: Project): ProjectLink[] {
  const raw: ProjectLink[] = [
    { label: project.liveUrl ? new URL(project.liveUrl).host.replace(/^www\./, '') : '', href: project.liveUrl ?? '' },
    { label: 'Website', href: project.links?.website ?? '' },
    { label: 'GitHub', href: project.links?.github ?? project.repoUrl ?? '' },
    { label: 'Patch programme', href: project.links?.patch ?? '' },
    { label: 'TikTok', href: project.links?.tiktok ?? '' },
    { label: 'LinkedIn', href: project.links?.linkedin ?? '' },
  ]
  const seen = new Set<string>()
  return raw.filter((l) => {
    if (!l.href || seen.has(l.href)) return false
    seen.add(l.href)
    return true
  }).map((l) => (l.href.includes('tiktok.com') ? { ...l, label: 'TikTok' } : l))
}

/** Descriptions of the project photos that are not on the Photos page. */
const ALT: Record<string, string> = {
  '/images/projects/eirpost/eirlink-demo-poster.webp': 'A shop’s order list, with unfulfilled orders waiting for labels',
  '/images/projects/eirpost/EirLink_Example_Label.webp': 'An Express Post label with the sender, the recipient and a barcode',
  '/images/photos/Patch_baltyboys.webp': 'The Patch summer programme group, outdoors beside a lake',
  '/images/photos/SleepTracker_Rasspberry_Pi/SleepTracker_Rasspberry_Pi.webp':
    'A Raspberry Pi in a grey printed case with a honeycomb lid',
  '/images/photos/SleepTracker_Rasspberry_Pi/SleepTracker_Rasspberry_Pi_1.webp': 'The Raspberry Pi case from the side, on a desk',
  '/images/photos/NukaColaRadio/1.webp': 'The red retro radio from the front',
  '/images/photos/NukaColaRadio/2.webp': 'The radio from a slight angle',
  '/images/photos/NukaColaRadio/3.webp': 'The radio from the side, showing its wood-effect case',
  '/images/photos/NukaColaRadio/4.webp': 'The radio with its aerial raised',
  '/images/photos/NukaColaRadio/5.webp': 'The radio from the front with its aerial raised',
  '/images/photos/NukaColaRadio/6.webp': 'The radio from the side with its aerial raised',
  '/images/photos/NukaColaRadio/NukaColaRadioSandRiver1080p.webp': 'The radio on dark rocks against a blue sky',
  '/images/photos/NukaColaRadio/radio-image-1.webp': 'The radio with its dial lit and the aerial up',
  '/images/photos/NukaColaRadio/radio-image-2.webp': 'The side of the radio, with its sockets and controls',
  '/images/photos/NukaColaRadio/radio-image-3.webp': 'The front of the radio: the dial, buttons and knobs',
  '/images/photos/NukaColaRadio/radio-image-4.webp': 'The radio with its dial lit in a dark room',
}
const GALLERY_ALT = new Map(galleryPhotos.map((p) => [p.src, p.alt]))

/** What a project photo shows, for screen readers and the photo viewer. */
export function altFor(src: string, project: Project, index: number): string {
  return ALT[src] ?? GALLERY_ALT.get(src) ?? `${project.title}, photo ${index + 1}`
}
