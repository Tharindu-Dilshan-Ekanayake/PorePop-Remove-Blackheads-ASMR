import { beamAt, gustAt } from './hazards.js'
import { GONE, LOBBY, moveWorld, sectionAt, SECTIONS, solidsNear, SPAWN, STAGES } from './world.js'

/**
 * How a centipede moves: walks on floors, up walls and upside down under roofs.
 *
 * Plain numbers in, plain numbers out, nothing allocated per step: the client runs it
 * once a frame, and the tests run it to climb every stage the way a player would.
 *
 * A mover's position is the point its feet touch: on the floor, on the wall, on the
 * ceiling. Which way is up there is its surface code `n`.
 */

/** Surface codes, as directions away from the surface: floor, +X, -X, +Z, -Z, ceiling. */
export const NORMALS = [
  [0, 1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0, -1, 0],
]
/** For each surface, the direction heading 0 points, and the one a quarter turn on. */
const FORWARD = [[0, 0, 1], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0, 1]]
const SIDE = [[1, 0, 0], [0, 0, -1], [0, 0, -1], [1, 0, 0], [1, 0, 0], [1, 0, 0]]

/** A heading along surface `n` as one angle (what goes over the network). */
export function headingAngle(n, x, y, z) {
  const f = FORWARD[n]
  const s = SIDE[n]
  return Math.atan2(x * s[0] + y * s[1] + z * s[2], x * f[0] + y * f[1] + z * f[2])
}
export function headingVector(n, angle, out) {
  const f = FORWARD[n]
  const s = SIDE[n]
  const c = Math.cos(angle)
  const k = Math.sin(angle)
  out.x = f[0] * c + s[0] * k
  out.y = f[1] * c + s[1] * k
  out.z = f[2] * c + s[2] * k
  return out
}

/** How far the body keeps off walls it isn't climbing. */
export const RADIUS = 0.5
const TALL = 1.5
const STEP_UP = 0.85
const GRAVITY = 32
const JUMP_SPEED = 11
/** A jump still counts this long after you've run off an edge, or this long before you land (s). */
const JUMP_GRACE = 0.12
const ACCELERATION = 14
/** Hanging still costs Grip as if climbing this fast (m/s). */
const HANG_SPEED = 1.5
/** Grip is back to full after this long on the ground (s). */
const REGRIP_SECONDS = 0.6
/** After hopping off a wall, this long before you can grab one again (s). */
const HOP_COOLDOWN = 0.35
/** How hard you have to push into a wall to climb it (0-1 of full input). */
const PUSH_TO_CLIMB = 0.35
/** Nothing narrower is climbed (m): the side of a panel, half a metre deep, leads nowhere. */
const NARROW = 1
/** Ice: how fast you slide down it without pushing (m/s), and how soon you stop sideways. */
const ICE_SLIDE = 4
const ICE_GLIDE = 4
/** A beam catches you this close above or below it. */
const BEAM_REACH = 0.45

/**
 * Help on the glass (`can.assist`), for thumbs and keys alike: a push this near to straight up or sideways is
 * taken as just that, and at the edge of red glass you stop until you've pushed on for
 * EDGE_HOLD seconds, harder than EDGE_PUSH. The wind alone needs longer.
 */
const NEARLY = 3
const EDGE_HOLD = 0.45
const EDGE_PUSH = 0.8
const EDGE_HOLD_WIND = 0.9

/**
 * And on a zigzag it finds the way: pushing up, with glass over you, you go over to where the
 * white goes on by yourself. Not for frames that slide or blink: those you have to time.
 * Up and across at once until ROW_END below the glass, then straight across. Steering well
 * off to a side (over LEAN of the push up) is steering: then it leaves you to it.
 */
const PUSH_UP = 0.35
const LEAN = 0.75
const ROW_END = 0.6
const ACROSS = 0.75
/** The way on is looked for this finely, and has to be white this far to both sides (m). */
const LOOK_STEP = 0.4
const LOOK_ROOM = 0.7

export function createMover(x = 0, y = 0, z = 0) {
  return {
    x, y, z,
    vx: 0, vy: 0, vz: 0,
    /** 'ground' | 'air' | 'climb' */
    mode: 'ground',
    n: 0,
    /** Heading along the surface (a unit vector). */
    hx: 0, hy: 0, hz: -1,
    grip: Infinity,
    /** The solid being climbed, or stood on if it moves; and where it was. */
    on: null,
    onX: 0,
    /** Sideways speed along a wall, and how long you've been held at the edge of glass. */
    drift: 0,
    edge: 0,
    held: false,
    /** The frame you're on when the way on was last looked for, and where that is (x). */
    guideOn: null,
    guideX: NaN,
    /** Seconds until walls can be grabbed again; `slipped`: not before touching ground. */
    cooldown: 0,
    slipped: false,
    /** Seconds since you were on your feet, and how long a jump you asked for in the air still counts. */
    off: 0,
    asked: 0,
    speed: 0,
    /**
     * What just happened: '' | 'jump' | 'land' | 'climb' | 'top' | 'slip' | 'glass' | 'kill'
     * | 'zap' (a beam) | 'fade' (what you held on to went) | 'edge' (held back from glass).
     */
    event: '',
  }
}

/** Puts a mover somewhere, standing, with nothing left over from before. */
export function placeMover(m, x, y, z) {
  m.x = x
  m.y = y
  m.z = z
  m.vx = m.vy = m.vz = 0
  m.mode = 'ground'
  m.n = 0
  m.on = null
  m.drift = 0
  m.edge = 0
  m.slipped = false
  m.cooldown = 0
  m.off = 0
  m.asked = 0
  // All of it, whatever that is for you: the next step cuts it down to size.
  m.grip = Infinity
}

const climbable = (s) => s.kind === 'climb' || s.kind === 'glass'

function solidAt(list, x, y, z) {
  for (let i = 0; i < list.length; i += 1) {
    const s = list[i]
    if (x >= s.minX && x <= s.maxX && y >= s.minY && y <= s.maxY && z >= s.minZ && z <= s.maxZ) return s
  }
  return null
}

function floorUnder(list, x, z, maxY) {
  let best = null
  for (let i = 0; i < list.length; i += 1) {
    const s = list[i]
    if (s.maxY <= maxY && x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ && (!best || s.maxY > best.maxY)) best = s
  }
  return best
}

function grab(m, s, n) {
  const [nx, , nz] = NORMALS[n]
  m.mode = 'climb'
  m.n = n
  m.on = s
  if (nx > 0) m.x = s.maxX
  else if (nx < 0) m.x = s.minX
  if (nz > 0) m.z = s.maxZ
  else if (nz < 0) m.z = s.minZ
  m.y += 0.3
  m.vx = m.vy = m.vz = 0
  m.drift = 0
  m.edge = 0
  m.guideOn = null
  m.hx = 0
  m.hy = 1
  m.hz = 0
  m.event = 'climb'
}

function letGo(m, event, push, vy) {
  const [nx, , nz] = NORMALS[m.n]
  m.x += nx * RADIUS
  m.z += nz * RADIUS
  m.vx = nx * push
  m.vz = nz * push
  m.vy = vy
  if (m.n === 5) m.y -= TALL
  // On your feet again on the way down, facing the wall you fell from.
  if (m.n !== 0 && m.n !== 5) {
    m.hx = -nx
    m.hy = 0
    m.hz = -nz
  }
  m.mode = 'air'
  m.n = 0
  m.on = null
  m.off = JUMP_GRACE
  m.asked = 0
  m.event = event
}

/**
 * Keeps the body clear of `list`'s walls; grabs one if the input pushes into it. From the
 * ground only with your Grip all back: still pushing at the wall you just slipped off, you
 * catch your breath first instead of slipping again and again.
 */
function collide(m, list, ix, iz, fullGrip) {
  const rested = m.mode !== 'ground' || m.grip >= fullGrip * 0.98
  for (let i = 0; i < list.length; i += 1) {
    const s = list[i]
    if (s.minY >= m.y + TALL || s.maxY <= m.y + (m.mode === 'ground' ? STEP_UP : 0.05)) continue
    const cx = Math.min(s.maxX, Math.max(s.minX, m.x))
    const cz = Math.min(s.maxZ, Math.max(s.minZ, m.z))
    let dx = m.x - cx
    let dz = m.z - cz
    const d2 = dx * dx + dz * dz
    if (d2 >= RADIUS * RADIUS) continue
    if (d2 < 1e-8) {
      // Inside it: out by the nearest side.
      const w = m.x - s.minX
      const e = s.maxX - m.x
      const north = m.z - s.minZ
      const south = s.maxZ - m.z
      const least = Math.min(w, e, north, south)
      if (least === w) m.x = s.minX - RADIUS
      else if (least === e) m.x = s.maxX + RADIUS
      else if (least === north) m.z = s.minZ - RADIUS
      else m.z = s.maxZ + RADIUS
      continue
    }
    const d = Math.sqrt(d2)
    dx /= d
    dz /= d
    // Square on to a face (not round a corner), and pushing into it: climb.
    const wide = (dx === 0 ? s.maxX - s.minX : s.maxZ - s.minZ) >= NARROW
    if (wide && s.kind === 'climb' && !m.slipped && rested && m.cooldown <= 0 && m.grip > 0 && (dx === 0 || dz === 0) && -(ix * dx + iz * dz) > PUSH_TO_CLIMB) {
      grab(m, s, dx > 0.5 ? 1 : dx < -0.5 ? 2 : dz > 0.5 ? 3 : 4)
      return
    }
    m.x = cx + dx * RADIUS
    m.z = cz + dz * RADIUS
  }
}

/** Which way the wind blows along the wall at `m`, in m/s: gusts of Stages 12, 18 and 20. */
function windAt(m, winds, t) {
  for (let i = 0; i < winds.length; i += 1) {
    const w = winds[i]
    if (m.y >= w.minY && m.y < w.maxY && Math.abs(m.z - w.z) < 1) return w.force * gustAt(w, t)
  }
  return 0
}

const zapped = (m, beams, t) => {
  for (let i = 0; i < beams.length; i += 1) {
    const b = beams[i]
    if (Math.abs(m.y - b.y) < BEAM_REACH && Math.abs(m.z - b.z) < 1 && m.x > b.minX && m.x < b.maxX && beamAt(b, t) === 1) return true
  }
  return false
}

/** With help on: still held back from the glass `s` you're about to be on? */
function heldBack(m, s, can, push, dt) {
  if (!can.assist || s.kind !== 'glass' || m.on.kind === 'glass') return false
  if (m.edge === 0) m.event = 'edge'
  m.edge += push >= EDGE_PUSH ? dt : (dt * EDGE_HOLD) / EDGE_HOLD_WIND
  if (m.edge > EDGE_HOLD) return false
  m.held = true
  return true
}

const still = (s) => s !== null && !s.move && !s.blink
const white = (list, x, y, z) => {
  const s = solidAt(list, x, y, z)
  return still(s) && s.kind === 'climb'
}

/**
 * The nearest x to `from` where a wall facing south is white at height `y`, with room to both
 * sides; NaN if there's none, or none to be reached over white at height `along`.
 */
function wayOn(list, from, y, z, along = NaN) {
  let left = true
  let right = true
  for (let d = LOOK_STEP; d < 24 && (left || right); d += LOOK_STEP) {
    for (let side = -1; side <= 1; side += 2) {
      if (!(side < 0 ? left : right)) continue
      const x = from + side * d
      if (!Number.isNaN(along) && !white(list, x, along, z)) {
        if (side < 0) left = false
        else right = false
      } else if (white(list, x, y, z) && white(list, x - LOOK_ROOM, y, z) && white(list, x + LOOK_ROOM, y, z)) return x
    }
  }
  return NaN
}

/** How far across the way on is, while there's glass over you; 0 if you're under it. */
function wayAcross(m, list) {
  const { on } = m
  if (!still(on) || on.kind !== 'climb') return 0
  const z = m.z - 0.15
  const above = solidAt(list, m.x, on.maxY + 0.3, z)
  if (!still(above) || (above.kind !== 'glass' && Number.isNaN(m.guideX))) {
    m.guideOn = null
    return 0
  }
  if (m.guideOn !== on) {
    m.guideOn = on
    m.guideX = above.kind === 'glass' ? wayOn(list, m.x, on.maxY + 0.3, z, m.y) : NaN
  }
  const dx = m.guideX - m.x
  return Math.abs(dx) > 0.08 ? dx : 0
}

function climbStep(m, list, ix, iz, dt, can, wind) {
  const speed = can.climb
  const startX = m.x
  const startY = m.y
  const startZ = m.z
  if (m.n === 5) {
    // Under a roof: left, right, back and forth, upside down.
    const x = m.x + ix * speed * dt
    const z = m.z + iz * speed * dt
    const s = solidAt(list, x, m.y + 0.15, z)
    if (s && climbable(s)) {
      const clear = !solidAt(list, x + Math.sign(ix) * RADIUS, m.y - 0.6, z) && !solidAt(list, x, m.y - 0.6, z + Math.sign(iz) * RADIUS)
      if (clear) {
        m.x = x
        m.z = z
        m.on = s
      }
    } else if (!s && !solidAt(list, x, m.y - 0.6, z)) {
      // Past its edge: round onto the outside face.
      const on = m.on
      const n = z > on.maxZ ? 3 : z < on.minZ ? 4 : x > on.maxX ? 1 : 2
      m.y = on.minY
      grab(m, on, n)
    }
  } else {
    const [nx, , nz] = NORMALS[m.n]
    // Pushing into the wall climbs it, pulling away goes down, the rest goes along it.
    let into = -(ix * nx + iz * nz)
    let ax = ix + into * nx
    let az = iz + into * nz
    if (can.assist) {
      const along = Math.abs(ax) + Math.abs(az)
      if (Math.abs(into) > along * NEARLY) ax = az = 0
      else if (along > Math.abs(into) * NEARLY) into = 0
    }
    const { ice } = m.on
    if (can.assist && m.n === 3 && into > PUSH_UP && Math.abs(ax) < into * LEAN) {
      const dx = wayAcross(m, list)
      if (dx) {
        const push = Math.min(1, Math.hypot(into, ax))
        const near = m.on.maxY - m.y < ROW_END
        // On ice you'd slide down, going only across.
        const up = near ? (ice ? ICE_SLIDE / (speed + ICE_SLIDE) : 0) : Math.sqrt(1 - ACROSS * ACROSS)
        ax = Math.sign(dx) * Math.min(1, Math.abs(dx) / (ice ? 1 : 0.25)) * Math.sqrt(1 - up * up) * push
        into = up * (ice ? 1 : push)
      }
    }
    const drift = ax * speed + (nz === 0 ? 0 : wind)
    m.drift = ice ? m.drift + (drift - m.drift) * (1 - Math.exp(-ICE_GLIDE * dt)) : drift
    const tx = Math.abs(m.drift) > 0.01 ? m.drift * dt : 0
    const tz = az * speed * dt
    if (tx !== 0 || tz !== 0) {
      const x = m.x + tx
      const z = m.z + tz
      const s = solidAt(list, x - nx * 0.15, m.y, z - nz * 0.15)
      const blocked = solidAt(list, x + nx * 0.3 + Math.sign(tx) * RADIUS, m.y, z + nz * 0.3 + Math.sign(tz) * RADIUS)
      if (s && climbable(s) && !blocked && !heldBack(m, s, can, (ax * tx + az * tz) / Math.hypot(tx, tz), dt)) {
        m.x = x
        m.z = z
        m.on = s
      } else if (nz === 0 && !s && !blocked && floorUnder(list, x + nx * RADIUS, z, m.y)?.kind === 'solid') {
        // The end of a side wall, with floor beyond it: off it and on, instead of hanging there.
        m.cooldown = HOP_COOLDOWN
        letGo(m, 'off', 0, 0)
        m.z = z
        m.vz = az * speed
        m.hx = 0
        m.hz = Math.sign(tz)
        return 0
      } else m.drift = 0
    }
    const dy = (into * speed - (ice ? ICE_SLIDE * (1 - Math.max(0, into)) : 0)) * dt
    if (dy > 0) {
      const y = m.y + dy
      const s = solidAt(list, m.x - nx * 0.15, y, m.z - nz * 0.15)
      const over = solidAt(list, m.x + nx * 0.4, y + 0.1, m.z + nz * 0.4)
      if (over) {
        if (over.kind === 'climb') {
          // Under a roof now: hang from it.
          m.n = 5
          m.on = over
          m.x += nx * (RADIUS + 0.1)
          m.z += nz * (RADIUS + 0.1)
          m.y = over.minY
          m.hx = nx
          m.hy = 0
          m.hz = nz
        }
      } else if (s) {
        if (climbable(s) && !heldBack(m, s, can, into, dt)) {
          m.y = y
          m.on = s
        }
      } else if (!m.on.noMount) {
        // Over the top.
        m.y = m.on.maxY
        m.x -= nx * (RADIUS + 0.1)
        m.z -= nz * (RADIUS + 0.1)
        m.mode = 'ground'
        m.n = 0
        m.on = null
        m.hx = -nx
        m.hy = 0
        m.hz = -nz
        m.vx = m.vy = m.vz = 0
        m.event = 'top'
        return 0
      }
    } else if (dy < 0) {
      const y = m.y + dy
      const floor = floorUnder(list, m.x + nx * RADIUS, m.z + nz * RADIUS, m.y + 0.1)
      if (floor && y <= floor.maxY + 0.02) {
        m.x += nx * (RADIUS + 0.02)
        m.z += nz * (RADIUS + 0.02)
        m.y = floor.maxY
        m.mode = 'ground'
        m.n = 0
        m.on = null
        m.hx = nx
        m.hy = 0
        m.hz = nz
        return 0
      }
      const s = solidAt(list, m.x - nx * 0.15, y, m.z - nz * 0.15)
      if (s && climbable(s) && !heldBack(m, s, can, -into, dt)) {
        m.y = y
        m.on = s
      }
    }
  }
  const dx = m.x - startX
  const dy = m.y - startY
  const dz = m.z - startZ
  const moved = Math.sqrt(dx * dx + dy * dy + dz * dz)
  if (moved > 1e-4 && m.event !== 'climb' && (m.n === 5 ? dy === 0 : moved < speed * dt * 1.5)) {
    m.hx = dx / moved
    m.hy = dy / moved
    m.hz = dz / moved
  }
  return moved
}

/**
 * Moves `m` on by `dt` seconds (at most 0.05).
 *
 * @param {object} m from createMover
 * @param {number} ix input along +X, and `iz` along +Z: at most 1 long together
 * @param {boolean} jump pressed this step (not held)
 * @param {{ walk: number, climb: number, grip: number, assist?: boolean }} can speeds, full
 *   Grip, and whether to help you keep off the glass
 * @param {number} t the world's clock (hazards.js), in seconds
 */
export function stepMover(m, ix, iz, jump, dt, can, t = 0) {
  m.event = ''
  moveWorld(m.z, t)
  const list = solidsNear(m.z)
  if (m.cooldown > 0) m.cooldown -= dt
  // Carried along by what you're on. A block that has gone takes nobody with it.
  if (m.on) {
    const shift = m.on.minX - m.onX
    if (Math.abs(shift) < GONE / 2) m.x += shift
    else {
      m.cooldown = HOP_COOLDOWN
      letGo(m, 'fade', 0, 0)
      return m
    }
  }

  if (m.mode === 'climb') {
    if (jump) {
      m.cooldown = HOP_COOLDOWN
      letGo(m, 'jump', 5, 5)
      return m
    }
    // A wall stands right on the line between two stages: its own is the one it faces.
    const section = Math.min(STAGES.length - 1, Math.max(0, sectionAt(m.z + NORMALS[m.n][2] * 0.5)))
    const { beams, winds } = SECTIONS[section]
    m.held = false
    const moved = climbStep(m, list, ix, iz, dt, can, windAt(m, winds, t))
    if (!m.held) m.edge = 0
    m.speed = moved / dt
    if (m.mode !== 'climb') return m
    m.onX = m.on.minX
    if (m.on.kind === 'glass' || zapped(m, beams, t)) {
      m.slipped = true
      letGo(m, m.on.kind === 'glass' ? 'glass' : 'zap', 3, 0)
      return m
    }
    const { cost } = STAGES[section]
    m.grip = Math.min(m.grip, can.grip) - cost * Math.max(HANG_SPEED * dt, moved)
    if (m.grip <= 0) {
      m.grip = 0
      m.slipped = true
      letGo(m, 'slip', 3, 0)
    }
    return m
  }

  // Ground and air. Ease towards the wanted speed; less say in the air.
  const ease = 1 - Math.exp(-(m.mode === 'ground' ? ACCELERATION : ACCELERATION * 0.4) * dt)
  m.vx += (ix * can.walk - m.vx) * ease
  m.vz += (iz * can.walk - m.vz) * ease
  const reach = m.y + (m.mode === 'ground' ? STEP_UP : 0.3)
  m.x += m.vx * dt
  m.z += m.vz * dt
  m.on = null
  collide(m, list, ix, iz, can.grip)
  // At the foot of a wall, up against the glass: along it to where the white begins.
  if (can.assist && m.mode === 'ground' && -iz > PUSH_UP && Math.abs(ix) < -iz * LEAN) {
    const wall = solidAt(list, m.x, m.y + 0.5, m.z - RADIUS - 0.1)
    if (still(wall) && wall.kind === 'glass') {
      const dx = wayOn(list, m.x, m.y + 0.5, m.z - RADIUS - 0.1) - m.x
      if (dx) m.x += Math.sign(dx) * Math.min(Math.abs(dx), can.walk * 0.7 * dt)
    }
  }
  if (m.mode === 'climb') {
    m.onX = m.on.minX
    return m
  }

  m.speed = Math.sqrt(m.vx * m.vx + m.vz * m.vz)
  // You turn by steering: thrown back off a wall or a treadmill, you go on facing it.
  const push = Math.sqrt(ix * ix + iz * iz)
  if (push > 0.05 && m.mode === 'air') {
    m.hx = ix / push
    m.hy = 0
    m.hz = iz / push
  } else if (push > 0.05 && m.speed > 0.4) {
    m.hx = m.vx / m.speed
    m.hy = 0
    m.hz = m.vz / m.speed
  }
  m.off = m.mode === 'ground' ? 0 : m.off + dt
  m.asked = jump ? JUMP_GRACE : m.asked - dt
  if (m.asked > 0 && m.off < JUMP_GRACE) {
    m.off = JUMP_GRACE
    m.asked = 0
    m.vy = JUMP_SPEED
    m.mode = 'air'
    m.event = 'jump'
  }
  m.vy = Math.max(-45, m.vy - GRAVITY * dt)
  m.y += m.vy * dt

  const floor = floorUnder(list, m.x, m.z, Math.max(reach, m.y))
  if (floor && m.y <= floor.maxY) {
    if (m.mode === 'air' && m.vy < -6) m.event = 'land'
    m.y = floor.maxY
    m.vy = 0
    m.mode = 'ground'
    m.slipped = false
    if (floor.move) {
      m.on = floor
      m.onX = floor.minX
    }
    if (floor.kind === 'kill') m.event = 'kill'
  } else if (!floor || m.y - floor.maxY > 0.06) m.mode = 'air'

  if (m.mode === 'ground') m.grip = Math.min(can.grip, m.grip + (can.grip * dt) / REGRIP_SECONDS)
  else m.grip = Math.min(can.grip, m.grip)
  // Never out of the world, whatever happens.
  if (m.y < -20) {
    placeMover(m, 0, 0, LOBBY.maxZ - 12)
    m.event = 'kill'
  }
  return m
}

/**
 * The server's check that nobody climbs further than their Grip lets them: adds up the
 * climbing since the ground was last underfoot. Generous (late and lost updates, and
 * falling counts for nothing), but no use to anyone skipping levels. Where walls and wind
 * carry you along, only the way up counts.
 */
export function createClimbGuard({ x, y, z } = LOBBY_FLOOR) {
  return { used: 0, x, y, z, safeX: x, safeY: y, safeZ: z }
}
const LOBBY_FLOOR = { x: SPAWN.x, y: SPAWN.y, z: SPAWN.z }

/** Takes the next reported position; false if it can't have been reached. */
export function guardClimb(g, x, y, z, grip) {
  const list = solidsNear(z)
  const floor = floorUnder(list, x, z, y + 0.4)
  if (floor && y - floor.maxY < 0.35 && floor.kind !== 'kill') {
    g.used = 0
    g.safeX = x
    g.safeY = y
    g.safeZ = z
  } else if (y >= g.y - 0.3) {
    const stage = STAGES[Math.min(STAGES.length - 1, Math.max(0, sectionAt(z + 0.3)))]
    g.used += stage.cost * (stage.bands ? Math.max(0, y - g.y) : Math.hypot(x - g.x, y - g.y, z - g.z))
  }
  g.x = x
  g.y = y
  g.z = z
  return g.used <= grip * 1.25 + 12
}
