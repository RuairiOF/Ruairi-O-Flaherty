/** Homepage words. The longer write-ups live in cv.ts. */

export const HERO = {
  /** Two lines under the name. */
  lead: ['Mechanical engineering student at UCD, Dublin.', 'I design and make things in my spare time.'],
}

export const ABOUT = {
  text: 'I’m Ruairí, a mechanical engineering student at UCD in Dublin. Outside my course I work on 3D printing, electronics and software. Two of those projects, ROF’s 3D and EirPost, turned into businesses. This site covers my projects and work experience.',
  facts: [
    ['Studying', 'Mechanical engineering (BEng), UCD'],
    ['Based in', 'Dublin, Ireland'],
    ['Working on', 'EirPost and Printbot'],
    ['Interests', '3D printing, electronics and bikes'],
  ] as [string, string][],
}

/**
 * What the film says as it plays. `at` is where each part sits in the film,
 * as a share of its length, so the same words fit any film.
 */
export interface Chapter {
  id: string
  index: string
  label: string
  title: string
  body: string
  at: [number, number]
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'design',
    index: '01',
    label: 'Design',
    title: 'CAD and part design',
    body: 'I use SolidWorks and Fusion 360 for parts and assemblies, and Blender for renders.',
    at: [0.1, 0.19],
  },
  {
    id: 'make',
    index: '02',
    label: 'Make',
    title: 'Printing and assembly',
    body: 'Most of my hardware projects use 3D-printed parts and some electronics. Running eight printers for my shop gave me a lot of practice with both.',
    at: [0.21, 0.33],
  },
  {
    id: 'ship',
    index: '03',
    label: 'Ship',
    title: 'Shipping and software',
    body: 'EirPost grew out of the label-printing script I used for my own shop. I now work on the software and the day-to-day shipping service.',
    at: [0.4, 0.62],
  },
  {
    id: 'print',
    index: '04',
    label: 'Print',
    title: 'Printing for construction',
    body: 'In summer 2026 I turned a desktop printer into a clay paste extruder at SRLK in Aberdeen, as groundwork for 3D-printed buildings.',
    at: [0.65, 0.85],
  },
  {
    id: 'now',
    index: '05',
    label: 'Now',
    title: 'What I’m doing now',
    body: 'Studying at UCD and working on EirPost and Printbot. I fit in electronics and bike projects when I have time.',
    at: [0.88, 1],
  },
]

export interface Stat {
  value: string
  label: string
}

export interface Featured {
  slug: string
  index: string
  title: string
  role: string
  desc: string
  stats: Stat[]
  image: { src: string; alt: string; caption: string }
  links: { label: string; href: string; external?: boolean }[]
}

export const FEATURED: Featured[] = [
  {
    slug: 'eirpost',
    index: '01',
    title: 'EirPost',
    role: 'Founder, 2025 to now',
    desc: 'An Post shipping labels and order fulfilment for Irish online shops. It started with a script to print labels for my own orders, then grew into a service other shops could use.',
    stats: [{ value: 'Up to 40%', label: 'Lower shipping costs' }],
    image: {
      src: '/images/home/eirpost-main.webp',
      alt: 'A shop’s unfulfilled orders, ready for EirPost to fulfil',
      caption: 'Orders waiting for labels',
    },
    links: [
      { label: 'Read more', href: '/projects/eirpost' },
      { label: 'eirpost.ie', href: 'https://eirpost.ie', external: true },
    ],
  },
  {
    slug: 'rofs-3d',
    index: '02',
    title: 'ROF’s 3D',
    role: 'Founder',
    desc: 'An online shop for 3D-printed products. I designed the parts, ran eight printers and packed the orders. Most customers found the shop through videos of the printing process.',
    stats: [
      { value: '1,000+', label: 'Orders shipped' },
      { value: '€50k+', label: 'Revenue' },
      { value: '4.8', label: 'Average rating out of 5' },
    ],
    image: {
      src: '/images/home/rofs3d-vending.webp',
      alt: 'A printed miniature vending machine, lit from inside',
      caption: 'Miniature vending machine, one of the shop’s products',
    },
    links: [
      { label: 'Read more', href: '/projects/rofs-3d' },
      { label: 'TikTok', href: 'https://www.tiktok.com/@rofs3d.com', external: true },
    ],
  },
]

export interface MoreRow {
  slug: string
  index: string
  title: string
  desc: string
  meta: string
}

export const MORE: MoreRow[] = [
  { slug: 'cashew', index: '03', title: 'Cashew', desc: 'A team project built during Patch at Dogpatch Labs.', meta: 'Patch ’25' },
  {
    slug: 'sleeptracker100',
    index: '04',
    title: 'SleepTracker100',
    desc: 'A Raspberry Pi experiment in sleep tracking and voice notes.',
    meta: 'Raspberry Pi, Python',
  },
  {
    slug: 'nukacolaradio',
    index: '05',
    title: 'Nukacola Radio',
    desc: 'A past project sourcing and selling retro Bluetooth radios.',
    meta: 'Consumer electronics',
  },
  {
    slug: 'electric-dirt-bike-importing',
    index: '06',
    title: 'Electric dirt bike importing',
    desc: 'Buying Sur-Ron and Talaria bikes direct, riding them and selling them on.',
    meta: 'Direct importing',
  },
  {
    slug: 'printbot',
    index: '07',
    title: 'Printbot',
    desc: 'Software for finding models, preparing print files and managing a printer queue.',
    meta: 'Python, Bambu Lab',
  },
]

export interface Discipline {
  index: string
  name: string
  what: string
  tools: string[]
}

export const DISCIPLINES: Discipline[] = [
  {
    index: '01',
    name: 'Design',
    what: 'Part models, assemblies, technical drawings and product renders.',
    tools: ['SolidWorks', 'Fusion 360', 'Blender', 'AutoCAD', 'FEA', 'Technical drawing'],
  },
  {
    index: '02',
    name: 'Make',
    what: 'Printed parts, small circuits and prototype assembly.',
    tools: ['FDM printing', 'Resin printing', 'Paste extrusion', 'Soldering', 'Arduino', 'Raspberry Pi'],
  },
  {
    index: '03',
    name: 'Software',
    what: 'Websites, small applications and scripts for repetitive jobs.',
    tools: ['Python', 'TypeScript', 'React', 'Next.js', 'Flutter', 'Supabase', 'Docker'],
  },
  {
    index: '04',
    name: 'Business',
    what: 'Postage, stock, pricing, customer support and accounts.',
    tools: ['Pricing', 'Logistics', 'Meta Ads', 'TikTok Ads', 'Content', 'Profit and loss'],
  },
]

export const CONTACT = {
  email: 'ruairioflaherty1@gmail.com',
  linkedin: 'https://www.linkedin.com/in/ruairioflaherty/',
  github: 'https://github.com/RuairiOF',
}
