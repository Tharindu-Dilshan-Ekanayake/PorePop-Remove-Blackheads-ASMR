import { schema, t } from '@colyseus/schema'

/**
 * Synced state, kept deliberately small: only what other players need to draw you.
 * Everything private (XP, passes, boosts...) goes to its owner alone as
 * 'profile' messages, never through the shared state.
 */
export const PlayerState = schema(
  {
    name: t.string(),
    /** Their verified Boxity account id ('' for guests), so chat can be matched to them. */
    uid: t.string(),
    x: t.float32(),
    y: t.float32(),
    z: t.float32(),
    /** Heading on the surface they're on, and which way that surface faces (shared/mover.js). */
    rotY: t.float32(),
    surf: t.uint8(),
    /** 'idle' | 'walk' | 'run' (on a treadmill) | 'jump' | 'climb' */
    anim: t.string(),
    /** The emote they're doing (shared/emotes.js), '' for none. */
    emote: t.string(),
    /** What their Bloxity avatar wears, as JSON `{ equipped, proportions }` ('' = base). */
    look: t.string(),
    /** The body worn (balance BODIES), and how many legs it has. */
    body: t.string(),
    legs: t.uint16(),
    /** The funny hat worn (balance HATS), '' for none. */
    hat: t.string(),
    wins: t.float64(),
    rebirths: t.uint16(),
    level: t.uint16(),
  },
  'PlayerState',
)

export const GameState = schema(
  {
    /** sessionId -> player */
    players: t.map(PlayerState),
    /** Short code for private lobbies ('' for public ones). */
    code: t.string(),
    isPrivate: t.boolean(),
  },
  'GameState',
)
