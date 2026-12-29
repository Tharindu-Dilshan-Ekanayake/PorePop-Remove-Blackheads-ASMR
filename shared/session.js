import {
  BODIES,
  BUBBLE_EVERY,
  BUBBLE_LIFE,
  BUBBLES,
  climbXp,
  LOBBY_STEP_RATE,
  STEP_INTERVAL,
  TREADMILLS,
} from './balance.js'
import { knob } from './knobs.js'
import {
  addXp,
  advanceTutorial,
  applyAdReward,
  applyGrant,
  applyRebirth,
  applyWin,
  buyProduct,
  claimAway,
  claimDaily,
  claimPlaytime,
  claimQuest,
  countQuest,
  createSession,
  equipBody,
  gripOf,
  isTreadmillOpen,
  legsOf,
  refreshQuests,
  stepXp,
  unlockBody,
  wearHat,
} from './logic.js'
import { inLobby, sectionAt, SECTIONS, standAt, treadmillAt, winPadAt } from './world.js'

/** Slower than this (m/s) doesn't count as walking. */
const MOVING_SPEED = 1.5
/** Positions arrive ten times a second, not every tick: still walking for this long after one. */
const MOVING_GRACE = 0.35
/** How far off a treadmill or a body stand still counts as at it (network lag). */
const PAD_SLACK = 1.5
/** Quests under way are sent this often at most (ms); a finished one at once. */
const QUEST_NEWS_MS = 2000

/**
 * One player's authoritative session: validates intents, pays XP and Wins, and reports
 * what happened through `emit`.
 *
 * Transport-agnostic on purpose. The Colyseus room wraps one of these per client; the
 * offline mode wraps one for the local player. Either way the same rules run.
 *
 * Events emitted (type, payload):
 * - 'profile' { profile, session }  full state, after anything structural
 * - 'step'    { gain, xp, level, from, bubble }  one XP payout; `from` is the level before it
 * - 'win'     { stage, wins, total }  a WIN pad paid; you're back in the lobby
 * - 'bubble'  { id, kind }  a bubble to pop
 * - 'popped'  { id, kind, auto }  'missed' { id, total }  what became of it
 * - 'levels'  { from, to }  levels gained all at once
 * - 'unlocked' { id }  a new body
 * - 'rebirth' { rebirths, multiplier, treadmill }
 * - 'reward'  { label }  a daily, gift or ad reward, or something bought, landed
 * - 'refused' { reason, need? }  'wins': `need` more of them; 'double': the x2 pad, without
 *             x2 Wins; 'race': there's one on already, or was just now
 * - 'away'    { ms, xp, from, to }  what your legs trained while you were gone
 * - 'raced'   { place, of, time, inTime, wins, total }  at the top of a race; you're back in the lobby
 * - 'race'    how the room's race is coming on (race.js)
 * - 'quests'  { quests, finished? }  how today's are coming on; `finished`: the kind just done
 */
export class PlayerSession {
  /**
   * @param {object} profile normalized profile (see logic.normalizeProfile)
   * @param {{ now: number, emit: (type: string, payload?: object) => void,
   *           getPosition: () => {x: number, y: number, z: number},
   *           place?: (at: {x: number, y: number, z: number}) => void,
   *           rand?: () => number }} options `place` is told where the game has moved you to
   */
  constructor(profile, { now, emit, getPosition, place = () => {}, rand = Math.random }) {
    this.profile = profile
    this.session = createSession(now)
    this.emit = emit
    this.getPosition = getPosition
    this.place = place
    this.rand = rand
    this.dirty = false

    const p = getPosition()
    this.last = { x: p.x, y: p.y, z: p.z }
    /** Seconds since the last real movement, and towards the next step's XP. */
    this.still = Infinity
    this.stepTime = 0
    /** The treadmill you're running on, or -1. */
    this.pad = -1
    /** The bubble floating by, `{ id, kind, until }`, and when the next one comes. */
    this.bubble = null
    this.nextBubble = 0
    this.bubbleId = 0
    this.missed = 0
    /** XP multiplier from a popped bubble, and when it wears off. */
    this.bubbleMult = 1
    this.bubbleUntil = 0
    /** A WIN pad pays once a climb: set on paying, cleared back in the lobby. */
    this.paid = false
    /** Told why a pad doesn't pay: once each time you step on one. */
    this.told = false
    /** Full Grip when you left the lobby: an event that ends mid-climb doesn't pull you off the wall. */
    this.setOffWith = 0
    /** In a race: { can, at, over }, until you're back in the lobby after it. */
    this.racing = null
    this.questNews = false
    this.questNewsAt = 0
    refreshQuests(profile, now)
  }

  /** Back after a while: what your legs did meanwhile. Call once, when they can hear it. */
  welcome(now) {
    const away = claimAway(this.profile, now)
    if (!away) return
    this.sendProfile()
    this.emit('away', away)
  }

  sendProfile() {
    this.dirty = false
    this.emit('profile', { profile: this.profile, session: this.session })
  }

  /** True if that was what the guide was waiting for. */
  tutorial(event) {
    const moved = advanceTutorial(this.profile, event)
    if (moved) this.dirty = true
    return moved
  }

  // --- Intents ---------------------------------------------------------------------

  /** Dispatches one client message. Unknown types are ignored. */
  handle(type, payload = {}, now) {
    if (!Object.hasOwn(this.handlers, type)) return
    this.handlers[type].call(this, payload || {}, now)
    if (this.dirty) this.sendProfile()
  }

  handlers = {
    /** Got on treadmill `index`. */
    run({ index }, now) {
      const i = Number(index)
      if (!TREADMILLS[i] || !isTreadmillOpen(this.profile, i)) return
      const p = this.getPosition()
      if (treadmillAt(p.x, p.z, PAD_SLACK) !== i || this.pad === i) return
      this.pad = i
      this.stepTime = STEP_INTERVAL * 0.5
      this.nextBubble = now + this.bubbleGap()
    },

    /** Hopped off. */
    hop() {
      if (this.pad < 0) return
      this.leavePad()
      this.tutorial('hop')
    },

    /** Popped bubble `id`. */
    pop({ id }, now) {
      if (this.bubble && this.bubble.id === Number(id)) this.pop(now, false)
    },

    unlock({ id }) {
      const p = this.getPosition()
      const stand = standAt(p.x, p.z, PAD_SLACK + 1)
      if (stand < 0 || BODIES[stand].id !== id) return
      const result = unlockBody(this.profile, id)
      if (result.ok) this.unlocked(id)
      else this.refuse(result)
    },

    /** Buys product `sku`, with Wins. */
    buy({ sku }, now) {
      const before = this.profile.level
      const result = buyProduct(this.profile, sku, now)
      if (!result.ok) return this.refuse(result)
      this.dirty = true
      if (result.body) this.unlocked(result.body)
      else this.emit('reward', { label: result.hat ? `${result.name} on your head` : result.name })
      if (result.levels) this.emit('levels', { from: before, to: this.profile.level })
    },

    equip({ id }) {
      if (equipBody(this.profile, id).ok) this.dirty = true
    },

    /** Hat `id` on, or '' for none. */
    wear({ id }) {
      if (wearHat(this.profile, id).ok) this.dirty = true
    },

    rebirth() {
      const result = applyRebirth(this.profile)
      if (!result.ok) return
      this.setOffWith = 0
      this.dirty = true
      this.emit('rebirth', result)
    },

    claimDaily(_payload, now) {
      this.reward(claimDaily(this.profile, now))
    },

    claimPlaytime({ index }, now) {
      const result = claimPlaytime(this.profile, this.session, Number(index), now)
      this.reward(result)
      if (result.ok) this.quest('gifts', 1, now)
    },

    claimQuest({ index }, now) {
      this.reward(claimQuest(this.profile, Number(index), now))
    },
  }

  // --- Races (race.js) ---------------------------------------------------------------

  /** To the start of a race at `at`, to run and climb as `can` says for as long as it lasts. */
  startRace(can, at) {
    if (this.pad >= 0) this.leavePad()
    this.racing = { can, at, over: false }
    this.place(at)
  }

  /** Over for you, one way or another. */
  endRace() {
    if (this.racing) this.racing.over = true
  }

  /** At the top: worth `climbs` of your best stage. */
  raced({ climbs, ...result }, now) {
    this.endRace()
    const { wins } = applyGrant(this.profile, { climbs }, now)
    this.sendProfile()
    this.emit('raced', { ...result, wins, total: this.profile.wins })
  }

  // --- Granted by the host, never by a client message --------------------------------

  /** A rewarded ad the host has verified with Bloxity. */
  grantAdReward(placement, now) {
    const result = applyAdReward(this.profile, this.session, placement, now)
    this.reward(result)
    if (this.dirty) this.sendProfile()
    return result
  }

  /** A new body, however it was bought. */
  unlocked(id) {
    this.dirty = true
    this.emit('unlocked', { id })
    this.tutorial('unlock')
  }

  /** Something a quest might be about. */
  quest(kind, amount, now, stage) {
    const { quests } = this.profile
    if (!quests.list.some((q) => q.kind === kind && q.done < q.goal)) return
    const finished = countQuest(this.profile, kind, amount, stage)
    this.questNews = true
    if (finished) this.sendQuests(now, finished.kind)
  }

  sendQuests(now, finished) {
    this.questNews = false
    this.questNewsAt = now
    this.emit('quests', { quests: this.profile.quests, finished })
  }

  /** Says how many Wins are missing, if that's all that was wrong. */
  refuse({ need }) {
    if (need) this.emit('refused', { reason: 'wins', need })
  }

  reward(result) {
    if (!result?.ok) return
    this.dirty = true
    this.emit('reward', { label: result.label })
    if (result.levels) this.emit('levels', { from: this.profile.level - result.levels, to: this.profile.level })
  }

  // --- Simulation ------------------------------------------------------------------

  bubbleGap() {
    const [least, most] = BUBBLE_EVERY
    return ((least + (most - least) * this.rand()) * 1000) / knob('bubbleRush')
  }

  leavePad() {
    this.pad = -1
    this.stepTime = 0
    this.bubble = null
  }

  /** Runs `dt` seconds. */
  tick(dt, now) {
    const { profile } = this
    const p = this.getPosition()
    profile.stats.playtime += dt

    const moved = Math.hypot(p.x - this.last.x, p.y - this.last.y, p.z - this.last.z)
    const rise = p.y - this.last.y
    this.last.x = p.x
    this.last.y = p.y
    this.last.z = p.z
    // Upwards or along counts, falling doesn't; nor does being moved by the game.
    this.still = moved > MOVING_SPEED * dt && moved < 6 ? 0 : this.still + dt
    if (rise > 0 && moved < 6 && !inLobby(p.z)) this.quest('climb', rise, now)
    if (this.pad >= 0) this.quest('train', dt / 60, now)
    if (refreshQuests(profile, now)) this.dirty = true
    if (this.questNews && now - this.questNewsAt > QUEST_NEWS_MS) this.sendQuests(now)

    this.tickClimb(p, now)
    this.tickSteps(p, dt, now)
    if (this.pad >= 0) this.tickBubbles(now)
    if (this.dirty) this.sendProfile()
  }

  /** Follows the climb: tutorial moments and the WIN pads. */
  tickClimb(p, now) {
    if (inLobby(p.z)) {
      this.paid = false
      this.setOffWith = gripOf(this.profile)
      if (this.racing?.over) this.racing = null
      return
    }
    // It's for its own Wins: nothing you pass on the way counts.
    if (this.racing) return
    const s = sectionAt(p.z)
    if (Math.abs(p.y - SECTIONS[s].y0) < 0.3) {
      if (s > this.profile.stats.bestStage) this.profile.stats.bestStage = s
      if (s >= 1) this.tutorial('top')
    }
    const pad = this.paid ? null : winPadAt(p.x, p.y, p.z)
    const closed = Boolean(pad?.double && !this.profile.passes.winsX2)
    if (closed && !this.told) this.emit('refused', { reason: 'double' })
    this.told = closed
    if (!pad || closed) return
    this.paid = true
    const result = applyWin(this.profile, pad.stage, now, { guided: this.tutorial('win') })
    this.dirty = true
    this.emit('win', result)
    this.quest('win', 1, now)
    this.quest('stage', 1, now, pad.stage + 1)
  }

  tickSteps(p, dt, now) {
    let mult = 1
    let rate = 1
    if (this.pad >= 0) {
      if (treadmillAt(p.x, p.z, PAD_SLACK) !== this.pad) {
        this.leavePad()
        return
      }
      mult = TREADMILLS[this.pad].mult
      if (now < this.bubbleUntil) mult *= this.bubbleMult
    } else {
      if (this.still > MOVING_GRACE) return
      if (inLobby(p.z)) rate = LOBBY_STEP_RATE
      else mult = climbXp(sectionAt(p.z))
    }
    this.stepTime += dt * rate
    while (this.stepTime >= STEP_INTERVAL) {
      this.stepTime -= STEP_INTERVAL
      this.step(mult, now)
    }
  }

  step(mult, now) {
    const { profile } = this
    const from = profile.level
    const { gain, levels } = addXp(profile, stepXp(profile, now) * mult)
    profile.stats.steps += legsOf(profile)
    this.emit('step', { gain, xp: profile.xp, level: profile.level, from, bubble: this.pad >= 0 && now < this.bubbleUntil })
    // Got there without a treadmill: nothing to hop off.
    if ((levels || this.pad >= 0) && this.tutorial('trained') && this.pad < 0) this.tutorial('hop')
  }

  tickBubbles(now) {
    if (this.bubble && now >= this.bubble.until) {
      this.missed += 1
      this.emit('missed', { id: this.bubble.id, total: this.missed })
      this.bubble = null
      this.nextBubble = now + this.bubbleGap()
    }
    if (this.bubble || now < this.nextBubble) return
    let roll = this.rand() * BUBBLES.reduce((sum, b) => sum + b.weight, 0)
    const kind = BUBBLES.find((b) => (roll -= b.weight) < 0) ?? BUBBLES[0]
    this.bubbleId += 1
    this.bubble = { id: this.bubbleId, kind: kind.id, until: now + BUBBLE_LIFE * 1000 }
    if (this.profile.passes.autoBubbles) this.pop(now, true)
    else this.emit('bubble', { id: this.bubble.id, kind: kind.id })
  }

  pop(now, auto) {
    const { id, kind } = this.bubble
    const { mult, seconds } = BUBBLES.find((b) => b.id === kind)
    this.bubble = null
    this.nextBubble = now + this.bubbleGap()
    this.bubbleMult = mult
    this.bubbleUntil = now + seconds * 1000
    this.emit('popped', { id, kind, auto })
    this.quest('bubbles', 1, now)
  }

  /** Full Grip right now: what the host's climbing check goes by. */
  get grip() {
    return this.racing?.can.grip ?? Math.max(this.setOffWith, gripOf(this.profile))
  }
}
