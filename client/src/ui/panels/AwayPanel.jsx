import { formatDuration, formatNumber } from '@shared/format'

import { useGame } from '../../store/game'
import { ChunkyButton } from '../hud/parts'
import { COLORS, GRADIENTS, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import Panel from './Panel'

/** Welcome back: how long you were gone, and what your legs trained meanwhile (yours already). */
export function AwayPanel() {
  const away = useGame((s) => s.away)
  const close = useGame((s) => s.closePanel)
  if (!away) return null
  const { ms, xp, from, to } = away
  return (
    <Panel title="Welcome back!" icon="legs" width={760}>
      <div className="flex flex-col items-center text-center" style={{ gap: u(16) }}>
        <span style={{ fontSize: u(35), lineHeight: 1.2 }}>
          <StrokeText stroke={u(7)} style={{ whiteSpace: 'normal' }}>
            Your legs kept training for {formatDuration(ms)}!
          </StrokeText>
        </span>
        <span className="flex items-center" style={{ gap: u(14), fontSize: u(78), lineHeight: 1 }}>
          <Icon name="bolt" size={u(96)} />
          <StrokeText stroke={u(14)} gradient={GRADIENTS.gold}>
            +{formatNumber(xp)} XP
          </StrokeText>
        </span>
        {to > from && (
          <span style={{ fontSize: u(46) }}>
            <StrokeText stroke={u(10)} fill="#a8dcff">
              Level {from} &gt; Level {to}
            </StrokeText>
          </span>
        )}
        <ChunkyButton onClick={close} title="Nice!" face={COLORS.green} style={{ width: u(420), height: u(100) }}>
          <span style={{ fontSize: u(46) }}>
            <StrokeText stroke={u(10)}>NICE!</StrokeText>
          </span>
        </ChunkyButton>
      </div>
    </Panel>
  )
}

export default AwayPanel
