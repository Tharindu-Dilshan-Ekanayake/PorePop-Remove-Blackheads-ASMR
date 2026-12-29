import { Vector3 } from 'three'

import { HAT_IDS } from '@shared/balance'
import { emoteId } from '@shared/emotes'

import { createCreature, creatures, setBody } from '../game/critter/creatures'
import { TREADMILL_LAY } from '../game/runtime'

/**
 * Other players, as the network last described them. Network callbacks write here;
 * the renderer reads it each frame and interpolates between snapshots, drawing
 * everyone ~110 ms in the past so 10 Hz updates still move smoothly.
 */

/** sessionId -> remote player */
export const remotePlayers = new Map()

const MAX_SNAPSHOTS = 24

const listeners = new Set()
/** Calls `fn` when someone joins, leaves or changes their outfit; returns the undo. */
export function onRemotePlayersChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
/** Who is here and what they wear, as a new list whenever that changes. */
let list = []
export const roster = () => list
function changed() {
  list = [...remotePlayers.values()].map((r) => ({ player: r, look: r.look, hat: r.hat, key: r.sessionId }))
  for (const fn of listeners) fn()
}

export function upsertRemotePlayer(sessionId, state) {
  let r = remotePlayers.get(sessionId)
  let news = false
  if (!r) {
    r = {
      sessionId,
      name: '',
      /** Their verified Bloxity user id ('' for guests): matches Bloxity chat to them. */
      uid: '',
      snaps: [],
      position: new Vector3(state.x, state.y, state.z),
      /** The surface they're on and their heading along it (shared/mover.js). */
      n: 0,
      yaw: state.rotY,
      speed: 0,
      anim: 'idle',
      emote: '',
      running: false,
      inAir: false,
      layOnPad: { ...TREADMILL_LAY, soft: true },
      /** Their avatar's outfit, parsed from `look`; `lookKey` is the raw string. */
      look: null,
      lookKey: '',
      /** The funny hat they wear ('' = none). */
      hat: '',
      creature: createCreature(),
    }
    creatures.add(r.creature)
    remotePlayers.set(sessionId, r)
    news = true
  }
  r.name = state.name
  r.uid = state.uid || ''
  r.anim = state.anim
  r.emote = emoteId(state.emote)
  r.creature.segments = Math.max(1, Math.round((state.legs || 4) / 2))
  if (state.body && r.creature.body !== state.body) setBody(r.creature, state.body)
  if (state.look !== r.lookKey) {
    r.lookKey = state.look
    try {
      r.look = state.look ? JSON.parse(state.look) : null
    } catch {
      r.look = null
    }
    news = true
  }
  const hat = HAT_IDS.includes(state.hat) ? state.hat : ''
  if (hat !== r.hat) {
    r.hat = hat
    news = true
  }
  const last = r.snaps[r.snaps.length - 1]
  if (!last || last.x !== state.x || last.y !== state.y || last.z !== state.z || last.r !== state.rotY || last.n !== state.surf) {
    r.snaps.push({ t: performance.now(), x: state.x, y: state.y, z: state.z, r: state.rotY, n: Math.min(5, state.surf || 0) })
    if (r.snaps.length > MAX_SNAPSHOTS) r.snaps.shift()
  }
  if (news) changed()
}

export function removeRemotePlayer(sessionId) {
  const r = remotePlayers.get(sessionId)
  if (!r) return
  creatures.delete(r.creature)
  remotePlayers.delete(sessionId)
  changed()
}

export function clearRemotePlayers() {
  for (const id of [...remotePlayers.keys()]) removeRemotePlayer(id)
}
