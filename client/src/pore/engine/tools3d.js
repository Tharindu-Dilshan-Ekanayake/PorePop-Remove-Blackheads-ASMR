import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, Euler, LatheGeometry, Matrix4, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import { random } from './random'

/**
 * The tools, each one mesh. Tip at the origin, handle along +y, face towards +z; decimetres.
 * The alpha of a colour is how much that part mirrors: steel 0.9, plastic 0.15, cloth 0.
 */
const STEEL = ['#c3cede', 0.9]
const DARK = ['#7d8ba3', 0.85]
/** Fittings of soft gold. */
const GOLD = ['#dcc08c', 0.86]
const WHITE = ['#f4f3f1', 0.22]
const PEARL = ['#dfe6f2', 0.24]
const MINT = ['#8fd6c4', 0.2]
const CANDY = ['#c0122f', 0.26]

const CLOTH = ['#fbf9f2', 0]

function part(geo, [hex, shine], matrix) {
  const g = geo.index ? geo.toNonIndexed() : geo
  if (matrix) g.applyMatrix4(matrix)
  const c = new Color(hex)
  const n = g.getAttribute('position').count
  const a = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, shine], i * 4)
  g.setAttribute('color', new BufferAttribute(a, 4))
  g.deleteAttribute('uv')
  return g
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z)
const lathe = (points, seg = 18) => new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), seg)

/** A turned handle, from `y` up: a collar, fine grip rings, a slim body and a round end. */
function handle(y, color = PEARL, ring = STEEL, r = 0.05) {
  const rings = []
  for (let i = 0; i < 9; i++) rings.push(part(new TorusGeometry(r * 1.0, r * 0.09, 6, 22), ring, at(0, y + 0.15 + i * 0.045, 0, Math.PI / 2)))
  return [
    part(lathe([[0.012, y - 0.2], [0.018, y - 0.06], [r * 0.9, y + 0.0], [r * 1.12, y + 0.03], [r * 1.12, y + 0.085], [r, y + 0.1]], 22), ring),
    part(lathe([[r, y + 0.1], [r, y + 0.54], [r * 0.84, y + 0.66], [r * 0.9, y + 1.3]], 22), color),
    part(lathe([[r * 0.96, y + 1.28], [r * 0.98, y + 1.33], [r * 0.9, y + 1.35]], 22), GOLD),
    part(lathe([[r * 0.9, y + 1.34], [r * 0.84, y + 1.41], [r * 0.55, y + 1.46], [0.001, y + 1.475]], 22), color),
    ...rings,
  ]
}

/** A pillow: a box whose corners and faces are rounded off. */
function pillow(w, h, d, seg = 10) {
  const g = new BoxGeometry(2, 2, 2, seg, seg, 2)
  const p = g.getAttribute('position')
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const k = Math.pow(Math.pow(Math.abs(v.x), 5) + Math.pow(Math.abs(v.y), 5), 1 / 5) || 1
    const m = Math.max(Math.abs(v.x), Math.abs(v.y))
    const q = m / k
    const edge = Math.sqrt(Math.max(0, 1 - Math.pow(m, 6)))
    p.setXYZ(i, v.x * q * w, v.y * q * h, v.z * d * (0.35 + 0.65 * edge) + Math.sin(v.x * 5) * Math.sin(v.y * 4) * d * 0.12)
  }
  g.computeVertexNormals()
  return g
}

const MAKE = {
  loop: () => [part(new TorusGeometry(0.052, 0.0078, 12, 40), STEEL), part(lathe([[0.007, 0.055], [0.010, 0.18], [0.02, 0.25]]), STEEL), ...handle(0.43)],
  tweezers: () => {
    // Two sprung arms of polished steel: slim points, wide where you hold them.
    const arm = (s) => {
      const g = new CylinderGeometry(1, 1, 1.2, 10, 30)
      const p = g.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) + 0.6
        const t = Math.max(0, y / 1.2)
        const wide = 0.0055 + 0.022 * Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.5) ** 1.4 - 0.008 * Math.max(0, t - 0.7)
        const bow = Math.sin(Math.min(t, 1) * Math.PI) * 0.085 + 0.007 + 0.012 * (1 - t)
        p.setXYZ(i, s * bow + p.getX(i) * (0.005 + 0.006 * Math.min(1, t * 3)), y, p.getZ(i) * wide)
      }
      g.computeVertexNormals()
      return part(g, STEEL)
    }
    const grip = (s, y) => part(new BoxGeometry(0.005, 0.012, 0.036), DARK, at(s * (Math.sin((y / 1.2) * Math.PI) * 0.085 + 0.024), y, 0))
    return [arm(-1), arm(1), ...[-1, 1].flatMap((s) => [0.5, 0.54, 0.58, 0.62, 0.66].map((y) => grip(s, y))), part(lathe([[0.001, 1.1], [0.026, 1.12], [0.03, 1.16], [0.03, 1.24], [0.02, 1.28], [0.001, 1.29]], 18), GOLD)]
  },
  cloth: () => [
    part(pillow(0.26, 0.2, 0.05, 16), CLOTH),
    // Stitches round the edge.
    ...Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * Math.PI * 2
      const k = Math.pow(Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4, -0.25)
      return part(new BoxGeometry(0.026, 0.007, 0.006), ['#eec58c', 0], at(Math.cos(a) * k * 0.2, Math.sin(a) * k * 0.145, 0.047, 0, 0, Math.atan2(Math.cos(a) ** 3 * 0.145, -(Math.sin(a) ** 3) * 0.2)))
    }),
  ],
  // The clear cone and tank in front are buildGlass().
  vacuum: () => [
    part(new TorusGeometry(0.019, 0.004, 6, 18), DARK, at(0, 0.004, 0, Math.PI / 2)),
    part(new TorusGeometry(0.078, 0.009, 10, 30), GOLD, at(0, TANK_FROM, 0, Math.PI / 2)),
    part(lathe([[0.001, 0.5], [0.05, 0.502], [0.062, 0.515], [0.062, 0.6]], 24), WHITE),
    part(lathe([[0.086, 0.565], [0.101, 0.575], [0.104, 0.592], [0.101, 0.61], [0.09, 0.615]], 28), GOLD),
    part(lathe([[0.09, 0.61], [0.097, 0.63], [0.098, 1.24], [0.09, 1.255]], 28), CANDY),
    ...[0.7, 0.83, 0.96, 1.09].map((y) => part(lathe([[0.0975, y], [0.101, y + 0.006], [0.101, y + 0.05], [0.0975, y + 0.056]], 28), WHITE)),
    part(new SphereGeometry(0.022, 14, 10), GOLD, at(0, 1.195, 0.09)),
    part(lathe([[0.088, 1.25], [0.096, 1.262], [0.096, 1.28], [0.088, 1.292]], 28), GOLD),
    part(lathe([[0.09, 1.285], [0.09, 1.42], [0.074, 1.485], [0.04, 1.52], [0.001, 1.53]], 28), WHITE),
  ],
  spatula: () => {
    const g = new BoxGeometry(0.26, 0.26, 0.012, 12, 12, 1)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + 0.13
      const t = y / 0.26
      const w = 1 - Math.pow(Math.max(0, t - 0.55) / 0.45, 1.6) * 0.86
      p.setXYZ(i, p.getX(i) * w, y, p.getZ(i) * (0.4 + t) + (1 - t) * (1 - t) * 0.03 + p.getX(i) ** 2 * 1.6)
    }
    g.computeVertexNormals()
    return [part(g, STEEL), part(lathe([[0.017, 0.235], [0.014, 0.33], [0.014, 0.4], [0.02, 0.45]]), STEEL), ...handle(0.62, MINT)]
  },
  clay: (color) => brush(color),
  // A flat wooden stick, its end in honey-coloured wax.
  wax: () => {
    const stick = (w, h, d, y, bend = 0) => {
      const g = new BoxGeometry(2, 2, 2, 10, 24, 2)
      const p = g.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i)
        const round = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, Math.abs(t) - 1 + w / h) / (w / h), 2)))
        p.setXYZ(i, p.getX(i) * w * Math.max(round, 0.02), y + t * h, p.getZ(i) * d * (1 - 0.35 * p.getX(i) ** 2) + bend * Math.max(0, -t) ** 3)
      }
      g.computeVertexNormals()
      return g
    }
    const drop = new SphereGeometry(1, 22, 16)
    const p = drop.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      p.setXYZ(i, p.getX(i) * (0.082 - y * 0.012 + Math.sin(y * 5) * 0.006), 0.09 + y * 0.125, p.getZ(i) * (0.044 - y * 0.012) - 0.006)
    }
    drop.computeVertexNormals()
    return [
      part(stick(0.044, 0.52, 0.011, 0.54), ['#dcb685', 0.04]),
      // The grain of the wood, burnt in lightly.
      ...[-0.026, -0.008, 0.013, 0.029].map((x, i) => part(new BoxGeometry(0.0035, 0.6 - i * 0.08, 0.002), ['#c59c69', 0], at(x, 0.56 + i * 0.02, 0.0112 - Math.abs(x) * 0.05))),
      part(lathe([[0.047, 0.9], [0.05, 0.91], [0.05, 0.94], [0.047, 0.95]], 24).scale(1, 1, 0.3), GOLD),
      part(drop, ['#c97f1c', 0.2]),
    ]
  },
  gel: () => brush('#8fe0cb'),
  cream: () => brush('#fbf3e0'),
}
/** A soft spa brush, dipped in whatever it spreads. */
function brush(dip) {
  // Bristles: every other strip of the bundle a little darker, and the tips uneven.
  const hair = (radii, a, b, shine) => {
    const g = lathe(radii, 40).toNonIndexed()
    part(g, [a, shine])
    const c = g.getAttribute('color')
    const other = new Color(b)
    const p = g.getAttribute('position')
    for (let f = 0; f < p.count; f += 3) {
      const x = p.getX(f) + p.getX(f + 1) + p.getX(f + 2)
      const z = p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)
      if (Math.floor(((Math.atan2(z, x) + Math.PI) / Math.PI) * 20) % 2) for (let k = 0; k < 3; k++) c.setXYZ(f + k, other.r, other.g, other.b)
    }
    return g
  }
  return [
    part(lathe([[0.001, -0.012], [0.03, -0.008], [0.06, 0.012], [0.084, 0.05], [0.092, 0.095], [0.088, 0.112]], 28), [dip, 0.24]),
    hair([[0.087, 0.1], [0.084, 0.17], [0.07, 0.235], [0.054, 0.275]], '#f8e8d0', '#e6cda9', 0),
    part(lathe([[0.05, 0.262], [0.06, 0.268], [0.06, 0.285], [0.055, 0.292], [0.055, 0.355], [0.06, 0.362], [0.06, 0.378], [0.046, 0.386]], 26), GOLD),
    part(lathe([[0.045, 0.38], [0.036, 0.52], [0.034, 0.64], [0.046, 0.98], [0.043, 1.12]], 22), WHITE),
    part(lathe([[0.043, 1.115], [0.046, 1.125], [0.046, 1.15], [0.04, 1.16]], 22), GOLD),
    part(lathe([[0.041, 1.155], [0.034, 1.2], [0.018, 1.226], [0.001, 1.232]], 22), WHITE),
  ]
}

/** The pot a brush's stuff comes in, open. Only in the pictures of the menus. */
const JAR = { gel: ['#8fe0cb', MINT], cream: ['#fdf6e6', ['#f3b9a4', 0.22]], clay: [null, ['#f4f3f1', 0.22]], wax: ['#c97f1c', ['#b9c4d3', 0.8]] }
export function buildJar(id, color) {
  const [fill, wall] = JAR[id]
  const stuff = [fill ?? color, 0.24]
  return merge([
    part(lathe([[0.001, -0.3], [0.25, -0.3], [0.285, -0.27], [0.295, -0.1], [0.285, -0.04]], 36), wall),
    part(lathe([[0.285, -0.045], [0.305, -0.035], [0.305, 0.0], [0.285, 0.012], [0.262, 0.0], [0.262, -0.05]], 36), GOLD),
    part(lathe([[0.265, -0.03], [0.2, -0.012], [0.16, 0.03], [0.09, 0.035], [0.05, 0.075], [0.001, 0.085]], 32), stuff),
  ])
}

const TANK_FROM = 0.25
/** The vacuum's clear parts: a cone to the skin and the tank behind it. */
export const buildGlass = () => lathe([[0.017, 0], [0.022, 0.03], [0.074, TANK_FROM - 0.01], [0.081, TANK_FROM + 0.02], [0.086, 0.57]], 28)

/** How many bits the nozzle shows when the tank is full, and how many vertices each one is. */
export const BITS = 26
/** What the vacuum has swallowed: little bent plugs, drawn a few at a time as the tank fills. */
export function buildBits() {
  const rnd = random(5)
  const parts = []
  for (let i = 0; i < BITS; i++) {
    const g = new CylinderGeometry(0.0085, 0.011, 0.075, 7, 5).toNonIndexed()
    const p = g.getAttribute('position')
    const c = new Float32Array(p.count * 4)
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k)
      p.setX(k, p.getX(k) + y * y * 9)
      c.set(y > 0.025 ? [0.03, 0.018, 0.014, 0.1] : [0.86, 0.74, 0.4, 0.1], k * 4)
    }
    g.computeVertexNormals()
    g.deleteAttribute('uv')
    g.setAttribute('color', new BufferAttribute(c, 4))
    // From the far end of the tank forward, as a heap would lie.
    const y = 0.47 - Math.pow(i / BITS, 1.1) * 0.22
    const wide = 0.044
    const a = rnd() * 6.3
    const r = Math.sqrt(rnd()) * wide
    parts.push(g.applyMatrix4(at(Math.cos(a) * r, y, Math.sin(a) * r, rnd() * 3, rnd() * 3, rnd() * 3)))
  }
  const geo = mergeGeometries(parts)
  parts.forEach((g) => g.dispose())
  return geo
}

/** The folded towel everything ends up on, face up: x across, z towards us. */
export function buildTray() {
  const parts = [
    part(pillow(1.28, 0.95, 0.12, 14), ['#efe4d2', 0], at(0.03, -0.17, -0.02, -Math.PI / 2, 0, 0.03)),
    part(pillow(1.24, 0.92, 0.12, 14), ['#f3ead9', 0], at(0, -0.09, 0, -Math.PI / 2)),
    part(pillow(0.98, 0.68, 0.10, 14), ['#fdfcf8', 0], at(0, -0.03, 0, -Math.PI / 2)),
  ]
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))
  parts.forEach((g) => g.dispose())
  return geo
}

/** What a client's headband carries: soft shapes standing on top of the band. */
const HATS = {
  cat: () => [-1, 1].flatMap((s) => [ear(s * 0.42, 0.2, 0.3, 0.9), ear(s * 0.42, 0.12, 0.2, 0.62, 0.055)]),
  bunny: () => [-1, 1].flatMap((s) => [long(s * 0.26, 1, 0), long(s * 0.26, 0.62, 0.05)]),
  bow: () => [
    ...[-1, 1].map((s) => part(new SphereGeometry(0.2, 14, 10), ['#f58ea0', 0.1], at(s * 0.2, 0.12, 0.05, 0, 0, s * 0.35).scale(new Vector3(1.15, 0.8, 0.5)))),
    part(new SphereGeometry(0.085, 12, 8), ['#e0667c', 0.1], at(0, 0.1, 0.1)),
  ],
  frog: () =>
    [-1, 1].flatMap((s) => [
      part(new SphereGeometry(0.17, 16, 12), ['#8ccf7e', 0.08], at(s * 0.36, 0.1, 0)),
      part(new SphereGeometry(0.11, 14, 10), ['#ffffff', 0.12], at(s * 0.36, 0.13, 0.085)),
      part(new SphereGeometry(0.06, 12, 8), ['#2b2320', 0.3], at(s * 0.35, 0.14, 0.15)),
    ]),
  crown: () => [
    part(new CylinderGeometry(0.34, 0.3, 0.14, 24, 1, true), ['#ffcf5a', 0.75], at(0, 0.08, -0.05)),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2
      return part(new CylinderGeometry(0.001, 0.075, 0.18, 6), ['#ffcf5a', 0.75], at(Math.sin(a) * 0.335, 0.23, Math.cos(a) * 0.335 - 0.05))
    }),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2
      return part(new SphereGeometry(0.03, 8, 6), [i % 2 ? '#ff7f9f' : '#7fd4ff', 0.5], at(Math.sin(a) * 0.335, 0.09, Math.cos(a) * 0.335 - 0.05))
    }),
  ],
}
function ear(x, w, h, k, z = 0) {
  const g = lathe([[w, 0], [w * 0.82, h * 0.45], [w * 0.35, h * 0.88], [0.001, h]], 16)
  return part(g, [z ? '#ffb3b8' : '#fff4ea', 0], at(x, -0.03, z, 0, 0, -x * 0.55).scale(new Vector3(1, k, 0.42)))
}
function long(x, k, z) {
  const g = new SphereGeometry(0.13, 14, 14)
  return part(g, [z ? '#ffc2c8' : '#fff4ea', 0], at(x, 0.3, z, -0.1, 0, -x * 0.7).scale(new Vector3(k * 0.95, 2.6 * (z ? 0.8 : 1), 0.42)))
}
export function buildHat(id) {
  const parts = HATS[id]()
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))
  parts.forEach((g) => g.dispose())
  return geo
}

function merge(parts) {
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))
  parts.forEach((g) => g.dispose())
  return geo
}
export const buildTool = (id, color) => merge(MAKE[id](color))
