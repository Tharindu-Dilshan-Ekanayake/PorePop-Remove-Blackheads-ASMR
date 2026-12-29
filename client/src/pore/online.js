import { create } from 'zustand'

import { GAME_SLUG, joinToken, playerIdFor } from '../bloxity/identity'
import { getSDK, safeCall } from '../bloxity/sdk'
import { useSpa } from './store'

/** The leaderboards (server/src/spaBoards.js). The game never waits for them. */
export const useBoards = create(() => ({ state: 'idle', boards: null }))

let base
/** The server: a published game's own, or one running on this computer. Null: none. */
async function server() {
  if (base !== undefined) return base
  const { hostname, protocol, search } = window.location
  if (new URLSearchParams(search).has('offline')) return (base = null)
  const game = import.meta.env.VITE_LEGION_GAME_ID
  if (import.meta.env.VITE_SERVER_URL) base = import.meta.env.VITE_SERVER_URL
  // As .github/workflows/deploy.yml says: <game>.host for the main branch, <game>.dev.host for dev.
  else if (game) base = `https://${game}${hostname.includes('.dev.') ? '.dev' : ''}.host.bloxity.io`
  else base = /^(localhost|127\.|192\.168\.|10\.)/.test(hostname) ? `${protocol}//${hostname}:2567` : null
  return base
}

/**
 * A game nobody plays has no server running, and a plain request may not start one: asking
 * Bloxity's matchmaker for a place does (it answers once the server is up, within about 45 s).
 * Once a visit is enough.
 */
let woken = false
async function wake() {
  const net = getSDK()?.net
  const game = import.meta.env.VITE_LEGION_GAME_ID
  if (woken || !game || !net?.resolveEndpoint) return false
  woken = true
  await net.resolveEndpoint(game)
  return true
}

let sent = ''
/** Sends the scores if they changed (or `look`: always), and takes in the boards. */
export async function syncBoards(look) {
  const { life, rush } = useSpa.getState()
  const score = { pores: life.pores, stars: life.stars, rush: rush?.phase === 'over' ? rush.score : 0 }
  const key = JSON.stringify(score)
  if (!look && key === sent) return
  const url = await server()
  if (!url) return useBoards.setState({ state: 'off' })
  if (!useBoards.getState().boards) useBoards.setState({ state: 'busy' })
  try {
    const sdk = getSDK()
    const user = safeCall(sdk?.auth?.getUser?.bind(sdk?.auth)) || null
    const send = async () => {
      const res = await fetch(`${url}/api/spa/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: playerIdFor(user, null), token: joinToken(), gameSlug: GAME_SLUG, score }),
        signal: AbortSignal.timeout(6000),
      })
      if (!res.ok) throw new Error(String(res.status))
      return res
    }
    const res = await send().catch(async (err) => {
      if (await wake()) return send()
      throw err
    })
    useBoards.setState({ state: 'on', boards: (await res.json()).boards })
    sent = key
  } catch {
    // No server: the player's own records are still there to see.
    if (!useBoards.getState().boards) useBoards.setState({ state: 'off' })
  }
}
