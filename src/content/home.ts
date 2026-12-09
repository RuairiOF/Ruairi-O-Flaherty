import type { Fact } from './types'

// The words on the homepage, in the order the film reaches them. Frame numbers are the film's 24 fps masters
// (see src/content/film-timeline.json): each chapter arrives when its shot settles and clears before the next move.

export const hero = {
  lines: [
    'Mechanical engineering student at UCD.',
    'Usually with a side project on the go.',
  ],
  /** The hero clears while the crane lifts off. */
  fade: [6, 44] as const,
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
  on: [180, 238] as const,
  /** The drafting frame draws with the film's own white lines. */
  draw: [188, 232] as const,
}

export interface PrintingEntry {
  title: string
  meta: string
  text: string
  to: string
  /** Arrives with the layers of the column. */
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
      at: 580,
    },
    {
      title: 'ROF’s 3D',
      meta: 'Eight printers, more than 1,000 orders',
      text: 'A 3D-printing shop: the designs, the print batches, packing and customer support.',
      to: '/projects/rofs-3d',
      at: 604,
    },
    {
      title: 'Printbot',
      meta: 'Personal project, Python',
      text: 'Software that finds a 3D model, slices it and starts the print on its own.',
      to: '/projects/printbot',
      at: 628,
    },
  ] as PrintingEntry[],
  on: [568, 684] as const,
  /** A leader from the newest entry to the nozzle printing the column (48 fps frames, content/nozzle.json), with
   *  the layer it is on. */
  callout: { in: [1150, 1172], out: [1340, 1362], firstLayer: 96 } as const,
}

export const projectsChapter = {
  title: 'Projects',
  more: { label: 'All projects', to: '/projects' },
  /** On screen once the row of columns has moved clear of the list, until the camera tilts up. */
  on: [758, 836] as const,
  /** The leaders draw out to the seven columns as the shot settles, and retract before it moves on (48 fps). */
  callouts: { in: [1568, 1592], out: [1644, 1660] } as const,
}

/** Ticks on the progress scale, in the order the film reaches them. `at` is a master frame. */
export const chapters = [
  { id: 'about', label: 'Who I am', at: 234 },
  { id: 'printing', label: '3D printing', at: 679 },
  { id: 'projects', label: 'Projects', at: 801 },
  { id: 'contact', label: 'Contact', at: -1 },
] as const
