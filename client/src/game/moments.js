
import { inLobby, sectionAt, STAGES, stageStart } from '@shared/world'

import { sfx } from '../audio/sfx'
import { getGame } from '../store/game'
import { fadeThrough } from '../ui/fade'
import { playEmote } from './emotes'
import { joke, raceLine, thud } from './funny'
import { burst } from './fx/fxQueue'
import { spawnPopup } from './fx/popups'
import { goHome, goTo, runtime } from './runtime'

/**
 * The game's big moments, which move you about: winning on a WIN pad, going to the
 * start of a race, falling into a glowing pit.
 */

/** How long the trophy and your new total stay up, back in the lobby (ms). */
const WIN_BANNER_MS = 2600
/** Twitching from a laser this long (s). */
const SHOCK = 0.7
/** SPLAT! over your head, after a big drop nobody made you take. */
const THUD = { scale: 1.7, color: '#ffe04a', life: 1100 }

let winTimer = 0

/** A WIN pad paid: a burst of light, and straight back to the lobby with the Wins. */
export function playWin(win) {
  runtime.player.frozen = true
  const p = runtime.player.position
  burst({ x: p.x, y: p.y + 1.2, z: p.z, count: 44, palette: 'gold', speed: 7 })
  sfx.trophy()
  clearTimeout(winTimer)
  fadeThrough(() => {
    goHome()
    runtime.player.frozen = false
    // A little dance for it, unless you're off already.
    playEmote('dance', { ms: WIN_BANNER_MS, still: true, quiet: true })
    getGame().setWin({ ...win, id: Date.now() })
    sfx.wins()
    winTimer = setTimeout(() => getGame().setWin(null), WIN_BANNER_MS)
  })
}

/** At the top of a race: home with the Wins, whoever is still on their way. */
export function playRaced(result) {
  playWin(result)
  if (result.place === 1) sfx.reveal()
}

/** The room's race has moved on (shared/race.js). */
export function raceNews(news) {
  const { phase, left, me, racers } = news
  const game = getGame()
  const before = game.race
  const mine = racers.find((r) => r.id === me) ?? null
  const running = (phase === 'ready' || phase === 'run') && Boolean(news.can && mine && !mine.time && !mine.out)
  const started = phase === 'run' && before?.phase !== 'run'
  game.setRace(phase === 'idle' ? null : { ...news, mine, running, since: phase === 'run' ? (started ? Date.now() : before.since) : 0, until: Date.now() + left })

  if (phase === 'join' && !before) {
    if (inLobby(runtime.player.position.z)) sfx.click()
  } else if (running && phase === 'ready' && before?.phase !== 'ready') {
    runtime.player.holdUntil = performance.now() + left
    game.closePanel()
    game.setRacePlace(1)
    sfx.jumpWhoosh()
    travel(() => goTo(news.at))
  } else if (running && started) sfx.count(true)
  else if (phase === 'over' && before?.running && !mine?.time) {
    // Too slow: home all the same.
    sfx.fallWhistle()
    travel(goHome)
    if (racers.length === 1) game.showToast(raceLine(mine, 0))
  }
}

/** Somewhere else behind a white flash, holding still until you're there. */
let travelling = false
function travel(go) {
  if (travelling) return
  travelling = true
  runtime.player.frozen = true
  sfx.treadmillStop()
  fadeThrough(() => {
    go()
    runtime.player.frozen = false
    travelling = false
  })
}

/** Back to the lobby, by the button. */
export function leaveClimb() {
  sfx.click()
  travel(goHome)
}

/** What you're falling for, until you hit the floor: 'slip' | 'glass' | 'zap'. */
let falling = null

/** Lost your grip, or got onto the red glass: SLIPPED! */
export function slipped(onGlass) {
  sfx.fallWhistle()
  falling = onGlass ? 'glass' : 'slip'
  getGame().showNotice({ title: 'SLIPPED!', text: onGlass ? 'Stay off the red glass!' : 'Train for more grip!' })
}

/** Touched a beam: down to the last ledge. */
export function zapped() {
  sfx.zap()
  runtime.creature.shock = SHOCK
  falling = 'zap'
  getGame().showNotice({ title: 'ZAPPED!', text: 'Wait until the laser goes out!' })
}

/** Dropped further than this (m), you go splat. */
const SPLAT = 5

/** Down on the floor again, from `drop` metres up. */
export function landed(drop) {
  const why = falling
  falling = null
  if (drop < SPLAT) {
    sfx.jumpLand()
    return
  }
  const { x, y, z } = runtime.player.mover
  sfx.splat()
  // In the place of SLIPPED!, or it would lie right over it.
  if (why) getGame().showNotice({ title: thud(), text: joke(why) })
  else spawnPopup(thud(), { x, y: y + 2.6, z }, THUD)
}

/** The block you held on to went. You can catch the wall again on the way down. */
export function dropped() {
  sfx.fallWhistle(0.5)
}

/** Touched the glowing floor: back to the start of the stage it's in. */
export function burned() {
  falling = null
  if (travelling) return
  sfx.error()
  const { z } = runtime.player.mover
  travel(() => {
    if (inLobby(z)) goHome()
    else goTo(stageStart(Math.min(STAGES.length - 1, sectionAt(z))))
    getGame().showToast(joke('burn'))
  })
}
