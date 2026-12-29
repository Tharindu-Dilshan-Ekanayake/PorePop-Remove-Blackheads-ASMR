import { formatClock, formatFull } from '@shared/format'
import { canRebirth, dailyStatus, playtimeStatus } from '@shared/logic'
import { questsReady } from '@shared/quests'

import { leaveClimb } from '../../game/moments'
import { actions } from '../../net/actions'
import { guideOver, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import { AlertBadge } from './parts'
import { PLATE, u } from './style'

/** Your Wins: trophy and number on a see-through plate. */
function WinsBox() {
  const wins = useGame((s) => s.profile.wins)
  return (
    <div className="flex items-center" style={{ minWidth: u(272), height: u(104), padding: `0 ${u(26)} 0 ${u(12)}`, gap: u(18), borderRadius: u(16), background: PLATE }}>
      <Icon name="trophy" size={u(92)} />
      {/* Remounted on every change, so each new total pops. */}
      <span key={wins} className="pp-bump" style={{ fontSize: u(62) }}>
        <StrokeText stroke={u(11)}>{formatFull(wins)}</StrokeText>
      </span>
    </div>
  )
}

function Tile({ icon, label, onClick, alert = false, children }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="pp-btn pointer-events-auto relative flex flex-col items-center" style={{ width: u(120) }}>
      <span className="relative" style={{ width: u(104), height: u(98) }}>
        <Icon name={icon} size={u(98)} />
        {children}
        {alert && <AlertBadge size={34} style={{ top: u(-6), right: u(-6) }} />}
      </span>
      <span style={{ fontSize: u(30), lineHeight: 1.1 }}>
        <StrokeText stroke={u(7)}>{label}</StrokeText>
      </span>
    </button>
  )
}

/** Tiles whose labels count down; the only part of the menu that ticks. */
function TimedTiles() {
  const profile = useGame((s) => s.profile)
  const session = useGame((s) => s.session)
  const openPanel = useGame((s) => s.openPanel)
  const now = useNow(1000)
  const daily = dailyStatus(profile, now)
  const gifts = playtimeStatus(session, now)
  const ready = gifts.some((g) => g.state === 'ready')
  const next = gifts.find((g) => g.state === 'locked')
  return (
    <>
      <Tile icon="calendar" label={formatClock(daily.resetsIn)} alert={daily.ready} onClick={() => openPanel('daily')}>
        <span className="pointer-events-none absolute inset-x-0 text-center" style={{ top: u(44), fontSize: u(38), color: '#22242c', lineHeight: 1 }}>
          {new Date(now).getUTCDate()}
        </span>
      </Tile>
      <Tile icon="gift" label={ready || !next ? 'FREE!' : formatClock(next.unlocksIn)} alert={ready} onClick={() => openPanel('gifts')} />
    </>
  )
}

function QuestTile() {
  const quests = useGame((s) => s.profile.quests)
  const openPanel = useGame((s) => s.openPanel)
  if (!quests.list.length) return null
  return <Tile icon="quest" label="Quests" alert={questsReady(quests)} onClick={() => openPanel('quests')} />
}

/** Calls a race; red while there's one to join. */
function RaceTile() {
  const open = useGame((s) => s.race?.phase === 'join' && !s.race.mine)
  return <Tile icon="flag" label="Race" alert={open} onClick={actions.race} />
}

/** The left side: your Wins over the menu. Up the climb the Shop stays, and the way home. */
export function LeftMenu() {
  const lobby = useGame((s) => s.zone.section < 0)
  const openPanel = useGame((s) => s.openPanel)
  const rebirthReady = useGame((s) => canRebirth(s.profile))
  // Nothing in the way of the guide.
  const guided = useGame((s) => !guideOver(s))
  return (
    <div className={`hud-left pointer-events-none absolute flex flex-col ${lobby ? '' : guided ? 'hud-left-climb hud-left-guided' : 'hud-left-climb'}`} style={{ gap: u(22) }}>
      <WinsBox />
      {/* One under the other on an upright phone up the climb: beside each other they cover a stage's title. */}
      <div className={`grid grid-cols-2 ${lobby ? '' : 'portrait:grid-cols-1 portrait:justify-items-start'}`} style={{ gap: `${u(18)} ${u(14)}`, width: u(256) }}>
        {lobby && <Tile icon="rebirth" label="Rebirth" alert={rebirthReady} onClick={() => openPanel('rebirth')} />}
        <Tile icon="shop" label="Shop" onClick={() => openPanel('store')} />
        {lobby && <TimedTiles />}
        {lobby && !guided && <QuestTile />}
        {lobby && !guided && <RaceTile />}
        {!lobby && !guided && <Tile icon="home" label="Lobby" onClick={leaveClimb} />}
      </div>
    </div>
  )
}

export default LeftMenu
