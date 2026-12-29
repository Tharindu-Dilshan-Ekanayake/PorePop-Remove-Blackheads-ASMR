import { useEffect, useState } from 'react'

import { bodyById } from '@shared/balance'
import { formatFull, formatMultiplier, nth } from '@shared/format'

import { useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { Rays } from './Rays'
import { GRADIENTS, u } from './style'

const plural = (n) => (n === 1 ? 'WIN' : 'WINS')

/** Back in the lobby: the trophy, what the WIN pad (or a race) paid and your new total. */
function WinTotal({ win }) {
  return (
    <div className="pp-result-in pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center" style={{ top: '24%' }}>
      <span className="relative flex">
        <Rays size={`min(${u(640)}, 80vw)`} color="rgba(255, 226, 120, 0.55)" />
        <Icon name="trophy" size={`min(${u(250)}, 30vw)`} className="relative" />
      </span>
      {win.place && (
        <span style={{ fontSize: `min(${u(84)}, 10vw)`, lineHeight: 1.05 }}>
          <StrokeText stroke="0.17em">{win.of > 1 ? `${nth(win.place)} PLACE!` : win.inTime ? 'BEAT THE CLOCK!' : 'YOU MADE IT!'}</StrokeText>
        </span>
      )}
      <span style={{ fontSize: `min(${u(98)}, 12vw)`, lineHeight: 1.1 }}>
        <StrokeText stroke="0.17em" gradient={GRADIENTS.gold}>
          +{formatFull(win.wins)} {plural(win.wins)}!
        </StrokeText>
      </span>
      <span style={{ fontSize: `min(${u(50)}, 6vw)`, lineHeight: 1.1 }}>
        <StrokeText stroke="0.2em">TOTAL: {formatFull(win.total)}</StrokeText>
      </span>
    </div>
  )
}

/** Closes on a click anywhere or a key, but not by the one that opened it. */
function useDismiss(close) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setArmed(true), 700)
    return () => clearTimeout(id)
  }, [])
  useEffect(() => {
    if (!armed) return undefined
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [armed, close])
  return armed ? close : undefined
}

function Continue() {
  return (
    <span className="pp-breathe" style={{ fontSize: `min(${u(38)}, 4.6vw)` }}>
      <StrokeText stroke="0.18em">Click anywhere to continue</StrokeText>
    </span>
  )
}

/**
 * A new body, shown off: the body itself turns in a burst of light in the 3D view
 * (critter/Showcase.jsx); this is the lettering over it.
 */
function Unlocked({ id }) {
  const setUnlocked = useGame((s) => s.setUnlocked)
  const dismiss = useDismiss(() => setUnlocked(null))
  const body = bodyById(id)
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-between" style={{ padding: '7vh 0 9vh' }} onPointerDown={dismiss}>
      <div className="pp-pop-in flex flex-col items-center" style={{ lineHeight: 1.05 }}>
        <span style={{ fontSize: `min(${u(124)}, 13vw)`, transform: 'rotate(-3deg)' }}>
          <StrokeText stroke="0.16em" gradient={GRADIENTS.gold}>
            UNLOCKED!
          </StrokeText>
        </span>
        <span style={{ fontSize: `min(${u(82)}, 9vw)` }}>
          <StrokeText stroke="0.17em" fill={body.color}>
            {body.name.toUpperCase()}
          </StrokeText>
        </span>
      </div>
      <div className="pp-pop-in flex flex-col items-center text-center" style={{ gap: u(16), padding: '0 4vw' }}>
        <span style={{ fontSize: `min(${u(54)}, 6.4vw)` }}>
          <StrokeText stroke="0.2em" fill="#9dff5a">
            +{body.xp} XP EVERY STEP
          </StrokeText>
        </span>
        <span style={{ fontSize: `min(${u(42)}, 5vw)` }}>
          <StrokeText stroke="0.2em" style={{ whiteSpace: 'normal' }}>
            {body.line}
          </StrokeText>
        </span>
        <Continue />
      </div>
    </div>
  )
}

const CONFETTI = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37.7) % 100}%`,
  color: ['#ff4f80', '#ffd21f', '#5be03a', '#4fb4ff', '#d99bff', '#ffffff'][i % 6],
  delay: `${(i % 9) * 0.17}s`,
  time: `${2.2 + (i % 5) * 0.4}s`,
}))

function Reborn({ rebirths, multiplier, treadmill }) {
  const setReborn = useGame((s) => s.setReborn)
  const dismiss = useDismiss(() => setReborn(null))
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center overflow-hidden" style={{ gap: u(16), background: 'rgba(16, 14, 26, 0.68)' }} onPointerDown={dismiss}>
      {CONFETTI.map((c, i) => (
        <span key={i} className="pp-confetti absolute" style={{ left: c.left, top: '-4%', width: u(16), height: u(26), background: c.color, animationDelay: c.delay, animationDuration: c.time }} />
      ))}
      <span className="pp-pop-in" style={{ fontSize: `min(${u(124)}, 14vw)`, lineHeight: 1 }}>
        <StrokeText stroke="0.16em" gradient={GRADIENTS.gold} style={{ transform: 'rotate(-3deg)' }}>
          REBIRTH!
        </StrokeText>
      </span>
      <span style={{ fontSize: `min(${u(72)}, 8vw)`, lineHeight: 1 }}>
        <StrokeText stroke="0.17em" fill="#d99bff">
          REBIRTH {rebirths}
        </StrokeText>
      </span>
      <span className="relative flex items-center justify-center" style={{ width: u(320), height: u(300) }}>
        <Rays size={u(560)} color="rgba(217, 120, 255, 0.75)" />
        <Icon name="rebirth" size={u(280)} className="relative" />
      </span>
      {treadmill && (
        <span style={{ fontSize: `min(${u(56)}, 6.4vw)` }}>
          <StrokeText stroke="0.2em" fill="#9dff5a">
            x{treadmill} TREADMILL UNLOCKED!
          </StrokeText>
        </span>
      )}
      <span style={{ fontSize: `min(${u(60)}, 7vw)` }}>
        <StrokeText stroke="0.2em">{formatMultiplier(multiplier)} XP FOREVER!</StrokeText>
      </span>
      <Continue />
    </div>
  )
}

/** The full-screen celebrations, one at a time. */
export function Moments() {
  const win = useGame((s) => s.win)
  const unlocked = useGame((s) => s.unlocked)
  const reborn = useGame((s) => s.reborn)
  return (
    <>
      {win && <WinTotal key={win.id} win={win} />}
      {unlocked && <Unlocked key={unlocked.id} id={unlocked.id} />}
      {reborn && <Reborn {...reborn} />}
    </>
  )
}

export default Moments
