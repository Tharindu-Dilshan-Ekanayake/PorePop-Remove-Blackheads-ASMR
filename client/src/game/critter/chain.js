import { NORMALS } from '@shared/mover'
import { groundUnder, roomAt } from '@shared/world'

/**
 * The path a centipede's head has taken, and where along it each segment sits: the body
 * follows exactly where the head went, over edges, up walls and along ceilings.
 *
 * A jump is not part of the path, or a body would pile up on the spot it jumped from. The
 * path carries on along the ground underneath, and how high the head is over it (`hop`)
 * runs down the body as a wave: each segment jumps a moment after the one before. Only a
 * jump that ends on a wall becomes part of the path after all (`bake`), and falling off a
 * wall takes the whole body down onto the floor (`plunge`), or back down the way it came up
 * if there's no room for it to lie there (`slide`).
 *
 * A ring of samples in typed arrays; nothing is allocated once a chain exists.
 */

const CAPACITY = 480
/** A new sample every so many metres. */
const STEP = 0.2
/** A jump further than this in one go is a teleport: the body is laid out afresh. */
const TELEPORT = 5
/** A body laid out on the floor winds from side to side, so a long one fits and never lies on
 *  itself: this many metres to a bend and back, turning this far off straight (radians). It
 *  takes up 8 m to one side and 16 m behind. */
const BEND = 20
const BEND_TURN = 1.9
/** Metres either side of a segment its tilt is taken over, so corners are rounded. */
const ROUND = 0.5

export const MAX_SEGMENTS = 60

/** A jump gets this much further down the body every second (m). */
const WAVE = 18
/** How often the height of a jump is noted down (s), and how many of those are kept: enough
 *  for the wave to reach the last segment. */
const TICK = 1 / 50
const TICKS = 180
/** Landing higher or lower than it jumped from, the path underneath gets there this fast (m/s). */
const SETTLE = 12
/** Falling this far off a wall, the head takes the rest of the body with it (m); and what is
 *  still up there when it lands comes down this fast (m/s). */
const PLUNGE = 0.5
const PLUNGE_SPEED = 28
/** How steeply a jump tilts the head: 1 is 45 degrees, reached at this speed up or down (m/s). */
const PITCH_SPEED = 16

/** How many samples a laid out body has: enough for every segment and its tail. */
const LAID = Math.floor(58 / STEP)

/** Which way a winding body goes at sample `k`, back from the head. */
const winding = (straight, wind, k) => straight + wind * BEND_TURN * Math.sin((k * STEP * Math.PI * 2) / BEND)

/** Which side of someone at `x` facing (hx, hz) the middle of the map is on: there's room. */
const inwards = (x, hx, hz) => (x * Math.cos(Math.atan2(-hx, -hz)) > 0 ? -1 : 1)

/** A place in the trail, moved only ever further back while a body is laid out. */
const cursor = () => ({ k: 0, acc: 0, len: 0, t: 0 })
const _here = cursor()
const _front = cursor()
const _back = cursor()

export class Chain {
  constructor() {
    this.p = new Float32Array(CAPACITY * 3)
    this.n = new Float32Array(CAPACITY * 3)
    /** 1 where there was nothing under the path: off a ledge, or falling from a wall. */
    this.air = new Uint8Array(CAPACITY)
    /** How high over the path the head was here. */
    this.rise = new Float32Array(CAPACITY)
    /** From each sample to the one before it. */
    this.gap = new Float32Array(CAPACITY)
    this.newest = 0
    this.count = 0
    /** The head's place on the path, between samples. */
    this.x = 0
    this.y = 0
    this.z = 0
    this.nx = 0
    this.ny = 1
    this.nz = 0
    this.inAir = 0
    /** How high the head is over the path, the height it's really at, and the last it stood
     *  at (-Infinity: it was on a wall). */
    this.hop = 0
    this.top = 0
    this.stood = 0
    this.flying = false
    /** Hopping backwards: the body is pushed along instead of being walked over. */
    this.backing = false
    /** Where it let go of a wall; whether the whole body is falling, from how high, how far
     *  it has got, and the furthest any of it has to go. */
    this.letGo = 0
    this.plunging = false
    /** Falling back down its own path; the surface it was last on (mover.js). */
    this.sliding = false
    this.held = 0
    this.from = 0
    this.fallen = 0
    this.highest = 0
    /** `hop` over the last few seconds, a ring; time since the newest, and since any jump. */
    this.hops = new Float32Array(TICKS)
    this.tick = 0
    this.since = 0
    this.quiet = Infinity
    /** From the head to the newest sample. */
    this.lead = 0
    /** Which way the head faces and stands, eased. */
    this.face = new Float32Array([0, 0, -1])
    this.up = new Float32Array([0, 1, 0])
    /** How far the drawn body still is behind the real one after a sudden step. */
    this.lag = 0
    /** Where each segment was drawn last, and its up and forward. */
    this.drawn = new Float32Array(MAX_SEGMENTS * 9)
    this.drawnCount = 0
    /** After the path was changed (`soften`): how far each segment was from its new place and
     *  which way it was turned, what is left of that (1 to 0), and how long it lasts (s). */
    this.old = new Float32Array(MAX_SEGMENTS * 9)
    this.ease = 0
    this.easeFor = 1
    this.changed = false
    this.fresh = false
  }

  /** The path is about to change: the segments move over from where they are now. */
  soften(seconds) {
    if (!this.drawnCount) return
    this.ease = 1
    this.easeFor = seconds
    this.changed = true
  }

  push(x, y, z, nx, ny, nz, air) {
    const last = this.newest
    const i = this.count === 0 ? 0 : (last + 1) % CAPACITY
    if (this.count > 0) {
      const dx = x - this.p[last * 3]
      const dy = y - this.p[last * 3 + 1]
      const dz = z - this.p[last * 3 + 2]
      this.gap[i] = Math.sqrt(dx * dx + dy * dy + dz * dz)
    }
    this.p[i * 3] = x
    this.p[i * 3 + 1] = y
    this.p[i * 3 + 2] = z
    this.n[i * 3] = nx
    this.n[i * 3 + 1] = ny
    this.n[i * 3 + 2] = nz
    this.air[i] = air
    this.rise[i] = this.hop
    this.newest = i
    if (this.count < CAPACITY) this.count += 1
  }

  /**
   * Lays the body out on the floor behind (x, y, z), facing (hx, hz): winding, first to one
   * side (`wind` 1) or the other (-1), or straight back (0). `soft` moves the segments over
   * from where they were instead of jumping there.
   */
  lay(x, y, z, hx, hz, { wind = inwards(x, hx, hz), soft = false } = {}) {
    this.ease = 0
    this.plunging = false
    this.sliding = false
    if (soft) this.soften(0.5)
    const n = LAID
    const straight = Math.atan2(-hx, -hz)
    let px = x
    let pz = z
    this.count = n
    // Oldest first in the ring, so back to front.
    for (let k = 0; k < n; k += 1) {
      const i = n - 1 - k
      const ground = groundUnder(px, pz, y + 0.9)
      this.p[i * 3] = px
      this.p[i * 3 + 1] = ground > y - 1 ? ground : y
      this.p[i * 3 + 2] = pz
      this.n[i * 3] = 0
      this.n[i * 3 + 1] = 1
      this.n[i * 3 + 2] = 0
      this.air[i] = 0
      this.rise[i] = 0
      this.gap[i] = STEP
      const a = winding(straight, wind, k)
      px += Math.sin(a) * STEP
      pz += Math.cos(a) * STEP
    }
    this.newest = n - 1
    this.x = x
    this.y = y
    this.z = z
    this.nx = 0
    this.ny = 1
    this.nz = 0
    this.lead = 0
    this.lag = 0
    this.inAir = 0
    this.hop = 0
    this.top = y
    this.stood = y
    this.letGo = -Infinity
    this.flying = false
    this.backing = false
    this.calm()
    this.face[0] = hx
    this.face[1] = 0
    this.face[2] = hz
    this.up[0] = 0
    this.up[1] = 1
    this.up[2] = 0
  }

  /** No jump is under way any more, anywhere down the body. */
  calm() {
    this.hop = 0
    this.hops.fill(0)
    this.since = 0
    this.quiet = Infinity
  }

  /** Which way (see `lay`) this body has room to lie on the floor there; null if none has. */
  room(x, y, z, hx, hz) {
    const straight = Math.atan2(-hx, -hz)
    const first = inwards(x, hx, hz)
    for (let way = 0; way < 3; way += 1) {
      const wind = way === 0 ? first : way === 1 ? -first : 0
      let px = x
      let pz = z
      let k = 0
      for (; k * STEP < this.drawnCount; k += 1) {
        const a = winding(straight, wind, k)
        px += Math.sin(a) * STEP
        pz += Math.cos(a) * STEP
        if (!roomAt(px, y, pz)) break
      }
      if (k * STEP >= this.drawnCount) return wind
    }
    return null
  }

  /**
   * On the floor at (x, y, z) after a short drop off a wall: the body lies down behind you,
   * if there's room. Or, after a hop backwards, straightens out.
   */
  relax(x, y, z, hx, hz) {
    let wind = 0
    if (this.backing) {
      this.backing = false
      const b = this.index(Math.min(this.count, 8)) * 3
      if ((x - this.p[b]) * hx + (z - this.p[b + 2]) * hz < 1) return false
    } else wind = this.room(x, y, z, hx, hz)
    if (wind === null) return false
    this.lay(x, y, z, hx, hz, { wind, soft: true })
    return true
  }

  /**
   * Falling off a wall, at (x, y, z) by now: from here on the path is the floor below, and
   * every segment falls to its place on it as fast as the head does. False if there's no
   * floor or no room on it.
   */
  plunge(x, y, z, hx, hz) {
    this.letGo = -Infinity
    const ground = groundUnder(x, z, y)
    if (ground === -Infinity) return false
    const wind = this.room(x, ground, z, hx, hz)
    if (wind === null) return false
    this.lay(x, ground, z, hx, hz, { wind, soft: true })
    this.hop = y - ground
    this.top = y
    this.quiet = 0
    this.flying = true
    this.plunging = this.ease > 0
    this.from = y
    this.fallen = 0
    this.highest = Infinity
    return true
  }

  /** Falling down the wall it climbed, now at height `y`: the path ends where it was that low. */
  slide(y) {
    let gone = 0
    while (this.count > 2 && this.p[this.newest * 3 + 1] > y) {
      gone += this.gap[this.newest]
      this.newest = (this.newest - 1 + CAPACITY) % CAPACITY
      this.count -= 1
    }
    // A stretch it had gone sideways goes all at once.
    if (gone > 1.5) this.soften(0.3)
  }

  /** A jump just ended on a wall: the path goes through the air after all, as the head did. */
  bake() {
    this.soften(0.35)
    let k = 1
    for (; k <= this.count; k += 1) {
      const i = this.index(k)
      if (this.rise[i] === 0) break
      this.p[i * 3 + 1] += this.rise[i]
      if (this.rise[i] > 0.12) this.air[i] = 1
      this.rise[i] = 0
    }
    for (let j = 1; j < k && j < this.count; j += 1) {
      const i = this.index(j)
      const a = i * 3
      const b = this.index(j + 1) * 3
      this.gap[i] = Math.hypot(this.p[a] - this.p[b], this.p[a + 1] - this.p[b + 1], this.p[a + 2] - this.p[b + 2])
    }
    this.y += this.hop
    this.calm()
  }

  /**
   * Moves the head to (x, y, z) on surface `n` (mover.js), facing (hx, hy, hz).
   * Returns how far it went along its path, jumps not counted.
   */
  advance(x, y, z, n, hx, hy, hz, air, dt, reach) {
    let dx = x - this.x
    let dz = z - this.z
    const rise = y - this.top
    if (this.count === 0 || dx * dx + rise * rise + dz * dz > TELEPORT * TELEPORT) {
      const flat = Math.hypot(hx, hz) > 0.1
      this.lay(x, y, z, flat ? hx : 0, flat ? hz : -1)
      return 0
    }
    this.ease = Math.max(0, this.ease - dt / this.easeFor)
    if (this.flying && !air) {
      if (n === 0 && (this.backing || this.stood === -Infinity) && this.relax(x, y, z, hx, hz)) return 0
      if (n !== 0 && this.hop > 0.05) this.bake()
    }
    if (this.plunging) {
      this.fallen = air ? Math.max(this.fallen, this.from - y) : this.fallen + PLUNGE_SPEED * dt
      if (!this.changed && this.fallen > this.highest) {
        // All down: nothing left to ease but sideways.
        this.plunging = false
        for (let i = 0; i < MAX_SEGMENTS; i += 1) this.old[i * 9 + 1] = Math.min(0, this.old[i * 9 + 1])
      }
    }
    if (!air) this.sliding = false
    if (n !== 0) {
      this.letGo = y
      this.held = n
    } else if (air && y < this.letGo - PLUNGE) {
      if (this.plunge(x, y, z, hx, hz)) return 0
      // (From under a roof there's no wall to come down by.)
      this.sliding = this.held !== 5
    }
    if (this.sliding) this.slide(y)
    this.flying = air === 1
    if (this.backing) for (let i = 0; i < this.count; i += 1) {
      this.p[i * 3] += dx
      this.p[i * 3 + 2] += dz
    }
    const loose = this.leap(x, y, z, n, air, rise, dt)
    let dy = y - this.hop - this.y
    const moved = Math.sqrt(dx * dx + dy * dy + dz * dz)
    // Round a corner the head steps half a metre at once: the drawn body catches up.
    const extra = moved - reach * dt * 1.5 - 0.05
    if (extra > 0) this.lag = Math.min(2.5, this.lag + extra)
    this.lag *= Math.exp(-13 * dt)

    const normal = NORMALS[n]
    this.x = x
    this.y = y - this.hop
    this.z = z
    this.nx = normal[0]
    this.ny = normal[1]
    this.nz = normal[2]
    this.inAir = this.sliding ? 0 : loose
    const i = this.newest * 3
    dx = x - this.p[i]
    dy = this.y - this.p[i + 1]
    dz = z - this.p[i + 2]
    this.lead = Math.sqrt(dx * dx + dy * dy + dz * dz)
    if (this.lead >= STEP && !this.sliding) {
      this.push(x, this.y, z, this.nx, this.ny, this.nz, loose)
      this.lead = 0
    }
    const k = 1 - Math.exp(-14 * dt)
    // Looking up on the way up and down on the way down.
    const pitch = air && dt > 0 ? Math.max(-1, Math.min(0.8, rise / dt / PITCH_SPEED)) : 0
    turn(this.up, this.nx - hx * pitch, this.ny, this.nz - hz * pitch, k)
    turn(this.face, hx, hy + pitch, hz, k)
    return moved
  }

  /**
   * Keeps `hop` and its history: the head is now at `y`, having gone up by `rise`. Returns
   * 1 if there's nothing under its path either.
   */
  leap(x, y, z, n, air, rise, dt) {
    const from = this.hop
    let hop = from
    let loose = 0
    if (air && n === 0) {
      const ground = groundUnder(x, z, y + 0.05)
      if (this.stood > -Infinity) {
        // Over the ground, or where the ground was; lower than that, the path goes down too.
        const want = Math.max(0, y - Math.max(ground, this.stood))
        hop += rise
        hop = Math.max(0, hop + Math.max(-SETTLE * dt, Math.min(SETTLE * dt, want - hop)))
      } else hop = 0
      loose = y - hop - ground > 0.12 ? 1 : 0
    } else {
      hop = Math.max(0, hop + Math.min(0, rise) - SETTLE * dt)
      this.stood = n === 0 ? y : -Infinity
    }
    this.hop = hop
    this.top = y
    this.quiet = hop > 0 || from > 0 ? 0 : this.quiet + dt
    // Noted at even times, whatever the frame rate, or the wave would shiver.
    this.since += dt
    while (this.since >= TICK) {
      this.since -= TICK
      this.tick = (this.tick + 1) % TICKS
      // (Falling off a wall, everything falls at once: no wave.)
      this.hops[this.tick] = this.plunging ? 0 : from + (hop - from) * Math.max(0, 1 - this.since / dt)
    }
    return loose
  }

  /** How high the jump is, `d` metres down the body. */
  hopAt(d) {
    if (d <= 0) return this.hop
    const ago = d / WAVE
    const last = this.hops[this.tick]
    if (ago < this.since) return this.hop + (last - this.hop) * (ago / this.since)
    const back = (ago - this.since) / TICK
    const k = Math.floor(back)
    if (k >= TICKS - 2) return 0
    const a = this.hops[(this.tick - k + TICKS) % TICKS]
    const b = this.hops[(this.tick - k - 1 + TICKS) % TICKS]
    return a + (b - a) * (back - k)
  }

  start(cur) {
    cur.k = 0
    cur.acc = 0
    cur.len = this.lead
    cur.t = 0
  }

  /** Moves `cur` to `d` metres behind the head. */
  seek(cur, d) {
    while (cur.k < this.count && cur.acc + cur.len < d) {
      cur.acc += cur.len
      cur.k += 1
      cur.len = cur.k < this.count ? this.gap[this.index(cur.k)] : 0
    }
    cur.t = cur.len > 1e-5 ? Math.min(1, Math.max(0, (d - cur.acc) / cur.len)) : 0
  }

  /** Where sample `k` (1 = newest) is in the ring. */
  index(k) {
    return (this.newest - (k - 1) + CAPACITY) % CAPACITY
  }

  /** The point (or, with `normals`, which way is up) at a cursor, into `out` at `o`. */
  read(cur, normals, out, o) {
    const from = normals ? this.n : this.p
    const b = this.index(Math.min(this.count, cur.k + 1)) * 3
    const t = cur.t
    if (cur.k === 0) {
      const ax = normals ? this.nx : this.x
      const ay = normals ? this.ny : this.y
      const az = normals ? this.nz : this.z
      out[o] = ax + (from[b] - ax) * t
      out[o + 1] = ay + (from[b + 1] - ay) * t
      out[o + 2] = az + (from[b + 2] - az) * t
      return
    }
    const a = this.index(cur.k) * 3
    out[o] = from[a] + (from[b] - from[a]) * t
    out[o + 1] = from[a + 1] + (from[b + 1] - from[a + 1]) * t
    out[o + 2] = from[a + 2] + (from[b + 2] - from[a + 2]) * t
  }

  /** How much there is nothing under the path at a cursor (0-1). */
  loose(cur) {
    const b = this.air[this.index(Math.min(this.count, cur.k + 1))]
    const a = cur.k === 0 ? this.inAir : this.air[this.index(cur.k)]
    return a + (b - a) * cur.t
  }

  /** Starts laying out the body: call once before `segment(0)`, `segment(1)`... */
  begin() {
    this.start(_here)
    this.start(_front)
    this.start(_back)
    this.fresh = this.changed
    this.changed = false
    if (this.fresh) this.highest = 0
  }

  /**
   * Works out segment `i`, `d` metres behind the head, into `f`: position (0-2), up
   * (3-5), forward (6-8), 1 if its feet touch something (9), how high it is over the ground
   * in a jump (10). In order, after `begin`.
   */
  segment(i, d, f) {
    const at = d + this.lag
    this.seek(_here, at)
    this.read(_here, false, f, 0)
    this.seek(_front, Math.max(0, at - ROUND))
    this.seek(_back, at + ROUND)
    const loose = this.loose(_here)
    f[9] = loose < 0.5 ? 1 : 0

    let ux = f[3]
    let uy = f[4]
    let uz = f[5]
    let fx
    let fy
    let fz
    this.read(_front, false, _a, 0)
    this.read(_back, false, _b, 0)
    fx = _a[0] - _b[0]
    fy = _a[1] - _b[1]
    fz = _a[2] - _b[2]
    if (i === 0) {
      ux = this.up[0]
      uy = this.up[1]
      uz = this.up[2]
      fx = this.face[0]
      fy = this.face[1]
      fz = this.face[2]
    } else {
      this.read(_front, true, _a, 0)
      this.read(_back, true, _b, 0)
      const nx = _a[0] + _b[0]
      const ny = _a[1] + _b[1]
      const nz = _a[2] + _b[2]
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz)
      // Straight from floor to ceiling there is no in-between: keep the last one's.
      if (l > 0.2) {
        ux = nx / l
        uy = ny / l
        uz = nz / l
      }
    }
    // Forward, square to up.
    const dot = fx * ux + fy * uy + fz * uz
    fx -= ux * dot
    fy -= uy * dot
    fz -= uz * dot
    const l = Math.sqrt(fx * fx + fy * fy + fz * fz)
    if (l > 0.05) {
      f[6] = fx / l
      f[7] = fy / l
      f[8] = fz / l
    } else squareUp(f, ux, uy, uz)
    f[3] = ux
    f[4] = uy
    f[5] = uz
    if (i > 0) {
      const w = (loose + this.loose(_front) + this.loose(_back)) / 3
      if (w > 0) this.dangle(f, w)
    }
    _last.set(f)
    f[10] = 0
    if (this.quiet < TICKS * TICK) this.lift(f, i, d)

    const { drawn } = this
    const o = i * 9
    if ((this.ease > 0 || this.plunging) && i < this.drawnCount) this.blend(f, o)
    for (let j = 0; j < 9; j += 1) drawn[o + j] = f[j]
  }

  /** Eases a segment over from where it was before the path changed. */
  blend(f, o) {
    const { old } = this
    if (this.fresh) {
      for (let j = 0; j < 9; j += 1) old[o + j] = this.drawn[o + j] - (j < 3 ? f[j] : 0)
      if (old[o + 1] > this.highest) this.highest = old[o + 1]
    }
    const w = this.ease * this.ease * (3 - 2 * this.ease)
    f[0] += old[o] * w
    f[2] += old[o + 2] * w
    if (this.plunging && old[o + 1] > 0) {
      const high = Math.max(0, old[o + 1] - this.fallen)
      f[1] += high
      if (o > 0 && high > 0.04) {
        f[9] = 0
        f[10] = high
      }
    } else f[1] += old[o + 1] * w
    aim(
      f,
      f[6] + (old[o + 6] - f[6]) * w, f[7] + (old[o + 7] - f[7]) * w, f[8] + (old[o + 8] - f[8]) * w,
      f[3] + (old[o + 3] - f[3]) * w, f[4] + (old[o + 4] - f[4]) * w, f[5] + (old[o + 5] - f[5]) * w,
    )
  }

  /**
   * In mid-air a body points where it's going, however steep, and bends no more than it has
   * to from the segment in front. `w`: how much of it is in mid-air (0-1).
   */
  dangle(f, w) {
    this.read(_front, false, _a, 0)
    this.read(_back, false, _b, 0)
    let tx = _a[0] - _b[0]
    let ty = _a[1] - _b[1]
    let tz = _a[2] - _b[2]
    const l = Math.sqrt(tx * tx + ty * ty + tz * tz)
    if (l < 0.05) return
    tx /= l
    ty /= l
    tz /= l
    let ux = _last[3]
    let uy = _last[4]
    let uz = _last[5]
    const c = 1 + tx * _last[6] + ty * _last[7] + tz * _last[8]
    if (c > 0.05) {
      const s = (ux * tx + uy * ty + uz * tz) / c
      ux -= (tx + _last[6]) * s
      uy -= (ty + _last[7]) * s
      uz -= (tz + _last[8]) * s
    }
    aim(f, f[6] + (tx - f[6]) * w, f[7] + (ty - f[7]) * w, f[8] + (tz - f[8]) * w, f[3] + (ux - f[3]) * w, f[4] + (uy - f[4]) * w, f[5] + (uz - f[5]) * w)
  }

  /** Puts segment `i` as high as the jump is by now, `d` metres down, tilted along the wave. */
  lift(f, i, d) {
    if (this.plunging && i > 0) return
    // Only what stands on a floor jumps; the head always goes where it really is.
    const on = i === 0 ? 1 : Math.max(0, f[4])
    const h = this.hopAt(d) * on
    f[1] += h
    f[10] = h
    if (h > 0.04) f[9] = 0
    if (i === 0) return
    const slope = ((this.hopAt(d - ROUND) - this.hopAt(d + ROUND)) / (ROUND * 2)) * on
    if (slope !== 0) aim(f, f[6], f[7] + slope, f[8], f[3], f[4], f[5])
  }
}

const _a = new Float32Array(3)
const _b = new Float32Array(3)
/** The segment before, as the path alone has it (see `segment`). */
const _last = new Float32Array(11)

/** Faces the segment in `f` along (x, y, z), its up as near (ux, uy, uz) as that allows. */
function aim(f, x, y, z, ux, uy, uz) {
  const l = Math.sqrt(x * x + y * y + z * z)
  if (l < 0.05) return
  x /= l
  y /= l
  z /= l
  const dot = ux * x + uy * y + uz * z
  ux -= x * dot
  uy -= y * dot
  uz -= z * dot
  const u = Math.sqrt(ux * ux + uy * uy + uz * uz)
  if (u < 0.05) return
  f[3] = ux / u
  f[4] = uy / u
  f[5] = uz / u
  f[6] = x
  f[7] = y
  f[8] = z
}

/** Eases unit vector `v` towards (x, y, z), going round rather than through zero. */
function turn(v, x, y, z, k) {
  let ax = v[0] + (x - v[0]) * k
  let ay = v[1] + (y - v[1]) * k
  let az = v[2] + (z - v[2]) * k
  const l = Math.sqrt(ax * ax + ay * ay + az * az)
  if (l < 0.15) {
    ax = x
    ay = y
    az = z
  } else {
    ax /= l
    ay /= l
    az /= l
  }
  v[0] = ax
  v[1] = ay
  v[2] = az
}

/** Makes the last forward in `f` square to a new up, or any forward if it's along it. */
function squareUp(f, ux, uy, uz) {
  let x = f[6]
  let y = f[7]
  let z = f[8]
  let dot = x * ux + y * uy + z * uz
  if (Math.abs(dot) > 0.98 || x * x + y * y + z * z < 0.5) {
    x = 0
    y = Math.abs(uy) > 0.9 ? 0 : 1
    z = Math.abs(uy) > 0.9 ? -1 : 0
    dot = x * ux + y * uy + z * uz
  }
  x -= ux * dot
  y -= uy * dot
  z -= uz * dot
  const l = Math.sqrt(x * x + y * y + z * z) || 1
  f[6] = x / l
  f[7] = y / l
  f[8] = z / l
}
