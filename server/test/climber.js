import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'

import { climbSpeedOf, createProfile, gripOf, walkSpeedOf } from '../../shared/logic.js'
import { createClimbGuard, createMover, guardClimb, placeMover, stepMover } from '../../shared/mover.js'
import { groundUnder, SECTIONS, sectionAt, STAGES, stageStart } from '../../shared/world.js'

/**
 * A climber for the tests: goes up a stage along its route by looking about a second ahead
 * with the real mover, the way a careful player watches a wall before going on. It thinks
 * again only every REACT seconds, so it can't do what no thumb could.
 */

const DT = 1 / 60
const REACT = 0.15
const AHEAD = 1.05
const D = Math.SQRT1_2
const MOVES = [[0, -1], [0, 0], [-1, 0], [1, 0], [-D, -D], [D, -D], [0, 1]]
const _try = createMover()
const FALLS = new Set(['slip', 'glass', 'zap', 'fade', 'kill'])

export function abilities(level, rebirths = 0) {
  const profile = { ...createProfile('p', 'P'), level, rebirths }
  return { walk: walkSpeedOf(profile), climb: climbSpeedOf(profile), grip: gripOf(profile) }
}

/**
 * Going from platform to platform: straight for the middle of the next one, and a jump
 * where the floor ends.
 */
const _go = [0, 0, false]
const middle = (x, on) => (on ? (on.minX + on.maxX) / 2 : x)
function leap(m, [, x, y, z, on], early = 0.5) {
  const dx = middle(x, on) - m.x
  const dz = z - m.z
  const d = Math.hypot(dx, dz)
  const k = d < 1.5 ? d / 1.5 : 1
  _go[0] = d ? (dx / d) * k : 0
  _go[1] = d ? (dz / d) * k : 0
  _go[2] = m.mode === 'ground' && groundUnder(m.x + _go[0] * early, m.z + _go[1] * early, y + 0.2) < y - 1
  return _go
}

/** Whether setting off for platform `w` now gets there. */
function leapWorks(m, w, can, t) {
  Object.assign(_try, m)
  for (let s = 0; s < 3; s += DT) {
    const [ix, iz, hop] = leap(_try, w)
    stepMover(_try, ix, iz, hop, DT, can, t + s)
    if (_try.event === 'kill') return false
    if (there(_try, w, null, 0)) return true
  }
  return false
}

/** Which way a player would push to get from where they are to waypoint `wp`; `over` = and up over its edge. */
export function steer(m, [n, x, y, z], over) {
  const dx = x - m.x
  const dy = y - m.y + (over ? 1 : 0)
  const dz = z - m.z + (n === 5 ? 1 : 0)
  let ix = dx
  let iz = dz
  if (m.mode === 'climb') {
    if (m.n === 3) [ix, iz] = [Math.abs(dx) < 0.3 ? 0 : dx, -dy]
    else if (m.n === 2) [ix, iz] = [dy, dz]
  } else if (n === 3) iz = Math.min(dz, 0) - 1
  else if (n === 2) ix = Math.max(dx, 0) + 1
  const len = Math.hypot(ix, iz)
  return len > 1 ? [ix / len, iz / len] : [ix, iz]
}

/** How far `m` still is from waypoint `w`; `next` is the one after it. */
function left(m, w, next) {
  const [n, x, y, z] = w
  if (n === 0) return Math.hypot(x - m.x, z - m.z) + Math.abs(y - m.y)
  if (n === 5) return Math.abs(z - m.z) + (m.n === 5 ? 0 : 20) + (m.n === 3 && m.z > z - 0.1 ? -30 : 0)
  const over = next && next[0] !== 3 && next[0] !== 5
  return Math.abs(y - m.y) + Math.abs(x - m.x) * (over ? 0.15 : 1) + (over && m.mode === 'ground' && Math.abs(m.y - y) < 0.3 ? -3 : 0)
}

function there(m, w, next, grip) {
  const [n, x, y, z, on] = w
  if (n === 0) return m.mode === 'ground' && Math.hypot(middle(x, on) - m.x, z - m.z) < 1.2 && Math.abs(y - m.y) < 0.3 && m.grip >= grip
  if (n === 5) return m.n === 3 && Math.abs(m.z - z) < 0.2
  if (!next || next[0] === 0) return m.mode === 'ground' && Math.abs(m.y - y) < 0.3
  if (next[0] === 5) return m.n === 5
  return m.mode === 'climb' && Math.abs(y - m.y) < 2.2 && Math.abs(x - m.x) < 0.9
}

/** How well it goes if you do `a` now and `b` after it, until you're there. */
function outcome(m, a, b, can, t, w, next) {
  Object.assign(_try, m)
  let reached = 0
  for (let s = 0; s < AHEAD; s += DT) {
    const [ix, iz] = s < REACT ? a : reached ? MOVES[1] : b
    stepMover(_try, ix, iz, false, DT, can, t + s)
    if (FALLS.has(_try.event)) return -1000 + s
    if (!reached && there(_try, w, next, 0)) reached = 100 - s * 10
  }
  if (reached) return reached
  return -left(_try, w, next) - (m.grip - _try.grip) / can.grip
}

/**
 * Climbs stage `index` from time `t` on. Returns how it ended ('top', or what it fell to),
 * the least Grip left, whether the server would have believed it, and the seconds it took.
 */
export function climb(index, { level, can = abilities(level), t = 0, seconds = 90, retry = false, trace } = {}) {
  const { route } = STAGES[index]
  const start = stageStart(index)
  const m = createMover()
  placeMover(m, start.x, start.y, start.z)
  m.grip = can.grip
  const guard = createClimbGuard()
  guardClimb(guard, m.x, m.y, m.z, can.grip)
  const falls = []
  let least = m.grip
  let guarded = true
  let wp = 0
  let going = false
  let input = MOVES[1]
  const result = (end, i) => ({ end, least, wp, guarded, m, falls, seconds: i * DT })
  for (let i = 0; i < seconds / DT; i += 1) {
    const now = t + i * DT
    const think = i % Math.round(REACT / DT) === 0
    let jump = false
    if (STAGES[index].build === 'leap' && route[wp][0] === 0 && m.mode !== 'climb') {
      if (think && m.mode === 'ground') going = leapWorks(m, route[wp], can, now)
      const [ix, iz, hop] = leap(m, route[wp])
      input = going || m.mode === 'air' ? [ix, iz] : MOVES[1]
      jump = going && hop
    } else if (think) {
      let best = -Infinity
      for (const a of MOVES) {
        for (const b of MOVES) {
          const score = outcome(m, a, b, can, now, route[wp], route[wp + 1])
          if (score > best + 1e-6) {
            best = score
            input = a
          }
        }
      }
    }
    stepMover(m, input[0], input[1], jump, DT, can, now)
    if (trace && think) trace(now, m, wp, input)
    least = Math.min(least, m.grip)
    if (i % 6 === 0) guarded = guardClimb(guard, m.x, m.y, m.z, can.grip) && guarded
    if (FALLS.has(m.event)) {
      falls.push(`${m.event} at ${wp}`)
      if (!retry || m.event === 'kill') return result(m.event, i)
    }
    if (m.mode === 'ground' && sectionAt(m.z) === index + 1 && Math.abs(m.y - SECTIONS[index + 1].y0) < 0.3) return result('top', i)
    while (wp < route.length - 1 && there(m, route[wp], route[wp + 1], can.grip)) wp += 1
  }
  return result('stuck', seconds / DT)
}

/**
 * Someone ordinary. They think again every `react` seconds and move `late` seconds after that
 * (which they're used to, and allow for). Now and then they miss a beat, keep going the old
 * way (`miss`), let go (`stop`) or push the wrong way (`wrong`), and they're never quite
 * straight (`sway`, radians). Blocks shake and beams glow before they do anything, but where a
 * sliding panel will be they can only guess, up to `judge` seconds out. They jump anywhere
 * from `early` metres before an edge on, and `forget` one jump in so many. With `keys`
 * they're on the keyboard: eight directions, all of them straight.
 */
const PERSON = { react: 0.25, late: 0.15, miss: 0.12, stop: 0.04, wrong: 0.015, sway: 0.25, judge: 0.35, early: 2, forget: 0.1 }
const _soon = createMover()

/** Numbers from 0 to 1, the same ones for the same seed. */
const dice = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let r = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
  return ((r ^ (r >>> 14)) >>> 0) / 4294967296
}

/**
 * Stage `index` as someone ordinary (PERSON) plays it, by thumb or with `keys`. They get up again after every
 * fall, until they're at the top or `seconds` are over. Returns { top, falls, seconds, wp, m }.
 */
export function play(index, { level = STAGES[index].level, seed = 1, seconds = 240, can = { ...abilities(level), assist: true }, keys = false, trace } = {}) {
  const roll = dice(seed * 7919 + index * 104729)
  const stage = STAGES[index]
  const { route } = stage
  const start = stageStart(index)
  const m = createMover()
  placeMover(m, start.x, start.y, start.z)
  m.grip = can.grip
  const t0 = roll() * 60
  const every = Math.round(PERSON.react / DT)
  let wp = 0
  let falls = 0
  let tired = false
  let going = false
  let guess = 0
  /** How far before the edge they'll jump; under 0, too late. */
  let early = 0
  /** What the thumb does now, and what it will do once they've got round to it. */
  let input = MOVES[1]
  let meant = MOVES[1]
  /** On the keyboard you go slowly by tapping: how much of the time the key is down. */
  let tap = 1
  for (let i = 0; i < seconds / DT; i += 1) {
    const now = t0 + i * DT
    let jump = false
    const target = route[wp]
    const next = route[wp + 1]
    if (tired) {
      input = meant = MOVES[1]
      if (m.mode === 'ground' && m.grip >= can.grip * 0.95) tired = false
    } else if (stage.build === 'leap' && target[0] === 0 && m.mode !== 'climb') {
      // (They look before a jump: what goes wrong is setting off late.)
      if (i % every === 0 && m.mode === 'ground' && !going) {
        going = leapWorks(m, target, can, now)
        early = roll() < PERSON.forget ? -1 : 0.3 + roll() * PERSON.early
      }
      const [ix, iz, hop] = leap(m, target, early)
      tap = 1
      input = going || m.mode === 'air' ? [ix, iz] : MOVES[1]
      jump = going && hop && early > 0
    } else {
      if (i % every === 0) {
        // Where they'll be by the time they've done it.
        Object.assign(_soon, m)
        for (let s = 0; s < PERSON.late; s += DT) stepMover(_soon, input[0], input[1], false, DT, can, now + s)
        if (i % (every * 4) === 0) guess = (roll() + roll() - 1) * PERSON.judge
        const luck = roll()
        // From one surface onto another they wait and see.
        if (_soon.n !== m.n) Object.assign(_soon, m)
        const walk = m.mode === 'ground' && target[0] !== 0 && (m.z - target[3] > 4 || Math.abs(target[1] - m.x) > 3)
        if (luck < PERSON.miss && !walk) meant = input
        else if (luck < PERSON.miss + PERSON.stop) meant = MOVES[1]
        else if (luck < PERSON.miss + PERSON.stop + PERSON.wrong) meant = MOVES[2 + Math.floor(roll() * 4)]
        // On a zigzag the help knows the way: they hold up, unless there's something in it.
        else if (m.guideOn && m.guideOn === m.on && !Number.isNaN(m.guideX) && outcome(_soon, MOVES[0], MOVES[0], can, now + PERSON.late, target, next) > -500) meant = MOVES[0]
        else if ((stage.bands || stage.build === 'frames') && !walk) {
          let best = -Infinity
          for (const a of MOVES) for (const b of MOVES) {
            const score = outcome(_soon, a, b, can, now + PERSON.late + (m.on?.move ? guess : 0), target, next)
            if (score > best + 1e-6) {
              best = score
              meant = a
            }
          }
        } else if (walk && stage.bands) meant = steer(m, [0, target[1], m.y, Math.min(m.z, target[3] + 2)])
        else meant = steer(_soon, target, target[0] === 3 && next?.[0] !== 3)
        const off = keys ? 0 : (roll() + roll() - 1) * PERSON.sway
        // Slowly up to where they want to stand.
        const slow = m.mode === 'ground' && target[0] === 0 ? Math.max(0.2, Math.min(1, Math.hypot(target[1] - m.x, target[3] - m.z) / 5)) : 1
        if (!keys) meant = [slow * meant[0], slow * meant[1]]
        tap = 1
        meant = [meant[0] * Math.cos(off) - meant[1] * Math.sin(off), meant[0] * Math.sin(off) + meant[1] * Math.cos(off)]
        if (keys && Math.hypot(...meant) > 0.3) {
          const way = (Math.round(Math.atan2(meant[1], meant[0]) / (Math.PI / 4)) * Math.PI) / 4
          meant = [Math.cos(way), Math.sin(way)]
          tap = slow
        }
      }
      if (i % every === Math.round(PERSON.late / DT)) input = meant
    }
    const held = !keys || m.mode !== 'ground' || (i % every) / every < tap
    stepMover(m, held ? input[0] : 0, held ? input[1] : 0, jump, DT, can, now)
    if (FALLS.has(m.event)) {
      trace?.(now, m, wp)
      falls += 1
      tired = true
      going = false
      if (m.event === 'kill') {
        placeMover(m, start.x, start.y, start.z)
        m.grip = can.grip
        wp = 0
      }
    }
    if (m.mode === 'ground' && sectionAt(m.z) === index + 1 && Math.abs(m.y - SECTIONS[index + 1].y0) < 0.5) return { top: true, falls, seconds: i * DT, wp, m }
    // Down again: on from the last rest they had, or from whatever is over them now.
    if (m.mode === 'ground' && wp > 0 && route[wp - 1][2] > m.y + 1) {
      if (stage.build === 'traverse') wp = Math.max(0, route.findLastIndex(([n, , , z]) => n === 0 && z > m.z - 1.5))
      else while (wp > 0 && route[wp - 1][2] > m.y + 1) wp -= 1
    }
    while (wp < route.length - 1 && (past(m, route[wp], route[wp + 1]) || reached(m, route[wp], route[wp + 1], can.grip, stage.bands || stage.build === 'frames'))) {
      wp += 1
      going = false
    }
  }
  return { top: false, falls, seconds, wp, m }
}

/** Higher than waypoint `w` on the wall already, by the short cut the zigzag help takes. */
const past = (m, w, next) => m.mode === 'climb' && m.n === 3 && w[0] === 3 && next[0] === 3 && next[2] >= w[2] && (m.y > w[2] + 0.5 || (next[2] === w[2] && Math.abs(m.y - w[2]) < 2.2 && (m.x - w[1]) * (next[1] - w[1]) > 0))

function reached(m, w, next, grip, bands) {
  if (bands) return there(m, w, next, grip)
  const [n, x, y, z] = w
  if (n === 5) return m.n === 3
  if (n === 3 && next[0] !== 3) return next[0] === 5 ? m.n === 5 : m.mode === 'ground' && Math.abs(m.y - y) < 0.3
  return Math.hypot(x - m.x, y - m.y, z - m.z) < 0.9 && (n !== 0 || m.grip >= grip)
}

/** `climb` or `play` on a thread of its own: thinking ahead takes seconds, and there are ten to climb. */
const aside = (what) => (index, options) =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { what, index, options } })
    worker.once('message', resolve)
    worker.once('error', reject)
  })
export const climbAside = aside('climb')
export const playAside = aside('play')
if (!isMainThread && workerData?.what) parentPort.postMessage({ climb, play }[workerData.what](workerData.index, workerData.options))
