import { Vector3 } from 'three'

import { CLOCK_SECONDS } from '@shared/hazards'
import { createMover, placeMover } from '@shared/mover'
import { SPAWN } from '@shared/world'

import { createCreature } from './critter/creatures'

/**
 * Per-frame mutable state shared between systems.
 *
 * Deliberately outside React and zustand: it changes every frame, nothing should
 * re-render because of it, and every reader lives in a `useFrame` or a timer. UI that
 * needs a slow-changing derivative of it (which stand the player is at, say) gets it
 * from the 10 Hz game ticker, which is the only thing that copies from here into the
 * store.
 */
export const runtime = {
  /** The world's clock this frame (worldTime): World.jsx sets it before anything moves. */
  time: 0,

  player: {
    /** Where your feet touch, on whatever surface you're on. */
    position: new Vector3(SPAWN.x, SPAWN.y, SPAWN.z),
    /** How you move (shared/mover.js); Player.jsx steps it. */
    mover: createMover(SPAWN.x, SPAWN.y, SPAWN.z),
    /** Your walking and climbing speed and full Grip, kept by the ticker; `assist` holds you back from the glass. */
    can: { walk: 11, climb: 7.5, grip: 31, assist: true },
    speed: 0,
    grounded: true,
    /** 'idle' | 'walk' | 'run' (on a treadmill) | 'jump' | 'climb'. */
    anim: 'idle',
    /** Input is ignored while a moment plays (a win, an unlock), and behind the loading screen. */
    frozen: true,
    /** On the line of a race: standing still until then (performance.now()). */
    holdUntil: 0,
    /** The treadmill you're running on, or -1; and the one you just hopped off. */
    pad: -1,
    left: -1,
    /** Your emote (creature.emote) goes on until then (performance.now()); `emoteStill` = only while you stand still. */
    emoteUntil: 0,
    emoteStill: false,
    /** The highest you've been since you left the ground. */
    top: -Infinity,
  },

  /** Your centipede, as Critters.jsx draws it. */
  creature: Object.assign(createCreature(), { local: true }),

  /** Touch input, written by the on-screen joystick. -1..1, +y = forward. */
  input: {
    joyX: 0,
    joyY: 0,
    jump: false,
  },

  camera: {
    yaw: 0,
    pitch: 0.36,
    distance: 9.5,
    /** Set to jump the camera straight to its target next frame. */
    snap: false,
    /** When the player last turned the camera by hand (performance.now()). */
    touchedAt: 0,
  },
}

let clockAt = Date.now() - performance.now()
/** Sets the clock by the server's (ms since 1970), so walls move alike for the whole room. */
export function setClock(now) {
  if (Number.isFinite(now)) clockAt = now - performance.now()
}
/** Seconds on the clock everything that moves on the walls goes by (shared/hazards.js). */
export const worldTime = () => ((performance.now() + clockAt) / 1000) % CLOCK_SECONDS

/** Puts you at (x, y, z) on your feet, facing `yaw` (0 = north), body laid out behind. */
export function placePlayer(x, y, z, { hx = 0, hz = -1, ...lay } = {}) {
  const { player, creature, camera } = runtime
  const m = player.mover
  placeMover(m, x, y, z)
  m.hx = hx
  m.hy = 0
  m.hz = hz
  player.position.set(x, y, z)
  player.speed = 0
  player.pad = -1
  player.top = -Infinity
  creature.chain.lay(x, y, z, hx, hz, lay)
  camera.snap = !lay.soft
}

/** Somewhere else altogether, looking north. */
export function goTo({ x, y, z }) {
  runtime.camera.yaw = 0
  runtime.camera.pitch = 0.36
  placePlayer(x, y, z)
}

/** Back to the lobby, where you first stood. */
export const goHome = () => goTo(SPAWN)

/** Lying straight out behind a treadmill, its end hanging down onto the floor. */
export const TREADMILL_LAY = { wind: 0 }
