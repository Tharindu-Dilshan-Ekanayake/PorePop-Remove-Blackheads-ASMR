/**
 * Every number in the game, in one place. The server and the client import the same
 * file, so what the HUD shows is what the server pays.
 *
 * The loop: every step gives XP -> levels give legs and Grip -> Grip decides how high
 * you can climb -> WIN pads at the top of each stage pay Wins -> Wins unlock bodies
 * (more XP a step) -> rebirth for a permanent XP boost and better treadmills.
 */

import { STAGES } from './world.js'

export const DAY_MS = 24 * 60 * 60 * 1000
/** The UTC day `now` falls on. */
export const dayNumber = (now) => Math.floor(now / DAY_MS)

// --- Levels -----------------------------------------------------------------------

export const MAX_LEVEL = 200

/**
 * XP from each level to the next. The first ten go by in a flash; then each takes a good deal
 * more than the last, less and less so. This curve is what sets the pace of the whole game:
 * a tireless player is at the top of Stage 10 in about an hour and a half and of Stage 20
 * in about twelve (scripts/balance-sim.mjs).
 */
const XP_TABLE = [40, 200, 403, 657, 746, 847, 962, 1091, 1239, 1406]
const XP_GROWTH = { least: 1.038, extra: 0.8, fades: 14 }
for (let level = XP_TABLE.length; level < MAX_LEVEL; level += 1) {
  XP_TABLE.push(Math.round(XP_TABLE[level - 1] * (XP_GROWTH.least + XP_GROWTH.extra * Math.exp((10 - level) / XP_GROWTH.fades))))
}
export const xpForLevel = (level) => XP_TABLE[Math.min(MAX_LEVEL, Math.max(1, level)) - 1]

/** Levels pay two legs each: level 1 has 4. */
export const LEGS_PER_LEVEL = 2
export const legsForLevel = (level) => LEGS_PER_LEVEL * level + 2

const GRIP_TABLE = [
  31, 37, 43, 49, 55, 61, 67, 73, 79, 85, 91, 97, 103, 108, 114, 120, 126, 132, 138, 148, 157, 167, 176, 186, 195,
]
/** Grip at `level`: how long you hold on to a wall. */
export const gripForLevel = (level) =>
  level <= GRIP_TABLE.length ? GRIP_TABLE[Math.max(1, level) - 1] : GRIP_TABLE[GRIP_TABLE.length - 1] + 10 * (level - GRIP_TABLE.length)

/** Metres a second on the ground and up a wall: more legs, more speed, up to a cap. */
export const walkSpeedForLevel = (level) => Math.min(17, 11 + 0.25 * (level - 1))
export const CLIMB_RATIO = 0.7
/** Fastest anyone can go (top level, fastest body): what the server checks moves against. */
export const MAX_WALK_SPEED = 17 * 1.15

// --- XP ---------------------------------------------------------------------------

/** Seconds between two XP payouts while your legs are moving. */
export const STEP_INTERVAL = 0.6
/** XP each pair of legs earns a step, before the body's bonus. */
export const STEP_XP = 4
/**
 * Every stage up the climb, steps pay this much more again: x1 on Stage 1, x1.4 on Stage 2...
 * Each climb starts at the bottom, so the long ones have to be worth the time they take.
 */
export const CLIMB_XP = 0.4
export const climbXp = (section) => 1 + CLIMB_XP * Math.max(0, section)
/** Pottering round the lobby pays this share of what a stage or a treadmill does. */
export const LOBBY_STEP_RATE = 1 / 3

// --- Rebirth ----------------------------------------------------------------------

export const rebirthMultiplier = (rebirths) => 1 + 0.5 * Math.max(0, rebirths)
/** Level needed for the next rebirth. */
export const rebirthLevel = (rebirths) => Math.min(MAX_LEVEL, 10 + 5 * Math.max(0, rebirths))

// --- Bodies -----------------------------------------------------------------------

/**
 * The bodies on the shelves, in order. `xp` is added to every pair of legs' step; `price`
 * is Wins. Premium ones stand apart and carry perks: extra `legs`, `grip` and `speed`
 * multipliers.
 */
export const BODIES = [
  { id: 'classic', name: 'Classic', price: 0, xp: 0, line: 'The trusty starter. Every legend begins here.', color: '#e8402a' },
  { id: 'sprout', name: 'Sprout', price: 5, xp: 1, line: 'Fresh from the garden, bumpy and proud.', color: '#4fc94a' },
  { id: 'buzz', name: 'Buzz', price: 12, xp: 2, line: 'Striped like a bee, busy like one too.', color: '#ffd61f' },
  { id: 'reef', name: 'Reef', price: 30, xp: 3, line: 'Coral spikes, straight from the sea.', color: '#ff7f9c' },
  { id: 'ironclad', name: 'Ironclad', price: 75, xp: 5, line: 'Bolted armour plates on every segment.', color: '#8fa3b8' },
  { id: 'toxin', name: 'Toxin', price: 180, xp: 8, line: 'Purple, spotted, and best not touched.', color: '#8edb2a' },
  { id: 'magma', name: 'Magma', price: 650, xp: 12, line: 'Cooled rock shell over a molten core.', color: '#ff6a2a' },
  { id: 'glacier', name: 'Glacier', price: 2200, xp: 18, line: 'Frozen solid, crystals and all.', color: '#7fd4ff' },
  { id: 'stormfin', name: 'Stormfin', price: 20000, xp: 27, line: 'Rides the thunderclouds on a golden fin.', color: '#f2d02a' },
  { id: 'nightshade', name: 'Nightshade', price: 90000, xp: 40, line: 'Hunts after dark with violet blades.', color: '#a03cff' },
  { id: 'sovereign', name: 'Sovereign', price: 600000, xp: 60, line: 'Gold-crowned royalty of the crawl.', color: '#ffcf3a' },
  { id: 'nebula', name: 'Nebula', price: 20000000, xp: 90, line: 'Woven from starlight and deep space.', color: '#ff5fe0' },
  { id: 'hornet', name: 'Hornet', premium: true, tag: 'BEST', price: 5000, xp: 15, legs: 4, grip: 1.25, speed: 1.1, line: 'Fast, sharp and always angry.', color: '#ffe01f' },
  { id: 'leviathan', name: 'Leviathan', premium: true, tag: 'EPIC', price: 150000, xp: 35, legs: 6, grip: 1.5, speed: 1.12, line: 'Something huge from the deep.', color: '#22c8e8' },
  { id: 'voidling', name: 'Voidling', premium: true, tag: 'LIMITED', price: 5000000, xp: 75, legs: 10, grip: 2, speed: 1.15, line: 'It came out of the dark.', color: '#d63cff' },
]
export const BODY_INDEX = Object.fromEntries(BODIES.map((b, i) => [b.id, i]))
export const bodyById = (id) => BODIES[BODY_INDEX[id] ?? 0]

/**
 * Funny hats, worn on top of whatever is on your head. Only for show, so the last ones are
 * for showing off. How they look is in client/src/game/critter/hats.js.
 */
export const HATS = [
  { id: 'banana', name: 'Banana', price: 25, line: 'Slippery on top as well now.' },
  { id: 'roll', name: 'Toilet Roll', price: 60, line: 'For very long climbs.' },
  { id: 'plunger', name: 'Plunger', price: 150, line: 'It just got stuck there.' },
  { id: 'duck', name: 'Rubber Duck', price: 500, line: 'Quack. The boss of the bath.' },
  { id: 'chicken', name: 'Chicken', price: 2500, line: 'It thinks you are its egg.' },
  { id: 'cone', name: 'Traffic Cone', price: 15000, line: 'Careful: many legs at work.' },
  { id: 'burger', name: 'Burger', price: 100000, line: 'Nobody touch my lunch!' },
  { id: 'toilet', name: 'Golden Toilet', price: 1000000, line: 'The real throne.' },
]
export const HAT_IDS = HATS.map((h) => h.id)

// --- Treadmills -------------------------------------------------------------------

/** Along the lobby's east wall, north to south. Opened by rebirths, or bought with Wins. */
export const TREADMILLS = [
  { mult: 1, rebirths: 0 },
  { mult: 2, rebirths: 1 },
  { mult: 3, rebirths: 3 },
  { mult: 6, rebirths: 6 },
  { mult: 10, pass: 'pad10', sku: 'pad_x10' },
  { mult: 25, pass: 'pad25', sku: 'pad_x25' },
  { mult: 50, pass: 'pad50', sku: 'pad_x50', tag: 'PRISM' },
  { mult: 100, pass: 'pad100', sku: 'pad_x100', tag: 'GLITCH' },
]

/**
 * Bubbles float by while you run on a treadmill; popping one multiplies your XP for a
 * few seconds. `weight` is how often each kind comes up.
 */
export const BUBBLES = [
  { id: 'green', mult: 1.3, seconds: 10, weight: 60 },
  { id: 'blue', mult: 1.5, seconds: 10, weight: 30 },
  { id: 'rainbow', mult: 20, seconds: 2.4, weight: 10 },
]
/** A new bubble this many seconds after the last (at least, at most), up for BUBBLE_LIFE. */
export const BUBBLE_EVERY = [4, 7]
export const BUBBLE_LIFE = 5

// --- Rewards ----------------------------------------------------------------------

/*
 * Wins given away are worth `climbs` of the best stage you've done, and never less than
 * `wins`: a present stays one however far you've got (logic.js winsOf).
 */

/** Seven days in a row; missing one starts again from day 1. */
export const DAILY_REWARDS = [
  { wins: 50, climbs: 1, levels: 2 },
  { wins: 100, climbs: 2, levels: 5, tag: 'HUGE!' },
  { wins: 250, climbs: 3, levels: 6 },
  { wins: 500, climbs: 4, levels: 8 },
  { wins: 1000, climbs: 5, levels: 10 },
  { wins: 2500, climbs: 7, levels: 12 },
  { wins: 5000, climbs: 12, levels: 20, tag: 'JACKPOT!' },
]

/** The FREE! gift: one more every few minutes played this visit. */
export const PLAYTIME_REWARDS = [
  { minutes: 1, icon: 'trophy', grant: { wins: 5, climbs: 0.5 } },
  { minutes: 3, label: '+1 Level', icon: 'legs', grant: { levels: 1 } },
  { minutes: 6, label: 'x2 XP 3 min', icon: 'bolt', grant: { boost: 'xp', ms: 3 * 60 * 1000 } },
  { minutes: 10, icon: 'trophy', grant: { wins: 25, climbs: 1 } },
  { minutes: 15, label: '+2 Levels', icon: 'legs', grant: { levels: 2 } },
  { minutes: 25, icon: 'trophy', grant: { wins: 100, climbs: 2 } },
  { minutes: 40, label: '+3 Levels', icon: 'legs', grant: { levels: 3 } },
  { minutes: 60, icon: 'trophy', grant: { wins: 500, climbs: 5 } },
]

/**
 * Your legs keep training while you're away: `share` of what your best treadmill would have
 * paid, for up to `most` ms, once you've been gone for `least`.
 */
export const AWAY = { least: 10 * 60 * 1000, most: 8 * 60 * 60 * 1000, share: 0.1 }

// --- For sale ---------------------------------------------------------------------

/**
 * What the shop, the offers and the locked treadmills sell, by sku. All of it for Wins:
 * nothing in the game costs anything else. `wins` is the price; levels have none, as theirs
 * grows with your own (`priceOf`).
 *
 * Everything starts dearer than a first body, so the guide's Wins can't go on anything else.
 */
export const PRODUCTS = {
  train_x2: { name: 'x2 Train', blurb: 'Double XP from every step, forever', icon: 'bolt', wins: 150, grant: { pass: 'trainX2' } },
  wins_x2: { name: 'x2 Wins', blurb: 'Double Wins from every WIN pad, forever', icon: 'trophy', wins: 1200, grant: { pass: 'winsX2' } },
  auto_bubbles: { name: 'Auto Bubbles', blurb: 'Pops every bubble, even AFK!', icon: 'bubble', wins: 250, grant: { pass: 'autoBubbles' } },
  starter_pack: { name: 'Starter Pack', blurb: '+10 Levels and x2 XP for 30 min, once', icon: 'gift', wins: 40, grant: { pass: 'starter', levels: 10, boost: 'xp', ms: 30 * 60 * 1000 } },
  level_1: { name: '+1 Level', blurb: 'Two more legs, right now', icon: 'legs', grant: { levels: 1 } },
  level_4: { name: '+4 Levels', blurb: 'Eight more legs, right now', icon: 'legs', grant: { levels: 4 } },
  level_20: { name: '+20 Levels', blurb: 'Forty more legs, right now', icon: 'legs', grant: { levels: 20 } },
  pad_x10: { name: 'x10 Treadmill', blurb: 'Ten times the XP', icon: 'treadmill', wins: 12000, grant: { pass: 'pad10' } },
  pad_x25: { name: 'x25 Treadmill', blurb: 'Twenty-five times the XP', icon: 'treadmill', wins: 120000, grant: { pass: 'pad25' } },
  pad_x50: { name: 'x50 Prism', blurb: 'Fifty times the XP', icon: 'treadmill', wins: 1500000, grant: { pass: 'pad50' } },
  pad_x100: { name: 'x100 Glitch', blurb: 'A hundred times the XP', icon: 'treadmill', wins: 15000000, grant: { pass: 'pad100' } },
  ...Object.fromEntries(BODIES.filter((b) => b.premium).map((b) => [`body_${b.id}`, { name: b.name, blurb: b.line, icon: `body:${b.id}`, wins: b.price, grant: { body: b.id } }])),
  ...Object.fromEntries(HATS.map((h) => [`hat_${h.id}`, { name: h.name, blurb: h.line, icon: `hat:${h.id}`, wins: h.price, grant: { hat: h.id } }])),
}

/** What a climb pays at `level`: the Wins of the stages either side of it, evenly between. */
function winsAround(level) {
  let i = 1
  while (i < STAGES.length - 1 && level > STAGES[i].level) i += 1
  const [below, above] = [STAGES[i - 1], STAGES[i]]
  return below.wins * (above.wins / below.wins) ** ((level - below.level) / (above.level - below.level))
}

/**
 * Wins for one more level: six climbs of the stage you're ready for at the start, twenty-odd
 * at the top. About what the same level takes to train, so neither beats the other.
 */
export const levelPrice = (level) => Math.round(winsAround(level) * (6 + 0.15 * level))

/** What product `sku` costs somebody at `level`, in Wins. */
export function priceOf(sku, level) {
  const { wins, grant } = PRODUCTS[sku]
  if (wins) return wins
  let sum = 0
  for (let l = level; l < Math.min(MAX_LEVEL, level + grant.levels); l += 1) sum += levelPrice(l)
  return sum
}

/** Every permanent unlock a product can turn on. */
export const PASSES = [...new Set(Object.values(PRODUCTS).map((p) => p.grant.pass).filter(Boolean))]

/** Rewarded ads (Bloxity), in the shop. */
export const AD_REWARDS = {
  'xp-boost': { label: 'x2 XP 3 min', icon: 'bolt', grant: { boost: 'xp', ms: 3 * 60 * 1000 }, cooldownMs: 3 * 60 * 1000 },
  'wins-boost': { label: 'x2 Wins for 3 min', icon: 'trophy', grant: { boost: 'wins', ms: 3 * 60 * 1000 }, cooldownMs: 3 * 60 * 1000 },
}

// --- Tutorial ---------------------------------------------------------------------

/**
 * The guide for new players, once: train, climb the first wall, take the Wins, spend them
 * on a first new body - and that's the end of it. Shown one at a time, top of the screen.
 *
 * `event` is what completes each (session.js); `level` is the level it takes. Doing an
 * `ahead` one early skips the guide on to there: it never asks for what's been done.
 */
export const TUTORIAL = [
  { id: 'train', text: 'Keep training!', event: 'trained', level: 3 },
  { id: 'hop', text: 'Press Space to hop off!', touch: 'Tap JUMP to hop off!', event: 'hop' },
  { id: 'climb', text: 'Climb the wall!', event: 'top', ahead: true },
  { id: 'pad', text: 'Step on the WIN pad!', event: 'win', ahead: true },
  { id: 'body', text: 'Get a new body!', event: 'unlock', ahead: true },
]
