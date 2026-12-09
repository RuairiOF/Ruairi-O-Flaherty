// A height-field wave simulation in two half-float textures (red: height, green: velocity), stepped on the GPU.
// Used by the water over the closing loop and by the prints when they are rinsed under the cursor.

import {
  type GL,
  type Program,
  framebuffer,
  program,
  ready,
  texture,
} from './gl'

const STEP = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform vec2 uTexel;
uniform vec4 uDrops[8];
uniform int uCount;
uniform float uAspect;
uniform float uDamp;
in vec2 vUv;
out vec4 o;
void main() {
  vec4 s = texture(uState, vUv);
  for (int i = 0; i < 8; i++) {
    if (i >= uCount) break;
    vec4 d = uDrops[i];
    vec2 q = (vUv - d.xy) * vec2(uAspect, 1.0);
    float r = clamp(1.0 - length(q) / d.z, 0.0, 1.0);
    s.r += (0.5 - 0.5 * cos(r * 3.14159265)) * d.w;
  }
  float avg = 0.25 * (
    texture(uState, vUv + vec2(uTexel.x, 0.0)).r +
    texture(uState, vUv - vec2(uTexel.x, 0.0)).r +
    texture(uState, vUv + vec2(0.0, uTexel.y)).r +
    texture(uState, vUv - vec2(0.0, uTexel.y)).r);
  // Just inside the stability limit, with a touch of smoothing so the finest (checkerboard) waves die out.
  s.g += (avg - s.r) * 1.9;
  s.g *= uDamp;
  s.r += s.g;
  s.r = mix(s.r, avg, 0.015) * 0.9995;
  o = s;
}`

const programs = new WeakMap<GL, Program>()

function stepProgram(gl: GL): Program {
  let p = programs.get(gl)
  if (!p) {
    p = program(gl, STEP, [
      'uState',
      'uTexel',
      'uDrops',
      'uCount',
      'uAspect',
      'uDamp',
    ])
    programs.set(gl, p)
  }
  return p
}

export class Waves {
  w = 0
  h = 0
  private tex: WebGLTexture[] = []
  private fbs: WebGLFramebuffer[] = []
  private cur = 0
  private flat = new Float32Array(32)

  constructor(
    private gl: GL,
    private vao: WebGLVertexArrayObject
  ) {}

  /** The current state, to sample when drawing. */
  get texture(): WebGLTexture {
    return this.tex[this.cur]
  }

  /** Size the grid (in cells). A new size starts from calm water. */
  size(w: number, h: number): void {
    if (w === this.w && h === this.h) return
    const gl = this.gl
    this.free()
    this.tex = [0, 1].map(() =>
      texture(gl, {
        w,
        h,
        internal: gl.RGBA16F,
        format: gl.RGBA,
        type: gl.HALF_FLOAT,
      })
    )
    this.fbs = this.tex.map(t => framebuffer(gl, t))
    this.w = w
    this.h = h
    this.clear()
  }

  clear(): void {
    const gl = this.gl
    for (const fb of this.fbs) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  /** Advance the water. Drops are [x, y from the bottom, radius as a fraction of the height, strength]; up to
   *  eight go in on the first step and the rest wait for the next call. Leaves the default framebuffer bound. */
  step(drops: number[][], aspect: number, steps = 2, damp = 0.995): void {
    if (!this.w) return
    const gl = this.gl
    const p = stepProgram(gl)
    // Still compiling: the drops wait for the next frame.
    if (!ready(gl, p)) return
    gl.useProgram(p.prog)
    gl.bindVertexArray(this.vao)
    gl.disable(gl.BLEND)
    gl.uniform2f(p.u.uTexel, 1 / this.w, 1 / this.h)
    gl.uniform1f(p.u.uAspect, aspect)
    gl.uniform1f(p.u.uDamp, damp)
    gl.viewport(0, 0, this.w, this.h)
    gl.activeTexture(gl.TEXTURE0)
    gl.uniform1i(p.u.uState, 0)
    for (let i = 0; i < steps; i++) {
      const batch = i === 0 ? drops.splice(0, 8) : []
      this.flat.fill(0)
      batch.forEach((d, k) => this.flat.set(d, k * 4))
      gl.uniform4fv(p.u.uDrops, this.flat)
      gl.uniform1i(p.u.uCount, batch.length)
      const dst = 1 - this.cur
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbs[dst])
      gl.bindTexture(gl.TEXTURE_2D, this.tex[this.cur])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      this.cur = dst
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  free(): void {
    const gl = this.gl
    this.tex.forEach(t => gl.deleteTexture(t))
    this.fbs.forEach(f => gl.deleteFramebuffer(f))
    this.tex = []
    this.fbs = []
    this.w = 0
    this.h = 0
  }
}

/** A pointer drawing a wake across water: the first touch is one small drop, a moving pointer leaves a line of
 *  drops whose strength follows its speed. Coordinates are fractions of the box from the top left. */
export class Wake {
  private last: { x: number; y: number; t: number } | null = null

  constructor(
    private push: (
      x: number,
      y: number,
      radius: number,
      strength: number
    ) => void,
    private opts: {
      radius: number
      touch: number
      base: number
      gain: number
      max: number
    }
  ) {}

  move(x: number, y: number, aspect: number, force = 1): void {
    const now = performance.now()
    const prev = this.last
    this.last = { x, y, t: now }
    const o = this.opts
    if (!prev || now - prev.t > 120) {
      this.push(x, y, o.radius * 1.2, o.touch * force)
      return
    }
    const dist = Math.hypot((x - prev.x) * aspect, y - prev.y)
    if (dist < 0.004) {
      this.last = prev
      return
    }
    const speed = dist / Math.max(1, now - prev.t)
    const strength = Math.min(o.max, o.base + speed * o.gain) * force
    const n = Math.min(5, Math.max(1, Math.round(dist / (o.radius * 0.9))))
    for (let i = 1; i <= n; i++) {
      const k = i / n
      this.push(
        prev.x + (x - prev.x) * k,
        prev.y + (y - prev.y) * k,
        o.radius,
        strength / Math.sqrt(n)
      )
    }
  }

  leave(): void {
    this.last = null
  }
}
