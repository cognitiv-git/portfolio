// WebGL version of the logo morph, so every device runs the same pixel maths.
// Phone browsers render the CSS version (an SVG goo filter on a scaling,
// blurring element) differently from desktop browsers, so this redoes it by hand:
//   1. each image is drawn at its scale, blurred, and added to a scene at its opacity,
//   2. the scene gets the goo filter: alpha = 25 * alpha - 9, then a 0.6px blur.
// The timing, easing and numbers match the CSS keyframes in LogoMorph.jsx.

const MAX_PIXEL_RATIO = 2
const TAPS = 16 // The blur samples 2 * TAPS + 1 points across 3 standard deviations each way.

const vertexShader = `#version 300 es
in vec2 pos;
uniform vec2 res;
uniform vec4 rect;
out vec2 uv;
out vec2 uvf;
void main() {
  vec2 p = rect.xy + pos * rect.zw;
  gl_Position = vec4(p.x / res.x * 2.0 - 1.0, 1.0 - p.y / res.y * 2.0, 0.0, 1.0);
  uv = pos;
  uvf = vec2(pos.x, 1.0 - pos.y);
}
`

const imageShader = `#version 300 es
precision highp float;
uniform sampler2D tex;
in vec2 uv;
out vec4 color;
void main() { color = texture(tex, uv); }
`

// dir is the full spread (3 standard deviations) in uv units. Zero means no blur.
const blurShader = `#version 300 es
precision highp float;
uniform sampler2D tex;
uniform vec2 dir;
uniform float opacity;
in vec2 uvf;
out vec4 color;
void main() {
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -${TAPS}; i <= ${TAPS}; i++) {
    float k = float(i);
    float w = exp(-k * k * 9.0 / ${2 * TAPS * TAPS}.0);
    sum += texture(tex, uvf + dir * (k / ${TAPS}.0)) * w;
    total += w;
  }
  color = sum / total * opacity;
}
`

// The filter's colour matrix turns alpha into 25 * alpha - 9 and "atop" puts the
// original colours back, so the result is the original colour with that alpha.
const gooShader = `#version 300 es
precision highp float;
uniform sampler2D tex;
uniform bool on;
in vec2 uvf;
out vec4 color;
void main() {
  vec4 c = texture(tex, uvf);
  if (!on) { color = c; return; }
  vec3 rgb = c.a > 0.0 ? c.rgb / c.a : vec3(0.0);
  float a = clamp(25.0 * c.a - 9.0, 0.0, 1.0);
  color = vec4(rgb * a, a);
}
`

// CSS ease-in-out: cubic-bezier(0.42, 0, 0.58, 1).
function easeInOut(x) {
  const bezier = (a, b, t) => 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3
  let low = 0
  let high = 1
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2
    if (bezier(0.42, 0.58, mid) < x) low = mid
    else high = mid
  }
  return bezier(0, 1, (low + high) / 2)
}

const mix = (from, to, t) => from.map((value, i) => value + (to[i] - value) * t)

// Returns null when WebGL 2 is unavailable.
// `frames` is [{ light, dark, width, height }], `layout(width, height)` gives
// each frame's { cx, cy, w } in CSS px, and `timing` is { morph, hold }.
export function createLogoMorph({ container, frames, layout, timing, onReady, onLost }) {
  // A fresh canvas every time: a context that was lost on destroy cannot be reused.
  const canvas = document.createElement('canvas')
  canvas.className = 'pointer-events-none absolute inset-0 size-full'
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true })
  if (!gl) return null
  container.appendChild(canvas)

  const { morph, hold } = timing
  const slot = morph + hold
  const cycle = slot * frames.length

  const compile = (type, source) => {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader compilation failed')
    }
    return shader
  }
  const vertex = compile(gl.VERTEX_SHADER, vertexShader)
  const programs = [imageShader, blurShader, gooShader].map((source) => {
    const program = gl.createProgram()
    const fragment = compile(gl.FRAGMENT_SHADER, source)
    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.bindAttribLocation(program, 0, 'pos')
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? 'Shader link failed')
    }
    gl.deleteShader(fragment)
    return { program, uniforms: {} }
  })
  gl.deleteShader(vertex)
  const [image, blur, goo] = programs

  const uniform = (entry, name) => (entry.uniforms[name] ??= gl.getUniformLocation(entry.program, name))

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  // Scratch targets, all the size of the canvas.
  const makeTarget = () => {
    const texture = gl.createTexture()
    const framebuffer = gl.createFramebuffer()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    return { texture, framebuffer }
  }
  const [targetA, targetB, scene, gooed] = [makeTarget(), makeTarget(), makeTarget(), makeTarget()]

  // Image textures, by theme and frame. Filled in as the files load.
  const textures = { light: [], dark: [] }
  let loadedCount = 0
  let destroyed = false
  for (const theme of ['light', 'dark']) {
    frames.forEach((frame, i) => {
      const img = new Image()
      img.onload = () => {
        if (destroyed) return
        const texture = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        textures[theme][i] = texture
        loadedCount++
        draw()
      }
      img.src = frame[theme]
    })
  }

  let theme = 'light'
  let width = 0 // CSS px
  let height = 0
  let pixelWidth = 0
  let pixelHeight = 0
  let scale = 1
  let elapsed = 0 // Counts only while animating, so resuming does not jump.
  let lastTime = 0
  let frame = 0
  let active = false
  let reported = false

  const resizeTargets = () => {
    for (const { texture } of [targetA, targetB, scene, gooed]) {
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, pixelWidth, pixelHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    }
  }

  // Where one image is in its keyframes: [opacity, blur px, scale].
  const stateOf = (index) => {
    const local = (((elapsed - slot * index + morph) % cycle) + cycle) % cycle
    const shown = [1, 0, 1]
    const gone = [0, 20, 1.2]
    if (local < morph) return mix([0, 20, 0.8], shown, easeInOut(local / morph))
    if (local < morph + hold) return shown
    if (local < 2 * morph + hold) return mix(shown, gone, easeInOut((local - morph - hold) / morph))
    return gone
  }

  const bind = (target) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.framebuffer : null)
    gl.viewport(0, 0, pixelWidth, pixelHeight)
  }
  const clear = () => {
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }
  const use = (entry, rect) => {
    gl.useProgram(entry.program)
    gl.uniform2f(uniform(entry, 'res'), width, height)
    gl.uniform4f(uniform(entry, 'rect'), ...rect)
    gl.uniform1i(uniform(entry, 'tex'), 0)
  }
  const quad = () => [0, 0, width, height]
  const blurPass = (from, to, sigmaX, sigmaY, opacity = 1, blend = false) => {
    bind(to)
    if (!blend) clear()
    use(blur, quad())
    gl.uniform2f(uniform(blur, 'dir'), (3 * sigmaX) / width, (3 * sigmaY) / height)
    gl.uniform1f(uniform(blur, 'opacity'), opacity)
    gl.bindTexture(gl.TEXTURE_2D, from.texture)
    if (blend) gl.enable(gl.BLEND)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
    gl.disable(gl.BLEND)
  }

  const ready = () => loadedCount > 0 && textures[theme].filter(Boolean).length === frames.length

  function draw() {
    if (destroyed || !pixelWidth || !ready()) return
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.activeTexture(gl.TEXTURE0)
    const placed = layout(width, height)

    bind(scene)
    clear()
    frames.forEach((source, i) => {
      const [opacity, sigma, zoom] = stateOf(i)
      if (opacity <= 0.001) return
      const w = placed[i].w * zoom
      const h = (placed[i].w * source.height) / source.width * zoom
      bind(targetA)
      clear()
      use(image, [placed[i].cx - w / 2, placed[i].cy - h / 2, w, h])
      gl.bindTexture(gl.TEXTURE_2D, textures[theme][i])
      gl.drawArrays(gl.TRIANGLES, 0, 6)
      // CSS blurs the image before it is scaled, so the blur grows with the zoom.
      blurPass(targetA, targetB, sigma * zoom, 0)
      blurPass(targetB, scene, 0, sigma * zoom, opacity, true)
    })

    // The goo filter only runs while an image is on its way in or out.
    const filtering = elapsed % slot >= hold
    bind(gooed)
    clear()
    use(goo, quad())
    gl.uniform1i(uniform(goo, 'on'), filtering ? 1 : 0)
    gl.bindTexture(gl.TEXTURE_2D, scene.texture)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
    const smooth = filtering ? 0.6 : 0
    blurPass(gooed, targetB, smooth, 0)
    blurPass(targetB, null, 0, smooth)

    // Only hands over from the CSS version once this frame really drew.
    if (!reported && !gl.isContextLost() && gl.getError() === gl.NO_ERROR) {
      reported = true
      onReady?.()
    }
  }

  const tick = (now) => {
    elapsed += lastTime ? (now - lastTime) / 1000 : 0
    lastTime = now
    draw()
    frame = requestAnimationFrame(tick)
  }

  const resize = () => {
    const box = container.getBoundingClientRect()
    if (!box.width || !box.height) return
    scale = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    width = box.width
    height = box.height
    pixelWidth = Math.max(1, Math.round(width * scale))
    pixelHeight = Math.max(1, Math.round(height * scale))
    canvas.width = pixelWidth
    canvas.height = pixelHeight
    resizeTargets()
    draw()
  }

  const handleLost = (event) => {
    event.preventDefault()
    cancelAnimationFrame(frame)
    onLost?.()
  }
  canvas.addEventListener('webglcontextlost', handleLost)

  const observer = new ResizeObserver(resize)
  observer.observe(container)

  return {
    setTheme(next) {
      theme = next
      draw()
    },
    // While inactive nothing is redrawn and the last frame stays on screen.
    setActive(next) {
      if (next === active) return
      active = next
      cancelAnimationFrame(frame)
      lastTime = 0
      if (active) frame = requestAnimationFrame(tick)
    },
    destroy() {
      destroyed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      canvas.removeEventListener('webglcontextlost', handleLost)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    },
  }
}
