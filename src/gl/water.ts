// The closing loop as water you can touch. A height-field wave simulation runs at a quarter of the screen's
// resolution; the picture is refracted through it and lit from the surface above. The canvas sits over the
// playing video and is transparent wherever the water is calm, so the film's own pixels show untouched there.

import {
  type GL,
  type Program,
  canRenderHalfFloat,
  coverRect,
  fullscreen,
  getGL,
  loseContext,
  program,
  ready,
  texture,
} from './gl'
import { Wake, Waves } from './waves'
import { ORDER, onTick } from '../lib/ticker'

const DRAW = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform sampler2D uPicture;
uniform vec2 uTexel;
uniform vec4 uCover;
uniform float uRefract;
uniform float uSurface;
in vec2 vUv;
out vec4 o;
void main() {
  float h = texture(uState, vUv).r;
  // Slopes over a stencil one and a half texels wide: smooth at any screen size.
  vec2 e = uTexel * 1.5;
  float hl = texture(uState, vUv - vec2(e.x, 0.0)).r;
  float hr = texture(uState, vUv + vec2(e.x, 0.0)).r;
  float hd = texture(uState, vUv - vec2(0.0, e.y)).r;
  float hu = texture(uState, vUv + vec2(0.0, e.y)).r;
  vec2 g = vec2(hr - hl, hu - hd) / 1.5;
  vec3 n = normalize(vec3(-g * 9.0, 1.0));
  // Screen position with the origin at the top left, like the picture.
  vec2 p = vec2(vUv.x, 1.0 - vUv.y);
  // Nearer the bright surface the water bends the light more.
  float nearTop = mix(0.6, 1.0, smoothstep(uSurface + 0.3, uSurface - 0.1, p.y));
  vec2 q = p + vec2(n.x, -n.y) * uRefract * nearTop;
  vec2 tp = clamp((q - uCover.xy) / uCover.zw, vec2(0.0005), vec2(0.9995));
  vec3 c = texture(uPicture, tp).rgb;
  // The light comes down from the surface at the top of the screen: slopes that face it brighten, the far
  // side of each ring darkens, and where the surface curves inwards the light gathers, like caustics.
  vec3 L = normalize(vec3(0.0, 0.55, 0.83));
  float shade = dot(n, L) - L.z;
  c *= 1.0 + clamp(shade * 2.4, -0.3, 0.45);
  float lap = hl + hr + hd + hu - 4.0 * h;
  c += vec3(0.78, 0.92, 1.0) * clamp(-lap * 26.0, 0.0, 0.16) * nearTop;
  float a = smoothstep(0.00025, 0.0022, length(g));
  o = vec4(c * a, a);
}`

export interface WaterOptions {
  canvas: HTMLCanvasElement
  /** What the water shows: the playing loop, or its poster until the loop has a frame. */
  picture: () => HTMLVideoElement | HTMLImageElement | null
  /** Where the surface meets the deep water, as a fraction of the height from the top. */
  surface?: number
}

export class Water {
  private canvas: HTMLCanvasElement
  private gl: GL
  private vao: WebGLVertexArrayObject
  private waves: Waves
  private trail: Wake
  private draw: Program
  private pic: WebGLTexture
  private picture: WaterOptions['picture']
  private surface: number
  private cssW = 0
  private cssH = 0
  private drops: number[][] = []
  private lastInput = -1e9
  private lastFrame: unknown = null
  private lastVideoTime = -1
  private pos = ''
  private posFor: HTMLElement | null = null
  private cover = { x: 0, y: 0, w: 1, h: 1 }
  private off: (() => void) | null = null
  private visible = false
  private io: IntersectionObserver
  private ro: ResizeObserver
  private dead = false
  private cleared = true

  static supported(): boolean {
    if (typeof window === 'undefined') return false
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return false
    return 'WebGL2RenderingContext' in window
  }

  /** Throws when WebGL 2 or half-float rendering is missing: the closing then stays a plain video. */
  constructor(opts: WaterOptions) {
    this.canvas = opts.canvas
    this.picture = opts.picture
    this.surface = opts.surface ?? 0.3
    const gl = getGL(this.canvas)
    if (!gl) throw new Error('no webgl2')
    if (!canRenderHalfFloat(gl)) {
      loseContext(gl)
      throw new Error('no half float')
    }
    this.gl = gl
    this.vao = fullscreen(gl)
    this.waves = new Waves(gl, this.vao)
    this.trail = new Wake((x, y, r, k) => this.drop(x, y, r, k), {
      radius: 0.018,
      touch: 0.01,
      base: 0.008,
      gain: 6,
      max: 0.03,
    })
    this.draw = program(gl, DRAW, [
      'uState',
      'uPicture',
      'uTexel',
      'uCover',
      'uRefract',
      'uSurface',
    ])
    this.pic = texture(gl)
    this.canvas.addEventListener('webglcontextlost', this.onLost)
    this.resize()
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(this.canvas)
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting
      if (this.visible) this.wake()
    })
    this.io.observe(this.canvas)
  }

  /** The pointer moved over the water (client coordinates). Fast moves leave a wake of drops. */
  move(clientX: number, clientY: number, force = 1): void {
    if (this.dead) return
    const r = this.canvas.getBoundingClientRect()
    if (!r.width || !r.height) return
    const x = (clientX - r.left) / r.width
    const y = (clientY - r.top) / r.height
    if (x < -0.05 || x > 1.05 || y < -0.05 || y > 1.05) {
      this.trail.leave()
      return
    }
    this.trail.move(x, y, r.width / r.height, force)
  }

  /** A single drop at a point given as fractions of the canvas (from the top left). */
  drop(x: number, y: number, radius = 0.03, strength = 0.03): void {
    if (this.dead) return
    if (this.drops.length >= 24) this.drops.shift()
    this.drops.push([x, 1 - y, radius, strength])
    this.wake()
  }

  /** Forget the pointer (it left the water), so the next touch does not draw a line from the old spot. */
  leave(): void {
    this.trail.leave()
  }

  destroy(): void {
    if (this.dead) return
    this.dead = true
    this.off?.()
    this.off = null
    this.io.disconnect()
    this.ro.disconnect()
    this.canvas.removeEventListener('webglcontextlost', this.onLost)
    this.waves.free()
    loseContext(this.gl)
  }

  private onLost = (e: Event) => {
    e.preventDefault()
    this.dead = true
    this.off?.()
    this.off = null
    this.canvas.style.display = 'none'
  }

  private wake() {
    this.lastInput = performance.now()
    if (!this.off && this.visible && !this.dead)
      this.off = onTick(this.frame, ORDER.gl)
  }

  private resize() {
    const r = this.canvas.getBoundingClientRect()
    const w = Math.max(1, Math.round(r.width))
    const h = Math.max(1, Math.round(r.height))
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const pw = Math.round(w * dpr)
    const ph = Math.round(h * dpr)
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw
      this.canvas.height = ph
    }
    this.cssW = w
    this.cssH = h
    const simW = Math.max(160, Math.min(400, Math.round(w / 4)))
    // At most four times as tall as wide in cells, so a collapsed box can never ask for a texture the GPU refuses.
    const simH = Math.min(simW * 4, Math.round((simW * h) / w))
    this.waves.size(simW, Math.max(90, simH))
    this.lastFrame = null
  }

  private upload(): boolean {
    const el = this.picture()
    if (!el) return false
    const gl = this.gl
    let w = 0
    let h = 0
    if (el instanceof HTMLVideoElement) {
      if (el.readyState < 2 || !el.videoWidth) return false
      w = el.videoWidth
      h = el.videoHeight
      const t = el.currentTime
      if (el === this.lastFrame && t === this.lastVideoTime) {
        this.place(el, w, h)
        return true
      }
      this.lastVideoTime = t
    } else {
      if (!el.complete || !el.naturalWidth) return false
      w = el.naturalWidth
      h = el.naturalHeight
      if (el === this.lastFrame) {
        this.place(el, w, h)
        return true
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, this.pic)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el)
    } catch {
      return false
    }
    this.lastFrame = el
    this.place(el, w, h)
    return true
  }

  private place(el: HTMLElement, w: number, h: number) {
    // The film sets the loop's crop inline; reading the computed style every frame would force a style pass.
    const pos =
      el.style.objectPosition ||
      (this.posFor === el ? this.pos : getComputedStyle(el).objectPosition) ||
      '50% 50%'
    this.posFor = el
    this.pos = pos
    const c = coverRect(this.cssW, this.cssH, w, h, pos)
    this.cover = {
      x: c.x / this.cssW,
      y: c.y / this.cssH,
      w: c.w / this.cssW,
      h: c.h / this.cssH,
    }
  }

  private frame = (now: number) => {
    const gl = this.gl
    if (this.dead) return
    const idle = now - this.lastInput > 7000
    if (!this.visible || idle) {
      if (!this.cleared) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.viewport(0, 0, this.canvas.width, this.canvas.height)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        this.cleared = true
      }
      this.off?.()
      this.off = null
      return
    }
    // Still compiling (the browser does it off the page's thread): try again next frame.
    if (!ready(gl, this.draw)) return
    // Two simulation steps a frame: waves cross the screen in about four seconds.
    this.waves.step(this.drops, this.cssW / this.cssH)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    if (!this.upload()) {
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      this.cleared = true
      return
    }
    gl.useProgram(this.draw.prog)
    gl.bindVertexArray(this.vao)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.waves.texture)
    gl.uniform1i(this.draw.u.uState, 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.pic)
    gl.uniform1i(this.draw.u.uPicture, 1)
    gl.uniform2f(this.draw.u.uTexel, 1 / this.waves.w, 1 / this.waves.h)
    const c = this.cover
    gl.uniform4f(this.draw.u.uCover, c.x, c.y, c.w, c.h)
    gl.uniform1f(this.draw.u.uRefract, 0.11)
    gl.uniform1f(this.draw.u.uSurface, this.surface)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.cleared = false
  }
}
