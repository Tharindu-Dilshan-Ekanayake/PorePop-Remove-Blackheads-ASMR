import { BUBBLES, PRODUCTS } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { knobValues, setKnobs } from '@shared/knobs'
import { legsAtLevel } from '@shared/logic'

import { sfx } from '../audio/sfx'
import { burst, queueStepFx } from '../game/fx/fxQueue'
import { playRaced, playWin, raceNews } from '../game/moments'
import { runtime } from '../game/runtime'
import { getGame } from '../store/game'

/** A point above you. */
const atPlayer = (dy = 1.2) => {
  const p = runtime.player.position
  return { x: p.x, y: p.y + dy, z: p.z }
}

function leveledUp(from, to) {
  const game = getGame()
  sfx.levelUp()
  game.showLevelUp(from, to)
  const legs = legsAtLevel(game.profile, to) - legsAtLevel(game.profile, from)
  // (A win's own lettering is up already when it was the win that did it.)
  if (legs > 0 && !game.win) queueStepFx({ text: `+${legs} LEGS!`, big: true })
  burst({ ...atPlayer(1.6), count: 20, palette: 'power', speed: 6 })
}

/**
 * Applies one authority event to the client: updates the store and kicks off any
 * visual effect. The same handler serves the Colyseus connection and offline mode.
 */
export function handleServerEvent(type, payload) {
  const game = getGame()
  switch (type) {
    case 'profile':
      game.setProfile(payload.profile, payload.session)
      break

    case 'knobs':
      // What a Boxity event changes: rules here, looks in game/EventLook.jsx.
      setKnobs(payload.knobs)
      game.setKnobs(knobValues())
      break

    case 'step': {
      const { gain, xp, level, from, bubble } = payload
      game.patchProfile({ xp, level })
      queueStepFx({ text: `+${formatNumber(gain)}`, bubble })
      sfx.gain(true)
      if (level > from) leveledUp(from, level)
      break
    }

    case 'levels':
      leveledUp(payload.from, payload.to)
      break

    case 'win':
      playWin(payload)
      break

    case 'bubble':
      game.setBubble(payload)
      sfx.reveal()
      break

    case 'popped': {
      const kind = BUBBLES.find((b) => b.id === payload.kind)
      game.setBoost({ kind: payload.kind, until: Date.now() + kind.seconds * 1000 })
      sfx.coins(4)
      break
    }

    case 'missed':
      game.setMissed(payload.total)
      break

    case 'unlocked':
      sfx.buy()
      game.setUnlocked({ id: payload.id })
      burst({ ...atPlayer(2), count: 40, palette: 'confetti', speed: 8 })
      break

    case 'rebirth':
      sfx.rebirth()
      game.closePanel()
      game.setReborn(payload)
      burst({ ...atPlayer(2), count: 60, palette: 'confetti', speed: 9 })
      break

    case 'reward':
      // A daily, a playtime gift, a rewarded ad or something bought landed.
      sfx.buy()
      burst({ ...atPlayer(2), count: 40, palette: 'gold', speed: 8 })
      game.showToast(`${payload.label}!`)
      break

    case 'race':
      raceNews(payload)
      break

    case 'raced':
      playRaced(payload)
      break

    case 'away':
      game.setAway(payload)
      break

    case 'quests':
      game.patchProfile({ quests: payload.quests })
      if (payload.finished) {
        sfx.reveal()
        game.showToast('Quest done! Collect your Wins!')
      }
      break

    case 'refused':
      sfx.error()
      if (payload.reason === 'wins') game.showToast(`You need ${formatNumber(payload.need)} more Wins!`)
      else if (payload.reason === 'double') game.showToast(`Get ${PRODUCTS.wins_x2.name} in the Shop to use this pad!`)
      else if (payload.reason === 'race') game.showToast(payload.resting ? `Next race in ${Math.ceil(payload.wait / 1000)} seconds!` : 'A race is on! Join the next one!')
      break

    default:
      break
  }
}
