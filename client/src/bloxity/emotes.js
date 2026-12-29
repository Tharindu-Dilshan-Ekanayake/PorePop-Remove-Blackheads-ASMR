import { emoteById } from '@shared/emotes'

import { playEmote } from '../game/emotes'
import { apiUrl } from './env'

/**
 * Emotes picked in Boxity's own menu. Boxity sends the id of one of its human emotes; a
 * centipede has no arms or hips for those, so each plays the emote of ours that says the same.
 * The names come from Boxity's list, fetched once after the game is up. Ids it doesn't know
 * are ignored; with no list at all, any emote is a dance.
 */

/** Ours for a Boxity emote whose name has one of these words. The first that fits. */
const SAME = [
  ['roll', /flip|worm|twist|sprinkler|spin|roll|cartwheel/],
  ['toot', /noodle|jelly|fart|toot/],
  ['sleep', /yawn|stretch|think|sleep|nap|sit/],
  ['cry', /nope|facepalm|shrug|cry|sad/],
  ['angry', /headbang|mic|brush|angry|rage|stomp/],
  ['laugh', /clap|cheer|victory|thumb|hype|yes|flex|laugh|lol/],
  ['hi', /wave|kiss|salute|point|finger|hello|hi\b|bow/],
]

/** Which of our emotes says what a Boxity emote called `name` does. */
export const emoteFor = (name) => SAME.find(([, words]) => words.test(String(name).toLowerCase()))?.[0] ?? 'dance'

/** Boxity emote id -> our emote id, or null until the list is in. */
let known = null
let loading = null

/** Fetches Boxity's emote list, once. Never throws; a failure is tried again at the next emote. */
export function loadEmotes() {
  loading ??= fetch(`${apiUrl()}/v1/avatar/emotes`, { signal: AbortSignal.timeout(8000) })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
    .then((body) => {
      const list = Array.isArray(body?.emotes) ? body.emotes : []
      if (list.length) known = new Map(list.map((e) => [String(e.id), emoteFor(e.name ?? e.id)]))
    })
    .catch((err) => {
      console.warn('[bloxity] emote list unavailable', err?.message || err)
      loading = null
    })
  return loading
}

/** Boxity's menu asked for emote `id`. */
export function playBoxityEmote(id) {
  if (typeof id !== 'string' || !id) return
  if (!known) loadEmotes()
  const ours = known ? known.get(id) : 'dance'
  if (ours && emoteById(ours)) playEmote(ours)
}
