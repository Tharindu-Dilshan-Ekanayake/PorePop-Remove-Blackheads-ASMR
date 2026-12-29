import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, MathUtils, Matrix4, Mesh, PlaneGeometry, Quaternion, Vector2, Vector3,
} from 'three'

import { BOSS, BOSS_COINS, coinsFor, FINISH, hardShare, REACH, soreShare, SPEED, TANK, TOOL, workOf } from '../rules'
import { sound } from '../sound'
import { Bvh } from './bvh'
import { buildBand, buildBrows, buildHair, hairAt, hatSpot, scalpAttribute } from './hair'
import { loadHand, loadHead, loadShirt } from './load'
import { Paint } from './paint'
import { random } from './random'
import { glassMaterial, holeMaterial, makeDetail, plugMaterial, press, skinMaterial, softMaterial, toolMaterial } from './shaders'
import { BITS, buildBits, buildGlass, buildHat, buildTool, buildTray } from './tools3d'

/** A plug's shape, a round-ended rod: x, y a unit circle, z how far along; uv = [radius, cap]. */
function buildRod(round, long) {
  const rows = [[0, 0, -1], [0, 0.72, -0.7], [0, 1, 0]]
  for (let i = 1; i < long; i++) rows.push([i / long, 1, 0])
  rows.push([1, 1, 0], [1, 0.9, 0.42], [1, 0.55, 0.82], [1, 0, 1])
  const pos = []
  const uv = []
  const idx = []
  rows.forEach(([t, r, c], j) => {
    for (let i = 0; i < round; i++) {
      const a = (i / round) * TAU
      pos.push(Math.cos(a), Math.sin(a), t)
      uv.push(r, c)
      if (j + 1 < rows.length) {
        const q = j * round + i
        const w = j * round + ((i + 1) % round)
        idx.push(q, w, q + round, w, w + round, q + round)
      }
    }
  })
  const g = new InstancedBufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx)
  return g
}

const HERO = [['aPos', 4], ['aDir', 4], ['aPlug', 4], ['aLie', 1]]

/** What a plug looks like: see aPlug in shaders.js. */
const kindOf = (p) => (p.rare >= 0 ? 10 + p.rare : p.kind === 2 ? 2 : p.type === 'hard' && !p.soft ? 3 : p.type === 'sore' ? 4 : p.kind)

/**
 * The spa itself: the face in the chair, what's in its pores, the tool in your hand and the
 * camera. It knows nothing of React: the scene calls `update` every frame, and what happens is
 * left in `events`, which PoreApp reads ten times a second.
 *
 * A pore: s 0 full, 1 plug on its way out, 2 plug lying loose on the skin, 3 plug gone.
 */
const FOV = 26
const HOME = new Vector3(0, 0.12, 0.25)
const NEAREST = 0.85
const TAU = Math.PI * 2
const clamp = MathUtils.clamp
const ease = (k, dt) => 1 - Math.exp(-k * dt)

// Scratch, so that a frame allocates nothing.
const _a = new Vector3()
const _b = new Vector3()
const _c = new Vector3()
const _d = new Vector3()
const _x = new Vector3()
const _y = new Vector3()
const _z = new Vector3()
const _m = new Matrix4()
const _q = new Quaternion()
const _ndc = new Vector2()
const _dark = new Color('#3a241b')
const _nail = new Color()
const _ring = { x: 0, y: 0 }
const _tip = new Vector3()
const _ring2 = { x: 0, y: 0 }
/** Where things are, for Spa.moved(). */
const now = new Float32Array(21)

const FLAP_U = 16
const FLAP_V = 26
/** How tightly the mask curls as it comes off. */
const CURL = 0.075
/** Pops this close together (seconds) make a combo. */
const COMBO = 2.2
/** Plugs lie on the towel this much bigger than they were. */
const HEAP = 2.5

export class Spa {
  constructor(scene, camera, element, settings) {
    this.scene = scene
    this.camera = camera
    this.element = element
    this.settings = settings
    this.root = new Group()
    scene.add(this.root)
    this.events = []
    this.pores = []
    this.owned = [] // things to dispose of
    this.client = null
    this.time = 0
    this.frames = 0
    this.stirred = 0
    this.seen = new Float32Array(now.length)

    this.detail = makeDetail(settings.skinTexture)
    this.mats = {
      skin: skinMaterial(this.detail, settings.skinLite), plug: plugMaterial(), hole: holeMaterial(), hand: softMaterial('hand'), shirt: softMaterial('shirt'),
      hair: softMaterial('hair'), brow: softMaterial('hair'), towel: softMaterial('towel'), tool: toolMaterial(), hat: toolMaterial(), clay: softMaterial('clay'), glass: glassMaterial(),
    }
    this.mats.hair.side = this.mats.brow.side = this.mats.shirt.side = this.mats.clay.side = DoubleSide
    // Tools go over everything, holes included, on a clean depth buffer.
    this.mats.tool.transparent = this.mats.hand.transparent = true
    this.style = { mask: '#4f78a8', nail: null, hat: null, glitter: 0 }
    this.clearDepth = (gl) => gl.clearDepth()

    this.cam = { yaw: 0.35, pitch: 0.05, dist: 9, to: { yaw: 0, pitch: 0, dist: 6 }, at: HOME.clone(), toAt: HOME.clone() }
    this.pointers = new Map()
    this.mode = 'idle' // idle, tool, orbit, pinch
    this.orbitOnly = false
    this.hit = { on: false, p: new Vector3(), n: new Vector3(0, 0, 1) }
    this.held = 0
    this.grip = -1
    this.pull = 0
    this.tool = { id: 'loop', level: 0, mesh: null, p: new Vector3(0, 0, 3), n: new Vector3(0, 0, 1), show: 0, geos: {} }
    this.tank = 0
    this.empty = 0
    this.clay = { on: false, since: 0, dir: new Vector3(1, 0, 0), min: 0, max: 0, front: 0, peeling: false, from: new Vector2(), dabs: [], letGo: false, mid: new Vector3(), n: new Vector3(), x: new Vector3(), wide: 0.2, fly: 0, rest: new Float32Array((FLAP_U + 1) * (FLAP_V + 1) * 3) }
    this.last = new Vector3(9, 9, 9)
    this.spots = Array.from({ length: 500 }, () => new Vector3())
    this.tick = 0
    this.idle = 9
    this.target = -1
    this.combo = 0
    this.speed = 0
    this.heard = new Vector3()
    this.lastPop = -9
    this.rush = false
    this.tray = null
    this.bind()
  }

  // --- who is in the chair --------------------------------------------------------------
  async seat(client, saved) {
    const job = (this.job = {})
    const [head, shirt, hand] = await Promise.all([loadHead(client.head), loadShirt(), loadHand(this.settings.fineHair)])
    if (this.job !== job || this.gone) return false
    this.leave()
    this.client = client
    this.boss = null
    this.metBoss = false
    this.glow = false
    this.glowed = 0
    const { geo, marks, ring } = head
    const pos = geo.getAttribute('position').array
    this.geo = geo
    this.bvh = new Bvh(pos, geo.index.array)
    scalpAttribute(geo)
    const { mats, settings } = this
    const u = mats.skin.uniforms
    u.uTone.value.set(client.tone.skin)
    u.uFlush.value.set(client.tone.flush)
    u.uLipColor.value.set(client.tone.lip)
    u.uHair.value.set(client.hair)
    u.uNose.value.fromArray(marks.nose)
    u.uEyes.value.set(marks.eyeL[0], marks.eyeL[1] + 0.03, marks.eyeL[2] + 0.12)
    mats.hole.uniforms.uFlush.value.set(client.tone.flush)
    mats.hair.uniforms.uColor.value.set(client.hair)
    mats.hair.uniforms.uGloss.value = client.style === 'afro' || client.style === 'puff' ? 0.015 : 0.09
    mats.brow.uniforms.uColor.value.set(client.hair).lerp(_dark, 0.6).multiplyScalar(0.7)
    mats.shirt.uniforms.uColor.value.set(client.shirt)
    mats.shirt.uniforms.uColorB.value.set('#e9e4da')
    mats.towel.uniforms.uColor.value.set(client.band)

    this.paint = new Paint(settings.paintTexture, geo, this.bvh)
    u.uPaint.value = this.paint.target.texture
    u.uPeel.value.set(0, 1, 0, -99)
    const add = (g, m, order = 0) => {
      const mesh = new Mesh(g, m)
      mesh.frustumCulled = false
      mesh.renderOrder = order
      mesh.matrixAutoUpdate = false
      this.root.add(mesh)
      this.owned.push(g)
      return mesh
    }
    add(geo, mats.skin, 1)
    add(shirt, mats.shirt, 2)
    add(buildHair(this.bvh, marks, client.style, client.seed, settings.fineHair), mats.hair, 0)
    const brows = buildBrows(this.bvh, marks, { ...client.brow, seed: client.seed, fine: settings.fineHair })
    add(brows, mats.brow, 2)
    u.uLash.value.fromArray(brows.userData.lash)
    u.uBrow.value.set(marks.eyeL[1], client.brow.arch, client.brow.thick, 0)
    u.uBrowColor.value.copy(mats.brow.uniforms.uColor.value)
    add(buildBand(this.bvh), mats.towel, 0)
    mats.clay.uniforms.uPaint.value = this.paint.target.texture
    this.wearHat()

    this.scatter(client, marks, ring, saved)
    this.addPlugs(add)
    this.addFlap(add)
    // Never seen: it has the glass's shader made with all the others, before play.
    add(new PlaneGeometry(0.001, 0.001), mats.glass, 9).visible = false

    this.hands = [1, -1].map((s) => {
      const m = new Mesh(hand, mats.hand)
      m.frustumCulled = false
      m.renderOrder = 20
      m.visible = false
      m.userData.side = s
      this.root.add(m)
      return m
    })
    this.hands[0].onBeforeRender = this.clearDepth
    this.owned.push(hand)
    this.setTool(this.tool.id, this.tool.level)

    // What was already done, painted again.
    for (const p of this.pores) if (p.s >= 2 && !p.calm) this.redden(p, 1)
    this.repaint = true
    this.target = -1
    this.home(true)
    return true
  }

  /** Uses both brushes once, changing nothing. */
  warmPaint(gl) {
    this.paint.dab(this.pores[0]?.p ?? HOME, 0.05, 0, 0, 0, 0)
    this.paint.wane(0, 0, 0, 0.0041)
    this.paint.flush(gl, 160)
  }

  leave() {
    for (const g of this.owned) g.dispose()
    this.owned.length = 0
    this.paint?.dispose()
    this.paint = null
    this.root.clear()
    this.hat = null
    this.tray = null
    this.combo = 0
    this.tool.mesh = null
    this.hands = null
    this.pores = []
    this.clay.on = this.clay.peeling = false
    this.clay.dabs.length = 0
  }

  /** Puts pores all over the face, most of them on and round the nose. */
  scatter(client, marks, ring, saved) {
    const rnd = random(client.seed)
    const { bvh, geo } = this
    const nor = geo.getAttribute('normal')
    const [, ny, nz] = marks.nose
    const eye = marks.eyeL
    // [share, x, y, spread x, spread y]
    // The chin: just above where the front of the face turns under.
    let chin = ny - 0.35
    const deep = (y) => {
      const h = bvh.cast(0, y, 4, 0, 0, -1)
      return h ? 4 - h.t : -9
    }
    while (chin > ny - 1.1 && deep(chin) > nz - 0.42) chin -= 0.02
    chin += 0.15
    const spots = [[0.48, 0, ny + 0.03, 0.13, 0.1], [0.09, 0, ny + 0.3, 0.06, 0.15], [0.22, 0.42, ny + 0.02, 0.14, 0.17], [0.13, 0, chin, 0.24, 0.08], [0.08, 0, eye[1] + 0.5, 0.36, 0.11]]
    const { special } = client
    // A strawberry nose: nearly all of it there.
    if (special === 'nose') spots.splice(0, 3, [0.74, 0, ny + 0.04, 0.17, 0.13], [0.12, 0, ny + 0.3, 0.07, 0.15], [0.06, 0.42, ny + 0.02, 0.14, 0.17])
    const grow = special === 'giant' ? 1.55 : special === 'tiny' ? 0.72 : 1
    const bigs = special === 'giant' ? [0.16, 0.6] : [0.05, 0.3]
    const list = []
    const extra = random(client.seed + 77)
    if (special === 'boss') this.placeBoss(list, [[0.42, ny + 0.08], [-0.42, ny + 0.08], [0.1, eye[1] + 0.5], [0.3, ny - 0.28]][Math.floor(extra() * 4)], nz, nor)
    for (let tries = 0; list.length < client.pores && tries < 9000; tries++) {
      let k = rnd()
      let spot = spots[0]
      for (const s of spots) {
        spot = s
        if ((k -= s[0]) < 0) break
      }
      const g = () => (rnd() + rnd() + rnd() - 1.5) / 0.75
      const x = (spot[1] ? spot[1] * (rnd() < 0.5 ? -1 : 1) : 0) + g() * spot[3]
      const y = spot[2] + g() * spot[4]
      // From the front, or from the side for the wings of the nose and the cheeks.
      const yaw = clamp((x / 0.5) * 0.9, -1, 1) * (0.4 + rnd() * 0.8)
      const dx = -Math.sin(yaw)
      const dz = -Math.cos(yaw)
      const cz = nz - 0.35
      const h = bvh.cast(x - dx * 4, y, cz - dz * 4, dx, 0, dz)
      if (!h) continue
      const at = new Vector3(x + dx * (h.t - 4), y, cz + dz * (h.t - 4))
      const n = this.normalAt(h, nor, new Vector3())
      const i = bvh.index[h.tri * 3]
      if (ring[i] / 255 < 0.52 && Math.abs(at.x) < 0.42) continue
      if (n.y < -0.55 || n.z < -0.15) continue
      if (hairAt(at.x, at.y, at.z) > -0.17) continue
      if (Math.hypot((Math.abs(at.x) - eye[0]) / 0.27, (at.y - eye[1] - 0.03) / 0.16) < 1) continue
      if (Math.hypot((Math.abs(at.x) - 0.35) / 0.27, (at.y - eye[1] - 0.26) / 0.09) < 1) continue
      const big = rnd()
      const r = Math.min(grow * (big < bigs[0] ? 0.024 + rnd() * 0.013 : big < bigs[1] ? 0.012 + rnd() * 0.008 : 0.0055 + rnd() * 0.005), 0.05)
      if (list.some((q) => q.p.distanceTo(at) < q.r + r + 0.012)) continue
      list.push({
        i: list.length, p: at, n, r, len: r * (3.6 + rnd() * 3.4) + 0.012, curl: 0.4 + rnd() * 1.5, turn: Math.PI / 2 + (rnd() - 0.5) * 2, kind: rnd() < 0.18 ? 1 : 0,
        s: 0, out: 0, show: 0, lie: 0, calm: 0, heal: 0, shut: 0, clay: false, side: new Vector3(), wait: 0, ride: false, ru: 0, rd: 0, type: '', soft: 0, step: 0, rare: -1,
      })
    }
    // One golden plug in every face; a lucky client has many.
    for (let left = special === 'gold' ? 9 : 1, k = Math.floor(rnd() * list.length), n = 0; left && n < list.length; n++) {
      const q = list[(k + n * 7) % list.length]
      if (q.type || q.kind === 2 || q.r < 0.009 || q.r > 0.03) continue
      q.kind = 2
      left--
    }
    // Some are hard or sore, and one may be a find for the book.
    const plain = list.filter((q) => !q.type && q.kind !== 2)
    const some = (share, type) => {
      for (let left = Math.round(share * list.length); left > 0 && plain.length; left--) plain.splice(Math.floor(extra() * plain.length), 1)[0].type = type
    }
    some(hardShare(client.n), 'hard')
    some(soreShare(client.n), 'sore')
    const fit = plain.filter((q) => q.r > 0.011)
    if (client.rare >= 0 && !this.boss && fit.length) fit[Math.floor(extra() * fit.length)].rare = client.rare
    // Notes of another face (an older version of the game made it differently) are of no use.
    if (saved && saved.length !== list.length) saved = null
    for (const p of list) {
      _a.set(0, 1, 0).cross(p.n).negate()
      if (_a.lengthSq() < 0.05) _a.set(1, 0, 0)
      _a.normalize()
      _b.crossVectors(p.n, _a)
      p.side.copy(_a).multiplyScalar(Math.cos(p.turn)).addScaledVector(_b, Math.sin(p.turn))
      const old = saved?.[p.i]
      if (old) {
        p.s = old[0] === 1 ? 0 : old[0]
        p.calm = old[1]
        p.heal = p.shut = old[2]
        p.lie = p.s === 2 ? 1 : 0
        p.out = p.show = p.s >= 2 ? 1 : 0
        p.soft = old[3] ?? 0
        p.step = old[4] ?? 0
        if (p.step > 1 && p.s < 2) {
          p.s = 1
          p.out = p.show = BOSS[p.step - 1].to
        }
      }
    }
    this.pores = list
  }

  /** The boss: twice as wide as the biggest of the others, alone on a cheek, the forehead or the chin. */
  placeBoss(list, [x, y], nz, nor) {
    const yaw = (x / 0.5) * 0.55
    const dx = -Math.sin(yaw)
    const dz = -Math.cos(yaw)
    const cz = nz - 0.35
    const h = this.bvh.cast(x - dx * 4, y, cz - dz * 4, dx, 0, dz)
    if (!h) return
    this.boss = {
      i: 0, p: new Vector3(x + dx * (h.t - 4), y, cz + dz * (h.t - 4)), n: this.normalAt(h, nor, new Vector3()), r: 0.062, len: 0.4, curl: 1.5, turn: Math.PI / 2, kind: 0,
      s: 0, out: 0, show: 0, lie: 0, calm: 0, heal: 0, shut: 0, clay: false, side: new Vector3(), wait: 0, ride: false, ru: 0, rd: 0, type: 'boss', soft: 0, step: 0, rare: this.client.rare,
    }
    list.push(this.boss)
  }

  /** For saving: just enough to put everyone's pores back. */
  notes() {
    return this.pores.map((p) => (p.type ? [p.s, p.calm, p.heal, p.soft, p.step] : [p.s, p.calm, p.heal]))
  }

  counts() {
    let popped = 0
    let loose = 0
    let calm = 0
    let healed = 0
    let hard = 0
    let sore = 0
    for (const p of this.pores) {
      if (p.s < 2 && p.type === 'hard' && !p.soft) hard++
      if (p.s < 2 && p.type === 'sore') sore++
      if (p.s >= 2) popped++
      if (p.s === 2) loose++
      if (p.calm) calm++
      if (p.heal) healed++
    }
    // The boss: which step it's at (4 once it's out, -1 if there is none) and how much of that step is done.
    const { boss } = this
    let step = -1
    let part = 0
    if (boss) {
      step = boss.s >= 2 ? 4 : boss.step
      const from = step > 1 ? BOSS[step - 1].to : 0
      if (step < 4) part = Math.floor((step ? (boss.out - from) / (BOSS[step].to - from) : boss.soft) * 20) / 20
    }
    return { total: this.pores.length, popped, loose, calm, healed, hard, sore, step, part: clamp(part, 0, 1) }
  }

  addPlugs(add) {
    const n = this.pores.length
    const attrs = (geo, spec, n) => {
      for (const [name, size] of spec) {
        const a = new InstancedBufferAttribute(new Float32Array(n * size), size)
        a.setUsage(DynamicDrawUsage)
        geo.setAttribute(name, a)
      }
      geo.instanceCount = n
    }
    const g = buildRod(...this.settings.plugDetail)
    attrs(g, [['aPos', 4], ['aDir', 4], ['aPlug', 4], ['aLie', 1]], n)
    this.plugs = add(g, this.mats.plug, 2)
    // The boss is seen from so close that it gets a rounder one of its own.
    this.hero = null
    if (this.boss) {
      const fine = buildRod(28, 26)
      attrs(fine, HERO, 1)
      this.hero = add(fine, this.mats.plug, 2)
    }

    const q = new InstancedBufferGeometry()
    const plane = new PlaneGeometry(2, 2)
    q.setAttribute('position', plane.getAttribute('position'))
    q.setIndex(plane.index)
    attrs(q, [['aPos', 4], ['aDir', 4], ['aHole', 3]], n)
    this.holes = add(q, this.mats.hole, 3)
    this.pores.forEach((p, i) => {
      g.attributes.aDir.setXYZW(i, p.n.x, p.n.y, p.n.z, p.turn)
      q.attributes.aDir.setXYZW(i, p.n.x, p.n.y, p.n.z, 0)
      q.attributes.aPos.setXYZW(i, p.p.x, p.p.y, p.p.z, p.r)
    })
    this.dirty = true
  }

  /** Which way each plug points: out of the skin, or up from the towel. */
  aimPlugs(up) {
    const { aDir } = this.plugs.geometry.attributes
    for (const p of this.pores) {
      if (up) aDir.setXYZW(p.i, 0, 1, 0, p.turn * 2.6 + p.i)
      else aDir.setXYZW(p.i, p.n.x, p.n.y, p.n.z, p.turn)
    }
    aDir.needsUpdate = true
    this.dirty = true
  }

  /** The towel with everything that came out of this face, poured on it bit by bit. */
  showTray(on) {
    if (Boolean(this.tray) === on || !this.plugs) return
    if (!on) {
      this.tray = null
      for (const m of this.root.children) if (m.userData.was !== undefined) m.visible = m.userData.was
      this.trayMesh.visible = false
      this.aimPlugs(false)
      return
    }
    this.stopWork()
    this.hit.on = false
    press.uPush.value.forEach((v) => v.set(0, 0, 0))
    this.traygeo ??= buildTray()
    this.trayMesh = new Mesh(this.traygeo, this.mats.hat)
    this.trayMesh.frustumCulled = false
    for (const m of this.root.children) {
      m.userData.was = m.visible
      m.visible = m === this.plugs
    }
    this.root.add(this.trayMesh)
    this.tray = { t: 0, tick: 0 }
    // A heap: close together in the middle, thinner outwards.
    this.pores.forEach((p, i) => {
      const a = i * 2.39996
      const d = Math.pow((i + 0.5) / this.pores.length, 0.62)
      p.tx = Math.cos(a) * d * 0.74
      p.tz = Math.sin(a) * d * 0.44
      p.at = 0.35 + (i / this.pores.length) * 1.9
      p.down = false
    })
    this.aimPlugs(true)
  }

  stepTray(dt) {
    const { tray } = this
    if (!tray) return
    const g = this.plugs.geometry.attributes
    const was = tray.t
    tray.t += dt
    tray.tick -= dt
    if (was > 2.9) return
    for (const p of this.pores) {
      const t = tray.t - p.at
      const fall = Math.max(0, 1.3 - t * t * 9)
      // The giants a little less, or they'd bury the rest.
      const k = HEAP * Math.pow(Math.min(1, 0.02 / p.r), 0.6)
      const r = t < 0 ? 0 : p.r * k
      g.aPos.setXYZW(p.i, p.tx, 0.045 + (1 - Math.hypot(p.tx, p.tz)) * 0.05 * (p.i % 3) + fall, p.tz, r)
      g.aPlug.setXYZW(p.i, p.len * k, p.len * k, p.curl, kindOf(p))
      g.aLie.setX(p.i, 1)
      if (t > 0.38 && !p.down) {
        p.down = true
        if (tray.tick <= 0) {
          tray.tick = 0.05
          sound.drop(clamp((p.r - 0.006) / 0.034, 0, 1))
        }
      }
    }
    g.aPos.needsUpdate = g.aPlug.needsUpdate = g.aLie.needsUpdate = true
  }

  writePlugs() {
    if (this.tray) return
    const g = this.plugs.geometry.attributes
    const h = this.holes.geometry.attributes
    for (const p of this.pores) {
      const { i, r } = p
      const gone = p.s === 3 || p.clay
      if (p.ride) {
        // Stuck in the mask that is being pulled off.
        const s = this.flapAt(p.ru, this.clay.front - p.rd, _a, _b)
        g.aPos.setXYZW(i, _a.x - _b.x * r * 0.4, _a.y - _b.y * r * 0.4, _a.z - _b.z * r * 0.4, s ? r : 0)
        g.aDir.setXYZW(i, -_b.x, -_b.y, -_b.z, p.turn)
        g.aPlug.setXYZW(i, p.len * 0.8, p.len, p.curl * 0.5, kindOf(p))
        g.aLie.setX(i, 0)
        g.aDir.needsUpdate = true
        h.aHole.setXYZ(i, 1, 1, 0)
        continue
      }
      const k = p.lie * r * 1.7
      g.aPos.setXYZW(i, p.p.x + p.side.x * k, p.p.y + p.side.y * k, p.p.z + p.side.z * k, gone ? 0 : r)
      const rest = -r * 0.3
      g.aPlug.setXYZW(i, p.lie > 0 ? p.len : rest + p.show * (p.len + r * 0.3), p.len, p.curl * Math.min(1, p.show * 1.2), kindOf(p))
      g.aLie.setX(i, p.lie)
      const open = p.s >= 2 ? 1 : 0
      h.aHole.setXYZ(i, open, p.clay ? 0 : 1 - p.shut, p.type === 'sore' ? 1 : p.type === 'hard' && !p.soft ? 2 : 0)
    }
    if (this.hero) {
      const a = this.hero.geometry.attributes
      for (const [name, size] of HERO) {
        for (let i = 0; i < size; i++) a[name].array[i] = g[name].array[i]
        a[name].needsUpdate = true
      }
      g.aPos.setW(0, 0)
    }
    g.aPos.needsUpdate = g.aPlug.needsUpdate = g.aLie.needsUpdate = h.aHole.needsUpdate = true
  }

  // --- the peeling mask's loose end -------------------------------------------------------
  addFlap(add) {
    const n = (FLAP_U + 1) * (FLAP_V + 1)
    const g = new BufferGeometry()
    for (const name of ['position', 'normal']) g.setAttribute(name, new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage))
    // Where each corner was painted: only what has clay there is drawn.
    for (const name of ['aBand', 'aSky']) g.setAttribute(name, new BufferAttribute(new Float32Array(n), 1).setUsage(DynamicDrawUsage))
    const idx = []
    for (let i = 0; i < FLAP_U; i++) {
      for (let j = 0; j < FLAP_V; j++) {
        const q = i * (FLAP_V + 1) + j
        idx.push(q, q + 1, q + FLAP_V + 1, q + 1, q + FLAP_V + 2, q + FLAP_V + 1)
      }
    }
    g.setIndex(idx)
    this.flap = add(g, this.mats.clay, 5)
    this.flap.visible = false
  }

  /** Takes the mask's shape off the face, once, as it starts to come loose. */
  layFlap() {
    const { clay, flap, bvh } = this
    const { aBand, aSky } = flap.geometry.attributes
    const uv = this.geo.getAttribute('uv')
    const long = clay.max - clay.min
    for (let i = 0; i <= FLAP_U; i++) {
      const u = (i / FLAP_U - 0.5) * 2
      for (let j = 0; j <= FLAP_V; j++) {
        const q = i * (FLAP_V + 1) + j
        const d = clay.min + (j / FLAP_V) * long
        _a.copy(clay.mid).addScaledVector(clay.dir, d - clay.mid.dot(clay.dir)).addScaledVector(clay.x, u * clay.wide)
        const h = bvh.cast(_a.x + clay.n.x * 2, _a.y + clay.n.y * 2, _a.z + clay.n.z * 2, -clay.n.x, -clay.n.y, -clay.n.z)
        // Past the edge of the face: nothing painted there.
        let a = 0
        let b = 0
        if (h) {
          _a.addScaledVector(clay.n, 2 - h.t + 0.006)
          const w = 1 - h.u - h.v
          const [k, l, m] = [bvh.index[h.tri * 3], bvh.index[h.tri * 3 + 1], bvh.index[h.tri * 3 + 2]]
          a = uv.getX(k) * w + uv.getX(l) * h.u + uv.getX(m) * h.v
          b = uv.getY(k) * w + uv.getY(l) * h.u + uv.getY(m) * h.v
        }
        aBand.setX(q, a)
        aSky.setX(q, b)
        _a.toArray(clay.rest, q * 3)
      }
    }
    aBand.needsUpdate = aSky.needsUpdate = true
  }

  /** Where the loose sheet is, `s` behind the line it's coming off at, and which way its outside faces. */
  flapAt(u, s, at, out) {
    const { clay } = this
    if (s < 0) return false
    const row = clamp((clay.front - clay.min) / (clay.max - clay.min), 0, 1) * FLAP_V
    const col = clamp(u * 0.5 + 0.5, 0, 1) * FLAP_U
    const j = Math.min(Math.floor(row), FLAP_V - 1)
    const i = Math.min(Math.floor(col), FLAP_U - 1)
    const q = i * (FLAP_V + 1) + j
    const fj = row - j
    const fi = col - i
    const { rest } = clay
    const get = (k) => (rest[q * 3 + k] * (1 - fj) + rest[(q + 1) * 3 + k] * fj) * (1 - fi) + (rest[(q + FLAP_V + 1) * 3 + k] * (1 - fj) + rest[(q + FLAP_V + 2) * 3 + k] * fj) * fi
    at.set(get(0), get(1), get(2))
    // Up and over: half a turn, then on in the direction it's pulled.
    const th = Math.min(s / CURL, Math.PI * 0.86)
    const more = Math.max(0, s - CURL * Math.PI * 0.86)
    const c = Math.cos(th)
    const n = Math.sin(th)
    const f = clay.fly * clay.fly
    at.addScaledVector(clay.dir, -n * CURL - c * more + f * 5)
    at.addScaledVector(clay.n, (1 - c) * CURL + n * more + f * 6)
    out.copy(clay.n).multiplyScalar(c).addScaledVector(clay.dir, -n)
    return true
  }

  shapeFlap() {
    const { clay, flap } = this
    const long = clay.front - clay.min
    flap.visible = clay.peeling && long > 0.01
    if (!flap.visible) return
    const { position, normal } = flap.geometry.attributes
    for (let i = 0; i <= FLAP_U; i++) {
      const u = (i / FLAP_U - 0.5) * 2
      for (let j = 0; j <= FLAP_V; j++) {
        const d = clay.min + (j / FLAP_V) * (clay.max - clay.min)
        this.flapAt(u, Math.max(0, clay.front - d), _a, _b)
        const q = i * (FLAP_V + 1) + j
        position.setXYZ(q, _a.x, _a.y, _a.z)
        normal.setXYZ(q, _b.x, _b.y, _b.z)
      }
    }
    position.needsUpdate = normal.needsUpdate = true
  }

  // --- tools ------------------------------------------------------------------------------
  setTool(id, level = 0) {
    const t = this.tool
    if (this.clay.on && !this.clay.peeling && id !== 'clay') this.startPeel(1, 0)
    this.stopWork()
    t.id = id
    t.level = level
    this.mats.tool.uniforms.uTint.value = this.tints?.[level] ?? new Color(FINISH[level].tint)
    if (t.mesh) this.root.remove(t.mesh)
    t.mesh = null
    if (id === 'fingers' || !this.hands) return
    const key = id === 'clay' ? id + this.style.mask : id
    t.geos[key] ??= buildTool(id, this.style.mask)
    t.mesh = new Mesh(t.geos[key], this.mats.tool)
    t.mesh.frustumCulled = false
    t.mesh.renderOrder = 20
    t.mesh.visible = false
    t.mesh.onBeforeRender = this.clearDepth
    this.root.add(t.mesh)
    if (id !== 'vacuum') return
    // The clear nozzle, and what's in it.
    t.geos.bits ??= buildBits()
    t.geos.glass ??= buildGlass()
    t.bits = new Mesh(t.geos.bits, this.mats.tool)
    const glass = new Mesh(t.geos.glass, this.mats.glass)
    t.bits.renderOrder = 21
    glass.renderOrder = 22
    t.bits.frustumCulled = glass.frustumCulled = false
    t.mesh.add(t.bits, glass)
    this.showTank()
  }

  /** As many bits in the nozzle as the tank is full. */
  showTank() {
    this.stir()
    const { bits, level, geos } = this.tool
    if (!bits) return
    const each = geos.bits.getAttribute('position').count / BITS
    geos.bits.setDrawRange(0, Math.ceil(Math.min(1, this.tank / TANK[level]) * BITS) * each)
  }

  /** The look the player picked: mask colour, nail polish and what clients wear on their band. */
  setStyle({ mask, nail, hat }) {
    const { mats } = this
    const changed = hat !== this.style.hat
    const dip = mask.color !== this.style.mask
    this.style = { mask: mask.color, hat }
    mats.clay.uniforms.uColor.value.set(mask.color)
    mats.skin.uniforms.uClay.value.set(mask.color)
    mats.clay.uniforms.uGlitter.value = mats.skin.uniforms.uGlitter.value = mask.glitter ?? 0
    _nail.set(nail.color ?? '#ffffff')
    mats.hand.uniforms.uNail.value.set(_nail.r, _nail.g, _nail.b, nail.full ?? 0)
    mats.hand.uniforms.uGlitter.value = nail.glitter ?? 0
    if (changed) this.wearHat()
    if (dip && this.tool.id === 'clay') this.setTool('clay', this.tool.level)
  }

  wearHat() {
    if (!this.bvh || !this.client) return
    if (this.hat) {
      this.root.remove(this.hat)
      this.hat.geometry.dispose()
      this.hat = null
    }
    const id = this.style.hat
    if (!id) return
    const geo = buildHat(id)
    if (id !== 'crown') {
      // Round the head: what's further from the middle sits lower and further back.
      const p = geo.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i)
        p.setXYZ(i, x, p.getY(i) - x * x * 0.42, p.getZ(i) - x * x * 0.42)
      }
    }
    const { y, z, tilt } = hatSpot(this.bvh, this.client.style, id === 'crown')
    this.hat = new Mesh(geo, this.mats.hat)
    this.hat.frustumCulled = false
    this.hat.position.set(0, y, z)
    this.hat.rotation.x = tilt
    this.hat.visible = !this.tray
    this.root.add(this.hat)
    this.owned.push(geo)
  }

  setHandTone(tone) {
    this.mats.hand.uniforms.uColor.value.set(tone.skin)
    this.mats.hand.uniforms.uColorB.value.set(tone.flush)
  }

  emit(type, data) {
    this.events.push({ type, ...data })
  }

  /** The best pore within reach of a point, for what the tool does. */
  nearest(p, reach, test) {
    let best = -1
    let least = Infinity
    for (const q of this.pores) {
      if (!test(q)) continue
      const d = q.p.distanceTo(p) - q.r * 0.6
      if (d < reach && d < least) {
        least = d
        best = q.i
      }
    }
    return best
  }

  redden(p, k) {
    this.paint.dab(p.p, Math.min(0.045 + p.r * 4.2, 0.22), (this.rush ? 0.3 : 0.62) * k, 0, 0, 0, 0.0)
  }

  /** Is this the tool for that pore? Hard ones need gel first, sore ones tweezers, a boss its step's tool. */
  suits(p) {
    const { id } = this.tool
    if (p.type === 'boss') return BOSS[p.step].tool === id
    if (p.type === 'hard') return p.soft > 0
    return p.type !== 'sore' || id === 'tweezers'
  }

  /** The wrong tool: says so, now and then. */
  refuse(p) {
    if (this.time - (this.refused ?? -9) < 1.5) return
    this.refused = this.time
    if (p.type === 'sore') {
      this.flinch = 0.4
      this.redden(p, 0.5)
      sound.ouch()
      this.emit('ouch')
    } else {
      sound.knock()
      this.emit(p.type, { step: p.step })
    }
  }

  /** The boss, one step at a time: `part` as in work(). */
  workBoss(p, part) {
    const { to } = BOSS[p.step]
    p.s = 1
    p.out = Math.min(to, p.out + part)
    this.dirty = true
    if (p.out < to) return
    if (p.step === 3) {
      this.work(p, 1, true)
      sound.done(2)
      return
    }
    this.nextStep(p)
  }
  nextStep(p) {
    p.step++
    this.grip = -1
    this.redden(p, 0.6)
    sound.done(0)
    this.emit('step', { step: p.step })
  }

  /** Does `part` (0-1) of the job of getting a plug out. */
  work(p, part, keep) {
    if (p.s >= 2 || p.clay) return
    p.s = 1
    p.out = Math.min(1, p.out + part)
    this.dirty = true
    if (p.out < 1) return
    p.s = keep ? 2 : 3
    p.lie = 0
    this.redden(p, 1)
    const size = clamp((p.r - 0.006) / 0.034, 0, 1)
    this.combo = this.time - this.lastPop < COMBO ? this.combo + 1 : 1
    this.lastPop = this.time
    p.wait = 0
    if (this.time - (this.lastHeard ?? -1) > 0.03) sound.pop(size, this.combo)
    this.lastHeard = this.time
    if (p.kind === 2) sound.gold()
    if (navigator.vibrate && this.touch) navigator.vibrate(size > 0.5 ? 18 : 7)
    this.emit('pop', { rare: p.rare, boss: p.type === 'boss', coins: (p.type === 'boss' ? BOSS_COINS : coinsFor(p.r, p.kind)) * (this.client.special === 'vip' ? 2 : 1), size, gold: p.kind === 2, tool: this.tool.id, ...this.onScreen(p.p) })
  }

  onScreen(p, out = { x: 0, y: 0 }) {
    _d.copy(p).project(this.camera)
    out.x = (_d.x * 0.5 + 0.5) * this.element.clientWidth
    out.y = (0.5 - _d.y * 0.5) * this.element.clientHeight
    return out
  }

  /** Where on the screen the guide's ring goes, or null. */
  ringAt() {
    if (this.mode === 'orbit') return null
    const { boss } = this
    if (!this.guiding) return boss && boss.s < 2 && this.mode === 'idle' && this.suits(boss) ? this.onScreen(boss.p, _ring) : null
    let p = this.pores[this.target]
    const does = TOOL[this.tool.id].does
    const open = (q) => (does === 'extract' ? q.s < 2 : does === 'tidy' ? q.s === 2 : does === 'soothe' ? q.s >= 2 && !q.calm : q.s >= 2 && !q.heal)
    if (!p || !open(p)) {
      const next = this.nearest(this.cam.toAt, 1.2, open)
      if (next < 0) return null
      this.target = next
      p = this.pores[next]
    }
    return this.onScreen(p.p, _ring)
  }

  /** How big tools are drawn: smaller up close, so that they never fill the screen. */
  toolScale() {
    return clamp(0.3 + this.cam.dist * 0.16, 0.42, 1.15)
  }

  startWork(x, y) {
    this.mode = 'tool'
    this.held = 0
    this.pull = 0
    this.idle = 0
    this.last.set(9, 9, 9)
    this.clay.from.set(x, y)
    this.clay.letGo = false
    this.grip = -1
    if (this.tool.id === 'loop' || this.tool.id === 'tweezers' || this.tool.id === 'fingers') this.grab()
    if (this.tool.id === 'vacuum') sound.suck(true)
  }

  grab() {
    const near = (this.touch ? 0.032 : 0.02) * this.cam.dist + 0.012
    this.grip = this.nearest(this.hit.p, near, (q) => q.s < 2 && !q.clay)
    if (this.grip >= 0 && !this.suits(this.pores[this.grip])) {
      this.refuse(this.pores[this.grip])
      this.grip = -1
    }
    if (this.grip >= 0) sound.touch(this.tool.id)
    this.pull = 0
  }

  stopWork() {
    if (this.mode === 'tool') this.mode = 'idle'
    this.grip = -1
    this.held = 0
    this.pull = 0
    if (this.clay.peeling) this.clay.letGo = true
    sound.suck(false)
  }

  /** One frame of whatever the tool does while it's held down. */
  use(dt) {
    const { tool, hit, pores } = this
    const speed = SPEED[tool.level]
    const reach = REACH[tool.level] * this.toolScale()
    this.held += dt
    this.idle = 0
    const moved = this.last.distanceTo(hit.p)
    this.tick -= dt
    const beat = (gap) => {
      if (this.tick > 0) return false
      this.tick = gap * (0.8 + Math.random() * 0.4)
      return true
    }
    const grip = this.grip >= 0 ? pores[this.grip] : null

    if (tool.id === 'loop') {
      if (!grip || grip.s >= 2) return this.grab()
      if (grip === this.boss) this.workBoss(grip, dt * speed * 0.11)
      else this.work(grip, (dt * speed) / workOf(grip.r), true)
      if (beat(0.13)) sound.squish(grip.out)
    } else if (tool.id === 'tweezers') {
      if (!grip || grip.s >= 2) return
      // As far as the pointer has been pulled away; the plug follows, but only so fast.
      const at = this.pointers.values().next().value
      if (grip === this.boss) return this.pullBoss(grip, at, dt * speed, beat)
      const want = at ? clamp(Math.hypot(at.x - this.clay.from.x, at.y - this.clay.from.y) / 46, 0, 1) : 0
      if (want > grip.out) {
        this.work(grip, Math.min(want - grip.out, (dt * speed * 1.5) / workOf(grip.r)), true)
        if (beat(0.12)) sound.squish(grip.out)
      }
      if (want >= 1 && grip.out < 0.25 && this.held < 0.16) {
        // Yanked: it slips out of the tweezers.
        sound.slip()
        this.emit('slip')
        this.grip = -1
      }
    } else if (tool.id === 'fingers') {
      if (!grip || grip.s >= 2) return this.grab()
      const push = clamp(this.held * 4, 0, 1)
      const wide = 0.1 * REACH[tool.level]
      for (const q of pores) {
        const d = q.p.distanceTo(grip.p)
        if (q === this.boss) {
          if (q === grip) this.workBoss(q, dt * speed * push * 0.12)
        } else if (q.s < 2 && d < wide && this.suits(q)) this.work(q, (dt * speed * push * (1.15 - (d / wide) * 0.6)) / workOf(q.r), true)
      }
      if (beat(0.11)) sound.squish(grip.out)
    } else if (tool.id === 'vacuum') {
      if (this.empty > 0) return
      const wide = 0.075 * REACH[tool.level]
      for (const q of pores) {
        const d = q.p.distanceTo(hit.p)
        if (q.s === 2 && d < wide * 2) {
          q.s = 3
          this.dirty = true
          this.tank++
          sound.squish()
          this.emit('wipe', { tool: 'vacuum' })
        } else if (q.s < 2 && d < wide && !this.suits(q)) {
          if (d < wide * 0.5 + q.r * 0.5) this.refuse(q)
        } else if (q.s < 2 && d < wide) {
          this.work(q, (dt * speed * 1.5) / workOf(q.r), false)
          if (q.s === 3) this.tank++
        }
      }
      if (this.tank !== this.shownTank) this.showTank()
      this.shownTank = this.tank
      if (this.tank >= TANK[tool.level]) {
        this.empty = 2.2
        this.emit('tank')
        sound.suck(false)
      }
    } else if (tool.id === 'spatula') {
      if (moved > 0.002) {
        const wide = 0.13 * reach
        for (const q of pores) {
          const d = q.p.distanceTo(hit.p)
          if (q.s >= 2 || d > wide) continue
          if (!this.suits(q)) {
            if (d < wide * 0.35 + q.r * 0.5) this.refuse(q)
          } else this.work(q, (dt * speed * 4.5) / workOf(q.r), true)
        }
        if (beat(0.14)) sound.squish()
      }
    } else if (tool.id === 'cloth') {
      const wide = 0.24 * reach
      for (const q of pores) {
        if (q.s === 2 && q.p.distanceTo(hit.p) < wide) {
          q.s = 3
          this.dirty = true
          this.emit('wipe')
        }
      }
    } else if (tool.id === 'clay') {
      if (this.clay.on && this.clay.since > 1.5) return this.pullClay()
      if (moved > 0.03) this.spreadClay(0.15 * reach)
    } else if (moved > 0.03) {
      const gel = tool.id === 'gel'
      const wide = 0.17 * reach
      this.paint.dab(hit.p, wide, 0, gel ? 0.5 : 0, gel ? 0 : 0.5, 0, 0.25)
      if (gel) this.paint.dab(hit.p, wide * 1.35, 0.55, 0, 0, 0, 0.3, true)
      for (const q of pores) {
        if (q.p.distanceTo(hit.p) > wide * 0.95) continue
        if (q.s < 2) {
          if (gel) this.soften(q)
          continue
        }
        if (gel && !q.calm) {
          q.calm = 1
          this.emit('calm')
        }
        if (!gel && !q.heal) {
          q.heal = 1
          this.emit('heal')
        }
      }
      this.last.copy(hit.p)
      return
    }
    // Brushes measure from their last dab, the others from the last frame.
    if (tool.id !== 'clay' && tool.id !== 'gel' && tool.id !== 'cream') this.last.copy(hit.p)
  }

  /** Gel on a hard one makes it an ordinary one; the boss takes a good few strokes. */
  soften(q) {
    if (q.type === 'hard' && !q.soft) {
      q.soft = 1
      this.dirty = true
      sound.soft()
      this.emit('soft')
    } else if (q.type === 'boss' && !q.step) {
      q.soft = Math.min(1, q.soft + 0.09)
      if (q.soft >= 1) this.nextStep(q)
    }
  }

  /** The last step: slowly, or it slides back in. */
  pullBoss(p, at, dt, beat) {
    const from = BOSS[2].to
    const want = at ? from + (1 - from) * clamp(Math.hypot(at.x - this.clay.from.x, at.y - this.clay.from.y) / 190, 0, 1) : from
    if (want - p.out > 0.2) {
      p.out = from
      this.dirty = true
      sound.slip()
      this.emit('slip')
      this.grip = -1
      return
    }
    if (want > p.out) {
      this.workBoss(p, Math.min(want - p.out, dt * 0.25))
      if (beat(0.1)) sound.squish(p.out)
    }
  }

  spreadClay(wide) {
    const { clay, hit } = this
    this.last.copy(hit.p)
    // One jar's worth: more than a whole face takes.
    if (clay.dabs.length >= 500) return
    clay.on = true
    clay.since = 0
    const k = clay.dabs.length
    clay.dabs.push(this.spots[k].copy(hit.p), this.spots[k + 1].copy(hit.n))
    clay.wide = wide
    this.paint.dab(hit.p, wide, 0, 0, 0, 0.8, 0.75)
    for (const q of this.pores) {
      if (!q.clay && q.p.distanceTo(hit.p) < wide * 0.85) {
        q.clay = true
        this.dirty = true
      }
    }
  }

  startPeel(sx, sy) {
    const { clay } = this
    _x.setFromMatrixColumn(this.camera.matrixWorld, 0)
    _y.setFromMatrixColumn(this.camera.matrixWorld, 1)
    clay.dir.copy(_x).multiplyScalar(sx).addScaledVector(_y, sy)
    clay.n.set(0, 0, 0)
    clay.mid.set(0, 0, 0)
    const n = clay.dabs.length / 2
    for (let i = 0; i < n; i++) {
      clay.mid.addScaledVector(clay.dabs[i * 2], 1 / n)
      clay.n.add(clay.dabs[i * 2 + 1])
    }
    clay.n.normalize()
    clay.dir.addScaledVector(clay.n, -clay.dir.dot(clay.n)).normalize()
    _x.crossVectors(clay.dir, clay.n).normalize()
    const pad = clay.wide
    let wide = 0
    clay.min = Infinity
    clay.max = -Infinity
    for (let i = 0; i < n; i++) {
      const d = clay.dabs[i * 2].dot(clay.dir)
      clay.min = Math.min(clay.min, d - pad)
      clay.max = Math.max(clay.max, d + pad)
      wide = Math.max(wide, Math.abs(clay.dabs[i * 2].dot(_x) - clay.mid.dot(_x)) + pad * 0.85)
    }
    clay.wide = wide
    clay.x.copy(_x)
    clay.front = clay.min
    clay.fly = 0
    clay.peeling = true
    this.layFlap()
    clay.letGo = this.mode !== 'tool'
  }

  pullClay() {
    const { clay } = this
    const p = this.pointers.values().next().value
    if (!p) return
    const dx = p.x - clay.from.x
    const dy = clay.from.y - p.y
    const far = Math.hypot(dx, dy)
    if (!clay.peeling) {
      if (far > 10) this.startPeel(dx / far, dy / far)
      return
    }
    const want = clay.min + (far / (this.element.clientHeight * 0.4)) * (clay.max - clay.min)
    if (want > clay.front) clay.want = want
  }

  stepClay(dt) {
    const { clay } = this
    if (!clay.on) return
    const was = clay.since
    clay.since += dt
    if (!clay.peeling) {
      if (was <= 1.5 && clay.since > 1.5) this.emit('dry')
      return
    }
    const goal = clay.letGo ? clay.max + 0.01 : (clay.want ?? clay.front)
    const next = Math.min(goal, clay.front + dt * (clay.max - clay.min) * 1.5)
    if (next > clay.front && this.tick <= 0) {
      this.tick = 0.06
      sound.peel()
    }
    this.tick -= dt
    clay.front = next
    this.mats.skin.uniforms.uPeel.value.set(clay.dir.x, clay.dir.y, clay.dir.z, clay.front)
    const strong = 0.022 + this.tool.level * 0.008
    for (const q of this.pores) {
      if (!q.clay || q.p.dot(clay.dir) > clay.front) continue
      q.clay = false
      this.dirty = true
      // The biggest ones only come half way, and it does nothing for the difficult ones.
      if (!this.suits(q)) continue
      this.work(q, q.r < strong ? 1 : 0.6, false)
      if (q.s !== 3) continue
      q.ride = true
      q.rd = q.p.dot(clay.dir)
      q.ru = (q.p.dot(clay.x) - clay.mid.dot(clay.x)) / clay.wide
    }
    // Off at last: it flies away with everything on it.
    if (clay.front >= clay.max) {
      if (!clay.fly) sound.whoosh()
      clay.fly += dt
    }
    this.dirty = true
    this.shapeFlap()
    if (clay.fly > 0.6) {
      clay.fly = 0
      for (const q of this.pores) q.ride = false
      this.aimPlugs(false)
      clay.on = clay.peeling = false
      clay.want = undefined
      clay.dabs.length = 0
      for (const q of this.pores) q.clay = false
      this.flap.visible = false
      this.paint.wane(0, 0, 0, 1)
      this.afterPaint = () => this.mats.skin.uniforms.uPeel.value.set(0, 1, 0, -99)
    }
  }

  // --- pointer ----------------------------------------------------------------------------
  bind() {
    const el = this.element
    const on = (type, fn, opts) => {
      el.addEventListener(type, fn, opts)
      this.unbind.push(() => el.removeEventListener(type, fn, opts))
    }
    this.unbind = []
    on('pointerdown', (e) => {
      if (!this.client || this.locked || this.tray) return
      el.setPointerCapture?.(e.pointerId)
      this.touch = e.pointerType === 'touch'
      const r = el.getBoundingClientRect()
      const p = { x: e.clientX - r.left, y: e.clientY - r.top }
      this.pointers.set(e.pointerId, p)
      if (this.pointers.size === 2) {
        this.stopWork()
        this.mode = 'pinch'
        this.pinch = null
        return
      }
      if (this.pointers.size > 2) return
      this.aim(p.x, p.y)
      if (this.hit.on && !this.orbitOnly && e.button === 0) this.startWork(p.x, p.y)
      else this.mode = 'orbit'
    })
    on('pointermove', (e) => {
      if (!this.client || this.locked || this.tray) return
      const r = el.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      const p = this.pointers.get(e.pointerId)
      if (!p) {
        if (e.pointerType !== 'touch') {
          this.touch = false
          this.aim(x, y)
        }
        return
      }
      const dx = x - p.x
      const dy = y - p.y
      p.x = x
      p.y = y
      if (this.mode === 'orbit') this.turn(-dx * 0.006, dy * 0.005)
      else if (this.mode === 'tool') this.aim(x, y)
      else if (this.mode === 'pinch' && this.pointers.size >= 2) this.movePinch(el)
    })
    const up = (e) => {
      this.pointers.delete(e.pointerId)
      if (this.mode === 'tool') this.stopWork()
      if (!this.pointers.size) {
        this.mode = 'idle'
        if (e.pointerType === 'touch') this.hit.on = false
      }
    }
    on('pointerup', up)
    on('pointercancel', up)
    on('pointerleave', () => {
      if (!this.pointers.size) this.hit.on = false
    })
    on('contextmenu', (e) => e.preventDefault())
    on('wheel', (e) => {
      e.preventDefault()
      if (this.client && !this.locked && !this.tray) this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016), true)
    }, { passive: false })
  }

  movePinch(el) {
    const [a, b] = this.pointers.values()
    const now = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    if (this.pinch) {
      this.aim(now.x, now.y)
      this.zoom(clamp(this.pinch.d / Math.max(now.d, 1), 0.8, 1.25), true)
      const k = this.cam.dist < 3 ? 0.5 : 1
      this.turn(-(now.x - this.pinch.x) * 0.006 * k, (now.y - this.pinch.y) * 0.005 * k)
    }
    this.pinch = now
    void el
  }

  /** Where on the face the pointer is. */
  aim(x, y) {
    const { camera, hit, bvh, element } = this
    if (!bvh) return
    _ndc.set((x / element.clientWidth) * 2 - 1, 1 - (y / element.clientHeight) * 2)
    _a.set(_ndc.x, _ndc.y, 0.5).unproject(camera).sub(camera.position).normalize()
    const c = camera.position
    const h = bvh.cast(c.x, c.y, c.z, _a.x, _a.y, _a.z)
    if (!h) {
      hit.on = false
      return
    }
    hit.on = true
    hit.p.copy(c).addScaledVector(_a, h.t)
    this.normalAt(h, this.geo.getAttribute('normal'), hit.n)
  }

  normalAt(h, nor, out) {
    const I = this.bvh.index
    const w = 1 - h.u - h.v
    const a = I[h.tri * 3]
    const b = I[h.tri * 3 + 1]
    const c = I[h.tri * 3 + 2]
    return out
      .set(
        nor.getX(a) * w + nor.getX(b) * h.u + nor.getX(c) * h.v,
        nor.getY(a) * w + nor.getY(b) * h.u + nor.getY(c) * h.v,
        nor.getZ(a) * w + nor.getZ(b) * h.u + nor.getZ(c) * h.v,
      )
      .normalize()
  }

  // --- camera -----------------------------------------------------------------------------
  /** A phone on its side: the card at the top covers a quarter of it. */
  isShort() {
    return this.element.clientHeight < 420
  }
  farthest() {
    // The whole head, across a phone held upright too.
    return Math.max(6.7, 5.2 / Math.max(this.camera.aspect, 0.3)) * (this.style.hat && this.camera.aspect > 1 ? (this.isShort() ? 1.26 : 1.12) : 1)
  }
  home(now) {
    const c = this.cam
    c.to.yaw = Math.round(c.to.yaw / TAU) * TAU
    c.to.pitch = 0
    c.to.dist = this.farthest()
    c.toAt.copy(HOME)
    // Room for what's on the headband, under the menus at the top.
    if (this.style.hat) c.toAt.y += this.isShort() ? 0.62 : 0.24
    if (now) {
      c.yaw = c.to.yaw + 0.5
      c.pitch = 0.12
      c.dist = c.to.dist * 1.25
      c.at.copy(c.toAt)
    }
  }
  turn(yaw, pitch) {
    const { to } = this.cam
    to.yaw += yaw
    to.pitch = clamp(to.pitch + pitch, -0.75, 0.9)
  }
  zoom(k, toPointer) {
    const c = this.cam
    const far = this.farthest()
    const old = c.to.dist
    c.to.dist = clamp(old * k, NEAREST, far)
    const f = c.to.dist / old
    if (f < 1) {
      if (toPointer && this.hit.on) c.toAt.lerp(this.hit.p, 1 - f)
      else if (!toPointer) {
        // Buttons zoom to whatever is in the middle.
        const h = this.bvh.cast(this.camera.position.x, this.camera.position.y, this.camera.position.z, ...this.camera.getWorldDirection(_a).toArray())
        if (h) c.toAt.lerp(_b.copy(this.camera.position).addScaledVector(_a, h.t), 1 - f)
      }
    } else if (f > 1) c.toAt.lerp(HOME, clamp((c.to.dist - old) / Math.max(far - old, 0.01), 0, 1))
  }

  /** What still needs doing, and by which kind of tool. */
  todo() {
    const c = this.counts()
    if (c.popped < c.total) return 'extract'
    if (c.loose) return 'tidy'
    if (c.calm < c.total) return 'soothe'
    if (c.healed < c.total) return 'mend'
    return null
  }

  /** Flies to a spot that needs the tool in hand (or, failing that, whatever is next). */
  find() {
    const tests = {
      extract: (q) => q.s < 2 && this.suits(q),
      tidy: (q) => q.s === 2,
      soothe: (q) => (q.s >= 2 ? !q.calm : (q.type === 'hard' || (q.type === 'boss' && !q.step)) && !(q.soft >= 1)),
      mend: (q) => q.s >= 2 && !q.heal,
    }
    let test = tests[TOOL[this.tool.id].does]
    if (!this.pores.some(test)) test = tests[this.todo()]
    if (test && !this.pores.some(test)) test = (q) => q.s < 2
    if (!test) return false
    // The one with the most others close by, near where we are.
    let best = null
    let most = -Infinity
    for (const q of this.pores) {
      if (!test(q)) continue
      let score = -q.p.distanceTo(this.cam.toAt) * 3 + q.r * 40
      for (const o of this.pores) if (test(o) && o.p.distanceTo(q.p) < 0.22) score++
      if (score > most) {
        most = score
        best = q
      }
    }
    // The boss first of all, and again whenever its next tool is in your hand.
    const { boss, cam } = this
    if (boss && boss.s < 2 && !this.guiding && (!this.metBoss || this.suits(boss))) {
      best = boss
      this.metBoss = true
    }
    cam.toAt.copy(best.p)
    const yaw = Math.atan2(best.n.x, best.n.z) * 0.85
    cam.to.yaw = yaw + Math.round((cam.yaw - yaw) / TAU) * TAU
    cam.to.pitch = clamp(Math.asin(best.n.y) * 0.6, -0.5, 0.5)
    cam.to.dist = Math.min(cam.to.dist, 1.9 * Math.max(1, 0.75 / this.camera.aspect))
    this.target = best.i
    return true
  }

  moveCamera(dt) {
    const { cam, camera } = this
    if (this.tray) {
      const far = Math.max(4.6, 5.9 / camera.aspect)
      const k = 0.62 - Math.min(this.tray.t, 3) * 0.02
      camera.position.set(0, far * Math.cos(k), far * Math.sin(k))
      camera.lookAt(0, 0, 0.02)
      camera.updateMatrixWorld()
      return
    }
    const k = ease(7, dt)
    cam.yaw += (cam.to.yaw - cam.yaw) * k
    cam.pitch += (cam.to.pitch - cam.pitch) * k
    cam.dist += (cam.to.dist - cam.dist) * k
    cam.at.lerp(cam.toAt, k)
    const c = Math.cos(cam.pitch)
    // Ouch: a little shake of the head.
    if (this.flinch > 0) this.flinch -= dt
    const yaw = cam.yaw + (this.flinch > 0 ? Math.sin(this.flinch * 38) * this.flinch * 0.05 : 0)
    camera.position.set(Math.sin(yaw) * c, Math.sin(cam.pitch), Math.cos(yaw) * c).multiplyScalar(cam.dist).add(cam.at)
    camera.lookAt(cam.at)
    camera.updateMatrixWorld()
  }

  // --- every frame ------------------------------------------------------------------------
  /** Something changed that `update` can't see: draw for a moment, whatever it says. */
  stir() {
    this.stirred = 0.4
  }

  /** Is anything in another place than in the last picture that was drawn? */
  moved() {
    const { cam, tool, seen } = this
    const [p0, p1, p2] = press.uPush.value
    let i = 0
    let far = 0
    const look = (x) => {
      far = Math.max(far, Math.abs(seen[i] - x))
      now[i++] = x
    }
    look(cam.yaw), look(cam.pitch), look(cam.dist), look(cam.at.x), look(cam.at.y), look(cam.at.z)
    look(tool.p.x), look(tool.p.y), look(tool.p.z), look(tool.n.x), look(tool.n.y), look(tool.show)
    look(p0.x), look(p0.y), look(p0.z), look(p1.x), look(p1.y), look(p1.z), look(p2.x), look(p2.y), look(p2.z)
    if (far < 4e-4) return false
    seen.set(now)
    return true
  }

  /** One step on; true if there is something new to draw. */
  update(gl, dt) {
    this.frames++
    if (!this.client || !this.paint) return false
    this.time += dt
    this.idle += dt
    this.moveCamera(dt)
    if (this.empty > 0) {
      this.empty -= dt
      if (this.empty <= 0) {
        this.tank = 0
        this.showTank()
        if (this.mode === 'tool' && this.tool.id === 'vacuum') sound.suck(true)
      }
    }
    if (this.mode === 'tool') this.use(dt)
    this.stepClay(dt)
    if (this.tray) this.stepTray(dt)
    else this.stepPlugs(dt)
    this.stepSound()
    let fresh = this.dirty || this.mode !== 'idle' || this.empty > 0 || this.flinch > 0 || this.clay.peeling || (this.tray && this.tray.t < 3.2)
    if (this.dirty) {
      this.dirty = false
      this.writePlugs()
    }
    this.placeTool(dt)
    // Gel and cream sink in once the brush rests.
    if (this.idle > 0.7 && this.idle < 3.2) this.paint.wane(0, dt * 0.75, dt * 0.75, 0)
    // All done: whatever red is left between the pores fades too.
    if (this.glow && this.glowed < 2) {
      this.glowed += dt
      this.paint.wane(dt * 0.7, 0, 0, 0)
    }
    if (this.paint.flush(gl, this.repaint ? 160 : 4)) fresh = true
    this.repaint = false
    if (this.afterPaint) {
      this.afterPaint()
      this.afterPaint = null
      fresh = true
    }
    if (this.stirred > 0) {
      this.stirred -= dt
      fresh = true
    }
    return this.moved() || Boolean(fresh)
  }

  /** Brushes, cloth and blade hiss as fast as they glide. */
  stepSound() {
    const id = this.tool.id
    const glides = this.mode === 'tool' && this.hit.on && (id === 'cloth' || id === 'gel' || id === 'cream' || id === 'spatula' || (id === 'clay' && !this.clay.peeling))
    const fast = glides ? clamp(this.heard.distanceTo(this.hit.p) * 14, 0, 1) : 0
    this.heard.copy(this.hit.p)
    this.speed += (fast - this.speed) * 0.25
    sound.glide(id, this.speed)
    if (this.hit.on) sound.at(clamp(this.onScreen(this.hit.p, _ring2).x / this.element.clientWidth - 0.5, -0.5, 0.5) * 1.5)
  }

  /** Back to full pores, for the rush: nobody runs out of work. */
  refill(p) {
    p.s = p.out = p.show = p.lie = p.wait = 0
    this.dirty = true
  }

  stepPlugs(dt) {
    for (const p of this.pores) {
      if (this.rush && p.s >= 2 && (p.wait += dt) > 1.5) this.refill(p)
      const show = p.s === 0 ? 0 : p.out
      if (Math.abs(p.show - show) > 0.002) {
        p.show += (show - p.show) * ease(16, dt)
        this.dirty = true
      }
      if (p.s === 2 && p.lie < 1) {
        p.lie = Math.min(1, p.lie + dt * 4)
        this.dirty = true
      }
      if (p.heal && p.shut < 1) {
        p.shut = Math.min(1, p.shut + dt * 0.8)
        this.dirty = true
      }
    }
  }

  /** Where the end of a plug is by now: the same bend as in plugMaterial. */
  endOf(p, to) {
    const along = p.show * p.len * 0.85
    const k = (p.curl * Math.min(1, p.show * 1.2)) / p.len
    const th = Math.max(1e-3, k * along)
    const r = along / th
    return to.copy(p.p).addScaledVector(p.side, r * (1 - Math.cos(th))).addScaledVector(p.n, r * Math.sin(th) + p.r * 0.5)
  }

  placeTool(dt) {
    const { tool, hit, camera, hands } = this
    const working = this.mode === 'tool'
    const grip = this.grip >= 0 ? this.pores[this.grip] : null
    if (this.tray) return
    const show = hit.on && !this.clay.peeling && !this.orbitOnly && this.mode !== 'orbit' && this.mode !== 'pinch'
    const id = tool.id
    // Snapped to what it's working on; tweezers stay with the hand, except on the boss: they hold its end.
    const p = grip && id === 'tweezers' && grip === this.boss ? this.endOf(grip, _tip) : grip && id !== 'tweezers' ? grip.p : hit.p
    const n = grip && id !== 'tweezers' ? grip.n : hit.n
    const k = ease(28, dt)
    if (tool.show < 0.02 && show) {
      tool.p.copy(p)
      tool.n.copy(n)
    }
    tool.show += ((show ? 1 : 0) - tool.show) * ease(18, dt)
    tool.p.lerp(p, k)
    tool.n.lerp(n, k).normalize()

    // Dents: 0 the tool's, 1 and 2 the bulge or the second finger.
    const [d0, d1, d2] = press.uPress.value
    const [p0, p1, p2] = press.uPush.value
    const s = this.toolScale()
    const pushing = working && show
    let dent = 0
    let bulge = 0
    if (pushing && id === 'loop') (dent = grip ? 0.022 : 0.01), (bulge = grip ? 0.014 : 0)
    else if (pushing && (id === 'vacuum' || id === 'spatula')) dent = id === 'vacuum' ? -0.02 : 0.02
    else if (pushing && id === 'tweezers') bulge = grip ? 0.02 : 0
    const q = ease(14, dt)

    if (id === 'fingers') {
      // Both hands, a fingertip on each side.
      const squeeze = pushing && grip ? clamp(this.held * 3, 0, 1) * (0.9 + 0.1 * Math.sin(this.time * 9)) : 0
      this.squeeze = (this.squeeze ?? 0) + (squeeze - (this.squeeze ?? 0)) * q
      const gap = MathUtils.lerp(0.13, 0.058 + (grip?.r ?? 0), this.squeeze) * MathUtils.lerp(s, 1, 0.5)
      _x.setFromMatrixColumn(camera.matrixWorld, 0)
      _x.addScaledVector(tool.n, -_x.dot(tool.n)).normalize()
      _y.crossVectors(tool.n, _x)
      const big = s * 0.8
      hands.forEach((m, i) => {
        const side = m.userData.side
        m.visible = tool.show > 0.3
        if (!m.visible) return
        // Finger towards the pore and up a little; its back to us.
        _b.copy(_x).multiplyScalar(side * 0.8).addScaledVector(_y, 0.6).addScaledVector(tool.n, -0.42).normalize()
        _c.copy(tool.n).addScaledVector(_b, -tool.n.dot(_b)).normalize()
        _a.crossVectors(_b, _c)
        _m.makeBasis(_a, _b, _c)
        m.quaternion.setFromRotationMatrix(_m)
        m.scale.set(side * big, big, big)
        m.position.copy(tool.p).addScaledVector(_x, -side * gap).addScaledVector(tool.n, 0.05 * big - this.squeeze * 0.012)
        const d = i ? d2 : d0
        d.set(tool.p.x - _x.x * side * gap, tool.p.y - _x.y * side * gap, tool.p.z - _x.z * side * gap, 0.085)
        ;(i ? p2 : p0).copy(tool.n).multiplyScalar(-0.03 * this.squeeze).addScaledVector(_x, side * 0.022 * this.squeeze)
      })
      d1.set(tool.p.x, tool.p.y, tool.p.z, 0.05)
      p1.copy(tool.n).multiplyScalar(0.018 * this.squeeze)
      return
    }
    if (hands[0].visible) hands[0].visible = hands[1].visible = false
    this.squeeze = 0
    _a.copy(tool.n).multiplyScalar(-dent)
    p0.lerp(_a, q)
    d0.set(tool.p.x, tool.p.y, tool.p.z, id === 'spatula' ? 0.14 * s : 0.085)
    _a.copy(tool.n).multiplyScalar(bulge)
    p1.lerp(_a, q)
    p2.multiplyScalar(1 - q)
    const c = grip ? grip.p : tool.p
    d1.set(c.x, c.y, c.z, 0.036)

    const m = tool.mesh
    if (!m) return
    m.visible = tool.show > 0.3
    if (!m.visible) return
    _x.setFromMatrixColumn(camera.matrixWorld, 0)
    _y.setFromMatrixColumn(camera.matrixWorld, 1)
    _z.setFromMatrixColumn(camera.matrixWorld, 2)
    if (id === 'cloth') {
      // Flat on the skin, rocking as it goes.
      _c.copy(tool.n)
      _b.copy(_y).addScaledVector(_x, 0.25 + (working ? Math.sin(this.time * 9) * 0.06 : 0))
      _b.addScaledVector(_c, -_b.dot(_c)).normalize()
    } else {
      // Handle down to the right and towards us, the working side facing the skin.
      const lean = id === 'vacuum' ? 0.55 : 0.3
      _b.copy(_x).multiplyScalar(0.62).addScaledVector(_y, -0.74).addScaledVector(_z, lean).normalize()
      if (id === 'gel' || id === 'cream' || id === 'clay') _b.addScaledVector(tool.n, 0.55 + (working ? Math.sin(this.time * 12) * 0.05 : 0)).normalize()
      _c.copy(tool.n).addScaledVector(_b, -tool.n.dot(_b)).normalize()
    }
    _a.crossVectors(_b, _c)
    _m.makeBasis(_a, _b, _c)
    _q.setFromRotationMatrix(_m)
    m.quaternion.copy(_q)
    const small = id === 'loop' && grip ? clamp(grip.r / 0.03, 0.75, 1.15) : 1
    m.scale.setScalar(s * small)
    m.position.copy(tool.p).addScaledVector(tool.n, id === 'cloth' ? 0.03 : working ? 0.008 : 0.05)
  }

  dispose() {
    this.gone = true
    this.job = null
    this.unbind.forEach((f) => f())
    sound.suck(false)
    sound.glide('', 0)
    this.leave()
    this.traygeo?.dispose()
    this.detail.dispose()
    Object.values(this.mats).forEach((m) => m.dispose())
    Object.values(this.tool.geos).forEach((g) => g.dispose())
    this.scene.remove(this.root)
  }
}

export { FOV }
