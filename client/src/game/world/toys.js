import { HALF_W } from '@shared/world'

import { STYLE } from '../materials'

/**
 * What the stages are dressed up with (decor.js): flat pictures for the side walls and small
 * props for along the floor. Everything is boxes in the stage's own BlockSet, so however much
 * there is, it's drawn in the call the stage has already.
 */

const { SMOOTH, GLOW } = STYLE
export const WHITE = '#fff8f0'

// --- On a side wall ---------------------------------------------------------------------

/**
 * A place on a side wall: `k` which one (-1 west, 1 east), `y` and `z` its middle. `plate` puts a
 * box flat on the wall, `layer` steps off it: a higher one always covers a lower.
 */
export function onWall(set, k, y, z) {
  return {
    set, k, y, z,
    plate(dy, dz, h, w, color, { layer = 0, turn = 0, style = GLOW } = {}) {
      const deep = 0.16 + layer * 0.1
      set.add(k * (HALF_W - deep / 2), y + dy, z + dz, deep, h, w, color, style, 0, turn)
    },
  }
}

/** Eight sides, or near enough round. */
export function round(o, size, color, { dy = 0, dz = 0, layer = 0 } = {}) {
  for (let i = 0; i < 4; i += 1) o.plate(dy, dz, size, size * 0.4143, color, { layer, turn: (i * Math.PI) / 4 })
}

export function flower(o, size, petals, heart = '#ffd23a') {
  for (let i = 0; i < 4; i += 1) o.plate(0, 0, size, size * 0.26, petals, { turn: (i * Math.PI) / 4 })
  round(o, size * 0.36, heart, { layer: 1 })
}

export function star(o, size, color) {
  for (let i = 0; i < 5; i += 1) {
    const a = (i * Math.PI * 2) / 5
    o.plate(Math.cos(a) * size * 0.27, Math.sin(a) * size * 0.27, size * 0.5, size * 0.24, color, { turn: a })
  }
  o.plate(0, 0, size * 0.42, size * 0.42, color, { layer: 1, turn: Math.PI / 4 })
}

export function snowflake(o, size, color = '#ffffff') {
  for (let i = 0; i < 3; i += 1) o.plate(0, 0, size, size * 0.12, color, { turn: (i * Math.PI) / 3 })
  o.plate(0, 0, size * 0.34, size * 0.34, color, { layer: 1, turn: Math.PI / 4 })
}

export function cloud(o, size, color = '#ffffff') {
  o.plate(0, 0, size * 0.34, size * 1.3, color)
  o.plate(size * 0.2, -size * 0.18, size * 0.42, size * 0.5, color, { layer: 1 })
  o.plate(size * 0.14, size * 0.24, size * 0.32, size * 0.42, color, { layer: 1 })
}

export function fish(o, size, color, belly = WHITE) {
  o.plate(0, 0, size * 0.55, size * 0.8, color)
  o.plate(0, size * 0.5, size * 0.4, size * 0.4, color, { turn: Math.PI / 4 })
  o.plate(-size * 0.14, -size * 0.04, size * 0.2, size * 0.5, belly, { layer: 1 })
  o.plate(size * 0.1, -size * 0.24, size * 0.14, size * 0.14, '#1b2040', { layer: 2 })
}

export function butterfly(o, size, color) {
  for (const s of [-1, 1]) {
    o.plate(size * 0.16, s * size * 0.3, size * 0.5, size * 0.44, color, { turn: s * 0.35 })
    o.plate(-size * 0.24, s * size * 0.22, size * 0.32, size * 0.3, WHITE, { layer: 0.5, turn: -s * 0.35 })
  }
  o.plate(0, 0, size * 0.8, size * 0.12, '#3a2a4a', { layer: 1 })
}

export function planet(o, size, color, ring) {
  round(o, size, color)
  if (ring) o.plate(0, 0, size * 0.14, size * 1.7, ring, { layer: 1, turn: 0.35 })
  else o.plate(size * 0.16, size * 0.14, size * 0.2, size * 0.2, WHITE, { layer: 1, turn: 0.5 })
}

export function rocket(o, size) {
  o.plate(0, 0, size, size * 0.36, WHITE)
  o.plate(size * 0.5, 0, size * 0.26, size * 0.26, '#ff4d5e', { layer: 1, turn: Math.PI / 4 })
  for (const s of [-1, 1]) o.plate(-size * 0.36, s * size * 0.24, size * 0.34, size * 0.16, '#ff4d5e', { layer: 0.5 })
  o.plate(size * 0.14, 0, size * 0.2, size * 0.2, '#2fb8ff', { layer: 1 })
  o.plate(-size * 0.62, 0, size * 0.26, size * 0.2, '#ffb52e', { layer: -0.5 })
}

export function balloon(o, size, color) {
  o.plate(-size * 0.95, 0, size * 0.95, size * 0.05, WHITE, { layer: -0.5 })
  round(o, size, color)
  o.plate(size * 0.2, -size * 0.2, size * 0.22, size * 0.14, WHITE, { layer: 1 })
}

export function airship(o, size, color) {
  round(o, size, color)
  o.plate(0, 0, size * 0.96, size * 0.3, WHITE, { layer: 1 })
  for (const s of [-1, 1]) o.plate(-size * 0.66, s * size * 0.15, size * 0.4, size * 0.04, '#8a5a2a', { layer: -0.5 })
  o.plate(-size * 0.92, 0, size * 0.26, size * 0.4, '#b5763a', { layer: 0.5 })
}

export function gear(o, size, color, hole) {
  for (let i = 0; i < 4; i += 1) o.plate(0, 0, size * 1.16, size * 0.22, color, { turn: (i * Math.PI) / 4 })
  round(o, size * 0.84, color, { layer: 1 })
  round(o, size * 0.34, hole, { layer: 2 })
}

export function cone(o, size, scoops) {
  o.plate(-size * 0.3, 0, size * 0.36, size * 0.36, '#e8a34e', { turn: Math.PI / 4 })
  scoops.forEach((color, i) => round(o, size * (0.56 - i * 0.08), color, { dy: size * (0.06 + i * 0.32), layer: 1 + i }))
}

export function gem(o, size, color, shine = WHITE) {
  o.plate(0, 0, size * 0.72, size * 0.72, color, { turn: Math.PI / 4 })
  o.plate(size * 0.1, -size * 0.1, size * 0.24, size * 0.24, shine, { layer: 1, turn: Math.PI / 4 })
}

export function lantern(o, size, color) {
  o.plate(size * 0.85, 0, size * 0.7, size * 0.05, '#5a3a2a')
  o.plate(0, 0, size, size * 0.72, color)
  for (const s of [-1, 1]) o.plate(s * size * 0.5, 0, size * 0.14, size * 0.5, '#ffd23a', { layer: 1 })
  o.plate(-size * 0.75, 0, size * 0.4, size * 0.1, '#ffd23a')
}

export function screen(o, size, color) {
  o.plate(0, 0, size * 0.7, size, '#262c44', { style: SMOOTH })
  o.plate(0, 0, size * 0.54, size * 0.84, color, { layer: 1 })
  for (let i = 0; i < 3; i += 1) o.plate(size * (0.14 - i * 0.14), size * (i - 1) * 0.08, size * 0.05, size * 0.5, WHITE, { layer: 2 })
}

export function robot(o, size, color) {
  o.plate(0, 0, size * 0.72, size, color, { style: SMOOTH })
  for (const s of [-1, 1]) o.plate(size * 0.1, s * size * 0.22, size * 0.2, size * 0.2, '#6bfff0', { layer: 1 })
  o.plate(-size * 0.2, 0, size * 0.08, size * 0.5, '#ffffff', { layer: 1 })
  o.plate(size * 0.5, 0, size * 0.3, size * 0.06, WHITE, { layer: -0.5 })
  o.plate(size * 0.68, 0, size * 0.16, size * 0.16, '#ff5468')
}

export function banner(o, size, color, badge = '#ffd23a') {
  o.plate(size * 0.92, 0, size * 0.1, size * 0.9, '#ffd23a', { layer: 1 })
  o.plate(0, 0, size * 1.8, size * 0.74, color, { style: SMOOTH })
  o.plate(-size * 0.9, 0, size * 0.52, size * 0.52, color, { style: SMOOTH, turn: Math.PI / 4 })
  o.plate(size * 0.15, 0, size * 0.36, size * 0.36, badge, { layer: 1, turn: Math.PI / 4 })
}

export function torch(o, size) {
  o.plate(-size * 0.4, 0, size * 0.8, size * 0.18, '#7a4a22', { layer: 1 })
  o.plate(size * 0.16, 0, size * 0.44, size * 0.44, '#ff8a1f', { layer: 2, turn: Math.PI / 4 })
  o.plate(size * 0.12, 0, size * 0.24, size * 0.24, '#ffe45c', { layer: 3, turn: Math.PI / 4 })
}

/** A pyramid in steps, on the wall. */
export function pyramid(o, size, color) {
  for (let i = 0; i < 4; i += 1) o.plate(size * (i * 0.2 - 0.3), 0, size * 0.2, size * (1.2 - i * 0.3), color, { layer: i % 2, style: SMOOTH })
}

/** A pipe from `down` below to `up` above, with collars. */
export function pipe(o, down, up, color, collar) {
  o.plate((up - down) / 2, 0, up + down, 0.7, color, { layer: 2, style: SMOOTH })
  for (let y = -down + 2; y < up; y += 6) o.plate(y, 0, 0.6, 1.1, collar, { layer: 3, style: SMOOTH })
}

// --- Along a side wall --------------------------------------------------------------------

/** Something hanging over the top edge of a side wall, in tongues of all lengths: icing, snow, leaves, lava. */
export function fringe(set, k, top, from, to, long, color, { step = 2.4, share = 0.6, tips } = {}) {
  const n = Math.max(2, Math.round(Math.abs(to - from) / step))
  const wide = (to - from) / n
  const x = k * (HALF_W - 0.1)
  set.add(x, top - long * 0.14, (from + to) / 2, 0.2, long * 0.28, Math.abs(to - from), color, GLOW)
  for (let i = 0; i < n; i += 1) {
    const drop = long * (0.42 + 0.58 * (((i * 7 + 3) % 5) / 4))
    const z = from + wide * (i + 0.5)
    set.add(k * (HALF_W - 0.12), top - drop / 2, z, 0.24, drop, Math.abs(wide) * share, color, GLOW)
    if (tips && i % 2) set.add(k * (HALF_W - 0.17), top - drop, z, 0.34, 0.8, 0.8, tips, GLOW, 0, Math.PI / 4)
  }
}

/** Lumps along the foot of a side wall: snow, foam, bushes, rocks. */
export function lumps(set, k, y, from, to, size, colors, step = 2.3) {
  for (let i = 0, z = from - step / 2; z > to + step / 3; i += 1, z -= step) {
    const big = size * (1 + ((i * 3) % 4) * 0.28)
    set.addOn(k * (HALF_W - big * 0.35), y, z, big * 1.1, big * 0.6, big * 1.45, colors[i % colors.length], SMOOTH)
  }
}

/** A low fence along the foot of a side wall. */
export function fence(set, k, y, from, to, color) {
  const x = k * (HALF_W - 0.5)
  const n = Math.max(2, Math.round((from - to) / 1.5))
  for (const h of [0.5, 1.1]) set.add(x, y + h, (from + to) / 2, 0.14, 0.22, from - to, color, SMOOTH)
  for (let i = 0; i <= n; i += 1) set.addOn(x - k * 0.14, y, from + ((to - from) * i) / n, 0.16, 1.66, 0.42, color, SMOOTH)
}

// --- On the floor -------------------------------------------------------------------------

export function pine(set, x, y, z, tall, snow) {
  set.addOn(x, y, z, 0.6, tall * 0.25, 0.6, '#7a4a22', SMOOTH)
  for (let i = 0; i < 3; i += 1) {
    const w = tall * (0.46 - i * 0.13)
    set.addOn(x, y + tall * (0.2 + i * 0.25), z, w, tall * 0.2, w, '#1f9d6b', SMOOTH)
    if (snow) set.addOn(x, y + tall * (0.4 + i * 0.25), z, w * 0.86, tall * 0.05, w * 0.86, WHITE, SMOOTH)
  }
}

export function tree(set, x, y, z, tall, leaves, light) {
  set.addOn(x, y, z, 0.7, tall * 0.6, 0.7, '#8a4d2c', SMOOTH)
  set.addOn(x, y + tall * 0.48, z, tall * 0.5, tall * 0.34, tall * 0.5, leaves, SMOOTH)
  set.addOn(x, y + tall * 0.78, z, tall * 0.32, tall * 0.2, tall * 0.32, light, SMOOTH)
  set.addOn(x, y + tall * 0.4, z + tall * 0.2, tall * 0.26, tall * 0.2, tall * 0.26, light, SMOOTH)
}

export function palm(set, x, y, z, tall) {
  const lean = -Math.sign(x)
  for (let i = 0; i < 4; i += 1) set.addOn(x + lean * i * 0.16, y + (tall * i) / 4, z, 0.62 - i * 0.05, tall / 4 + 0.04, 0.62 - i * 0.05, i % 2 ? '#b98244' : '#a06d35', SMOOTH)
  const cx = x + lean * 0.5
  for (let i = 0; i < 4; i += 1) set.add(cx, y + tall + 0.1 + i * 0.03, z, tall * 0.95, 0.16, 0.7, i % 2 ? '#2fbf5a' : '#45db62', SMOOTH, (i * Math.PI) / 4)
  for (const s of [-1, 1]) set.add(cx + s * 0.3, y + tall - 0.3, z + 0.3, 0.45, 0.45, 0.45, '#7a4a22', SMOOTH)
}

export function cactus(set, x, y, z, tall) {
  set.addOn(x, y, z, 0.9, tall, 0.9, '#3fae5a', SMOOTH)
  for (const s of [-1, 1]) {
    const h = tall * (s < 0 ? 0.4 : 0.55)
    set.addOn(x, y + h, z + s * 0.8, 0.52, 0.6, 0.9, '#3fae5a', SMOOTH)
    set.addOn(x, y + h, z + s * 1.3, 0.62, tall * 0.32, 0.62, '#4cc267', SMOOTH)
  }
  set.addOn(x, y + tall, z, 0.5, 0.35, 0.5, '#ff6fae', GLOW)
}

export function mushroom(set, x, y, z, size, color) {
  set.addOn(x, y, z, size * 0.36, size * 0.7, size * 0.36, WHITE, SMOOTH)
  set.addOn(x, y + size * 0.62, z, size, size * 0.3, size, color, SMOOTH)
  set.addOn(x, y + size * 0.92, z, size * 0.66, size * 0.18, size * 0.66, color, SMOOTH)
  for (const [dx, dz] of [[0.28, 0.42], [-0.26, 0.46], [0, 0.43]]) set.add(x + size * dx, y + size * 0.78, z + size * (dz + 0.08), size * 0.16, size * 0.16, size * 0.06, WHITE, GLOW)
}

export function crystal(set, x, y, z, tall, color, light) {
  set.add(x, y + tall * 0.44, z, tall * 0.24, tall, tall * 0.24, color, GLOW, 0.6, 0.1, 0.08)
  set.add(x + tall * 0.2, y + tall * 0.26, z + tall * 0.14, tall * 0.16, tall * 0.62, tall * 0.16, light, GLOW, 0.2, 0.25, -0.3)
  set.add(x - tall * 0.2, y + tall * 0.2, z + tall * 0.1, tall * 0.14, tall * 0.5, tall * 0.14, light, GLOW, 0.9, 0.2, 0.35)
}

export function crate(set, x, y, z, size, color, band, turn = 0) {
  set.addOn(x, y, z, size, size, size, color, SMOOTH, turn)
  set.addOn(x, y + size * 0.4, z, size + 0.1, size * 0.2, size + 0.1, band, SMOOTH, turn)
}

export function gift(set, x, y, z, size, color, ribbon) {
  set.addOn(x, y, z, size, size * 0.8, size, color, SMOOTH)
  set.addOn(x, y + size * 0.8, z, size * 1.12, size * 0.2, size * 1.12, color, GLOW)
  set.addOn(x, y, z, size * 0.24, size * 1.03, size * 1.16, ribbon, SMOOTH)
  for (const s of [-1, 1]) set.add(x + s * size * 0.2, y + size * 1.12, z, size * 0.34, size * 0.2, size * 0.2, ribbon, SMOOTH, 0, 0, s * 0.5)
}

export function barrel(set, x, y, z, size, color, band) {
  set.addOn(x, y, z, size * 0.8, size, size * 0.8, color, SMOOTH)
  set.addOn(x, y, z, size * 0.79, size * 0.99, size * 0.79, color, SMOOTH, Math.PI / 4)
  for (const h of [0.16, 0.7]) set.addOn(x, y + size * h, z, size * 0.9, size * 0.12, size * 0.9, band, SMOOTH)
}

export function snowman(set, x, y, z, size) {
  set.addOn(x, y, z, size, size * 0.8, size, WHITE, SMOOTH)
  set.addOn(x, y + size * 0.8, z, size * 0.7, size * 0.6, size * 0.7, WHITE, SMOOTH)
  set.addOn(x, y + size * 1.4, z, size * 0.8, size * 0.08, size * 0.8, '#2b2f45', SMOOTH)
  set.addOn(x, y + size * 1.48, z, size * 0.5, size * 0.36, size * 0.5, '#2b2f45', SMOOTH)
  set.add(x, y + size * 1.1, z + size * 0.46, size * 0.1, size * 0.1, size * 0.3, '#ff8a2a', GLOW)
  for (const s of [-1, 1]) set.add(x + s * size * 0.17, y + size * 1.24, z + size * 0.36, size * 0.1, size * 0.1, size * 0.06, '#2b2f45', SMOOTH)
  set.addOn(x, y + size * 0.76, z, size * 0.78, size * 0.12, size * 0.78, '#ff4d5e', SMOOTH)
}

export function lamp(set, x, y, z, tall, color, post = '#3a4060') {
  set.addOn(x, y, z, 0.3, tall, 0.3, post, SMOOTH)
  set.addOn(x, y + tall, z, 1, 1, 1, color, GLOW)
  set.addOn(x, y + tall + 1, z, 1.25, 0.2, 1.25, post, SMOOTH)
}

export function rock(set, x, y, z, size, color, light) {
  set.addOn(x, y, z, size * 1.2, size * 0.6, size, color, SMOOTH, 0.4)
  set.addOn(x, y + size * 0.4, z, size * 0.7, size * 0.45, size * 0.7, light, SMOOTH, 0.9)
}
