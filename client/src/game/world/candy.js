import { HALF_W, TRAVERSE } from '@shared/world'

import { STYLE } from '../materials'

/**
 * Stage 7's candy land: lollipops and gumdrops in a river of strawberry goo, icing running
 * down the walls. All of it boxes in the stage's own BlockSet, so not one draw call more.
 */

const CREAM = '#fff6fb'
const PINK = '#ff62b0'
const STICK = '#fff0dc'
const FLAVOURS = ['#ff5a8c', '#35c9f5', '#ffc83a', '#8fe04a', '#b06bff']
const { SMOOTH, GLOW } = STYLE

/** A slab with eight sides facing south: four bars across each other. */
function disc(set, x, y, z, size, depth, color) {
  for (let i = 0; i < 4; i += 1) set.add(x, y, z, size, size * 0.4143, depth, color, GLOW, 0, 0, (i * Math.PI) / 4)
}

function lollipop(set, x, y, z, tall, size, color) {
  set.addOn(x, y, z, 0.35, tall, 0.35, STICK, SMOOTH)
  disc(set, x, y + tall, z, size, 0.5, color)
  disc(set, x, y + tall, z, size * 0.7, 0.62, CREAM)
  disc(set, x, y + tall, z, size * 0.42, 0.74, color)
}

/** Three slabs, smaller and smaller, and a grain of sugar on top. */
function gumdrop(set, x, y, z, size, color) {
  set.addOn(x, y, z, size, size * 0.42, size, color, SMOOTH)
  set.addOn(x, y + size * 0.42, z, size * 0.78, size * 0.3, size * 0.78, color, SMOOTH)
  set.addOn(x, y + size * 0.72, z, size * 0.46, size * 0.16, size * 0.46, CREAM, SMOOTH)
}

/** A striped cane, its hook towards the middle. */
function cane(set, x, y, z, tall) {
  const parts = Math.round(tall / 0.8)
  for (let i = 0; i < parts; i += 1) set.addOn(x, y + i * 0.8, z, 0.62, 0.8, 0.62, i % 2 ? CREAM : '#ff3f6e', SMOOTH)
  const way = -Math.sign(x)
  const top = y + parts * 0.8
  set.addOn(x + way * 0.35, top, z, 1.32, 0.62, 0.62, parts % 2 ? CREAM : '#ff3f6e', SMOOTH)
  set.addOn(x + way * 1.32, top, z, 0.62, 0.62, 0.62, parts % 2 ? '#ff3f6e' : CREAM, SMOOTH)
  set.addOn(x + way * 1.32, top - 0.7, z, 0.62, 0.7, 0.62, parts % 2 ? CREAM : '#ff3f6e', SMOOTH)
}

/** Icing over an edge along z at height `y`, on a face looking `way` (-1 west, 1 east): drips of all lengths. */
function drips(set, x, way, y, from, to, longest, color) {
  set.add(x + way * 0.1, y - longest * 0.15, (from + to) / 2, 0.2, longest * 0.3, Math.abs(to - from), color, GLOW)
  const n = Math.round(Math.abs(to - from) / 2.4)
  const step = (to - from) / n
  for (let i = 0; i < n; i += 1) {
    const long = longest * (0.42 + 0.58 * (((i * 7 + 3) % 5) / 4))
    set.add(x + way * 0.12, y - long / 2, from + step * (i + 0.5), 0.24, long, Math.abs(step) * 0.6, color, GLOW)
  }
}

/** What `traverse` stages are made of; their side walls end at height `sideTop`. */
export function candyLand(set, s, sideTop) {
  const { floor, pit, rest, drop, land, wallX, wallFrom, wallTop } = TRAVERSE
  const { y0, z0, z1 } = s
  const goo = y0 - drop
  const p1 = z0 - floor
  const r0 = p1 - pit
  const r1 = r0 - rest
  const end = z1 + land
  const W = HALF_W

  // The blocks you stand on are cake: sponge and jam under the grass, seen from the south.
  for (const [z, deep] of [[r0 - rest / 2, rest], [z1 + land / 2, land]]) {
    set.addOn(0, goo, z + 0.05, W * 2, 0.5, deep, '#ffd9a0', SMOOTH)
    set.addOn(0, goo + 0.5, z + 0.1, W * 2, 0.35, deep, PINK, SMOOTH)
  }

  // The wall you climb along: pink icing on top, running down both its sides.
  const w0 = z0 - wallFrom
  const w1 = z1 + 1.5
  set.addOn(wallX + 0.75, y0 + wallTop, (w0 + w1) / 2, 2, 0.55, w0 - w1 + 0.4, PINK, GLOW)
  drips(set, wallX, -1, y0 + wallTop + 0.1, w0, w1, 1.9, PINK)
  for (const k of [-1, 0, 1]) set.add(wallX + 0.75 + k * 0.5, y0 + wallTop - 0.5 - (k ? 0.25 : 0), w0 + 0.1, 0.4, 1.1 + (k ? 0.5 : 0), 0.2, PINK, GLOW)

  // Icing from the tops of the side walls.
  for (const k of [-1, 1]) drips(set, k * W, -k, sideTop, z0, z1, 3.4, CREAM)

  // Foam where the goo meets the walls.
  for (const [from, to] of [[p1, r0], [r1, end]]) {
    for (let i = 0, z = from - 1.2; z > to + 0.8; i += 1, z -= 2.3) {
      const big = 1 + ((i * 3) % 4) * 0.28
      for (const k of [-1, 1]) set.addOn(k * (W - big * 0.4), goo, z - (k > 0 ? 0.9 : 0), big * 1.3, big * 0.55, big * 1.5, i % 3 ? CREAM : '#ffc4e4', GLOW)
    }
  }

  // West of the way, where nothing hides you; behind the wall only what looks over it.
  const color = (i) => FLAVOURS[i % FLAVOURS.length]
  ;[[-13.2, 6, 5.2, 3], [-8.6, 14, 3.6, 2.3], [-13.4, 23, 6, 3.4], [-12.4, 45, 5.4, 3.1], [-8.2, 52, 3.4, 2.2]].forEach(([x, dz, tall, size], i) => lollipop(set, x, goo, p1 - dz, tall, size, color(i)))
  ;[[12.6, 9, 9.5, 3.2], [12.8, 22, 11, 3.6], [12.6, 47, 10, 3.4]].forEach(([x, dz, tall, size], i) => lollipop(set, x, goo, p1 - dz, tall, size, color(i + 2)))
  ;[[-4.2, 9, 2.3], [-10.2, 19, 2.8], [-3, 25, 2], [-4.6, 43, 2.5], [-12.6, 51, 2.2], [12.4, 15, 2.5], [12.2, 53, 2.5]].forEach(([x, dz, size], i) => gumdrop(set, x, goo, p1 - dz, size, color(i + 1)))

  // A cane either side where the grass ends, and at the end of the way.
  for (const k of [-1, 1]) {
    cane(set, k * (W - 1.1), y0, p1 + 0.8, 5.6)
    cane(set, k * (W - 1.1), y0, r0 - 0.8, 4)
    cane(set, k * (W - 1.1), y0, end - 0.8, 5.6)
  }

  // A board of its own for the title, or the next stage's shows between its letters.
  const { x, y, z } = s.title
  set.add(x, y, z - 0.6, 13.6, 6, 0.5, PINK, SMOOTH)
  set.add(x, y, z - 0.45, 12.9, 5.3, 0.5, '#7a3fd0', SMOOTH)
  for (const k of [-1, 1]) set.addOn(x + k * 5.2, goo, z - 0.7, 0.6, y - 3 - goo, 0.4, CREAM, SMOOTH)
}
