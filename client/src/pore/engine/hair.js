import { BufferAttribute, BufferGeometry } from 'three'

import { random } from './random'

/**
 * Hair, eyebrows, lashes and the spa headband, grown on whichever face is in the chair by
 * asking its Bvh where the skin is. All of one client's hair is a single mesh.
 */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const mix = (a, b, t) => a + (b - a) * t
const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Above 0 where hair grows: behind the hairline, and not on the ears. */
export function hairAt(x, y, z) {
  const ax = Math.abs(x)
  const ear = Math.hypot((ax - 0.86) / 0.3, (y - 0.08) / 0.36, (z + 0.12) / 0.3)
  if (ear < 1 && ax > 0.7) return -0.1
  return y * 0.8 - z * 0.6 - mix(0.33, 0.03, smooth(0.1, 0.74, ax))
}

export function scalpAttribute(geo) {
  const p = geo.getAttribute('position').array
  const out = new Uint8Array(p.length / 3)
  for (let i = 0; i < out.length; i++) out[i] = Math.round(smooth(-0.07, 0.07, hairAt(p[i * 3], p[i * 3 + 1], p[i * 3 + 2])) * 255)
  geo.setAttribute('aScalp', new BufferAttribute(out, 1, true))
}

/** How thick the hair stands, where its strands run from, and what hangs down. */
const STYLES = {
  bun: { thick: 0.09, pole: [0, 0.35, -0.94], wave: 0.02, bun: 0.36 },
  bob: { thick: 0.12, pole: [0, 0.98, -0.2], wave: 0.025, hang: 0.95 },
  long: { thick: 0.12, pole: [0, 0.98, -0.2], wave: 0.025, hang: 1.5 },
  puff: { thick: 0.14, pole: [0, 0.55, -0.83], wave: 0.035, bun: 0.66 },
  short: { thick: 0.11, pole: [0, 0.9, -0.44], wave: 0.035 },
  crop: { thick: 0.05, pole: [0, 0.9, -0.44], wave: 0.015 },
  afro: { thick: 0.42, pole: [0, 0.9, -0.44], wave: 0.05 },
}
/** Where a hat sits: on the band above the forehead, or (a crown) on top of the hair. */
export function hatSpot(bvh, styleName, crown) {
  const thick = STYLES[styleName].thick
  if (crown) {
    const h = bvh.cast(0, 4, -0.12, 0, -1, 0)
    return { y: (h ? 4 - h.t : 1.2) + thick - 0.02, z: -0.12, tilt: 0.12 }
  }
  const d = norm([0, SLOPE, 1])
  const h = bvh.cast(0, BAND[1] + d[1] * 4, BAND[2] + d[2] * 4, 0, -d[1], -d[2])
  const r = (h ? 4 - h.t : 0.9) + 0.03
  return { y: BAND[1] + d[1] * r + BAND_UP[1] * 0.1, z: BAND[2] + d[2] * r + BAND_UP[2] * 0.1, tilt: 0.2 }
}
const O = [0, 0.38, -0.12]
/** The headband's plane: through this point, rising towards the forehead. */
const BAND = [0, 0.33, -0.15]
const SLOPE = 0.66
const BAND_UP = norm([0, 1, -SLOPE])

class Builder {
  constructor() {
    this.pos = []
    this.nor = []
    this.side = []
    this.band = []
    this.sky = []
    this.index = []
  }
  vert(p, n, t, band, sky) {
    this.pos.push(...p)
    this.nor.push(...n)
    this.side.push(...t)
    this.band.push(band)
    this.sky.push(sky)
    return this.pos.length / 3 - 1
  }
  build() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3))
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3))
    geo.setAttribute('aSide', new BufferAttribute(new Float32Array(this.side), 3))
    geo.setAttribute('aBand', new BufferAttribute(new Float32Array(this.band), 1))
    geo.setAttribute('aSky', new BufferAttribute(new Float32Array(this.sky), 1))
    geo.setIndex(new BufferAttribute(new Uint16Array(this.index), 1))
    return geo
  }
}

/** The skin's distance from O in a direction, seen from outside. */
function skinAt(bvh, d) {
  const h = bvh.cast(O[0] + d[0] * 4, O[1] + d[1] * 4, O[2] + d[2] * 4, -d[0], -d[1], -d[2])
  return h ? 4 - h.t : 0.9
}

/** A grid of points into the builder, with smooth normals; `at(i, j)` gives [point, band, sky]. */
function grid(b, nu, nv, closed, at) {
  const P = []
  const first = b.pos.length / 3
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(at(closed && i === nu ? 0 : i, j, i))
  const get = (i, j) => P[(closed ? (i + nu) % nu : clamp(i, 0, nu)) * (nv + 1) + clamp(j, 0, nv)][0]
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const a = get(i - 1, j)
      const c = get(i + 1, j)
      const d = get(i, j - 1)
      const e = get(i, j + 1)
      const du = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
      const dv = [e[0] - d[0], e[1] - d[1], e[2] - d[2]]
      const [p, band, sky] = P[i * (nv + 1) + j]
      b.vert(p, norm(cross(dv, du)), norm(du), band, sky)
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const q = first + i * (nv + 1) + j
      b.index.push(q, q + 1, q + nv + 1, q + 1, q + nv + 2, q + nv + 1)
    }
  }
}

export function buildHair(bvh, marks, styleName, seed, fine) {
  const S = STYLES[styleName]
  const rnd = random(seed)
  const b = new Builder()
  const pole = norm(S.pole)
  const A = norm(cross([1, 0, 0], pole))
  const B = cross(pole, A)
  const NU = fine ? 84 : 60
  const NV = fine ? 20 : 14
  const phase = Array.from({ length: 4 }, () => rnd() * 6.3)

  // The cap: from the pole out to the hairline, where it tucks into the skin.
  const rays = []
  for (let i = 0; i < NU; i++) {
    const a = (i / NU) * Math.PI * 2
    const dir = (f) => {
      const c = Math.cos(f)
      const s = Math.sin(f)
      return [0, 1, 2].map((k) => pole[k] * c + (A[k] * Math.cos(a) + B[k] * Math.sin(a)) * s)
    }
    let end = 0.4
    for (; end < 2.9; end += 0.03) {
      const d = dir(end)
      const r = skinAt(bvh, d)
      const y = O[1] + d[1] * r
      if (hairAt(d[0] * r, y, O[2] + d[2] * r) < 0 || y < -0.62) break
    }
    rays.push({ dir, end })
  }
  const ends = rays.map((r) => r.end)
  rays.forEach((r, i) => (r.end = (ends[(i + 1) % NU] + ends[(i + NU - 1) % NU] + ends[i] * 2) / 4))
  grid(b, NU, NV, true, (i, j, raw) => {
    const t = j / NV
    const { dir, end } = rays[i]
    const d = dir(Math.max(t * (end + 0.03), 0.001))
    const a = (i / NU) * Math.PI * 2
    const skin = skinAt(bvh, d)
    // Thin towards the hairline, and held down where the band goes round.
    const off = dot(BAND_UP, [d[0] * skin - BAND[0], O[1] + d[1] * skin - BAND[1], O[2] + d[2] * skin - BAND[2]]) / 0.17
    const edge = Math.sqrt(clamp(1 - Math.pow(t, 6))) * (1 - 0.8 * Math.exp(-off * off)) * (off < 0 ? 0.45 : 1)
    const locks = Math.sin(a * 11 + phase[0] + t * 1.5) * 0.6 + Math.sin(a * 23 + phase[1] - t * 2) * 0.4
    const r = skin + (S.thick + locks * S.wave) * edge + 0.012 - smooth(0.9, 1, t) * 0.05
    return [[d[0] * r, O[1] + d[1] * r, O[2] + d[2] * r], raw / NU, mix(0.55, 1, edge)]
  })

  if (S.bun) {
    const c = [0, 1, 2].map((k) => O[k] + pole[k] * (skinAt(bvh, pole) + S.bun * 0.62))
    grid(b, fine ? 34 : 24, fine ? 16 : 12, true, (i, j, raw) => {
      const n = fine ? 34 : 24
      const a = (i / n) * Math.PI * 2
      const f = (j / (fine ? 16 : 12)) * Math.PI
      const twist = a + f * 0.8
      const r = S.bun * (1 + 0.05 * Math.sin(twist * 5 + phase[2]) + 0.02 * Math.sin(twist * 13))
      const d = [0, 1, 2].map((k) => pole[k] * Math.cos(f) + (A[k] * Math.cos(twist) + B[k] * Math.sin(twist)) * Math.sin(f))
      return [[0, 1, 2].map((k) => c[k] + d[k] * r * (k === 1 ? 0.92 : 1)), raw / n, 0.95]
    })
  }

  if (S.hang) {
    // Locks from behind one ear round to the other, over a few layers.
    const locks = fine ? 84 : 58
    for (let l = 0; l < locks; l++) {
      const layer = l % 3
      const a = mix(1.62, Math.PI * 2 - 1.62, (l + rnd() * 0.8) / locks)
      const d0 = [Math.sin(a), 0, Math.cos(a)]
      const top = 0.35 + rnd() * 0.12
      const d = norm([d0[0], top - O[1], d0[2]])
      const r0 = skinAt(bvh, d) + 0.05 + layer * 0.035
      const len = S.hang * (0.88 + rnd() * 0.2)
      const w = 0.115 + rnd() * 0.05
      const flick = (rnd() - 0.4) * 0.12
      const band = rnd()
      const t3 = [Math.cos(a), 0, -Math.sin(a)]
      grid(b, 3, 8, false, (i, j) => {
        const t = j / 8
        const u = i / 3 - 0.5
        const y = top - t * len
        // Never inside the neck or jaw.
        const h = bvh.cast(d0[0] * 4, y, -0.2 + d0[2] * 4, -d0[0], 0, -d0[2])
        const skin = h ? 4 - h.t : 0
        const r = Math.max(mix(r0 - 0.09 * (1 - smooth(0, 0.18, t)), r0 * 0.88, t) + Math.sin(t * 3) * 0.05 + flick * t * t, Math.min(skin, 1.0) + 0.04) + (0.25 - u * u) * 0.09
        const width = w * (1 - Math.pow(t, 7) * 0.9)
        return [[d0[0] * r + t3[0] * u * width * 2, y, -0.2 + d0[2] * r + t3[2] * u * width * 2], band + u * 0.05, mix(0.9, 0.5 + layer * 0.2, t)]
      })
    }
  }
  return b.build()
}

/** Brows and lashes: a few hundred single hairs, each one thin triangle. */
export function buildBrows(bvh, marks, { arch = 0.05, thick = 1, seed = 1, fine = false }) {
  const rnd = random(seed)
  const b = new Builder()
  const hair = (p, dir, n, len, w, curl) => {
    const s = norm(cross(dir, n))
    const m = [0, 1, 2].map((k) => p[k] + dir[k] * len * 0.55 + n[k] * curl * 0.7)
    const e = [0, 1, 2].map((k) => p[k] + dir[k] * len + n[k] * curl)
    const a = b.vert([0, 1, 2].map((k) => p[k] - s[k] * w), n, s, 0, 0.8)
    b.vert([0, 1, 2].map((k) => p[k] + s[k] * w), n, s, 0, 0.8)
    b.vert([0, 1, 2].map((k) => m[k] - s[k] * w * 0.7), n, s, 0, 0.8)
    b.vert([0, 1, 2].map((k) => m[k] + s[k] * w * 0.7), n, s, 0, 0.8)
    b.vert(e, n, s, 0, 0.8)
    b.index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a + 2, a + 3, a + 4)
  }
  const front = (x, y) => {
    const h = bvh.cast(x, y, 4, 0, 0, -1)
    return h ? 4 - h.t : 0.9
  }
  for (const side of [-1, 1]) {
    const eye = side > 0 ? marks.eyeL : marks.eyeR
    for (let i = 0; i < (fine ? 380 : 260); i++) {
      const t = Math.pow(rnd(), 0.85)
      const v = rnd() - 0.5
      const x = side * mix(0.14, 0.56, t)
      const half = 0.030 * thick * smooth(-0.12, 0.2, t) * (1 - smooth(0.5, 1.05, t) * 0.8)
      const y = eye[1] + 0.245 + arch * Math.sin(Math.min(t * 1.35, 1.5) * Math.PI * 0.62) - 0.09 * smooth(0.6, 1, t) + v * 2 * half
      const z = front(x, y)
      const e = 0.02
      const n = norm([front(x - e, y) - front(x + e, y), front(x, y - e) - front(x, y + e), 2 * e])
      const lean = mix(1.05, 0.2, smooth(0, 0.3, t)) - v * 0.55 - smooth(0.55, 1, t) * 0.5 + (rnd() - 0.5) * 0.12
      const d = norm([side * Math.cos(lean), Math.sin(lean), 0])
      const k = dot(d, n)
      hair([x, y, z + 0.002], norm([0, 1, 2].map((q) => d[q] - n[q] * k)), n, mix(0.042, 0.07, rnd()) * (1 - 0.3 * smooth(0.7, 1, t)), fine ? 0.0017 : 0.0024, 0.006)
    }
    // Lashes: along the lid's edge, out and down.
    // The lids meet where the skin folds in the most, a little under the middle of the eye.
    const BINS = 9
    const line = []
    for (let k = 0; k < BINS; k++) {
      const x = eye[0] + mix(-0.12, 0.12, k / (BINS - 1))
      let most = -1
      let y = eye[1] - 0.03
      for (let q = eye[1] - 0.1; q < eye[1] + 0.03; q += 0.004) {
        const fold = front(x, q + 0.016) + front(x, q - 0.016) - 2 * front(x, q)
        if (fold > most) {
          most = fold
          y = q
        }
      }
      line.push([x, y])
    }
    // The lid's edge is one smooth bow: the parabola that fits those points best.
    const sums = [0, 0, 0, 0, 0, 0, 0, 0]
    for (const [px, py] of line) {
      const q = px - eye[0]
      ;[1, q, q * q, q ** 3, q ** 4, py, py * q, py * q * q].forEach((s, k) => (sums[k] += s))
    }
    const [n0, s1, s2, s3, s4, t0, t1, t2] = sums
    const det = (a, b1, c, d, e, f, g, h, i) => a * (e * i - f * h) - b1 * (d * i - f * g) + c * (d * h - e * g)
    const D = det(n0, s1, s2, s1, s2, s3, s2, s3, s4)
    const fit = [det(t0, s1, s2, t1, s2, s3, t2, s3, s4) / D, det(n0, t0, s2, s1, t1, s3, s2, t2, s4) / D, det(n0, s1, t0, s1, s2, t1, s2, s3, t2) / D]
    if (side > 0) b.lash = [eye[0], ...fit]
    line.length = 0
    for (let k = 0; k < BINS; k++) {
      const q = mix(-0.145, 0.145, k / (BINS - 1))
      line.push([eye[0] + q, fit[0] + fit[1] * q + fit[2] * q * q, 0])
    }
    for (let i = 0; i < 58; i++) {
      const f = ((i + rnd() * 0.6) / 58) * (line.length - 1.001)
      const k = Math.floor(f)
      const p = [0, 1, 2].map((q) => mix(line[k][q], line[k + 1][q], f - k))
      const z = front(p[0], p[1]) + 0.002
      const out = (p[0] - eye[0]) / 0.17
      const d = norm([out * 0.55 + (rnd() - 0.5) * 0.25, -0.8, 0.55])
      hair([p[0], p[1], z], d, norm([0, 0.7, 0.7]), mix(0.024, 0.040, rnd()) * (0.8 + 0.45 * Math.abs(out)), fine ? 0.0013 : 0.0019, 0.012)
    }
  }
  const geo = b.build()
  geo.userData.lash = b.lash
  return geo
}

/** The towel band that keeps the hair off the face. */
export function buildBand(bvh) {
  const pos = []
  const nor = []
  const sky = []
  const index = []
  const N = 64
  const M = 10
  const c = BAND
  const slope = SLOPE
  const R = []
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    const d = norm([Math.sin(a), Math.cos(a) * slope, Math.cos(a)])
    const h = bvh.cast(c[0] + d[0] * 4, c[1] + d[1] * 4, c[2] + d[2] * 4, -d[0], -d[1], -d[2])
    const r = h ? 4 - h.t : 0.9
    R.push(r + 0.045 * smooth(0.35, 1.3, Math.abs(a > Math.PI ? a - Math.PI * 2 : a)))
  }
  // Behind an ear, not over it: what sticks out for less than a hand's breadth isn't the head.
  const by = (list, best) => list.map((_, i) => [-3, -2, -1, 0, 1, 2, 3].reduce((m, k) => best(m, list[(i + k + N) % N]), list[i]))
  R.splice(0, N, ...by(by(R, Math.min), Math.max))
  for (let t = 0; t < 2; t++) R.splice(0, N, ...R.map((r, i) => (R[(i + 1) % N] + R[(i + N - 1) % N] + r * 2) / 4))
  const up = BAND_UP
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2
    const d = norm([Math.sin(a), Math.cos(a) * slope, Math.cos(a)])
    for (let j = 0; j <= M; j++) {
      const f = (j / M) * Math.PI * 2
      const fold = 1 + 0.06 * Math.sin(a * 9) + 0.05 * Math.sin(a * 17 + 1)
      const x = Math.cos(f) * 0.055 * fold + 0.03
      const y = Math.sin(f) * 0.125 * fold
      for (let k = 0; k < 3; k++) pos.push(c[k] + d[k] * (R[i % N] + x) + up[k] * y)
      nor.push(...norm([0, 1, 2].map((k) => d[k] * Math.cos(f) + up[k] * Math.sin(f) * 0.5)))
      sky.push(0.75 + 0.25 * Math.cos(f))
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const q = i * (M + 1) + j
      index.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  geo.setAttribute('aSky', new BufferAttribute(new Float32Array(sky), 1))
  geo.setIndex(new BufferAttribute(new Uint16Array(index), 1))
  return geo
}
