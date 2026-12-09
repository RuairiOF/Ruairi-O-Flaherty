// Frame-accuracy probe for the scroll film under wheel, trackpad and touch flicks.
// Usage: node tools/qa/probe.mjs <base-url> [WxH@dpr ...]
// Runs in Google Chrome (QA_CHANNEL=chrome, the default) so the H.264 film decodes as it does for visitors; the
// bundled Chromium has no H.264 and shows the AVIF fallback (QA_CHANNEL=chromium tests that path).
// QA_THROTTLE_MBPS=50 emulates a connection of that speed for a cold first visit. QA_FILM=avif tests the AVIF fallback.
// QA_LOG=dir writes each test's per-frame log there.
// For every animation frame while the page moves, the player records the frame the scroll position asks for and the
// frame on screen. Reports the share drawn exactly, off by one, the mean, 95th percentile and worst miss, long tasks,
// and how long after the scroll stops the exact frame is on screen.
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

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

const channel = process.env.QA_CHANNEL ?? 'chrome'
// A visible window: headless Chrome on macOS skips frames even on a blank page (QA_HEADLESS=1 to hide it anyway).
const browser = await chromium.launch({
  ...(channel === 'chromium' ? {} : { channel }),
  headless: process.env.QA_HEADLESS === '1',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const rows = []

// Wait for the scroll to come to rest (Lenis glides on after the last input), then for the exact frame.
// Returns how long the exact frame took after the scroll stopped, or -1 if it was not there within 6 s.
async function settle(page) {
  return page.evaluate(async () => {
    const f = window.__film
    const raf = () => new Promise(r => requestAnimationFrame(r))
    const t0 = performance.now()
    let y = scrollY
    let still = 0
    while (still < 10 && performance.now() - t0 < 10000) {
      await raf()
      if (scrollY === y) still++
      else {
        still = 0
        y = scrollY
      }
    }
    const stop = performance.now()
    while (performance.now() - stop < 6000) {
      if (f.drawnIndex === f.wantedIndex)
        return Math.round(performance.now() - stop)
      await raf()
    }
    return -1
  })
}

// Wait until the page has stopped scrolling.
const idle = page =>
  page.evaluate(async () => {
    for (let i = 0; i < 100; i++) {
      const y = scrollY
      await new Promise(r => setTimeout(r, 120))
      if (scrollY === y) return
    }
  })

async function stats(page, name, vp, fn) {
  await page.evaluate(() => window.__film.resetProbe())
  const t0 = Date.now()
  await fn()
  const ms = Date.now() - t0
  const settleMs = await settle(page)
  const p = await page.evaluate(() => {
    const { ticks, moving, exact, offBy1, maxOff, longTasks, log } =
      window.__film.probe
    const offs = log
      .map(([, want, drawn]) => (drawn < 0 ? 99 : Math.abs(drawn - want)))
      .sort((a, b) => a - b)
    const mean = offs.length ? offs.reduce((a, b) => a + b, 0) / offs.length : 0
    const p95 = offs.length ? offs[Math.floor(offs.length * 0.95)] : 0
    return { ticks, moving, exact, offBy1, maxOff, longTasks, mean, p95, log }
  })
  // QA_LOG=dir keeps each test's log ([ms, frame wanted, frame drawn] per animation frame) for a closer look.
  if (process.env.QA_LOG) {
    mkdirSync(process.env.QA_LOG, { recursive: true })
    writeFileSync(
      `${process.env.QA_LOG}/${vp.name}-${name.replace(/[^\w]+/g, '-')}.json`,
      JSON.stringify(p.log)
    )
  }
  delete p.log
  const pct = n => (p.moving ? ((100 * n) / p.moving).toFixed(1) : '-') + '%'
  rows.push({
    vp: vp.name,
    name,
    ms,
    ...p,
    exactPct: pct(p.exact),
    within1Pct: pct(p.exact + p.offBy1),
    settleMs,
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
    if (/\/film\/[\w.-]+\/(h264-\w+\/)?\w+\/\d+\.(avif|bin)$/.test(r.url()))
      filmBytes += Number((await r.allHeaders())['content-length'] || 0)
  })
  const t0 = Date.now()
  // QA_FILM=avif loads the AVIF fallback in place of H.264.
  await page.goto(
    base + (process.env.QA_FILM ? `/?film=${process.env.QA_FILM}` : '/'),
    { waitUntil: 'load' }
  )
  await page.waitForFunction(
    () => window.__film && window.__film.drawnIndex >= 0,
    null,
    { timeout: 30000 }
  )
  await page.waitForTimeout(2500)
  // Back to the top once the last glide has finished (a glide still running would carry the page back down).
  const top = async () => {
    await idle(page)
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.scrollTo(0, 0))
      await idle(page)
      if ((await page.evaluate(() => scrollY)) === 0) return
    }
    throw new Error('could not get back to the top')
  }
  const how = await page.evaluate(() => {
    const f = window.__film
    return `${f.mode}${f.mode === 'h264' ? (f.hardware ? ', hardware' : ', software') : ''}`
  })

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
  // A jump (chapter tick or the way back up): how long after landing the exact frame is on screen.
  await idle(page)
  const jump = to =>
    page.evaluate(async to => {
      const f = window.__film
      const raf = () => new Promise(r => requestAnimationFrame(r))
      window.scrollTo(0, to < 0 ? 0 : f.scrollYFor(to))
      const t0 = performance.now()
      await raf()
      await raf()
      while (performance.now() - t0 < 6000) {
        if (f.drawnIndex === f.wantedIndex)
          return Math.round(performance.now() - t0)
        await raf()
      }
      return -1
    }, to)
  rows.push({
    vp: vp.name,
    name: 'jump to the end',
    settleMs: await jump(15.5),
  })
  await page.waitForTimeout(900)
  rows.push({
    vp: vp.name,
    name: 'jump back to the top',
    settleMs: await jump(-1),
  })
  rows.push({
    vp: vp.name,
    name: `film ${how}: ${(filmBytes / 1e6).toFixed(1)} MB in ${((Date.now() - t0) / 1000).toFixed(0)} s`,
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
    'mean miss': r.mean?.toFixed(2),
    'p95 miss': r.p95,
    'worst miss': r.maxOff,
    'long tasks': r.longTasks,
    'exact after stop (ms)': r.settleMs,
    errors: r.errors?.join(' | '),
  }))
)
