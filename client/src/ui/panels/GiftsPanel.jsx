import { PLAYTIME_REWARDS } from '@shared/balance'
import { formatClock } from '@shared/format'
import { giftLabel, playtimeStatus } from '@shared/logic'

import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import { ChunkyButton } from '../hud/parts'
import { COLORS, GRADIENTS, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import Panel from './Panel'

/** Free presents for staying: one after another, the longer this visit lasts. */
export function GiftsPanel() {
  const profile = useGame((s) => s.profile)
  const session = useGame((s) => s.session)
  const now = useNow(1000)
  return (
    <Panel title="Free Gifts" icon="gift" width={1120}>
      <div className="gift-grid grid" style={{ gap: u(16) }}>
        {playtimeStatus(session, now).map(({ index, state, unlocksIn }) => {
          const { icon } = PLAYTIME_REWARDS[index]
          const label = giftLabel(profile, index)
          const text = state === 'claimed' ? 'CLAIMED' : state === 'ready' ? 'CLAIM!' : formatClock(unlocksIn)
          return (
            <ChunkyButton
              key={index}
              onClick={() => state === 'ready' && actions.claimPlaytime(index)}
              disabled={state !== 'ready'}
              title={label}
              face={state === 'ready' ? COLORS.green : COLORS.blue}
              className="flex-col"
              style={{ padding: `${u(14)} ${u(6)}`, gap: u(8), opacity: state === 'claimed' ? 0.55 : 1 }}
            >
              <Icon name={state === 'claimed' ? 'check' : icon} size={u(92)} />
              <span style={{ fontSize: u(29), lineHeight: 1 }}>
                <StrokeText stroke={u(6)}>{label}</StrokeText>
              </span>
              <span style={{ fontSize: u(34), lineHeight: 1 }}>
                <StrokeText stroke={u(7)} gradient={GRADIENTS.gold}>
                  {text}
                </StrokeText>
              </span>
            </ChunkyButton>
          )
        })}
      </div>
    </Panel>
  )
}

export default GiftsPanel
