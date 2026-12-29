/**
 * Plays the game with the real rules (shared/) as a sensible free player and prints the
 * pacing: when each stage, body, rebirth and treadmill arrives. Run it after any change
 * to shared/balance.js:
 *
 *   node scripts/balance-sim.mjs [hours=6]
 *
 * The player climbs from Stage 1 every time, up to the highest WIN pad their Grip allows, spends Wins on the best
 * body they can afford and on what the shop sells for good, and trains on their best treadmill (popping two bubbles in
 * three) until the next stage or rebirth is in reach. No levels bought, no daily rewards, no free
 * gifts: a floor, not an average.
 */
import { BODIES, BUBBLE_EVERY, BUBBLES, CLIMB_RATIO, climbXp, PRODUCTS, rebirthLevel, STEP_INTERVAL, TREADMILLS } from '../shared/balance.js'
import { formatNumber } from '../shared/format.js'
import { addXp, applyRebirth, applyWin, buyProduct, canRebirth, createProfile, isTreadmillOpen, stepXp, unlockBody, walkSpeedOf } from '../shared/logic.js'
import { STAGES } from '../shared/world.js'

const HOURS = Number(process.argv[2]) || 6
/** Seconds: getting to a treadmill, the win and the way back, buying something, a rebirth. */
const TO_PAD = 5
const WIN_BACK = 6
const TO_SHELF = 10
const REBIRTH = 8
/** Nobody climbs in a dead straight line without stopping. */
const DAWDLE = 1.5
/** How many climbs in a row before training again: each goes all the way from Stage 1. */
const CLIMBS = 1

/** What the bubbles add on average: two in three popped, one every few seconds. */
const weight = BUBBLES.reduce((sum, b) => sum + b.weight, 0)
const gap = (BUBBLE_EVERY[0] + BUBBLE_EVERY[1]) / 2 + 1
const BUBBLE_BOOST = 1 + BUBBLES.reduce((sum, b) => sum + (b.weight / weight) * (b.mult - 1) * Math.min(1, b.seconds / gap), 0) * (2 / 3)

/** The shop's things for good, cheapest first. */
const LASTING = Object.keys(PRODUCTS)
  .filter((sku) => PRODUCTS[sku].grant.pass && sku !== 'auto_bubbles')
  .sort((a, b) => PRODUCTS[a].wins - PRODUCTS[b].wins)

const p = createProfile('sim', 'Sim')
let t = 0
let best = -1
const seen = []
const clock = (s) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const mark = (what) => seen.push(`${clock(t)}  level ${String(p.level).padStart(3)}  ${what}`)

const steps = (seconds, mult) => {
  for (let left = seconds; left > 0; left -= STEP_INTERVAL) addXp(p, stepXp(p, 0) * mult)
  t += seconds
}
/** The highest stage this level is recommended for, or better. */
const reach = () => STAGES.findLastIndex((s) => p.level >= s.level)
/** Standing about until a beam goes out, or a wall or a block comes round. */
const waits = ({ bands = [] }) =>
  bands.reduce((sum, b) => sum + (b.beams?.length ?? 0) * b.pulse * 0.4 + (b.slides ?? 0) * b.sway * 0.25 + (b.blink ?? 0) * 0.5 * (b.rows?.length ?? 0) || sum, 0)
/** Up to the top of stage `index`, from the lobby: through all the others. */
const climb = (index) => {
  for (let i = 0; i <= index; i += 1) {
    const s = STAGES[i]
    steps(((s.y1 - s.y0) / (walkSpeedOf(p) * CLIMB_RATIO) + (s.z0 - s.z1) / walkSpeedOf(p)) * DAWDLE + waits(s), climbXp(i))
  }
}

while (t < HOURS * 3600) {
  const top = reach()
  if (top >= 0) {
    for (let i = 0; i < CLIMBS; i += 1) {
      climb(top)
      applyWin(p, top, 0)
      t += WIN_BACK
    }
    if (top > best) {
      best = top
      mark(`beats Stage ${top + 1} (+${formatNumber(STAGES[top].wins)} Wins)`)
    }
  }
  const next = BODIES.toSorted((a, b) => a.xp - b.xp).findLast((b) => b.price <= p.wins && b.xp > BODIES.find((o) => o.id === p.body).xp)
  if (next) {
    unlockBody(p, next.id)
    t += TO_SHELF
    mark(`unlocks ${next.name}`)
  }
  // Then whatever lasts, cheapest first. (Bubbles are popped by hand here.)
  for (const sku of LASTING) {
    if (!buyProduct(p, sku, 0).ok) continue
    t += TO_SHELF
    mark(`buys ${PRODUCTS[sku].name}`)
  }
  if (canRebirth(p)) {
    const { rebirths, treadmill } = applyRebirth(p)
    t += REBIRTH
    mark(`rebirth ${rebirths}${treadmill ? `, x${treadmill} treadmill` : ''}`)
  }
  const pad = TREADMILLS.findLast((_, i) => isTreadmillOpen(p, i))
  const goal = Math.min(rebirthLevel(p.rebirths), STAGES[reach() + 1]?.level ?? Infinity)
  t += TO_PAD
  // At most five minutes at a stretch, then a climb for a change.
  for (let s = 0; s < 300 && p.level < goal; s += 6) steps(6, pad.mult * BUBBLE_BOOST)
}

console.log(seen.join('\n'))
console.log(`\nAfter ${HOURS} h: level ${p.level}, ${p.rebirths} rebirths, ${p.bodies.length} of ${BODIES.length} bodies, ${formatNumber(p.wins)} Wins (${formatNumber(p.stats.totalWins)} in all).`)
