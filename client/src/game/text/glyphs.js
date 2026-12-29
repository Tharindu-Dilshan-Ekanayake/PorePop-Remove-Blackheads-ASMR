import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, ShaderMaterial, UniformsLib, UniformsUtils } from 'three'

import { iconUrl } from '../../ui/icons'
import { getQuality } from '../../store/quality'
import { lightGLSL } from '../materials'

/**
 * Every word in the 3D world comes from one small texture: each letter drawn once, white
 * with a black outline, and tinted by the quad it's on. Stage lettering, price signs,
 * treadmill screens and floating labels all share it, however many there are.
 *
 * Icons (a trophy, a lock...) and the arrow sit in the same texture as extra "letters":
 * write them in a text as the characters in ICONS.
 */

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?’.,+-/%•:<>'
/** Private-use characters standing for icons, by name. */
export const ICONS = { trophy: '\uE000', lock: '\uE001', check: '\uE002', bolt: '\uE003' }
export const ARROW = '\uE010'
const FONT = '"Fredoka One", "Arial Rounded MT Bold", sans-serif'

/** Outline width in ems, and the room round each letter for it. */
const STROKE = 0.2
const PAD = 0.14

/** char -> { u0, v0, u1, v1, w, advance, color }: texture box, width in ems, pen advance. */
const glyphs = new Map()
let texture = null
let ready = null
const materials = {}

const loadImage = (name) => {
  const img = new Image()
  img.src = iconUrl(name)
  return img.decode().then(
    () => [name, img],
    () => [name, null],
  )
}

function drawAtlas(canvas, icons) {
  const ctx = canvas.getContext('2d')
  const size = canvas.width
  const em = Math.floor(size / 11.4)
  const pad = Math.ceil(em * PAD)
  const rowH = Math.ceil(em * 1.12) + pad * 2
  ctx.clearRect(0, 0, size, size)
  ctx.font = `${em}px ${FONT}`
  ctx.lineJoin = 'round'
  ctx.textBaseline = 'alphabetic'
  let x = 0
  let y = 0
  const place = (char, inner, advance, color, draw) => {
    const w = Math.ceil(inner) + pad * 2
    if (x + w > size) {
      x = 0
      y += rowH
    }
    draw(x + pad, y + pad)
    glyphs.set(char, { u0: x / size, u1: (x + w) / size, v0: 1 - (y + rowH) / size, v1: 1 - y / size, w: w / em, h: rowH / em, advance: advance / em, color })
    x += w
  }
  for (const char of CHARS) {
    const w = ctx.measureText(char).width
    place(char, w, w, 0, (px, py) => {
      const base = py + em * 0.9
      ctx.lineWidth = em * STROKE
      ctx.strokeStyle = '#000'
      ctx.strokeText(char, px, base)
      ctx.fillStyle = '#fff'
      ctx.fillText(char, px, base)
    })
  }
  for (const [name, char] of Object.entries(ICONS)) {
    place(char, em, em * 1.08, 1, (px, py) => {
      const img = icons.get(name)
      if (img) ctx.drawImage(img, px - pad * 0.4, py + em * 0.02, em * 1.06, em * 1.06)
    })
  }
  // The arrow, pointing up; drawn like a letter so it can be tinted.
  place(ARROW, em, em, 0, (px, py) => {
    const s = em / 100
    ctx.beginPath()
    for (const [i, [ax, ay]] of [[50, 4], [96, 52], [70, 52], [70, 104], [30, 104], [30, 52], [4, 52]].entries()) ctx[i ? 'lineTo' : 'moveTo'](px + ax * s, py + ay * s)
    ctx.closePath()
    ctx.lineWidth = em * 0.17
    ctx.strokeStyle = '#000'
    ctx.stroke()
    ctx.fillStyle = '#fff'
    ctx.fill()
  })
}

/** The atlas texture; blank until `glyphsReady()` has drawn it. */
export function glyphTexture() {
  if (!texture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = Math.min(1024, getQuality().maxTexture)
    texture = new CanvasTexture(canvas)
    // No colour space: the shader takes its colours as they are and hands them to the screen.
    texture.minFilter = LinearMipmapLinearFilter
    texture.magFilter = LinearFilter
    texture.anisotropy = 4
  }
  return texture
}

/** Resolves once the letters can be measured and used. Waits for the font. */
export function glyphsReady() {
  if (!ready) {
    const map = glyphTexture()
    ready = Promise.all([
      Promise.race([document.fonts?.load(`64px ${FONT}`).catch(() => null), new Promise((r) => setTimeout(r, 4000))]),
      ...Object.keys(ICONS).map(loadImage),
    ]).then(([, ...icons]) => {
      drawAtlas(map.image, new Map(icons))
      map.needsUpdate = true
    })
  }
  return ready
}

export const glyphOf = (char) => glyphs.get(char) ?? glyphs.get('?')
export const hasGlyph = (char) => glyphs.has(char)

/** Lettering nearer the camera than this (m) is gone; set by FollowCamera as you climb. */
export const seeThrough = { value: 0 }

const vertexShader = /* glsl */ `
  attribute vec4 aFill;
  attribute vec2 aOffset;
  attribute float aFade;
  uniform float uMaxDistance;
  uniform float uSeeThrough;
  varying vec2 vUv;
  varying vec4 vFill;
  varying float vAlpha;
  #include <common>
  #include <fog_pars_vertex>
  ${lightGLSL}
  void main() {
    vUv = uv;
    vFill = vec4(toyScreen(aFill.rgb), aFill.a);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    // Signs hanging in the air (STAGE 7) fade as the camera goes through them.
    vAlpha = smoothstep(1.5, 5.0, -mvPosition.z);
    // And they're gone while they hang between the camera and you.
    vAlpha *= smoothstep(uSeeThrough * 0.8, uSeeThrough + 0.01, -mvPosition.z);
    #ifdef BILLBOARD
      float d = -mvPosition.z;
      // Never fills the screen close up; fades out far off and at arm's length.
      mvPosition.xy += aOffset * clamp(d / 16.0, 0.42, 1.0);
      float far = min(aFade, uMaxDistance);
      vAlpha = (1.0 - smoothstep(far * 0.8, far, d)) * smoothstep(1.5, 4.0, d);
    #endif
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying vec4 vFill;
  varying float vAlpha;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec4 t = texture2D(map, vUv);
    // Letters stay sharp however close: the edge is cut at half cover, not blurred.
    float w = clamp(fwidth(t.a) * 0.75, 0.04, 0.5);
    float a = mix(t.a, smoothstep(0.5 - w, 0.5 + w, t.a), step(w, 0.3));
    if (a * vAlpha < 0.02) discard;
    float white = clamp(t.r / max(t.a, 0.001), 0.0, 1.0);
    float f = clamp(fwidth(white) * 0.75, 0.04, 0.5);
    white = mix(white, smoothstep(0.5 - f, 0.5 + f, white), step(f, 0.3));
    vec3 letter = mix(vec3(0.105, 0.105, 0.135), vFill.rgb, white);
    gl_FragColor = vec4(mix(letter, t.rgb, vFill.a), a * vAlpha);
    #ifndef BILLBOARD
      #include <fog_fragment>
    #endif
  }
`

/** 'flat' lies on walls and signs; 'billboard' always faces the camera. */
export function textMaterial(kind) {
  if (!materials[kind]) {
    materials[kind] = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines: kind === 'billboard' ? { BILLBOARD: 1 } : {},
      uniforms: UniformsUtils.merge([UniformsLib.fog, { map: { value: null }, uMaxDistance: { value: 200 } }]),
      transparent: true,
      depthWrite: false,
      fog: true,
      polygonOffset: kind === 'flat',
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
    materials[kind].uniforms.map.value = glyphTexture()
    materials[kind].uniforms.uSeeThrough = seeThrough
  }
  return materials[kind]
}

/** For a new renderer (graphics level changed): the texture and shaders are made again. */
export function disposeGlyphs() {
  texture?.dispose()
  texture = null
  ready = null
  glyphs.clear()
  for (const kind of Object.keys(materials)) {
    materials[kind].dispose()
    delete materials[kind]
  }
}
