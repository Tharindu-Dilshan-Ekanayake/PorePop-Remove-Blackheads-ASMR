/**
 * Player intents. The UI never changes game state itself: it calls one of these, the
 * authority (the Colyseus room, or the offline stand-in) validates it, and the result
 * comes back as an updated profile or an event.
 */

let transport = null

/** Installs the active connection: `{ send(type, payload) }`. */
export function setTransport(next) {
  transport = next
}

export function send(type, payload) {
  if (!transport) return
  transport.send(type, payload)
}

export const actions = {
  /** Got on treadmill `index`; hopped off it. */
  run: (index) => send('run', { index }),
  hop: () => send('hop'),
  /** Pops the treadmill bubble `id`. */
  pop: (id) => send('pop', { id }),
  /** Unlocks (with Wins, at its stand) or puts on body `id`. */
  unlock: (id) => send('unlock', { id }),
  equip: (id) => send('equip', { id }),
  /** Puts on hat `id`; '' takes it off. */
  wear: (id) => send('wear', { id }),
  /** Buys `sku` (balance.js PRODUCTS) with Wins. */
  buy: (sku) => send('buy', { sku }),
  rebirth: () => send('rebirth'),
  claimDaily: () => send('claimDaily'),
  claimPlaytime: (index) => send('claimPlaytime', { index }),
  /** Collects today's quest `index`, or the bonus after the last. */
  claimQuest: (index) => send('claimQuest', { index }),
  /** Calls a race, or joins the one somebody called. */
  race: () => send('race'),
  /** A rewarded ad Bloxity says was watched; the server verifies the token. */
  adReward: (placement, rewardToken) => send('adReward', { placement, rewardToken }),
}
