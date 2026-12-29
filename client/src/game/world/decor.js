import { bandDepths } from '@shared/bands'
import { HALF_W } from '@shared/world'

import { STYLE } from '../materials'
import { candyLand } from './candy'
import * as toys from './toys'

/**
 * What every stage is about: a garden, a beach, a jungle... on up to a castle at night. `lip`
 * is what grows along the tops of its side walls, `draw(set, s, top)` puts the rest there
 * (toys.js); the side walls end at height `top`. Pictures go on the side walls only: what you
 * climb stays plain, or nobody could tell the white parts.
 */

const { SMOOTH, GLOW } = STYLE
const W = HALF_W
const SIDES = [-1, 1]

/** Where the floor ends: at the front of the lowest wall. */
const wallAt = (s) => s.z1 + (s.bands ? bandDepths(s.bands)[0] : { podium: 6, ledge: 5, strip: 2.4 }[s.build] ?? 0) + 0.5

/**
 * Hangs pictures all over both side walls, about `apart` metres from each other: `draw(o, i)`
 * gets each place (see onWall) and its number.
 */
function pictures(set, s, top, apart, draw) {
  const deep = s.z0 - s.z1
  const cols = Math.max(1, Math.min(6, Math.round(deep / apart)))
  const high = top - s.y0 - 5
  const rows = Math.max(1, Math.min(9, Math.round(high / apart)))
  let i = 0
  for (const k of SIDES) {
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        // Off the grid, the same way every time.
        const jy = (((i * 7) % 5) / 4 - 0.5) * 0.45
        const jz = (((i * 5 + 2) % 7) / 6 - 0.5) * 0.4
        draw(toys.onWall(set, k, s.y0 + 3 + (high * (r + 0.5 + jy)) / rows, s.z0 - (deep * (c + 0.5 + jz)) / cols), i)
        i += 1
      }
    }
  }
}

const pick = (list, i) => list[i % list.length]
const eachSide = (draw) => SIDES.forEach(draw)
/** `share` of the way from the pads to the wall, for props by the east side: the hint board stands on the west. */
const east = (s, share) => s.z0 - 12.5 + (wallAt(s) + 1.5 - (s.z0 - 12.5)) * share

const GARDEN = ['#ff6f91', '#ffd23a', '#ffffff', '#c58bff']

const THEMES = [
  // 1: a garden.
  {
    draw(set, s, top) {
      eachSide((k) => {
        toys.fringe(set, k, top, s.z0, s.z1, 3, '#43d63a', { tips: k < 0 ? '#ff6f91' : '#ffd23a' })
        toys.fence(set, k, s.y0, s.z0 - 0.4, s.z1 + 0.4, '#fffaf0')
      })
      pictures(set, s, top, 6, (o, i) => toys.flower(o, 2.6, pick(GARDEN, i), i % 4 === 1 ? '#ff8a2a' : '#ffd23a'))
      toys.mushroom(set, W - 2, s.y0, s.z0 - 4, 1.7, '#ff4d5e')
    },
  },
  // 2: a pond.
  {
    draw(set, s, top) {
      eachSide((k) => {
        toys.fringe(set, k, top, s.z0, s.z1, 4, '#54d84a', { tips: '#ffffff' })
        for (let i = 0; i < 4; i += 1) {
          // Reeds by the wall, lilies on the water.
          const z = s.z0 - 14.4 - i * 2.4
          set.addOn(k * (W - 0.5), s.y0, z, 0.16, 2.6 + (i % 2), 0.16, '#3fa845', SMOOTH)
          set.addOn(k * (W - 0.5), s.y0 + 2.3 + (i % 2), z, 0.36, 0.9, 0.36, '#8a5a2a', SMOOTH)
          set.addOn(k * (W - 1.4), s.y0 + 0.05, z - 1.1, 1.3, 0.12, 1.3, '#3ccf5a', SMOOTH, i)
          if (i % 2) set.addOn(k * (W - 1.4), s.y0 + 0.17, z - 1.1, 0.5, 0.4, 0.5, '#ff8ecb', GLOW, i)
        }
      })
      pictures(set, s, top, 8.5, (o, i) => (i % 2 ? toys.flower(o, 2.8, '#ffffff') : toys.butterfly(o, 2.8, pick(['#ff7fc2', '#35c9f5', '#ffa53a'], i >> 1))))
    },
  },
  // 3: the beach.
  {
    lip: '#fff3c4',
    draw(set, s, top) {
      eachSide((k) => toys.fringe(set, k, top, s.z0, s.z1, 3, '#e9fbff'))
      pictures(set, s, top, 8.5, (o, i) => {
        if (i % 3 === 2) toys.star(o, 2.4, '#ff8a5c')
        else toys.fish(o, 3, pick(['#ffb02e', '#ff6f91', '#4fe0c8'], i))
      })
      toys.palm(set, W - 1.6, s.y0, east(s, 0.35), 6.5)
      toys.palm(set, 1.4 - W, s.y0, s.z0 - 2.6, 5.4)
      // A sandcastle.
      const z = east(s, 0.9)
      set.addOn(W - 2, s.y0, z, 2.8, 1.3, 2.4, '#f2c76a', SMOOTH)
      for (const x of [W - 3, W - 1]) set.addOn(x, s.y0, z + 0.9, 0.9, 2.3, 0.9, '#ffdc8a', SMOOTH)
      set.addOn(W - 2, s.y0 + 1.3, z, 0.12, 1.8, 0.12, '#ffffff', SMOOTH)
      set.addOn(W - 1.55, s.y0 + 2.4, z, 0.9, 0.6, 0.08, '#ff4d5e', GLOW)
    },
  },
  // 4: a house under a blue sky.
  {
    draw(set, s, top) {
      eachSide((k) => {
        toys.fence(set, k, s.y0, s.z0 - 13, wallAt(s), '#ffffff')
        toys.fringe(set, k, top, s.z0, s.z1, 2.6, '#4fdc44')
      })
      pictures(set, s, top, 9, (o, i) => {
        if (i === 4) toys.flower(o, 4.4, '#ffc21f', '#ffe45c')
        else toys.cloud(o, 3.4)
      })
      // Flowers under the windows.
      for (const x of [-10, 10]) {
        set.addOn(x, s.y0 + 1.7, s.z1 + 5.4, 4.4, 0.6, 0.7, '#a5642c', SMOOTH)
        for (let i = 0; i < 4; i += 1) set.addOn(x - 1.5 + i, s.y0 + 2.3, s.z1 + 5.4, 0.6, 0.6, 0.6, pick(GARDEN, i), GLOW, 0.78)
      }
      toys.lamp(set, W - 1.6, s.y0, s.z0 - 2.4, 4, '#ffe88a')
      toys.lamp(set, 1.6 - W, s.y0, s.z0 - 2.4, 4, '#ffe88a')
    },
  },
  // 5: the jungle.
  {
    draw(set, s, top) {
      eachSide((k) => {
        toys.fringe(set, k, top, s.z0, s.z1, 6, '#1fae4c', { step: 2, share: 0.34, tips: '#ff7fc2' })
        toys.lumps(set, k, s.y0, s.z0 - 12.5, wallAt(s), 0.9, ['#1fae4c', '#38cf5e'])
      })
      pictures(set, s, top, 8.5, (o, i) => (i % 2 ? toys.butterfly(o, 2.8, pick(['#ffa53a', '#4fb8ff', '#ff6fae'], i >> 1)) : toys.flower(o, 3, pick(['#ff5a8c', '#ffb02e'], i >> 1), '#fff3a0')))
      toys.mushroom(set, W - 2.2, s.y0, east(s, 0.6), 2.4, '#ff4d5e')
      toys.mushroom(set, W - 3.8, s.y0, east(s, 0.8), 1.5, '#ffb02e')
      toys.mushroom(set, 2 - W, s.y0, s.z0 - 2.6, 1.9, '#b06bff')
    },
  },
  // 6: under the sea.
  {
    lip: '#ffe0a0',
    draw(set, s, top) {
      eachSide((k) => {
        for (let i = 0; i < 7; i += 1) {
          // Weed, swaying as far as boxes can.
          const o = toys.onWall(set, k, s.y0, s.z0 - 3 - i * 5.6)
          for (let j = 0; j < 4; j += 1) o.plate(0.9 + j * 1.5, (j % 2 ? 0.3 : -0.3), 1.7, 0.6, i % 2 ? '#2fd07a' : '#17a86a', { turn: j % 2 ? 0.3 : -0.3, layer: 2 + (j % 2), style: SMOOTH })
        }
      })
      pictures(set, s, top, 7.5, (o, i) => {
        if (i % 3 === 1) for (let j = 0; j < 3; j += 1) toys.round(o, 1 - j * 0.24, '#c9fbff', { dy: j * 1.4 - 1, dz: (j % 2) * 0.7 })
        else toys.fish(o, 3.2, pick(['#ff8a3a', '#ffd23a', '#ff6fae', '#7a7bff'], i))
      })
      toys.barrel(set, W - 1.8, s.y0, east(s, 0.25), 2, '#b5763a', '#4a5068')
      toys.crate(set, W - 2, s.y0, east(s, 0.4), 2, '#c98d52', '#8a5a2a', 0.2)
    },
  },
  // 7: candy land.
  { lip: '#fff6fb', draw: candyLand },
  // 8: cherry blossom.
  {
    lip: '#ff9fd0',
    draw(set, s, top) {
      eachSide((k) => {
        toys.fringe(set, k, top, s.z0, s.z1, 3.4, '#ffb3dc', { tips: '#ffffff' })
        toys.lumps(set, k, s.y0, s.z0 - 12.5, wallAt(s), 0.7, ['#ffb3dc', '#ffffff'])
      })
      pictures(set, s, top, 9, (o, i) => (i % 3 === 1 ? toys.lantern(o, 2, '#ff4d5e') : toys.flower(o, 2.8, i % 2 ? '#ffc4e4' : '#ff8ec6', '#fff3a0')))
      toys.tree(set, W - 2, s.y0, east(s, 0.6), 6, '#ff9fd0', '#ffc9e6')
      toys.tree(set, 1.6 - W, s.y0, s.z0 - 2.6, 5, '#ff9fd0', '#ffc9e6')
    },
  },
  // 9: the ice cream parlour.
  {
    lip: '#fff6fb',
    draw(set, s, top) {
      const scoops = ['#ffd0e6', '#9df0d0', '#fff0a8', '#c9a2ff', '#8a5434']
      eachSide((k) => toys.fringe(set, k, top, s.z0, s.z1, 3.6, '#7a4530', { tips: '#ff4d6e' }))
      pictures(set, s, top, 8.5, (o, i) => {
        if (i % 3 === 2) toys.round(o, 2.2, '#ff5a7c')
        else toys.cone(o, 4, [pick(scoops, i), pick(scoops, i + 2)].slice(0, 1 + (i % 2)))
      })
      // Cupcakes.
      for (const [x, z, c] of [[W - 2.2, east(s, 0.2), '#ff8ec6'], [W - 2, east(s, 0.5), '#9df0d0']]) {
        set.addOn(x, s.y0, z, 1.7, 1.1, 1.7, '#c98d52', SMOOTH)
        set.addOn(x, s.y0 + 1.1, z, 2.2, 0.7, 2.2, c, SMOOTH)
        set.addOn(x, s.y0 + 1.8, z, 1.4, 0.6, 1.4, '#ffffff', SMOOTH)
        set.addOn(x, s.y0 + 2.4, z, 0.6, 0.6, 0.6, '#ff3b5c', GLOW)
      }
    },
  },
  // 10: outer space.
  {
    lip: '#8f6bff',
    draw(set, s, top) {
      pictures(set, s, top, 9.5, (o, i) => {
        const kind = i % 4
        if (kind === 0) toys.planet(o, 3.4, pick(['#ff8a3a', '#35c9f5', '#ff6fae'], i >> 2), '#ffe28a')
        else if (kind === 1) toys.star(o, 1.7, '#ffe45c')
        else if (kind === 2) toys.rocket(o, 3.6)
        else toys.planet(o, 2.2, pick(['#b8c4e8', '#7fe0a0'], i >> 2))
      })
      toys.crystal(set, W - 1.8, s.y0, east(s, 0.6), 3, '#b06bff', '#ff8ef0')
      toys.crystal(set, 1.4 - W, s.y0, s.z0 - 2.4, 2.4, '#35c9f5', '#c9fbff')
    },
  },
  // 11: the north pole.
  {
    lip: '#ffffff',
    draw(set, s, top) {
      eachSide((k) => {
        toys.fringe(set, k, top, s.z0, s.z1, 4.6, '#f4fdff', { step: 1.9, share: 0.5 })
        toys.lumps(set, k, s.y0, s.z0 - 12.5, wallAt(s), 1, ['#ffffff', '#e6f6ff'])
      })
      pictures(set, s, top, 9.5, (o, i) => toys.snowflake(o, i % 2 ? 3.4 : 2.3))
      toys.pine(set, W - 2.2, s.y0, east(s, 0.65), 6, true)
      toys.pine(set, 1.8 - W, s.y0, s.z0 - 2.6, 4.6, true)
      toys.snowman(set, W - 2.2, s.y0, east(s, 0.15), 1.7)
    },
  },
  // 12: up in the clouds.
  {
    lip: '#ffffff',
    draw(set, s, top) {
      eachSide((k) => toys.lumps(set, k, s.y0, s.z0 - 12.5, wallAt(s), 1.2, ['#ffffff', '#eef6ff']))
      pictures(set, s, top, 9.5, (o, i) => {
        if (i % 3 === 1) toys.airship(o, 3.4, pick(['#ff5a6e', '#ffb02e', '#8f6bff'], i >> 1))
        else toys.cloud(o, i % 2 ? 4 : 3)
      })
    },
  },
  // 13: a laboratory.
  {
    lip: '#ffd23a',
    draw(set, s, top) {
      eachSide((k) => {
        toys.pipe(toys.onWall(set, k, s.y0, s.z0 - 14.5), 0, top - s.y0 - 0.5, '#5de0c8', '#2b3044')
        toys.pipe(toys.onWall(set, k, s.y0, s.z0 - 24.5), 0, top - s.y0 - 0.5, '#ff8a5c', '#2b3044')
      })
      pictures(set, s, top, 10.5, (o, i) => {
        if (Math.abs(o.z - s.z0 + 14.5) < 2.4 || Math.abs(o.z - s.z0 + 24.5) < 2.4) return
        if (i % 3 === 1) toys.round(o, 1.6, pick(['#ff5468', '#7dff8a'], i))
        else toys.screen(o, 3.6, pick(['#2fb8ff', '#38d68a', '#ff9f2e'], i))
      })
      toys.barrel(set, W - 2, s.y0, east(s, 0.2), 2, '#ffd23a', '#2b3044')
      toys.barrel(set, W - 1.8, s.y0, east(s, 0.45), 1.7, '#7dff8a', '#2b3044')
    },
  },
  // 14: a clockwork factory.
  {
    lip: '#ffc83a',
    draw(set, s, top) {
      eachSide((k) => toys.pipe(toys.onWall(set, k, s.y0, s.z0 - 13.5), 0, top - s.y0 - 0.5, '#c9d2e8', '#7a4a22'))
      pictures(set, s, top, 9, (o, i) => {
        if (Math.abs(o.z - s.z0 + 13.5) < 2.6) return
        toys.gear(o, i % 2 ? 3.8 : 2.6, pick(['#ffd23a', '#e8edf8', '#ffb06a'], i), '#7a3a1c')
      })
      toys.crate(set, W - 2.2, s.y0, east(s, 0.3), 2.2, '#e0a05a', '#8a5a2a')
      toys.crate(set, W - 2, s.y0 + 2.2, east(s, 0.3), 1.5, '#e0a05a', '#8a5a2a', 0.4)
      toys.barrel(set, W - 1.8, s.y0, east(s, 0.6), 1.8, '#ff6a3a', '#5a3a2a')
    },
  },
  // 15: inside a volcano.
  {
    lip: '#ffb02e',
    draw(set, s, top) {
      eachSide((k) => {
        toys.fringe(set, k, top, s.z0, s.z1, 7, '#ff7a1f', { step: 4.2, share: 0.4, tips: '#ffd23a' })
        toys.lumps(set, k, s.y0, s.z0 - 12.5, s.z0 - 23.5, 1, ['#5a2f34', '#7a3a3a'])
      })
      pictures(set, s, top, 13, (o, i) => (i % 2 ? toys.gem(o, 2.8, pick(['#ff5a3a', '#ffb02e'], i >> 1), '#fff0b0') : toys.torch(o, 2.6)))
      toys.rock(set, W - 2.2, s.y0, s.z0 - 15, 2.4, '#4a2a30', '#6b3a3a')
      toys.crystal(set, 1.4 - W, s.y0, s.z0 - 2.6, 2.6, '#ff6a3a', '#ffc83a')
      toys.crystal(set, W - 1.4, s.y0, s.z0 - 2.6, 2.6, '#ff6a3a', '#ffc83a')
    },
  },
  // 16: a crystal cave.
  {
    lip: '#e4dcff',
    draw(set, s, top) {
      eachSide((k) => toys.fringe(set, k, top, s.z0, s.z1, 5.5, '#dff6ff', { step: 2, share: 0.4 }))
      pictures(set, s, top, 9.5, (o, i) => toys.gem(o, i % 2 ? 3.6 : 2.4, pick(['#5ce0ff', '#b98cff', '#ff8ef0'], i)))
      for (const [x, z, h, c] of [[W - 2, east(s, 0.2), 3.4, '#5ce0ff'], [W - 2.2, east(s, 0.6), 4.4, '#b98cff'], [1.4 - W, s.z0 - 2.6, 2.6, '#ff8ef0'], [W - 1.2, s.z0 - 2.4, 2, '#5ce0ff']]) toys.crystal(set, x, s.y0, z, h, c, '#f0fbff')
    },
  },
  // 17: a toy box.
  {
    lip: '#ff7fc2',
    draw(set, s, top) {
      const loud = ['#ff5a6e', '#35c9f5', '#7ddc4a', '#b06bff', '#ff8a2a']
      pictures(set, s, top, 9, (o, i) => (i % 3 === 2 ? toys.star(o, 2.4, '#ffffff') : toys.balloon(o, 2.7, pick(loud, i))))
      toys.gift(set, W - 2.2, s.y0, east(s, 0.15), 2.2, '#35c9f5', '#ffe45c')
      toys.gift(set, W - 2, s.y0, east(s, 0.4), 1.6, '#ff5a6e', '#ffffff')
      // Building blocks.
      set.addOn(W - 2.2, s.y0, east(s, 0.75), 1.8, 1.8, 1.8, '#7ddc4a', STYLE.STUDS, 0.3)
      set.addOn(W - 2.1, s.y0 + 1.8, east(s, 0.75), 1.6, 1.6, 1.6, '#b06bff', STYLE.STUDS, -0.2)
      toys.gift(set, 1.6 - W, s.y0, s.z0 - 2.6, 1.8, '#b06bff', '#ffe45c')
    },
  },
  // 18: the desert.
  {
    lip: '#ffe9ad',
    draw(set, s, top) {
      eachSide((k) => toys.lumps(set, k, s.y0, s.z0 - 12.5, wallAt(s), 1, ['#ffdc9a', '#f2c076']))
      pictures(set, s, top, 9.5, (o, i) => {
        if (i % 3 === 1) toys.flower(o, 3.6, '#ffd23a', '#fff3a0')
        else toys.pyramid(o, i % 2 ? 4.2 : 3, pick(['#ffd88a', '#c96f4a'], i))
      })
      toys.cactus(set, W - 2.2, s.y0, east(s, 0.6), 4.4)
      toys.cactus(set, W - 1.8, s.y0, east(s, 0.1), 2.8)
      toys.cactus(set, 1.6 - W, s.y0, s.z0 - 2.6, 3)
    },
  },
  // 19: robots.
  {
    lip: '#6bfff0',
    draw(set, s, top) {
      eachSide((k) => {
        // A circuit: up, across and up again.
        const o = toys.onWall(set, k, s.y0, s.z0 - 15)
        for (let y = 0, i = 0; y < top - s.y0 - 12; y += 12, i += 1) {
          const dz = i % 2 ? -6 : 0
          o.plate(y + 6, dz, 12, 0.35, '#6bfff0')
          o.plate(y + 12, -3, 0.35, 6.35, '#6bfff0', { layer: 1 })
          o.plate(y + 12, i % 2 ? 0 : -6, 1.1, 1.1, '#ffffff', { layer: 2 })
        }
      })
      pictures(set, s, top, 10, (o, i) => {
        if (o.z < s.z0 - 11.5 && o.z > s.z0 - 24.5) return
        toys.robot(o, 3, pick(['#ff8a5c', '#8f9bff', '#ffc83a', '#ff7fc2'], i))
      })
      toys.lamp(set, W - 1.8, s.y0, east(s, 0.2), 3, '#6bfff0')
      toys.lamp(set, W - 1.8, s.y0, east(s, 0.8), 3, '#ff7fc2')
    },
  },
  // 20: a castle at night.
  {
    lip: '#ffc83a',
    draw(set, s, top) {
      eachSide((k) => {
        // Battlements.
        for (let z = s.z0 - 1.5; z > s.z1; z -= 4) set.addOn(k * (W + 0.9), top + 0.5, z, 1.8, 1.8, 2, '#8a6be0', SMOOTH)
      })
      pictures(set, s, top, 11, (o, i) => {
        const kind = i % 4
        if (kind === 0) toys.banner(o, 2.6, pick(['#e8324f', '#2f7bff'], i >> 2))
        else if (kind === 2) toys.gem(o, 2.4, pick(['#5ce0ff', '#ff7fc2', '#7dff8a'], i >> 2))
        else toys.torch(o, 2.8)
      })
      toys.lamp(set, W - 1.6, s.y0, east(s, 0.15), 3.4, '#ffb02e')
      toys.lamp(set, W - 1.6, s.y0, east(s, 0.6), 3.4, '#ffb02e')
    },
  },
]

/** What grows along the tops of stage `index`'s side walls, if not grass. */
export const lipOf = (index) => THEMES[index]?.lip

/** Dresses stage `s` up; `top` is how high its side walls go. */
export const dressUp = (set, s, top) => THEMES[s.index]?.draw(set, s, top)

/** The party at the top of everything. */
export function dressSummit(set, { z0, z1, y0 }) {
  const loud = ['#ff5a6e', '#35c9f5', '#7ddc4a', '#b06bff', '#ff8ec6']
  eachSide((k) => {
    for (let i = 0; i < 6; i += 1) {
      const o = toys.onWall(set, k, y0 + 3.4 + (i % 2), z0 - 2.4 - i * 4.2)
      if (i % 2) toys.star(o, 2.2, '#ffffff')
      else toys.balloon(o, 2, pick(loud, i + (k > 0 ? 1 : 0)))
    }
    toys.gift(set, k * (W - 2.2), y0, z1 + 8, 2.2, k < 0 ? '#ff5a6e' : '#35c9f5', '#ffffff')
    toys.gift(set, k * (W - 4.6), y0, z1 + 4, 1.6, k < 0 ? '#b06bff' : '#7ddc4a', '#ffffff')
  })
}
