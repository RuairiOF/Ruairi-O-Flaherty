// Share images (1200 x 630) for every page, drawn from the site's own film stills and cyanotype art.
// Run after changing a page title, a project or its art:  npx tsx tools/og/make-og.ts
// Writes public/og/*.jpg, the paths src/seo.ts points at.
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { projects } from '../../src/content/projects'
import { ai } from '../../src/content/ai'
import { artGround } from '../../src/content/art'
import { FILM_BASE } from '../../src/film/assets'

const root = resolve(import.meta.dirname, '../..')
const pub = join(root, 'public')
const out = join(pub, 'og')
const tmp = '/tmp/rof-og'
mkdirSync(out, { recursive: true })
mkdirSync(tmp, { recursive: true })

const font = readFileSync(
  join(pub, 'fonts/montserrat-latin-wght.woff2')
).toString('base64')
const file = (p: string) => 'file://' + join(pub, p)
const NAME = 'Ruairí O’Flaherty'

// Film cards: `zoom` widens the still from its left edge, which moves the subject right and leaves the calm left side
// for the words; `top` puts the words high where the bottom of the frame is busy. Bands: `shift` slides the art right.
type Card =
  | {
      out: string
      kind: 'film'
      still: string
      title: string
      line?: string
      zoom?: number
      y?: number
      top?: boolean
      home?: boolean
      ink?: boolean
    }
  | {
      out: string
      kind: 'band'
      art: string
      title: string
      label?: string
      line?: string
      shift?: number
    }

const cards: Card[] = [
  {
    out: 'home',
    kind: 'film',
    still: 'K1',
    zoom: 1.3,
    y: 0.3,
    title: NAME,
    line: 'Mechanical engineering student at UCD.',
    top: true,
    home: true,
  },
  {
    out: 'projects',
    kind: 'film',
    still: 'K7',
    zoom: 1.32,
    y: 0.2,
    title: 'Projects',
    line: 'A 3D-printing shop, print automation, a sleep tracker and more.',
  },
  {
    out: 'experience',
    kind: 'band',
    art: '/images/art/srlk.webp',
    title: 'Experience',
    line: 'Placements, work and study, newest first.',
  },
  {
    out: 'skills',
    kind: 'film',
    still: 'K3',
    title: 'Skills',
    line: 'CAD, 3D printing, electronics and software, and where each was used.',
  },
  // Bright water takes ink, as the navbar does over the same frames.
  {
    out: 'photos',
    kind: 'film',
    still: 'K4',
    title: 'Photos',
    line: 'Printed work: miniature vending machines, arcade models and props.',
    ink: true,
  },
  {
    out: 'contact',
    kind: 'film',
    still: 'K8',
    title: 'Contact',
    line: 'Email is the best way to reach me.',
  },
  {
    out: 'ai',
    kind: 'band',
    art: ai.art.src,
    title: ai.title,
    line: 'An assistant for university admin, email and outreach.',
  },
  ...projects.map(
    (p): Card => ({
      out: `project-${p.slug}`,
      kind: 'band',
      art: p.art.src,
      title: p.title,
      label: p.kind,
      line: p.summary,
      shift:
        p.slug === 'electric-dirt-bike-importing'
          ? 150
          : p.slug === 'sleeptracker100'
            ? 130
            : 0,
    })
  ),
]

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function html(c: Card) {
  const bg =
    c.kind === 'film'
      ? `<img class="still" src="${file(`${FILM_BASE.slice(1)}/stills/${c.still}-w1920.jpg`)}" style="width:${1200 * (c.zoom ?? 1)}px;top:${-(675 * (c.zoom ?? 1) - 630) * (c.y ?? 0.5)}px"><div class="shade${c.top ? ' shade--top' : ''}"></div>`
      : `<div class="ground" style="background:${artGround[c.art] ?? '#0b3377'}"></div><img class="art" src="${file(c.art.slice(1))}" style="right:${-40 - (c.shift ?? 0)}px">`
  const top =
    c.kind === 'film' && c.home ? '' : `<div class="name">${NAME}</div>`
  const label =
    c.kind === 'band' && c.label
      ? `<div class="label">${esc(c.label)}</div>`
      : ''
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: M; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 100 900; }
* { margin: 0; box-sizing: border-box; }
html, body { width: 1200px; height: 630px; overflow: hidden; }
body { position: relative; font-family: M, sans-serif; color: #fff; background: #071c45; -webkit-font-smoothing: antialiased; }
.still { position: absolute; left: 0; height: auto; }
.shade { position: absolute; inset: 0; background: linear-gradient(100deg, rgb(4 22 66 / 0.42) 0%, rgb(4 22 66 / 0.18) 40%, rgb(4 22 66 / 0) 64%),
  linear-gradient(0deg, rgb(4 22 66 / 0.5) 0%, rgb(4 22 66 / 0) 48%); }
.shade--top { background: linear-gradient(100deg, rgb(4 22 66 / 0.42) 0%, rgb(4 22 66 / 0.18) 40%, rgb(4 22 66 / 0) 64%),
  linear-gradient(180deg, rgb(4 22 66 / 0.5) 0%, rgb(4 22 66 / 0) 52%); }
.ground { position: absolute; inset: 0; }
.art { position: absolute; top: 0; right: -40px; height: 630px; width: 945px; object-fit: cover;
  -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 34%); mask-image: linear-gradient(90deg, transparent 0, #000 34%); }
.name { position: absolute; left: 64px; top: 52px; font-size: 24px; font-weight: 600; letter-spacing: -0.01em; }
.text { position: absolute; left: 64px; bottom: 64px; width: ${c.kind === 'band' ? 560 : 520}px; }
.top .text { top: 112px; bottom: auto; }
.label { font-size: 22px; font-weight: 500; color: #cfe1f2; margin-bottom: 14px; }
h1 { font-size: ${c.kind === 'film' && c.home ? 84 : 76}px; font-weight: 600; line-height: 1.02; letter-spacing: -0.032em; text-wrap: balance; text-shadow: 0 1px 24px rgb(4 22 66 / 0.25); }
p { margin-top: 20px; font-size: 26px; font-weight: 450; line-height: 1.4; color: rgb(255 255 255 / 0.92); text-wrap: balance; text-shadow: 0 1px 16px rgb(4 22 66 / 0.3); }
.home .text { top: 64px; bottom: auto; width: 480px; }
.ink { color: #0b1b3a; }
.ink h1, .ink p { color: #0b1b3a; text-shadow: none; }
.ink .shade { display: none; }
</style></head><body class="${[c.kind === 'film' && c.home && 'home', c.kind === 'film' && c.top && 'top', c.kind === 'film' && c.ink && 'ink'].filter(Boolean).join(' ')}">${bg}${top}<div class="text">${label}<h1>${esc(c.title)}</h1>${c.line ? `<p>${esc(c.line)}</p>` : ''}</div></body></html>`
}

const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 1,
})
for (const c of cards) {
  const path = join(tmp, `${c.out}.html`)
  writeFileSync(path, html(c))
  await page.goto('file://' + path, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({
    path: join(out, `${c.out}.jpg`),
    type: 'jpeg',
    quality: 84,
  })
  console.log('og/' + c.out + '.jpg')
}
await browser.close()
