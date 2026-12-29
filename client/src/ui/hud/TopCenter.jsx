import { useEffect, useState } from 'react'

import { BODIES, PRODUCTS, TREADMILLS, xpForLevel } from '@shared/balance'
import { formatFull } from '@shared/format'
import { gripAtLevel, legsAtLevel } from '@shared/logic'

import { actions } from '../../net/actions'
import { guideStep, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { useTouch } from '../useTouch'
import { ChunkyButton, KeyCap, Price } from './parts'
import { RaceCard } from './Race'
import { brick, COLORS, GRADIENTS, PLATE, u } from './style'
import useKey from './useKey'

const totalXp = (level) => {
  let sum = 0
  for (let l = 1; l < level; l += 1) sum += xpForLevel(l)
  return sum
}

/** What to do next, for new players: a blue brick with a bar while you train. */
function Tutorial() {
  const line = useGame(guideStep)
  const level = useGame((s) => s.profile.level)
  const xp = useGame((s) => s.profile.xp)
  const running = useGame((s) => s.zone.pad >= 0)
  const touch = useTouch()
  const atBody = useGame((s) => s.zone.stand > 0)
  if (!line) return null
  let text = touch && line.touch ? line.touch : line.text
  if (line.id === 'train' && !running) text = 'Get on the treadmill!'
  else if (line.id === 'body' && atBody) text = touch ? 'Tap UNLOCK!' : 'Press E to unlock!'
  return (
    <div
      key={line.id}
      className="pp-studs pp-drop flex flex-col items-center"
      style={{ padding: `${u(14)} ${u(54)} ${u(18)}`, gap: u(12), ...brick(COLORS.blue), border: `${u(8)} solid #16284c`, borderRadius: u(22) }}
    >
      <span style={{ fontSize: u(60), lineHeight: 1.1 }}>
        <StrokeText stroke={u(12)}>{text}</StrokeText>
      </span>
      {line.level && (
        <span className="relative block" style={{ width: u(500), height: u(50), background: '#16284c', borderRadius: u(12), padding: u(7) }}>
          <span
            className="block h-full origin-left"
            style={{ transform: `scaleX(${Math.min(1, (totalXp(level) + xp) / totalXp(line.level))})`, transition: 'transform 0.2s', background: COLORS.green, borderRadius: u(8) }}
          />
        </span>
      )}
    </div>
  )
}

function LobbyTitle() {
  return (
    <div className="flex flex-col items-center" style={{ gap: u(4), padding: `${u(8)} ${u(34)}`, borderRadius: u(16), background: PLATE }}>
      <span style={{ fontSize: u(44), lineHeight: 1 }}>
        <StrokeText stroke={u(9)} gradient={GRADIENTS.gold}>
          LOBBY
        </StrokeText>
      </span>
      <span style={{ fontSize: u(23), lineHeight: 1 }}>
        <StrokeText stroke={u(5)}>TRAIN • UNLOCK • CLIMB</StrokeText>
      </span>
    </div>
  )
}

/** Shown for a while each time you gain a level; after a win's lettering, if there is one. */
function LevelUp() {
  const levelUp = useGame((s) => (s.win ? null : s.levelUp))
  const clear = useGame((s) => s.clearLevelUp)
  const profile = useGame((s) => s.profile)
  if (!levelUp) return null
  const { from, to, id } = levelUp
  return (
    <div key={id} onAnimationEnd={clear} className="pp-banner flex items-center justify-center" style={{ gap: u(24), padding: `${u(8)} ${u(40)}`, borderRadius: u(16), background: PLATE }}>
      <Icon name="legs" size={u(136)} />
      <span className="flex flex-col items-center" style={{ lineHeight: 1.12 }}>
        <span style={{ fontSize: u(58) }}>
          <StrokeText stroke={u(11)} fill="#a8dcff">
            Level {from} &gt; Level {to}
          </StrokeText>
        </span>
        <span style={{ fontSize: u(37) }}>
          <StrokeText stroke={u(8)} fill="#ffb85a">
            Grip {gripAtLevel(profile, from)} &gt; {gripAtLevel(profile, to)}
          </StrokeText>
        </span>
        <span style={{ fontSize: u(29) }}>
          <StrokeText stroke={u(7)} fill="#b8ff7a">
            Legs {legsAtLevel(profile, from)} &gt; {legsAtLevel(profile, to)}
          </StrokeText>
        </span>
      </span>
    </div>
  )
}

function CardLine({ icon, children, fill }) {
  return (
    <span className="flex w-full items-center justify-center" style={{ gap: u(10), height: u(46), background: 'rgba(12, 14, 24, 0.6)', borderRadius: u(10), fontSize: u(29) }}>
      {icon && <Icon name={icon} size={u(36)} />}
      <StrokeText stroke={u(6)} fill={fill}>
        {children}
      </StrokeText>
    </span>
  )
}

/** The body at the stand you're by: what it gives, what it costs, and the button. */
function BodyCard({ index }) {
  const body = BODIES[index]
  const owned = useGame((s) => s.profile.bodies.includes(body.id))
  const worn = useGame((s) => s.profile.body === body.id)
  const wins = useGame((s) => s.profile.wins)
  const touch = useTouch()
  const canBuy = wins >= body.price
  const act = () => {
    if (worn) return
    if (owned) actions.equip(body.id)
    else actions.unlock(body.id)
  }
  useKey('KeyE', act)
  const label = worn ? 'EQUIPPED' : owned ? 'EQUIP' : 'UNLOCK'
  return (
    <div className="hud-card pp-drop flex flex-col items-center" style={{ width: u(440), background: 'rgba(30, 32, 50, 0.92)', border: `${u(6)} solid #1b1b1f`, borderRadius: u(16) }}>
      <span className="pp-studs flex w-full items-center" style={{ borderRadius: `${u(10)} ${u(10)} 0 0`, height: u(74), padding: `0 ${u(12)}`, gap: u(14), ...brick(body.color) }}>
        <span className="flex items-center justify-center rounded-full" style={{ width: u(58), height: u(58), background: 'rgba(0, 0, 0, 0.45)', border: `${u(3)} solid rgba(255, 255, 255, 0.85)`, fontSize: u(26) }}>
          <StrokeText stroke={u(5)}>{index + 1}</StrokeText>
        </span>
        <span style={{ fontSize: u(46) }}>
          <StrokeText stroke={u(10)}>{body.name.toUpperCase()}</StrokeText>
        </span>
      </span>
      <span className="flex w-full flex-col items-center text-center" style={{ padding: u(12), gap: u(8) }}>
        <span style={{ fontSize: u(23), color: '#ffffff', lineHeight: 1.2 }}>{body.line}</span>
        <CardLine icon="bolt">{body.xp ? `+${body.xp} XP / STEP` : 'NORMAL XP'}</CardLine>
        {body.premium && (
          <CardLine icon="legs">
            +{body.legs} LEGS • +{Math.round((body.grip - 1) * 100)}% GRIP
          </CardLine>
        )}
        {owned ? (
          <CardLine icon="check" fill="#a8ff5c">
            OWNED
          </CardLine>
        ) : (
          <CardLine icon="trophy" fill={canBuy ? '#ffe27a' : '#ffffff'}>
            {formatFull(Math.min(wins, body.price))} / {formatFull(body.price)} WINS
          </CardLine>
        )}
        <ChunkyButton onClick={act} title={label} face={worn ? COLORS.grey : owned || canBuy ? COLORS.blue : COLORS.grey} radius={12} className="w-full" style={{ height: u(66), gap: u(16) }}>
          {!touch && !worn && <KeyCap>E</KeyCap>}
          <span style={{ fontSize: u(38) }}>
            <StrokeText stroke={u(8)}>{label}</StrokeText>
          </span>
        </ChunkyButton>
        {!owned && !canBuy && (
          <span style={{ fontSize: u(25) }}>
            <StrokeText stroke={u(6)} fill="#ff9a8a">
              NEED {formatFull(body.price - wins)} MORE
            </StrokeText>
          </span>
        )}
      </span>
    </div>
  )
}

/** A treadmill you can't use yet: what it takes. */
function TreadmillCard({ index }) {
  const pad = TREADMILLS[index]
  const rebirths = useGame((s) => s.profile.rebirths)
  const openPanel = useGame((s) => s.openPanel)
  const need = pad.rebirths - rebirths
  const act = () => (pad.sku ? actions.buy(pad.sku) : openPanel('rebirth'))
  useKey('KeyE', act)
  return (
    <div className="hud-card pp-drop flex flex-col items-center" style={{ width: u(420), padding: u(16), gap: u(12), background: 'rgba(30, 32, 50, 0.92)', border: `${u(6)} solid #1b1b1f`, borderRadius: u(16) }}>
      <span className="flex items-center" style={{ gap: u(10), fontSize: u(37) }}>
        <Icon name="lock" size={u(46)} />
        <StrokeText stroke={u(9)} gradient={GRADIENTS.gold}>
          x{pad.mult} TREADMILL
        </StrokeText>
      </span>
      <ChunkyButton onClick={act} title="Unlock" face={pad.sku ? COLORS.green : COLORS.pink} radius={12} className="w-full" style={{ height: u(66), gap: u(16) }}>
        <span style={{ fontSize: u(32) }}>
          <StrokeText stroke={u(7)}>{pad.sku ? 'UNLOCK' : `${need} MORE REBIRTH${need === 1 ? '' : 'S'}`}</StrokeText>
        </span>
        {pad.sku && <Price sku={pad.sku} size={34} />}
      </ChunkyButton>
      <span className="text-center" style={{ fontSize: u(23), color: '#ffffff' }}>
        {pad.sku ? PRODUCTS[pad.sku].blurb : `${pad.mult} times the XP`}
      </span>
    </div>
  )
}

/** SLIPPED! in huge red letters, and why. */
export function Notice() {
  const notice = useGame((s) => s.notice)
  const clear = useGame((s) => s.clearNotice)
  if (!notice) return null
  return (
    <div key={notice.id} onAnimationEnd={clear} className="pp-notice pointer-events-none absolute inset-x-0 flex flex-col items-center" style={{ top: '26%' }}>
      <span style={{ fontSize: `min(${u(250)}, 21vw)`, lineHeight: 1 }}>
        <StrokeText stroke="0.15em" gradient="linear-gradient(180deg, #ff4a5a, #d8162f)">
          {notice.title}
        </StrokeText>
      </span>
      <span style={{ fontSize: `min(${u(64)}, 6vw)` }}>
        <StrokeText stroke="0.2em">{notice.text}</StrokeText>
      </span>
    </div>
  )
}

function Toast() {
  const toast = useGame((s) => s.toast)
  const clear = useGame((s) => s.clearToast)
  if (!toast) return null
  return (
    <div key={toast.id} onAnimationEnd={clear} className="pp-hint text-center" style={{ fontSize: u(46), maxWidth: '80vw' }}>
      <StrokeText stroke={u(10)} gradient={GRADIENTS.gold} style={{ whiteSpace: 'normal' }}>
        {toast.text}
      </StrokeText>
    </div>
  )
}

/** Everything that hangs from the top of the screen, stacked so nothing overlaps. */
export function TopCenter() {
  const lobby = useGame((s) => s.zone.section < 0)
  const stand = useGame((s) => (s.zone.pad >= 0 ? -1 : s.zone.stand))
  const locked = useGame((s) => (s.zone.padNear >= 0 && !s.openPads[s.zone.padNear] ? s.zone.padNear : -1))
  const guided = useGame((s) => guideStep(s) !== null)
  const racing = useGame((s) => s.race !== null && (s.race.phase === 'join' || (s.race.mine !== null && s.race.racers.length > 1)))
  const [compact, setCompact] = useState(() => window.innerHeight < 500)
  useEffect(() => {
    const onResize = () => setCompact(window.innerHeight < 500)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const card = stand >= 0 || locked >= 0
  return (
    <div className="hud-top pointer-events-none absolute inset-x-0 flex flex-col items-center" style={{ gap: u(16) }}>
      {guided ? !(card && compact) && <Tutorial /> : lobby && !racing && <LobbyTitle />}
      {!card && <RaceCard inLobby={lobby} />}
      {!card && !(racing && lobby) && <LevelUp />}
      {stand >= 0 && <BodyCard key={stand} index={stand} />}
      {stand < 0 && locked >= 0 && <TreadmillCard index={locked} />}
      <Toast />
    </div>
  )
}

