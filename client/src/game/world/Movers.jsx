import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'

import { beamAt, blinkWarning, gustAt } from '@shared/hazards'
import { HALF_W, SECTIONS, shiftOf } from '@shared/world'

import { BlockSet, disposeBlocks } from '../blocks'
import { sharedMaterials, STYLE } from '../materials'
import { runtime } from '../runtime'

/** Streaks to a gust, how long each is, and how far off the wall they fly. */
const STREAKS = 9
const STREAK_LENGTH = 2.6
const STREAK_OFF = 0.9
const BEAM_THICK = 0.3
/** How far a block shakes before it goes. */
const SHAKE = 0.13

/** The front of a sliding or blinking panel: a face, a brighter middle, and an arrow up. */
function panel(set, s, face, inner, arrow) {
  const x = (s.minX + s.maxX) / 2
  const y = (s.minY + s.maxY) / 2
  const w = s.maxX - s.minX
  const h = s.maxY - s.minY
  // Just inside its own box, so neighbours never share a face.
  set.add(x, y, (s.minZ + s.maxZ) / 2, w - 0.06, h - 0.06, s.maxZ - s.minZ, face, STYLE.SMOOTH)
  set.add(x, y, s.maxZ, w - 0.9, h - 0.9, 0.1, inner, STYLE.SMOOTH)
  if (!arrow) return
  const long = Math.min(1.5, h * 0.36)
  for (const k of [-1, 1]) set.add(x + k * long * 0.32, y, s.maxZ + 0.03, 0.34, long, 0.12, arrow, STYLE.GLOW, 0, 0, k * 0.8)
}

/** Every box of section `i` that follows the clock, into `set`; a note of each into `items`. */
function collect(i, set, items) {
  const { solids, beams, winds } = SECTIONS[i]
  const note = (kind, of, from) => items.push({ kind, of, from, to: set.count })
  for (const s of solids) {
    if (!s.move && !s.blink) continue
    const from = set.count
    if (s.look === 'slide') panel(set, s, '#49c5d8', '#effcff', '#ffb81c')
    else if (s.look === 'slideEnd') panel(set, s, '#8c1026', '#ff3347')
    else if (s.look === 'blink') panel(set, s, '#ff9a1f', '#fff07a', '#ff7a1c')
    else {
      // A platform: a bright slab on a dark float.
      const w = s.maxX - s.minX
      const d = s.maxZ - s.minZ
      const [x, z] = [(s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2]
      set.add(x, s.maxY - 0.3, z, w, 0.6, d, '#ffd23c', STYLE.SMOOTH)
      set.add(x, (s.minY + s.maxY) / 2 - 0.3, z, w - 0.8, s.maxY - s.minY - 0.6, d - 0.8, '#5b4048', STYLE.SMOOTH)
      set.add(x, s.maxY, z, w - 1.4, 0.08, d - 1.4, '#ffe98a', STYLE.SMOOTH)
    }
    note(s.blink ? 'blink' : 'move', s, from)
  }
  for (const b of beams) {
    const from = set.count
    set.add((b.minX + b.maxX) / 2, b.y, b.z, b.maxX - b.minX - 0.8, BEAM_THICK, BEAM_THICK, '#ff2140', STYLE.GLOW)
    note('beam', b, from)
  }
  for (const w of winds) {
    const from = set.count
    for (let k = 0; k < STREAKS; k += 1) {
      const y = w.minY + ((k + 0.5) / STREAKS) * (w.maxY - w.minY)
      set.add(0, y, w.z + STREAK_OFF + (k % 3) * 0.35, STREAK_LENGTH, 0.12, 0.12, '#2f7bff', STYLE.GLOW)
    }
    note('wind', w, from)
  }
}

/** Where a box's place and size are in its matrix. */
const X = 12
const SX = 0
const SY = 5
const SZ = 10

/**
 * What moves on the walls of Stages 11 to 20, for all sections in sight in one draw call:
 * sliding and blinking panels, platforms, beams and the wind. Only numbers in the matrices
 * change, by the same clock the mover goes by.
 */
export function Movers({ from, to }) {
  const ref = useRef(null)
  const { mesh, items, home } = useMemo(() => {
    const set = new BlockSet()
    const items = []
    for (let i = from; i <= to; i += 1) collect(i, set, items)
    if (!items.length) return {}
    const mesh = set.build(sharedMaterials().toy)
    mesh.frustumCulled = false
    return { mesh, items, home: Float32Array.from(mesh.instanceMatrix.array) }
  }, [from, to])
  useEffect(() => () => disposeBlocks(mesh), [mesh])

  useFrame(() => {
    if (!ref.current) return
    const t = runtime.time
    const m = ref.current.instanceMatrix.array
    for (let n = 0; n < items.length; n += 1) {
      const { kind, of, from: first, to: end } = items[n]
      if (kind === 'beam') {
        const state = beamAt(of, t)
        // Out, a thin line that flickers as a warning, or burning.
        const size = state === 1 ? 1 + 0.12 * Math.sin(t * 40) : state > 0 ? 0.22 + 0.12 * Math.sin(t * 55) : 0
        m[first * 16 + SY] = m[first * 16 + SZ] = BEAM_THICK * size
      } else if (kind === 'wind') {
        const gust = gustAt(of, t)
        const width = HALF_W * 2 - STREAK_LENGTH
        for (let k = first; k < end; k += 1) {
          const along = (t * Math.abs(of.force) * 2.4 + (k - first) * 7.3) % width
          m[k * 16 + X] = (along - width / 2) * Math.sign(of.force)
          m[k * 16 + SX] = STREAK_LENGTH * gust
          m[k * 16 + SY] = m[k * 16 + SZ] = 0.12 * Math.min(1, gust * 3)
        }
      } else {
        const shake = kind === 'blink' ? SHAKE * blinkWarning(of.blink, t) * Math.sin(t * 70) : 0
        const shift = shiftOf(of, t) + shake
        for (let k = first; k < end; k += 1) m[k * 16 + X] = home[k * 16 + X] + shift
      }
    }
    ref.current.instanceMatrix.needsUpdate = true
  })

  return mesh ? <primitive ref={ref} object={mesh} /> : null
}

export default Movers
