/**
 * A small bounding-volume tree over a triangle mesh: where a ray meets the face, in a few
 * microseconds instead of a walk over all 35,000 triangles. Also used by
 * scripts/build-face.mjs to bake the shading. No three.js in here.
 */
const LEAF = 6

/** Puts the triangles of a stretch on their side of the one in the middle: a fifth of the work of sorting them. */
function halve(order, mid, axis, lo, hi, half) {
  while (lo < hi) {
    const x = mid[order[(lo + hi) >> 1] * 3 + axis]
    let i = lo
    let j = hi
    while (i <= j) {
      while (mid[order[i] * 3 + axis] < x) i++
      while (mid[order[j] * 3 + axis] > x) j--
      if (i > j) break
      const t = order[i]
      order[i++] = order[j]
      order[j--] = t
    }
    if (half <= j) hi = j
    else if (half >= i) lo = i
    else return
  }
}

export class Bvh {
  /** @param {Float32Array} pos xyz per vertex  @param {ArrayLike<number>} index three per triangle */
  constructor(pos, index) {
    this.pos = pos
    this.index = index
    const n = index.length / 3
    this.order = new Uint32Array(n)
    const mid = new Float32Array(n * 3)
    // Per triangle: min xyz, max xyz.
    const own = new Float32Array(n * 6)
    for (let t = 0; t < n; t++) {
      this.order[t] = t
      const a = index[t * 3] * 3
      const b = index[t * 3 + 1] * 3
      const c = index[t * 3 + 2] * 3
      for (let k = 0; k < 3; k++) {
        const x = pos[a + k]
        const y = pos[b + k]
        const z = pos[c + k]
        mid[t * 3 + k] = (x + y + z) / 3
        own[t * 6 + k] = Math.min(x, y, z)
        own[t * 6 + 3 + k] = Math.max(x, y, z)
      }
    }
    // Per node: min xyz, max xyz; and [right child or first triangle, triangle count (0 = branch)].
    this.box = new Float32Array(n * 2 * 6)
    this.info = new Uint32Array(n * 2 * 2)
    this.used = 0
    this.stack = new Uint32Array(64)
    this.hit = { t: 0, tri: -1, u: 0, v: 0 }
    this.build(0, n, mid, own)
  }

  build(from, to, mid, own) {
    const { box, info, order } = this
    const node = this.used++
    const b = node * 6
    box[b] = box[b + 1] = box[b + 2] = Infinity
    box[b + 3] = box[b + 4] = box[b + 5] = -Infinity
    for (let i = from; i < to; i++) {
      const t = order[i] * 6
      for (let k = 0; k < 3; k++) {
        if (own[t + k] < box[b + k]) box[b + k] = own[t + k]
        if (own[t + 3 + k] > box[b + 3 + k]) box[b + 3 + k] = own[t + 3 + k]
      }
    }
    if (to - from <= LEAF) {
      info[node * 2] = from
      info[node * 2 + 1] = to - from
      return node
    }
    let axis = 0
    for (let k = 1; k < 3; k++) if (box[b + 3 + k] - box[b + k] > box[b + 3 + axis] - box[b + axis]) axis = k
    const half = (from + to) >> 1
    halve(order, mid, axis, from, to - 1, half)
    this.build(from, half, mid, own)
    info[node * 2] = this.build(half, to, mid, own)
    info[node * 2 + 1] = 0
    return node
  }

  /** Nearest hit (or any hit, with `any`) closer than `far`; fills and returns `this.hit`, or null. */
  cast(ox, oy, oz, dx, dy, dz, far = Infinity, any = false) {
    const { box, info, order, pos, index, stack, hit } = this
    const ix = 1 / dx
    const iy = 1 / dy
    const iz = 1 / dz
    let best = far
    hit.tri = -1
    let top = 0
    stack[top++] = 0
    while (top) {
      const node = stack[--top]
      const b = node * 6
      const x0 = (box[b] - ox) * ix
      const x1 = (box[b + 3] - ox) * ix
      const y0 = (box[b + 1] - oy) * iy
      const y1 = (box[b + 4] - oy) * iy
      const z0 = (box[b + 2] - oz) * iz
      const z1 = (box[b + 5] - oz) * iz
      const near = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0)
      const away = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), best)
      if (near > away) continue
      const count = info[node * 2 + 1]
      if (!count) {
        stack[top++] = info[node * 2]
        stack[top++] = node + 1
        continue
      }
      const first = info[node * 2]
      for (let i = first; i < first + count; i++) {
        const t = order[i]
        const a = index[t * 3] * 3
        const p = index[t * 3 + 1] * 3
        const q = index[t * 3 + 2] * 3
        const e1x = pos[p] - pos[a]
        const e1y = pos[p + 1] - pos[a + 1]
        const e1z = pos[p + 2] - pos[a + 2]
        const e2x = pos[q] - pos[a]
        const e2y = pos[q + 1] - pos[a + 1]
        const e2z = pos[q + 2] - pos[a + 2]
        const hx = dy * e2z - dz * e2y
        const hy = dz * e2x - dx * e2z
        const hz = dx * e2y - dy * e2x
        const det = e1x * hx + e1y * hy + e1z * hz
        if (Math.abs(det) < 1e-12) continue
        const f = 1 / det
        const sx = ox - pos[a]
        const sy = oy - pos[a + 1]
        const sz = oz - pos[a + 2]
        const u = f * (sx * hx + sy * hy + sz * hz)
        if (u < 0 || u > 1) continue
        const kx = sy * e1z - sz * e1y
        const ky = sz * e1x - sx * e1z
        const kz = sx * e1y - sy * e1x
        const v = f * (dx * kx + dy * ky + dz * kz)
        if (v < 0 || u + v > 1) continue
        const d = f * (e2x * kx + e2y * ky + e2z * kz)
        if (d <= 1e-5 || d >= best) continue
        best = d
        hit.t = d
        hit.tri = t
        hit.u = u
        hit.v = v
        if (any) return hit
      }
    }
    return hit.tri < 0 ? null : hit
  }
}

/**
 * Collects the triangles whose boxes come within `r` of a point into `out` (three vertex
 * numbers each); returns how many numbers were written. For painting only what a brush touches.
 */
export function trianglesNear(bvh, x, y, z, r, out) {
  const { box, info, order, index, stack } = bvh
  const p = [x, y, z]
  let n = 0
  let top = 0
  stack[top++] = 0
  while (top) {
    const node = stack[--top]
    let d = 0
    for (let k = 0; k < 3; k++) {
      const under = box[node * 6 + k] - p[k]
      const over = p[k] - box[node * 6 + 3 + k]
      const e = Math.max(under, over, 0)
      d += e * e
    }
    if (d > r * r) continue
    const count = info[node * 2 + 1]
    if (!count) {
      stack[top++] = info[node * 2]
      stack[top++] = node + 1
      continue
    }
    const first = info[node * 2]
    if (n + count * 3 > out.length) return n
    for (let i = first; i < first + count; i++) {
      out[n++] = index[order[i] * 3]
      out[n++] = index[order[i] * 3 + 1]
      out[n++] = index[order[i] * 3 + 2]
    }
  }
  return n
}
