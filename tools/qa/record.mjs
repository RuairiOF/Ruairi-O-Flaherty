// A frame-exact recording of the homepage scroll, for showing the film without screen-capture stutter.
// Usage: node tools/qa/record.mjs <base-url> <out.mp4> [WxH] [seconds]
// Each video frame scrolls to its position, waits until the film shows the exact frame, and advances every CSS
// animation and the closing loop by one frame of a virtual clock, so transitions play at their real speed.
import { chromium } from 'playwright'
import { mkdirSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const [
  base = 'http://localhost:5192',
  out = '/tmp/v2qa/scroll.mp4',
  size = '1280x800',
  seconds = '30',
] = process.argv.slice(2)
const [W, H] = size.split('x').map(Number)
const FPS = 30
const dir = '/tmp/v2qa/record-frames'
rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })

const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({
  viewport: { width: W, height: H },
  deviceScaleFactor: 1,
})
await page.goto(base + '/', { waitUntil: 'load' })
await page.waitForFunction(
  () => window.__film && window.__film.drawnIndex >= 0,
  null,
  { timeout: 30000 }
)
await page.waitForTimeout(6000) // let the sparse layer and the opening frames arrive

// The virtual clock: every animation is paused and moved by hand.
await page.evaluate(() => {
  const starts = new WeakMap()
  window.__vt = 0
  window.__step = dt => {
    window.__vt += dt
    for (const a of document.getAnimations()) {
      if (!starts.has(a)) {
        starts.set(a, window.__vt - dt)
        a.pause()
      }
      a.currentTime = window.__vt - starts.get(a)
    }
  }
})

const total = Number(seconds)
const end = await page.evaluate(
  () => document.documentElement.scrollHeight - innerHeight
)
const filmEnd = await page.evaluate(() => window.__film.scrollYFor(16))
const holdStart = 1.2 // seconds on the opening frame
const holdEnd = 3.0 // seconds on the closing
const scrollTime = total - holdStart - holdEnd
const frames = Math.round(total * FPS)
const ease = x => x // constant speed, like a steady scroll
let loopStart = -1

for (let i = 0; i < frames; i++) {
  const s = i / FPS
  const k = Math.min(1, Math.max(0, (s - holdStart) / scrollTime))
  const y = Math.round(ease(k) * end)
  await page.evaluate(y => window.scrollTo(0, y), y)
  await page
    .waitForFunction(
      () => {
        const f = window.__film
        const p = f.probe
        const want = p.log.length ? p.log[p.log.length - 1][1] : f.drawnIndex
        return f.drawnIndex === want
      },
      null,
      { timeout: 8000, polling: 'raf' }
    )
    .catch(() => {})
  // The closing loop plays on the virtual clock too.
  const looping = await page.evaluate(
    ({ t, loopStart }) => {
      const v = document.querySelector('.film__loop')
      if (!v || !document.querySelector('.is-looping')) return false
      v.pause()
      const want = Math.max(0, t - loopStart)
      if (Math.abs(v.currentTime - want) > 0.001) {
        v.currentTime = want % (v.duration || 1000)
        return new Promise(r => {
          v.addEventListener('seeked', () => r(true), { once: true })
          setTimeout(() => r(true), 600)
        })
      }
      return true
    },
    { t: s, loopStart: loopStart < 0 ? s : loopStart }
  )
  if (looping && loopStart < 0) loopStart = s
  await page.evaluate(dt => window.__step(dt), 1000 / FPS)
  await page.screenshot({
    path: `${dir}/${String(i).padStart(5, '0')}.jpg`,
    quality: 92,
  })
  if (i % 60 === 0)
    console.log(`${i}/${frames} y=${y}${y > filmEnd ? ' (closing)' : ''}`)
}
await browser.close()

execFileSync(
  'ffmpeg',
  [
    '-y',
    '-loglevel',
    'error',
    '-framerate',
    String(FPS),
    '-i',
    `${dir}/%05d.jpg`,
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    out,
  ],
  { stdio: 'inherit' }
)
console.log(`wrote ${out}`)
