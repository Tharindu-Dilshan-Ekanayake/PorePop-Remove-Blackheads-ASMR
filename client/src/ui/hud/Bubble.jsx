import { useEffect } from 'react'

import { BUBBLES } from '@shared/balance'

import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { u } from './style'

/** Rim, face and shine; or the slices of a rainbow. */
const LOOKS = {
  green: ['#3da82a', '#7be04a', '#c4f58a'],
  blue: ['#1f6fe0', '#4fb4ff', '#aee6ff'],
}
const RAINBOW = ['#ff8a8a', '#ffc46a', '#f6f57a', '#8af5a0', '#7fd0ff', '#c79bff', '#ff8ad0']
const at = (i) => {
  const a = (i / RAINBOW.length) * Math.PI * 2
  return `${(50 * Math.cos(a)).toFixed(2)} ${(50 * Math.sin(a)).toFixed(2)}`
}

/** The ball itself, in flat shapes (a gradient would freeze the game the first time). */
function Ball({ look }) {
  const colors = LOOKS[look]
  return (
    <svg viewBox="-50 -50 100 100" className="absolute" style={{ left: 0, top: 0, width: '100%', height: '100%' }}>
      {colors ? (
        <>
          <circle r="50" fill={colors[0]} />
          <circle cx="-3" cy="-4" r="44" fill={colors[1]} />
          <circle cx="-14" cy="-22" r="15" fill={colors[2]} />
        </>
      ) : (
        RAINBOW.map((fill, i) => <path key={fill} d={`M0 0L${at(i)}A50 50 0 0 1 ${at(i + 1)}Z`} fill={fill} />)
      )}
    </svg>
  )
}

/** Somewhere left of the middle, a different spot for each bubble. */
const spot = (id) => ({ left: `${26 + ((id * 37) % 22)}%`, top: `${36 + ((id * 23) % 20)}%` })

/** The boost bubble that floats by while you run: pop it (tap, click or E) for faster XP. */
export function Bubble() {
  const bubble = useGame((s) => s.bubble)
  const running = useGame((s) => s.zone.pad >= 0)
  const id = running ? bubble?.id : undefined
  useEffect(() => {
    if (id === undefined) return undefined
    const onKey = (e) => {
      if (e.code === 'KeyE') actions.pop(id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [id])
  if (id === undefined) return null
  const kind = BUBBLES.find((b) => b.id === bubble.kind)
  return (
    <div key={id} className="pointer-events-none absolute flex flex-col items-center" style={{ ...spot(id), transform: 'translate(-50%, -50%)' }}>
      <span className="pp-bounce">
        <Icon name="arrowDown" size={u(74)} />
      </span>
      <button
        type="button"
        aria-label={`Pop the x${kind.mult} bubble`}
        onPointerDown={() => actions.pop(id)}
        className="pp-pop-in pp-btn pointer-events-auto relative flex flex-col items-center justify-center rounded-full"
        style={{ width: `max(${u(168)}, 76px)`, height: `max(${u(168)}, 76px)`, border: `${u(6)} solid rgba(255, 255, 255, 0.85)`, boxShadow: `0 0 0 ${u(5)} rgba(27, 27, 31, 0.75)` }}
      >
        <Ball look={kind.id} />
        <Icon name="bolt" size={u(62)} style={{ position: 'relative' }} />
        <span className="relative" style={{ fontSize: `max(${u(46)}, 18px)`, lineHeight: 1 }}>
          <StrokeText stroke="0.2em">x{kind.mult}</StrokeText>
        </span>
      </button>
    </div>
  )
}

/** The popped bubble's boost while it lasts, over the level bar. */
export function Boost() {
  const boost = useGame((s) => s.boost)
  const setBoost = useGame((s) => s.setBoost)
  useEffect(() => {
    if (!boost) return undefined
    const id = setTimeout(() => setBoost(null), Math.max(0, boost.until - Date.now()))
    return () => clearTimeout(id)
  }, [boost, setBoost])
  if (!boost) return null
  const kind = BUBBLES.find((b) => b.id === boost.kind)
  return (
    <div key={boost.until} className="hud-boost pp-pop-in pointer-events-none absolute flex items-center" style={{ gap: u(8), fontSize: u(54) }}>
      <Icon name="bolt" size={u(66)} />
      <StrokeText stroke={u(11)} gradient="linear-gradient(180deg, #d9ff9a, #6fe04a)">
        x{kind.mult} XP!
      </StrokeText>
    </div>
  )
}
