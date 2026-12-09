#!/usr/bin/env tsx
/**
 * Static build: renders every page to full HTML (so the first paint is the real page, with no loader, and search
 * engines read the content), then writes 404.html, sitemap.xml and robots.txt. Runs after `vite build` (client) and
 * `vite build --ssr src/entry-server.tsx` (server bundle in dist-ssr).
 */
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { FILM_BASE } from '../src/film/assets'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const ssrEntry = join(root, 'dist-ssr', 'entry-server.js')

type Render = (path: string) => Promise<{ html: string; head: string }>

const { render, indexablePaths } = (await import(
  pathToFileURL(ssrEntry).href
)) as {
  render: Render
  indexablePaths: string[]
}

const template = readFileSync(join(dist, 'index.html'), 'utf8')
if (
  !template.includes('<!--app-head-->') ||
  !template.includes('<!--app-html-->')
) {
  throw new Error(
    'dist/index.html is missing the app-head or app-html placeholder'
  )
}

// The stills in the CSS must come from the current cut (FILM_BASE in src/film/assets.ts), whose folder a new cut renames.
for (const f of readdirSync(join(dist, 'assets')).filter(n =>
  n.endsWith('.css')
)) {
  for (const m of readFileSync(join(dist, 'assets', f), 'utf8').matchAll(
    /\/film\/([\w.-]+)\//g
  )) {
    if (`/film/${m[1]}` !== FILM_BASE) {
      throw new Error(
        `${f} points at /film/${m[1]} but the cut is ${FILM_BASE}: update the URLs in src/styles/home.css`
      )
    }
  }
}

// The homepage's first frame, fetched with the HTML so the film is there at first paint.
const homePreload = [
  `<link rel="preload" as="image" type="image/avif" href="${FILM_BASE}/w1920/0000.avif" media="(min-aspect-ratio: 31/50)" fetchpriority="high" />`,
  `<link rel="preload" as="image" type="image/avif" href="${FILM_BASE}/p544/0000.avif" media="(max-aspect-ratio: 31/50)" fetchpriority="high" />`,
].join('\n    ')

function page(head: string, html: string, path: string): string {
  return template
    .replace('<!--app-head-->', head)
    .replace(
      '<div id="root"><!--app-html-->',
      `<div id="root" data-path="${path}">${html}`
    )
}

const written: string[] = []
for (const path of indexablePaths) {
  const { html, head } = await render(path)
  const extra = path === '/' ? `\n    ${homePreload}` : ''
  const file =
    path === '/'
      ? join(dist, 'index.html')
      : join(dist, path.slice(1), 'index.html')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, page(head + extra, html, path))
  written.push(path)
}

{
  const { html, head } = await render('/404')
  writeFileSync(join(dist, '404.html'), page(head, html, '*'))
}

const today = new Date().toISOString().slice(0, 10)
const site = 'https://www.ruairioflaherty.ie'
const urls = indexablePaths
  .map(p => {
    const loc = p === '/' ? `${site}/` : `${site}${p}`
    const priority = p === '/' ? '1.0' : p.split('/').length > 2 ? '0.7' : '0.8'
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${priority}</priority>\n  </url>`
  })
  .join('\n')
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
)
writeFileSync(
  join(dist, 'robots.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`
)

rmSync(join(root, 'dist-ssr'), { recursive: true, force: true })
console.log(
  `prerendered ${written.length} pages + 404.html, sitemap.xml, robots.txt`
)
