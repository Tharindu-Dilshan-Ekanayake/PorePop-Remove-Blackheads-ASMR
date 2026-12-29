import { legsOf } from '@shared/logic'

import { getGame } from '../store/game'

/**
 * What the game says when you fall: first what went wrong (moments.js), then, flat on the
 * floor, a joke about it. Lines stay short: they're one line on a phone held upright.
 */
const JOKES = {
  slip: [(legs) => `${legs} legs and still slipped!`, 'Who put butter on this wall?', 'Gravity 1, You 0!', 'Legs: many. Grip: no.', 'The floor missed you!'],
  glass: ['Red glass = banana peel!', (legs) => `${legs} legs doing the splits!`, 'Somebody just polished that!'],
  zap: ['Crispy centipede!', 'Lasers don’t like hugs!', 'You smell like toast!'],
  burn: [(legs) => `Hot hot hot! ${legs} burnt toes!`, 'The floor really IS lava!', 'Don’t touch the glowing floor!'],
}
/** Said when you hit the floor. */
const THUDS = ['SPLAT!', 'BONK!', 'OOF!', 'FLOP!', 'OUCH!']

const told = { slip: 0, glass: 0, zap: 0, burn: 0 }
let thuds = 0

/** The next joke about `kind`: all of them once before any comes again. */
export function joke(kind) {
  const line = JOKES[kind][told[kind]++ % JOKES[kind].length]
  return typeof line === 'function' ? line(legsOf(getGame().profile)) : line
}

/** What there is to say about how your race went: `mine` is your line of it, `there` how many made it. */
export function raceLine({ time, place }, there) {
  if (!time) return 'Too slow! A snail waved at you!'
  if (place === 1) return 'Fastest legs in the room!'
  if (place === there) return 'Did your legs take turns?'
  return 'So close! Tie your shoes next time!'
}

export const thud = () => THUDS[thuds++ % THUDS.length]
