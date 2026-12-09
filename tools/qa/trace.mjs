// Performance traces of every page while scrolling and clicking, in Google Chrome.
// Usage: node tools/qa/trace.mjs <base-url> [WxH@dpr ...] [--pages /,/projects] [--cpu 4] [--save dir]
// For each page and screen size: a cold load, then a steady scroll to the bottom (mouse wheel, or touch flicks on a
// phone), then the page's own interactions (a project opened, a photo opened, the toolpath switched, the water
// touched). A Chrome trace covers each phase. Reported per phase: frames over 25 ms and 50 ms (missed vsyncs, from
// requestAnimationFrame), the 95th percentile and worst frame, main-thread busy time, long tasks, script, style,
// layout (and forced layout inside script), paint, GC, GPU-process busy time, and how long the wheel took to answer.
// Chrome runs in a visible window (QA_HEADLESS=1 to hide it): headless Chrome on macOS skips frames even on a
// blank page, so its frame times say nothing about the site. A 2 px corner element runs a compositor animation
// while recording, so Chrome never skips a frame for want of anything to draw.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'

const argv = process.argv.slice(2)
const flag = (name, dflt) => {
  const i = argv.indexOf(name)
  if (i < 0) return dflt
  const v = argv[i + 1]
  argv.splice(i, 2)
  return v
}
const cpu = Number(flag('--cpu', '1'))
const save = flag('--save', '')
const pagesArg = flag('--pages', '')
const [base = 'http://localhost:5192', ...sizes] = argv
const viewports = (sizes.length ? sizes : ['1745x859@1.1', '393x793@3']).map(
  s => {
    const [wh, dpr = '1'] = s.split('@')
    const [w, h] = wh.split('x').map(Number)
    return { w, h, dpr: Number(dpr), name: s, touch: w < 700 }
  }
)
const PAGES = pagesArg
  ? pagesArg.split(',')
  : [
      '/',
      '/projects',
      '/projects/printbot',
      '/experience',
      '/skills',
      '/photos',
      '/ai',
      '/contact',
    ]

const CATEGORIES = [
  'devtools.timeline',
  'disabled-by-default-devtools.timeline',
  'disabled-by-default-devtools.timeline.frame',
  'toplevel',
  'blink.user_timing',
  'latencyInfo',
  'gpu',
  // Stacks on style and layout that script forced, so thrash can be traced to a line.
  'disabled-by-default-devtools.timeline.stack',
]

const browser = await chromium.launch({
  channel: process.env.QA_CHANNEL ?? 'chrome',
  headless: process.env.QA_HEADLESS === '1',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const rows = []
if (save) mkdirSync(save, { recursive: true })
const sys = await browser.newBrowserCDPSession()
/** CPU seconds used so far by each kind of Chrome process (renderers include their workers). */
async function cpuByType() {
  const { processInfo } = await sys.send('SystemInfo.getProcessInfo')
  const out = {}
  for (const p of processInfo) out[p.type] = (out[p.type] ?? 0) + p.cpuTime
  return out
}

const pause = (page, ms) => page.waitForTimeout(ms)

/** Mouse-wheel notches at an even pace until the page stops moving (or `max` notches). */
async function wheelDown(
  page,
  vp,
  timings,
  { step = 100, gap = 90, max = 400 } = {}
) {
  await page.mouse.move(vp.w / 2, vp.h / 2)
  let still = 0
  let lastY = -1
  for (let i = 0; i < max && still < 12; i++) {
    const t = Date.now()
    await page.mouse.wheel(0, step)
    timings.push(Date.now() - t)
    await pause(page, gap)
    const y = await page.evaluate(() => window.scrollY)
    still = y === lastY ? still + 1 : 0
    lastY = y
  }
}

async function flickDown(page, vp, cdp, { max = 40 } = {}) {
  let still = 0
  let lastY = -1
  for (let i = 0; i < max && still < 3; i++) {
    await cdp.send('Input.synthesizeScrollGesture', {
      x: Math.round(vp.w / 2),
      y: Math.round(vp.h * 0.75),
      yDistance: -Math.round(vp.h * 0.55),
      speed: 1800,
      preventFling: false,
      gestureSourceType: 'touch',
    })
    await pause(page, 500)
    const y = await page.evaluate(() => window.scrollY)
    still = y === lastY ? still + 1 : 0
    lastY = y
  }
}

async function toTop(page) {
  await page.evaluate(() => window.scrollTo(0, 0))
  await pause(page, 600)
}

/** Click (or tap) the first visible element matching sel, scrolled into view first. */
async function hit(page, vp, sel) {
  const el = page.locator(sel).first()
  if (!(await el.count())) return false
  await el.scrollIntoViewIfNeeded()
  await pause(page, 500)
  if (vp.touch) await el.tap()
  else await el.click()
  return true
}

/** Page-specific interactions after the scroll. */
const INTERACT = {
  '/': async (page, vp) => {
    // The chapter ticks jump through the film; then the water at the end.
    await toTop(page)
    for (const t of ['about', 'printing', 'projects']) {
      const el = page.locator(`[data-tick="${t}"]`).first()
      if (await el.count()) {
        if (vp.touch) await el.tap().catch(() => undefined)
        else await el.click().catch(() => undefined)
        await pause(page, 1600)
      }
    }
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight)
    )
    await pause(page, 1200)
    if (!vp.touch)
      for (let i = 0; i < 40; i++)
        await page.mouse.move(200 + i * 30, vp.h * 0.6 + Math.sin(i / 3) * 80)
  },
  '/projects': async (page, vp) => {
    await toTop(page)
    if (!vp.touch)
      for (let i = 0; i < 30; i++)
        await page.mouse.move(vp.w * 0.5 + Math.sin(i / 4) * 300, 300 + i * 12)
    await hit(page, vp, '.work__row')
    await pause(page, 1800)
    await page.goBack()
    await pause(page, 1500)
  },
  '/projects/printbot': async (page, vp) => {
    const g = page.locator('.gallery__img').first()
    if ((await g.count()) && !vp.touch) {
      await g.scrollIntoViewIfNeeded()
      await pause(page, 400)
      const b = await g.boundingBox()
      if (b)
        for (let i = 0; i < 50; i++)
          await page.mouse.move(
            b.x + (b.width * (i % 25)) / 25,
            b.y + b.height * (0.2 + 0.6 * (i / 50))
          )
    }
    await hit(page, vp, '.gallery__button')
    await pause(page, 1200)
    await page.keyboard.press('ArrowRight')
    await pause(page, 900)
    await page.keyboard.press('Escape')
    await pause(page, 900)
  },
  '/experience': async (page, vp) => {
    const btn = page.locator('.toolpath__btn')
    if (await btn.count()) {
      await btn.first().scrollIntoViewIfNeeded()
      await pause(page, 800)
      for (let i = 0; i < Math.min(3, await btn.count()); i++) {
        if (vp.touch) await btn.nth(i).tap()
        else await btn.nth(i).click()
        await pause(page, 1200)
      }
    }
  },
  '/photos': async (page, vp) => {
    await toTop(page)
    await hit(page, vp, '.gallery__button')
    await pause(page, 1200)
    await page.keyboard.press('ArrowRight')
    await pause(page, 900)
    await page.keyboard.press('Escape')
    await pause(page, 900)
  },
  '/contact': async (page, vp) => {
    if (!vp.touch)
      for (let i = 0; i < 60; i++)
        await page.mouse.move(150 + i * 20, vp.h * 0.5 + Math.sin(i / 4) * 120)
    else await page.touchscreen.tap(vp.w / 2, vp.h * 0.6)
    await pause(page, 1000)
  },
}

function analyse(trace, marks, wheelTimes) {
  const events = trace.traceEvents ?? trace
  const threads = new Map() // pid:tid -> name
  const procs = new Map()
  for (const e of events) {
    if (e.ph === 'M' && e.name === 'thread_name')
      threads.set(`${e.pid}:${e.tid}`, e.args.name)
    if (e.ph === 'M' && e.name === 'process_name') procs.set(e.pid, e.args.name)
  }
  // The page's renderer: the one whose main thread ran the qa marks.
  const markEv = events.filter(
    e => e.name === marks[0] && e.cat?.includes('blink.user_timing')
  )
  const pid = markEv[0]?.pid
  const mainTid = [...threads].find(
    ([k, n]) => n === 'CrRendererMain' && k.startsWith(`${pid}:`)
  )?.[0]
  const gpuPid = [...procs].find(([, n]) => n === 'GPU Process')?.[0]
  const gpuThreads = new Set(
    [...threads]
      .filter(
        ([k, n]) =>
          k.startsWith(`${gpuPid}:`) &&
          (n === 'CrGpuMain' || n === 'VizCompositorThread')
      )
      .map(([k]) => k)
  )
  const t0 = markEv[0]?.ts
  const t1 = events.find(e => e.name === marks[1] && e.pid === pid)?.ts
  if (!t0 || !t1 || !mainTid) return null
  const win = (t1 - t0) / 1000
  const inWin = e => e.ts >= t0 && e.ts <= t1
  const main = events
    .filter(e => `${e.pid}:${e.tid}` === mainTid && e.ph === 'X' && inWin(e))
    .sort((a, b) => a.ts - b.ts || b.dur - a.dur)
  // Top-level tasks and nested event totals (inclusive), with forced style and layout inside script.
  const tops = main.filter(
    e => e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask'
  )
  let busy = 0
  const long = []
  let end = -1
  for (const e of tops) {
    if (e.ts >= end) {
      busy += e.dur
      end = e.ts + e.dur
      if (e.dur > 50000) long.push(e)
    }
  }
  const sum = names =>
    main
      .filter(e => names.includes(e.name))
      .reduce((s, e) => s + (e.dur || 0), 0) / 1000
  const scripts = main.filter(e =>
    [
      'FunctionCall',
      'EvaluateScript',
      'TimerFire',
      'FireAnimationFrame',
      'EventDispatch',
      'V8.Execute',
    ].includes(e.name)
  )
  // Script time, counted once where script events nest.
  let scriptMs = 0
  let sEnd = -1
  for (const e of scripts) {
    if (e.ts >= sEnd) {
      scriptMs += e.dur
      sEnd = e.ts + e.dur
    }
  }
  // Style and layout that script forced: Chrome records the script's stack on those.
  const stackOf = e => e.args?.beginData?.stackTrace ?? e.args?.data?.stackTrace
  const forced = main.filter(
    e =>
      (e.name === 'Layout' || e.name === 'UpdateLayoutTree') &&
      stackOf(e)?.length
  )
  const forcedBy = new Map()
  for (const e of forced) {
    const f = stackOf(e)[0]
    const k = `${f.functionName || '(anonymous)'} ${String(f.url).split('/').pop().split('?')[0]}:${f.lineNumber}:${f.columnNumber}`
    forcedBy.set(k, (forcedBy.get(k) ?? 0) + 1)
  }
  const gpu = events.filter(
    e =>
      gpuThreads.has(`${e.pid}:${e.tid}`) &&
      e.ph === 'X' &&
      inWin(e) &&
      (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask')
  )
  let gpuBusy = 0
  let gEnd = -1
  for (const e of gpu.sort((a, b) => a.ts - b.ts)) {
    if (e.ts >= gEnd) {
      gpuBusy += e.dur
      gEnd = e.ts + e.dur
    }
  }
  // What the long tasks were mostly doing.
  const why = long
    .sort((a, b) => b.dur - a.dur)
    .slice(0, 3)
    .map(t => {
      const kids = main.filter(
        e =>
          e.ts >= t.ts &&
          e.ts + e.dur <= t.ts + t.dur &&
          e !== t &&
          e.name !== 'RunTask'
      )
      const top = kids.sort((a, b) => b.dur - a.dur)[0]
      const where = top?.args?.data?.url
        ? ` ${top.args.data.url.split('/').pop()}:${top.args.data.lineNumber ?? ''}`
        : top?.args?.data?.functionName
          ? ` ${top.args.data.functionName}`
          : ''
      return `${Math.round(t.dur / 1000)}ms ${top?.name ?? '?'}${where}`
    })
  return {
    seconds: +(win / 1000).toFixed(1),
    mainBusy: `${((busy / 1000 / win) * 100).toFixed(0)}%`,
    longTasks: long.length,
    longest: long.length
      ? Math.round(Math.max(...long.map(e => e.dur)) / 1000)
      : 0,
    scriptMs: Math.round(scriptMs / 1000),
    styleMs: Math.round(sum(['UpdateLayoutTree'])),
    layoutMs: Math.round(sum(['Layout'])),
    forced: `${forced.length} (${Math.round(forced.reduce((s, e) => s + e.dur, 0) / 1000)}ms)`,
    paintMs: Math.round(
      sum(['Paint', 'PrePaint', 'Layerize', 'PaintImage', 'Decode Image'])
    ),
    gcMs: Math.round(
      sum([
        'MinorGC',
        'MajorGC',
        'V8.GC_SCAVENGER',
        'V8.GC_MARK_COMPACTOR',
        'BlinkGC.AtomicPhase',
      ])
    ),
    gpuBusy: gpuPid ? `${((gpuBusy / 1000 / win) * 100).toFixed(0)}%` : '?',
    wheelAck: wheelTimes.length
      ? `${Math.round(wheelTimes.reduce((a, b) => a + b, 0) / wheelTimes.length)}ms avg, ${Math.max(...wheelTimes)} max`
      : '',
    why: why.join('; '),
    forcedBy: [...forcedBy]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([k, n]) => `${n}x ${k}`)
      .join('; '),
  }
}

function frameStats(times) {
  const iv = []
  for (let i = 1; i < times.length; i++) iv.push(times[i] - times[i - 1])
  if (!iv.length) return {}
  const s = [...iv].sort((a, b) => a - b)
  return {
    frames: iv.length,
    over25: `${((100 * iv.filter(v => v > 25).length) / iv.length).toFixed(1)}%`,
    over50: iv.filter(v => v > 50).length,
    p95: Math.round(s[Math.floor(s.length * 0.95)]),
    worst: Math.round(s[s.length - 1]),
  }
}

for (const vp of viewports) {
  for (const path of PAGES) {
    const ctx = await browser.newContext({
      viewport: { width: vp.w, height: vp.h },
      deviceScaleFactor: vp.dpr,
      isMobile: vp.touch,
      hasTouch: vp.touch,
    })
    await ctx.addInitScript(() => {
      const w = window
      w.__qaFrames = []
      w.__qaRec = false
      let dot = null
      const loop = t => {
        if (w.__qaRec) {
          w.__qaFrames.push(t)
          // A compositor animation: damage every frame without touching style from script, so the page's own
          // style and layout work is all that the trace sees.
          if (!dot && document.body) {
            dot = document.createElement('div')
            dot.style.cssText =
              'position:fixed;left:0;top:0;width:2px;height:2px;z-index:2147483647;pointer-events:none;background:#000;' +
              'animation:qa-tick 1s linear infinite'
            const css = document.createElement('style')
            css.textContent =
              '@keyframes qa-tick{from{opacity:.02}to{opacity:.03}}'
            document.head.appendChild(css)
            document.body.appendChild(dot)
          }
        }
        requestAnimationFrame(loop)
      }
      requestAnimationFrame(loop)
    })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    const cdp = await ctx.newCDPSession(page)
    if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    await page.goto(base + path, { waitUntil: 'load' })
    await pause(page, 1500)
    const phases = [
      [
        'scroll',
        async t =>
          vp.touch ? flickDown(page, vp, cdp) : wheelDown(page, vp, t),
      ],
    ]
    if (INTERACT[path])
      phases.push(['interact', async () => INTERACT[path](page, vp)])
    for (const [phase, run] of phases) {
      const wheelTimes = []
      const marks = [`qa-${phase}-start`, `qa-${phase}-end`]
      await browser.startTracing(page, { categories: CATEGORIES })
      await page.evaluate(m => {
        window.__qaFrames = []
        window.__qaRec = true
        performance.mark(m)
      }, marks[0])
      const cpu0 = await cpuByType()
      const c0 = Date.now()
      await run(wheelTimes)
      const cpu1 = await cpuByType()
      const secs = (Date.now() - c0) / 1000
      const cpuUse = Object.keys(cpu1)
        .filter(k => cpu1[k] - (cpu0[k] ?? 0) > 0.05)
        .map(
          k => `${k} ${Math.round(((cpu1[k] - (cpu0[k] ?? 0)) / secs) * 100)}%`
        )
        .join(', ')
      const frames = await page.evaluate(m => {
        performance.mark(m)
        window.__qaRec = false
        return window.__qaFrames
      }, marks[1])
      const buf = await browser.stopTracing()
      const trace = JSON.parse(buf.toString())
      if (save)
        writeFileSync(
          `${save}/${vp.name}${path.replace(/\//g, '_') || '_'}-${phase}.json`,
          buf
        )
      rows.push({
        vp: vp.name,
        page: path,
        phase,
        ...frameStats(frames),
        ...analyse(trace, marks, wheelTimes),
        cpu: cpuUse,
      })
      console.error(`${vp.name} ${path} ${phase} done`)
    }
    if (errors.length)
      rows.push({
        vp: vp.name,
        page: path,
        phase: 'errors',
        why: errors.join(' | '),
      })
    await ctx.close()
  }
}
await browser.close()
console.log(JSON.stringify(rows))
console.table(
  rows.map(r => ({
    vp: r.vp,
    page: r.page,
    phase: r.phase,
    s: r.seconds,
    '>25ms': r.over25,
    '>50ms': r.over50,
    p95: r.p95,
    worst: r.worst,
    main: r.mainBusy,
    long: r.longTasks,
    script: r.scriptMs,
    style: r.styleMs,
    layout: r.layoutMs,
    forced: r.forced,
    paint: r.paintMs,
    gc: r.gcMs,
    gpu: r.gpuBusy,
    wheel: r.wheelAck,
  }))
)
for (const r of rows)
  if (r.why) console.log(`${r.vp} ${r.page} ${r.phase}: ${r.why}`)
for (const r of rows)
  if (r.forcedBy)
    console.log(`${r.vp} ${r.page} ${r.phase} forced by: ${r.forcedBy}`)
for (const r of rows)
  if (r.cpu) console.log(`${r.vp} ${r.page} ${r.phase} CPU: ${r.cpu}`)
