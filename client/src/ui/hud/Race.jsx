import { useEffect } from 'react'

import { formatClock, nth } from '@shared/format'

import { sfx } from '../../audio/sfx'
import { raceLine } from '../../game/funny'
import { actions } from '../../net/actions'
import { guideOver, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import { useTouch } from '../useTouch'
import { ChunkyButton, KeyCap } from './parts'
import { BAR, COLORS, GRADIENTS, u } from './style'
import useKey from './useKey'

const seconds = (ms) => `${(ms / 1000).toFixed(1)}s`
/** Whole seconds left of the race's phase. */
const useLeft = (race) => Math.max(0, Math.ceil((race.until - useNow(100)) / 1000))

/** A name, short enough for the card on a phone held upright. */
const short = (name) => (name.length > 12 ? `${name.slice(0, 11)}…` : name)

/** Somebody wants to race: come along, or wait for the start. */
function Invite({ race }) {
  const left = useLeft(race)
  const touch = useTouch()
  const { mine, by, finish, racers } = race
  useKey('KeyR', actions.race)
  return (
    <div className="pp-drop flex items-center portrait:mt-8" style={{ gap: u(22), padding: `${u(12)} ${u(20)}`, borderRadius: u(18), background: 'rgba(30, 32, 50, 0.92)', border: `${u(6)} solid #1b1b1f` }}>
      <Icon name="flag" size={u(96)} />
      <span className="flex flex-col" style={{ gap: u(4), lineHeight: 1.05 }}>
        <span style={{ fontSize: u(40) }}>
          <StrokeText stroke={u(8)} gradient={GRADIENTS.gold}>
            {mine ? "YOU'RE IN!" : `${short(by)} wants to race!`}
          </StrokeText>
        </span>
        <span style={{ fontSize: `max(${u(28)}, 11px)` }}>
          <StrokeText stroke={u(6)}>
            To the top of Stage {finish} • {mine ? `${racers.length} racing • ` : ''}
            {left}s
          </StrokeText>
        </span>
      </span>
      {!mine && (
        <ChunkyButton onClick={actions.race} title="Join the race" face={COLORS.green} radius={14} style={{ height: `max(${u(84)}, 38px)`, padding: `0 ${u(26)}`, gap: u(12) }}>
          {!touch && <KeyCap>R</KeyCap>}
          <span style={{ fontSize: u(42) }}>
            <StrokeText stroke={u(9)}>JOIN</StrokeText>
          </span>
        </ChunkyButton>
      )}
    </div>
  )
}

/** On the way up: how you're doing, and the time. Alone, the time to beat. */
function Progress({ race }) {
  const now = useNow(100)
  const place = useGame((s) => s.racePlace)
  const { racers, pace, since, until } = race
  const alone = racers.length === 1
  const spent = Math.max(0, now - since)
  // Somebody is there already: what's left is what counts.
  const last = racers.some((r) => r.time > 0)
  const late = last || (alone && spent > pace * 1000)
  return (
    <div className="pp-drop flex items-center" style={{ gap: u(18), padding: `${u(6)} ${u(28)} ${u(6)} ${u(14)}`, borderRadius: u(16), background: BAR, fontSize: u(52), lineHeight: 1.1 }}>
      <Icon name="flag" size={u(64)} />
      {!alone && (
        <StrokeText stroke={u(10)} gradient={GRADIENTS.gold}>
          {nth(place)} / {racers.length}
        </StrokeText>
      )}
      <StrokeText stroke={u(10)} fill={late ? '#ff8a7a' : '#ffffff'}>
        {last ? `${formatClock(until - now)} LEFT` : formatClock(spent)}
        {alone ? ` / ${formatClock(pace * 1000)}` : ''}
      </StrokeText>
    </div>
  )
}

/** Who got there and when, once you're home again. */
function Results({ race }) {
  const { racers, mine, me } = race
  const there = racers.filter((r) => r.time > 0).sort((a, b) => a.place - b.place)
  const shown = there.filter((r) => r.place <= 3 || r.id === me)
  const going = race.phase === 'run' ? racers.filter((r) => !r.time && !r.out).length : 0
  return (
    <div className="pp-drop flex flex-col items-center" style={{ minWidth: u(560), gap: u(6), padding: `${u(12)} ${u(28)} ${u(16)}`, borderRadius: u(18), background: 'rgba(30, 32, 50, 0.92)', border: `${u(6)} solid #1b1b1f` }}>
      <span className="flex items-center" style={{ gap: u(14), fontSize: u(46), lineHeight: 1.1 }}>
        <Icon name="flag" size={u(56)} />
        <StrokeText stroke={u(9)} gradient={GRADIENTS.gold}>
          RACE RESULTS
        </StrokeText>
      </span>
      {shown.map((r) => (
        <span key={r.id} className="flex w-full justify-between" style={{ gap: u(30), padding: `${u(4)} ${u(14)}`, borderRadius: u(10), background: r.id === me ? 'rgba(76, 163, 248, 0.45)' : 'rgba(12, 14, 24, 0.6)', fontSize: `max(${u(32)}, 12px)`, lineHeight: 1.15 }}>
          <StrokeText stroke={u(6)} fill={r.place === 1 ? '#ffe14a' : '#ffffff'}>
            {nth(r.place)} {short(r.name)}
          </StrokeText>
          <StrokeText stroke={u(6)}>{seconds(r.time)}</StrokeText>
        </span>
      ))}
      <span style={{ fontSize: `max(${u(28)}, 11px)`, lineHeight: 1.15 }}>
        <StrokeText stroke={u(6)}>{going ? `${going} still climbing...` : raceLine(mine, there.length)}</StrokeText>
      </span>
    </div>
  )
}

/** The race, where it belongs: hanging from the top of the screen. `inLobby` or up the climb. */
export function RaceCard({ inLobby }) {
  const race = useGame((s) => s.race)
  const guided = useGame((s) => !guideOver(s))
  // One text at a time: the Wins first.
  const busy = useGame((s) => s.win !== null)
  if (!race || guided || busy) return null
  if (race.phase === 'join') return inLobby ? <Invite race={race} /> : null
  if (race.running) return race.phase === 'run' ? <Progress race={race} /> : null
  const show = race.mine && race.racers.length > 1 && (race.phase === 'over' || race.mine.time > 0)
  return show && inLobby ? <Results key={race.phase} race={race} /> : null
}

/** 3, 2, 1 on the line. */
export function Countdown() {
  const race = useGame((s) => (s.race?.running && s.race.phase === 'ready' ? s.race : null))
  return race && <Numbers race={race} />
}

function Numbers({ race }) {
  const left = useLeft(race)
  useEffect(() => {
    if (left > 0 && left <= 3) sfx.count()
  }, [left])
  const alone = race.racers.length === 1
  return (
    <div className="absolute inset-x-0 flex justify-center portrait:pl-[13vw]" style={{ top: '14%' }}>
    <div className="pp-drop flex flex-col items-center" style={{ minWidth: u(760), padding: `${u(18)} ${u(40)} ${u(8)}`, background: '#1e2032', border: `${u(8)} solid #1b1b1f`, borderRadius: u(26) }}>
      <span style={{ fontSize: `min(${u(74)}, 7vw)`, lineHeight: 1.1 }}>
        <StrokeText stroke="0.18em" gradient={GRADIENTS.gold}>
          {alone ? `BEAT ${formatClock(race.pace * 1000)}!` : 'FIRST TO THE TOP!'}
        </StrokeText>
      </span>
      <span style={{ fontSize: `min(${u(46)}, 5vw)`, lineHeight: 1.2 }}>
        <StrokeText stroke="0.2em">Go to the top of Stage {race.finish}</StrokeText>
      </span>
      {!alone && (
        <span style={{ fontSize: `min(${u(38)}, 4.4vw)`, lineHeight: 1.2 }}>
          <StrokeText stroke="0.2em" fill="#b8ff7a">
            Everyone is just as fast!
          </StrokeText>
        </span>
      )}
      <span key={left} className="pp-pop-in" style={{ fontSize: `min(${u(250)}, 28vw)`, lineHeight: 1.1 }}>
        <StrokeText stroke="0.13em">{left > 3 ? 'READY?' : left || 'GO!'}</StrokeText>
      </span>
    </div>
    </div>
  )
}

export default RaceCard
