import type { Photo } from './types'

// Skills are shown as disciplines: the tools, where they were used, and real images of that work.

export interface Skill {
  id: string
  title: string
  text: string
  tools: string[]
  usedIn: { label: string; to: string }[]
  /** Real photos of the work. Falls back to the cyanotype art when there are none. */
  images: Photo[]
}

export const skills: Skill[] = [
  {
    id: 'cad',
    title: 'CAD and design',
    text: 'Part modelling, assemblies and drawings, and parametric toolpaths for printing.',
    tools: [
      'SolidWorks',
      'Fusion 360',
      'Rhino 3D',
      'Grasshopper',
      'Blender',
      'AutoCAD',
    ],
    usedIn: [
      { label: 'SRLK', to: '/experience#srlk' },
      { label: 'ROF’s 3D', to: '/projects/rofs-3d' },
      { label: 'Printbot', to: '/projects/printbot' },
    ],
    images: [
      {
        src: '/images/photos/srlk/srlk-printer.webp',
        alt: 'The converted Ender 3 with its printed gantry mounts and paste reservoir',
      },
      {
        src: '/images/skills/Blender/Screenshot-2026-03-07-134047.webp',
        alt: 'A Blender scene with a model of the retro radio on sand',
      },
    ],
  },
  {
    id: 'printing',
    title: '3D printing and production',
    text: 'FDM and resin printing, paste extrusion, slicing profiles, batch scheduling and finishing.',
    tools: [
      'Bambu Studio',
      'OrcaSlicer',
      'FDM',
      'Resin',
      'Paste extrusion',
      'G-code',
    ],
    usedIn: [
      { label: 'ROF’s 3D', to: '/projects/rofs-3d' },
      { label: 'SRLK', to: '/experience#srlk' },
      { label: 'Printbot', to: '/projects/printbot' },
    ],
    images: [
      {
        src: '/images/skills/3d-print/3DPrintBusinessLotsOfProducts.webp',
        alt: 'A batch of printed domes with parts inside, on a printer bed',
      },
      {
        src: '/images/photos/srlk/srlk-wall.webp',
        alt: 'A double-skin wall section printing in clay',
      },
      {
        src: '/images/photos/gallery/IMG_1481.webp',
        alt: 'Orange miniature vending machine on a print bed',
      },
    ],
  },
  {
    id: 'electronics',
    title: 'Electronics and prototyping',
    text: 'Wiring, soldering and small hardware builds around microcontrollers, single-board computers and motors.',
    tools: [
      'Raspberry Pi',
      'Arduino',
      'Soldering',
      'Sensors',
      'Motor controllers',
    ],
    usedIn: [{ label: 'SleepTracker100', to: '/projects/sleeptracker100' }],
    images: [
      {
        src: '/images/photos/SleepTracker_Rasspberry_Pi/SleepTracker_Rasspberry_Pi.webp',
        alt: 'The SleepTracker100 Raspberry Pi in a printed honeycomb case',
      },
      {
        src: '/images/skills/electronics/EbikeMotorElectronics.webp',
        alt: 'An electric bike hub motor opened up with its wiring and tools on a garden bench',
      },
    ],
  },
  {
    id: 'software',
    title: 'Software',
    text: 'Websites, tools and automation, mostly in Python and TypeScript, with the databases and hosting behind them.',
    tools: [
      'Python',
      'TypeScript',
      'React',
      'Next.js',
      'C',
      'C++',
      'Java',
      'Flutter',
      'Supabase',
      'PostgreSQL',
      'Docker',
      'Vercel',
    ],
    usedIn: [
      { label: 'Printbot', to: '/projects/printbot' },
      { label: 'EirPost', to: '/projects/eirpost' },
      { label: 'SleepTracker100', to: '/projects/sleeptracker100' },
    ],
    images: [],
  },
  {
    id: 'ai',
    title: 'AI and automation',
    text: 'Agents and language-model tools that handle routine admin, email and research.',
    tools: ['Claude Code', 'Codex', 'OpenCode', 'Local models', 'Playwright'],
    usedIn: [{ label: 'How I use AI', to: '/ai' }],
    images: [],
  },
  {
    id: 'site',
    title: 'Site engineering',
    text: 'Surveying, site checks, weekly reports and following up defects on a live building site.',
    tools: ['Surveying', 'Site checks', 'Reporting', 'Health and safety'],
    usedIn: [{ label: 'Walls Construction', to: '/experience#walls' }],
    images: [
      {
        src: '/images/skills/construction-site/Construction_Site.webp',
        alt: 'Reinforcement and formwork on the building site',
      },
      {
        src: '/images/skills/construction-site/Construction_Site1.webp',
        alt: 'Ductwork and pipes under a concrete soffit on site',
      },
    ],
  },
  {
    id: 'business',
    title: 'Running a small business',
    text: 'Pricing, sourcing, freight, stock, packing and customer support, and the product videos that sell it.',
    tools: [
      'Pricing',
      'Sourcing',
      'Freight',
      'Customer support',
      'Meta ads',
      'TikTok',
    ],
    usedIn: [
      { label: 'ROF’s 3D', to: '/projects/rofs-3d' },
      { label: 'Nuka-Cola Radio', to: '/projects/nukacolaradio' },
      { label: 'Dirt bikes', to: '/projects/electric-dirt-bike-importing' },
    ],
    images: [
      {
        src: '/images/photos/gallery/SprunkeColaMain.webp',
        alt: 'Two printed miniature vending machines, one red and one green',
      },
      {
        src: '/images/photos/NukaColaRadio/1.webp',
        alt: 'Red retro radio with a gold tuning dial',
      },
    ],
  },
]

/** Art shown for a discipline without photos. */
export const skillArt: Record<string, { src: string; alt: string }> = {
  software: {
    src: '/images/art/printbot.webp',
    alt: 'Cyanotype of a printer hot end above a printed cone, beside a string-art ring',
  },
  ai: {
    src: '/images/art/ai.webp',
    alt: 'Cyanotype of envelopes, a calendar and a phone linked to a central hub',
  },
}
