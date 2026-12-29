import { DAILY_REWARDS } from '@shared/balance'
import { formatClock, formatFull } from '@shared/format'
import { dailyStatus, winsOf } from '@shared/logic'

import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import { ChunkyButton } from '../hud/parts'
import { brick, COLORS, GRADIENTS, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import Panel from './Panel'

function Day({ index, state }) {
  const { levels, tag } = DAILY_REWARDS[index]
  const wins = useGame((s) => winsOf(s.profile, DAILY_REWARDS[index]))
  const last = index === DAILY_REWARDS.length - 1
  const face = state === 'ready' ? COLORS.green : last ? COLORS.orange : COLORS.blue
  return (
    <div
      className={`pp-studs relative flex flex-col items-center ${last ? 'daily-last' : ''}`}
      style={{ padding: `${u(12)} ${u(6)}`, gap: u(6), ...brick(face), border: `${u(5)} solid #1b1b1f`, borderRadius: u(12), opacity: state === 'claimed' ? 0.55 : 1 }}
    >
      <span style={{ fontSize: u(32) }}>
        <StrokeText stroke={u(7)}>DAY {index + 1}</StrokeText>
      </span>
      <Icon name={state === 'claimed' ? 'check' : 'trophy'} size={u(92)} />
      <span style={{ fontSize: u(32), lineHeight: 1 }}>
        <StrokeText stroke={u(7)} gradient={GRADIENTS.gold}>
          +{formatFull(wins)}
        </StrokeText>
      </span>
      <span className="flex items-center" style={{ fontSize: u(28), gap: u(4) }}>
        <Icon name="legs" size={u(36)} />
        <StrokeText stroke={u(6)} fill="#bfe4ff">
          +{levels} LV
        </StrokeText>
      </span>
      {tag && (
        <span className="absolute" style={{ right: u(-12), top: u(-28), padding: `${u(3)} ${u(12)}`, borderRadius: u(10), background: '#e02a40', border: `${u(4)} solid #1b1b1f`, fontSize: u(24), transform: 'rotate(6deg)' }}>
          <StrokeText stroke={u(5)}>{tag}</StrokeText>
        </span>
      )}
    </div>
  )
}

/** Seven days of presents, better each day in a row; then round again. */
export function DailyRewardsPanel() {
  const profile = useGame((s) => s.profile)
  const now = useNow(1000)
  const { day, streak, ready, resetsIn } = dailyStatus(profile, now)
  // Claimed the seventh today: the whole week shows as done until tomorrow.
  const done = !ready && day === 0 && streak > 0 ? DAILY_REWARDS.length : day
  return (
    <Panel title="Daily Rewards" icon="calendar" width={1100}>
      <div className="flex items-center justify-between" style={{ padding: `0 ${u(10)} ${u(14)}` }}>
        <span style={{ fontSize: u(36) }}>
          <StrokeText stroke={u(8)} gradient={GRADIENTS.gold}>
            STREAK: DAY {Math.max(1, ready ? streak + 1 : streak)}
          </StrokeText>
        </span>
        <span style={{ fontSize: u(27) }}>
          <StrokeText stroke={u(6)} fill="#ffb0a8">
            Missing a day resets it
          </StrokeText>
        </span>
      </div>
      <div className="daily-grid grid" style={{ gap: u(16) }}>
        {DAILY_REWARDS.map((_, i) => (
          <Day key={i} index={i} state={i < done ? 'claimed' : i === day && ready ? 'ready' : 'later'} />
        ))}
      </div>
      <div className="flex justify-center" style={{ marginTop: u(24) }}>
        <ChunkyButton onClick={actions.claimDaily} disabled={!ready} title="Claim" face={ready ? COLORS.green : COLORS.grey} radius={14} style={{ width: u(520), height: u(100) }}>
          <span style={{ fontSize: u(46) }}>
            <StrokeText stroke={u(10)}>{ready ? `CLAIM DAY ${day + 1}!` : `NEXT IN ${formatClock(resetsIn)}`}</StrokeText>
          </span>
        </ChunkyButton>
      </div>
    </Panel>
  )
}

export default DailyRewardsPanel
