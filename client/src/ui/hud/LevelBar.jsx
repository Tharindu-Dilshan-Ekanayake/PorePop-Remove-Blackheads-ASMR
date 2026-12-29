import { rebirthMultiplier, MAX_LEVEL, xpForLevel } from '@shared/balance'
import { formatFull } from '@shared/format'
import { gripOf, legsOf } from '@shared/logic'

import { guideOver, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { BuyButton, ChunkyButton, Price } from './parts'
import { BAR, COLORS, PLATE, u } from './style'

/** Green while there's plenty, sand-coloured under half, red when it's nearly gone. */
const gripColor = (left) =>
  left > 0.5 ? '#a9ee6f' : left > 0.2 ? '#e2c676' : '#f56b5b'

/** What's left of your Grip, while you climb. */
function GripBar() {
  const grip = useGame((s) => s.grip)
  const full = useGame((s) => (s.race?.running ? s.race.can.grip : gripOf(s.profile)))
  if (grip < 0) return null
  const left = Math.min(1, grip / full)
  return (
    <div className="relative" style={{ width: u(580), height: u(56), background: BAR, border: `${u(6)} solid #171b27`, borderRadius: u(16) }}>
      <div className="absolute inset-0 origin-left" style={{ transform: `scaleX(${left})`, transition: 'transform 0.12s linear', background: gripColor(left), borderRadius: u(9) }} />
      <div className="absolute inset-0 flex items-center justify-between" style={{ padding: `0 ${u(20)}`, fontSize: u(29) }}>
        <StrokeText stroke={u(6)}>GRIP</StrokeText>
        <StrokeText stroke={u(6)}>
          {grip}/{full}
        </StrokeText>
      </div>
    </div>
  )
}

function Chips() {
  const legs = useGame((s) => legsOf(s.profile))
  const level = useGame((s) => s.profile.level)
  const bonus = useGame((s) => Math.round((rebirthMultiplier(s.profile.rebirths) - 1) * 100))
  const chip = { height: u(52), padding: `0 ${u(20)} 0 ${u(8)}`, gap: u(10), borderRadius: u(26), background: PLATE }
  return (
    <div className="flex" style={{ gap: u(16) }}>
      <span className="flex items-center" style={chip}>
        <Icon name="legs" size={u(48)} />
        <span style={{ fontSize: u(29) }}>
          <StrokeText stroke={u(6)}>{legs} LEGS</StrokeText>
        </span>
        <span style={{ fontSize: u(20) }}>
          <StrokeText stroke={u(5)} fill="#cfe6ff">
            +2 AT LV {level + 1}
          </StrokeText>
        </span>
      </span>
      <span className="flex items-center" style={chip}>
        <Icon name="rebirth" size={u(46)} />
        <span style={{ fontSize: u(29) }}>
          <StrokeText stroke={u(6)} fill="#d99bff">
            REBIRTH +{bonus}%
          </StrokeText>
        </span>
      </span>
    </div>
  )
}

function Bar() {
  const level = useGame((s) => s.profile.level)
  const xp = useGame((s) => s.profile.xp)
  const need = xpForLevel(level)
  return (
    <div className="relative" style={{ width: u(864), maxWidth: '96vw', height: u(88), background: BAR, border: `${u(7)} solid #171b27`, borderRadius: u(16) }}>
      <div className="absolute inset-0 origin-left" style={{ transform: `scaleX(${Math.min(1, xp / need)})`, transition: 'transform 0.2s ease-out', background: COLORS.blue, borderRadius: u(9) }} />
      <div className="absolute inset-0 flex items-center justify-between" style={{ padding: `0 ${u(24)}`, fontSize: u(44) }}>
        <StrokeText stroke={u(9)}>Level {level}</StrokeText>
        <StrokeText stroke={u(9)}>
          {formatFull(xp)}/{formatFull(need)}
        </StrokeText>
      </div>
    </div>
  )
}

const LEVEL_PACKS = [
  { sku: 'level_1', label: '+1 Level', face: COLORS.orange },
  { sku: 'level_4', label: '+4 Levels', face: COLORS.blue },
  { sku: 'level_20', label: '+20 Levels', face: COLORS.red },
]

function LevelButtons() {
  const openPanel = useGame((s) => s.openPanel)
  return (
    // Room above for the prices, clear of the bar.
    <div className="flex" style={{ gap: u(14), marginTop: u(26) }}>
      {LEVEL_PACKS.map(({ sku, label, face }) => (
        <BuyButton key={sku} sku={sku} title={label} face={face} style={{ width: u(246), height: u(80), gap: u(4), justifyContent: 'flex-start', paddingLeft: u(8) }}>
          <Icon name="legs" size={u(54)} />
          <span style={{ fontSize: u(30) }}>
            <StrokeText stroke={u(7)}>{label}</StrokeText>
          </span>
          <span className="absolute flex leading-none" style={{ right: u(4), top: u(-40) }}>
            <Price sku={sku} size={30} />
          </span>
        </BuyButton>
      ))}
      <ChunkyButton face={COLORS.green} title="More levels" onClick={() => openPanel('store')} style={{ width: u(84), height: u(80), fontSize: u(60) }}>
        <StrokeText stroke={u(11)}>+</StrokeText>
      </ChunkyButton>
    </div>
  )
}

/** The bottom of the screen: Grip while you climb, legs and rebirth, your level, levels for sale. */
export function LevelBar() {
  // Nothing for sale in the way of the guide.
  const selling = useGame((s) => guideOver(s) && s.profile.level < MAX_LEVEL)
  return (
    <div className="hud-bottom pointer-events-none absolute flex flex-col items-center" style={{ gap: u(12) }}>
      <GripBar />
      <Chips />
      <Bar />
      {selling && <LevelButtons />}
    </div>
  )
}

export default LevelBar
