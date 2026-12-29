import assert from 'node:assert/strict'
import { test } from 'node:test'

import { HATS, MAX_WALK_SPEED, TUTORIAL } from '../../shared/balance.js'
import { createProfile, gripOf, normalizeProfile } from '../../shared/logic.js'
import { paceOf, progressAt, Race, RACE_CLIMBS, SOLO_CLIMBS } from '../../shared/race.js'
import { PlayerSession } from '../../shared/session.js'
import { groundUnder, inLobby, PAD, SECTIONS, SPAWN, STAGES } from '../../shared/world.js'
import { playAside } from './climber.js'

const NOW = 1_800_000_000_000

/** A room with somebody in it for each of `best` (their best stage; null = still in the guide). */
function room(best, rand = () => 0) {
  const players = new Map()
  const race = new Race(players, rand)
  const all = best.map((stage, i) => {
    const profile = createProfile(`p${i}`, `P${i}`)
    profile.tutorialStep = stage === null ? 0 : TUTORIAL.length
    profile.stats.bestStage = stage ?? 0
    const pos = { ...SPAWN }
    const events = []
    const session = new PlayerSession(profile, { now: NOW, emit: (type, payload) => events.push({ type, ...payload }), getPosition: () => pos, place: (at) => Object.assign(pos, at) })
    players.set(i, { name: profile.name, session })
    return { profile, pos, events, session, of: (type) => events.filter((e) => e.type === type), last: () => events.findLast((e) => e.type === 'race') }
  })
  let now = NOW
  return {
    race,
    players,
    all,
    ask: (i) => race.ask(i, now),
    run(seconds) {
      for (let t = 0; t < seconds - 1e-9; t += 0.1) {
        now += 100
        for (const { session } of players.values()) session.tick(0.1, now)
        race.tick(now)
      }
    },
    /** Puts `i` at the top of the last stage of the race. */
    finish: (i) => Object.assign(all[i].pos, { x: 0, y: SECTIONS[race.finish].y0, z: SECTIONS[race.finish].z0 - 3 }),
    home: (i) => Object.assign(all[i].pos, SPAWN),
  }
}

test('a race: called by one, joined by others, run together, and the first gets the most', () => {
  const g = room([5, 3, 8, null])
  const [a, b, c, d] = g.all
  g.ask(3)
  assert.equal(g.race.phase, 'idle', 'not in the guide')
  g.ask(0)
  assert.deepEqual([g.race.phase, b.last().by, b.last().racers.length], ['join', 'P0', 1])
  g.run(5)
  g.ask(1)
  assert.ok(g.race.until - (NOW + 5000) > 3000, 'still one to wait for')
  g.ask(2)
  g.run(3.1)
  assert.equal(g.race.phase, 'ready', 'nobody left to wait for')
  // Side by side on the ground at the foot of the first stage, all as fast as each other.
  const spots = [a, b, c].map((p) => p.pos.x)
  assert.equal(new Set(spots).size, 3)
  for (const p of [a, b, c]) {
    assert.ok(!inLobby(p.pos.z) && Math.abs(p.pos.y - SECTIONS[0].y0) < 0.01)
    assert.deepEqual(p.last().can, a.last().can)
    assert.equal(p.session.grip, a.last().can.grip)
  }
  assert.ok(inLobby(d.pos.z) && !d.last().can)
  assert.ok(g.race.held(0) && !g.race.held(3))
  g.run(4.1)
  assert.equal(g.race.phase, 'run')
  assert.equal(g.race.held(0), false)
  g.run(20)
  g.finish(2)
  g.run(0.1)
  g.finish(0)
  g.run(0.1)
  assert.deepEqual([c.of('raced')[0].place, a.of('raced')[0].place, c.of('raced')[0].of], [1, 2, 3])
  assert.equal(c.of('raced')[0].wins, STAGES[7].wins * RACE_CLIMBS[0])
  assert.equal(a.of('raced')[0].wins, STAGES[4].wins * RACE_CLIMBS[1])
  assert.equal(c.profile.wins, c.of('raced')[0].wins)
  // The last has half a minute, and then it's over without them.
  g.run(29)
  assert.equal(g.race.phase, 'run')
  g.run(1.5)
  assert.equal(g.race.phase, 'over')
  assert.equal(b.of('raced').length, 0)
  g.run(8)
  assert.equal(g.race.phase, 'idle')
  g.home(0)
  g.run(0.1)
  g.ask(0)
  assert.deepEqual([a.of('refused')[0].reason, a.of('refused')[0].resting], ['race', true])
  g.run(20)
  g.ask(0)
  assert.equal(g.race.phase, 'join')
})

test('nothing on the way counts in a race: no WIN pads, no stages opened', () => {
  const g = room([1])
  const [a] = g.all
  g.ask(0)
  g.run(8)
  assert.equal(g.race.phase, 'run')
  const s = STAGES[2]
  Object.assign(a.pos, { x: PAD.x, y: s.y1, z: s.z1 - PAD.z })
  g.run(1)
  g.finish(0)
  g.run(1)
  assert.deepEqual([a.of('win').length, a.profile.stats.bestStage], [0, 1])
  // Not on the way home either; back there it's all as before.
  assert.ok(a.session.racing)
  g.home(0)
  g.run(0.2)
  assert.equal(a.session.racing, null)
  assert.equal(a.session.grip, gripOf(a.profile))
})

test('alone it is against the clock', () => {
  for (const slow of [false, true]) {
    const g = room([4])
    g.ask(0)
    g.run(7.3)
    assert.equal(g.race.phase, 'run')
    g.run(paceOf(g.race.finish) + (slow ? 2 : -2))
    g.finish(0)
    g.run(0.2)
    const [done] = g.all[0].of('raced')
    assert.deepEqual([done.inTime, done.wins], [!slow, Math.round(STAGES[3].wins * SOLO_CLIMBS[slow ? 1 : 0])])
    assert.equal(g.race.phase, 'over')
  }
})

test('going home, or leaving the room, is giving up; a race nobody is left in is over', () => {
  const g = room([4, 4])
  g.ask(0)
  g.ask(1)
  g.run(10)
  assert.equal(g.race.phase, 'run')
  g.home(0)
  g.run(0.2)
  assert.equal(g.race.racers.get(0).out, true)
  // Nobody else is in it any more: only as good as alone.
  g.finish(1)
  g.run(0.2)
  assert.ok(g.all[1].of('raced')[0].wins < STAGES[3].wins)
  assert.equal(g.race.phase, 'over')

  const h = room([4, 4])
  h.ask(0)
  h.ask(1)
  h.players.delete(1)
  h.race.leave(1, NOW)
  h.run(10)
  assert.deepEqual([h.race.phase, h.race.racers.size], ['run', 1])
  h.players.delete(0)
  h.race.leave(0, NOW)
  h.run(0.2)
  assert.equal(h.race.phase, 'over')
})

test('a race starts at Stage 1, goes about as far as whoever called it has been, and everyone has a place to stand', () => {
  for (const [best, r, finish] of [[1, 0.99, 5], [7, 0.99, 7], [20, 0.99, 10], [20, 0, 4]]) {
    const g = room([best, ...Array(9).fill(best)], () => r)
    for (let i = 0; i < 10; i += 1) g.ask(i)
    g.run(4)
    assert.deepEqual([g.race.phase, g.race.finish], ['ready', finish])
    for (const { pos } of g.all) assert.ok(Math.abs(groundUnder(pos.x, pos.z, pos.y + 0.1) - pos.y) < 0.01)
    assert.ok(g.all[0].last().can.walk < MAX_WALK_SPEED)
  }
  assert.ok(progressAt(10, -50) > progressAt(5, -50) && progressAt(5, -60) > progressAt(5, -50))
})

test('someone ordinary gets up every stage a race goes by, and beats the clock', async () => {
  const can = { walk: 15, climb: 10.5, assist: true }
  const g = room([20], () => 0.99)
  g.ask(0)
  g.run(4)
  const { grip } = g.all[0].last().can
  const times = await Promise.all(Array.from({ length: g.race.finish }, (_, i) => playAside(i, { seed: 3, can: { ...can, grip } })))
  assert.ok(times.every((t) => t.top))
  for (const finish of [4, 7, 10]) assert.ok(times.slice(0, finish).reduce((sum, t) => sum + t.seconds, 0) < paceOf(finish))
})

test('hats: bought once with Wins, put on and taken off, and kept in the save', () => {
  const g = room([4])
  const [a] = g.all
  const { session, profile } = a
  const [first, second] = HATS
  session.handle('buy', { sku: `hat_${first.id}` }, NOW)
  assert.deepEqual([a.of('refused')[0].need, profile.hat], [first.price, ''])
  profile.wins = first.price
  session.handle('buy', { sku: `hat_${first.id}` }, NOW)
  assert.deepEqual([profile.wins, profile.hats, profile.hat], [0, [first.id], first.id])
  session.handle('wear', { id: second.id }, NOW)
  assert.equal(profile.hat, first.id, 'not theirs')
  session.handle('wear', { id: '' }, NOW)
  assert.equal(profile.hat, '')
  for (const odd of [undefined, null, 3, {}]) session.handle('wear', { id: odd }, NOW)
  assert.equal(profile.hat, '')
  session.handle('wear', { id: first.id }, NOW)
  const saved = normalizeProfile(JSON.parse(JSON.stringify(profile)), 'p0', 'P0')
  assert.deepEqual([saved.hats, saved.hat], [[first.id], first.id])
  const old = JSON.parse(JSON.stringify(profile))
  delete old.hats
  assert.deepEqual([normalizeProfile(old, 'p0', 'P0').hats, normalizeProfile(old, 'p0', 'P0').hat], [[], ''])
  assert.deepEqual(normalizeProfile({ ...old, hats: ['crown', 'duck', 'duck'], hat: 'crown' }, 'a', 'A').hats, ['duck'])
})
