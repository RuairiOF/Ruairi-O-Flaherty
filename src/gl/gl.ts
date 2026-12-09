// A few WebGL 2 helpers shared by the water and the sun-print art. No library: one triangle, small shaders.

export type GL = WebGL2RenderingContext

export interface Program {
  prog: WebGLProgram
  /** Uniform locations, filled in by ready() once the program has linked. */
  u: Record<string, WebGLUniformLocation | null>
  names: string[]
  ok: boolean
}

export const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

export function getGL(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  attrs: WebGLContextAttributes = {}
): GL | null {
  try {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
      ...attrs,
    }) as GL | null
    return gl
  } catch {
    return null
  }
}

function shader(gl: GL, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  return s
}

/** Start compiling and linking a program. Nothing here waits for the GPU: call ready() before drawing with it.
 *  (Asking for a compile or link status straight away makes the page wait while the GPU process compiles, tens
 *  of milliseconds on a phone, in the middle of a page transition.) */
export function program(
  gl: GL,
  frag: string,
  uniforms: string[],
  vert = VERT
): Program {
  // Lets the browser compile on its own threads and answer COMPLETION_STATUS without waiting.
  gl.getExtension('KHR_parallel_shader_compile')
  const prog = gl.createProgram()!
  const vs = shader(gl, gl.VERTEX_SHADER, vert)
  const fs = shader(gl, gl.FRAGMENT_SHADER, frag)
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.bindAttribLocation(prog, 0, 'aPos')
  gl.linkProgram(prog)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  return { prog, u: {}, names: uniforms, ok: false }
}

const COMPLETION_STATUS_KHR = 0x91b1

/** Whether the program has compiled and linked, without waiting where the browser compiles in parallel.
 *  Throws if it failed. */
export function ready(gl: GL, p: Program): boolean {
  if (p.ok) return true
  if (
    gl.getExtension('KHR_parallel_shader_compile') &&
    !gl.getProgramParameter(p.prog, COMPLETION_STATUS_KHR)
  )
    return false
  if (!gl.getProgramParameter(p.prog, gl.LINK_STATUS))
    throw new Error(`link: ${gl.getProgramInfoLog(p.prog)}`)
  for (const name of p.names) p.u[name] = gl.getUniformLocation(p.prog, name)
  p.ok = true
  return true
}

/** One triangle that covers the whole viewport. */
export function fullscreen(gl: GL): WebGLVertexArrayObject {
  const vao = gl.createVertexArray()!
  gl.bindVertexArray(vao)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  )
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(null)
  return vao
}

export function texture(
  gl: GL,
  opts: {
    w?: number
    h?: number
    internal?: number
    format?: number
    type?: number
    filter?: number
    wrap?: number
  } = {}
): WebGLTexture {
  const t = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, t)
  const filter = opts.filter ?? gl.LINEAR
  const wrap = opts.wrap ?? gl.CLAMP_TO_EDGE
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
  if (opts.w && opts.h)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      opts.internal ?? gl.RGBA8,
      opts.w,
      opts.h,
      0,
      opts.format ?? gl.RGBA,
      opts.type ?? gl.UNSIGNED_BYTE,
      null
    )
  return t
}

export function framebuffer(gl: GL, tex: WebGLTexture): WebGLFramebuffer {
  const fb = gl.createFramebuffer()!
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    tex,
    0
  )
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return fb
}

/** Whether half-float textures can be rendered to (needed for the wave simulation). */
export function canRenderHalfFloat(gl: GL): boolean {
  const ok =
    !!gl.getExtension('EXT_color_buffer_float') ||
    !!gl.getExtension('EXT_color_buffer_half_float')
  if (!ok) return false
  // Prove it: some drivers list the extension and still refuse the attachment.
  const t = texture(gl, {
    w: 4,
    h: 4,
    internal: gl.RGBA16F,
    format: gl.RGBA,
    type: gl.HALF_FLOAT,
  })
  const fb = framebuffer(gl, t)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.deleteFramebuffer(fb)
  gl.deleteTexture(t)
  return status === gl.FRAMEBUFFER_COMPLETE
}

/** Release the GPU memory of a context we are done with. */
export function loseContext(gl: GL | null): void {
  try {
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    // already gone
  }
}

/** Where an object-fit: cover element draws its media, in CSS px, from its computed object-position. */
export function coverRect(
  boxW: number,
  boxH: number,
  mediaW: number,
  mediaH: number,
  objectPosition: string
): { x: number; y: number; w: number; h: number } {
  const scale = Math.max(boxW / mediaW, boxH / mediaH)
  const w = mediaW * scale
  const h = mediaH * scale
  const [px = '50%', py = '50%'] = objectPosition.trim().split(/\s+/)
  const place = (v: string, free: number) => {
    if (v.endsWith('%')) return (free * parseFloat(v)) / 100
    if (v.endsWith('px')) return parseFloat(v)
    if (v === 'left' || v === 'top') return 0
    if (v === 'right' || v === 'bottom') return free
    return free / 2
  }
  return { x: place(px, boxW - w), y: place(py, boxH - h), w, h }
}
