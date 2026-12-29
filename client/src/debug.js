import { SECTIONS, STAGES } from '@shared/world'

import { playEmote } from './game/emotes'
import { goHome, placePlayer, runtime } from './game/runtime'
import { actions, send } from './net/actions'
import { handleServerEvent } from './net/events'
import { remotePlayers, removeRemotePlayer, upsertRemotePlayer } from './net/remotePlayers'
import { useGame } from './store/game'
import { useQuality } from './store/quality'

/**
 * `?debug` in the URL exposes game internals on `window.__pp` for the automated
 * perf/screenshot checks and console poking. Off by default; changes nothing else.
 */
export function installDebugHooks() {
  if (typeof window === 'undefined') return
  if (!new URLSearchParams(window.location.search).has('debug')) return
  window.__pp = {
    runtime,
    goHome,
    placePlayer,
    playEmote,
    world: { SECTIONS, STAGES },
    useGame,
    useQuality,
    actions,
    send,
    handleServerEvent,
    remotePlayers,
    upsertRemotePlayer,
    removeRemotePlayer,
  }
}
