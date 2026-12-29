import { climbSpeedOf, gripOf, isTreadmillOpen, walkSpeedOf } from '@shared/logic'
import { progressAt } from '@shared/race'
import { inLobby, sectionAt, standAt, TREADMILL_COUNT, treadmillAt } from '@shared/world'

import { remotePlayers } from '../net/remotePlayers'
import { getGame, useGame } from '../store/game'
import { hearWind } from './footsteps'
import { runtime } from './runtime'

const TICK_MS = 100

/** What the profile lets you do, worked out once per change rather than every frame. */
function syncProfile(profile) {
  const { can } = runtime.player
  // In a race everyone is alike.
  const { race } = getGame()
  const even = race?.running ? race.can : null
  can.walk = even?.walk ?? walkSpeedOf(profile)
  can.climb = even?.climb ?? climbSpeedOf(profile)
  can.grip = even?.grip ?? gripOf(profile)
  const open = Array.from({ length: TREADMILL_COUNT }, (_, i) => isTreadmillOpen(profile, i))
  if (open.some((o, i) => o !== getGame().openPads[i])) getGame().setOpenPads(open)
}

/** You against the others, by how far up everyone is. */
function placeIn({ racers, me }) {
  const { y, z } = runtime.player.position
  const mine = progressAt(y, z)
  let place = 1
  for (const { id, time, out } of racers) {
    if (id === me || out) continue
    const other = remotePlayers.get(id)?.position
    if (time || (other && !inLobby(other.z) && progressAt(other.y, other.z) > mine)) place += 1
  }
  return place
}

/**
 * The 10 Hz bridge between the frame-rate world and the UI: which stand, treadmill and
 * stage you're at, and how much Grip is left. This - not the render loop - is what
 * writes them into the store, and only when something actually changed.
 *
 * @returns {() => void} stop
 */
export function startGameTicker() {
  syncProfile(getGame().profile)
  const unsubscribe = useGame.subscribe((state, prev) => {
    if (state.profile !== prev.profile || state.race !== prev.race || state.knobs !== prev.knobs) syncProfile(state.profile)
  })

  const tick = () => {
    const game = getGame()
    const { player } = runtime
    const { x, z } = player.position
    const lobby = inLobby(z)
    const { zone } = game
    const section = lobby ? -1 : sectionAt(z)
    const stand = lobby ? standAt(x, z) : -1
    const near = lobby && player.pad < 0 ? treadmillAt(x, z, 1) : -1
    if (zone.section !== section || zone.stand !== stand || zone.pad !== player.pad || zone.padNear !== near) {
      game.setZone({ section, stand, pad: player.pad, padNear: near })
    }

    if (game.race?.running) {
      const place = placeIn(game.race)
      if (place !== game.racePlace) game.setRacePlace(place)
    }

    hearWind()

    // The Grip bar: while you climb, and until it's full again.
    const { mover, can } = player
    const grip = mover.mode === 'climb' || (mover.grip < can.grip - 0.5 && !lobby) ? Math.max(0, Math.round(mover.grip)) : -1
    if (grip !== game.grip) game.setGrip(grip)
  }

  const id = setInterval(tick, TICK_MS)
  return () => {
    clearInterval(id)
    unsubscribe()
  }
}
