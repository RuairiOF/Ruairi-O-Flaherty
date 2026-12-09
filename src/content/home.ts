import { at, KEYS } from '../film/timeline'
import type { Fact } from './types'

// The words on the homepage, in the order the film reaches them. Frame numbers are the film's 24 fps masters
// (see src/content/film-timeline.json): each chapter arrives when its shot settles and clears before the next move.
// Every frame is a keyframe or a share of a clip (at), so a new cut moves the words with its clips; check them by
// eye on a new cut all the same.

export const hero = {
  lines: [
    'Mechanical engineering student at UCD.',
    'Usually with a side project on the go.',
  ],
  /** The hero clears while the crane lifts off. */
  fade: [at('A', 0.045), at('A', 0.32)] as const,
}

export const about = {
  title: 'Who I am',
  text: 'I study mechanical engineering at UCD, now at master’s level. I ran a 3D-printing shop that shipped more than 1,000 orders, and I work on a shipping service for small Irish online shops. In summer 2026 I was in Aberdeen with SRLK, converting a 3D printer to print clay paste.',
  facts: [
    { label: 'Studying', value: 'Mechanical engineering, UCD' },
    { label: 'Based in', value: 'Dublin' },
    { label: 'Last placement', value: 'SRLK, Aberdeen, 2026' },
    { label: 'Scholarship', value: 'UCD Entrance Scholar' },
  ] as Fact[],
  /** On screen while the plan is drawn and held; gone before the sea comes in. */
  on: [at('T1', 0.432), at('T2', 0.042)] as const,
  /** The drafting frame draws with the film's own white lines. */
  draw: [at('T1', 0.516), at('T1', 0.979)] as const,
}

export interface PrintingEntry {
  title: string
  meta: string
  text: string
  to: string
  /** Arrives as the nozzle runs along the top of the column's wall. */
  at: number
}

export const printing = {
  title: '3D printing',
  entries: [
    {
      title: 'Paste extrusion',
      meta: 'SRLK, Aberdeen, summer 2026',
      text: 'An older Ender 3 converted to print clay paste, as groundwork for 3D-printed construction.',
      to: '/experience#srlk',
      at: at('C', 0.17),
    },
    {
      title: 'ROF’s 3D',
      meta: 'Eight printers, more than 1,000 orders',
      text: 'A 3D-printing shop: the designs, the print batches, packing and customer support.',
      to: '/projects/rofs-3d',
      at: at('C', 0.37),
    },
    {
      title: 'Printbot',
      meta: 'Personal project, Python',
      text: 'Software that finds a 3D model, slices it and starts the print on its own.',
      to: '/projects/printbot',
      at: at('C', 0.57),
    },
  ] as PrintingEntry[],
  on: [at('C', 0.067), at('D', 0.041)] as const,
  /** A leader from the newest entry to the nozzle printing the column (48 fps frames, content/nozzle.json), with
   *  the layer it is on: the column stays half built, so the layer does not change. The nozzle is still printing
   *  at K6, so the leader stays through the hold there and retracts as the camera pulls back. */
  callout: {
    in: [2 * at('C', 0.126), 2 * at('C', 0.218)],
    out: [2 * KEYS.K6 + 2, 2 * at('D', 0.041)],
    layer: 96,
  } as const,
}

export const projectsChapter = {
  title: 'Projects',
  more: { label: 'All projects', to: '/projects' },
  /** On screen once the row of columns has moved clear of the list, until the camera tilts up. */
  on: [at('D', 0.648), at('E', 0.307)] as const,
  /** The leaders draw out to the seven columns as the shot settles, and retract before it moves on (48 fps). */
  callouts: {
    in: [2 * at('D', 0.861), 2 * at('D', 0.959)],
    out: [2 * at('E', 0.184), 2 * at('E', 0.254)],
  } as const,
}

/** Ticks on the progress scale, in the order the film reaches them. `at` is a master frame. */
export const chapters = [
  { id: 'about', label: 'Who I am', at: KEYS.K3 },
  { id: 'printing', label: '3D printing', at: KEYS.K6 },
  { id: 'projects', label: 'Projects', at: KEYS.K7 },
  { id: 'contact', label: 'Contact', at: -1 },
] as const
