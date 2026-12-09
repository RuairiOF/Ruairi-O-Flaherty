// The QA matrix: every route at every viewport, with console, network, layout, head and accessibility checks.
// Usage: node tools/qa/matrix.mjs <base-url> <out-dir>   (run `npm run build` and a preview server first)
// Writes <out-dir>/matrix.json and a top-of-page screenshot per route and viewport; prints a summary.
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const [base = 'http://localhost:5192', out = '/tmp/v2qa/matrix'] =
  process.argv.slice(2)
mkdirSync(out, { recursive: true })

const sitemap = readFileSync(
  new URL('../../dist/sitemap.xml', import.meta.url),
  'utf8'
)
const routes = [
  ...sitemap.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g),
].map(m => m[1] || '/')
routes.push('/nope')

const VIEWPORTS = [
  { name: 'phone-390', w: 390, h: 844, dpr: 3, mobile: true },
  { name: 'phone-393', w: 393, h: 793, dpr: 3, mobile: true },
  { name: 'tablet-768', w: 768, h: 1024, dpr: 2, mobile: true },
  { name: 'laptop-1440', w: 1440, h: 900, dpr: 2 },
  { name: 'rof-1745', w: 1745, h: 859, dpr: 1.1 },
  { name: 'hd-1920', w: 1920, h: 1080, dpr: 1 },
  { name: 'qhd-2560', w: 2560, h: 1440, dpr: 1 },
  { name: 'landscape-844', w: 844, h: 390, dpr: 3, mobile: true },
  { name: 'reduced-1440', w: 1440, h: 900, dpr: 2, reduced: true },
]

// A protected preview: QA_BYPASS_FILE holds a Vercel automation bypass secret (never printed).
const bypassHeaders = process.env.QA_BYPASS_FILE
  ? {
      'x-vercel-protection-bypass': readFileSync(
        process.env.QA_BYPASS_FILE,
        'utf8'
      ).trim(),
      'x-vercel-set-bypass-cookie': 'true',
    }
  : {}
// QA_VIEWPORTS=laptop-1440,phone-393 runs a subset.
const only = process.env.QA_VIEWPORTS?.split(',')

const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const results = []
const problems = []

async function context(vp) {
  const ctx = await browser.newContext({
    viewport: { width: vp.w, height: vp.h },
    deviceScaleFactor: vp.dpr,
    isMobile: !!vp.mobile,
    hasTouch: !!vp.mobile,
    reducedMotion: vp.reduced ? 'reduce' : 'no-preference',
    extraHTTPHeaders: bypassHeaders,
  })
  await ctx.addInitScript(() => {
    window.__cls = 0
    window.__lcp = 0
    try {
      new PerformanceObserver(l => {
        for (const e of l.getEntries())
          if (!e.hadRecentInput) window.__cls += e.value
      }).observe({ type: 'layout-shift', buffered: true })
      new PerformanceObserver(l => {
        for (const e of l.getEntries()) window.__lcp = e.startTime
      }).observe({ type: 'largest-contentful-paint', buffered: true })
    } catch {}
  })
  return ctx
}

function watch(page, vp, log) {
  page.on('console', m => {
    if (m.type() === 'error' || m.type() === 'warning')
      log.push(`console.${m.type()}: ${m.text()}`)
  })
  page.on('pageerror', e => log.push(`pageerror: ${e.message}`))
  page.on('requestfailed', r => {
    if (
      r.failure()?.errorText === 'net::ERR_ABORTED' &&
      /\.(mp4|webm|avif)$/.test(r.url())
    )
      return
    log.push(`requestfailed ${r.url()} ${r.failure()?.errorText}`)
  })
  page.on('response', r => {
    if (r.status() >= 400 && !(r.url().endsWith('/nope') && r.status() === 404))
      log.push(`${r.status()} ${r.url()}`)
  })
}

const pageFacts = () => {
  const q = s => document.querySelector(s)
  const imgs = [...document.images]
  const name = document.querySelector('.nav__name')
  return {
    title: document.title,
    description: q('meta[name=description]')?.content ?? null,
    canonical: q('link[rel=canonical]')?.getAttribute('href') ?? null,
    ogImage: q('meta[property="og:image"]')?.content ?? null,
    robots: q('meta[name=robots]')?.content ?? null,
    h1: document.querySelectorAll('h1').length,
    imgsWithoutAlt: imgs
      .filter(i => !i.hasAttribute('alt'))
      .map(i => i.currentSrc || i.src),
    brokenImgs: imgs
      .filter(
        i =>
          i.complete &&
          i.naturalWidth === 0 &&
          i.getAttribute('loading') !== 'lazy'
      )
      .map(i => i.src),
    overflowX: document.documentElement.scrollWidth - innerWidth,
    nameClipped: name ? name.scrollWidth > name.clientWidth + 1 : null,
    cls: window.__cls,
    lcp: Math.round(window.__lcp),
    still: document.documentElement.classList.contains('still-film'),
  }
}

for (const vp of VIEWPORTS) {
  if (only && !only.includes(vp.name)) continue
  const ctx = await context(vp)
  for (const route of routes) {
    const log = []
    const page = await ctx.newPage()
    watch(page, vp, log)
    const t0 = Date.now()
    const res = await page.goto(base + route, { waitUntil: 'load' })
    const loadMs = Date.now() - t0
    await page.waitForTimeout(route === '/' ? 1500 : 600)
    const shot = `${out}/${vp.name}${route.replace(/\//g, '_') || '_home'}.jpg`
    await page.screenshot({ path: shot, quality: 70 })
    const first = await page.evaluate(pageFacts)
    // Walk the page so every reveal, lazy image and (on the homepage) every film chapter runs.
    const h = await page.evaluate(() => document.documentElement.scrollHeight)
    const step = Math.round(vp.h * (route === '/' ? 0.35 : 0.7))
    for (let y = 0; y <= h; y += step) {
      await page.evaluate(y => window.scrollTo(0, y), y)
      await page.waitForTimeout(route === '/' ? 90 : 60)
    }
    await page.waitForTimeout(900)
    const after = await page.evaluate(pageFacts)
    const film =
      route === '/'
        ? await page.evaluate(() => {
            const f = window.__film
            if (!f) return null
            return {
              profile: f.profile ?? null,
              drawn: f.drawnIndex,
              longTasks: f.probe.longTasks,
              ticks: f.probe.ticks,
            }
          })
        : null
    const og = first.ogImage ? new URL(first.ogImage).pathname : null
    const ogStatus = og ? (await page.request.get(base + og)).status() : null
    results.push({
      vp: vp.name,
      route,
      status: res?.status(),
      loadMs,
      first,
      after,
      film,
      ogStatus,
      log,
    })
    const bad = [
      ...log,
      after.overflowX > 0 ? `horizontal overflow ${after.overflowX}px` : null,
      after.h1 !== 1 ? `${after.h1} h1 elements` : null,
      after.imgsWithoutAlt.length
        ? `images without alt: ${after.imgsWithoutAlt.join(', ')}`
        : null,
      after.brokenImgs.length
        ? `broken images: ${after.brokenImgs.join(', ')}`
        : null,
      after.nameClipped ? 'navbar name clipped' : null,
      ogStatus && ogStatus !== 200 ? `og image ${og} ${ogStatus}` : null,
      first.cls > 0.02 ? `CLS on load ${first.cls.toFixed(3)}` : null,
      vp.reduced && route === '/' && !after.still
        ? 'reduced motion did not switch to stills'
        : null,
    ].filter(Boolean)
    for (const b of bad) problems.push(`${vp.name} ${route}: ${b}`)
    await page.close()
  }
  await ctx.close()
  console.log(`${vp.name}: done`)
}

await browser.close()
writeFileSync(`${out}/matrix.json`, JSON.stringify(results, null, 2))
const cls = results.map(r => r.after.cls)
const lcp = results.filter(r => r.first.lcp).map(r => r.first.lcp)
console.log(
  `\n${results.length} page loads across ${VIEWPORTS.length} viewports and ${routes.length} routes`
)
console.log(
  `max CLS ${Math.max(...cls).toFixed(4)}, median LCP ${lcp.sort((a, b) => a - b)[Math.floor(lcp.length / 2)]} ms, max LCP ${Math.max(...lcp)} ms`
)
console.log(problems.length ? problems.join('\n') : 'no problems found')
