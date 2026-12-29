/**
 * What a Boxity event may change in this game: its knobs, each with a range that always works.
 * Boxity plans the events and picks the values; the game only applies them and never knows
 * which event is on. The server declares this list and follows the live values
 * (server/src/events.js), then passes them on to every client.
 *
 * Keys are permanent. Everything Boxity could pick must work: test a knob at both ends.
 */
export const KNOBS = [
  {
    key: 'winsMultiplier',
    kind: 'multiplier',
    group: 'reward',
    role: 'coins',
    label: 'Wins',
    describe: "Multiplies every Win a player earns: at the top of a stage, in races, from quests, daily rewards and gifts. Wins are the game's money.",
    min: 1,
    max: 3,
    step: 0.5,
    default: 1,
    tags: ['generous', 'any', 'weekend'],
    visible: true,
  },
  {
    key: 'xpMultiplier',
    kind: 'multiplier',
    group: 'reward',
    role: 'xp',
    label: 'XP',
    describe: 'Multiplies the XP of every step, on treadmills and on the walls, so centipedes grow legs faster.',
    min: 1,
    max: 3,
    step: 0.5,
    default: 1,
    tags: ['generous', 'any', 'weekend'],
    visible: true,
  },
  {
    key: 'gripBoost',
    kind: 'number',
    group: 'rules',
    label: 'Sticky Legs',
    describe: 'How much longer a centipede can hold on to a wall before it slips. 1 is normal; higher makes every climb easier.',
    min: 1,
    max: 1.5,
    step: 0.1,
    default: 1,
    tags: ['easier', 'cozy', 'any'],
    visible: true,
  },
  {
    key: 'bubbleRush',
    kind: 'number',
    group: 'spawn',
    label: 'Bubble Rush',
    describe: 'How often a bubble to pop (a short XP boost) floats by while running on a treadmill. 1 is normal, 3 is three times as often.',
    min: 1,
    max: 3,
    step: 0.5,
    default: 1,
    tags: ['generous', 'chaotic', 'festive', 'any'],
    visible: true,
  },
  {
    key: 'skyColor',
    kind: 'color',
    group: 'look',
    role: 'skyColor',
    label: 'Sky',
    describe: 'The colour of the sky overhead, behind white clouds.',
    default: '#19b9f2',
    tags: ['any'],
    visible: false,
  },
  {
    key: 'fogColor',
    kind: 'color',
    group: 'look',
    role: 'fogColor',
    label: 'Haze',
    describe: 'The colour of the horizon, and of the haze that far walls fade into.',
    default: '#b8f4f4',
    tags: ['any'],
    visible: false,
  },
  {
    key: 'fogDensity',
    kind: 'number',
    group: 'look',
    role: 'fogDensity',
    label: 'Haze thickness',
    describe: 'How thick the haze is. 0 is a clear day; at 1 far walls disappear in it, near ones never do.',
    min: 0,
    max: 1,
    step: 0.1,
    default: 0,
    tags: ['spooky', 'cozy', 'halloween', 'winter', 'autumn'],
    visible: false,
  },
]

const byKey = new Map(KNOBS.map((k) => [k.key, k]))

/** `value` as knob `k` can take it: in range and of the right kind, else its default. */
function fit(k, value) {
  if (k.kind === 'color') return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : k.default
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(k.max, Math.max(k.min, value)) : k.default
}

const values = Object.fromEntries(KNOBS.map((k) => [k.key, k.default]))

/** Takes over `next` (`{ key: value }`); whatever is missing or makes no sense goes back to normal. */
export function setKnobs(next) {
  for (const k of KNOBS) values[k.key] = fit(k, next && Object.hasOwn(next, k.key) ? next[k.key] : undefined)
}

/** The live value of knob `key`. */
export const knob = (key) => values[key] ?? byKey.get(key)?.default

/** A copy of all of them. */
export const knobValues = () => ({ ...values })

/** What `base` of a reward earned in play ('wins', 'xp') comes to now. Never for things bought. */
export const earned = (field, base) => Math.max(base, Math.round(base * knob(`${field}Multiplier`)))
