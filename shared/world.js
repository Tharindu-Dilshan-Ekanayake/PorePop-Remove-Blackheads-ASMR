import { bandDepths, buildBands, PANEL } from './bands.js'
import { isThere, slideAt } from './hazards.js'

/**
 * Where everything stands, for the server's checks and the client's scene alike.
 *
 * Metres, Y up. +X is east (right as you spawn), -Z is north. You spawn at the south of
 * a square lobby facing Stage 1; the stages climb away to the north, each one starting
 * on top of the wall before it. Everything you can touch is an axis-aligned box
 * ("solid"), so a small kinematic controller (mover.js) needs no physics engine.
 */

// --- Lobby ------------------------------------------------------------------------

export const LOBBY = { minX: -36, maxX: 36, minZ: -36, maxZ: 36, wall: 14 }
export const SPAWN = { x: 0, y: 0, z: 19 }

/** Treadmills along the east wall; you run facing east, at the console. */
export const TREADMILL = { x: 29, minX: 23, maxX: 32.4, halfW: 1.5, height: 0.5, firstZ: -21, pitch: 6.6 }
export const treadmillZ = (index) => TREADMILL.firstZ + index * TREADMILL.pitch
export const TREADMILL_COUNT = 8

/** Which treadmill's belt (x, z) is on, or -1. */
export function treadmillAt(x, z, margin = 0) {
  if (x < TREADMILL.minX - margin || x > TREADMILL.maxX + margin) return -1
  const i = Math.round((z - TREADMILL.firstZ) / TREADMILL.pitch)
  if (i < 0 || i >= TREADMILL_COUNT) return -1
  return Math.abs(z - treadmillZ(i)) <= TREADMILL.halfW + margin ? i : -1
}

/** Body shelves: two columns of six on the west side, then the three premium pedestals. */
export const STAND = { w: 8, d: 7, h: 0.4 }
const STAND_ROWS = [21, 12.6, 4.2, -4.2, -12.6, -21]
export const BODY_STANDS = [
  ...STAND_ROWS.map((z) => ({ x: -19, z })),
  ...STAND_ROWS.map((z) => ({ x: -31, z })),
  { x: -11, z: -28, premium: true },
  { x: 11, z: -28, premium: true },
  { x: -9, z: 30, premium: true },
]

/** The body stand (x, z) is at, or -1. */
export function standAt(x, z, margin = 1) {
  let best = -1
  let bestD = Infinity
  for (let i = 0; i < BODY_STANDS.length; i += 1) {
    const s = BODY_STANDS[i]
    const w = (s.premium ? 7 : STAND.w) / 2 + margin
    const d = (s.premium ? 7 : STAND.d) / 2 + margin
    const dx = Math.abs(x - s.x)
    const dz = Math.abs(z - s.z)
    if (dx > w || dz > d || dx + dz >= bestD) continue
    best = i
    bestD = dx + dz
  }
  return best
}

/** `face` is the way the board looks: 1 south, -1 north. */
export const LEADERBOARDS = [
  { id: 'wins', x: -21.5, z: -34, face: 1 },
  { id: 'rebirths', x: 21.5, z: -34, face: 1 },
  { id: 'playtime', x: -22, z: 34, face: -1 },
]
export const BOARD = { w: 7, h: 9.4, d: 1 }

export const TREES = [
  { x: -31.5, z: -30.5, s: 1 },
  { x: 31, z: -31, s: 1.15 },
  { x: -32, z: 31, s: 1.2 },
  { x: 32, z: 32, s: 1 },
  { x: 14, z: 31, s: 0.9 },
]

// --- Solids -----------------------------------------------------------------------

/**
 * @typedef {object} Solid an axis-aligned box
 * @property {'solid'|'climb'|'glass'|'kill'} kind plain, climbable, climbable but you slip
 *   off it at once, or deadly to stand on
 * @property {string} look how the client paints it (client/src/game/world/looks.js)
 * @property {boolean} [noMount] a climbable whose top edge you can't pull yourself onto
 * @property {boolean} [ice] a climbable you slide down when you don't push
 * @property {object} [move] it slides to and fro, `blink` it comes and goes (hazards.js);
 *   either way `moveWorld` keeps its minX and maxX right
 */
const solid = (kind, look, minX, maxX, minY, maxY, minZ, maxZ, extra) => ({ kind, look, minX, maxX, minY, maxY, minZ, maxZ, ...extra })

const lobbySolids = () => {
  const { minX, maxX, minZ, maxZ, wall } = LOBBY
  const out = [
    solid('solid', 'hidden', minX - 2, maxX + 2, -2, 0, minZ, maxZ + 2),
    solid('solid', 'yardWall', minX - 2, minX, 0, wall, minZ - 2, maxZ + 2),
    solid('solid', 'yardWall', maxX, maxX + 2, 0, wall, minZ - 2, maxZ + 2),
    solid('solid', 'yardWall', minX, maxX, 0, wall, maxZ, maxZ + 2),
    // (Stage 1's own side walls, 2 m thick, are the gateposts.)
    solid('solid', 'yardWall', minX, -HALF_W - 2, 0, wall, minZ - 2, minZ),
    solid('solid', 'yardWall', HALF_W + 2, maxX, 0, wall, minZ - 2, minZ),
  ]
  for (let i = 0; i < TREADMILL_COUNT; i += 1) {
    const z = treadmillZ(i)
    out.push(solid('solid', 'hidden', TREADMILL.minX, 35.6, 0, TREADMILL.height, z - 2.3, z + 2.3))
    out.push(solid('solid', 'hidden', 32.8, 35.6, 0, 6, z - 2.1, z + 2.1))
  }
  for (const s of BODY_STANDS) {
    if (s.premium) out.push(solid('solid', 'hidden', s.x - 3, s.x + 3, 0, 0.3, s.z - 3, s.z + 3), solid('solid', 'hidden', s.x - 1.5, s.x + 1.5, 0, 3, s.z - 1.5, s.z + 1.5))
    else {
      out.push(solid('solid', 'hidden', s.x - STAND.w / 2, s.x + STAND.w / 2, 0, STAND.h, s.z - STAND.d / 2, s.z + STAND.d / 2))
      out.push(solid('solid', 'hidden', s.x - 2.8, s.x + 2.8, 0, 1.9, s.z - 0.6, s.z + 0.6))
    }
  }
  for (const b of LEADERBOARDS) out.push(solid('solid', 'hidden', b.x - BOARD.w / 2 - 0.4, b.x + BOARD.w / 2 + 0.4, 0, BOARD.h + 2, b.z - BOARD.d, b.z + BOARD.d))
  for (const t of TREES) out.push(solid('solid', 'hidden', t.x - 1.1 * t.s, t.x + 1.1 * t.s, 0, 9 * t.s, t.z - 1.1 * t.s, t.z + 1.1 * t.s))
  return out
}

// --- Stages -----------------------------------------------------------------------

/** Half the width of the climb, between its side walls. */
export const HALF_W = 16
/** Side walls stand this far above the top of their stage. */
const SIDE_RISE = 9

/**
 * The stages. Section `i` of the climb is stage i's floor and the wall at its north end;
 * its WIN pads stand just past the top of that wall, on the next section.
 *
 * `level` is the recommended level, `h` the climb, `d` how deep the floor is, and `cost`
 * the Grip a metre of climbing takes: set so a straight climb to the next rest leaves 20-30%
 * of the Grip you have at that level.
 *
 * From Stage 11 on the walls are `bands` (bands.js), and something on them moves. One new thing
 * a stage, its first wall the gentlest: ice, wind, beams, sliding panels, jumps, blocks that go;
 * from Stage 16 on they're mixed. It gets harder step by step: `node scripts/difficulty-sim.mjs`
 * counts how often someone ordinary falls on the way up, from none on Stages 1-6 to about one
 * on Stage 13, three on Stage 18 and five on Stage 20. Run it after changing anything here.
 */
const PLANS = [
  { level: 1, wins: 1, h: 11.4, d: 12, cost: 1.9, floor: 'lawn', wall: 'red', side: 'orange', sign: 'WALK INTO A WALL TO CLIMB IT!' },
  { level: 2, wins: 3, h: 22, d: 25, cost: 1.7, floor: 'lawn', wall: 'mint', side: 'tan', build: 'podium' },
  { level: 5, wins: 5, h: 26, d: 24, cost: 1.7, floor: 'sand', wall: 'blue', side: 'royal' },
  { level: 10, wins: 10, h: 32, d: 29, cost: 2.9, floor: 'white', wall: 'olive', side: 'sky', build: 'ledge' },
  { level: 15, wins: 20, h: 34, d: 25, cost: 2.65, floor: 'plank', wall: 'green', side: 'jade', build: 'strip' },
  { level: 19, wins: 40, h: 17, d: 42, cost: 3.1, floor: 'plank', wall: 'teal', side: 'aqua', build: 'roof', roof: { under: 14.6, depth: 18 }, sign: 'CLIMB UP, THEN HANG UPSIDE DOWN TO THE EDGE!' },
  { level: 25, wins: 80, h: 0, d: 90, cost: 3.3, floor: 'lime', wall: 'purple', side: 'violet', build: 'traverse', sign: 'DON’T TOUCH THE FLOOR! CLIMB THE SIDE WALL!' },
  {
    level: 31, wins: 160, h: 40, d: 26, cost: 3.2, floor: 'blossom', wall: 'red', side: 'emerald', build: 'frames',
    rows: [[2, 2], [2, 2], [2, 3], [3, 3], [3, 3], [1, 3], [1, 1], [1, 1], [1, 2], [2, 2]],
    sign: 'STAY ON THE WHITE FRAMES! RED GLASS IS SLIPPERY!',
  },
  { level: 38, wins: 400, h: 28, d: 38, cost: 6.1, floor: 'cream', wall: 'candy', side: 'pink', build: 'roof', roof: { under: 12, depth: 14 }, sign: 'UP, UPSIDE DOWN, AND UP AGAIN!' },
  {
    level: 46, wins: 1000, h: 60, d: 28, cost: 3.2, floor: 'night', wall: 'red', side: 'galaxy', build: 'frames',
    rows: [[2, 2], [2, 2], [1, 2], [1, 1], [0, 1], [0, 0], [0, 2], [2, 2], [2, 4], [4, 4], [4, 4], [2, 4], [2, 2], [2, 2], [2, 2]],
    sign: 'HALFWAY UP! HOLD ON TIGHT!',
  },
  {
    level: 55, wins: 2200, d: 38, cost: 14.3, floor: 'frost', wall: 'ice', side: 'glacier',
    bands: [
      { h: 20, look: 'ice', ice: true },
      { h: 24, look: 'iceBlue', ice: true, rows: [[1, 3], [0, 2], [0, 1], [0, 2], [1, 3], [1, 3]] },
      { h: 22, look: 'ice', ice: true },
    ],
    sign: 'ICE! STOP PUSHING AND YOU SLIDE BACK DOWN!',
  },
  {
    level: 64, wins: 5000, d: 38, cost: 10.8, floor: 'mist', wall: 'cloud', side: 'sky',
    bands: [
      { h: 20, look: 'cloud', rows: [[1, 3], [1, 3], [1, 3], [1, 3]], wind: [9], gusts: 5 },
      { h: 26, look: 'storm', rows: [[1, 2], [1, 1], [1, 2], [2, 2], [2, 3]], wind: [13, -13], gusts: 5 },
      { h: 24, look: 'cloud', rows: [[2, 3], [3, 3], [2, 3], [2, 2], [1, 2]], wind: [-13, 13], gusts: 5 },
    ],
    sign: 'WIND! STAY OFF THE RED GLASS!',
  },
  {
    level: 73, wins: 11000, d: 38, cost: 12.9, floor: 'steel', wall: 'panel', side: 'graphite',
    bands: [
      { h: 22, look: 'panel', beams: [0.55], pulse: 4.5 },
      { h: 26, look: 'panelDark', beams: [0.36, 0.72], pulse: 4.5 },
      { h: 28, look: 'panel', beams: [0.3, 0.6, 0.86], pulse: 4.5 },
    ],
    sign: 'LASERS! WAIT FOR THEM TO GO OUT!',
  },
  {
    level: 82, wins: 25000, d: 38, cost: 15, floor: 'plank', wall: 'amber', side: 'rust',
    bands: [
      { h: 17, look: 'amber', slides: 3, half: 2.7, sway: 6 },
      { h: 22, look: 'copper', slides: 6, half: 2.3, sway: 6 },
      { h: 27, look: 'amber', slides: 7, half: 2, sway: 5 },
    ],
    sign: 'HOLD ON TO THE WHITE PART! IT MOVES!',
  },
  {
    level: 92, wins: 55000, d: 124, cost: 15.5, floor: 'ember', wall: 'lava', side: 'basalt', build: 'leap',
    bands: [
      { h: 24, look: 'lava', beams: [0.5], pulse: 4 },
      { h: 26, look: 'lavaDark', beams: [0.3, 0.6, 0.85], pulse: 4.5 },
    ],
    sign: 'JUMP! DON’T FALL ON THE GLOWING FLOOR!',
  },
  {
    level: 103, wins: 120000, d: 44, cost: 16.5, floor: 'frost', wall: 'ice', side: 'crystal',
    bands: [
      { h: 26, look: 'iceBlue', ice: true, rows: [[1, 3], [1, 1], [1, 2], [2, 3], [3, 3], [2, 3]], beams: [0.4, 0.74], pulse: 4.5 },
      { h: 16, look: 'ice', ice: true, beams: [0.34, 0.72], pulse: 4.5 },
      { h: 12, look: 'ice', ice: true, roof: 11 },
    ],
    sign: 'ICE AND LASERS, THEN UPSIDE DOWN!',
  },
  {
    level: 114, wins: 260000, d: 38, cost: 15, floor: 'blossom', wall: 'candy', side: 'sunny',
    bands: [
      { h: 21.4, look: 'candy', blink: 7.2, stay: 0.78, rows: [[2, 2], [2, 3], [2, 3], [2, 3], [2, 2]] },
      { h: 25.4, look: 'grape', blink: 7.2, stay: 0.78, rows: [[2, 2], [1, 2], [1, 2], [1, 2], [2, 3], [3, 3]] },
      { h: 25.4, look: 'candy', blink: 7.2, stay: 0.78, rows: [[2, 2], [2, 3], [3, 4], [3, 4], [2, 3], [2, 3]] },
    ],
    sign: 'BLOCKS VANISH! MOVE WHEN ONE SHAKES!',
  },
  {
    level: 126, wins: 550000, d: 38, cost: 14.8, floor: 'sand', wall: 'sunset', side: 'dune',
    bands: [
      { h: 24, look: 'sunset', rows: [[2, 3], [2, 3], [2, 2], [1, 2], [1, 2]], wind: [-15, 15], gusts: 5 },
      { h: 30, look: 'dusk', rows: [[1, 2], [1, 1], [1, 2], [2, 3], [3, 3], [2, 3]], wind: [22, -22, 22], gusts: 4.8, beams: [0.42], pulse: 4.5 },
      { h: 30, look: 'sunset', rows: [[2, 3], [3, 3], [2, 3], [1, 2], [1, 1], [1, 2]], wind: [-24, 24], gusts: 4.5, beams: [0.5], pulse: 4.5 },
    ],
    sign: 'A NARROW WAY UP IN A STRONG WIND!',
  },
  {
    level: 138, wins: 1200000, d: 42, cost: 21, floor: 'steel', wall: 'mintDark', side: 'circuit',
    bands: [
      { h: 22, look: 'mintDark', slides: 4, half: 2.9, sway: 6 },
      { h: 26, look: 'panelDark', beams: [0.3, 0.6, 0.85], pulse: 4.5 },
      { h: 27, look: 'mintDark', slides: 6, half: 2.1, sway: 4.5, beams: [0.6], pulse: 4.5 },
      { h: 26, look: 'panelDark', beams: [0.26, 0.5, 0.74, 0.9], pulse: 4 },
    ],
    sign: 'MOVING WALLS AND LASERS!',
  },
  {
    level: 150, wins: 3000000, d: 52, cost: 20.4, floor: 'night', wall: 'grape', side: 'castle',
    bands: [
      { h: 24, look: 'iceBlue', ice: true, rows: [[1, 3], [1, 2], [1, 1], [0, 1], [0, 2], [1, 3]] },
      { h: 26, look: 'panelDark', beams: [0.3, 0.6, 0.85], pulse: 4.5 },
      { h: 27, look: 'grape', slides: 6, half: 2.1, sway: 4.5 },
      { h: 25.4, look: 'candy', blink: 5, rows: [[2, 2], [2, 3], [3, 3], [2, 3], [1, 2], [2, 2]] },
      { h: 26, look: 'dusk', rows: [[2, 3], [2, 2], [1, 2], [1, 1], [1, 3]], wind: [14, -14], gusts: 4.5 },
      { h: 16, look: 'crown', beams: [0.36, 0.75], pulse: 4 },
    ],
    sign: 'THE LAST WALL! EVERYTHING AT ONCE!',
  },
]

/** Columns of a 'frames' wall: five across, `rows` says which are white, bottom to top. */
export const FRAME_COLS = 5
const COL_W = (HALF_W * 2) / FRAME_COLS
export const frameColX = (col) => -HALF_W + COL_W * (col + 0.5)

/** Stage 7's walk, as distances north of its start: floor, pit, rest block, pit. */
export const TRAVERSE = { floor: 22, pit: 29, rest: 10, wallX: 7, wallFrom: 14, wallTop: 9, drop: 1.4, land: 4 }

/**
 * Stage 15's jumps, as distances north of its start: floor, a pit with platforms in it, and
 * floor again up to the wall. The platforms are `[from, x, half its width, length, way]`: with
 * a `way` it floats that far to either side and back.
 */
export const LEAP = {
  floor: 24,
  pit: 66,
  drop: 1.4,
  round: 10,
  platforms: [[5, 0, 6, 7], [18, -6.4, 4.8, 7], [30, 0, 4.8, 7, 6.4], [43, 6.4, 4.2, 6], [55, 0, 4, 6, 6.4]],
}

/** Where a WIN pad's middle is, from the start of its section; and half its side. */
export const PAD = { x: 8, z: 8, half: 2.8 }

/** Where a stage's title goes: low enough for a phone, and clear of the arrows if it can be. `size`: how big, 1 if not given. */
function titleAt(plan, y0, z0, z1, arrows) {
  const { bands, build, h, roof } = plan
  // Nothing to climb at the near end of these: it hangs over the way in.
  // (Left of the wall you climb along, or that covers half of it; its board is in candy.js.)
  if (build === 'traverse' || build === 'leap') return build === 'traverse' ? { x: -4.4, y: y0 + 11, z: z0 - 34, size: 0.7 } : { x: 0, y: y0 + 11, z: z0 - 34 }
  if (build === 'roof') return { x: 0, y: y0 + Math.min(h * 0.68, 15), z: z1 + roof.depth + 0.3 }
  if (build === 'podium') return { x: 0, y: y0 + 10.5, z: z1 + 0.12 }
  if (build === 'ledge') return { x: 0, y: y0 + 12.8, z: z1 + 0.12 }
  const clear = (room) => [9, 8.5, 8, 7.5, 9.5, 10, 10.5, 11].find((up) => arrows.every((a) => Math.abs(a.x) >= 10 || Math.abs(a.y - y0 - up) >= room))
  const y = y0 + Math.min(h * 0.68, clear(4.6) ?? clear(3.9) ?? 9)
  const [first] = bands ?? []
  const front = first ? bandDepths(bands)[0] + (first.rows || first.slides ? PANEL : 0) : build === 'frames' ? 0.8 : build === 'strip' ? 2.4 : 0
  // Panels that move about under the lettering have to be seen: it hangs before them, and is
  // gone once you're on the wall (FollowCamera's seeThrough).
  if (first?.slides || first?.blink) return { x: 0, y: y0 + 9, z: z1 + front + 8, size: 0.76 }
  return { x: 0, y, z: z1 + front + 0.12 }
}

const W = HALF_W
const GRASS = 0.6

function buildStages() {
  const stages = []
  const sections = []
  let z0 = LOBBY.minZ
  let y0 = 0.6
  /** The floor below, and what the wall up to this section looks like. */
  let below = -1
  let face = { kind: 'solid', look: 'lawn' }

  const floorBlock = (list, plan, maxZ, minZ) => {
    // The wall you climbed to get here, with this section's floor laid on top.
    list.push(solid(face.kind, face.look, -W, W, below, y0 - GRASS, minZ, maxZ, face.extra))
    list.push(solid(face.kind === 'glass' ? 'climb' : face.kind, plan.floor, -W, W, y0 - GRASS, y0, minZ, maxZ))
  }

  PLANS.forEach(({ h = 0, ...rest }, index) => {
    const plan = { ...rest, h: rest.bands?.reduce((sum, band) => sum + band.h, 0) ?? h }
    const z1 = z0 - plan.d
    const y1 = y0 + plan.h
    const list = []
    const arrows = []
    const beams = []
    const winds = []
    /** Waypoints a climber follows, [surface, x, y, z]: 0 floor, 3 wall facing south... */
    const route = []
    const up = (x, z, from, to) => {
      for (let y = from + 4; y < to - 1; y += 7) arrows.push({ x, y, z, s: 3, a: 0 })
    }

    if (plan.build !== 'traverse' && plan.build !== 'leap') floorBlock(list, plan, z0, z1)
    let next = { kind: 'climb', look: plan.wall }
    if (plan.build === 'leap') {
      const { floor, pit, drop, platforms } = LEAP
      const p1 = z0 - floor
      const r1 = p1 - pit
      floorBlock(list, plan, z0, p1)
      list.push(solid('kill', 'neon', -W, W, y0 - drop - 1, y0 - drop, r1, p1))
      for (const [from, x, half, length, reach] of platforms) {
        const move = reach && { period: LEAP.round, phase: from / 100, reach }
        const float = solid('solid', 'float', x - half, x + half, y0 - drop - 0.5, y0, p1 - from - length, p1 - from, move && { move })
        list.push(float)
        route.push([0, x, y0, p1 - from - length / 2, float])
      }
      list.push(solid('solid', plan.floor, -W, W, y0 - drop - 1, y0, z1, r1))
      route.push([0, 0, y0, r1 - 3])
    }

    if (plan.bands) next = buildBands(plan, { y0, z1, W, cols: FRAME_COLS, solid, to: { solids: list, arrows, route, beams, winds } })
    else if (plan.build === 'podium') {
      list.push(solid('climb', 'mint', -6.6, 6.6, y0, y0 + 4.4, z1, z1 + 6))
      list.push(solid('climb', 'lawn', -6.6, 6.6, y0 + 4.4, y0 + 5, z1, z1 + 6))
      list.push(solid('climb', 'mint', -11, 11, y0, y0 + 2, z1, z1 + 3.4))
      list.push(solid('climb', 'lawn', -11, 11, y0 + 2, y0 + 2.4, z1, z1 + 3.4))
      route.push([3, 0, y0 + 5, z1 + 6], [0, 0, y0 + 5, z1 + 0.6], [3, 0, y1, z1])
      up(0, z1, y0 + 5, y1)
    } else if (plan.build === 'ledge') {
      list.push(solid('climb', plan.wall, -W, W, y0, y0 + 8.4, z1, z1 + 5))
      list.push(solid('climb', 'lawn', -W, W, y0 + 8.4, y0 + 9, z1, z1 + 5))
      route.push([3, 0, y0 + 9, z1 + 5], [0, 0, y0 + 9, z1 + 0.6], [3, 0, y1, z1])
      // One arrow, over the door.
      arrows.push({ x: 0, y: y0 + 7, z: z1 + 5, s: 3, a: 0 })
      up(0, z1, y0 + 9, y1)
    } else if (plan.build === 'strip') {
      // Only the brown strip up the middle can be climbed.
      next = { kind: 'solid', look: plan.wall }
      list.push(solid('climb', 'bark', -5.4, 5.4, y0, y1 - GRASS, z1, z1 + 2.4))
      list.push(solid('climb', 'white', -5.4, 5.4, y1 - GRASS, y1, z1, z1 + 2.4))
      route.push([3, 0, y1, z1 + 2.4])
      up(0, z1 + 2.4, y0, y1)
    } else if (plan.build === 'roof') {
      const { under, depth } = plan.roof
      list.push(solid('climb', index === 8 ? 'candyRoof' : 'roof', -W, W, y0 + under, y1, z1, z1 + depth))
      route.push([3, 0, y0 + under, z1], [5, 0, y0 + under, z1 + depth], [3, 0, y1, z1 + depth])
      up(0, z1, y0 - 2, y0 + under)
      for (let z = z1 + 4; z < z1 + depth - 1; z += 5) arrows.push({ x: 0, y: y0 + under, z, s: 5, a: 0 })
      up(0, z1 + depth, y0 + under - (y1 - y0 - under < 6 ? 2.8 : 1), y1 + 1.5)
    } else if (plan.build === 'traverse') {
      const { floor, pit, rest, wallX, wallFrom, wallTop, drop, land } = TRAVERSE
      const p1 = z0 - floor
      const r0 = p1 - pit
      const r1 = r0 - rest
      floorBlock(list, plan, z0, p1)
      list.push(solid('kill', 'neon', -W, W, y0 - drop - 1, y0 - drop, r0, p1))
      list.push(solid('solid', plan.floor, -W, W, y0 - drop - 1, y0, r1, r0))
      list.push(solid('kill', 'neon', -W, W, y0 - drop - 1, y0 - drop, z1 + land, r1))
      list.push(solid('solid', plan.floor, -W, W, y0 - drop - 1, y0, z1, z1 + land))
      // It ends before the next stage does: there it would hide a WIN pad.
      list.push(solid('climb', 'icing', wallX, wallX + 1.5, y0 - drop - 1, y0 + wallTop, z1 + 1.5, z0 - wallFrom, { noMount: true }))
      next = { kind: 'solid', look: 'purple' }
      const y = y0 + 3
      route.push([0, wallX - 0.8, y0, z0 - wallFrom - 2], [2, wallX, y, p1], [2, wallX, y, r0 - 1], [0, wallX - 1.5, y0, r1 + rest / 2], [2, wallX, y, r1 + 2], [2, wallX, y, z1 + 2.6], [0, wallX - 1.5, y0, z1 + 1], [0, wallX - 1.5, y0, z1 - 2.5])
      // On the wall's west side (surface 2), pointing north.
      for (let z = z0 - wallFrom - 3; z > z1 + 3; z -= 8) arrows.push({ x: wallX, y: y0 + 4.2, z, s: 2, a: Math.PI / 2 })
    } else if (plan.build === 'frames') {
      const rowH = plan.h / plan.rows.length
      next = { kind: 'solid', look: 'white' }
      plan.rows.forEach(([a, b], r) => {
        const y = y0 + r * rowH
        const cells = [[0, a, 'glass'], [a, b + 1, 'climb'], [b + 1, FRAME_COLS, 'glass']]
        for (const [from, to, kind] of cells) {
          if (from === to) continue
          list.push(solid(kind, kind === 'glass' ? 'glass' : 'frame', -W + from * COL_W, -W + to * COL_W, y, y + rowH, z1, z1 + 0.8))
        }
      })
      // The route turns in the middle of each wide row.
      let col = plan.rows[0][0]
      plan.rows.forEach(([a, b], r) => {
        const y = y0 + (r + 0.5) * rowH
        if (a !== b) {
          const to = col === a ? b : a
          route.push([3, frameColX(col), y, z1 + 0.8], [3, frameColX(to), y, z1 + 0.8])
          arrows.push({ x: (frameColX(col) + frameColX(to)) / 2, y, z: z1 + 0.8, s: 3, a: to > col ? Math.PI / 2 : -Math.PI / 2 })
          col = to
        } else if (r % 2 === 0 || r === plan.rows.length - 1) arrows.push({ x: frameColX(col), y, z: z1 + 0.8, s: 3, a: 0 })
      })
      route.push([3, frameColX(col), y1, z1 + 0.8])
    } else {
      route.push([3, 0, y1, z1])
      up(0, z1, y0, y1)
    }

    const top = y0 + Math.max(plan.h, 6) + SIDE_RISE
    list.push(solid('solid', plan.side, -W - 2, -W, below, top, z1, z0), solid('solid', plan.side, W, W + 2, below, top, z1, z0))

    stages.push({
      ...plan,
      index,
      z0,
      z1,
      y0,
      y1,
      arrows,
      route,
      /** The middle of the big STAGE lettering: on the wall you're about to climb, so you climb over it. */
      title: titleAt(plan, y0, z0, z1, arrows),
    })
    sections.push({ z0, z1, y0, solids: list, beams, winds })
    below = plan.build === 'traverse' || plan.build === 'leap' ? y0 - TRAVERSE.drop - 1 : y0 - 1
    face = next
    z0 = z1
    y0 = y1
  })

  // The summit: nothing left to climb, only the last WIN pads.
  const list = []
  const z1 = z0 - 26
  floorBlock(list, { floor: 'gold' }, z0, z1)
  list.push(
    solid('solid', 'goldWall', -W - 2, -W, below, y0 + 6, z1, z0),
    solid('solid', 'goldWall', W, W + 2, below, y0 + 6, z1, z0),
    solid('solid', 'goldWall', -W - 2, W + 2, below, y0 + 6, z1 - 2, z1),
  )
  sections.push({ z0, z1, y0, solids: list, beams: [], winds: [] })
  return { stages, sections }
}

const built = buildStages()
export const STAGES = built.stages
/** The climb in slices: one per stage, then the summit. */
export const SECTIONS = built.sections
export const LOBBY_SOLIDS = lobbySolids()
export const SUMMIT = SECTIONS[SECTIONS.length - 1]

/** Which section of the climb `z` is in; -1 is the lobby. */
export function sectionAt(z) {
  if (z > LOBBY.minZ) return -1
  for (let i = 0; i < SECTIONS.length; i += 1) if (z > SECTIONS[i].z1) return i
  return SECTIONS.length - 1
}

/** Every solid within reach from section `i` (its own and its neighbours'). */
const NEAR = Array.from({ length: SECTIONS.length + 1 }, (_, k) =>
  [k - 2, k - 1, k].flatMap((i) => (i === -1 ? LOBBY_SOLIDS : (SECTIONS[i]?.solids ?? []))),
)
export const solidsNear = (z) => NEAR[sectionAt(z) + 1]

/** Those that slide or blink, with where they belong. */
const HOMES = new Map(SECTIONS.flatMap((s) => s.solids).filter((s) => s.move || s.blink).map((s) => [s, { minX: s.minX, maxX: s.maxX }]))
const MOVING = NEAR.map((list) => list.filter((s) => HOMES.has(s)))
/** Where a block that isn't there waits: out of everyone's reach. */
export const GONE = 1000

/** How far solid `s` is at time `t` from where it was built: GONE while it isn't there. */
export const shiftOf = (s, t) => (s.move ? slideAt(s.move, t) : isThere(s.blink, t) ? 0 : GONE)

/** Puts everything that moves within reach of `z` where it is at time `t` (hazards.js). */
export function moveWorld(z, t) {
  const list = MOVING[sectionAt(z) + 1]
  for (let i = 0; i < list.length; i += 1) {
    const s = list[i]
    const home = HOMES.get(s)
    const shift = shiftOf(s, t)
    s.minX = home.minX + shift
    s.maxX = home.maxX + shift
  }
}

/** Where you start stage `i`: at the south end of its floor, just past the edge. */
export const stageStart = (i) => ({ x: 0, y: SECTIONS[i].y0, z: SECTIONS[i].z0 - 3 })

/** The top of whatever is under (x, z), no higher than `maxY`; -Infinity over nothing. */
export function groundUnder(x, z, maxY, list = solidsNear(z)) {
  let best = -Infinity
  for (let i = 0; i < list.length; i += 1) {
    const s = list[i]
    if (s.maxY > best && s.maxY <= maxY && x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) best = s.maxY
  }
  return best
}

/** Whether a body fits at (x, z): floor about as high as `y`, and nothing standing there. */
export function roomAt(x, y, z) {
  const list = solidsNear(z)
  if (Math.abs(groundUnder(x, z, y + 0.9, list) - y) > 0.9) return false
  for (let i = 0; i < list.length; i += 1) {
    const s = list[i]
    if (s.maxY > y + 0.95 && s.minY < y + 1.2 && x > s.minX - 0.4 && x < s.maxX + 0.4 && z > s.minZ - 0.4 && z < s.maxZ + 0.4) return false
  }
  return true
}

/** The WIN pad at a point: `{ stage, double }` (double = the purple x2 one), or null. */
export function winPadAt(x, y, z) {
  const s = sectionAt(z)
  if (s < 1 || Math.abs(y - SECTIONS[s].y0) > 1) return null
  if (Math.abs(z - (SECTIONS[s].z0 - PAD.z)) > PAD.half) return null
  if (Math.abs(Math.abs(x) - PAD.x) > PAD.half) return null
  return { stage: s - 1, double: x < 0 }
}

export const inLobby = (z) => z > LOBBY.minZ

/** Keeps a reported position inside the world, whatever a client sends. */
export function clampToWorld(x, y, z, out = {}) {
  const lobby = inLobby(z)
  const half = lobby ? LOBBY.maxX - 0.3 : HALF_W
  out.x = Math.min(half, Math.max(-half, x))
  out.z = Math.min(LOBBY.maxZ - 0.3, Math.max(SUMMIT.z1 + 0.3, z))
  out.y = Math.min(lobby ? LOBBY.wall + 3 : SUMMIT.y0 + 4, Math.max(-3, y))
  return out
}
