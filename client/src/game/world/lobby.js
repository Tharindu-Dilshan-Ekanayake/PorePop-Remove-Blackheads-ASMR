import { SphereGeometry } from 'three'

import { BODIES } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { BOARD, BODY_STANDS, LEADERBOARDS, LOBBY, LOBBY_SOLIDS, STAND, TREES } from '@shared/world'

import { STYLE } from '../materials'
import { PALETTE } from '../sceneStyle'
import { ICONS } from '../text/glyphs'
import { paintSolid } from './looks'
import { pave } from './paving'
import { buildTreadmills } from './treadmills'

const ball = new SphereGeometry(1, 8, 6)

/** Width of the lavender kerb round every path. */
const KERB = 0.45

/** The yard's ground, all of it: lawn, paths up the middle and across, the bodies' aisle. */
function ground() {
  const { minX, maxX, minZ, maxZ } = LOBBY
  const kerb = ([x0, x1, z0, z1]) => [x0 - KERB, x1 + KERB, z0 - KERB, z1 + KERB]
  const middle = [-4.6, 4.6, minZ, 30]
  const gate = [-10, 10, minZ, -30.5]
  const east = [4.6, 20.4, -4, 4]
  const aisle = [-35.6, -13.4, -26, 26]
  const west = [aisle[1] + KERB, -4.6, -4, 4]
  return pave(
    [minX, maxX, minZ, maxZ],
    [
      { at: [minX, maxX, minZ, maxZ], color: PALETTE.lawn, style: STYLE.LAWN },
      ...[middle, gate, east, aisle, west].map((at) => ({ at: kerb(at), color: PALETTE.pathEdge })),
      { at: aisle, color: PALETTE.aisle },
      ...[middle, gate, east, west].map((at) => ({ at, color: PALETTE.path })),
    ],
  )
}

function tree(set, { x, z, s }) {
  set.addOn(x, 0, z, 1.5 * s, 3.4 * s, 1.5 * s, PALETTE.trunk)
  set.addOn(x, 3 * s, z, 5 * s, 3.6 * s, 5 * s, PALETTE.leaf)
  set.addOn(x, 6.6 * s, z, 3.4 * s, 2 * s, 3.4 * s, PALETTE.leafDark)
  set.addOn(x, 8.6 * s, z, 1.7 * s, 1 * s, 1.7 * s, PALETTE.leaf)
}

export const BOARD_LOOKS = {
  wins: { title: 'Most Wins', frame: '#ffcf1c', face: '#ff9f12', trim: '#ff8a00' },
  rebirths: { title: 'Most Rebirths', frame: '#e23cff', face: '#a81fd6', trim: '#8a12b8' },
  playtime: { title: 'Most Playtime', frame: '#24a8ff', face: '#1573d8', trim: '#0f58b0' },
}

/** How a sign's words lean back on its board. */
export const SIGN_TILT = 0.55
export const signAt = (stand) => ({ x: stand.x, y: 0.95, z: stand.z + STAND.d / 2 - 0.25 })

/**
 * The yard: walls, trees, treadmills, body stands and leaderboard frames. Boxes into
 * `set`, round things into `props`, words that never change into `text`. Returns the
 * ground, a geometry of its own.
 */
export function buildLobby(set, props, text) {
  for (const solid of LOBBY_SOLIDS) {
    paintSolid(solid, set, set)
    if (solid.look !== 'yardWall') continue
    // Grass along the top of the walls.
    const w = solid.maxX - solid.minX
    const d = solid.maxZ - solid.minZ
    set.addOn((solid.minX + solid.maxX) / 2, LOBBY.wall, (solid.minZ + solid.maxZ) / 2, w + (w > d ? 0 : 0.7), 0.7, d + (d > w ? 0 : 0.7), PALETTE.lip)
  }

  // Pale chevrons along the path, pointing the way.
  for (const s of [-1, 1]) for (let i = 0; i < 6; i += 1) set.add(s * 0.82, 0, 20 - i * 9, 0.5, 0.06, 2.3, '#fdf3a4', STYLE.SMOOTH, s * 0.85)

  // The body shelves: a white block for each.
  BODY_STANDS.forEach((s, i) => {
    const body = BODIES[i]
    if (s.premium) {
      set.addOn(s.x, 0, s.z, 6.8, 0.16, 6.8, body.color, STYLE.GLOW)
      set.addOn(s.x, 0, s.z, 6, 0.3, 6, '#1d2036', STYLE.STARS)
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2
        props.add(ball, { position: [s.x + Math.cos(a) * 3.1, 1.1 + (k % 3) * 0.9, s.z + Math.sin(a) * 3.1], scale: 0.2, color: body.color, style: STYLE.GLOW })
      }
      const perks = `+${body.legs} LEGS • +${Math.round((body.grip - 1) * 100)}% GRIP • +${Math.round((body.speed - 1) * 100)}% SPEED`
      text.billboard({
        at: [s.x, 5.9, s.z],
        fade: 60,
        lines: [
          { text: body.tag, size: 0.6, fill: '#ffb02e' },
          { text: body.name.toUpperCase(), size: 1.35, fill: body.color },
          { text: perks, size: 0.55 },
          { parts: [{ text: 'ONLY ', rainbow: true }, { text: `${ICONS.trophy}${formatNumber(body.price)}`, fill: '#ffe53b' }], size: 0.95 },
        ],
      })
      return
    }
    set.addOn(s.x, 0, s.z, STAND.w, STAND.h, STAND.d, PALETTE.stand)
    const sign = signAt(s)
    set.add(sign.x, sign.y, sign.z, 5, 0.95, 0.12, '#23262f', STYLE.SMOOTH, 0, -SIGN_TILT)
    set.add(sign.x, sign.y + 0.02, sign.z + 0.04, 4.8, 0.76, 0.12, body.color, STYLE.SMOOTH, 0, -SIGN_TILT)
    for (const k of [-1, 1]) set.addOn(sign.x + k * 1.7, STAND.h, sign.z - 0.1, 0.14, 0.4, 0.14, '#3a3d48', STYLE.SMOOTH)
  })

  for (const board of LEADERBOARDS) {
    const look = BOARD_LOOKS[board.id]
    const { x, z, face } = board
    set.addOn(x, 0, z, BOARD.w + 2.6, 0.9, 3.4, look.frame)
    set.addOn(x, 0.9, z, BOARD.w + 1.4, 0.7, 2.5, look.trim)
    set.addOn(x, 1.6, z, BOARD.w + 0.8, BOARD.h + 0.7, 1.1, look.frame)
    set.add(x, 1.95 + BOARD.h / 2, z + face * 0.56, BOARD.w, BOARD.h, 0.06, look.face, STYLE.SMOOTH)
    set.addOn(x, 2.3 + BOARD.h, z, BOARD.w + 2, 0.8, 1.7, look.trim)
    set.addOn(x, 3.1 + BOARD.h, z, BOARD.w + 1.2, 0.5, 1.4, look.frame)
  }

  for (const t of TREES) tree(set, t)
  buildTreadmills(set, props, text)
  return ground()
}

/** The words on the body signs: names, and a price or OWNED. Redrawn as you unlock. */
export function buildBodySigns(text, owned) {
  const up = [0, Math.cos(SIGN_TILT), -Math.sin(SIGN_TILT)]
  const out = [0, Math.sin(SIGN_TILT), Math.cos(SIGN_TILT)]
  BODY_STANDS.forEach((s, i) => {
    if (s.premium) return
    const body = BODIES[i]
    const sign = signAt(s)
    const at = (dx) => [sign.x + dx, sign.y + 0.02 + out[1] * 0.12, sign.z + 0.04 + out[2] * 0.12]
    text.flat({ lines: [{ text: body.name.toUpperCase(), size: 0.62 }], at: at(-0.95), up, maxWidth: 2.7 })
    const have = owned.includes(body.id)
    text.flat({
      lines: [have ? { text: `${ICONS.check}OWNED`, size: 0.5, fill: '#a8ff5c' } : { text: `${ICONS.trophy}${formatNumber(body.price)}`, size: 0.58, fill: '#ffe53b' }],
      at: at(1.45),
      up,
      maxWidth: 1.7,
    })
  })
}
