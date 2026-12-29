import { BufferAttribute, BufferGeometry, Color, Mesh } from 'three'

import { ARROW, glyphOf, hasGlyph, textMaterial } from './glyphs'

const WHITE = new Color('#ffffff')
const RAINBOW = ['#ff4f6a', '#ffa21f', '#ffe53b', '#5af05a', '#3fc8ff', '#8a6cff', '#ff5fe0'].map((c) => new Color(c))
const colors = new Map()
const toColor = (value) => {
  if (!colors.has(value)) colors.set(value, new Color(value))
  return colors.get(value)
}

/** The width of `text` in ems. */
export function textWidth(text) {
  let w = 0
  for (const char of text) w += char === ' ' ? 0.26 : glyphOf(char).advance
  return w
}

/**
 * Collects words, then builds one mesh of quads for all of them. `flat` text lies on a
 * surface; `billboard` text faces the camera and is a second mesh. Nothing is measured
 * until `build()`, which has to wait for the letters (glyphsReady).
 *
 * A line is `{ text, size, fill?, fill2?, rainbow? }`: `size` in metres a capital M is
 * about 0.7 of, `fill2` the colour it runs to at the bottom; or `parts`, several of those
 * in a row (the level number in another colour).
 */
export class TextBuilder {
  constructor() {
    this.blocks = []
    this.sets = { flat: [], billboard: [] }
  }

  /** Text on a surface: see layFlat. */
  flat(block) {
    this.blocks.push(['layFlat', block])
    return this
  }

  /** An arrow on a surface: see layArrow. */
  arrow(block) {
    this.blocks.push(['layArrow', block])
    return this
  }

  /** Floating text: see layBillboard. */
  billboard(block) {
    this.blocks.push(['layBillboard', block])
    return this
  }

  quad(kind, corners, g, top, bottom, fade) {
    this.sets[kind].push({ corners, g, top, bottom, fade })
  }

  /** Lays `line` out along +x from its middle, calling `put(x0, x1, y0, y1, glyph...)`. */
  line(line, maxWidth, put) {
    const parts = line.parts ?? [line]
    let width = 0
    for (const part of parts) width += textWidth(part.text)
    const size = maxWidth ? Math.min(line.size, maxWidth / width) : line.size
    let x = line.align === 'left' ? 0 : (-width * size) / 2
    let i = 0
    for (const part of parts) {
      for (const char of part.text) {
        if (char === ' ') {
          x += 0.26 * size
          continue
        }
        const g = glyphOf(char)
        const top = part.rainbow ? RAINBOW[i % RAINBOW.length] : toColor(part.fill ?? '#ffffff')
        const bottom = part.fill2 ? toColor(part.fill2) : top
        const margin = ((g.w - g.advance) / 2) * size
        put(x - margin, x - margin + g.w * size, (-g.h / 2) * size, (g.h / 2) * size, g, g.color ? WHITE : top, g.color ? WHITE : bottom)
        x += g.advance * size
        i += 1
      }
    }
  }

  /**
   * Text on a surface, its middle at `at`, reading along `right` with `up` up the letters.
   * @param {{ lines: object[], at: number[], right?: number[], up?: number[], maxWidth?: number, gap?: number }} block
   */
  layFlat({ lines, at, right = [1, 0, 0], up = [0, 1, 0], maxWidth, gap = 1.05 }) {
    let height = 0
    for (const line of lines) height += line.size * gap
    let y = height / 2
    for (const line of lines) {
      const middle = y - (line.size * gap) / 2
      y -= line.size * gap
      this.line(line, maxWidth, (x0, x1, y0, y1, g, top, bottom) => {
        const p = (x, v) => [0, 1, 2].map((k) => at[k] + right[k] * x + up[k] * (middle + v))
        this.quad('flat', [p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)], g, top, bottom, 0)
      })
    }
  }

  /** An arrow on a surface, `size` tall, pointing along `up`. */
  layArrow({ at, right, up, size, fill }) {
    const g = glyphOf(ARROW)
    const w = (g.w * size) / 2
    const h = (g.h * size) / 2
    const p = (x, v) => [0, 1, 2].map((k) => at[k] + right[k] * x + up[k] * v)
    const c = toColor(fill)
    this.quad('flat', [p(-w, -h), p(w, -h), p(w, h), p(-w, h)], g, c, c, 0)
  }

  /** Floating text, facing the camera, gone past `fade` metres. */
  layBillboard({ lines, at, fade = 60, gap = 1.05 }) {
    let height = 0
    for (const line of lines) height += line.size * gap
    let y = height / 2
    for (const line of lines) {
      const middle = y - (line.size * gap) / 2
      y -= line.size * gap
      this.line(line, 0, (x0, x1, y0, y1, g, top, bottom) => {
        this.sets.billboard.push({ at, box: [x0, middle + y0, x1, middle + y1], g, top, bottom, fade })
      })
    }
  }

  /** The finished meshes: `[flat?, billboard?]`, sharing the atlas and its materials. */
  build() {
    for (const [lay, block] of this.blocks) this[lay](block)
    const meshes = []
    for (const [kind, quads] of Object.entries(this.sets)) {
      if (!quads.length) continue
      const n = quads.length
      const position = new Float32Array(n * 12)
      const offset = new Float32Array(n * 8)
      const uv = new Float32Array(n * 8)
      const fill = new Float32Array(n * 16)
      const fade = new Float32Array(n * 4)
      const index = n * 4 > 65535 ? new Uint32Array(n * 6) : new Uint16Array(n * 6)
      quads.forEach((q, i) => {
        const { g } = q
        const uvs = [g.u0, g.v0, g.u1, g.v0, g.u1, g.v1, g.u0, g.v1]
        uv.set(uvs, i * 8)
        for (let k = 0; k < 4; k += 1) {
          const v = i * 4 + k
          if (kind === 'flat') position.set(q.corners[k], v * 3)
          else {
            position.set(q.at, v * 3)
            offset[v * 2] = q.box[k === 0 || k === 3 ? 0 : 2]
            offset[v * 2 + 1] = q.box[k < 2 ? 1 : 3]
          }
          const c = k < 2 ? q.bottom : q.top
          fill.set([c.r, c.g, c.b, g.color], v * 4)
          fade[v] = q.fade
        }
        index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6)
      })
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(position, 3))
      geometry.setAttribute('aOffset', new BufferAttribute(offset, 2))
      geometry.setAttribute('uv', new BufferAttribute(uv, 2))
      geometry.setAttribute('aFill', new BufferAttribute(fill, 4))
      geometry.setAttribute('aFade', new BufferAttribute(fade, 1))
      geometry.setIndex(new BufferAttribute(index, 1))
      geometry.computeBoundingSphere()
      const mesh = new Mesh(geometry, textMaterial(kind))
      mesh.renderOrder = kind === 'flat' ? 3 : 10
      mesh.matrixAutoUpdate = false
      if (kind === 'billboard') mesh.frustumCulled = false
      meshes.push(mesh)
    }
    this.sets = { flat: [], billboard: [] }
    return meshes
  }
}

/** Upper-cased and rid of characters the atlas has no letter for. */
export const printable = (text) => [...text].filter((c) => c === ' ' || hasGlyph(c)).join('')
