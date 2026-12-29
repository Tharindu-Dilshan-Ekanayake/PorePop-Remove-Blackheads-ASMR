import { CLIMB_RATIO, gripForLevel } from './balance.js'
import { guideDone } from './logic.js'
import { inLobby, LOBBY, SECTIONS, sectionAt, STAGES, stageStart } from './world.js'

/**
 * Races: anyone in the lobby can call one, everyone there is asked along, and they all set
 * off together from the foot of Stage 1. First to the top of the last stage gets the most Wins.
 *
 * It's fair to newcomers: for as long as it lasts, everybody runs, climbs and holds on alike,
 * whatever their level or body. WIN pads don't pay and no stages open up meanwhile
 * (session.js). Alone in the room you race the clock instead.
 */

/** A race goes up this many stages, at least and at most. */
const SHORTEST = 4
const LONGEST = 10
/** Seconds each of those takes somebody who doesn't dawdle: what you race against, alone. */
const PACE = [3, 6, 6, 7, 7, 12, 18, 10, 12, 16]
/** What everyone runs at (m/s), and their Grip: what the hardest stage asks for, and some over. */
const WALK = 15
const SPARE_GRIP = 1.25

/** To join (ms), and once everyone who could has. */
const JOIN_MS = 12000
const SOON_MS = 3000
/** On the line, 3, 2, 1. */
const READY_MS = 4000
/** Those still going when the first is there have this long. */
const LAST_MS = 30000
const RESULTS_MS = 7000
/** Before anybody can ask the whole room again; alone you'd only be bothering yourself. */
const REST_MS = 20000
const REST_ALONE_MS = 2000
/** Everyone is out of the lobby by now, however slow their connection. */
const GONE_MS = 2000
/** Further back in the lobby than this is giving up; a step back from the first wall isn't. */
const HOME_Z = LOBBY.minZ + 10
/** Between two on the line (m). */
const APART = 2

/** Wins for 1st, 2nd, 3rd and everybody after, in climbs of your own best stage. */
export const RACE_CLIMBS = [1, 0.6, 0.4, 0.2]
/** Alone: beat the clock, or just get there. */
export const SOLO_CLIMBS = [0.5, 0.2]

export const paceOf = (finish) => PACE.slice(0, finish).reduce((sum, s) => sum + s, 0)
const abilitiesOf = (finish) => ({ walk: WALK, climb: WALK * CLIMB_RATIO, grip: Math.round(gripForLevel(STAGES[finish - 1].level) * SPARE_GRIP) })

/** How far up the climb a point is, so that whoever is ahead has more. */
export const progressAt = (y, z) => y - z * 0.5

/**
 * One room's races. The room (or the offline game) says who's there: `players` is a Map of
 * id -> { name, session }, and all there is to say goes through each one's session.
 *
 * Emits 'race' to everybody after each change: { phase: 'idle' | 'join' | 'ready' | 'run' |
 * 'over', left (ms of this phase), finish (how many stages), pace, by, me, racers:
 * [{ id, name, time, place, out }] }; to a racer also `can` and `at` (where they set off), while they race.
 */
export class Race {
  constructor(players, rand = Math.random) {
    this.players = players
    this.rand = rand
    this.phase = 'idle'
    /** When this phase is over (ms); while idle, when there can be another race. */
    this.until = 0
    this.finish = SHORTEST
    this.by = ''
    /** id -> { name, time, place, out }: `time` once there (ms), `out` = gave up or left. */
    this.racers = new Map()
    this.finished = 0
    this.since = 0
  }

  /** Whether `id` has to stand still on the line. */
  held(id) {
    return this.phase === 'ready' && this.racers.has(id)
  }

  /** Somebody who could come along: through with the guide, and in the lobby. */
  free({ session }) {
    return guideDone(session.profile) && inLobby(session.getPosition().z)
  }

  /** `id` wants to race: calls one, or joins the one that's called. */
  ask(id, now) {
    const player = this.players.get(id)
    if (!player || this.racers.has(id) || !this.free(player)) return
    if (this.phase === 'idle' && now >= this.until) {
      this.phase = 'join'
      this.until = now + JOIN_MS
      this.by = player.name
      // As a rule not past what whoever called it has got to.
      const most = Math.min(LONGEST, Math.max(SHORTEST + 1, player.session.profile.stats.bestStage))
      this.finish = SHORTEST + Math.floor(this.rand() * (most - SHORTEST + 1))
    }
    if (this.phase !== 'join') {
      player.session.emit('refused', { reason: 'race', wait: Math.max(0, this.until - now), resting: this.phase === 'idle' })
      return
    }
    this.racers.set(id, { name: player.name, time: 0, place: 0, out: false })
    this.hurry(now)
    this.tell(now)
  }

  /** `id` has left the room. */
  leave(id, now) {
    const racer = this.racers.get(id)
    if (!racer) return
    if (this.phase === 'join') this.racers.delete(id)
    else if (!racer.time) racer.out = true
    this.tell(now)
  }

  /** Nobody left to wait for? True if that changed anything. */
  hurry(now) {
    if (this.until - now <= SOON_MS) return false
    for (const [id, player] of this.players) if (!this.racers.has(id) && this.free(player)) return false
    this.until = now + SOON_MS
    return true
  }

  tick(now) {
    if (this.phase === 'join') {
      if (this.racers.size === 0) this.rest(now)
      else if (now >= this.until) this.line(now)
      else if (this.hurry(now)) this.tell(now)
    } else if (this.phase === 'ready') {
      if (now < this.until) return
      this.phase = 'run'
      this.since = now
      this.until = now + paceOf(this.finish) * 2000 + 20000
      this.tell(now)
    } else if (this.phase === 'run') this.follow(now)
    else if (this.phase === 'over' && now >= this.until) this.rest(now)
  }

  /** Everyone to the start, side by side. */
  line(now) {
    this.phase = 'ready'
    this.until = now + READY_MS
    this.finished = 0
    const at = stageStart(0)
    const can = abilitiesOf(this.finish)
    let i = 0
    for (const id of this.racers.keys()) {
      // From the middle outwards.
      const x = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * APART
      this.players.get(id)?.session.startRace(can, { ...at, x })
      i += 1
    }
    this.tell(now)
  }

  follow(now) {
    let going = 0
    let news = false
    for (const [id, racer] of this.racers) {
      if (racer.time || racer.out) continue
      const p = this.players.get(id)?.session.getPosition()
      if (!p || (now - this.since > GONE_MS && p.z > HOME_Z)) {
        racer.out = true
        this.players.get(id)?.session.endRace()
        news = true
      } else if (!inLobby(p.z) && sectionAt(p.z) >= this.finish && Math.abs(p.y - SECTIONS[sectionAt(p.z)].y0) < 0.3) {
        this.arrive(id, racer, now)
        news = true
      } else going += 1
    }
    if (going && now < this.until) {
      if (news) this.tell(now)
      return
    }
    for (const id of this.racers.keys()) this.players.get(id)?.session.endRace()
    this.phase = 'over'
    this.until = now + RESULTS_MS
    this.tell(now)
  }

  arrive(id, racer, now) {
    racer.time = Math.max(1, now - this.since)
    this.finished += 1
    racer.place = this.finished
    this.until = Math.min(this.until, now + LAST_MS)
    // Somebody who was only there for the start doesn't make it a race.
    const others = [...this.racers.values()].filter((r) => r !== racer && !r.out).length
    const inTime = racer.time <= paceOf(this.finish) * 1000
    const climbs = others ? RACE_CLIMBS[Math.min(racer.place, RACE_CLIMBS.length) - 1] : SOLO_CLIMBS[inTime ? 0 : 1]
    this.players.get(id).session.raced({ climbs, place: racer.place, of: others + 1, time: racer.time, inTime }, now)
  }

  rest(now) {
    this.phase = 'idle'
    this.racers.clear()
    this.until = now + (this.players.size > 1 ? REST_MS : REST_ALONE_MS)
    this.tell(now)
  }

  /** What's going on, to everybody, or only to `only`. */
  tell(now, only) {
    const racers = [...this.racers].map(([id, r]) => ({ id, ...r }))
    const news = { phase: this.phase, left: Math.max(0, this.until - now), finish: this.finish, pace: paceOf(this.finish), by: this.by, racers }
    for (const [id, { session }] of this.players) {
      if (only && only !== id) continue
      session.emit('race', session.racing ? { ...news, me: id, can: session.racing.can, at: session.racing.at } : { ...news, me: id })
    }
  }
}
