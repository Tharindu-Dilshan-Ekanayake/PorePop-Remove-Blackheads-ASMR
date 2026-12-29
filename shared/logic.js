import {
  AD_REWARDS,
  AWAY,
  BODIES,
  BODY_INDEX,
  bodyById,
  CLIMB_RATIO,
  DAILY_REWARDS,
  DAY_MS,
  dayNumber,
  gripForLevel,
  HAT_IDS,
  legsForLevel,
  MAX_LEVEL,
  PASSES,
  PLAYTIME_REWARDS,
  priceOf,
  PRODUCTS,
  rebirthLevel,
  rebirthMultiplier,
  STEP_INTERVAL,
  STEP_XP,
  TREADMILLS,
  TUTORIAL,
  walkSpeedForLevel,
  xpForLevel,
} from './balance.js'
import { formatFull, formatNumber } from './format.js'
import { earned, knob } from './knobs.js'
import { cleanQuests, noQuests, QUEST_BONUS, QUEST_CLIMBS, rollQuests } from './quests.js'
import { STAGES } from './world.js'

/**
 * The rules, as functions over a player's profile (a plain JSON object). Mutating
 * functions change the profile in place and return a small result.
 *
 * `session` is the per-connection state that is never saved.
 */

/** Saves from before version 2 are the arm-launch game's: nothing in them fits this one. */
export const PROFILE_VERSION = 2

export function createProfile(id, name) {
  return {
    v: PROFILE_VERSION,
    id,
    name,
    level: 1,
    /** Towards the next level; starts again from 0 each level. */
    xp: 0,
    wins: 0,
    rebirths: 0,
    bodies: ['classic'],
    body: 'classic',
    /** The hats owned, and the one worn ('' = none). */
    hats: [],
    hat: '',
    passes: {},
    /** When each boost runs out (ms since 1970). */
    boosts: { xp: 0, wins: 0 },
    /** Daily rewards: how many days in a row were claimed, and the last day it was. */
    daily: { streak: 0, day: -1 },
    /** Today's quests and how far along they are (quests.js). */
    quests: noQuests(),
    tutorialStep: 0,
    /** `bestStage` is how many stages you've been to the top of. */
    stats: { totalWins: 0, playtime: 0, steps: 0, clears: 0, bestStage: 0 },
    lastSeen: 0,
  }
}

const whole = (n, min = 0) => (Number.isFinite(n) ? Math.max(min, Math.floor(n)) : min)

/** Fills in anything missing from a partial save. Never throws. */
export function normalizeProfile(raw, id, name) {
  const base = createProfile(id, name)
  if (!raw || typeof raw !== 'object' || raw.v !== PROFILE_VERSION) return base
  const p = { ...base, id, name: name || raw.name || base.name }
  p.level = Math.min(MAX_LEVEL, whole(raw.level, 1))
  p.xp = Math.min(whole(raw.xp), xpForLevel(p.level) - 1)
  p.wins = whole(raw.wins)
  p.rebirths = whole(raw.rebirths)
  const bodies = Array.isArray(raw.bodies) ? raw.bodies.filter((b) => b in BODY_INDEX) : []
  p.bodies = [...new Set(['classic', ...bodies])]
  p.body = p.bodies.includes(raw.body) ? raw.body : 'classic'
  p.hats = HAT_IDS.filter((h) => Array.isArray(raw.hats) && raw.hats.includes(h))
  p.hat = p.hats.includes(raw.hat) ? raw.hat : ''
  p.passes = Object.fromEntries(PASSES.filter((pass) => raw.passes?.[pass] === true).map((pass) => [pass, true]))
  p.boosts = { xp: whole(raw.boosts?.xp), wins: whole(raw.boosts?.wins) }
  p.daily = { streak: whole(raw.daily?.streak), day: Number.isInteger(raw.daily?.day) ? raw.daily.day : -1 }
  p.quests = cleanQuests(raw.quests)
  p.stats = Object.fromEntries(Object.keys(base.stats).map((k) => [k, Math.max(0, Number(raw.stats?.[k]) || 0)]))
  p.tutorialStep = p.rebirths > 0 || p.bodies.length > 1 ? TUTORIAL.length : Math.min(TUTORIAL.length, whole(raw.tutorialStep))
  p.lastSeen = whole(raw.lastSeen)
  return p
}

export function createSession(now) {
  return { start: now, playtimeClaimed: [], adAt: {} }
}

// --- What a player can do -----------------------------------------------------------

export const isBoostActive = (profile, kind, now) => (profile.boosts[kind] || 0) > now

export const legsOf = (profile) => legsForLevel(profile.level) + (bodyById(profile.body).legs || 0)
export const legsAtLevel = (profile, level) => legsForLevel(level) + (bodyById(profile.body).legs || 0)
/** Body segments, one per pair of legs. */
export const segmentsOf = (profile) => legsOf(profile) / 2
export const gripAtLevel = (profile, level) => Math.round(gripForLevel(level) * (bodyById(profile.body).grip || 1) * knob('gripBoost'))
export const gripOf = (profile) => gripAtLevel(profile, profile.level)
export const walkSpeedOf = (profile) => walkSpeedForLevel(profile.level) * (bodyById(profile.body).speed || 1)
export const climbSpeedOf = (profile) => walkSpeedOf(profile) * CLIMB_RATIO

/** XP of one step: every pair of legs, the body's bonus, and everything that multiplies. */
export function stepXp(profile, now) {
  const base = (legsOf(profile) / 2) * (STEP_XP + bodyById(profile.body).xp)
  return Math.round(base * rebirthMultiplier(profile.rebirths) * (profile.passes.trainX2 ? 2 : 1) * (isBoostActive(profile, 'xp', now) ? 2 : 1))
}

/** Adds XP; returns { gain, levels } with how many levels it was worth. */
export function addXp(profile, amount) {
  const gain = earned('xp', Math.max(0, Math.round(amount)))
  profile.xp += gain
  let levels = 0
  while (profile.level < MAX_LEVEL && profile.xp >= xpForLevel(profile.level)) {
    profile.xp -= xpForLevel(profile.level)
    profile.level += 1
    levels += 1
  }
  if (profile.level >= MAX_LEVEL) profile.xp = Math.min(profile.xp, xpForLevel(MAX_LEVEL) - 1)
  return { gain, levels }
}

/** Whole levels at once (rewards, the shop); progress in the current one is kept. */
export function addLevels(profile, count) {
  const before = profile.level
  profile.level = Math.min(MAX_LEVEL, profile.level + count)
  profile.xp = Math.min(profile.xp, xpForLevel(profile.level) - 1)
  return profile.level - before
}

export const winsMultiplier = (profile, now) => (profile.passes.winsX2 ? 2 : 1) * (isBoostActive(profile, 'wins', now) ? 2 : 1)

export function addWins(profile, amount) {
  profile.wins += amount
  profile.stats.totalWins += amount
}

/**
 * Pays stage `index`'s WIN pad. The `guided` one, a new player's first, pays at least enough
 * for the first body on the shelves: the guide sends them there next.
 */
export function applyWin(profile, index, now, { guided = false } = {}) {
  const paid = earned('wins', STAGES[index].wins * winsMultiplier(profile, now))
  const wins = guided ? Math.max(paid, BODIES[1].price - profile.wins) : paid
  addWins(profile, wins)
  profile.stats.clears += 1
  return { stage: index, wins, total: profile.wins }
}

// --- Rebirth ----------------------------------------------------------------------

export const canRebirth = (profile) => profile.level >= rebirthLevel(profile.rebirths)

/** Back to level 1 for a bigger XP boost forever; Wins and bodies stay. */
export function applyRebirth(profile) {
  if (!canRebirth(profile)) return { ok: false, error: 'Level too low' }
  profile.rebirths += 1
  profile.level = 1
  profile.xp = 0
  profile.tutorialStep = TUTORIAL.length
  const unlocked = TREADMILLS.find((t) => t.rebirths === profile.rebirths)
  return { ok: true, rebirths: profile.rebirths, multiplier: rebirthMultiplier(profile.rebirths), treadmill: unlocked ? unlocked.mult : null }
}

export function isTreadmillOpen(profile, index) {
  const t = TREADMILLS[index]
  if (!t) return false
  return t.pass ? Boolean(profile.passes[t.pass]) : profile.rebirths >= t.rebirths
}

// --- Bodies -----------------------------------------------------------------------

export function unlockBody(profile, id) {
  const body = BODIES[BODY_INDEX[id]]
  if (!body) return { ok: false, error: 'Unknown body' }
  if (profile.bodies.includes(id)) return { ok: false, error: 'Already owned' }
  if (profile.wins < body.price) return { ok: false, error: 'Not enough Wins', need: body.price - profile.wins }
  profile.wins -= body.price
  profile.bodies.push(id)
  profile.body = id
  return { ok: true, id }
}

export function equipBody(profile, id) {
  if (!profile.bodies.includes(id) || profile.body === id) return { ok: false }
  profile.body = id
  return { ok: true, id }
}

/** Puts on hat `id`, or takes the one worn off (''). */
export function wearHat(profile, id) {
  if ((id !== '' && !profile.hats.includes(id)) || profile.hat === id) return { ok: false }
  profile.hat = id
  return { ok: true, id }
}

// --- Rewards ----------------------------------------------------------------------

/** What a present of `{ wins, climbs }` comes to for you: see balance.js, Rewards. Nothing sold gives Wins. */
export function winsOf(profile, { wins = 0, climbs = 0 }) {
  const best = STAGES[Math.max(0, Math.min(STAGES.length, profile.stats.bestStage) - 1)]
  return earned('wins', Math.max(wins, Math.round(climbs * best.wins)))
}

/** Applies { wins and climbs, levels, boost + ms, pass, body, hat }. Returns what it came to. */
export function applyGrant(profile, grant, now) {
  const result = { ok: true, wins: 0, levels: 0 }
  if (grant.pass) profile.passes[grant.pass] = true
  if (grant.body) {
    profile.bodies.push(grant.body)
    profile.body = grant.body
    result.body = grant.body
  }
  if (grant.hat) {
    profile.hats.push(grant.hat)
    profile.hat = grant.hat
    result.hat = grant.hat
  }
  const wins = winsOf(profile, grant)
  if (wins) {
    result.wins = wins
    addWins(profile, wins)
  }
  if (grant.levels) result.levels = addLevels(profile, grant.levels)
  if (grant.boost) profile.boosts[grant.boost] = Math.max(profile.boosts[grant.boost] || 0, now) + grant.ms
  return result
}

/**
 * Where the daily rewards stand: `day` (0-6) is the one to claim next, `ready` whether
 * it can be claimed now, `resetsIn` the time left in today (UTC).
 */
export function dailyStatus(profile, now) {
  const today = dayNumber(now)
  const { streak, day } = profile.daily
  const alive = day >= today - 1
  const claimed = alive ? streak : 0
  const ready = day < today
  // A finished week starts the next one.
  const next = claimed % DAILY_REWARDS.length
  return { day: next, streak: claimed, ready, claimedToday: !ready, resetsIn: (today + 1) * DAY_MS - now }
}

export function claimDaily(profile, now) {
  const status = dailyStatus(profile, now)
  if (!status.ready) return { ok: false, error: 'Already claimed today' }
  const reward = DAILY_REWARDS[status.day]
  const result = applyGrant(profile, reward, now)
  profile.daily = { streak: status.streak + 1, day: dayNumber(now) }
  return { ...result, day: status.day, label: `+${formatFull(result.wins)} Wins, +${reward.levels} Levels` }
}

/** What gift `index` says on it. */
export const giftLabel = (profile, index) => PLAYTIME_REWARDS[index].label ?? `+${formatNumber(winsOf(profile, PLAYTIME_REWARDS[index].grant))} Wins`

export function playtimeStatus(session, now) {
  const minutes = (now - session.start) / 60000
  return PLAYTIME_REWARDS.map((reward, index) => {
    if (session.playtimeClaimed.includes(index)) return { index, state: 'claimed' }
    if (minutes >= reward.minutes) return { index, state: 'ready' }
    return { index, state: 'locked', unlocksIn: (reward.minutes - minutes) * 60000 }
  })
}

export function claimPlaytime(profile, session, index, now) {
  if (playtimeStatus(session, now)[index]?.state !== 'ready') return { ok: false, error: 'Not ready yet' }
  session.playtimeClaimed.push(index)
  const label = giftLabel(profile, index)
  return { ...applyGrant(profile, PLAYTIME_REWARDS[index].grant, now), label }
}

/** Your legs trained on while you were gone: adds that XP, or returns null if there's none. */
export function claimAway(profile, now) {
  const ms = Math.min(AWAY.most, now - profile.lastSeen)
  if (!profile.lastSeen || ms < AWAY.least || profile.tutorialStep < TUTORIAL.length) return null
  profile.lastSeen = now
  const mult = Math.max(...TREADMILLS.map((t, i) => (isTreadmillOpen(profile, i) ? t.mult : 0)))
  const from = profile.level
  // (At Infinity no boost is running any more.)
  const { gain } = addXp(profile, stepXp(profile, Infinity) * mult * (ms / 1000 / STEP_INTERVAL) * AWAY.share)
  return { ms, xp: gain, from, to: profile.level }
}

// --- Daily quests -------------------------------------------------------------------

/** Hands out today's quests; true if they're new. Not while the guide is still running. */
export function refreshQuests(profile, now) {
  const today = dayNumber(now)
  if (profile.quests.day === today || profile.tutorialStep < TUTORIAL.length) return false
  profile.quests = rollQuests(today, profile.stats.bestStage)
  return true
}

/** Counts `amount` towards quests of `kind`; returns the one that finishes, if any. */
export function countQuest(profile, kind, amount = 1, stage = 0) {
  const quest = profile.quests.list.find((q) => q.kind === kind && q.done < q.goal)
  if (!quest || stage < (quest.stage ?? 0)) return null
  quest.done = Math.min(quest.goal, quest.done + amount)
  return quest.done >= quest.goal ? quest : null
}

/** Collects quest `index`, or (past the last) the bonus for having collected them all. */
export function claimQuest(profile, index, now) {
  const { quests } = profile
  const quest = quests.list[index]
  if (quest) {
    if (quest.claimed || quest.done < quest.goal) return { ok: false, error: 'Not done yet' }
    quest.claimed = true
  } else {
    if (index !== quests.list.length || !index || quests.bonus || !quests.list.every((q) => q.claimed)) return { ok: false, error: 'Not done yet' }
    quests.bonus = true
  }
  const result = applyGrant(profile, quest ? { climbs: QUEST_CLIMBS } : QUEST_BONUS, now)
  return { ...result, label: `+${formatFull(result.wins)} Wins${quest ? '' : ' and x2 XP'}` }
}

/** Buys product `sku` with Wins. `need` is how many are missing, when that's what's wrong. */
export function buyProduct(profile, sku, now) {
  if (!Object.hasOwn(PRODUCTS, sku)) return { ok: false, error: 'Unknown product' }
  const { name, grant } = PRODUCTS[sku]
  if (profile.passes[grant.pass] || profile.bodies.includes(grant.body) || profile.hats.includes(grant.hat)) return { ok: false, error: 'Already owned' }
  const price = priceOf(sku, profile.level)
  if (!price) return { ok: false, error: 'No more levels' }
  if (profile.wins < price) return { ok: false, error: 'Not enough Wins', need: price - profile.wins }
  profile.wins -= price
  return { ...applyGrant(profile, grant, now), name }
}

/** A rewarded ad's prize for `placement`, if it's off cooldown (`session.adAt`). */
export function applyAdReward(profile, session, placement, now) {
  if (!Object.hasOwn(AD_REWARDS, placement)) return { ok: false, error: 'Unknown reward' }
  const reward = AD_REWARDS[placement]
  if (now - (session.adAt[placement] || 0) < reward.cooldownMs) return { ok: false, error: 'Not ready yet' }
  session.adAt[placement] = now
  return { ...applyGrant(profile, reward.grant, now), placement, label: reward.label }
}

// --- Tutorial ---------------------------------------------------------------------

export const guideDone = (profile) => profile.tutorialStep >= TUTORIAL.length

/** Moves the tutorial on if `event` is what its step (or an `ahead` one) is waiting for. */
export function advanceTutorial(profile, event) {
  const at = TUTORIAL.findIndex((step, i) => i >= profile.tutorialStep && step.event === event)
  const step = TUTORIAL[at]
  if (!step || (at > profile.tutorialStep && !step.ahead)) return false
  if (step.level && profile.level < step.level) return false
  profile.tutorialStep = at + 1
  return true
}
