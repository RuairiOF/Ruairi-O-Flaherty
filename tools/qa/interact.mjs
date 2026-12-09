// Interaction checks: keyboard focus, back and forward, hash links, the phone menu, rotation, copy email, and
// page transitions (frames saved for review). Usage: node tools/qa/interact.mjs <base-url> <out-dir>
import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'

const [base = 'http://localhost:5192', out = '/tmp/v2qa/interact'] =
  process.argv.slice(2)
mkdirSync(out, { recursive: true })
const bypassHeaders = process.env.QA_BYPASS_FILE
  ? {
      'x-vercel-protection-bypass': readFileSync(
        process.env.QA_BYPASS_FILE,
        'utf8'
      ).trim(),
      'x-vercel-set-bypass-cookie': 'true',
    }
  : {}

const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const results = []
const ok = (name, pass, detail = '') =>
  results.push({ check: name, result: pass ? 'pass' : 'FAIL', detail })
const errors = []
// The step running when a message arrives, so a stray error can be traced to what caused it.
let step = 'start'
const at = name => {
  step = name
}
function watch(page, label) {
  page.on('console', m => {
    if (m.type() === 'error' || m.type() === 'warning')
      errors.push(`${label} [${step}] console.${m.type()}: ${m.text()}`)
  })
  page.on('pageerror', e =>
    errors.push(`${label} [${step}] pageerror: ${e.message}`)
  )
}

// Desktop
{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    extraHTTPHeaders: bypassHeaders,
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  const page = await ctx.newPage()
  watch(page, 'desktop')

  // Keyboard: skip link first, then every stop shows a focus ring.
  at('keyboard')
  await page.goto(base + '/projects', { waitUntil: 'load' })
  await page.waitForTimeout(600)
  const stops = []
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab')
    stops.push(
      await page.evaluate(() => {
        const el = document.activeElement
        const cs = getComputedStyle(el)
        const ring =
          (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) ||
          cs.boxShadow !== 'none'
        const r = el.getBoundingClientRect()
        return {
          text: (el.textContent || el.getAttribute('aria-label') || '')
            .trim()
            .slice(0, 40),
          ring,
          visible: r.width > 0 && r.height > 0,
        }
      })
    )
  }
  ok(
    'keyboard: skip link is the first stop',
    /skip to content/i.test(stops[0].text),
    stops[0].text
  )
  const noRing = stops.filter(s => !s.ring || !s.visible)
  ok(
    'keyboard: every stop has a visible focus ring',
    noRing.length === 0,
    noRing.map(s => s.text).join(' | ') || stops.map(s => s.text).join(' / ')
  )
  await page.keyboard.press('Shift+Tab')
  await page.goto(base + '/projects', { waitUntil: 'load' })
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  ok(
    'keyboard: skip link moves focus to the page',
    await page.evaluate(() => document.activeElement?.id === 'main')
  )

  // Back and forward through client-side navigation, with titles and scroll.
  at('back and forward')
  await page.goto(base + '/', { waitUntil: 'load' })
  await page.waitForTimeout(1000)
  at('click /projects')
  await page.click('.nav__links a[href="/projects"]')
  await page.waitForURL('**/projects')
  await page.waitForTimeout(900)
  const t1 = await page.title()
  await page.evaluate(() => window.scrollTo(0, 600))
  await page.waitForTimeout(300)
  const link = page.locator('a[href="/projects/printbot"]').first()
  await link.scrollIntoViewIfNeeded()
  await page.waitForTimeout(200)
  const leftAt = await page.evaluate(() => window.scrollY)
  at('click printbot')
  await link.click()
  await page.waitForURL('**/projects/printbot')
  await page.waitForTimeout(900)
  const t2 = await page.title()
  ok(
    'navigation: titles follow the page',
    /^Projects \|/.test(t1) && /^Printbot \|/.test(t2),
    `${t1} / ${t2}`
  )
  ok(
    'navigation: new page starts at the top',
    (await page.evaluate(() => window.scrollY)) === 0
  )
  at('back to /projects')
  await page.goBack()
  await page.waitForURL('**/projects')
  await page.waitForTimeout(900)
  const backY = await page.evaluate(() => window.scrollY)
  ok(
    'back: returns to /projects at the same scroll',
    Math.abs(backY - leftAt) < 4,
    `left at ${leftAt}, back at ${backY}`
  )
  at('back to /')
  await page.goBack()
  await page.waitForURL(u => new URL(u).pathname === '/')
  await page.waitForTimeout(1200)
  ok(
    'back: homepage film draws again',
    await page.evaluate(() => (window.__film?.drawnIndex ?? -1) >= 0)
  )
  at('forward to /projects')
  await page.goForward()
  await page.waitForURL('**/projects')
  ok('forward: /projects again', true)

  // Hash link straight to SRLK.
  at('hash link')
  await page.goto(base + '/experience#srlk', { waitUntil: 'load' })
  await page.waitForTimeout(900)
  const top = await page.evaluate(
    () => document.getElementById('srlk')?.getBoundingClientRect().top ?? null
  )
  ok(
    'hash link: /experience#srlk lands on SRLK',
    top !== null && top >= 0 && top < 200,
    `top ${top}`
  )

  // Copy email.
  at('copy email')
  await page.goto(base + '/contact', { waitUntil: 'load' })
  await page.waitForTimeout(700)
  await page.click('.closing__copy')
  await page.waitForTimeout(300)
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  const label = await page.textContent('.closing__copy')
  ok(
    'copy email: address on the clipboard and the button says so',
    /@gmail\.com$/.test(clip) && /copied/i.test(label || ''),
    label?.trim()
  )

  // Redirects in the router (the server sends 301s on Vercel).
  at('redirects')
  for (const [from, to] of [
    ['/about', '/experience'],
    ['/projects/sleeptracket100', '/projects/sleeptracker100'],
    ['/projects/laserlane', '/projects'],
  ]) {
    await page.goto(base + from, { waitUntil: 'load' })
    await page.waitForTimeout(700)
    ok(
      `redirect ${from}`,
      new URL(page.url()).pathname === to,
      new URL(page.url()).pathname
    )
  }

  // Page transition frames, for review.
  at('transition frames')
  await page.goto(base + '/projects', { waitUntil: 'load' })
  await page.waitForTimeout(1200)
  const clicking = page.click('.nav__links a[href="/experience"]')
  for (let i = 0; i < 8; i++) {
    await page.screenshot({
      path: `${out}/transition-${i}.jpg`,
      quality: 60,
    })
    await page.waitForTimeout(70)
  }
  await clicking
  await ctx.close()
}

// Phone: menu, rotation.
{
  const ctx = await browser.newContext({
    viewport: { width: 393, height: 793 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    extraHTTPHeaders: bypassHeaders,
  })
  const page = await ctx.newPage()
  watch(page, 'phone')
  at('phone menu')
  await page.goto(base + '/projects', { waitUntil: 'load' })
  await page.waitForTimeout(600)
  await page.click('.nav__menu')
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/phone-menu.jpg`, quality: 70 })
  const expanded = await page.getAttribute('.nav__menu', 'aria-expanded')
  ok('phone menu opens', expanded === 'true', `aria-expanded ${expanded}`)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  ok(
    'phone menu closes on Escape',
    (await page.getAttribute('.nav__menu', 'aria-expanded')) === 'false'
  )
  await page.click('.nav__menu')
  await page.waitForTimeout(400)
  await page.click('.menu a[href="/skills"]')
  await page.waitForURL('**/skills')
  await page.waitForTimeout(600)
  ok(
    'phone menu link navigates and closes',
    (await page.getAttribute('.nav__menu', 'aria-expanded')) === 'false'
  )

  // Rotate mid-film and back.
  at('rotation')
  await page.goto(base + '/', { waitUntil: 'load' })
  await page.waitForFunction(() => (window.__film?.drawnIndex ?? -1) >= 0)
  await page.evaluate(() => window.scrollTo(0, window.__film.scrollYFor(6)))
  await page.waitForTimeout(1200)
  await page.setViewportSize({ width: 793, height: 393 })
  await page.waitForTimeout(1800)
  await page.screenshot({ path: `${out}/rotated.jpg`, quality: 70 })
  const landscape = await page.evaluate(() => ({
    drawn: window.__film.drawnIndex,
  }))
  await page.setViewportSize({ width: 393, height: 793 })
  await page.waitForTimeout(1800)
  await page.screenshot({ path: `${out}/rotated-back.jpg`, quality: 70 })
  const portrait = await page.evaluate(() => window.__film.drawnIndex)
  ok(
    'rotation: same point of the film in both orientations',
    landscape.drawn >= 0 && Math.abs(landscape.drawn - portrait) <= 2,
    `landscape ${landscape.drawn}, portrait ${portrait}`
  )
  await ctx.close()
}

await browser.close()
console.table(results)
console.log(errors.length ? errors.join('\n') : 'no console errors or warnings')
