import { KNOBS, knobValues, setKnobs } from '../../shared/knobs.js'

/**
 * Boxity events. This server tells Boxity what an event may change here (the knobs in
 * shared/knobs.js) and then keeps asking which values are live. Boxity plans the events and
 * draws everything players see of them; the game only applies the values.
 *
 * Everything comes from the environment Boxity hosting injects. With any of it missing (a
 * laptop) nothing is sent and every knob stays at its default.
 */

const RETRY_MS = 30_000
/** Never ask more often than this. */
const LEAST_POLL_S = 15
const POLL_S = 60
const TIMEOUT_MS = 8000

let events = []
const listeners = new Set()

/** The events on right now, `[{ id, name, emoji, endsAt }]`: for display, never to pay by. */
export const liveEvents = () => events

/** What clients are told, on joining and on every change. */
export const knobNews = () => ({ knobs: knobValues(), events })

/** Calls `fn` after every change of the live values; returns the unsubscribe. */
export function onKnobsChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function apply(answer) {
  setKnobs(answer.knobs)
  events = Array.isArray(answer.events) ? answer.events : []
  for (const fn of listeners) {
    try {
      fn()
    } catch (err) {
      console.warn('[events] a listener failed', err)
    }
  }
}

/**
 * Declares the knobs, then follows the live values until stopped. `env`, `fetchImpl` and
 * `wait(fn, ms)` (which returns a cancel) are there for the tests.
 *
 * @returns {() => void} stop
 */
export function startEvents({ env = process.env, fetchImpl = fetch, wait = later } = {}) {
  const { BLOXITY_API_URL, BLOXITY_GAME_ID, BLOXITY_GAME_SLUG: gameSlug, BLOXITY_REPORT_TOKEN: token } = env
  if (!BLOXITY_API_URL || !BLOXITY_GAME_ID || !token) {
    console.log('[events] no Boxity hosting; every knob stays at its default')
    return () => {}
  }
  const base = `${BLOXITY_API_URL.replace(/\/+$/, '')}/v1/game-events/hosted/${encodeURIComponent(BLOXITY_GAME_ID)}`
  const activeUrl = `${base}/active${gameSlug ? `?gameSlug=${encodeURIComponent(gameSlug)}` : ''}`

  let stopped = false
  let cancel = () => {}
  let version = null

  const call = async (url, init = {}) => {
    const res = await fetchImpl(url, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    return { status: res.status, body: await res.json().catch(() => null) }
  }
  const next = (fn, ms) => {
    if (!stopped) cancel = wait(fn, ms)
  }
  /** Boxity doesn't take this token: asking again won't help. */
  const refused = (status) => {
    if (status !== 401 && status !== 403) return false
    console.warn(`[events] Boxity refused the report token (${status}); no events until the next deploy`)
    return true
  }

  const declare = async () => {
    try {
      const { status, body } = await call(`${base}/declare`, { method: 'POST', body: JSON.stringify({ ...(gameSlug && { gameSlug }), knobs: KNOBS }) })
      if (stopped || refused(status)) return
      if (status >= 200 && status < 300) {
        console.log(`[events] knobs declared: ${body?.active?.join(', ') || 'none active'}`)
        for (const { key, reason } of body?.rejected ?? []) console.warn(`[events] knob ${key} rejected: ${reason}`)
        return follow()
      }
      console.warn(`[events] declaring the knobs failed (${status})`)
    } catch (err) {
      console.warn('[events] declaring the knobs failed', err?.message || err)
    }
    next(declare, RETRY_MS)
  }

  const follow = async () => {
    let seconds = POLL_S
    try {
      const { status, body } = await call(activeUrl)
      if (stopped || refused(status)) return
      if (status >= 200 && status < 300 && body) {
        seconds = Math.max(LEAST_POLL_S, Number(body.pollSeconds) || POLL_S)
        if (body.version !== version) {
          version = body.version
          apply(body)
        }
      }
    } catch {
      // Unreachable or slow: the values stay as they are until it answers again.
    }
    next(follow, seconds * 1000)
  }

  declare()
  return () => {
    stopped = true
    cancel()
  }
}

function later(fn, ms) {
  const id = setTimeout(fn, ms)
  return () => clearTimeout(id)
}
