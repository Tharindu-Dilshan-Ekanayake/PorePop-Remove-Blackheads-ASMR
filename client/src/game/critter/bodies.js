import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import { toColor } from '../blocks'

/**
 * The bodies, segment by segment. A segment faces +Z (towards the head) with its feet on
 * y = 0; every body is one merged geometry with its colours baked into the vertices, so a
 * whole centipede - and everybody's of the same kind - is one instanced draw call.
 *
 * Which part a vertex belongs to is in `aPart`: the shader swings the legs, and shows the
 * collar only on the first segment and the tail only on the last (critterMaterial.js).
 */
export const PART = { BODY: 0, LEG_L: 1, LEG_R: 2, TAIL: 3, COLLAR: 4 }

/** From one segment's middle to the next, and the size of the ball. */
export const SPACING = 0.94
export const BALL = { x: 0.6, y: 0.53, z: 0.55, height: 0.92 }
/** Where the head sits on the first segment. */
export const NECK = { y: 1.3, z: 0.14 }
export const HIP = 0.62
/** Legs swing this far round for every metre walked (radians). */
export const STRIDE = 4.6
/** Running on a treadmill, as if at this speed (m/s). */
export const RUN_SPEED = 8
/** How fast legs paddle in the air (radians/s). */
export const PADDLE = 12

/**
 * How finely a segment is made: `ball` (around, along), `bead` for the small balls, `sides`
 * round a leg, and which rings of LEG and SHOE it goes through. FAR is for the centipedes
 * a good way off (creatures.js), on every preset.
 */
const DETAIL = {
  FAR: { ball: [7, 5], bead: [4, 2], sides: 4, leg: [0, 5], shoe: [0, 2], hip: false },
  LOW: { ball: [8, 6], bead: [5, 3], sides: 6, leg: [0, 2, 5], shoe: [0, 2], hip: true },
  MEDIUM: { ball: [12, 8], bead: [6, 4], sides: 7, leg: [0, 1, 3, 5], shoe: [0, 1, 2], hip: true },
  HIGH: { ball: [14, 10], bead: [7, 5], sides: 8, leg: [0, 1, 3, 4, 5], shoe: [0, 1, 2], hip: true },
}

/**
 * The right leg, from the hip down, as rings: [height, sideways, forward, half its width,
 * half its depth]. It comes out of the side of the ball, bulges at the knee and stands on a
 * shoe that sticks out in front.
 */
const LEG = [
  [0.68, 0.45, 0, 0.1, 0.11],
  [0.52, 0.56, 0.03, 0.135, 0.15],
  [0.42, 0.585, 0.045, 0.14, 0.155],
  [0.35, 0.59, 0.05, 0.13, 0.145],
  [0.24, 0.585, 0.02, 0.105, 0.12],
  [0.1, 0.58, 0, 0.095, 0.105],
]
const SHOE = [
  [0.17, 0.58, 0.005, 0.12, 0.13],
  [0.1, 0.59, 0.05, 0.15, 0.205],
  [0, 0.595, 0.065, 0.16, 0.24],
]
/** Where the leg bends: its height, and how far forward. */
export const KNEE = { y: 0.37, z: 0.03 }
/**
 * The leg takes the player's colour (critterMaterial.js), a little brighter than the light
 * down there would leave it; the shoe is a deeper shade of it.
 */
const LEG_PAINT = new Color(1.32, 1.32, 1.32)
const SHOE_PAINT = new Color(0.76, 0.79, 0.88)

const _m = new Matrix4()
const _q = new Quaternion()
const _p = new Vector3()
const _s = new Vector3()
const _e = new Euler()
const _d = new Vector3()
const _z = new Vector3(0, 0, 1)
const _y = new Vector3(0, 1, 0)

export class Builder {
  constructor() {
    this.parts = []
  }

  /**
   * `source` is indexed and stays so: triangles share their corners, which is a third of
   * the work for the GPU. `paint` is a colour, or a function of a face's middle (in the
   * source's own space); then only corners of the same colour are shared.
   */
  add(source, matrix, paint, part = PART.BODY) {
    const index = source.index.array
    const from = { position: source.getAttribute('position'), normal: source.getAttribute('normal') }
    const { position: pos } = from
    const corners = []
    const tints = []
    const used = new Map()
    const out = new Array(index.length)
    for (let i = 0; i < index.length; i += 3) {
      let c = paint
      if (typeof paint === 'function') {
        const [a, b, d] = [index[i], index[i + 1], index[i + 2]]
        c = paint((pos.getX(a) + pos.getX(b) + pos.getX(d)) / 3, (pos.getY(a) + pos.getY(b) + pos.getY(d)) / 3, (pos.getZ(a) + pos.getZ(b) + pos.getZ(d)) / 3)
      }
      for (let k = i; k < i + 3; k += 1) {
        const key = typeof paint === 'function' ? `${index[k]}${c}` : index[k]
        let v = used.get(key)
        if (v === undefined) {
          v = corners.length
          used.set(key, v)
          corners.push(index[k])
          tints.push(c)
        }
        out[k] = v
      }
    }
    const n = corners.length
    const g = new BufferGeometry()
    for (const [name, attribute] of Object.entries(from)) {
      const array = new Float32Array(n * 3)
      corners.forEach((v, i) => array.set([attribute.getX(v), attribute.getY(v), attribute.getZ(v)], i * 3))
      g.setAttribute(name, new BufferAttribute(array, 3))
    }
    const colors = new Float32Array(n * 3)
    tints.forEach((c, i) => toColor(c).toArray(colors, i * 3))
    g.setAttribute('color', new BufferAttribute(colors, 3))
    g.setAttribute('aPart', new BufferAttribute(new Float32Array(n).fill(part), 1))
    g.setIndex(out)
    g.applyMatrix4(matrix)
    this.parts.push(g)
    return this
  }

  at(source, position, scale, paint, part, rotation) {
    _q.identity()
    if (rotation) _q.setFromEuler(_e.set(...rotation))
    return this.add(source, _m.compose(_p.set(...position), _q, Array.isArray(scale) ? _s.set(...scale) : _s.setScalar(scale)).clone(), paint, part)
  }

  build() {
    const merged = mergeGeometries(this.parts, false)
    for (const part of this.parts) part.dispose()
    this.parts = []
    merged.computeBoundingSphere()
    return merged
  }
}

/** The point on the ball in direction (x, y, z), pushed `out` times its radius. */
function onBall(x, y, z, out = 1) {
  const l = Math.hypot(x, y, z)
  return [(x / l) * BALL.x * out, BALL.height + (y / l) * BALL.y * out, (z / l) * BALL.z * out]
}

/** A patch lying on the ball: a very shallow cone, seven triangles. */
const patch = new ConeGeometry(1, 0.12, 7, 1, true).rotateX(Math.PI / 2)
const spike = new ConeGeometry(1, 1, 4, 1, true).translate(0, 0.5, 0)
const box = new BoxGeometry(1, 1, 1)
/** The small balls, at the level of detail being built. */
let bead = null

/**
 * A closed tube down through `rings` (see LEG), `sides` round and square-ish rather than
 * round, on the side `s` (1 right, -1 left). `sole` closes the bottom.
 */
function tube(rings, sides, s, sole = false) {
  const points = []
  const index = []
  const ring = ([y, x, z, w, d]) => {
    for (let i = 0; i < sides; i += 1) {
      const a = ((i + 0.5) / sides) * Math.PI * 2
      const c = Math.cos(a)
      const n = Math.sin(a)
      const square = (t) => Math.sign(t) * Math.abs(t) ** 0.75
      points.push(x * s + square(n) * w * 1.08, y, z + square(c) * d * 1.08)
    }
  }
  rings.forEach((r, i) => {
    ring(r)
    if (i === 0) return
    for (let k = 0; k < sides; k += 1) {
      const a = (i - 1) * sides + k
      const b = (i - 1) * sides + ((k + 1) % sides)
      index.push(a, a + sides, b, b, a + sides, b + sides)
    }
  })
  if (sole) {
    // Its own corners, so the edge of the sole stays sharp.
    const first = points.length / 3
    ring(rings.at(-1))
    for (let k = 1; k < sides - 1; k += 1) index.push(first, first + k + 1, first + k)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Both legs, shoes and all; in `black` for the outline, which can do without the knee. */
function legs(b, detail, black) {
  const down = black && detail.leg.length > 3 ? [0, 2, 5] : detail.leg
  pair((s) => {
    const part = s < 0 ? PART.LEG_L : PART.LEG_R
    _m.identity()
    b.add(tube(down.map((i) => LEG[i]), detail.sides, s), _m, black ?? LEG_PAINT, part)
    b.add(tube(detail.shoe.map((i) => SHOE[i]), detail.sides, s, true), _m, black ?? SHOE_PAINT, part)
  })
}

function spot(b, dir, r, color, { stretch = 1, lift = 1 } = {}) {
  const [x, y, z] = onBall(...dir, 0.985 * lift)
  _d.set(dir[0] / BALL.x, dir[1] / BALL.y, dir[2] / BALL.z).normalize()
  _q.setFromUnitVectors(_z, _d)
  b.add(patch, _m.compose(_p.set(x, y, z), _q, _s.set(r * stretch, r, 0.75)).clone(), color)
}

function thorn(b, dir, r, length, color, { flat = 1, lean = null, out = 0.92 } = {}) {
  const [x, y, z] = onBall(...dir, out)
  _d.set(...(lean ?? dir)).normalize()
  _q.setFromUnitVectors(_y, _d)
  b.add(spike, _m.compose(_p.set(x, y, z), _q, _s.set(r * flat, length, r)).clone(), color)
}

const dot = (b, dir, r, color, out = 1) => b.at(bead, onBall(...dir, out), r, color)
const pair = (fn) => {
  fn(-1)
  fn(1)
}

/**
 * Each body: the ball's paint as a function of (x, y, z), `extra` bits, and the colours of
 * its collar and tail. z is along the body on a unit ball; (x, y) is only the direction
 * round it, so where a belly starts is a straight line along the ball's own edges.
 */
const LOOKS = {
  classic: {
    ball: (x, y) => (y < -0.18 ? '#f7ebb8' : '#ee4a22'),
    trim: '#c4141f',
    extra(b) {
      spot(b, [0, 1, -0.2], 0.33, '#a80f1c')
      pair((s) => spot(b, [s, 0.42, 0.25], 0.13, '#c4231f'))
    },
  },
  sprout: {
    ball: (x, y, z) => (y < -0.2 ? '#eef5c2' : z < -0.5 ? '#2c8f38' : '#4fcf45'),
    trim: '#1f7f35',
    extra(b) {
      spot(b, [0, 1, -0.35], 0.26, '#1f7f35')
      dot(b, [0, 1, 0.45], 0.13, '#c9f25a')
      pair((s) => {
        dot(b, [s * 0.5, 1, 0.1], 0.12, '#c9f25a')
        spot(b, [s, 0.15, -0.1], 0.15, '#2c8f38')
        thorn(b, [s * 0.35, 1, -0.5], 0.1, 0.3, '#b6ea46', { lean: [s * 0.9, 1, -0.3] })
      })
    },
  },
  buzz: {
    ball: (x, y, z) => (Math.abs(z) > 0.72 ? '#17171c' : y < -0.35 ? '#fff3c2' : '#ffdc1c'),
    trim: '#17171c',
    extra(b) {
      spot(b, [0, 1, 0], 0.36, '#17171c', { stretch: 1.1 })
      pair((s) => {
        spot(b, [s, 0.05, 0.1], 0.14, '#17171c')
        b.at(box, [s * 0.62, 1.55, -0.12], [0.75, 0.03, 0.34], '#e6f7ff', PART.BODY, [0, s * 0.3, s * 0.55])
      })
    },
  },
  reef: {
    ball: (x, y, z) => (y < -0.3 ? '#f1fffb' : y > 0.45 && z < 0.1 ? '#2fd9d2' : '#ff7a96'),
    trim: '#2fd9d2',
    extra(b) {
      pair((s) => {
        thorn(b, [s, 0.15, 0], 0.15, 0.42, '#2fd9d2')
        dot(b, [s * 0.42, 1, 0.42], 0.1, '#ffffff')
        spot(b, [s, 0.45, 0.45], 0.13, '#2fd9d2')
      })
      thorn(b, [0, 1, -0.25], 0.14, 0.4, '#2fd9d2')
    },
  },
  ironclad: {
    ball: (x, y, z) => (y < -0.3 ? '#dfe7f1' : z < -0.45 ? '#5f7594' : '#9db0c8'),
    trim: '#3f5270',
    extra(b) {
      spot(b, [0, 1, 0.05], 0.36, '#4f6584', { stretch: 1.15 })
      thorn(b, [0, 1, -0.3], 0.16, 0.45, '#33435c', { lean: [0, 1, -0.4] })
      pair((s) => {
        dot(b, [s * 0.75, 0.75, 0.4], 0.07, '#ffd92e')
        dot(b, [s * 0.75, 0.75, -0.35], 0.07, '#ffd92e')
        spot(b, [s, 0, 0], 0.18, '#5f7594')
      })
    },
  },
  toxin: {
    ball: (x, y) => (y < -0.25 ? '#c3f22e' : '#5a22c4'),
    trim: '#b9ee28',
    extra(b) {
      spot(b, [0.15, 1, 0.2], 0.2, '#cdf53a')
      spot(b, [-0.5, 0.8, -0.35], 0.14, '#cdf53a')
      pair((s) => {
        spot(b, [s, 0.35, 0.15], 0.17, '#cdf53a')
        thorn(b, [s * 0.4, 1, -0.45], 0.1, 0.26, '#37107f')
      })
    },
  },
  magma: {
    ball: (x, y, z) => (y < -0.45 ? '#ff5a1c' : Math.abs(z) > 0.78 ? '#ff2a1c' : '#25222b'),
    trim: '#ff3a1c',
    extra(b) {
      thorn(b, [0, 1, -0.1], 0.17, 0.5, '#131218', { lean: [0, 1, -0.35] })
      pair((s) => {
        spot(b, [s * 0.8, 0.7, 0.3], 0.14, '#ff8a1c')
        spot(b, [s, 0, -0.1], 0.16, '#ff3a1c')
        thorn(b, [s * 0.7, 0.9, -0.3], 0.12, 0.34, '#131218')
      })
    },
  },
  glacier: {
    ball: (x, y, z) => (y < -0.25 || Math.abs(z) > 0.66 ? '#f3fcff' : '#2f93f5'),
    trim: '#8ce8ff',
    extra(b) {
      thorn(b, [0, 1, 0], 0.13, 0.55, '#8ceaff')
      pair((s) => {
        thorn(b, [s * 0.4, 1, -0.15], 0.1, 0.42, '#c9f7ff', { lean: [s * 0.5, 1, -0.2] })
        thorn(b, [s, 0.1, 0], 0.17, 0.4, '#e6fbff', { lean: [s, 0.25, -0.5] })
      })
    },
  },
  stormfin: {
    ball: (x, y, z) => (y < -0.4 ? '#4fdcff' : z < -0.55 ? '#122a80' : '#2148c8'),
    trim: '#ffdf2a',
    extra(b) {
      thorn(b, [0, 1, 0.05], 0.4, 0.62, '#ffe02e', { flat: 0.16, lean: [0, 1, -0.5] })
      pair((s) => {
        spot(b, [s * 0.75, 0.75, 0.2], 0.12, '#ffe02e', { stretch: 0.5 })
        dot(b, [s, 0.15, 0.2], 0.08, '#4fe8ff')
        thorn(b, [s, -0.1, -0.2], 0.15, 0.34, '#ffe02e', { flat: 1, lean: [s, 0.1, -0.6] })
      })
    },
  },
  nightshade: {
    ball: (x, y, z) => (y < -0.35 ? '#3a2c58' : z > 0.7 ? '#9a2ee8' : '#1c1929'),
    trim: '#a93cff',
    extra(b) {
      thorn(b, [0, 1, 0.1], 0.12, 0.62, '#a93cff')
      pair((s) => {
        thorn(b, [s * 0.35, 1, -0.2], 0.11, 0.5, '#8424e0', { lean: [s * 0.3, 1, -0.3] })
        thorn(b, [s, 0.3, 0], 0.13, 0.42, '#a93cff', { lean: [s, 0.7, -0.2] })
      })
    },
  },
  sovereign: {
    ball: (x, y) => (y < -0.1 ? '#fffaea' : '#ffdb22'),
    trim: '#ffb400',
    extra(b) {
      for (const [x, z] of [[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.35], [0.3, -0.35]]) thorn(b, [x, 0.85, z], 0.12, 0.34, '#ffb400', { lean: [x * 0.6, 1, z * 0.6] })
      dot(b, [0, 1, 0.05], 0.14, '#ff1f5a', 1.08)
      pair((s) => {
        spot(b, [s, 0.35, 0.1], 0.17, '#38b6ff')
        spot(b, [s * 0.8, 0.1, 0.65], 0.1, '#ffffff')
      })
    },
  },
  nebula: {
    ball: (x, y, z) => (y < -0.4 ? '#6a2ee0' : z > 0.68 ? '#e02fd0' : '#211a86'),
    trim: '#ff5fe0',
    extra(b) {
      pair((s) => {
        thorn(b, [s * 0.35, 1, 0.1], 0.1, 0.6, '#ff5fe0', { lean: [s * 0.35, 1, 0.1] })
        spot(b, [s, 0.4, 0.1], 0.17, '#35e8f0')
        dot(b, [s, 0.75, -0.3], 0.1, '#ffffff', 1.25)
      })
      spot(b, [0, 1, -0.4], 0.17, '#35e8f0')
    },
  },
  hornet: {
    ball: (x, y, z) => (z < -0.1 ? '#17171c' : y < -0.4 ? '#fff3c2' : '#ffe01c'),
    trim: '#17171c',
    extra(b) {
      thorn(b, [0, 1, 0], 0.18, 0.5, '#17171c', { lean: [0, 1, -0.4] })
      pair((s) => {
        b.at(box, [s * 0.66, 1.62, 0], [0.85, 0.03, 0.36], '#dff6ff', PART.BODY, [0, s * 0.35, s * 0.6])
        thorn(b, [s, 0.1, -0.2], 0.12, 0.3, '#17171c', { lean: [s, 0.2, -0.5] })
      })
    },
  },
  leviathan: {
    ball: (x, y, z) => (y < -0.3 ? '#a6f0ff' : z < -0.5 ? '#0e2a56' : '#17508f'),
    trim: '#27e0f7',
    extra(b) {
      thorn(b, [0, 1, 0], 0.17, 0.62, '#27e0f7', { flat: 0.6, lean: [0, 1, -0.35] })
      pair((s) => {
        thorn(b, [s, 0.45, 0], 0.15, 0.5, '#27e0f7', { lean: [s, 0.6, -0.4] })
        spot(b, [s * 0.9, 0.2, 0.5], 0.13, '#27e0f7')
      })
    },
  },
  voidling: {
    ball: (x, y, z) => (y < -0.4 ? '#7a2be0' : z > 0.7 ? '#ff3cf0' : '#160e26'),
    trim: '#d63cff',
    extra(b) {
      thorn(b, [0, 1, 0.1], 0.13, 0.7, '#d63cff')
      pair((s) => {
        thorn(b, [s * 0.5, 1, -0.2], 0.12, 0.6, '#8a2be8', { lean: [s * 0.5, 1, -0.2] })
        thorn(b, [s, 0, 0], 0.14, 0.46, '#d63cff', { lean: [s, 0.35, -0.2] })
        dot(b, [s * 0.6, 0.6, 0.6], 0.09, '#ff6af5')
      })
    },
  },
}

/** One segment of body `id` at a level of detail (a name in DETAIL). */
export function segmentGeometry(id, level) {
  const look = LOOKS[id] ?? LOOKS.classic
  const detail = DETAIL[level] ?? DETAIL.LOW
  const b = new Builder()
  const ball = new SphereGeometry(1, ...detail.ball).rotateX(Math.PI / 2)
  bead = new SphereGeometry(1, ...detail.bead)
  const paint = (x, y, z) => look.ball(x / Math.hypot(x, y), y / Math.hypot(x, y), z)
  b.at(ball, [0, BALL.height, 0], [BALL.x, BALL.y, BALL.z], paint)
  look.extra(b)
  legs(b, detail)
  // The joint each leg turns in, in the body's own colour.
  if (detail.hip) pair((s) => b.at(bead, [s * 0.53, HIP + 0.02, 0], [0.13, 0.13, 0.15], look.trim))
  // The tail's two feelers, and the collar under the head.
  pair((s) => b.at(spike, [s * 0.16, BALL.height + 0.08, -0.4], [0.12, 0.95, 0.12], look.trim, PART.TAIL, [-1.25, 0, s * 0.45]))
  b.at(new CylinderGeometry(0.36, 0.5, 0.2, 8, 1, true), [0, NECK.y + 0.06, NECK.z], 1, look.trim, PART.COLLAR)
  return b.build()
}

/**
 * The black outline every segment of every body shares: the ball, legs and feelers,
 * drawn inside out a little bigger (critterMaterial.js pushes it out).
 */
export function outlineGeometry(level) {
  const detail = DETAIL[level] ?? DETAIL.LOW
  const b = new Builder()
  const ball = new SphereGeometry(1, ...(DETAIL[level === 'HIGH' ? 'MEDIUM' : level] ?? detail).ball).rotateX(Math.PI / 2)
  b.at(ball, [0, BALL.height, 0], [BALL.x, BALL.y, BALL.z], '#000000')
  legs(b, detail, '#000000')
  pair((s) => b.at(spike, [s * 0.16, BALL.height + 0.08, -0.4], [0.12, 0.95, 0.12], '#000000', PART.TAIL, [-1.25, 0, s * 0.45]))
  return b.build()
}

/** The round shadow under a segment, lying on whatever it walks on. */
export function shadowGeometry() {
  const g = new BufferGeometry()
  const r = 0.92
  // Clear of anything painted on a floor (`PROUD` in world/stages.js).
  const y = 0.07
  g.setAttribute('position', new BufferAttribute(new Float32Array([-r, y, -r, -r, y, r, r, y, r, r, y, -r]), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 1, 1, 0]), 2))
  g.setIndex([0, 1, 2, 0, 2, 3])
  return g
}

/**
 * Where each segment of a standing body goes: along +X, head end first, `bend` waving it
 * a little from side to side.
 */
export function standingPose(count, { x = 0, y = 0, z = 0, scale = 1, bend = 0.35 } = {}) {
  const out = []
  const q = new Quaternion()
  const up = new Vector3(0, 1, 0)
  for (let i = 0; i < count; i += 1) {
    const along = ((count - 1) / 2 - i) * SPACING * scale
    const wave = Math.sin(i * 1.15) * bend * scale
    const slope = Math.cos(i * 1.15) * bend * 1.15
    q.setFromAxisAngle(up, Math.PI / 2 + Math.atan(slope) * 0.8)
    out.push(new Matrix4().compose(new Vector3(x + along, y, z + wave), q, new Vector3(scale, scale, scale)))
  }
  return out
}

/**
 * A whole body of `count` segments standing still, merged: for the shelves. Its legs take
 * `legColor` as theirs.
 */
export function wholeBodyGeometry(id, level, count, matrices, legColor = '#79bdf5') {
  const segment = segmentGeometry(id, level)
  const tint = toColor(legColor)
  const parts = segment.getAttribute('aPart')
  const color = segment.getAttribute('color')
  for (let v = 0; v < parts.count; v += 1) {
    const part = parts.getX(v)
    if (part === PART.LEG_L || part === PART.LEG_R) color.setXYZ(v, color.getX(v) * tint.r, color.getY(v) * tint.g, color.getZ(v) * tint.b)
  }
  const pieces = []
  for (let i = 0; i < count; i += 1) {
    const only = (part) => (part !== PART.TAIL || i === count - 1) && (part !== PART.COLLAR || i === 0)
    pieces.push(pick(segment, only).applyMatrix4(matrices[i]))
  }
  segment.dispose()
  const merged = mergeGeometries(pieces, false)
  for (const piece of pieces) piece.dispose()
  return merged
}

/** The parts of a segment that `only(part)` lets through, without saying which is which. */
function pick(segment, only) {
  const parts = segment.getAttribute('aPart')
  const to = new Int32Array(parts.count).fill(-1)
  const kept = []
  for (let v = 0; v < parts.count; v += 1) if (only(parts.getX(v))) to[v] = kept.push(v) - 1
  const out = new BufferGeometry()
  for (const name of ['position', 'normal', 'color']) {
    const attribute = segment.getAttribute(name)
    const array = new Float32Array(kept.length * 3)
    kept.forEach((v, i) => array.set([attribute.getX(v), attribute.getY(v), attribute.getZ(v)], i * 3))
    out.setAttribute(name, new BufferAttribute(array, 3))
  }
  const index = []
  for (const v of segment.index.array) if (to[v] >= 0) index.push(to[v])
  out.setIndex(index)
  return out
}
