// Make a static, same-origin release from the tested Still Counting offline build.
// Usage: node scripts/package-garden.mjs path/to/game.html path/to/preview.mp4
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'

const [page, trailer] = process.argv.slice(2)
assert(page && trailer, 'Supply the tested game HTML and the matching MP4')
const game = readFileSync(page)
const clip = readFileSync(trailer)
assert.equal(clip.toString('ascii', 4, 8), 'ftyp')
const sha = data => createHash('sha256').update(data).digest('hex')
const target = fileURLToPath(new URL('../public/thesecondbell/', import.meta.url))
const output = join(target, 'packs')
const root = '/thesecondbell/packs/'
const block = 6 * 1024 * 1024
const assets = new Map()
const save = (data, ext) => {
  const name = sha(data).slice(0, 24) + '.' + ext
  assets.set(name, data)
  return name
}

// The standalone release stores compressed bytes in adjacent base64 script tags.
// Extract its exact bytes and runtime so publishing cannot pick up untested source edits.
const prefix = '<script type="application/octet-stream">'
const suffix = '</script><script>window.__PACK.part()</script>\n'
const marker = '<script>window.__PACK.finish()</script>\n<script>'
let cursor = game.indexOf(prefix)
assert(cursor > 0 && cursor < 100000, 'Unexpected game format')
const header = game.toString('utf8', 0, cursor)
const version = header.match(/<meta name="game-release" content="([a-f0-9]+)">/)[1]
const manifest = JSON.parse(header.match(/\}\)\((\[\[.*\]\]),"[a-f0-9]+"\);<\/script>/)[1])
const shell = header.slice(0, header.indexOf('<script>(function install('))
assert(shell.includes('__boot') && shell.includes('Still Counting'))
const packs = []
let size = 0
for (const [name, bytes, original] of manifest) {
  assert(/^[a-z0-9_]+\.(bin|wpk)$/.test(name))
  const data = Buffer.allocUnsafe(bytes)
  let written = 0
  while (written < bytes) {
    assert.equal(game.toString('ascii', cursor, cursor + prefix.length), prefix)
    cursor += prefix.length
    const end = game.indexOf(suffix, cursor)
    assert(end > cursor, 'Broken pack ' + name)
    const slice = Buffer.from(game.toString('ascii', cursor, end), 'base64')
    assert(written + slice.length <= bytes)
    written += slice.copy(data, written)
    cursor = end + suffix.length
  }
  if (original) assert.equal(gunzipSync(data).length, original)
  const files = []
  for (let i = 0; i < bytes; i += block) {
    const part = data.subarray(i, i + block)
    files.push([save(part, 'bin'), part.length])
  }
  packs.push([name, bytes, original, files])
  size += bytes
}
assert.equal(game.toString('ascii', cursor, cursor + marker.length), marker)
const end = game.indexOf('</script>\n<!--END STILL COUNTING-->', cursor)
assert(end > cursor + marker.length)
const client = save(game.subarray(cursor + marker.length, end), 'js')

// This function is embedded in the game page. A bounded request pool keeps the
// progress dial moving and retries only the affected chunk after a network error.
async function start(root, version, client, packs, size) {
  const table = new Map()
  const queue = []
  const label = document.getElementById('bt')
  let loaded = 0
  let last = -1
  function report(bytes) {
    loaded += bytes
    const value = Math.floor(100 * loaded / size)
    if (value === last) return
    last = value
    label.textContent = value === 100 ? 'Preparing the garden' : 'Loading the garden · ' + value + '%'
    dispatchEvent(new CustomEvent('packprogress', { detail: { received: loaded, total: size, value } }))
  }
  report(0)
  for (const [name, bytes, raw, files] of packs) {
    const data = new Uint8Array(bytes)
    table.set(name, { data, raw })
    let offset = 0
    for (const [file, count] of files) {
      queue.push({ file, count, target: data.subarray(offset, offset + count) })
      offset += count
    }
  }
  async function receive({ file, count, target }) {
    let high = 0
    for (let attempt = 0; attempt < 3; attempt++) {
      const controller = new AbortController()
      let timeout
      const reset = () => {
        clearTimeout(timeout)
        timeout = setTimeout(() => controller.abort(), 45000)
      }
      try {
        reset()
        const res = await fetch(root + file, {
          signal: controller.signal, cache: attempt ? 'reload' : 'default'
        })
        if (!res.ok) throw Error('Game download failed (' + res.status + ')')
        const reader = res.body.getReader()
        let offset = 0
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          reset()
          target.set(value, offset)
          offset += value.byteLength
          if (offset > high) { report(offset - high); high = offset }
        }
        if (offset !== count) throw Error('Incomplete file ' + file)
        return
      } catch (error) {
        controller.abort()
        if (attempt === 2) throw error
        await new Promise(resolve => setTimeout(resolve, 600 * (attempt + 1)))
      } finally { clearTimeout(timeout) }
    }
  }
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) await receive(queue.shift())
  }))
  window.__PACK = {
    version,
    has: name => table.has(name),
    names: () => Array.from(table.keys()),
    release: name => table.delete(name),
    async get(name) {
      const { data, raw } = table.get(name)
      if (!raw) return data.buffer
      const stream = new ReadableStream({ start(c) { c.enqueue(data); c.close() } })
      const decoded = await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      if (decoded.byteLength !== raw) throw Error('Invalid data in ' + name)
      return decoded
    }
  }
  dispatchEvent(new CustomEvent('packready', { detail: { version } }))
  await new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = root + client
    script.onload = resolve
    script.onerror = reject
    document.head.appendChild(script)
  })
}
function showFailure(error) {
  console.error(error)
  window.failed = true
  window.__boot(-1, 'The garden could not load. Check your connection and try again.')
  const retry = document.createElement('button')
  retry.textContent = 'Try again'
  retry.style.cssText = 'background:#e6ae32;color:#17120c;border:0;padding:12px 24px;font:inherit;cursor:pointer'
  retry.onclick = () => location.reload()
  document.getElementById('boot').appendChild(retry)
}

const tags = '<meta name="robots" content="noindex,nofollow">' +
  '<meta name="offline-sha256" content="' + sha(game) + '">' +
  '<link rel="preload" as="script" href="' + root + client + '">'
const html = shell.replace('</head>', tags + '</head>') +
  '\n<script>(' + start.toString() + ')(...'+ JSON.stringify([root, version, client, packs, size]) +
  ').catch(' + showFailure.toString() + ')</script>\n</body></html>\n'
mkdirSync(output, { recursive: true })
for (const [file, data] of assets) writeFileSync(join(output, file), data)
writeFileSync(join(target, 'preview.mp4'), clip)
writeFileSync(join(target, 'index.html'), html)
for (const file of readdirSync(output)) {
  if (/^[a-f0-9]{24}\.(bin|js)$/.test(file) && !assets.has(file)) unlinkSync(join(output, file))
}
console.log(basename(page), version, packs.length + ' packs', size + ' bytes', sha(game))
console.log('Preview', clip.length + ' bytes', sha(clip))
