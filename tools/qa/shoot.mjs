// Screenshots for judging the build by eye. Usage:
//   node tools/qa/shoot.mjs <base-url> <out-dir> [home|pages|all] [WxH@dpr ...]
// Homepage shots wait until the film shows the exact frame for the scroll position.
import { chromium } from 'playwright'
import { readFileSync, mkdirSync } from 'node:fs'

const [
  base = 'http://localhost:5192',
  out = '/tmp/v2qa/shots',
  mode = 'all',
  ...sizes
] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const timeline = JSON.parse(
  readFileSync(new URL('../../src/content/film-timeline.json', import.meta.url))
)
const unitsAt = (frame, end = 'first') => {
  const pts = timeline.points
  if (end === 'first') return pts.find(p => p[1] >= frame)[0]
  let u = 0
  for (const p of pts) if (p[1] <= frame) u = p[0]
  return u
}
const mid = f => (unitsAt(f, 'first') + unitsAt(f, 'last')) / 2
// A share of a clip, keyframe to keyframe (src/film/timeline.ts: at), so the shots follow a new cut.
const K = timeline.keys
const at = (clip, s) => {
  const [a, b] = timeline.spans[clip]
  return Math.round(a + s * (b - a))
}

const viewports = (sizes.length ? sizes : ['1440x900@2', '393x793@3']).map(
  s => {
    const [wh, dpr = '1'] = s.split('@')
    const [w, h] = wh.split('x').map(Number)
    return { w, h, dpr: Number(dpr), name: s.replace('@', '_') }
  }
)

const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const problems = []

async function newPage(vp) {
  const ctx = await browser.newContext({
    viewport: { width: vp.w, height: vp.h },
    deviceScaleFactor: vp.dpr,
    isMobile: vp.w < 700 && vp.h > vp.w,
    hasTouch: vp.w < 700,
  })
  const page = await ctx.newPage()
  page.on('console', m => {
    if (m.type() === 'error' || m.type() === 'warning')
      problems.push(`${vp.name} ${page.url()} console.${m.type()}: ${m.text()}`)
  })
  page.on('pageerror', e =>
    problems.push(`${vp.name} ${page.url()} pageerror: ${e.message}`)
  )
  page.on('requestfailed', r => {
    // Media requests the browser cancels itself (range switching, page closed by the script) are not faults.
    if (
      r.failure()?.errorText === 'net::ERR_ABORTED' &&
      /\.(mp4|webm)$/.test(r.url())
    )
      return
    problems.push(
      `${vp.name} requestfailed ${r.url()} ${r.failure()?.errorText}`
    )
  })
  page.on('response', r => {
    if (r.status() >= 400) problems.push(`${vp.name} ${r.status()} ${r.url()}`)
  })
  return { ctx, page }
}

async function filmAt(page, u, settle = 900) {
  await page.evaluate(u => {
    const f = window.__film
    window.scrollTo(0, f ? f.scrollYFor(u) : u * innerHeight)
  }, u)
  await page
    .waitForFunction(
      () => {
        const f = window.__film
        if (!f) return true
        const p = f.probe
        return (
          f.drawnIndex >= 0 &&
          f.drawnIndex ===
            (p.log.length ? p.log[p.log.length - 1][1] : f.drawnIndex)
        )
      },
      null,
      { timeout: 30000 }
    )
    .catch(() => problems.push(`frame not exact at u=${u}`))
  await page.waitForTimeout(settle)
}

if (mode === 'home' || mode === 'all') {
  for (const vp of viewports) {
    const { ctx, page } = await newPage(vp)
    await page.goto(base + '/', { waitUntil: 'load' })
    await page.waitForTimeout(1200)
    const shots = [
      ['hero', 0],
      ['crane', unitsAt(at('A', 0.72))],
      ['about-draw', unitsAt(at('T1', 0.75))],
      ['about', mid(K.K3)],
      ['flood', unitsAt(at('T2', 0.7))],
      ['dive', unitsAt(K.K4B)],
      ['printing-in', unitsAt(at('C', 0.25))],
      ['printing', mid(K.K6)],
      ['projects', mid(K.K7)],
      ['tilt', unitsAt(at('E', 0.69))],
      ['end', timeline.units],
    ]
    const only = process.env.SHOTS ? process.env.SHOTS.split(',') : null
    for (const [name, u] of shots) {
      if (only && !only.includes(name)) continue
      await filmAt(page, u)
      await page.screenshot({
        path: `${out}/home-${vp.name}-${name}.jpg`,
        quality: 80,
      })
    }
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight)
    )
    await page.waitForTimeout(1500)
    await page.screenshot({
      path: `${out}/home-${vp.name}-closing.jpg`,
      quality: 80,
    })
    await ctx.close()
  }
}

if (mode === 'pages' || mode === 'all') {
  const routes = [
    '/projects',
    '/projects/printbot',
    '/projects/electric-dirt-bike-importing',
    '/experience',
    '/skills',
    '/photos',
    '/contact',
    '/ai',
    '/nope',
  ]
  for (const vp of viewports) {
    for (const route of routes) {
      const { ctx, page } = await newPage(vp)
      await page.goto(base + route, { waitUntil: 'load' })
      await page.waitForTimeout(700)
      await page.screenshot({
        path: `${out}/page-${vp.name}-${route.replace(/\//g, '_') || 'root'}-top.jpg`,
        quality: 80,
      })
      // Scroll through so every reveal fires, then shoot the whole page.
      const h = await page.evaluate(() => document.documentElement.scrollHeight)
      for (let y = 0; y < h; y += Math.round(vp.h * 0.6)) {
        await page.evaluate(y => window.scrollTo(0, y), y)
        await page.waitForTimeout(120)
      }
      await page.waitForTimeout(1300)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(400)
      await page.screenshot({
        path: `${out}/page-${vp.name}-${route.replace(/\//g, '_')}-full.jpg`,
        quality: 70,
        fullPage: true,
        // One pixel per CSS pixel: long pages at 3x pass Chrome's capture limit (16384 px).
        scale: 'css',
      })
      await ctx.close()
    }
  }
}

await browser.close()
console.log(
  problems.length
    ? problems.join('\n')
    : 'no console errors, warnings or failed requests'
)
