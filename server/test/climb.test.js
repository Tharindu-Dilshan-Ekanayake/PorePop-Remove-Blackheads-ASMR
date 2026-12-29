import assert from 'node:assert/strict'
import { test } from 'node:test'

import { MAX_WALK_SPEED } from '../../shared/balance.js'
import { createClimbGuard, createMover, guardClimb, headingAngle, headingVector, NORMALS, placeMover, stepMover } from '../../shared/mover.js'
import { clampToWorld, groundUnder, LOBBY, moveWorld, PAD, SECTIONS, sectionAt, SPAWN, STAGES, stageStart, SUMMIT, TRAVERSE, winPadAt } from '../../shared/world.js'
import { abilities, climbAside, playAside, steer } from './climber.js'

/** The first ten have nothing on them that moves; the rest are `bands`. */
const STILL = STAGES.filter((s) => !s.bands)
const HIGH = STAGES.filter((s) => s.bands)

const sectionStart = stageStart

const DT = 1 / 60

/** Climbs stage `index` along its route; returns how it ended and the least Grip left. */
function climb(index, level) {
  const stage = STAGES[index]
  const can = abilities(level)
  const start = sectionStart(index)
  const m = createMover()
  placeMover(m, start.x, start.y, start.z)
  m.grip = can.grip
  const guard = createClimbGuard()
  guardClimb(guard, m.x, m.y, m.z, can.grip)
  let least = m.grip
  let guarded = true
  let wp = 0
  for (let i = 0; i < 60 * 90; i += 1) {
    const target = stage.route[wp]
    const next = stage.route[wp + 1]
    // Climbing to an edge: over it onto the floor above, or under the roof.
    const over = target[0] === 3 && next?.[0] !== 3
    const [ix, iz] = steer(m, target, over)
    stepMover(m, ix, iz, false, DT, can)
    least = Math.min(least, m.grip)
    if (i % 6 === 0) guarded = guardClimb(guard, m.x, m.y, m.z, can.grip) && guarded
    if (m.event === 'slip' || m.event === 'glass' || m.event === 'kill') return { end: m.event, least, wp, guarded, m }
    if (m.mode === 'ground' && sectionAt(m.z) === index + 1) return { end: 'top', least, wp, guarded, m, seconds: i * DT }
    if (!next) continue
    // On the floor: a breather until Grip is full again.
    const there =
      target[0] === 5 ? m.n === 3 : over ? (next[0] === 5 ? m.n === 5 : m.event === 'top') : Math.hypot(target[1] - m.x, target[2] - m.y, target[3] - m.z) < 0.6 && (target[0] !== 0 || m.grip === can.grip)
    if (there) wp += 1
  }
  return { end: 'stuck', least, wp, guarded, m }
}

test('the first ten stages can be climbed at their recommended level, with little Grip to spare', () => {
  for (const stage of STILL) {
    const result = climb(stage.index, stage.level)
    assert.equal(result.end, 'top', `stage ${stage.index + 1}: ${result.end} at waypoint ${result.wp}, ${JSON.stringify(result.m)}`)
    assert.ok(result.guarded, `stage ${stage.index + 1}: the server's check would refuse an honest climb`)
    assert.ok(Math.abs(result.m.y - SECTIONS[stage.index + 1].y0) < 0.5, `stage ${stage.index + 1} ends at the next floor`)
    const share = result.least / abilities(stage.level).grip
    // More by the glass, where being held back takes Grip too, and in the first one with rests on the way.
    const most = stage.build === 'frames' || stage.build === 'traverse' ? 0.35 : 0.25
    if (stage.index > 0) assert.ok(share > 0.01 && share < most, `stage ${stage.index + 1} leaves ${(share * 100).toFixed(0)}% Grip`)
  }
})

test('pushing straight on along the wall of Stage 7 takes you onto the next floor', () => {
  const stage = STAGES[6]
  const can = { ...abilities(stage.level), assist: true }
  for (const height of [1.5, 3, 6]) {
    const m = createMover()
    placeMover(m, TRAVERSE.wallX - 1.5, stage.y0, stage.z1 + 34)
    m.grip = can.grip
    for (let i = 0; i < 300 && !(m.mode === 'climb' && m.y > stage.y0 + height); i += 1) stepMover(m, 1, 0, false, 1 / 60, can, i / 60)
    assert.equal(m.mode, 'climb')
    m.z = stage.z1 + 8
    for (let i = 0; i < 180 && !(m.mode === 'ground' && m.z <= stage.z1 - 2); i += 1) {
      stepMover(m, 0, -1, false, 1 / 60, can, i / 60)
      assert.ok(m.event !== 'kill' && m.event !== 'slip', `${m.event} from ${height} m up`)
    }
    assert.equal(m.mode, 'ground')
    assert.ok(m.z <= stage.z1 - 2 && Math.abs(m.y - SECTIONS[7].y0) < 0.3)
  }
})

test('each stage past the second is too much for someone well under its level', () => {
  // (Stage 2 is for level 2: easy enough for that, it can just be done at level 1 too.)
  for (const stage of STILL.slice(2)) assert.equal(climb(stage.index, Math.max(1, Math.floor(stage.level * 0.6))).end, 'slip', `stage ${stage.index + 1}`)
})

test('stages 11 to 20 can be climbed at their recommended level without a fall', async () => {
  // Held back from the glass or not, from either start: a careful player does it one way at least.
  const ways = [0, 2.3].flatMap((t) => [true, false].map((assist) => ({ t, assist })))
  const runs = HIGH.flatMap(({ index, level }) => ways.map(async ({ t, assist }) => [index, level, await climbAside(index, { level, t, can: { ...abilities(level), assist } })]))
  const done = new Set()
  for (const [index, level, r] of await Promise.all(runs)) {
    const where = `stage ${index + 1}: ${r.end} at waypoint ${r.wp} (${r.m.x.toFixed(1)}, ${r.m.y.toFixed(1)}, ${r.m.z.toFixed(1)})`
    assert.ok(r.guarded, `${where}: the server's check would refuse an honest climb`)
    if (r.end !== 'top') continue
    done.add(index)
    const share = r.least / abilities(level).grip
    assert.ok(share < 0.6, `stage ${index + 1} leaves ${(share * 100).toFixed(0)}% Grip`)
  }
  assert.deepEqual([...done].sort((a, b) => a - b), HIGH.map((s) => s.index))
})

test('anyone ordinary gets up every stage in the end, by thumb or keyboard, and it gets harder on the way', async () => {
  const ways = [1, 2, 3].flatMap((seed) => [true, false].map((keys) => ({ seed, keys })))
  const runs = await Promise.all(STAGES.flatMap(({ index }) => ways.map(async (way) => ({ index, ...way, ...(await playAside(index, way)) }))))
  for (const r of runs) assert.ok(r.top, `stage ${r.index + 1}, seed ${r.seed}${r.keys ? ', keys' : ''}: ${r.falls} falls and still not up`)
  const falls = (from, to) => {
    const some = runs.filter((r) => r.index >= from - 1 && r.index < to)
    return some.reduce((sum, r) => sum + r.falls, 0) / some.length
  }
  const steps = [falls(1, 6), falls(7, 12), falls(13, 16), falls(17, 20)]
  assert.ok(steps.every((n, i) => i === 0 || n > steps[i - 1]), `falls a climb: ${steps.map((n) => n.toFixed(1)).join(', ')}`)
  assert.ok(steps[0] < 0.2 && steps[3] < 8, `falls a climb: ${steps.map((n) => n.toFixed(1)).join(', ')}`)
})

test('and are too much for someone well under it', async () => {
  const runs = HIGH.map(async ({ index, level }) => [index, await climbAside(index, { level: Math.floor(level * 0.5) })])
  for (const [index, r] of await Promise.all(runs)) assert.notEqual(r.end, 'top', `stage ${index + 1}`)
})

/** Holds on to the wall of band `band` of stage `index`, `up` metres above its foot. */
function hold(index, band, up, can, t) {
  const stage = STAGES[index]
  const y = stage.y0 + stage.bands.slice(0, band).reduce((sum, b) => sum + b.h, 0)
  const m = createMover()
  moveWorld(stage.z1, t)
  // Onto it from the ledge, then up.
  let z = stage.z1 + 0.2
  while (groundUnder(0, z, y + 0.1) < y - 0.1 || SECTIONS[index].solids.some((s) => s.minX < 0 && s.maxX > 0 && z > s.minZ - 0.6 && z < s.maxZ + 0.6 && y + 1 > s.minY && y + 1 < s.maxY)) z += 0.05
  placeMover(m, 0, y, z)
  for (let i = 0; i < 600 && !(m.mode === 'climb' && m.y >= y + up); i += 1) stepMover(m, 0, -1, false, DT, can, t)
  assert.equal(m.mode, 'climb', `on band ${band} of stage ${index + 1}`)
  return m
}

test('ice lets you slide down, and glide on sideways', () => {
  const can = { ...abilities(200), grip: 1e6 }
  const m = hold(10, 0, 10, can, 0)
  const y = m.y
  for (let i = 0; i < 60; i += 1) stepMover(m, 0, 0, false, DT, can, 0)
  assert.ok(y - m.y > 3 && y - m.y < 5, `slid ${y - m.y}`)
  for (let i = 0; i < 30; i += 1) stepMover(m, 1, 0, false, DT, can, 0)
  const { x } = m
  for (let i = 0; i < 6; i += 1) stepMover(m, 0, 0, false, DT, can, 0)
  assert.ok(m.x - x > 0.5, 'still gliding')
})

test('gusts push you along the wall, and it holds still in between', () => {
  const can = { ...abilities(200), grip: 1e6 }
  const drift = (t) => {
    const m = hold(11, 0, 4, can, 3)
    for (let i = 0; i < 30; i += 1) stepMover(m, 0, 0, false, DT, can, t + i * DT)
    return m.x
  }
  assert.ok(drift(1) > 2)
  assert.equal(drift(3.5), 0)
})

test('a beam catches you while it burns, not while it is out', () => {
  const can = { ...abilities(200), grip: 1e6 }
  const beam = SECTIONS[12].beams[0]
  const past = (t) => {
    const m = hold(12, 0, beam.y - STAGES[12].y0 - 4, can, t)
    for (let i = 0; i < 25 && m.mode === 'climb'; i += 1) stepMover(m, 0, -1, false, DT, can, t)
    return m.event
  }
  assert.equal(past(0), 'zap')
  assert.notEqual(past(beam.period * 0.6), 'zap')
})

test('a sliding wall carries you, a blinking one lets you down', () => {
  const can = { ...abilities(200), grip: 1e6 }
  const m = hold(13, 0, 2, can, 0)
  const x = m.x - m.on.minX
  let far = 0
  for (let t = 0; t < 8; t += DT) {
    stepMover(m, 0, 0, false, DT, can, t)
    assert.equal(m.mode, 'climb')
    assert.ok(Math.abs(m.x - m.on.minX - x) < 1e-6)
    far = Math.max(far, Math.abs(m.x))
  }
  assert.ok(far > 4, `carried ${far}`)
  const b = hold(16, 0, 1, can, 0)
  const { blink, stay } = STAGES[16].bands[0]
  let t = 0
  while (t < blink && b.event !== 'fade') stepMover(b, 0, 0, false, DT, can, (t += DT))
  assert.equal(b.event, 'fade')
  assert.ok(Math.abs(t - blink * stay) < 0.05)
})

test('a floating platform takes you along', () => {
  const stage = STAGES.find((s) => s.build === 'leap')
  const on = SECTIONS[stage.index].solids.find((s) => s.move)
  moveWorld(stage.z1 + 60, 0)
  const m = createMover()
  placeMover(m, (on.minX + on.maxX) / 2, stage.y0, (on.minZ + on.maxZ) / 2)
  let far = 0
  for (let t = 0; t < 8; t += DT) {
    stepMover(m, 0, 0, false, DT, abilities(92), t)
    assert.ok(m.mode === 'ground' && Math.abs(m.y - stage.y0) < 0.01, `at ${t}: ${m.mode} ${m.x} ${m.y - stage.y0}`)
    far = Math.max(far, m.x)
  }
  assert.ok(far > 4)
})

test('help for thumbs: the edge of the glass holds, unless you mean it', () => {
  const index = STAGES.findIndex((s) => s.build === 'frames')
  const run = (assist, ix, iz, seconds) => {
    const can = { ...abilities(200), grip: 1e6, assist }
    const m = createMover()
    placeMover(m, 0, STAGES[index].y0, STAGES[index].z1 + 3)
    for (let i = 0; i < 40; i += 1) stepMover(m, 0, -1, false, DT, can)
    assert.equal(m.mode, 'climb')
    for (let i = 0; i < seconds / DT; i += 1) {
      stepMover(m, ix, iz, false, DT, can)
      if (m.event === 'glass') return i * DT
    }
    return Infinity
  }
  // Off the middle column's side: a frame is 4.8 m wide.
  const plain = run(false, 1, 0, 3)
  assert.ok(plain < 0.5)
  const helped = run(true, 1, 0, 3)
  assert.ok(helped > plain + 0.4 && helped < plain + 0.55, `${plain} -> ${helped}`)
  assert.equal(run(true, 0.12, -0.35, 1), Infinity, 'nearly straight up is straight up')
  assert.ok(run(false, 0.6, 0, 1) < 0.6)
  assert.ok(run(true, 0.6, 0, 1) > 0.95, 'a light push takes longer')
})

test('red glass drops you, and so does the glowing floor', () => {
  const can = abilities(60)
  const glass = STAGES.findIndex((s) => s.build === 'frames')
  const m = createMover()
  const start = sectionStart(glass)
  placeMover(m, 0, start.y, start.z)
  m.grip = can.grip
  let seen = ''
  // Straight up: off the white frames where they turn.
  for (let i = 0; i < 1500 && !seen; i += 1) {
    stepMover(m, 0, -1, false, DT, can)
    if (m.event === 'glass') seen = m.event
  }
  assert.equal(seen, 'glass')
  const pit = STAGES.findIndex((s) => s.build === 'traverse')
  const p = sectionStart(pit)
  placeMover(m, -6, p.y, p.z)
  seen = ''
  for (let i = 0; i < 1500 && !seen; i += 1) {
    stepMover(m, 0, -1, false, DT, can)
    if (m.event === 'kill') seen = m.event
  }
  assert.equal(seen, 'kill')
})

test('you cannot walk or climb out of the lobby', () => {
  const can = abilities(80)
  for (const [ix, iz] of [[1, 0], [-1, 0], [0, 1], [0.7, 0.7], [-0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]]) {
    const m = createMover(SPAWN.x, SPAWN.y, SPAWN.z)
    m.grip = can.grip
    for (let i = 0; i < 900; i += 1) stepMover(m, ix, iz, i % 40 === 0, DT, can)
    const inside = clampToWorld(m.x, m.y, m.z, {})
    assert.ok(Math.hypot(inside.x - m.x, inside.y - m.y, inside.z - m.z) < 0.01, `heading ${ix},${iz} ended at ${m.x},${m.y},${m.z}`)
  }
})

test('hopping off a wall lands back on the floor and Grip comes back', () => {
  const can = abilities(5)
  const m = createMover(0, 0.6, LOBBY.minZ - 3)
  m.grip = can.grip
  for (let i = 0; i < 60; i += 1) stepMover(m, 0, -1, false, DT, can)
  for (let i = 0; i < 40; i += 1) stepMover(m, 0, -1, false, DT, can)
  assert.equal(m.mode, 'climb')
  stepMover(m, 0, 0, true, DT, can)
  assert.equal(m.mode, 'air')
  for (let i = 0; i < 150; i += 1) stepMover(m, 0, 0, false, DT, can)
  assert.equal(m.mode, 'ground')
  assert.equal(m.grip, can.grip)
})

test('still pushing at the wall you slipped off, you start again with all your Grip', () => {
  const stage = STILL.find((s) => s.level >= 15 && s.h > 20)
  const can = abilities(3)
  const m = createMover()
  const start = sectionStart(stage.index)
  placeMover(m, 0, start.y, stage.z1 + 6)
  const starts = []
  for (let i = 0; i < 3000; i += 1) {
    stepMover(m, 0, -1, false, DT, can)
    if (m.event === 'climb') starts.push(m.grip)
  }
  assert.ok(starts.length > 1, 'slipped and tried again')
  for (const grip of starts) assert.ok(grip >= can.grip * 0.95, `began a climb with ${grip} of ${can.grip}`)
})

test('the server refuses climbing further than your Grip', () => {
  const stage = STAGES[3]
  const grip = abilities(2).grip
  const guard = createClimbGuard()
  const start = sectionStart(3)
  assert.ok(guardClimb(guard, start.x, start.y, start.z, grip))
  let ok = true
  for (let y = stage.y0 + 9; y < stage.y1 - 1; y += 1) ok = guardClimb(guard, 0, y, stage.z1, grip) && ok
  assert.equal(ok, false)
})

test('headings survive the trip over the network on every surface', () => {
  for (let n = 0; n < NORMALS.length; n += 1) {
    for (const angle of [-2.5, -0.4, 0, 1, 3]) {
      const v = headingVector(n, angle, {})
      assert.ok(Math.abs(v.x * NORMALS[n][0] + v.y * NORMALS[n][1] + v.z * NORMALS[n][2]) < 1e-9, 'lies in the surface')
      assert.ok(Math.abs(headingAngle(n, v.x, v.y, v.z) - angle) < 1e-9)
    }
  }
})

test('WIN pads: one yellow and one purple on top of every stage, none in the lobby', () => {
  for (const stage of STAGES) {
    const next = SECTIONS[stage.index + 1]
    assert.deepEqual(winPadAt(PAD.x, next.y0, next.z0 - 8), { stage: stage.index, double: false })
    assert.deepEqual(winPadAt(-PAD.x, next.y0, next.z0 - 8), { stage: stage.index, double: true })
    assert.equal(winPadAt(0, next.y0, next.z0 - 8), null)
    assert.ok(Math.abs(groundUnder(PAD.x, next.z0 - 8, next.y0 + 0.1) - next.y0) < 1e-6, 'the pad stands on the floor')
  }
  assert.equal(winPadAt(SPAWN.x, SPAWN.y, SPAWN.z), null)
  assert.ok(SUMMIT.y0 > 200)
  assert.ok(MAX_WALK_SPEED < 20)
})

test('thrown off a wall you go on facing it; steering in the air turns you', () => {
  const s = SECTIONS[0]
  const can = { walk: 11, climb: 7.5, grip: 60 }
  const m = createMover(0, s.y0, s.z0 - 6)
  for (let i = 0; i < 120 && m.mode !== 'climb'; i += 1) stepMover(m, 0, -1, false, 1 / 60, can)
  for (let i = 0; i < 40; i += 1) stepMover(m, 0, -1, false, 1 / 60, can)
  assert.equal(m.mode, 'climb')
  stepMover(m, 0, 0, true, 1 / 60, can)
  assert.equal(m.mode, 'air')
  for (let i = 0; i < 10; i += 1) stepMover(m, 0, 0, false, 1 / 60, can)
  assert.ok(m.vz > 0 && m.hz < -0.99, 'moving away from the wall, looking at it')
  stepMover(m, 1, 0, false, 1 / 60, can)
  assert.ok(m.hx > 0.99, 'turned to where it steers')
})

test('holding up is enough to find the way on a zigzag of white frames, but not where they move', () => {
  const up = (index, x = 0) => {
    const can = { ...abilities(STAGES[index].level), assist: true }
    const m = createMover()
    const { y, z } = stageStart(index)
    placeMover(m, x, y, z)
    for (let i = 0; i < 25 * 60; i += 1) {
      stepMover(m, 0, -1, false, DT, can, i * DT)
      assert.notEqual(m.event, 'glass', `stage ${index + 1} from ${x}`)
      if (m.mode === 'ground' && sectionAt(m.z) === index + 1) return true
    }
    return false
  }
  for (const x of [0, 7, -9]) assert.ok(up(7, x) && up(9, x) && up(10, x), `from ${x}`)
  assert.equal(up(13), false)
  assert.equal(up(18), false)
})
