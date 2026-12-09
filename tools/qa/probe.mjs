// Frame-accuracy probe for the scroll film under wheel, trackpad and touch flicks.
// Usage: node tools/qa/probe.mjs <base-url> [WxH@dpr ...]
// For every animation frame while the page moves, the player records the frame the scroll position asks for and the
// frame on screen. Reports the share drawn exactly, off by one, the worst miss, long tasks, and whether the frame is
// exact once the scroll stops.
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'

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

const [base = 'http://localhost:5192', ...sizes] = process.argv.slice(2)
const viewports = (
  sizes.length
    ? sizes
    : ['1440x900@2', '1745x859@1.1', '1920x1080@1', '393x793@3']
).map(s => {
  const [wh, dpr = '1'] = s.split('@')
  const [w, h] = wh.split('x').map(Number)
  return { w, h, dpr: Number(dpr), name: s, touch: w < 700 }
})

const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const rows = []

async function settle(page) {
  await page.waitForTimeout(700)
  return page.evaluate(() => {
    const f = window.__film
    const p = f.probe
    const wanted = p.log.length ? p.log[p.log.length - 1][1] : f.drawnIndex
    return { drawn: f.drawnIndex, wanted, exact: f.drawnIndex === wanted }
  })
}

async function stats(page, name, vp, fn) {
  await page.evaluate(() => window.__film.resetProbe())
  const t0 = Date.now()
  await fn()
  const ms = Date.now() - t0
  const end = await settle(page)
  const p = await page.evaluate(() => {
    const { ticks, moving, exact, offBy1, maxOff, longTasks } =
      window.__film.probe
    return { ticks, moving, exact, offBy1, maxOff, longTasks }
  })
  const pct = n => (p.moving ? ((100 * n) / p.moving).toFixed(1) : '-') + '%'
  rows.push({
    vp: vp.name,
    name,
    ms,
    ...p,
    exactPct: pct(p.exact),
    within1Pct: pct(p.exact + p.offBy1),
    settledExact: end.exact,
  })
}

for (const vp of viewports) {
  const ctx = await browser.newContext({
    viewport: { width: vp.w, height: vp.h },
    deviceScaleFactor: vp.dpr,
    isMobile: vp.touch,
    hasTouch: vp.touch,
    extraHTTPHeaders: bypassHeaders,
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  const cdp = await ctx.newCDPSession(page)
  // QA_THROTTLE_MBPS=21 emulates a slower connection for a cold first visit.
  if (process.env.QA_THROTTLE_MBPS) {
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 25,
      downloadThroughput: (Number(process.env.QA_THROTTLE_MBPS) * 1e6) / 8,
      uploadThroughput: 1.25e6,
    })
  }
  let filmBytes = 0
  page.on('response', async r => {
    if (/\/film\/v12\/\w+\/\d+\.avif$/.test(r.url()))
      filmBytes += Number((await r.allHeaders())['content-length'] || 0)
  })
  const t0 = Date.now()
  await page.goto(base + '/', { waitUntil: 'load' })
  await page.waitForFunction(
    () => window.__film && window.__film.drawnIndex >= 0,
    null,
    { timeout: 30000 }
  )
  await page.waitForTimeout(2500)
  const top = () => page.evaluate(() => window.scrollTo(0, 0))

  if (!vp.touch) {
    await page.mouse.move(vp.w / 2, vp.h / 2)
    // A mouse wheel turned at an even pace, notch by notch.
    await stats(page, 'wheel, steady', vp, async () => {
      for (let i = 0; i < 70; i++) {
        await page.mouse.wheel(0, 100)
        await page.waitForTimeout(90)
      }
    })
    // A wheel spun hard.
    await stats(page, 'wheel, spun fast', vp, async () => {
      for (let i = 0; i < 80; i++) {
        await page.mouse.wheel(0, 120)
        await page.waitForTimeout(24)
      }
    })
    await top()
    await page.waitForTimeout(1200)
    // A trackpad swipe: small deltas every frame, easing out like inertial scrolling.
    await stats(page, 'trackpad swipe', vp, async () => {
      for (let s = 0; s < 3; s++) {
        let v = 60
        while (v > 1) {
          await page.mouse.wheel(0, v)
          await page.waitForTimeout(16)
          v *= 0.95
        }
        await page.waitForTimeout(250)
      }
    })
    // Scrolling back up the film.
    await stats(page, 'wheel, upwards', vp, async () => {
      for (let i = 0; i < 50; i++) {
        await page.mouse.wheel(0, -100)
        await page.waitForTimeout(50)
      }
    })
  } else {
    // Touch flicks with momentum, as a thumb does on a phone.
    await stats(page, 'touch flicks', vp, async () => {
      for (let i = 0; i < 6; i++) {
        await cdp.send('Input.synthesizeScrollGesture', {
          x: Math.round(vp.w / 2),
          y: Math.round(vp.h * 0.7),
          yDistance: -Math.round(vp.h * 0.5),
          speed: 2400,
          preventFling: false,
          gestureSourceType: 'touch',
        })
        await page.waitForTimeout(400)
      }
    })
    await stats(page, 'touch drag, slow', vp, async () => {
      await cdp.send('Input.synthesizeScrollGesture', {
        x: Math.round(vp.w / 2),
        y: Math.round(vp.h * 0.8),
        yDistance: -Math.round(vp.h * 0.6),
        speed: 500,
        preventFling: true,
        gestureSourceType: 'touch',
      })
    })
  }
  // A jump (chapter tick or the way back up): the frame must be right as soon as it lands.
  await stats(page, 'jump to end and back', vp, async () => {
    await page.evaluate(() =>
      window.scrollTo(0, window.__film.scrollYFor(15.5))
    )
    await page.waitForTimeout(900)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(600)
  })
  rows.push({
    vp: vp.name,
    name: `film download ${((filmBytes * 8) / 1e6 / ((Date.now() - t0) / 1000)).toFixed(1)} Mbit/s`,
  })
  if (errors.length) rows.push({ vp: vp.name, name: 'errors', errors })
  await ctx.close()
}

await browser.close()
console.table(
  rows.map(r => ({
    vp: r.vp,
    test: r.name,
    ms: r.ms,
    frames: r.moving,
    exact: r.exactPct,
    'within 1': r.within1Pct,
    'worst miss': r.maxOff,
    'long tasks': r.longTasks,
    'exact at rest': r.settledExact,
    errors: r.errors?.join(' | '),
  }))
)
