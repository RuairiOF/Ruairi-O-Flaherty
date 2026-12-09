// Every film download in Google Chrome during a cold homepage visit and a steady wheel: when it started and ended,
// its status, bytes and range, and whether it was stopped; then the frame accuracy over the scroll.
// Usage: node tools/qa/netlog.mjs <base-url> [WxH@dpr] [seconds of wheel]
// QA_THROTTLE_MBPS=10 (and QA_LATENCY=60, in ms) emulates a slower connection; QA_ROWS=1 lists each download.
// Works on production as it is: the real line is the test (the film session's bar is about 50 and 20 Mbit/s).
import { chromium } from 'playwright'

const [base = 'http://localhost:5192', size = '1745x859@1.1', secs = '15'] =
  process.argv.slice(2)
const [wh, dpr = '1'] = size.split('@')
const [w, h] = wh.split('x').map(Number)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: false,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const ctx = await browser.newContext({
  viewport: { width: w, height: h },
  deviceScaleFactor: Number(dpr),
})
const page = await ctx.newPage()
if (process.env.QA_THROTTLE_MBPS) {
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: Number(process.env.QA_LATENCY || 60),
    downloadThroughput: (Number(process.env.QA_THROTTLE_MBPS) * 1e6) / 8,
    uploadThroughput: 1.25e6,
  })
}
const t0 = Date.now()
// Playwright reports a dedicated worker's requests through the page's events.
const rows = new Map()
page.on('request', r => {
  if (/\/film\//.test(r.url()))
    rows.set(r, {
      url: r.url().replace(/^.*\/film\//, ''),
      t: Date.now() - t0,
      range: r.headers().range || '',
    })
})
page.on('requestfinished', async r => {
  const x = rows.get(r)
  if (!x) return
  x.done = Date.now() - t0
  const sizes = await r.sizes().catch(() => null)
  x.bytes = sizes ? sizes.responseBodySize : -1
  x.status = (await r.response())?.status()
})
page.on('requestfailed', r => {
  const x = rows.get(r)
  if (!x) return
  x.done = Date.now() - t0
  x.failed = r.failure()?.errorText
})

await page.goto(base + '/', { waitUntil: 'load' })
await page.waitForFunction(
  () => window.__film && window.__film.drawnIndex >= 0,
  null,
  { timeout: 30000 }
)
console.log(
  'first frame at',
  Date.now() - t0,
  'ms; mode',
  await page.evaluate(() => [window.__film?.mode, window.__film?.hardware])
)
await page.mouse.move(w / 2, h / 2)
await page.evaluate(() => window.__film.resetProbe())
const end = Date.now() + Number(secs) * 1000
let notches = 0
while (Date.now() < end) {
  await page.mouse.wheel(0, 100)
  await page.waitForTimeout(160)
  notches++
}
await page.waitForTimeout(3000)
const acc = await page.evaluate(() => {
  const f = window.__film
  const offs = f.probe.log.map(([, want, drawn]) => Math.abs(want - drawn))
  offs.sort((a, b) => a - b)
  return {
    drawn: f.drawnIndex,
    wanted: f.wantedIndex,
    moving: offs.length,
    exact: offs.filter(o => o === 0).length,
    within2: offs.filter(o => o <= 2).length,
    mean: +(offs.reduce((a, b) => a + b, 0) / Math.max(1, offs.length)).toFixed(
      2
    ),
    p95: offs[Math.floor(offs.length * 0.95)] ?? 0,
    worst: offs[offs.length - 1] ?? 0,
  }
})
console.log('after', notches, 'notches', acc)
const list = [...rows.values()].sort((a, b) => a.t - b.t)
const bytes = list.reduce((s, r) => s + (r.bytes > 0 ? r.bytes : 0), 0)
console.log(
  'stopped',
  list.filter(r => r.failed).length,
  'of',
  list.length,
  'downloads'
)
console.log(
  'film',
  (bytes / 1e6).toFixed(1),
  'MB in',
  ((Date.now() - t0) / 1000).toFixed(0),
  's'
)
if (process.env.QA_ROWS)
  for (const r of list)
    console.log(
      String(r.t).padStart(6),
      String(r.done ?? '-').padStart(6),
      r.status ?? '   ',
      String(r.bytes ?? '').padStart(8),
      r.range.padEnd(22),
      r.url,
      r.failed ?? ''
    )
await browser.close()
