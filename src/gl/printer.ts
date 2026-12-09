// One WebGL context for every cyanotype on the page. Each print has its own 2D canvas in the page flow (so it
// scrolls with the page, exactly); the shared context draws a frame and it is copied into that canvas.
// Prints develop like sun prints the first time they are seen and ripple under the cursor like a print in the
// rinse tray. At rest the canvas is hidden and the plain <img> shows.

import {
  type GL,
  type Program,
  canRenderHalfFloat,
  fullscreen,
  getGL,
  loseContext,
  program,
  ready,
} from './gl'
import { Waves } from './waves'
import { imgInfo } from '../lib/images'

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uImg;
uniform sampler2D uSim;
uniform vec2 uImgSize;
uniform float uLod;
uniform float uCubic;
uniform float uP;
uniform float uMode;
uniform vec3 uStart;
uniform float uSeed;
uniform float uAspect;
uniform vec4 uCrop;
uniform vec2 uSimTexel;
uniform float uWave;
in vec2 vUv;
out vec4 o;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return v;
}

// Drawn as the browser draws the plain <img>, so the hand-over between the two cannot be seen: Catmull-Rom in
// nine bilinear taps near full size, a slightly sharpened mip blend when the image is shown much smaller.
vec3 crisp(vec2 uv) {
  if (uCubic < 0.5) return textureLod(uImg, uv, uLod).rgb;
  vec2 size = uImgSize;
  vec2 sp = uv * size;
  vec2 t1 = floor(sp - 0.5) + 0.5;
  vec2 f = sp - t1;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 t0 = (t1 - 1.0) / size;
  vec2 t3 = (t1 + 2.0) / size;
  vec2 t12 = (t1 + w2 / w12) / size;
  vec3 c =
    textureLod(uImg, vec2(t0.x, t0.y), 0.0).rgb * w0.x * w0.y +
    textureLod(uImg, vec2(t12.x, t0.y), 0.0).rgb * w12.x * w0.y +
    textureLod(uImg, vec2(t3.x, t0.y), 0.0).rgb * w3.x * w0.y +
    textureLod(uImg, vec2(t0.x, t12.y), 0.0).rgb * w0.x * w12.y +
    textureLod(uImg, vec2(t12.x, t12.y), 0.0).rgb * w12.x * w12.y +
    textureLod(uImg, vec2(t3.x, t12.y), 0.0).rgb * w3.x * w12.y +
    textureLod(uImg, vec2(t0.x, t3.y), 0.0).rgb * w0.x * w3.y +
    textureLod(uImg, vec2(t12.x, t3.y), 0.0).rgb * w12.x * w3.y +
    textureLod(uImg, vec2(t3.x, t3.y), 0.0).rgb * w3.x * w3.y;
  return clamp(c, 0.0, 1.0);
}

void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y);
  vec2 asp = vec2(uAspect, 1.0);

  // Rinse: a thin film of water over the print, from its own wave grid. It bends the picture and catches the
  // light from the top left; uWave eases it away before the plain image takes over again.
  vec3 n = vec3(0.0, 0.0, 1.0);
  float lap = 0.0;
  if (uWave > 0.0) {
    vec2 e = uSimTexel * 1.5;
    float h = texture(uSim, vUv).r;
    float hl = texture(uSim, vUv - vec2(e.x, 0.0)).r;
    float hr = texture(uSim, vUv + vec2(e.x, 0.0)).r;
    float hd = texture(uSim, vUv - vec2(0.0, e.y)).r;
    float hu = texture(uSim, vUv + vec2(0.0, e.y)).r;
    vec2 g = vec2(hr - hl, hu - hd) / 1.5 * uWave;
    n = normalize(vec3(-g * 9.0, 1.0));
    lap = (hl + hr + hd + hu - 4.0 * h) * uWave;
    p += vec2(n.x, -n.y) * 0.045;
  }
  vec2 uv = clamp(p, 0.0, 1.0);
  vec3 img = crisp(uCrop.xy + uv * uCrop.zw);

  // Develop: mode 0, the blue blooms into blank paper, shadows first; mode 1, the whites clear out of the
  // ground colour, lights first. An organic front, as chemistry moves, not a straight wipe.
  vec3 col = img;
  if (uP < 1.0) {
    float lum = dot(img, vec3(0.2126, 0.7152, 0.0722));
    float nz = fbm(p * asp * 3.1 + uSeed);
    float key = uMode < 0.5 ? 1.0 - lum : lum;
    float order = clamp(key * 0.5 + nz * 0.5, 0.0, 1.0);
    float t = 1.0 - uP * 1.2;
    float dev = smoothstep(t, t + 0.15, order);
    float front = smoothstep(t - 0.015, t + 0.03, order) - smoothstep(t + 0.03, t + 0.13, order);
    vec3 start = uStart * (1.0 - (uMode < 0.5 ? 0.045 : 0.08) * fbm(p * asp * 52.0 + 3.0));
    col = mix(start, img, dev);
    vec3 tint = uMode < 0.5 ? vec3(0.72, 0.82, 1.0) : vec3(1.12, 1.16, 1.22);
    col = mix(col, col * tint, front * 0.55);
  }

  if (uWave > 0.0) {
    vec3 L = normalize(vec3(-0.45, 0.5, 0.74));
    float shade = dot(n, L) - L.z;
    col *= 1.0 + clamp(shade * 2.2, -0.25, 0.35);
    // Glints where the slopes turn the light straight up at the viewer, and a little gathered light in the
    // hollows.
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float spec = max(0.0, pow(max(dot(n, H), 0.0), 90.0) - pow(H.z, 90.0));
    col += vec3(0.85, 0.93, 1.0) * clamp(spec * 2.0, 0.0, 0.32);
    col += vec3(0.7, 0.85, 1.0) * clamp(-lap * 18.0, 0.0, 0.12);
  }
  o = vec4(col, 1.0);
}`

export interface PrintFrame {
  img: HTMLImageElement
  target: HTMLCanvasElement
  /** Develop progress, 0 (blank) to 1 (the finished print). */
  p: number
  mode: 0 | 1
  start: [number, number, number]
  seed: number
  objectPosition?: string
  /** The print's own water while it is rinsed, the drops to add to it, and how strongly it shows (0 to 1). */
  waves?: Waves | null
  drops?: number[][]
  wave?: number
}

interface Tex {
  tex: WebGLTexture
  /** The image's proportions (natural size, which srcset scales by its density). */
  w: number
  h: number
  /** The decoded pixels actually uploaded, and the number of mip levels. */
  px: number
  py: number
  levels: number
  used: number
}

class Printer {
  private canvas: HTMLCanvasElement
  private gl: GL
  private prog: Program
  private vao: WebGLVertexArrayObject
  private textures = new Map<string, Tex>()
  private halfFloat: boolean
  lost = false

  constructor() {
    this.canvas = document.createElement('canvas')
    this.canvas.width = 2
    this.canvas.height = 2
    const gl = getGL(this.canvas, { alpha: false })
    if (!gl) throw new Error('no webgl2')
    this.gl = gl
    this.vao = fullscreen(gl)
    this.halfFloat = canRenderHalfFloat(gl)
    this.prog = program(gl, FRAG, [
      'uImg',
      'uSim',
      'uImgSize',
      'uLod',
      'uCubic',
      'uP',
      'uMode',
      'uStart',
      'uSeed',
      'uAspect',
      'uCrop',
      'uSimTexel',
      'uWave',
    ])
    this.canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault()
      this.lost = true
      printer = null
    })
  }

  private texture(img: HTMLImageElement): Tex | null {
    const key = img.currentSrc || img.src
    if (!key || !img.complete || !img.naturalWidth) return null
    const hit = this.textures.get(key)
    if (hit) {
      hit.used = performance.now()
      return hit
    }
    const gl = this.gl
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
    } catch {
      gl.deleteTexture(tex)
      return null
    }
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR
    )
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    // A srcset candidate carries its pixel width in its name (-w960); the plain src is the full-size original.
    const m = /-w(\d+)\.\w+(?:\?.*)?$/.exec(key)
    const px =
      (m ? Number(m[1]) : imgInfo(img.getAttribute('src') ?? '').width) ||
      img.naturalWidth
    const py = Math.round((px * img.naturalHeight) / img.naturalWidth)
    const entry = {
      tex,
      w: img.naturalWidth,
      h: img.naturalHeight,
      px,
      py,
      levels: Math.floor(Math.log2(Math.max(px, py))) + 1,
      used: performance.now(),
    }
    this.textures.set(key, entry)
    // Keep the most recent dozen.
    if (this.textures.size > 12) {
      const oldest = [...this.textures.entries()].sort(
        (a, b) => a[1].used - b[1].used
      )[0]
      gl.deleteTexture(oldest[1].tex)
      this.textures.delete(oldest[0])
    }
    return entry
  }

  /** A wave grid for one print's rinse, or null where half-float rendering is missing (no rinse then). */
  createWaves(): Waves | null {
    if (this.lost || !this.halfFloat) return null
    return new Waves(this.gl, this.vao)
  }

  /** Draw one frame of a print into its own canvas. False when it could not (image not ready, context lost). */
  draw(f: PrintFrame): boolean {
    if (this.lost) return false
    const gl = this.gl
    // Still compiling (off the page's thread): the print waits a frame or two before it starts to develop.
    if (!ready(gl, this.prog)) return false
    const tex = this.texture(f.img)
    if (!tex) return false
    const target = f.target
    const box = target.getBoundingClientRect()
    if (!box.width || !box.height) return false
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.max(1, Math.round(box.width * dpr))
    const h = Math.max(1, Math.round(box.height * dpr))
    if (target.width !== w || target.height !== h) {
      target.width = w
      target.height = h
    }
    const c = this.canvas
    if (c.width < w || c.height < h) {
      c.width = Math.max(c.width, w)
      c.height = Math.max(c.height, h)
    }

    // The rinse water: a grid of about one cell per three CSS pixels, at least 64 cells across the short side and
    // never more than 320 along the long one (so an odd box can never ask for a texture the GPU refuses), stepped
    // twice a frame.
    const waves = f.waves && (f.wave ?? 0) > 0 ? f.waves : null
    if (waves) {
      const long = Math.max(box.width, box.height)
      const short = Math.min(box.width, box.height)
      const k = Math.min(Math.max(1 / 3, 64 / short), 320 / long)
      waves.size(
        Math.max(1, Math.round(box.width * k)),
        Math.max(1, Math.round(box.height * k))
      )
      waves.step(f.drops ?? [], box.width / box.height, 2, 0.985)
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, w, h)
    gl.useProgram(this.prog.prog)
    gl.bindVertexArray(this.vao)
    gl.disable(gl.BLEND)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, tex.tex)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, waves ? waves.texture : tex.tex)
    const u = this.prog.u
    gl.uniform1i(u.uImg, 0)
    gl.uniform1i(u.uSim, 1)
    gl.uniform1f(u.uWave, waves ? (f.wave ?? 0) : 0)
    gl.uniform2f(u.uSimTexel, waves ? 1 / waves.w : 0, waves ? 1 / waves.h : 0)
    gl.uniform1f(u.uP, f.p)
    gl.uniform1f(u.uMode, f.mode)
    gl.uniform3f(u.uStart, f.start[0], f.start[1], f.start[2])
    gl.uniform1f(u.uSeed, f.seed)
    gl.uniform1f(u.uAspect, box.width / box.height)
    // object-fit: cover, at the image's object-position.
    const scale = Math.max(box.width / tex.w, box.height / tex.h)
    const vw = box.width / scale
    const vh = box.height / scale
    const [px, py] = (f.objectPosition ?? '50% 50%')
      .split(/\s+/)
      .map(v => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5))
    gl.uniform4f(
      u.uCrop,
      ((tex.w - vw) * (px ?? 0.5)) / tex.w,
      ((tex.h - vh) * (py ?? 0.5)) / tex.h,
      vw / tex.w,
      vh / tex.h
    )
    // Image pixels per canvas pixel: bicubic up to 1.25, a mip blend beyond.
    const ratio = ((vw / tex.w) * tex.px) / w
    const cubic = ratio < 1.25
    gl.uniform2f(u.uImgSize, tex.px, tex.py)
    gl.uniform1f(u.uCubic, cubic ? 1 : 0)
    gl.uniform1f(
      u.uLod,
      cubic ? 0 : Math.min(tex.levels - 1, Math.max(0, Math.log2(ratio) - 0.5))
    )
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const ctx = target.getContext('2d')
    if (!ctx) return false
    ctx.drawImage(c, 0, c.height - h, w, h, 0, 0, w, h)
    return true
  }

  destroy() {
    this.textures.forEach(t => this.gl.deleteTexture(t.tex))
    this.textures.clear()
    loseContext(this.gl)
  }
}

let printer: Printer | null | undefined

/** The shared printer, or null where WebGL 2 is missing or motion is reduced. */
export function getPrinter(): Printer | null {
  if (printer !== undefined) return printer
  if (
    typeof window === 'undefined' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !('WebGL2RenderingContext' in window)
  ) {
    printer = null
    return null
  }
  try {
    printer = new Printer()
  } catch {
    printer = null
  }
  return printer
}

/** A colour token like #0a3682 as 0..1 RGB. */
export function rgb(hex: string): [number, number, number] {
  const v = hex.replace('#', '')
  const n = parseInt(
    v.length === 3
      ? v
          .split('')
          .map(c => c + c)
          .join('')
      : v,
    16
  )
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
