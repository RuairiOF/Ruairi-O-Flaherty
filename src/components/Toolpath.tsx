import { useEffect, useMemo, useRef, useState } from 'react'
import { ORDER, onTick } from '../lib/ticker'
import { reducedMotion } from '../lib/scroll'

// A toolpath preview for the paste-printing placement, drawn on paper. When it comes into view the piece prints
// itself at a steady nozzle speed, layer by layer, and turns slowly or under a drag. The readouts are measured
// from the path as it is drawn, and the scrubber steps through the layers.

type Piece = 'vase' | 'wall'

interface Path {
  /** x, y, z in mm, one point after another, z up. */
  pts: Float32Array
  /** Length of the path up to each point, in mm. */
  cum: Float32Array
  /** Index of the first point of each layer. */
  layers: number[]
  layerHeight: number
}

const TAU = Math.PI * 2
/** How long a whole piece takes to print on screen. */
const BUILD_MS = 7000
/** The tallest piece, in mm: both pieces share one scale, so their sizes compare. */
const TALLEST = 190
const PITCH = 0.42

function finish(raw: number[], layers: number[], layerHeight: number): Path {
  const pts = new Float32Array(raw)
  const cum = new Float32Array(pts.length / 3)
  for (let i = 1; i < cum.length; i++) {
    const dx = pts[i * 3] - pts[i * 3 - 3]
    const dy = pts[i * 3 + 1] - pts[i * 3 - 2]
    const dz = pts[i * 3 + 2] - pts[i * 3 - 1]
    cum[i] = cum[i - 1] + Math.sqrt(dx * dx + dy * dy + dz * dz)
  }
  return { pts, cum, layers, layerHeight }
}

/** A fluted vase printed as one continuous spiral (vase mode): the radius swells, narrows to a neck and flares. */
function vase(): Path {
  const layerHeight = 3
  const count = 62
  const steps = 160
  const height = layerHeight * count
  const pts: number[] = []
  const layers: number[] = []
  for (let l = 0; l < count; l++) {
    layers.push(pts.length / 3)
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * TAU
      const z = (l + (i + 1) / steps) * layerHeight
      const t = z / height
      const swell = Math.sin(Math.PI * Math.min(1, t * 1.08)) * 24
      const flare = Math.max(0, (t - 0.82) / 0.18) ** 2 * 10
      const r = 34 + swell - t * 8 + flare + Math.cos(a * 12) * 2.4
      pts.push(Math.cos(a) * r, Math.sin(a) * r, z)
    }
  }
  return finish(pts, layers, layerHeight)
}

/** A double-skin wall section: the outer skin, a zigzag back across the cavity, then the inner skin. */
function wall(): Path {
  const layerHeight = 4
  const count = 32
  const length = 200
  const gap = 44
  const pts: number[] = []
  const layers: number[] = []
  const x0 = -length / 2
  for (let l = 0; l < count; l++) {
    layers.push(pts.length / 3)
    const z = (l + 1) * layerHeight
    const forward = l % 2 === 0
    const along = (k: number) => x0 + (forward ? k : 1 - k) * length
    const back = (k: number) => x0 + (forward ? 1 - k : k) * length
    for (let i = 0; i <= 40; i++) pts.push(along(i / 40), -gap / 2, z)
    for (let i = 0; i <= 120; i++) {
      const k = i / 120
      const zig = Math.abs(((k * 8) % 2) - 1)
      pts.push(back(k), -gap / 2 + zig * gap, z)
    }
    for (let i = 0; i <= 40; i++) pts.push(along(i / 40), gap / 2, z)
  }
  return finish(pts, layers, layerHeight)
}

/** Points drawn once `len` mm of path is printed. */
function pointsAt(p: Path, len: number): number {
  if (len <= 0) return 0
  let lo = 0
  let hi = p.cum.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (p.cum[mid] <= len) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** Layers the first `n` points reach into, counting the one being printed. */
function layerOf(p: Path, n: number): number {
  let lo = 0
  let hi = p.layers.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (p.layers[mid] < n) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** The path printed by the end of layer `v`. */
function lengthTo(p: Path, v: number): number {
  const n = v < p.layers.length ? p.layers[v] : p.cum.length
  return n > 0 ? p.cum[n - 1] : 0
}

function readout(p: Path, n: number) {
  return {
    layer: layerOf(p, n),
    height: n > 0 ? Math.round(p.pts[(n - 1) * 3 + 2]) : 0,
    metres: n > 0 ? (p.cum[n - 1] / 1000).toFixed(1) : '0.0',
  }
}

const INK = '11, 27, 58'
const COBALT = '23, 71, 200'

export function Toolpath() {
  const [piece, setPiece] = useState<Piece>('vase')
  const paths = useMemo(() => ({ vase: vase(), wall: wall() }), [])
  const path = paths[piece]
  const total = path.layers.length
  // Points printed. The page is served with the piece finished; on screen it prints itself.
  const [shown, setShown] = useState(path.cum.length)
  const read = readout(path, Math.min(shown, path.cum.length))
  const canvas = useRef<HTMLCanvasElement>(null)
  const state = useRef({
    yaw: -0.6,
    dragging: false,
    lastX: 0,
    len: Infinity,
    manual: false,
    dirty: true,
    right: 0,
  })

  // Print, turn and draw while on screen. A new piece starts printing from the bed.
  useEffect(() => {
    const cvs = canvas.current
    const ctx = cvs?.getContext('2d')
    if (!cvs || !ctx) return
    const s = state.current
    const still = reducedMotion()
    const end = path.cum[path.cum.length - 1]
    s.len = still ? end : 0
    setShown(still ? path.cum.length : 0)
    s.manual = false
    s.dirty = true
    s.right = 0
    let key = ''
    let visible = false
    let ready = false
    let off: (() => void) | null = null

    const frame = (_t: number, dt: number) => {
      if (!still && !s.dragging) {
        s.yaw += dt * 0.00018
        s.dirty = true
      }
      if (ready && !s.manual && s.len < end) {
        s.len = Math.min(end, s.len + (dt / BUILD_MS) * end)
        s.dirty = true
      }
      if (!s.dirty) return
      s.dirty = false
      const n = pointsAt(path, s.len)
      const r = readout(path, n)
      const next = `${r.layer} ${r.height} ${r.metres}`
      if (next !== key) {
        key = next
        setShown(n)
      }
      draw(ctx, cvs, path, n, s)
    }

    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting
        ready = e.intersectionRatio >= 0.4
        if (visible && !off) off = onTick(frame, ORDER.scene + 1)
        if (!visible && off) {
          off()
          off = null
        }
      },
      { threshold: [0, 0.4] }
    )
    io.observe(cvs)
    const ro = new ResizeObserver(() => {
      s.dirty = true
    })
    ro.observe(cvs)

    return () => {
      io.disconnect()
      ro.disconnect()
      off?.()
    }
  }, [path])

  const onPointerDown = (e: React.PointerEvent) => {
    const s = state.current
    s.dragging = true
    s.lastX = e.clientX
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const s = state.current
    if (!s.dragging) return
    s.yaw += (e.clientX - s.lastX) * 0.008
    s.lastX = e.clientX
    s.dirty = true
  }
  const onPointerUp = () => {
    state.current.dragging = false
  }

  return (
    <figure className="toolpath" aria-labelledby="toolpath-title">
      <div className="toolpath__head">
        <h3 id="toolpath-title" className="t-h3">
          Toolpaths
        </h3>
        <div className="toolpath__pick" role="group" aria-label="Piece">
          {(['vase', 'wall'] as Piece[]).map(p => (
            <button
              key={p}
              type="button"
              className="toolpath__btn t-ui"
              aria-pressed={piece === p}
              onClick={() => {
                if (p === piece) return
                setPiece(p)
                setShown(reducedMotion() ? paths[p].cum.length : 0)
              }}
            >
              {p === 'vase' ? 'Vase' : 'Double-skin wall'}
            </button>
          ))}
        </div>
      </div>
      <div className="toolpath__body">
        <canvas
          ref={canvas}
          className="toolpath__canvas"
          role="img"
          aria-label={
            piece === 'vase'
              ? 'A fluted vase toolpath, printed as one continuous spiral'
              : 'A double-skin wall toolpath, two skins tied by a zigzag'
          }
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
        <div className="toolpath__side">
          <dl className="toolpath__read tnum">
            <div>
              <dt>Layer</dt>
              <dd>
                {read.layer} of {total}
              </dd>
            </div>
            <div>
              <dt>Height</dt>
              <dd>{read.height} mm</dd>
            </div>
            <div>
              <dt>Layer height</dt>
              <dd>{path.layerHeight} mm</dd>
            </div>
            <div>
              <dt>Path so far</dt>
              <dd>{read.metres} m</dd>
            </div>
          </dl>
          <label className="toolpath__scrub">
            <span className="t-small">Layers</span>
            <input
              type="range"
              min={0}
              max={total}
              value={read.layer}
              aria-valuetext={`Layer ${read.layer} of ${total}`}
              onChange={e => {
                const s = state.current
                s.manual = true
                s.len = lengthTo(path, Number(e.target.value))
                s.dirty = true
                setShown(pointsAt(path, s.len))
              }}
            />
          </label>
        </div>
      </div>
      <figcaption className="toolpath__cap t-small">
        Like the pieces I printed at SRLK: a vase as one continuous spiral, and
        a double-skin wall with a zigzag tying the skins together. Drag to turn
        the piece, or scrub through its layers.
      </figcaption>
    </figure>
  )
}

function draw(
  ctx: CanvasRenderingContext2D,
  cvs: HTMLCanvasElement,
  path: Path,
  n: number,
  s: { yaw: number; right: number }
) {
  const box = cvs.getBoundingClientRect()
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = Math.max(1, Math.round(box.width * dpr))
  const h = Math.max(1, Math.round(box.height * dpr))
  if (cvs.width !== w || cvs.height !== h) {
    cvs.width = w
    cvs.height = h
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const W = box.width
  const H = box.height
  const cy = Math.cos(s.yaw)
  const sy = Math.sin(s.yaw)
  const cp = Math.cos(PITCH)
  const sp = Math.sin(PITCH)
  // Fit the tallest piece with its rims, whatever the turn, so the scale holds still while it spins.
  const above = TALLEST * cp + 70 * sp
  const below = 70 * sp
  const scale = Math.min((H * 0.86) / (above + below), (W * 0.84) / 240)
  const ox = W / 2
  const oy = (H - (above + below) * scale) / 2 + above * scale
  const project = (x: number, y: number, z: number) => {
    const rx = x * cy - y * sy
    const ry = x * sy + y * cy
    const near = ry * cp + z * sp
    const k = 1 + near / 1400
    return [ox + rx * scale * k, oy - (z * cp - ry * sp) * scale * k] as const
  }

  // The bed: a 220 mm plate with a 20 mm grid, fading out towards the edges of the sheet.
  ctx.lineWidth = 1
  ctx.strokeStyle = `rgba(${INK}, 0.11)`
  ctx.beginPath()
  for (let g = -100; g <= 100; g += 20) {
    for (const [a, b] of [
      [project(g, -110, 0), project(g, 110, 0)],
      [project(-110, g, 0), project(110, g, 0)],
    ]) {
      ctx.moveTo(a[0], a[1])
      ctx.lineTo(b[0], b[1])
    }
  }
  ctx.stroke()
  ctx.strokeStyle = `rgba(${INK}, 0.3)`
  ctx.beginPath()
  for (const [x, y] of [
    [-110, -110],
    [110, -110],
    [110, 110],
    [-110, 110],
  ]) {
    const [px, py] = project(x, y, 0)
    if (x === -110 && y === -110) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.stroke()
  const reach = 150 * scale
  ctx.globalCompositeOperation = 'destination-in'
  ctx.setTransform(dpr, 0, 0, dpr * sp * 1.15, ox * dpr, oy * dpr)
  const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, reach)
  fade.addColorStop(0, 'rgba(0, 0, 0, 1)')
  fade.addColorStop(0.5, 'rgba(0, 0, 0, 0.85)')
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = fade
  ctx.fillRect(-reach, -reach, reach * 2, reach * 2)
  ctx.globalCompositeOperation = 'source-over'
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  // Layers below the one being printed in ink, fading towards the bed; the one being printed in cobalt.
  const pts = path.pts
  const count = layerOf(path, n)
  let right = ox
  for (let l = 0; l < count; l++) {
    const from = path.layers[l]
    const current = l === count - 1
    const to = current
      ? n
      : l + 1 < path.layers.length
        ? path.layers[l + 1] + 1
        : pts.length / 3
    ctx.strokeStyle = current
      ? `rgba(${COBALT}, 1)`
      : `rgba(${INK}, ${(0.14 + 0.52 * (l / Math.max(1, count - 2))).toFixed(3)})`
    ctx.lineWidth = current ? 1.6 : 1
    ctx.beginPath()
    for (let i = from; i < to; i++) {
      const [x, y] = project(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2])
      if (x > right) right = x
      if (i === from) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  if (n === 0) return

  // The nozzle: a crosshair on the last point printed.
  const tip = n - 1
  const [nx, ny] = project(pts[tip * 3], pts[tip * 3 + 1], pts[tip * 3 + 2])
  ctx.strokeStyle = `rgba(${COBALT}, 1)`
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(nx - 9, ny)
  ctx.lineTo(nx + 9, ny)
  ctx.moveTo(nx, ny - 9)
  ctx.lineTo(nx, ny + 9)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(nx, ny, 4, 0, TAU)
  ctx.stroke()

  // Height, dimensioned on the right of the piece. It eases after the turning outline, so it never jitters.
  const z = pts[tip * 3 + 2]
  s.right = s.right ? s.right + (right - s.right) * 0.12 : right
  const [, by] = project(0, 0, 0)
  const [, ty] = project(0, 0, z)
  const x = Math.min(W - 64, s.right + 28)
  ctx.strokeStyle = `rgba(${INK}, 0.55)`
  ctx.beginPath()
  ctx.moveTo(x, by)
  ctx.lineTo(x, ty)
  ctx.moveTo(x - 5, by)
  ctx.lineTo(x + 5, by)
  ctx.moveTo(x - 5, ty)
  ctx.lineTo(x + 5, ty)
  ctx.stroke()
  ctx.fillStyle = `rgba(${INK}, 0.8)`
  ctx.font = '500 12px Montserrat, system-ui, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(`${Math.round(z)} mm`, x + 9, (by + ty) / 2)
}
