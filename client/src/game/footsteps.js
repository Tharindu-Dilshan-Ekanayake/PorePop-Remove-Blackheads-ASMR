import { gustLeft } from '@shared/hazards'
import { sectionAt, SECTIONS, STAGES } from '@shared/world'

import { sfx } from '../audio/sfx'
import { runtime } from './runtime'

/**
 * Your feet, heard: one calm sound (audio/steps.js) for every floor and wall, a little cheer
 * at the top of a wall, and a warning when your Grip is nearly gone. Yours only: ten players'
 * feet at once is just noise.
 */

/** One step is heard every so many metres, or every so many seconds if that's longer. */
const STEP = 2.1
const QUICKEST = 0.24
/** On a long walk they fade to this much, over about so many steps; standing still brings them back. */
const FADED = 0.45
const FADE_STEPS = 10
/** How much Grip is left (0-1) when it starts to warn you. */
const WEAK = 0.18

/** How far towards the next step; how many so far; and how rested your ears are (0-1). */
let gone = 0
let count = 0
let fresh = 1

/** After every step of your mover `m` (shared/mover.js): `moved` metres in `dt` seconds. */
export function footsteps(m, moved, dt, fullGrip) {
  if (m.event === 'climb') sfx.grab()
  else if (m.event === 'top') sfx.top()
  if (m.mode === 'air') {
    // The first one comes soon after landing.
    gone = 0.6
    return
  }
  if (m.mode === 'climb' && m.grip < fullGrip * WEAK) sfx.weak(m.grip / (fullGrip * WEAK))
  // (Being carried along by a sliding wall isn't walking.)
  if (m.speed < 0.5) {
    fresh = Math.min(1, fresh + dt)
    return
  }
  gone += Math.min(moved, m.speed * dt) / Math.max(STEP, m.speed * QUICKEST)
  if (gone < 1) return
  // Never quite in time: feet that keep time are a drum.
  gone = -0.2 * Math.random()
  count += 1
  fresh -= fresh / FADE_STEPS
  sfx.step((FADED + (1 - FADED) * fresh) * (count % 2 ? 1 : 0.7))
}

let blowing = null
/** The wind on the wall you're on, as each gust begins. Called by the 10 Hz ticker. */
export function hearWind() {
  const { mover } = runtime.player
  let now = null
  if (mover.mode === 'climb') {
    const section = Math.min(STAGES.length - 1, Math.max(0, sectionAt(mover.z + 0.5)))
    for (const wind of SECTIONS[section].winds) {
      if (mover.y < wind.minY || mover.y >= wind.maxY) continue
      const left = gustLeft(wind, runtime.time)
      if (left <= 0) continue
      now = wind
      if (blowing !== wind) sfx.gust(left)
    }
  }
  blowing = now
}
