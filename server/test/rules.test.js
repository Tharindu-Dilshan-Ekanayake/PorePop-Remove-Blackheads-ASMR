import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  AD_REWARDS,
  AWAY,
  BODIES,
  DAILY_REWARDS,
  DAY_MS,
  legsForLevel,
  gripForLevel,
  MAX_LEVEL,
  MAX_WALK_SPEED,
  PASSES,
  PLAYTIME_REWARDS,
  priceOf,
  PRODUCTS,
  rebirthLevel,
  STEP_INTERVAL,
  TREADMILLS,
  TUTORIAL,
  xpForLevel,
} from '../../shared/balance.js'
import { EMOTES, emoteId } from '../../shared/emotes.js'
import {
  addLevels,
  addXp,
  addWins,
  applyAdReward,
  applyRebirth,
  applyWin,
  buyProduct,
  canRebirth,
  claimAway,
  claimDaily,
  claimQuest,
  giftLabel,
  createProfile,
  createSession,
  dailyStatus,
  gripOf,
  isTreadmillOpen,
  legsOf,
  normalizeProfile,
  playtimeStatus,
  claimPlaytime,
  stepXp,
  unlockBody,
  walkSpeedOf,
} from '../../shared/logic.js'
import { PlayerSession } from '../../shared/session.js'
import { questsReady, questText, rollQuests } from '../../shared/quests.js'
import { BODY_STANDS, PAD, SPAWN, STAGES, TREADMILL, treadmillZ } from '../../shared/world.js'

const NOW = 1_800_000_000_000

// --- Levels and XP -----------------------------------------------------------------

test('levels pay legs, Grip and more XP a step, and never go backwards', () => {
  assert.equal(legsForLevel(1), 4)
  assert.equal(legsForLevel(11), 24)
  assert.equal(gripForLevel(11), 91)
  assert.equal(gripForLevel(12), 97)
  for (let level = 1; level < MAX_LEVEL; level++) {
    assert.ok(xpForLevel(level + 1) > xpForLevel(level), `XP at ${level}`)
    assert.ok(gripForLevel(level + 1) > gripForLevel(level), `Grip at ${level}`)
  }
})

test('XP carries over levels and stops at the top', () => {
  const p = createProfile('a', 'A')
  const { gain, levels } = addXp(p, 40 + 200 + 5)
  assert.deepEqual([gain, levels, p.level, p.xp], [245, 2, 3, 5])
  p.level = MAX_LEVEL
  p.xp = 0
  addXp(p, 1e30)
  assert.equal(p.level, MAX_LEVEL)
  assert.ok(p.xp < xpForLevel(MAX_LEVEL))
  assert.equal(addLevels(p, 20), 0)
})

test('a step is worth more with legs, a better body, rebirths, x2 Train and a boost', () => {
  const p = createProfile('a', 'A')
  const base = stepXp(p, NOW)
  assert.equal(base, 8)
  p.level = 2
  assert.equal(stepXp(p, NOW), 12)
  p.level = 1
  p.bodies.push('sprout')
  p.body = 'sprout'
  assert.equal(stepXp(p, NOW), 10)
  p.rebirths = 2
  assert.equal(stepXp(p, NOW), 20)
  p.passes.trainX2 = true
  p.boosts.xp = NOW + 1000
  assert.equal(stepXp(p, NOW), 80)
})

test('nobody is faster than what the server allows', () => {
  for (const body of BODIES) {
    const p = createProfile('a', 'A')
    p.body = body.id
    p.level = MAX_LEVEL
    assert.ok(walkSpeedOf(p) <= MAX_WALK_SPEED + 1e-9, body.id)
  }
})

test('only real emotes are passed on, and each says and lasts something', () => {
  assert.equal(new Set(EMOTES.map((e) => e.id)).size, EMOTES.length)
  assert.ok(EMOTES.length <= 9, 'one number key each')
  for (const e of EMOTES) {
    assert.equal(emoteId(e.id), e.id)
    assert.ok(e.line && e.name && e.seconds > 0, e.id)
  }
  for (const bad of ['', 'nope', 'constructor', null, undefined, 7, {}, ['hi']]) assert.equal(emoteId(bad), '')
})

// --- Wins, bodies, rebirth -----------------------------------------------------------

test('each stage pays more Wins than the one before; x2 Wins doubles it', () => {
  for (let i = 1; i < STAGES.length; i++) {
    assert.ok(STAGES[i].wins > STAGES[i - 1].wins)
    assert.ok(STAGES[i].level > STAGES[i - 1].level)
  }
  const p = createProfile('a', 'A')
  assert.equal(applyWin(p, 1, NOW).wins, 3)
  p.passes.winsX2 = true
  assert.equal(applyWin(p, 1, NOW).wins, 6)
  assert.equal(p.wins, 9)
  assert.equal(p.stats.totalWins, 9)
})

test('bodies cost Wins, are worn at once, premium ones too', () => {
  const p = createProfile('a', 'A')
  assert.equal(unlockBody(p, 'sprout').ok, false)
  addWins(p, 6)
  assert.equal(unlockBody(p, 'sprout').ok, true)
  assert.deepEqual([p.wins, p.body, p.stats.totalWins], [1, 'sprout', 6])
  assert.equal(unlockBody(p, 'sprout').ok, false, 'not twice')
  const hornet = BODIES.find((b) => b.id === 'hornet')
  assert.equal(unlockBody(p, 'hornet').need, hornet.price - 1)
  addWins(p, hornet.price)
  assert.ok(unlockBody(p, 'hornet').ok)
  assert.equal(p.wins, 1)
  assert.equal(unlockBody(p, 'constructor').ok, false)
})

test('rebirth: level 10 first, back to level 1, keeps Wins and bodies, opens x2', () => {
  const p = createProfile('a', 'A')
  addWins(p, 20)
  unlockBody(p, 'sprout')
  assert.equal(applyRebirth(p).ok, false)
  p.level = rebirthLevel(0)
  assert.equal(p.level, 10)
  assert.ok(canRebirth(p))
  const result = applyRebirth(p)
  assert.deepEqual(result, { ok: true, rebirths: 1, multiplier: 1.5, treadmill: 2 })
  assert.deepEqual([p.level, p.xp, p.wins, p.body], [1, 0, 15, 'sprout'])
  assert.ok(isTreadmillOpen(p, 1))
  assert.ok(!isTreadmillOpen(p, 2))
  assert.ok(!isTreadmillOpen(p, 4), 'passes only')
})

// --- Rewards --------------------------------------------------------------------------

test('daily rewards: once a day, a missed day starts again, seven days wrap round', () => {
  const p = createProfile('a', 'A')
  for (let day = 0; day < 8; day++) {
    const now = NOW + day * DAY_MS
    assert.equal(dailyStatus(p, now).day, day % 7)
    const before = p.wins
    assert.ok(claimDaily(p, now).ok)
    assert.equal(p.wins - before, DAILY_REWARDS[day % 7].wins)
    assert.equal(claimDaily(p, now).ok, false)
  }
  const later = NOW + 10 * DAY_MS
  assert.equal(dailyStatus(p, later).day, 0)
  assert.equal(dailyStatus(p, later).streak, 0)
})

test('playtime gifts open with time and pay once a visit', () => {
  const p = createProfile('a', 'A')
  const s = createSession(NOW)
  assert.equal(claimPlaytime(p, s, 0, NOW).ok, false)
  const now = NOW + PLAYTIME_REWARDS[0].minutes * 60000
  assert.equal(playtimeStatus(s, now)[0].state, 'ready')
  assert.ok(claimPlaytime(p, s, 0, now).ok)
  assert.equal(claimPlaytime(p, s, 0, now).ok, false)
  assert.equal(claimPlaytime(p, s, 99, now).ok, false)
})

test('presents keep up with you: worth climbs of the best stage you have done', () => {
  const p = createProfile('a', 'A')
  assert.equal(giftLabel(p, 0), '+5 Wins')
  p.stats.bestStage = 12
  assert.equal(giftLabel(p, 0), `+${STAGES[11].wins / 2000}K Wins`)
  claimDaily(p, NOW)
  assert.equal(p.wins, STAGES[11].wins * DAILY_REWARDS[0].climbs)
  p.stats.bestStage = 99
  assert.ok(giftLabel(p, 0).includes('1.5M'))
})

test('your legs train on while you are away, for a while, once the guide is over', () => {
  const back = (ms, edit = () => {}) => {
    const p = createProfile('a', 'A')
    p.tutorialStep = TUTORIAL.length
    p.level = 30
    p.lastSeen = NOW - ms
    edit(p)
    return [claimAway(p, NOW), p]
  }
  const hour = 60 * 60 * 1000
  assert.equal(back(AWAY.least - 1)[0], null)
  assert.equal(back(hour, (p) => (p.lastSeen = 0))[0], null, 'never been here')
  assert.equal(back(hour, (p) => (p.tutorialStep = 0))[0], null)
  const [one, p] = back(hour)
  assert.ok(Math.abs(one.xp - ((stepXp(p, NOW) * 3600) / STEP_INTERVAL) * AWAY.share) < 2)
  assert.equal(claimAway(p, NOW), null, 'only once')
  assert.equal(back(hour, (q) => (q.rebirths = 3))[0].xp > one.xp * 5, true, 'on your best treadmill')
  assert.equal(back(100 * hour)[0].xp, back(AWAY.most)[0].xp)
})

test('three quests a day, sized to you, paid once each, and a bonus for all of them', () => {
  for (let day = 20000; day < 20100; day += 1) {
    const { list } = rollQuests(day, 12)
    assert.equal(new Set(list.map((q) => q.kind)).size, 3)
    for (const q of list) assert.ok(questText(q).length < 40 && !questText(q).includes('undefined'), questText(q))
  }
  const p = createProfile('a', 'A')
  p.quests = rollQuests(20000, 3)
  p.stats.bestStage = 3
  assert.equal(claimQuest(p, 0, NOW).ok, false)
  assert.equal(questsReady(p.quests), false)
  for (const q of p.quests.list) q.done = q.goal
  assert.ok(p.quests.list.every((q) => q.done >= q.goal))
  assert.equal(claimQuest(p, 3, NOW).ok, false, 'collect them first')
  for (const i of [0, 1, 2]) assert.ok(claimQuest(p, i, NOW).ok)
  assert.equal(claimQuest(p, 1, NOW).ok, false)
  assert.equal(p.wins, 3 * 4 * STAGES[2].wins)
  assert.ok(questsReady(p.quests))
  assert.ok(claimQuest(p, 3, NOW).ok)
  assert.equal(p.wins, 5 * 4 * STAGES[2].wins)
  assert.ok(p.boosts.xp > NOW)
  assert.equal(questsReady(p.quests), false)
  for (const odd of [-1, 4, NaN]) assert.equal(claimQuest(p, odd, NOW).ok, false)
})

test('everything is sold for Wins, once if it lasts, and never on credit', () => {
  for (const [sku, product] of Object.entries(PRODUCTS)) {
    const p = createProfile('a', 'A')
    p.level = 5
    const price = priceOf(sku, 5)
    assert.ok(price > BODIES[1].price && Number.isInteger(price) && product.name && product.icon, sku)
    p.wins = price - 1
    assert.deepEqual([buyProduct(p, sku, NOW).need, p.wins, p.level], [1, price - 1, 5], `${sku} is out of reach`)
    p.wins = price
    assert.ok(buyProduct(p, sku, NOW).ok, sku)
    assert.equal(p.wins, 0, sku)
    if (product.grant.pass) assert.equal(p.passes[product.grant.pass], true)
    if (product.grant.body) assert.equal(p.body, product.grant.body)
    if (product.grant.hat) assert.equal(p.hat, product.grant.hat)
    assert.equal(p.level, 5 + (product.grant.levels ?? 0))
    if (!product.grant.pass && !product.grant.body && !product.grant.hat) continue
    p.wins = 1e9
    assert.equal(buyProduct(p, sku, NOW).ok, false, `${sku} twice`)
    assert.equal(p.wins, 1e9)
  }
  assert.equal(buyProduct(createProfile('a', 'A'), 'toString', NOW).ok, false)
  for (const t of TREADMILLS) if (t.pass) assert.ok(PASSES.includes(t.pass) && PRODUCTS[t.sku])
})

test('levels cost more the higher you are, and there are none past the last', () => {
  assert.ok(priceOf('level_1', 30) > priceOf('level_1', 10))
  assert.equal(priceOf('level_4', 10), [10, 11, 12, 13].reduce((sum, l) => sum + priceOf('level_1', l), 0))
  const p = createProfile('a', 'A')
  p.wins = 1e15
  p.level = MAX_LEVEL - 1
  assert.ok(buyProduct(p, 'level_20', NOW).ok)
  assert.equal(p.level, MAX_LEVEL)
  const { wins } = p
  assert.equal(buyProduct(p, 'level_1', NOW).ok, false)
  assert.equal(p.wins, wins)
})

test('ad rewards have a cooldown', () => {
  const p = createProfile('a', 'A')
  const s = createSession(NOW)
  assert.ok(applyAdReward(p, s, 'xp-boost', NOW).ok)
  assert.equal(applyAdReward(p, s, 'xp-boost', NOW + 1000).ok, false)
  assert.ok(applyAdReward(p, s, 'xp-boost', NOW + AD_REWARDS['xp-boost'].cooldownMs).ok)
})

// --- Saves ----------------------------------------------------------------------------

test('a save survives a round trip; damaged ones and the old arm game start fresh or clean', () => {
  const p = createProfile('a', 'Ann')
  addWins(p, 50)
  unlockBody(p, 'buzz')
  p.level = 7
  p.passes.trainX2 = true
  p.tutorialStep = TUTORIAL.length
  p.quests = rollQuests(20000, 3)
  p.quests.list[1].done = 1.5
  assert.deepEqual(normalizeProfile(JSON.parse(JSON.stringify(p)), 'a', 'Ann'), p)

  const odd = normalizeProfile({ v: 2, level: 'x', wins: -4, bodies: ['nope', 'reef'], body: 'nope', passes: { bad: true, winsX2: true } }, 'b', 'Bob')
  assert.deepEqual([odd.level, odd.wins, odd.body, odd.passes.bad, odd.passes.winsX2], [1, 0, 'classic', undefined, true])
  assert.deepEqual(normalizeProfile({ v: 2, quests: { day: 5, list: [{ kind: 'nope' }, 1, null] } }, 'b', 'B').quests.list, [])
  assert.ok(odd.bodies.includes('classic') && odd.bodies.includes('reef') && !odd.bodies.includes('nope'))
  assert.equal(normalizeProfile({ health: 5e9, wins: 1e6, level: 90 }, 'c', 'C').wins, 0)
})

// --- The session ------------------------------------------------------------------------

function play(edit = () => {}) {
  const profile = createProfile('a', 'A')
  edit(profile)
  const pos = { ...SPAWN }
  const events = []
  const session = new PlayerSession(profile, {
    now: NOW,
    emit: (type, payload) => events.push({ type, ...payload }),
    getPosition: () => pos,
    rand: () => 0.5,
  })
  let now = NOW
  return {
    profile,
    pos,
    events,
    session,
    go: (x, y, z) => Object.assign(pos, { x, y, z }),
    send: (type, payload) => session.handle(type, payload, now),
    /** `seconds` of ticks; `walk` moves you to and fro at that speed. */
    run(seconds, walk = 0) {
      for (let t = 0; t < seconds - 1e-9; t += 0.1) {
        now += 100
        if (walk) pos.x += (Math.floor(t * 2) % 2 ? -1 : 1) * walk * 0.1
        session.tick(0.1, now)
      }
    },
    of: (type) => events.filter((e) => e.type === type),
    now: () => now,
  }
}

const onPad = (g, i) => g.go(TREADMILL.x, TREADMILL.height, treadmillZ(i))

test('standing still pays nothing; walking the lobby pays a little', () => {
  const g = play()
  g.run(5)
  assert.equal(g.of('step').length, 0)
  g.run(9, 8)
  const steps = g.of('step').length
  assert.ok(steps >= 4 && steps <= 6, `${steps} steps`)
})

test('a treadmill pays while you stand on it, times its multiplier, until you hop off', () => {
  const g = play((p) => {
    p.rebirths = 1
    p.tutorialStep = TUTORIAL.length
  })
  g.send('run', { index: 1 })
  g.run(1)
  assert.equal(g.session.pad, -1, 'not from across the lobby')
  onPad(g, 1)
  g.send('run', { index: 1 })
  assert.equal(g.session.pad, 1)
  g.run(STEP_INTERVAL * 3)
  const steps = g.of('step')
  assert.ok(steps.length === 3 || steps.length === 4)
  assert.equal(steps[0].gain, 8 * 1.5 * 2)
  g.send('hop')
  const after = g.of('step').length
  g.run(3)
  assert.equal(g.of('step').length, after)
  onPad(g, 2)
  g.send('run', { index: 2 })
  assert.equal(g.session.pad, -1, 'x3 is still locked')
})

test('bubbles: popping one multiplies XP for a while, missing one is counted, a pass pops them all', () => {
  const g = play((p) => {
    p.tutorialStep = TUTORIAL.length
    p.level = 5
  })
  onPad(g, 0)
  g.send('run', { index: 0 })
  g.run(6)
  const [bubble] = g.of('bubble')
  assert.ok(bubble)
  g.send('pop', { id: bubble.id + 1 })
  assert.equal(g.of('popped').length, 0)
  const plain = g.of('step').at(-1).gain
  g.send('pop', { id: bubble.id })
  assert.equal(g.of('popped').length, 1)
  g.run(1)
  assert.ok(g.of('step').at(-1).gain > plain)
  assert.equal(g.of('step').at(-1).bubble, true)
  g.run(12)
  assert.equal(g.of('missed').at(-1).total, 1)

  const auto = play((p) => {
    p.passes.autoBubbles = true
  })
  onPad(auto, 0)
  auto.send('run', { index: 0 })
  auto.run(20)
  assert.equal(auto.of('bubble').length, 0)
  assert.ok(auto.of('popped').length >= 2)
})

/** The middle of stage `i`'s WIN pad (`double`: the purple one). */
const winSpot = (i, double = false) => {
  const s = STAGES[i]
  return [double ? -PAD.x : PAD.x, s.y1, s.z1 - PAD.z]
}

test('a WIN pad pays once a climb, and the purple one only with x2 Wins', () => {
  const g = play((p) => {
    p.tutorialStep = TUTORIAL.length
  })
  g.go(...winSpot(1, true))
  g.run(0.5)
  assert.equal(g.of('win').length, 0)
  g.go(...winSpot(1))
  g.run(1)
  assert.equal(g.of('win').length, 1)
  assert.equal(g.of('win')[0].wins, 3)
  g.go(...winSpot(2))
  g.run(0.5)
  assert.equal(g.of('win').length, 1, 'home first')
  g.go(SPAWN.x, 0, SPAWN.z)
  g.run(0.5)
  g.go(...winSpot(0))
  g.run(0.5)
  assert.equal(g.of('win').length, 2)
})

test('quests count what you do, and say when one is done', () => {
  const g = play((p) => {
    p.tutorialStep = TUTORIAL.length
  })
  assert.equal(g.profile.quests.list.length, 3)
  const goals = { win: 1, stage: 1, climb: 40, train: 1, bubbles: 1, gifts: 1 }
  g.profile.quests.list = ['win', 'stage', 'climb', 'train', 'bubbles'].map((kind) => ({ kind, goal: goals[kind], done: 0, claimed: false, stage: kind === 'stage' ? 2 : undefined }))
  const [win, stage, climb, train, bubbles] = g.profile.quests.list
  onPad(g, 0)
  g.send('run', { index: 0 })
  g.run(61)
  assert.equal(train.done, 1)
  assert.deepEqual(g.of('quests').filter((e) => e.finished).map((e) => e.finished), ['train'])
  g.send('hop')
  g.go(0, STAGES[1].y0, STAGES[1].z1 + 7)
  g.run(0.2)
  for (let y = 0; y < 41; y += 0.5) {
    g.go(0, STAGES[1].y0 + y, STAGES[1].z1 + 7)
    g.run(0.1)
  }
  assert.equal(climb.done, 40)
  g.go(...winSpot(0))
  g.run(0.2)
  assert.deepEqual([win.done, stage.done], [1, 0], 'Stage 1 is not Stage 2')
  g.go(SPAWN.x, 0, SPAWN.z)
  g.run(0.2)
  g.go(...winSpot(1))
  g.run(0.2)
  assert.equal(stage.done, 1)
  assert.equal(bubbles.done, 0)
  const before = g.profile.wins
  g.send('claimQuest', { index: 0 })
  assert.ok(g.profile.wins > before)
})

test('the shop takes Wins from anywhere, and the purple pads need x2 Wins', () => {
  const g = play((p) => {
    p.wins = PRODUCTS.wins_x2.wins - 1
    p.tutorialStep = TUTORIAL.length
  })
  g.go(...winSpot(1, true))
  g.run(1)
  assert.deepEqual(g.of('refused').map((e) => e.reason), ['double'], 'told once')
  assert.equal(g.of('win').length, 0)
  g.go(SPAWN.x, 0, SPAWN.z)
  g.send('buy', { sku: 'wins_x2' })
  assert.deepEqual([g.of('refused').at(-1).reason, g.of('refused').at(-1).need], ['wins', 1])
  g.profile.wins += 1
  g.send('buy', { sku: 'wins_x2' })
  assert.equal(g.profile.passes.winsX2, true)
  assert.equal(g.profile.wins, 0)
  g.run(0.5)
  g.go(...winSpot(1, true))
  g.run(0.5)
  assert.equal(g.of('win')[0].wins, STAGES[1].wins * 2)
  g.profile.wins = 6000
  g.send('buy', { sku: 'body_hornet' })
  assert.equal(g.of('unlocked').at(-1).id, 'hornet')
  assert.equal(g.profile.wins, 1000)
})

test('bodies are unlocked at their own stand', () => {
  const g = play((p) => {
    p.wins = 20
    p.tutorialStep = TUTORIAL.length
  })
  g.send('unlock', { id: 'sprout' })
  assert.equal(g.of('unlocked').length, 0, 'too far away')
  g.go(BODY_STANDS[1].x, 0, BODY_STANDS[1].z)
  g.send('unlock', { id: 'buzz' })
  assert.equal(g.of('unlocked').length, 0, 'the wrong one')
  g.send('unlock', { id: 'sprout' })
  assert.deepEqual(g.of('unlocked')[0].id, 'sprout')
  g.go(BODY_STANDS[3].x, 0, BODY_STANDS[3].z)
  g.send('unlock', { id: 'reef' })
  assert.deepEqual([g.of('refused')[0].reason, g.of('refused')[0].need], ['wins', 15])
  g.send('equip', { id: 'classic' })
  assert.equal(g.profile.body, 'classic')
})

test('the guide runs once: train, climb, win, buy a body with the Wins', () => {
  const g = play()
  const step = () => TUTORIAL[g.profile.tutorialStep]?.id
  assert.equal(step(), 'train')
  onPad(g, 0)
  g.run(0.1)
  g.send('run', { index: 0 })
  g.run(30)
  assert.ok(g.profile.level >= 3)
  assert.equal(step(), 'hop')
  g.send('hop')
  assert.equal(step(), 'climb')
  g.go(0, STAGES[0].y1, STAGES[0].z1 - 3)
  g.run(0.3)
  assert.equal(step(), 'pad')
  g.go(...winSpot(0))
  g.run(0.3)
  assert.equal(step(), 'body')
  // One climb pays for the first body, and only the guide's.
  assert.equal(g.of('win')[0].wins, BODIES[1].price)
  assert.equal(g.profile.wins, BODIES[1].price)
  g.go(BODY_STANDS[1].x, 0, BODY_STANDS[1].z)
  g.run(0.3)
  g.send('unlock', { id: 'sprout' })
  assert.equal(step(), undefined)
  assert.equal(g.profile.wins, 0)
  g.go(0, STAGES[0].y1, STAGES[0].z1 - 3)
  g.run(0.3)
  g.go(...winSpot(0))
  g.run(0.3)
  assert.equal(g.of('win')[1].wins, STAGES[0].wins)
  assert.equal(step(), undefined)
})

test('getting ahead of the guide moves it on, never back', () => {
  const g = play()
  const step = () => TUTORIAL[g.profile.tutorialStep]?.id
  // Hopping off before the training is done doesn't count.
  onPad(g, 0)
  g.run(0.1)
  g.send('run', { index: 0 })
  g.send('hop')
  assert.equal(step(), 'train')
  // Straight up the wall instead.
  g.go(...winSpot(0))
  g.run(0.3)
  assert.equal(step(), 'body')
  // A body bought any other way ends it too, and so does a save that has one.
  g.profile.wins = 5000
  g.send('buy', { sku: 'body_hornet' })
  assert.equal(step(), undefined)
  assert.equal(normalizeProfile({ ...g.profile, tutorialStep: 0 }, 'a', 'A').tutorialStep, TUTORIAL.length)
  // Level 3 reached on foot: no treadmill to hop off.
  const walker = play()
  addXp(walker.profile, 40 + 199)
  walker.session.step(1, NOW)
  assert.equal(TUTORIAL[walker.profile.tutorialStep].id, 'climb')
})

test('unknown messages and odd payloads are ignored', () => {
  const g = play()
  for (const type of ['nope', 'toString', '__proto__', 'grantAdReward']) g.send(type, {})
  for (const type of ['run', 'pop', 'unlock', 'buy', 'equip', 'claimPlaytime']) {
    g.send(type, null)
    g.send(type, { index: {}, id: [] })
  }
  g.send('rebirth')
  assert.equal(g.profile.rebirths, 0)
  assert.equal(legsOf(g.profile), 4)
  assert.equal(gripOf(g.profile), 31)
})
