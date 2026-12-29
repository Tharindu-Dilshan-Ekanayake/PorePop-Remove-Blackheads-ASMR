import {
  Color,
  DynamicDrawUsage,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Sphere,
  Vector3,
} from 'three'

import { NECK, outlineGeometry, segmentGeometry, shadowGeometry, SPACING } from './bodies'
import { Chain, MAX_SEGMENTS } from './chain'
import { critterMaterials } from './critterMaterial'
import { pose, strike } from './poses'

/**
 * Every centipede in the game, yours and the others', and the few meshes they are drawn
 * with: one InstancedMesh per kind of body in use, one black outline and one shadow for
 * all of them together, near by and again far off. Ten players are a dozen draw calls, not
 * hundreds.
 */

export const DEFAULT_LEGS = '#79bdf5'

/** @type {Set<ReturnType<typeof createCreature>>} */
export const creatures = new Set()

/** The top of a plain head, from the neck (m). */
export const CROWN = 0.95

/** A centipede. Whoever moves it writes the fields; Critters.jsx draws it. */
export function createCreature() {
  const head = new Group()
  head.matrixAutoUpdate = false
  head.visible = false
  const hat = new Group()
  hat.position.y = CROWN
  head.add(hat)
  return {
    chain: new Chain(),
    body: 'classic',
    /** How many segments it has, and (eased) how many are drawn. */
    segments: 2,
    shown: 2,
    legs: new Color(DEFAULT_LEGS),
    /** Holds the avatar's head; put on the first segment every frame. */
    head,
    /** Holds the funny hat (useHat.js), at the top of the head: `crown` up from the neck. */
    hat,
    crown: CROWN,
    /** How much taller the hat makes them: names and bubbles go over it. */
    hatTall: 0,
    /** 1 as a new hat drops onto the head, down to 0. */
    hatDrop: 0,
    local: false,
    visible: true,
    /** Drawn with fewer triangles, for not being one of the closest; and how far off it is. */
    far: false,
    away: 0,
    /** Metres walked, as an angle for the legs; how wide they swing (0-1). */
    phase: 0,
    stride: 0,
    /** The emote it's doing ('' = none), or was last; for how long; and how far into its pose it is (0-1). */
    emote: '',
    lastEmote: '',
    emoteAge: 0,
    posed: 0,
    /** Seconds since it hit the floor, and how hard (0-1): it wobbles like jelly. */
    landed: 9,
    thud: 0,
    /** Seconds it still twitches from a laser. */
    shock: 0,
  }
}

/** Starts emote `id` over from the beginning; '' ends the one it's doing. */
export function setEmote(creature, id) {
  creature.emote = id
  if (!id) return
  creature.lastEmote = id
  creature.emoteAge = 0
}

/** Drops hat `mesh` onto the head. */
export function putOn(creature, mesh) {
  creature.hat.add(mesh)
  creature.hatDrop = 1
  creature.hatTall = mesh.geometry.boundingBox.max.y
}
export function takeOff(creature, mesh) {
  creature.hat.remove(mesh)
  creature.hatTall = 0
}

/** Says how high up from the neck the top of the head is: that's where a hat goes. */
export function setCrown(creature, y) {
  creature.crown = y
}

/** After a fall the hat is in the air this long (s). */
const HAT_HOP = 0.45
/** Into an emote's pose and out of it again takes one over this many seconds. */
const POSE_SPEED = 6
/** A segment rolls over round this height (m), not round its feet. */
const MIDDLE = 0.8

/** Hits the floor from `drop` metres up. */
export function squash(creature, drop) {
  creature.landed = 0
  creature.thud = Math.min(1, 0.22 + drop * 0.06)
}

/** The wobble goes down the body at this many seconds a segment, and is over after JELLY. */
const JELLY_STEP = 0.03
const JELLY = 0.9
/** How flat a segment is `t` seconds after it landed: 1 = all of it, under 0 = stretched. */
const flatness = (t) => (t < 0 || t > JELLY ? 0 : Math.exp(-5 * t) * Math.cos(t * 19))

/** The meshes in use, or null while there is no 3D view (see Critters.jsx). */
let pool = null

/** Makes sure `id`'s mesh exists before a frame needs it, and dresses `creature` in it. */
export function setBody(creature, id) {
  creature.body = id
  pool?.body(id, creature.local)
}

const _frustum = new Frustum()
const _view = new Matrix4()
const _sphere = new Sphere(new Vector3(), 1.7)
const _eye = new Vector3()
/** A segment this close to the camera is gone, and this close whole (m): or, with a long
 *  body trailing behind you, you'd be looking at the inside of it. */
const GONE_AT = 1.6
const WHOLE_AT = 2.6
/** One segment: position, up, forward, contact, height in a jump (chain.segment). */
const _f = new Float32Array(11)
const _tint = new Float32Array(3)
const RAGE = [1, 0.05, 0.03]

/**
 * Centipedes are drawn before the world: they stand in front of it, so what they cover never
 * has to be shaded.
 */
export const FIRST = -1

function instances(geometry, material, max) {
  const mesh = new InstancedMesh(geometry, material, max)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.renderOrder = FIRST
  mesh.count = 0
  return mesh
}

/** Uploads only the first `n` instances. The range object is kept, not made each frame. */
function upload(attribute, range, n) {
  range.start = 0
  range.count = n * attribute.itemSize
  attribute.updateRanges.length = 0
  attribute.updateRanges.push(range)
  attribute.needsUpdate = true
}

/** How much closer than the edge one has to come to be near again, so nobody flickers (m). */
const FAR_MARGIN = 3

/**
 * Everybody drawn at one level of detail: a mesh per kind of body, and one black outline
 * and one shadow for all of them together.
 */
class Tier {
  constructor(detail, max, settings, realShadows) {
    this.detail = detail
    this.max = max
    this.group = new Group()
    this.bodies = new Map()
    this.materials = critterMaterials()
    this.total = 0
    this.outlines = settings.outlines
    this.realShadows = realShadows

    const outline = instances(outlineGeometry(detail), this.materials.outline, max)
    this.gait = new InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(DynamicDrawUsage)
    outline.geometry.setAttribute('aGait', this.gait)
    // The outline is the shape of every body in one mesh, so it throws the sun's shadow
    // for all of them.
    outline.castShadow = realShadows
    outline.customDepthMaterial = this.materials.depth
    this.outline = outline

    // On the floor, wall or ceiling under each segment: the outline's own matrices.
    const shadow = instances(shadowGeometry(), this.materials.shadow, 1)
    shadow.instanceMatrix = outline.instanceMatrix
    shadow.geometry.setAttribute('aGait', this.gait)
    shadow.renderOrder = 1
    this.shadow = shadow

    this.ranges = [{ start: 0, count: 0 }, { start: 0, count: 0 }]
    this.group.add(outline, shadow)
  }

  /** The mesh of body `id`, made the first time it's asked for. */
  body(id) {
    let entry = this.bodies.get(id)
    if (entry) return entry
    const geometry = segmentGeometry(id, this.detail)
    const mesh = instances(geometry, this.materials.body, this.max)
    const gait = new InstancedBufferAttribute(new Float32Array(this.max * 4), 4).setUsage(DynamicDrawUsage)
    geometry.setAttribute('aGait', gait)
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(this.max * 3).fill(1), 3).setUsage(DynamicDrawUsage)
    mesh.receiveShadow = this.realShadows
    entry = { mesh, gait, n: 0, repaint: false, ranges: [{ start: 0, count: 0 }, { start: 0, count: 0 }, { start: 0, count: 0 }] }
    this.bodies.set(id, entry)
    this.group.add(mesh)
    return entry
  }

  begin() {
    this.total = 0
    for (const entry of this.bodies.values()) entry.n = 0
  }

  upload() {
    const { total } = this
    for (const entry of this.bodies.values()) {
      const { mesh, n, ranges } = entry
      mesh.count = n
      mesh.visible = n > 0
      if (n === 0) continue
      upload(mesh.instanceMatrix, ranges[0], n)
      upload(entry.gait, ranges[1], n)
      // Leg colours stay the same from one frame to the next, nearly always.
      if (entry.repaint) upload(mesh.instanceColor, ranges[2], n)
      entry.repaint = false
    }
    this.outline.count = total
    this.shadow.count = total
    this.outline.visible = this.outlines && total > 0
    this.shadow.visible = !this.realShadows && total > 0
    if (total === 0) return
    upload(this.outline.instanceMatrix, this.ranges[0], total)
    upload(this.gait, this.ranges[1], total)
  }

  dispose() {
    for (const { mesh } of this.bodies.values()) {
      mesh.geometry.dispose()
      mesh.dispose()
    }
    this.outline.geometry.dispose()
    this.outline.dispose()
    this.shadow.geometry.dispose()
    this.bodies.clear()
  }
}

/**
 * The meshes for one 3D view: `near` for you and whoever is close, `far` for the rest.
 *
 * @param {{ critterDetail: string, critterFar: string, critterNear: number,
 *   critterNearTo: number, ownSegments: number, otherSegments: number, outlines: boolean }} settings
 * @param {number} players how many centipedes there can be
 */
export class CreaturePool {
  constructor(settings, players, realShadows) {
    this.settings = settings
    this.group = new Group()
    const others = (players - 1) * settings.otherSegments
    this.near = new Tier(settings.critterDetail, settings.ownSegments + others, settings, realShadows)
    this.far = new Tier(settings.critterFar, Math.max(1, others), settings, realShadows)
    this.group.add(this.near.group, this.far.group)
    // One at least, so the material is compiled with everything else at the start.
    this.near.body('classic')
    for (const creature of creatures) this.body(creature.body, creature.local)
    pool = this
  }

  /** Makes sure body `id` can be drawn, near by and (not yours) far off. */
  body(id, local) {
    this.near.body(id)
    if (!local) this.far.body(id)
  }

  /** Lays out and uploads every centipede. Once a frame, after they have all moved. */
  draw(camera, dt, time) {
    _view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    _frustum.setFromProjectionMatrix(_view)
    _eye.setFromMatrixPosition(camera.matrixWorld)
    this.near.begin()
    this.far.begin()
    this.measure()
    for (const creature of creatures) {
      if (!creature.visible) {
        creature.head.visible = false
        continue
      }
      this.lay(creature, this.tierOf(creature), dt, time)
    }
    this.near.upload()
    this.far.upload()
  }

  /** How far each creature is from the camera, those already far a little further. */
  measure() {
    for (const creature of creatures) {
      const at = creature.head.matrix.elements
      creature.away = Math.hypot(at[12] - _eye.x, at[13] - _eye.y, at[14] - _eye.z) + (creature.far ? FAR_MARGIN : 0)
    }
  }

  /** Near is for you and the few closest others, if they're close enough at all. */
  tierOf(creature) {
    if (creature.local) return this.near
    let closer = 0
    for (const other of creatures) if (!other.local && other.visible && other.away < creature.away) closer += 1
    creature.far = closer >= this.settings.critterNear || creature.away > this.settings.critterNearTo
    return creature.far ? this.far : this.near
  }

  /** The hat rocks as you walk, and hops off your head and back when you hit the floor. */
  wear(creature, swing, dt) {
    const { hat, landed, thud, phase } = creature
    creature.hatDrop = Math.max(0, creature.hatDrop - dt * 3)
    const hop = landed < HAT_HOP ? Math.sin((landed / HAT_HOP) * Math.PI) * thud : 0
    hat.position.y = creature.crown + creature.hatDrop * creature.hatDrop * 1.5 + hop * 0.8
    hat.rotation.z = Math.sin(phase) * swing * 0.07 + hop * 0.5
    hat.rotation.x = hop * -0.4
  }

  lay(creature, tier, dt, time) {
    const { chain, legs, head } = creature
    const cap = Math.min(MAX_SEGMENTS, creature.local ? this.settings.ownSegments : this.settings.otherSegments)
    const want = Math.max(1, Math.min(cap, creature.segments))
    // New segments grow in one after another at the tail.
    const step = 5 * dt * Math.max(1, Math.abs(want - creature.shown) / 4)
    creature.shown += Math.min(step, Math.max(-step, want - creature.shown))
    const count = Math.min(cap, Math.ceil(creature.shown - 0.001))

    const entry = tier.body(creature.body)
    const matrices = entry.mesh.instanceMatrix.array
    const colors = entry.mesh.instanceColor.array
    const gaits = entry.gait.array
    const lines = tier.outline.instanceMatrix.array
    const lineGaits = tier.gait.array
    const swing = 0.72 * creature.stride
    // As the array rounds them, or they would never compare equal.
    const tint = _tint
    legs.toArray(tint)
    creature.landed += dt
    creature.shock = Math.max(0, creature.shock - dt)
    const shaking = creature.shock > 0
    // Lit up by the laser: legs white and dark by turns.
    if (shaking) tint.fill(Math.sin(time * 40) > 0 ? 1 : 0.1)
    const wobbling = creature.landed < JELLY + count * JELLY_STEP
    creature.emoteAge += dt
    creature.posed = Math.min(1, Math.max(0, creature.posed + (creature.emote ? POSE_SPEED : -POSE_SPEED) * dt))
    const posed = creature.posed > 0
    // Red with rage, down to the toes.
    if (posed && creature.lastEmote === 'angry') _tint.set(RAGE)

    chain.begin()
    for (let i = 0; i < count; i += 1) {
      chain.segment(i, i * SPACING, _f)
      let ux = _f[3]
      let uy = _f[4]
      let uz = _f[5]
      let fx = _f[6]
      let fy = _f[7]
      let fz = _f[8]
      // Right = up x forward.
      let rx = uy * fz - uz * fy
      let ry = uz * fx - ux * fz
      let rz = ux * fy - uy * fx
      let x = _f[0]
      let y = _f[1]
      let z = _f[2]
      /** How much further off the floor its shadow lies than it would. */
      let rise = 0
      if (posed) {
        strike(creature.lastEmote, i, count, creature.emoteAge, creature.posed)
        const { side, lift, ahead, pitch, roll } = pose
        x += rx * side + ux * (lift + MIDDLE) + fx * ahead
        y += ry * side + uy * (lift + MIDDLE) + fy * ahead
        z += rz * side + uz * (lift + MIDDLE) + fz * ahead
        if (uy > 0.9) rise = lift
        if (pitch !== 0) {
          const c = Math.cos(pitch)
          const s = Math.sin(pitch)
          const vx = ux * c - fx * s
          const vy = uy * c - fy * s
          const vz = uz * c - fz * s
          fx = fx * c + ux * s
          fy = fy * c + uy * s
          fz = fz * c + uz * s
          ux = vx
          uy = vy
          uz = vz
        }
        if (roll !== 0) {
          const c = Math.cos(roll)
          const s = Math.sin(roll)
          const vx = ux * c - rx * s
          const vy = uy * c - ry * s
          const vz = uz * c - rz * s
          rx = rx * c + ux * s
          ry = ry * c + uy * s
          rz = rz * c + uz * s
          ux = vx
          uy = vy
          uz = vz
        }
        x -= ux * MIDDLE
        y -= uy * MIDDLE
        z -= uz * MIDDLE
      }
      if (shaking) {
        const jolt = Math.sin(time * 70 + i * 2.4) * 0.16
        x += rx * jolt
        y += ry * jolt
        z += rz * jolt
      }
      const flat = wobbling ? flatness(creature.landed - i * JELLY_STEP) * creature.thud : 0
      const tall = (1 - flat * 0.6) * (posed ? pose.tall : 1)
      const wide = (1 + flat * 0.45) * (posed ? pose.wide : 1)

      if (i === 0) {
        const e = head.matrix.elements
        e[0] = rx * wide
        e[1] = ry * wide
        e[2] = rz * wide
        e[4] = ux * tall
        e[5] = uy * tall
        e[6] = uz * tall
        e[8] = fx * wide
        e[9] = fy * wide
        e[10] = fz * wide
        const neck = NECK.y * tall + Math.abs(Math.sin(creature.phase)) * swing * 0.07
        e[12] = x + ux * neck + fx * NECK.z
        e[13] = y + uy * neck + fy * NECK.z
        e[14] = z + uz * neck + fz * NECK.z
        head.matrixWorldNeedsUpdate = true
        head.visible = true
        if (creature.hat.visible && creature.hat.children.length > 0) this.wear(creature, swing, dt)
      }

      _sphere.center.set(x + ux, y + uy, z + uz)
      if (!_frustum.intersectsSphere(_sphere) || tier.total >= tier.max) continue

      const close = (_eye.distanceTo(_sphere.center) - GONE_AT) / (WHOLE_AT - GONE_AT)
      if (close <= 0) continue
      const s = Math.min(1, creature.shown - i, close)
      const o = entry.n * 16
      const sw = s * wide
      const st = s * tall
      matrices[o] = rx * sw
      matrices[o + 1] = ry * sw
      matrices[o + 2] = rz * sw
      matrices[o + 3] = 0
      matrices[o + 4] = ux * st
      matrices[o + 5] = uy * st
      matrices[o + 6] = uz * st
      matrices[o + 7] = 0
      matrices[o + 8] = fx * s
      matrices[o + 9] = fy * s
      matrices[o + 10] = fz * s
      matrices[o + 11] = 0
      matrices[o + 12] = x
      matrices[o + 13] = y
      matrices[o + 14] = z
      matrices[o + 15] = 1
      const g = entry.n * 4
      gaits[g] = creature.phase - i * 0.95 + (posed ? pose.step : 0)
      gaits[g + 1] = Math.max(_f[9] ? swing : 0.35, posed ? pose.swing : 0)
      gaits[g + 2] = (i === 0 ? 1 : 0) + (i === count - 1 ? 2 : 0)
      gaits[g + 3] = _f[9] || _f[10] > 0 ? 1 + _f[10] + rise : 0
      const k = entry.n * 3
      if (colors[k] !== tint[0] || colors[k + 1] !== tint[1] || colors[k + 2] !== tint[2]) {
        colors[k] = tint[0]
        colors[k + 1] = tint[1]
        colors[k + 2] = tint[2]
        entry.repaint = true
      }
      entry.n += 1

      const l = tier.total * 16
      for (let j = 0; j < 16; j += 1) lines[l + j] = matrices[o + j]
      const m = tier.total * 4
      for (let j = 0; j < 4; j += 1) lineGaits[m + j] = gaits[g + j]
      tier.total += 1
    }
    chain.drawnCount = count
  }

  dispose() {
    if (pool === this) pool = null
    this.near.dispose()
    this.far.dispose()
  }
}
