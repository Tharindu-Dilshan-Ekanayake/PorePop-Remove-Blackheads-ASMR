import { DAY_MS, dayNumber } from '@shared/balance'
import { formatClock } from '@shared/format'
import { winsOf } from '@shared/logic'
import { QUEST_BONUS, QUEST_CLIMBS, questIcon, questText } from '@shared/quests'

import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import { ChunkyButton, Wins } from '../hud/parts'
import { COLORS, GRADIENTS, PLATE, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import Panel from './Panel'

/** The button at the end of a row: collect, collected, or what it pays. */
function Collect({ index, ready, claimed, wins }) {
  if (claimed) return <Icon name="check" size={u(78)} style={{ margin: `0 ${u(71)}` }} />
  return (
    <ChunkyButton onClick={() => actions.claimQuest(index)} disabled={!ready} title="Collect" face={ready ? COLORS.green : COLORS.slate} className="flex-col" style={{ width: u(220), height: u(96), flex: 'none', gap: u(2) }}>
      {ready && (
        <span style={{ fontSize: u(30), lineHeight: 1 }}>
          <StrokeText stroke={u(7)}>COLLECT</StrokeText>
        </span>
      )}
      <Wins amount={wins} size={ready ? 30 : 36} />
    </ChunkyButton>
  )
}

function Quest({ index, quest }) {
  const { done, goal, claimed } = quest
  const wins = useGame((s) => winsOf(s.profile, { climbs: QUEST_CLIMBS }))
  return (
    <div className="flex items-center" style={{ gap: u(18), padding: `${u(12)} ${u(16)}`, borderRadius: u(14), background: PLATE, opacity: claimed ? 0.6 : 1 }}>
      <Icon name={questIcon(quest)} size={u(82)} />
      <div className="flex min-w-0 flex-1 flex-col" style={{ gap: u(8) }}>
        <span style={{ fontSize: u(33), lineHeight: 1.1 }}>
          <StrokeText stroke={u(7)} style={{ whiteSpace: 'normal' }}>
            {questText(quest)}
          </StrokeText>
        </span>
        <span className="relative block" style={{ height: u(38), background: '#16284c', borderRadius: u(10), padding: u(5) }}>
          <span className="block h-full origin-left" style={{ transform: `scaleX(${done / goal})`, background: COLORS.green, borderRadius: u(6) }} />
          <span className="absolute inset-0 flex items-center justify-center" style={{ fontSize: u(26) }}>
            <StrokeText stroke={u(5)}>
              {Math.floor(done)} / {goal}
            </StrokeText>
          </span>
        </span>
      </div>
      <Collect index={index} ready={done >= goal} claimed={claimed} wins={wins} />
    </div>
  )
}

/** Three things to do today, and more for doing all of them. New ones at midnight, UTC. */
export function QuestsPanel() {
  const quests = useGame((s) => s.profile.quests)
  const bonus = useGame((s) => winsOf(s.profile, QUEST_BONUS))
  const now = useNow(1000)
  const claimed = quests.list.filter((q) => q.claimed).length
  return (
    <Panel title="Daily Quests" icon="quest" width={1060}>
      <div className="flex flex-col" style={{ gap: u(14) }}>
        {quests.list.map((quest, i) => (
          <Quest key={i} index={i} quest={quest} />
        ))}
        <div className="flex items-center" style={{ gap: u(18), padding: `${u(12)} ${u(16)}`, borderRadius: u(14), background: PLATE, opacity: quests.bonus ? 0.6 : 1 }}>
          <Icon name="gift" size={u(82)} />
          <span className="min-w-0 flex-1" style={{ fontSize: u(33), lineHeight: 1.1 }}>
            <StrokeText stroke={u(7)} gradient={GRADIENTS.gold} style={{ whiteSpace: 'normal' }}>
              All three: x2 XP for {QUEST_BONUS.ms / 60000} min ({claimed}/{quests.list.length})
            </StrokeText>
          </span>
          <Collect index={quests.list.length} ready={claimed === quests.list.length} claimed={quests.bonus} wins={bonus} />
        </div>
      </div>
      <p className="m-0 text-center" style={{ marginTop: u(16), fontSize: `max(${u(28)}, 11px)`, color: '#ffd9a8' }}>
        New quests in {formatClock((dayNumber(now) + 1) * DAY_MS - now)}
      </p>
    </Panel>
  )
}

export default QuestsPanel
