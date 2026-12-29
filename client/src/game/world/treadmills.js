import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three'

import { PRODUCTS, TREADMILLS } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { TREADMILL, treadmillZ } from '@shared/world'

import { STYLE } from '../materials'
import { ICONS } from '../text/glyphs'

/** The colours of each treadmill, north to south. */
const THEMES = [
  { frame: '#ffc21c', trim: '#9a5a1e', belt: '#7a3f16', light: '#fff2a0', floor: '#ffc21c', text: '#ffd84a' },
  { frame: '#e0243c', trim: '#f1f3f8', belt: '#474c58', light: '#ff5a72', floor: '#e0243c', text: '#ff6a7e' },
  { frame: '#ffd91c', trim: '#1c1d24', belt: '#1c1d24', light: '#ffe95c', floor: '#1c1d24', text: '#ffe53b' },
  { frame: '#123a5c', trim: '#1fd0ff', belt: '#0e2234', light: '#9af2ff', floor: '#0d2b45', text: '#5fe4ff' },
  { frame: '#2a1c16', trim: '#ff8a1c', belt: '#3a2114', light: '#ffb84a', floor: '#2a1c16', text: '#ffa62f' },
  { frame: '#3a1a78', trim: '#b24cff', belt: '#22104a', light: '#e2a8ff', floor: '#3a1a78', text: '#cf86ff' },
  { frame: '#f6f2ff', trim: '#ff9ad4', belt: '#ffffff', light: '#ffc6ea', floor: '#f6e6ff', text: '#ff8ed0' },
  { frame: '#0f2a20', trim: '#1fe08a', belt: '#0b1f18', light: '#7dffc4', floor: '#0f2a20', text: '#3dffa0' },
]

const disc = new CylinderGeometry(0.42, 0.42, 0.12, 10).rotateZ(Math.PI / 2)
const wheel = new CylinderGeometry(1, 1, 0.34, 12).rotateZ(Math.PI / 2)
const ring = new TorusGeometry(1, 0.2, 6, 16).rotateY(Math.PI / 2)
const ball = new SphereGeometry(1, 10, 7)
const arc = new TorusGeometry(1, 0.13, 4, 12, Math.PI).rotateY(Math.PI / 2)

/** What sits on top of each console, at (x, y, z). */
const TOPPERS = [
  // A gear.
  (p, x, y, z, t) => {
    p.add(wheel, { position: [x, y + 1.3, z], scale: [1, 1.15, 1.15], color: '#d9861c' })
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2
      p.box(x, y + 1.3 + Math.sin(a) * 1.25, z + Math.cos(a) * 1.25, 0.32, 0.42, 0.42, '#d9861c', STYLE.SMOOTH, [-a, 0, 0])
    }
    p.add(wheel, { position: [x - 0.12, y + 1.3, z], scale: [1, 0.42, 0.42], color: t.frame, style: STYLE.GLOW })
  },
  // A dumbbell.
  (p, x, y, z) => {
    p.box(x, y + 1, z, 0.24, 0.24, 3, '#c9ced8', STYLE.SMOOTH)
    for (const s of [-1, 1]) {
      p.box(x, y + 1, z + s * 0.95, 0.9, 1.5, 0.4, '#e0243c', STYLE.SMOOTH)
      p.box(x, y + 1, z + s * 1.38, 0.7, 1.1, 0.34, '#5a6172', STYLE.SMOOTH)
    }
  },
  // A wheel.
  (p, x, y, z, t) => {
    p.add(ring, { position: [x, y + 1.35, z], scale: 1.05, color: t.trim })
    for (let i = 0; i < 3; i += 1) p.box(x, y + 1.35, z, 0.2, 2, 0.26, t.frame, STYLE.GLOW, [(i * Math.PI) / 3, 0, 0])
  },
  // Rings of light.
  (p, x, y, z, t) => {
    p.add(ring, { position: [x, y + 1.35, z], scale: 1.05, color: t.trim, style: STYLE.GLOW })
    p.add(ball, { position: [x, y + 1.35, z], scale: 0.55, color: t.light, style: STYLE.GLOW })
  },
  (p, x, y, z, t) => {
    p.add(ring, { position: [x, y + 1.35, z], scale: 1.05, color: t.trim, style: STYLE.GLOW })
    p.add(ball, { position: [x, y + 1.35, z], scale: 0.5, color: t.light, style: STYLE.GLOW })
  },
  // A ringed planet.
  (p, x, y, z, t) => {
    p.add(ball, { position: [x, y + 1.4, z], scale: 0.85, color: '#a64cf5' })
    p.add(ring, { position: [x, y + 1.4, z], scale: [1.5, 0.3, 1.5], rotation: [0.35, 0, 0], color: t.light, style: STYLE.GLOW })
  },
  // A rainbow between two clouds.
  (p, x, y, z) => {
    for (const [i, c] of ['#ff4f6a', '#ffa21f', '#ffe53b', '#5af05a', '#3fc8ff', '#a86cff'].entries()) p.add(arc, { position: [x, y + 0.35, z], scale: [1, 1.9 - i * 0.24, 1.9 - i * 0.24], color: c, style: STYLE.GLOW })
    for (const s of [-1, 1]) {
      p.add(ball, { position: [x, y + 0.45, z + s * 1.45], scale: [0.5, 0.5, 0.7], color: '#ffffff' })
      p.add(ball, { position: [x, y + 0.75, z + s * 1.35], scale: 0.42, color: '#ffffff' })
    }
  },
  // A terminal.
  (p, x, y, z, t) => {
    p.box(x, y + 1.2, z, 0.4, 1.9, 2.5, t.belt, STYLE.SMOOTH)
    p.box(x - 0.22, y + 1.2, z, 0.06, 1.6, 2.2, '#04120c', STYLE.SMOOTH)
    p.box(x, y + 0.15, z, 0.5, 0.35, 0.8, t.trim, STYLE.GLOW)
  },
]

/** The eight treadmills: boxes into `set`, round parts into `props`, words into `text`. */
export function buildTreadmills(set, props, text) {
  TREADMILLS.forEach((mill, i) => {
    const t = THEMES[i]
    const z = treadmillZ(i)
    const { minX, height } = TREADMILL
    const end = 35.6
    const mid = (minX + end) / 2
    // The slab it stands on, then the deck and its belt.
    set.addOn(28.6, 0, z, 14.6, 0.1, TREADMILL.pitch - 0.5, t.floor, STYLE.STUDS)
    set.addOn(mid, 0, z, end - minX, height - 0.04, 4.6, t.frame, STYLE.STUDS)
    set.addOn(mid - 1.5, height - 0.05, z, end - minX - 3, 0.05, 3, t.belt, i === 6 ? STYLE.RAINBOW : STYLE.BELT)
    set.addOn(minX + 0.2, 0, z, 0.5, height + 0.04, 4.7, t.trim)
    for (const s of [-1, 1]) {
      set.addOn(mid - 1, height - 0.02, z + s * 1.9, end - minX - 2, 0.34, 0.62, t.frame)
      set.addOn(mid - 1, height + 0.3, z + s * 1.9, end - minX - 2.2, 0.06, 0.2, t.trim, STYLE.GLOW)
      // Handrails.
      set.addOn(29.6, height, z + s * 2, 0.26, 1.7, 0.26, t.trim)
      set.add(31.4, height + 1.75, z + s * 2, 4, 0.3, 0.34, t.frame)
      // The console's pillars.
      set.addOn(34, 0, z + s * 1.75, 1.3, 6, 0.8, t.frame)
      set.addOn(33.3, height, z + s * 1.75, 0.12, 5, 0.26, t.trim, STYLE.GLOW)
    }
    set.addOn(34.15, 0, z, 0.9, 5.6, 2.8, t.trim)
    set.addOn(34, 5.7, z, 1.8, 0.6, 5, t.frame)
    set.addOn(34, 6.3, z, 1.3, 0.3, 4.2, t.trim)
    // Its screen and the lights under it.
    set.add(33.68, 4.35, z, 0.1, 1.7, 2.4, '#101218', STYLE.SMOOTH)
    for (const [k, r] of [[-1, 0.85], [0, 1.1], [1, 0.85]]) props.add(disc, { position: [33.7, 2.6, z + k * 0.85], scale: r, color: t.light, style: STYLE.GLOW })
    TOPPERS[i](props, 34, 6.55, z, t)

    text.flat({ lines: [{ text: `x${mill.mult}`, size: 1.35, fill: t.text }], at: [33.6, 4.35, z], right: [0, 0, 1], maxWidth: 2.1 })
    if (i === 7) text.flat({ lines: [{ text: '</>', size: 1.2, fill: '#3dffa0' }], at: [33.74, 7.75, z], right: [0, 0, 1] })
    const lines = []
    if (mill.tag) lines.push({ text: mill.tag, size: 0.7, fill: t.text })
    lines.push({ text: `x${mill.mult} Legs`, size: 1.15, fill: t.text })
    if (mill.rebirths) lines.push({ text: `${ICONS.lock} ${mill.rebirths} Rebirth${mill.rebirths > 1 ? 's' : ''}`, size: 0.75 })
    else if (mill.sku) lines.push({ text: `${ICONS.trophy} ${formatNumber(PRODUCTS[mill.sku].wins)}`, size: 0.8 })
    text.billboard({ lines, at: [33.4, 11.2, z], fade: 75 })
  })
}
