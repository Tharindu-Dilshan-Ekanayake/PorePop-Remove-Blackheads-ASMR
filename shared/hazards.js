/**
 * What on the walls follows the clock: panels that slide, blocks that come and go, beams
 * and gusts of wind. Everyone's game works each of them out from the same time, so nothing
 * about them ever goes over the network.
 */

/** The clock starts again after this many seconds: every `period` has to divide it. */
export const CLOCK_SECONDS = 3600

/** How far through its round something is at `t`, 0 to 1. */
const round = (t, { period, phase = 0 }) => {
  const r = t / period + phase
  return r - Math.floor(r)
}

/** How far a sliding panel is from the middle of its way. */
export const slideAt = (move, t) => Math.sin(round(t, move) * Math.PI * 2) * move.reach

/** A blinking block is there for BLINK_ON of each round (or its own `stay`), and shakes for the last BLINK_WARN. */
export const BLINK_ON = 0.64
const BLINK_WARN = 0.16
export const isThere = (blink, t) => round(t, blink) < (blink.stay ?? BLINK_ON)
/** 0 while it's sure to stay, up to 1 as it goes. */
export const blinkWarning = (blink, t) => Math.max(0, (round(t, blink) - (blink.stay ?? BLINK_ON) + BLINK_WARN) / BLINK_WARN)

/** A beam burns for BEAM_ON of each round, and shows a thin line for BEAM_WARN before it. */
const BEAM_ON = 0.42
const BEAM_WARN = 0.2
/** 1 while it burns, above 0 while it's about to, else 0. */
export function beamAt(beam, t) {
  const r = round(t, beam)
  if (r < BEAM_ON) return 1
  return r < 1 - BEAM_WARN ? 0 : 0.05 + (0.9 * (r - 1 + BEAM_WARN)) / BEAM_WARN
}

/** A gust, 0 to 1: up, a while of it, and down again; still for the rest of each round. */
const GUST = 0.55
const GUST_RISE = 0.14
export function gustAt(wind, t) {
  const r = round(t, wind)
  if (r >= GUST) return 0
  return Math.min(1, r / GUST_RISE, (GUST - r) / GUST_RISE)
}
/** How much longer a gust goes on (s); 0 or less while it's still. */
export const gustLeft = (wind, t) => (GUST - round(t, wind)) * wind.period
