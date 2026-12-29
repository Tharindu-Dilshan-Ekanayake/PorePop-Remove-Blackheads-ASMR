import { emoteById } from '@shared/emotes'

import { sfx } from '../audio/sfx'
import { setEmote } from './critter/creatures'
import { runtime } from './runtime'

/**
 * Your emotes. The room hears of them with your position (net/connection.js), and everyone
 * sees the same: the pose, and what it says in a bubble (remote/nameplates.js).
 */

/**
 * Plays emote `id` from the start. `still` ends it as soon as you move, for `ms` if given; the
 * centipede's own idea if it's `quiet`.
 */
export function playEmote(id, { ms, still, quiet = false } = {}) {
  const emote = emoteById(id)
  const { player, creature } = runtime
  if (!emote || (player.frozen && !quiet)) return
  player.emoteUntil = performance.now() + (ms ?? emote.seconds * 1000)
  player.emoteStill = still ?? emote.still ?? false
  setEmote(creature, id)
  if (!quiet) sfx.emote(id)
}

export function stopEmote() {
  setEmote(runtime.creature, '')
}

/** Once a frame: over, or cut short. A fall always does, and so does climbing on: you have to see where. */
export function keepEmote(now, moving, climbing, falling) {
  const { player, creature } = runtime
  if (!creature.emote) return
  if (now > player.emoteUntil || falling || (moving && (climbing || player.emoteStill))) stopEmote()
}
