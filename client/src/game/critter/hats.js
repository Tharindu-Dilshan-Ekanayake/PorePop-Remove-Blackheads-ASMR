import { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, Mesh, MeshLambertMaterial, SphereGeometry, TorusGeometry } from 'three'

import { FIRST } from './creatures'
import { Builder } from './bodies'

/**
 * The funny hats (balance.js HATS). Each is one small mesh with its colours in its corners,
 * standing on y = 0 where the top of the head is and facing +Z. Everybody wearing the same
 * one shares the mesh, and all of them share one material: a hat costs one draw call and a
 * few hundred triangles.
 */

/** Bigger than life: they have to be read from across the lobby. */
const SIZE = 1.2

const GOLD = '#ffcf33'
const GOLD_DARK = '#e0a11c'
const WHITE = '#fbf9f2'
const BLACK = '#23232b'
const HALF = Math.PI / 2

/** Two black eyes at `x` either side, looking along +Z. */
function eyes(b, x, y, z, size) {
  const ball = new SphereGeometry(1, 6, 4)
  for (const side of [-1, 1]) b.at(ball, [side * x, y, z], size, BLACK)
  ball.dispose()
}

const MODELS = {
  /** Lying across the head like a smile the wrong way up, half peeled. */
  banana(b) {
    const inside = new TorusGeometry(0.46, 0.115, 6, 9, Math.PI * 0.92)
    b.at(inside, [0, -0.02, 0], [1, 1, 1.15], '#ffe14a', undefined, [0, 0, Math.PI * 0.04])
    const tip = new CylinderGeometry(0.045, 0.1, 0.16, 6)
    b.at(tip, [0.5, -0.03, 0], 1, '#7a5a20', undefined, [0, 0, Math.PI])
    b.at(tip, [-0.5, -0.03, 0], 1, '#8fae2e', undefined, [0, 0, Math.PI])
    // The peel, flopping down in front and behind.
    const flap = new BoxGeometry(0.2, 0.03, 0.42)
    for (const side of [-1, 1]) {
      b.at(flap, [0.14 * side, 0.36, 0.22 * side], 1, '#ffd21f', undefined, [0.75 * side, 0.4, 0])
      b.at(flap, [-0.16 * side, 0.36, 0.2 * side], 1, '#fff0a0', undefined, [0.85 * side, -0.5, 0])
    }
    return [inside, tip, flap]
  },

  /** On its side, its end hanging down behind like a long white plait. */
  roll(b) {
    const roll = new CylinderGeometry(0.27, 0.27, 0.56, 12)
    b.at(roll, [0, 0.26, 0], 1, WHITE, undefined, [0, 0, HALF])
    const core = new CylinderGeometry(0.1, 0.1, 0.575, 8)
    b.at(core, [0, 0.26, 0], 1, '#b98a55', undefined, [0, 0, HALF])
    const sheet = new BoxGeometry(0.52, 0.5, 0.025)
    b.at(sheet, [0, 0.13, -0.36], [1, 0.75, 1], WHITE, undefined, [0.75, 0, 0])
    b.at(sheet, [0.01, -0.23, -0.51], 1, '#f1eee4', undefined, [0.06, 0, 0.03])
    b.at(sheet, [0.04, -0.64, -0.58], [1, 0.72, 1], '#e4e0d2', undefined, [0.35, 0, 0.12])
    return [roll, core, sheet]
  },

  /** Stuck fast, at an angle. */
  plunger(b) {
    const cup = new SphereGeometry(0.34, 10, 4, 0, Math.PI * 2, 0, HALF)
    b.at(cup, [0, 0.02, 0], [1, 0.95, 1], '#d8322f')
    const rim = new CylinderGeometry(0.36, 0.38, 0.09, 10)
    b.at(rim, [0, 0.02, 0], 1, '#a81f22')
    const stick = new CylinderGeometry(0.05, 0.05, 0.85, 6)
    b.at(stick, [0.09, 0.7, 0], 1, '#d9a25a', undefined, [0, 0, -0.2])
    const knob = new SphereGeometry(0.08, 6, 4)
    b.at(knob, [0.175, 1.12, 0], 1, '#b97f3a')
    return [cup, rim, stick, knob]
  },

  duck(b) {
    const ball = new SphereGeometry(1, 10, 6)
    b.at(ball, [0, 0.22, -0.04], [0.33, 0.25, 0.42], '#ffdf2e')
    b.at(ball, [0, 0.58, 0.18], [0.23, 0.23, 0.22], '#ffdf2e')
    const beak = new BoxGeometry(0.24, 0.05, 0.18)
    b.at(beak, [0, 0.57, 0.44], 1, '#ff8a1c', undefined, [0.12, 0, 0])
    b.at(beak, [0, 0.52, 0.41], [0.8, 0.8, 0.8], '#e86f0c')
    const wing = new SphereGeometry(1, 6, 4)
    for (const side of [-1, 1]) b.at(wing, [side * 0.32, 0.25, -0.08], [0.07, 0.14, 0.22], '#f5bf12')
    const tail = new ConeGeometry(0.12, 0.24, 5)
    b.at(tail, [0, 0.36, -0.42], 1, '#ffdf2e', undefined, [-0.7, 0, 0])
    eyes(b, 0.12, 0.65, 0.35, 0.045)
    return [ball, beak, wing, tail]
  },

  /** Sitting on you, sure of itself. */
  chicken(b) {
    const ball = new SphereGeometry(1, 9, 6)
    b.at(ball, [0, 0.26, -0.05], [0.38, 0.29, 0.46], WHITE)
    b.at(ball, [0, 0.64, 0.22], [0.19, 0.26, 0.19], WHITE)
    const small = new SphereGeometry(1, 6, 4)
    for (const [z, y, r] of [[0.32, 0.92, 0.07], [0.22, 0.95, 0.085], [0.12, 0.92, 0.07]]) b.at(small, [0, y, z], [0.05, r, r], '#e5262f')
    b.at(small, [0, 0.54, 0.42], [0.05, 0.09, 0.05], '#e5262f')
    for (const side of [-1, 1]) b.at(small, [side * 0.36, 0.3, -0.08], [0.07, 0.17, 0.27], '#e6dfcc')
    const cone = new ConeGeometry(0.08, 0.2, 5)
    b.at(cone, [0, 0.65, 0.48], 1, '#ffa51f', undefined, [HALF, 0, 0])
    const tail = new BoxGeometry(0.07, 0.34, 0.16)
    for (const [x, turn] of [[-0.1, 0.35], [0, 0], [0.1, -0.35]]) b.at(tail, [x, 0.55, -0.45], 1, x ? '#e6dfcc' : WHITE, undefined, [-0.45, 0, turn])
    eyes(b, 0.13, 0.72, 0.36, 0.04)
    return [ball, small, cone, tail]
  },

  cone(b) {
    const base = new BoxGeometry(0.82, 0.07, 0.82)
    b.at(base, [0, 0.03, 0], 1, '#e65412')
    // In rings, so the white band is part of it and nothing lies on anything.
    const rings = [[0.3, 0.235, 0.24, '#ff6a1c'], [0.235, 0.175, 0.22, WHITE], [0.175, 0.115, 0.22, '#ff6a1c'], [0.115, 0.075, 0.15, WHITE], [0.075, 0.04, 0.13, '#ff6a1c']]
    const made = [base]
    let y = 0.06
    for (const [low, high, tall, color] of rings) {
      const ring = new CylinderGeometry(high, low, tall, 10, 1, true)
      b.at(ring, [0, y + tall / 2, 0], 1, color)
      made.push(ring)
      y += tall
    }
    const top = new CircleGeometry(0.04, 10)
    b.at(top, [0, y, 0], 1, '#c9440a', undefined, [-HALF, 0, 0])
    return [...made, top]
  },

  burger(b) {
    const slab = new CylinderGeometry(1, 1, 1, 12)
    b.at(slab, [0, 0.07, 0], [0.42, 0.14, 0.42], '#e0a04a')
    b.at(slab, [0, 0.19, 0], [0.45, 0.11, 0.45], '#6e3a1c')
    const cheese = new BoxGeometry(0.72, 0.035, 0.72)
    b.at(cheese, [0, 0.262, 0], 1, '#ffc928', undefined, [0, 0.5, 0])
    b.at(slab, [0, 0.31, 0], [0.48, 0.06, 0.48], '#6fc23a')
    b.at(slab, [0, 0.365, 0], [0.41, 0.05, 0.41], '#e23b2e')
    const bun = new SphereGeometry(0.43, 12, 4, 0, Math.PI * 2, 0, HALF)
    b.at(bun, [0, 0.39, 0], [1, 0.72, 1], '#e8a94e')
    const seed = new BoxGeometry(0.05, 0.03, 0.075)
    for (const [turn, lean] of [[0.3, 0.45], [1.5, 0.7], [2.7, 0.4], [3.9, 0.75], [5.1, 0.5], [5.9, 0.85], [0, 0.05]]) {
      const out = Math.sin(lean) * 0.43
      b.at(seed, [Math.sin(turn) * out, 0.395 + Math.cos(lean) * 0.31, Math.cos(turn) * out], 1, '#fff3cf', undefined, [lean * 0.7, turn, 0])
    }
    return [slab, cheese, bun, seed]
  },

  /** For royalty. The lid is up. */
  toilet(b) {
    const foot = new CylinderGeometry(0.2, 0.26, 0.24, 10)
    b.at(foot, [0, 0.12, 0.02], 1, GOLD_DARK)
    const bowl = new CylinderGeometry(0.36, 0.2, 0.24, 12)
    b.at(bowl, [0, 0.35, 0.08], [1, 1, 1.15], GOLD)
    const seat = new TorusGeometry(0.29, 0.07, 5, 12)
    b.at(seat, [0, 0.49, 0.08], [1, 1.15, 0.7], '#fff0a0', undefined, [HALF, 0, 0])
    const water = new CircleGeometry(0.27, 10)
    b.at(water, [0, 0.482, 0.08], [1, 1.15, 1], '#4fc3ff', undefined, [-HALF, 0, 0])
    const tank = new BoxGeometry(0.66, 0.42, 0.2)
    b.at(tank, [0, 0.68, -0.4], 1, GOLD)
    const lid = new BoxGeometry(0.74, 0.07, 0.26)
    b.at(lid, [0, 0.925, -0.4], 1, '#fff0a0')
    const cover = new CylinderGeometry(0.33, 0.33, 0.05, 12)
    b.at(cover, [0, 0.8, -0.255], [1, 1, 1.05], GOLD_DARK, undefined, [HALF - 0.12, 0, 0])
    const jewel = new SphereGeometry(0.06, 5, 3)
    b.at(jewel, [0, 0.99, -0.4], 1, '#ff3d6e')
    return [foot, bowl, seat, water, tank, lid, cover, jewel]
  },
}

/** Hats in use: id -> { geometry, users }. Made for the first who wears one, gone with the last. */
const inUse = new Map()
let material = null

/** Hat `id` as a mesh of its own (the geometry and the material are everybody's). */
export function takeHat(id) {
  let entry = inUse.get(id)
  if (!entry) {
    const b = new Builder()
    for (const source of MODELS[id](b)) source.dispose()
    const geometry = b.build()
    geometry.deleteAttribute('aPart')
    geometry.scale(SIZE, SIZE, SIZE)
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    entry = { geometry, users: 0 }
    inUse.set(id, entry)
  }
  entry.users += 1
  // The same kind of material as the bodies on the shelves: its shader is there already.
  material ??= new MeshLambertMaterial({ vertexColors: true })
  const mesh = new Mesh(entry.geometry, material)
  mesh.name = id
  mesh.renderOrder = FIRST
  return mesh
}

export function dropHat(mesh) {
  const entry = inUse.get(mesh.name)
  entry.users -= 1
  if (entry.users > 0) return
  entry.geometry.dispose()
  inUse.delete(mesh.name)
  if (inUse.size > 0) return
  material.dispose()
  material = null
}
