import { CylinderGeometry } from 'three'

import { formatNumber } from '@shared/format'
import { HALF_W, PAD, SECTIONS, STAGES, SUMMIT } from '@shared/world'

import { PropBuilder } from '../blocks'
import { STYLE } from '../materials'
import { PALETTE } from '../sceneStyle'
import { ICONS } from '../text/glyphs'
import { dressSummit, dressUp, lipOf } from './decor'
import { LOOKS, paintSolid } from './looks'

const NUMBER = '#ffe21f'

/** A wooden board on two posts with a hint on it, facing south. */
function hintBoard(set, text, x, y, z, words) {
  set.addOn(x, y + 1.5, z, 7.4, 3.2, 0.5, PALETTE.signPost)
  set.addOn(x, y + 1.8, z + 0.2, 6.8, 2.6, 0.3, PALETTE.signBoard)
  for (const s of [-1, 1]) set.addOn(x + s * 2.6, y, z - 0.05, 0.7, 1.6, 0.5, PALETTE.signPost)
  // As many lines as it takes to keep the letters big.
  const lines = []
  for (const word of words.split(' ')) {
    const last = lines[lines.length - 1]
    if (last && last.length + word.length < 17) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  const size = Math.min(0.78, 2.3 / lines.length)
  text.flat({ lines: lines.map((line) => ({ text: line, size })), at: [x, y + 3.1, z + 0.4], maxWidth: 6.4, gap: 1 })
}

/** Flat things on a floor or a wall stand this far off it: any closer and they flicker. */
const PROUD = 0.04

/** A window with white frames on a wall facing south. */
function window4(set, x, y, z, w = 3.4, h = 3.8) {
  set.add(x, y, z, w + 0.7, h + 0.7, 0.3, '#eef4ff')
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) set.add(x + (sx * (w + 0.2)) / 4, y + (sy * (h + 0.2)) / 4, z + 0.12, w / 2 - 0.2, h / 2 - 0.2, 0.3, '#3fc0f8', STYLE.STUDS)
}

/** What goes with the shape of a stage's wall; what it's about is in decor.js. */
const DECOR = {
  podium(set, s) {
    // Water either side of the grass.
    for (const k of [-1, 1]) set.addOn(k * (HALF_W - 1.2), s.y0, (s.z0 - 13 + s.z1) / 2, 2.4, PROUD, s.z0 - 13 - s.z1, '#4cc8f0', STYLE.WATER)
  },
  ledge(set, s) {
    set.addOn(0, s.y0, s.z1 + 5.05, 3.2, 5.6, 0.3, '#eef4ff')
    set.addOn(0, s.y0, s.z1 + 5.2, 2.5, 5, 0.25, '#7a4a22')
    set.addOn(0, s.y0, s.z1 + 12, 10, PROUD, 14, '#c98d52', STYLE.PLANK)
    for (const x of [-10, 10]) window4(set, x, s.y0 + 4.8, s.z1 + 5.05)
    for (const x of [-10.1, 10.1]) window4(set, x, s.y0 + 23, s.z1 + 0.05)
  },
  strip(set, s) {
    for (const k of [-1, 1]) set.addOn(k * 5.6, s.y0, s.z1 + 1.3, 0.5, s.h - 0.7, 2.4, '#7d561c')
  },
  roof(set, s) {
    const { under, depth } = s.roof
    const front = s.z1 + depth
    const candy = s.index === 8
    // Tiles on top and down over the edge, a pale board under them.
    set.addOn(0, s.y1, (s.z1 + front) / 2, HALF_W * 2, PROUD, depth, candy ? '#ff5fa8' : '#d8263a')
    set.addOn(0, s.y1 - 0.5, front + 0.06, HALF_W * 2, 0.5 + PROUD, 0.12, candy ? '#ff5fa8' : '#c21f33')
    set.addOn(0, s.y0 + under, front + PROUD / 2, HALF_W * 2, s.y1 - s.y0 - under - 0.5, PROUD, '#d6ece6')
    for (const x of [-10, 10]) window4(set, x, s.y0 + under * 0.45, s.z1 + 0.05)
  },
  frames() {},
}

/** What shoots the beams, at both ends of each, and the fans the wind comes from. */
function machines(set, { beams, winds }) {
  for (const b of beams) {
    for (const k of [-1, 1]) {
      set.add(k * (HALF_W - 0.35), b.y, b.z, 0.7, 1.3, 1, '#2b3044', STYLE.SMOOTH)
      set.add(k * (HALF_W - 0.75), b.y, b.z, 0.2, 0.7, 0.6, '#ff5468', STYLE.GLOW)
    }
  }
  for (const w of winds) {
    const x = -Math.sign(w.force) * (HALF_W - 0.2)
    const y = (w.minY + w.maxY) / 2
    const z = w.z + 1.9
    set.add(x, y, z, 0.4, 3.6, 3.2, '#e9f1fb', STYLE.SMOOTH)
    for (const turn of [0, Math.PI / 3, (Math.PI * 2) / 3]) set.add(x + Math.sign(w.force) * 0.25, y, z, 0.16, 2.8, 0.6, '#2f7bff', STYLE.SMOOTH, 0, turn)
    set.add(x + Math.sign(w.force) * 0.32, y, z, 0.2, 0.7, 0.7, '#1b2b52', STYLE.SMOOTH)
  }
}

/** The pads' corners: a bright slab with a darker rim. */
function winPad(set, text, x, y, z, color, edge, words) {
  set.addOn(x, y, z, PAD.half * 2 + 0.5, 0.12, PAD.half * 2 + 0.5, edge)
  set.addOn(x, y, z, PAD.half * 2, 0.18, PAD.half * 2, color, STYLE.GLOW)
  // High enough to leave the hint board behind it to be read.
  text.billboard({ at: [x + Math.sign(x) * 0.7, y + 6.7, z], lines: words, fade: 70 })
}

/**
 * Section `i` of the climb: its solids and scenery as boxes in `set` (see-through ones in
 * `glass`), its lettering and arrows in `text`.
 */
export function buildSection(i, set, glass, text) {
  const section = SECTIONS[i]
  for (const solid of section.solids) paintSolid(solid, set, glass)

  const s = STAGES[i]
  // Grass along the top of the side walls, and of the wall you climbed to get here.
  const sides = section.solids.filter((b) => b.maxX - b.minX === 2 && b.maxZ === section.z0 && b.minZ === section.z1)
  for (const b of sides) set.addOn((b.minX + b.maxX) / 2, b.maxY, (b.minZ + b.maxZ) / 2, 2.5, 0.5, b.maxZ - b.minZ, s ? (lipOf(i) ?? PALETTE.lip) : '#fff2b0')

  if (i > 0) {
    const won = STAGES[i - 1]
    const z = section.z0 - PAD.z
    const plural = won.wins > 1 ? 'S' : ''
    winPad(set, text, PAD.x, section.y0, z, PALETTE.win, PALETTE.winEdge, [{ text: `${ICONS.trophy}+${formatNumber(won.wins)} WIN${plural}`, size: 1, fill: '#ffd21f' }])
    winPad(set, text, -PAD.x, section.y0, z, PALETTE.winDouble, PALETTE.winDoubleEdge, [
      { text: '2X WINS FOREVER', size: 0.62, fill: '#ff9df5' },
      { text: `${ICONS.trophy}+${formatNumber(won.wins * 2)} WINS`, size: 1, fill: '#e07dff' },
    ])
  }

  if (!s) {
    const { z0, z1, y0 } = SUMMIT
    text.flat({ lines: [{ text: 'THE SUMMIT!', size: 3.4, fill: '#ffffff', fill2: '#ffe27a' }], at: [0, y0 + 3.2, z1 + 0.06], maxWidth: 21 })
    set.addOn(0, y0, (z0 + z1) / 2 - 5, 6, 0.8, 6, '#ffffff')
    set.addOn(0, y0 + 0.8, (z0 + z1) / 2 - 5, 4, 0.8, 4, '#ffe27a')
    dressSummit(set, SUMMIT)
    return
  }

  DECOR[s.build]?.(set, s)
  dressUp(set, s, sides[0].maxY)
  machines(set, section)
  // Grass over the edge of the wall, in front of it. (Frames stand out further, and are bare.)
  const lip = s.build !== 'frames' && LOOKS[s.wall]?.lip
  if (lip) set.addOn(0, s.y1 - 0.7, s.z1 + 0.08, HALF_W * 2, 0.7, 0.16, lip)

  const { size = 1 } = s.title
  text.flat({
    at: [s.title.x, s.title.y, s.title.z],
    lines: [
      { text: `STAGE ${s.index + 1}`, size: 4.4 * size, fill: '#ffffff', fill2: '#c9d0da' },
      { parts: [{ text: 'Recommended Level ', fill: '#eef2f7' }, { text: String(s.level), fill: NUMBER }], size: 1.7 * size },
    ],
    maxWidth: 19,
    gap: 1.02,
  })
  // By the side wall, or it comes between you and the camera.
  if (s.sign) hintBoard(set, text, i === 0 ? -8.8 : -10.6, s.y0, i === 0 ? s.z0 - 5 : s.z0 - 17, s.sign)

  for (const a of s.arrows) {
    // None behind the title: they would show between its letters.
    if (a.s === 3 && Math.abs(a.x - s.title.x) < 10 && Math.abs(a.y - s.title.y) < (a.a === 0 ? 4.6 : 3.9) && s.title.z - a.z < 15) continue
    const c = Math.cos(a.a)
    const k = Math.sin(a.a)
    // On a wall facing south, up is up; under a roof "up" the arrow is on out to its edge.
    if (a.s === 3) text.arrow({ at: [a.x, a.y, a.z + (s.build === 'roof' && a.z > s.z1 ? 0.18 : 0.06)], right: [c, -k, 0], up: [k, c, 0], size: 2.6, fill: PALETTE.arrow })
    else if (a.s === 5) text.arrow({ at: [a.x, a.y - 0.06, a.z], right: [1, 0, 0], up: [0, 0, 1], size: 2.6, fill: PALETTE.arrow })
    else text.arrow({ at: [a.x - 0.06, a.y, a.z], right: [0, 1, 0], up: [0, 0, -1], size: 2.2, fill: PALETTE.arrow })
  }
}

/** Where the trophies turn over section `i`'s WIN pads: three to a pad. */
export function trophySpots(i) {
  if (i < 1) return []
  const { y0, z0 } = SECTIONS[i]
  const out = []
  for (const side of [-1, 1]) for (let k = 0; k < 3; k += 1) out.push([side * PAD.x + (k - 1) * 1.7, y0 + 1.1, z0 - PAD.z + (k === 1 ? -1.3 : 0.9)])
  return out
}

/** A low-poly trophy, gold, about a metre tall. */
export function trophyGeometry() {
  const p = new PropBuilder()
  const gold = '#ffc21f'
  p.add(new CylinderGeometry(0.42, 0.2, 0.62, 8), { position: [0, 0.38, 0], color: gold, style: STYLE.GLOW })
  p.add(new CylinderGeometry(0.09, 0.09, 0.28, 5), { position: [0, -0.02, 0], color: '#e89a10', style: STYLE.SMOOTH })
  p.box(0, -0.22, 0, 0.56, 0.18, 0.56, '#e89a10', STYLE.SMOOTH)
  for (const s of [-1, 1]) {
    p.box(s * 0.5, 0.52, 0, 0.26, 0.1, 0.12, gold, STYLE.GLOW)
    p.box(s * 0.6, 0.36, 0, 0.1, 0.36, 0.12, gold, STYLE.GLOW)
    p.box(s * 0.46, 0.2, 0, 0.26, 0.1, 0.12, gold, STYLE.GLOW)
  }
  return p.build()
}
