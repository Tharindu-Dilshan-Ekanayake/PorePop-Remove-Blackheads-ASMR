/**
 * What a centipede can say without words. The client plays them (game/emotes.js, and how the
 * body moves in critter/poses.js); the server only passes the id on to the rest of the room.
 *
 * @type {{ id: string, name: string, line: string, seconds: number, still?: boolean }[]}
 *   `line` is said in a bubble over the head; one that is `still` ends as soon as you move.
 */
export const EMOTES = [
  { id: 'hi', name: 'HI!', line: 'HELLO!', seconds: 2.6 },
  { id: 'laugh', name: 'HAHA', line: 'HAHAHA!', seconds: 3 },
  { id: 'dance', name: 'DANCE', line: '♪ ♫ ♪', seconds: 4 },
  { id: 'roll', name: 'ROLL', line: 'WHEEE!', seconds: 3.3 },
  { id: 'cry', name: 'CRY', line: 'WAAAH!', seconds: 3.5 },
  { id: 'angry', name: 'GRRR', line: 'GRRRR!', seconds: 3 },
  { id: 'sleep', name: 'ZZZ', line: 'Zzz...', seconds: 20, still: true },
  { id: 'toot', name: 'TOOT', line: 'PFFFT!', seconds: 2.8 },
]

const byId = new Map(EMOTES.map((e) => [e.id, e]))

/** The emote called `id`, or undefined. */
export const emoteById = (id) => byId.get(id)

/** `id` if it's an emote, else '' (none): for what comes in over the network. */
export const emoteId = (id) => (byId.has(id) ? id : '')
