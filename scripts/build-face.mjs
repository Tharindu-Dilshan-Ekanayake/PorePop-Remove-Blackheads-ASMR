/**
 * Makes client/public/face/*: the six heads, the shirt and the hand, out of MakeHuman's base
 * mesh and face shapes (CC0, github.com/makehumancommunity/makehuman).
 *
 *   node scripts/build-face.mjs <folder with base.obj and t/*.target> [variant|parts|shape]
 *
 * Without a third argument it starts every part side by side. Units are decimetres, with the
 * origin in the middle of the head. Shading that never changes (soft shadow of the lamp, and how
 * much sky each point sees) is baked per vertex, so a weak phone gets it for free.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { Bvh } from '../client/src/pore/engine/bvh.js'

const [src, only] = process.argv.slice(2)
const OUT = fileURLToPath(new URL('../client/public/face/', import.meta.url))
const RACES = ['caucasian', 'african', 'asian']
const SEXES = ['female', 'male']
const VARIANTS = RACES.flatMap((r) => SEXES.map((s) => `${r}-${s}`))
/** Where the middle of the eyes ends up. Every shape has its own height, so this is what lines them up. */
const EYES = [0, 0.185, 0.795]
/** To the lamp: over the left shoulder of whoever looks at the face. */
const LAMP = norm([-0.42, 0.62, 0.72])

// --- vectors ---------------------------------------------------------------------------
function norm(a) {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const sub = (a, b) => add(a, b, -1)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// --- source ----------------------------------------------------------------------------
function readBase() {
  const v = []
  const vt = []
  const g = {}
  let cur
  for (const line of fs.readFileSync(path.join(src, 'base.obj'), 'utf8').split('\n')) {
    const p = line.trim().split(/\s+/)
    if (p[0] === 'v') v.push(p.slice(1, 4).map(Number))
    else if (p[0] === 'vt') vt.push(p.slice(1, 3).map(Number))
    else if (p[0] === 'g') cur = g[p[1]] ??= []
    else if (p[0] === 'f') cur.push(p.slice(1).map((c) => c.split('/').map((n) => n - 1)))
  }
  return { v, vt, g }
}
function applyTarget(v, name, w = 1) {
  for (const line of fs.readFileSync(path.join(src, 't', `${name}.target`), 'utf8').split('\n')) {
    if (!line.trim() || line[0] === '#') continue
    const p = line.trim().split(/\s+/).map(Number)
    for (let k = 0; k < 3; k++) v[p[0]][k] += p[k + 1] * w
  }
}
const center = (v, faces) => {
  const ids = [...new Set(faces.flat().map((c) => c[0]))]
  return ids.reduce((s, i) => add(s, v[i], 1 / ids.length), [0, 0, 0])
}

// --- Catmull-Clark, once ---------------------------------------------------------------
/** faces: quads of [vertex, uv]; `extra`: more numbers per vertex, smoothed the same way. */
function subdivide(P, UV, faces) {
  const dim = P[0].length
  const zero = () => new Array(dim).fill(0)
  const acc = (s, a, k = 1) => {
    for (let i = 0; i < dim; i++) s[i] += a[i] * k
    return s
  }
  const pts = P.map((p) => p.slice())
  const uvs = UV.map((p) => p.slice())
  const facePt = faces.map((f) => f.reduce((s, c) => acc(s, P[c[0]], 1 / f.length), zero()))
  const edges = new Map()
  const key = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`)
  faces.forEach((f, i) =>
    f.forEach((c, k) => {
      const d = f[(k + 1) % f.length]
      const id = key(c[0], d[0])
      const e = edges.get(id) ?? edges.set(id, { a: c[0], b: d[0], f: [] }).get(id)
      e.f.push(i)
    }),
  )
  const F = P.map(() => [zero(), 0])
  const R = P.map(() => [zero(), 0])
  const border = P.map(() => [])
  faces.forEach((f, i) => f.forEach((c) => (acc(F[c[0]][0], facePt[i]), F[c[0]][1]++)))
  for (const e of edges.values()) {
    const m = acc(acc(zero(), P[e.a], 0.5), P[e.b], 0.5)
    for (const x of [e.a, e.b]) (acc(R[x][0], m), R[x][1]++)
    if (e.f.length === 2) e.p = acc(acc(acc(zero(), m, 0.5), facePt[e.f[0]], 0.25), facePt[e.f[1]], 0.25)
    else {
      e.p = m
      border[e.a].push(m)
      border[e.b].push(m)
    }
    e.i = pts.push(e.p) - 1
  }
  P.forEach((p, i) => {
    const n = F[i][1]
    if (!n) return
    if (border[i].length) {
      if (border[i].length === 2) pts[i] = acc(acc(acc(zero(), p, 0.5), border[i][0], 0.25), border[i][1], 0.25)
      return
    }
    pts[i] = acc(acc(acc(zero(), F[i][0], 1 / n / n), R[i][0], 2 / n / n), p, (n - 3) / n)
  })
  const uvEdge = new Map()
  const uvMid = (a, b) => {
    const id = key(a, b)
    if (!uvEdge.has(id)) uvEdge.set(id, uvs.push([(UV[a][0] + UV[b][0]) / 2, (UV[a][1] + UV[b][1]) / 2]) - 1)
    return uvEdge.get(id)
  }
  const out = []
  faces.forEach((f, i) => {
    const fi = pts.push(facePt[i]) - 1
    const fu = uvs.push(f.reduce((s, c) => [s[0] + UV[c[1]][0] / f.length, s[1] + UV[c[1]][1] / f.length], [0, 0])) - 1
    const n = f.length
    for (let k = 0; k < n; k++) {
      const p = f[(k + n - 1) % n]
      const c = f[k]
      const q = f[(k + 1) % n]
      out.push([c, [edges.get(key(c[0], q[0])).i, uvMid(c[1], q[1])], [fi, fu], [edges.get(key(p[0], c[0])).i, uvMid(p[1], c[1])]])
    }
  })
  return { P: pts, UV: uvs, faces: out }
}

/** Quads with separate vertex and uv numbers -> one number per corner, triangles, smooth normals. */
function flatten({ P, UV, faces }) {
  const map = new Map()
  const vert = []
  const index = []
  const N = P.map(() => [0, 0, 0])
  const id = (c) => {
    const k = c[0] * 1e6 + c[1]
    if (!map.has(k)) map.set(k, vert.push(c) - 1)
    return map.get(k)
  }
  for (const f of faces) {
    const n = cross(sub(P[f[2][0]], P[f[0][0]]), sub(P[f[3][0]], P[f[1][0]]))
    for (const c of f) N[c[0]] = add(N[c[0]], n)
    const [a, b, c, d] = f.map(id)
    index.push(a, b, c, a, c, d)
  }
  return {
    index,
    pos: new Float32Array(vert.flatMap((c) => P[c[0]].slice(0, 3))),
    nor: vert.map((c) => norm(N[c[0]])),
    uv: vert.map((c) => UV[c[1]]),
    of: vert.map((c) => c[0]),
    P,
  }
}

// --- baking ----------------------------------------------------------------------------
/** Per vertex: how much of the lamp (a wide, soft one) and of the sky reaches it, 0-1. */
function bake(mesh, blockers = mesh, rays = 72) {
  const bvh = new Bvh(blockers.pos, blockers.index)
  const n = mesh.pos.length / 3
  const lamp = new Float32Array(n)
  const sky = new Float32Array(n)
  const golden = Math.PI * (3 - Math.sqrt(5))
  const side = norm(cross(LAMP, [0, 1, 0]))
  const up = cross(side, LAMP)
  for (let i = 0; i < n; i++) {
    const N = mesh.nor[i]
    const o = add([mesh.pos[i * 3], mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2]], N, 0.006)
    let open = 0
    let total = 0
    for (let r = 0; r < rays; r++) {
      const y = 1 - ((r + 0.5) / rays) * 2
      const s = Math.sqrt(1 - y * y)
      const d = [Math.cos(golden * r) * s, y, Math.sin(golden * r) * s]
      const c = dot(d, N)
      if (c <= 0.02) continue
      total += c
      if (!bvh.cast(...o, ...d, 2.2, true)) open += c
    }
    sky[i] = open / total
    let lit = 0
    for (let r = 0; r < 24; r++) {
      const q = Math.sqrt((r + 0.5) / 24) * 0.3
      const d = norm(add(add(LAMP, side, Math.cos(golden * r) * q), up, Math.sin(golden * r) * q))
      if (!bvh.cast(...o, ...d, 6, true)) lit++
    }
    lamp[i] = lit / 24
  }
  return { lamp, sky }
}

// --- files -----------------------------------------------------------------------------
/** One header line of JSON (padded to 4 bytes), then the arrays it names, each padded too. */
function write(name, meta, arrays) {
  const parts = []
  let at = 0
  const list = {}
  for (const [key, a] of Object.entries(arrays)) {
    const bytes = Buffer.from(a.buffer, a.byteOffset, a.byteLength)
    list[key] = [a.constructor.name, at, a.length]
    parts.push(bytes)
    at += bytes.length
    const pad = (4 - (at % 4)) % 4
    parts.push(Buffer.alloc(pad))
    at += pad
  }
  let head = JSON.stringify({ ...meta, arrays: list })
  head += ' '.repeat((4 - ((Buffer.byteLength(head) + 4) % 4)) % 4)
  const size = Buffer.alloc(4)
  size.writeUInt32LE(Buffer.byteLength(head))
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, `${name}.bin`), Buffer.concat([size, Buffer.from(head), ...parts]))
  if (meta.marks) console.log(name, 'eye', meta.marks.eyeL.map((x) => x.toFixed(2)).join(' '), 'nose', meta.marks.nose.map((x) => x.toFixed(2)).join(' '))
  console.log(name, fs.statSync(path.join(OUT, `${name}.bin`)).size, 'bytes')
}
const SCALE = 4.5
const packPos = (pos) => Int16Array.from(pos, (x) => Math.round(clamp(x / SCALE, -1, 1) * 32767))
const packNor = (nor) => Int8Array.from(nor.flat(), (x) => Math.round(x * 127))
const u8 = (a) => Uint8Array.from(a, (x) => Math.round(clamp(x) * 255))

// --- the head --------------------------------------------------------------------------
const NECK = 5.35
function headFaces({ v, g }) {
  return g.body.filter((f) => f.every((c) => v[c[0]][1] > NECK && Math.abs(v[c[0]][0]) < 0.95))
}
/** How many edges each vertex is from the slit between the lips. */
function lipRings(base, faces) {
  const main = faces.filter((f) => f.every((c) => inFace(base.vt[c[1]])))
  const count = new Map()
  for (const f of main) {
    f.forEach((c, k) => {
      const d = f[(k + 1) % 4]
      const id = [c[1], d[1]].sort((a, b) => a - b).join('_')
      count.set(id, [(count.get(id)?.[0] ?? 0) + 1, c, d])
    })
  }
  const ring = new Map()
  for (const [n, c, d] of count.values()) {
    if (n === 1) for (const x of [c, d]) if (Math.abs(base.vt[x[1]][0] - 0.909) < 0.03 && Math.abs(base.vt[x[1]][1] - 0.483) < 0.06) ring.set(x[0], 0)
  }
  for (let r = 0; r < 14; r++) {
    const next = []
    for (const f of main) {
      f.forEach((c, k) => {
        const d = f[(k + 1) % 4]
        if (ring.get(c[0]) === r && !ring.has(d[0])) next.push(d[0])
        if (ring.get(d[0]) === r && !ring.has(c[0])) next.push(c[0])
      })
    }
    next.forEach((i) => ring.set(i, r + 1))
  }
  return ring
}
const inFace = ([x, y]) => x > 0.63 && y > 0.14 && y < 0.83
/** The face's own patch of the uv sheet, spread out so that the nose and mouth get most of it. */
function paintUv([x, y]) {
  if (!inFace([x, y])) return [0.004, 0.004]
  const cx = 0.872
  const cy = 0.4835
  const dx = x - cx
  const dy = y - cy
  const r = Math.hypot(dx, dy)
  const k = r ? (0.485 * Math.pow(r / 0.355, 0.62)) / r : 0
  return [clamp(0.5 + dx * k, 0, 1), clamp(0.5 + dy * k, 0, 1)]
}

function shapeOf(name) {
  const base = readBase()
  const [race] = name.split('-')
  applyTarget(base.v, name)
  applyTarget(base.v, `${race}-eye-left-closure`)
  applyTarget(base.v, `${race}-eye-right-closure`)
  const eyes = center(base.v, [...base.g['joint-l-eye'], ...base.g['joint-r-eye']])
  base.origin = sub(eyes, EYES)
  return base
}
function headMesh(base, withRings) {
  const faces = headFaces(readBase())
  const ring = withRings ? lipRings(base, faces) : null
  const P = base.v.map((p, i) => [...sub(p, base.origin), ring ? (ring.get(i) ?? 14) : 0])
  const used = new Set(faces.flat().map((c) => c[0]))
  P.forEach((p, i) => used.has(i) || p.fill(0))
  return flatten(subdivide(P, base.vt.map(paintUv), faces))
}

function buildShape() {
  const mesh = headMesh(shapeOf('caucasian-female'), true)
  write(
    'shape',
    { scale: SCALE },
    {
      index: Uint16Array.from(mesh.index),
      uv: Uint16Array.from(mesh.uv.flat(), (x) => Math.round(x * 65535)),
      ring: u8(mesh.of.map((i) => mesh.P[i][3] / 14)),
    },
  )
  if (mesh.pos.length / 3 > 65535) throw new Error('too many vertices for 16-bit indices')
}

function landmarks(base, bvh) {
  const at = (x, y) => {
    const h = bvh.cast(x, y, 4, 0, 0, -1)
    return h ? 4 - h.t : null
  }
  const eyeL = sub(center(base.v, base.g['joint-l-eye']), base.origin)
  const eyeR = sub(center(base.v, base.g['joint-r-eye']), base.origin)
  let nose = [0, 0, -9]
  for (let y = eyeL[1] - 0.15; y > eyeL[1] - 0.85; y -= 0.01) {
    const z = at(0, y)
    if (z > nose[2]) nose = [0, y, z]
  }
  // The lashes grow along the edge the upper strip starts from.
  const lash = ['l', 'r'].map((s) => {
    const ids = [...new Set(base.g[`helper-${s}-eyelashes-2`].flat().map((c) => c[0]))]
    return ids.map((i) => sub(base.v[i], base.origin).map((x) => +x.toFixed(4)))
  })
  return { eyeL, eyeR, nose, lash }
}

function buildHead(name) {
  const base = shapeOf(name)
  const mesh = headMesh(base, false)
  const { lamp, sky } = bake(mesh)
  const marks = landmarks(base, new Bvh(mesh.pos, mesh.index))
  write(name, { scale: SCALE, marks }, { pos: packPos(mesh.pos), nor: packNor(mesh.nor), lamp: u8(lamp), sky: u8(sky) })
}

// --- shirt and hand --------------------------------------------------------------------
function relax(P, faces, times, keep = () => false) {
  const near = P.map(() => new Set())
  for (const f of faces) f.forEach((c, k) => (near[c[0]].add(f[(k + 1) % 4][0]), near[c[0]].add(f[(k + 3) % 4][0])))
  for (let t = 0; t < times; t++) {
    const old = P.map((p) => p.slice())
    near.forEach((set, i) => {
      if (!set.size || keep(old[i])) return
      const m = [...set].reduce((s, j) => add(s, old[j], 1 / set.size), [0, 0, 0])
      P[i] = add(add([0, 0, 0], old[i], 0.4), m, 0.6)
    })
  }
}

function buildParts() {
  const base = shapeOf('caucasian-male')
  const raw = readBase()
  // The shirt: the loose body suit's upper half, smoothed until it hangs like a gown.
  const faces = raw.g['helper-tights'].filter((f) => f.every((c) => raw.v[c[0]][1] > 1.6 && raw.v[c[0]][1] < 5.95 && Math.abs(raw.v[c[0]][0]) < 3.5))
  const P = base.v.map((p) => sub(p, base.origin))
  relax(P, faces, 14, (p) => p[1] > -1.45)

  // The collar: a soft band round the neck, tilted forward.
  const neck = flatten(subdivide(P, base.vt, headFaces(raw).concat(raw.g.body.filter((f) => f.every((c) => raw.v[c[0]][1] > 4.6 && Math.abs(raw.v[c[0]][0]) < 2)))))
  const neckBvh = new Bvh(neck.pos, neck.index)
  const AROUND = 72
  const cp = []
  const cn = []
  const band = []
  const PROFILE = [[0.16, -0.3], [0.2, -0.2], [0.2, -0.08], [0.165, 0.04], [0.11, 0.115], [0.03, 0.11], [-0.02, 0.05]]
  const radius = []
  for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2
    const d = [Math.sin(a), 0, Math.cos(a)]
    const o = [0, -1.17 - 0.2 * Math.cos(a), -0.42]
    // From outside in, or the ray would stop at the gullet.
    const h = neckBvh.cast(o[0] + d[0] * 3, o[1], o[2] + d[2] * 3, -d[0], 0, -d[2])
    radius.push(h ? Math.min(3 - h.t, 1.25) : 0.7)
  }
  for (let t = 0; t < 6; t++) radius.splice(0, AROUND, ...radius.map((r, i) => (radius[(i + 1) % AROUND] + radius[(i + AROUND - 1) % AROUND] + r) / 3))
  // The shirt ends under the collar.
  const fine = subdivide(P, base.vt, faces)
  fine.faces = fine.faces.filter((f) =>
    f.every((c) => {
      const [x, y, z] = fine.P[c[0]]
      const a = Math.atan2(x, z + 0.42)
      const r = radius[Math.round(((a + Math.PI * 2) / (Math.PI * 2)) * AROUND) % AROUND]
      return Math.hypot(x, z + 0.42) > r + 0.04 || y < -1.42 - 0.2 * Math.cos(a)
    }),
  )
  const shirt = flatten(fine)
  for (let i = 0; i < shirt.nor.length; i++) for (let k = 0; k < 3; k++) shirt.pos[i * 3 + k] += shirt.nor[i][k] * 0.07

  for (let i = 0; i <= AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2
    const d = [Math.sin(a), 0, Math.cos(a)]
    PROFILE.forEach(([out, y], k) => {
      const r = radius[i % AROUND] + 0.015 + out
      cp.push(d[0] * r, -1.17 - 0.2 * Math.cos(a) + y, -0.42 + d[2] * r)
      const p = PROFILE[Math.max(0, k - 1)]
      const q = PROFILE[Math.min(PROFILE.length - 1, k + 1)]
      const n = norm([q[1] - p[1], -(q[0] - p[0]), 0])
      cn.push(norm([d[0] * n[0], n[1], d[2] * n[0]]))
      band.push(k / (PROFILE.length - 1))
    })
  }
  const ci = []
  const M = PROFILE.length
  for (let i = 0; i < AROUND; i++) for (let k = 0; k + 1 < M; k++) ci.push(i * M + k, (i + 1) * M + k, i * M + k + 1, i * M + k + 1, (i + 1) * M + k, (i + 1) * M + k + 1)

  const ns = shirt.pos.length / 3
  const cloth = {
    pos: Float32Array.from([...shirt.pos, ...cp]),
    nor: [...shirt.nor, ...cn],
    index: [...shirt.index, ...ci.map((i) => i + ns)],
  }
  const head = headMesh(base, false)
  const nc = cloth.pos.length / 3
  const all = { pos: Float32Array.from([...cloth.pos, ...head.pos]), index: [...cloth.index, ...head.index.map((i) => i + nc)] }
  const b = bake(cloth, all, 48)
  write('shirt', { scale: SCALE }, {
    index: Uint16Array.from(cloth.index), pos: packPos(cloth.pos), nor: packNor(cloth.nor), lamp: u8(b.lamp), sky: u8(b.sky),
    // 0 on the shirt; round the collar's profile, 0.1 to 1.
    band: u8([...new Array(ns).fill(0), ...band.map((x) => 0.1 + x * 0.9)]),
  })

  buildHand(readBase())
}

/** A left hand from the wrist down, first finger out, the others curled away. */
function buildHand(base) {
  const { v, vt, g } = base
  const joint = (f, k) => center(v, g[`joint-l-finger-${f}-${k}`])
  const wrist = center(v, g['joint-l-hand'])
  const elbow = center(v, g['joint-l-elbow'])
  const along = norm(sub(wrist, elbow))
  const faces = g.body.filter((f) => f.every((c) => v[c[0]][0] > 2.6 && v[c[0]][1] > 0 && dot(sub(v[c[0]], wrist), along) > -1.5))
  const P = v.map((p) => p.slice())
  const pts = [...new Set(faces.flat().map((c) => c[0]))]

  const palmAcross = norm(sub(joint(5, 1), joint(2, 1)))
  const forward = norm(sub(joint(3, 1), wrist))
  const back = norm(cross(palmAcross, forward)) // out of the back of the hand, or into the palm: checked below
  const thumbSide = sub(joint(1, 4), wrist)
  const dorsal = dot(back, thumbSide) > 0 ? back.map((x) => -x) : back
  const bend = { 1: [8, 14, 10], 2: [4, 8, 6], 3: [26, 34, 20], 4: [38, 42, 24], 5: [46, 44, 24] }
  const rotate = (p, o, axis, a) => {
    const q = sub(p, o)
    const c = Math.cos(a)
    const s = Math.sin(a)
    return add(o, add(add(q.map((x) => x * c), cross(axis, q), s), axis, dot(axis, q) * (1 - c)))
  }
  // Which finger a point belongs to, and how far along it.
  const seg = (p, a, b) => {
    const d = sub(b, a)
    const t = clamp(dot(sub(p, a), d) / dot(d, d))
    return Math.hypot(...sub(p, add(a, d, t)))
  }
  const fingers = [1, 2, 3, 4, 5].map((f) => [1, 2, 3, 4].map((k) => joint(f, k)))
  const moved = new Map()
  for (const i of pts) {
    const p = v[i]
    let best = 9
    let f = -1
    fingers.forEach((J, n) => {
      for (let k = 0; k < 3; k++) {
        const d = seg(p, J[k], J[k + 1])
        if (d < best) (best = d), (f = n)
      }
    })
    const J = fingers[f]
    const palm = seg(p, wrist, fingers[2][0])
    let q = p
    for (let k = 2; k >= 0; k--) {
      const dir = norm(sub(J[k + 1], J[k]))
      const s = dot(sub(p, J[k]), dir)
      let w = smooth(-0.09, 0.09, s)
      if (k === 0) w *= smooth(0.0, 0.12, palm + s * 0.5 - 0.02)
      const axis = norm(cross(dorsal, dir))
      q = rotate(q, J[k], axis, (bend[f + 1][k] * Math.PI * w) / 180)
    }
    moved.set(i, q)
  }
  for (const [i, q] of moved) P[i] = q

  // Its own space: tip of the first finger at the origin, finger along -y... the back of the hand up +z.
  const J = fingers[1]
  let a = J[2]
  let tip = J[3]
  for (let k = 2; k >= 0; k--) {
    const axis = norm(cross(dorsal, norm(sub(J[k + 1], J[k]))))
    if (k < 2) a = rotate(a, J[k], axis, (bend[2][k] * Math.PI) / 180)
    tip = rotate(tip, J[k], axis, (bend[2][k] * Math.PI) / 180)
  }
  const Y = norm(sub(tip, a))
  let Z = norm(sub(dorsal, Y.map((x) => x * dot(dorsal, Y))))
  const X = cross(Y, Z)
  Z = cross(X, Y)
  const local = (p) => {
    const q = sub(p, tip)
    return [dot(q, X), dot(q, Y), dot(q, Z)]
  }
  P.forEach((p, i) => (P[i] = moved.has(i) ? local(p) : [0, 0, 0]))
  // One for weak devices too, with a quarter of the triangles.
  const versions = { hand: flatten(subdivide(P, vt, faces)), 'hand-low': flatten({ P, UV: vt, faces }) }
  for (const [name, mesh] of Object.entries(versions)) {
    const { sky } = bake(mesh, mesh, 48)
    write(name, { scale: SCALE }, { index: Uint16Array.from(mesh.index), pos: packPos(mesh.pos), nor: packNor(mesh.nor), sky: u8(sky) })
    console.log(name, 'triangles', mesh.index.length / 3)
  }
}

// --- go --------------------------------------------------------------------------------
if (!src) throw new Error('usage: node scripts/build-face.mjs <source folder> [part]')
if (only === 'shape') buildShape()
else if (only === 'parts') buildParts()
else if (only) buildHead(only)
else {
  // Side by side, three at a time.
  const jobs = [...VARIANTS, 'shape', 'parts']
  const next = () => {
    const job = jobs.shift()
    if (job) spawn(process.execPath, [fileURLToPath(import.meta.url), src, job], { stdio: 'inherit' }).on('exit', (c) => (c ? process.exit(c) : next()))
  }
  for (let i = 0; i < 4; i++) next()
}
