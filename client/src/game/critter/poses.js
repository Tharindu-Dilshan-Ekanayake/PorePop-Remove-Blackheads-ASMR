import { SPACING } from './bodies'

/**
 * How a body moves for each emote (shared/emotes.js): where segment `i` of `count` is, `t`
 * seconds in. Only numbers for the matrices the segments have anyway (creatures.js), so an
 * emote costs no draw call and no triangle, on any graphics level.
 */

/** One segment's pose. `pitch` tips it back, `roll` over to its side; `swing` moves its legs, `step` how far along. */
export const pose = { side: 0, lift: 0, ahead: 0, tall: 1, wide: 1, pitch: 0, roll: 0, swing: 0, step: 0 }

/** Segments that stand up, at the end of a body. */
const REAR = 4

/** Rears up an end of the body, `k` segments from its tip, by `bend` radians at the very tip. */
function rear(k, count, bend, back) {
  const n = Math.min(REAR, count - 1)
  if (k >= n) return 0
  let along = 0
  let up = 0
  for (let j = n - 1; j >= k; j -= 1) {
    const a = ((n - j) / n) * bend
    along += Math.cos(a) - 1
    up += Math.sin(a)
  }
  pose.ahead = along * SPACING * back
  pose.lift = up * SPACING
  pose.pitch = ((n - k) / n) * bend * back
  return (n - k) / n
}

const POSES = {
  /** Side to side, a wave running down the body. */
  dance(i, count, t) {
    const a = t * 9 - i * 0.8
    pose.side = Math.sin(a) * 0.28
    pose.lift = Math.abs(Math.sin(a)) * 0.22
    pose.roll = Math.sin(a) * 0.16
  },
  /** Up on its back legs, waving all the front ones. */
  hi(i, count, t) {
    const k = rear(i, count, 1.05, 1)
    pose.side = Math.sin(t * 7) * 0.4 * k
    pose.roll = Math.sin(t * 7) * 0.3 * k
    pose.swing = 0.9 * k
    pose.step = t * 15
  },
  /** Shaking with laughter, head thrown back. */
  laugh(i, count, t) {
    const j = Math.abs(Math.sin(t * 12 - i * 0.45))
    pose.lift = j * 0.2
    pose.tall = 0.88 + j * 0.24
    pose.wide = 1.12 - j * 0.16
    if (i === 0) pose.pitch = 0.45 - j * 0.2
  },
  /** Every segment right round in the air, one after another. */
  roll(i, count, t) {
    const q = t - i * 0.045
    if (q <= 0) return
    const c = (q % 1.1) / 1.1
    pose.roll = c * c * (3 - 2 * c) * Math.PI * 2
    pose.lift = Math.sin(c * Math.PI) * 0.9
  },
  /** Flat with grief, sobbing. */
  cry(i, count, t) {
    const sob = Math.max(0, Math.sin(t * 6 - i * 0.3))
    pose.tall = 0.68 + sob * 0.14
    pose.wide = 1.2 - sob * 0.08
    pose.side = Math.sin(t * 34 + i) * 0.03
    if (i === 0) pose.pitch = -0.4 + sob * 0.25
  },
  /** Puffed up, trembling and stamping. */
  angry(i, count, t) {
    pose.tall = 1.08
    pose.wide = 1.14
    pose.side = Math.sin(t * 48 + i * 2) * 0.05
    pose.lift = Math.abs(Math.sin(t * 8 + i * 1.57)) * 0.13
    pose.swing = 0.8
    pose.step = t * 16
    if (i === 0) pose.pitch = -0.18
  },
  /** Breathing slowly, all legs folded away. */
  sleep(i, count, t) {
    const breath = Math.sin(t * 1.9 - i * 0.12)
    pose.tall = 0.6 + breath * 0.07
    pose.wide = 1.16 + breath * 0.05
    if (i === 0) pose.pitch = -0.35
  },
  /** Tail up... and a wave from there right up to the head. */
  toot(i, count, t) {
    const k = count - 1 - i
    const c = t % TOOT_EVERY
    const up = rear(k, count, 0.85 * Math.min(1, c / 0.3), -1)
    if (c < TOOT_AT) return
    const off = k - (c - TOOT_AT) * 34
    pose.lift += 0.45 * Math.exp((-off * off) / 5)
    pose.side += Math.sin(t * 60) * 0.09 * up
    pose.wide = 1 + 0.25 * up * Math.exp((c - TOOT_AT) * -6)
  },
}
/** The toot itself comes this far into every round (s): sfx.emote keeps to it. */
const TOOT_AT = 0.45
const TOOT_EVERY = 1.4

/** Puts segment `i` into the pose of emote `id`, `weight` (0-1) of the way, into `pose`. */
export function strike(id, i, count, t, weight) {
  pose.side = pose.lift = pose.ahead = pose.pitch = pose.roll = pose.swing = pose.step = 0
  pose.tall = pose.wide = 1
  POSES[id]?.(i, count, t)
  pose.side *= weight
  pose.lift *= weight
  pose.ahead *= weight
  pose.pitch *= weight
  pose.roll *= weight
  pose.swing *= weight
  pose.tall = 1 + (pose.tall - 1) * weight
  pose.wide = 1 + (pose.wide - 1) * weight
}
