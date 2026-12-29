import { useEffect, useRef, useState } from 'react'

import { EMOTES } from '@shared/emotes'

import { sfx } from '../../audio/sfx'
import { playEmote } from '../../game/emotes'
import { guideOver, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { useTouch } from '../useTouch'
import { BAR, brick, COLORS, u } from './style'

/** Typing in a box somewhere on the page is not playing. */
const typing = (e) => e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')

/** All the emotes, four in a row; each has its number key. */
function Picker({ onPick, keys }) {
  return (
    <div
      className="hud-emotes pp-panel-in pointer-events-auto absolute z-30 grid grid-cols-4"
      style={{ gap: u(10), padding: u(14), background: BAR, border: `${u(6)} solid #171b27`, borderRadius: u(24) }}
    >
      {EMOTES.map(({ id, name }, i) => (
        <button
          key={id}
          type="button"
          aria-label={name}
          onClick={() => onPick(id)}
          className="pp-btn relative flex flex-col items-center justify-center"
          style={{ width: `max(${u(132)}, 60px)`, height: `max(${u(140)}, 62px)`, borderRadius: u(16), background: COLORS.slate }}
        >
          <Icon name={`emote:${id}`} size={`max(${u(88)}, 38px)`} />
          <span style={{ fontSize: `max(${u(27)}, 12px)`, lineHeight: 1.1 }}>
            <StrokeText stroke="0.2em">{name}</StrokeText>
          </span>
          {keys && (
            <span className="absolute" style={{ left: u(8), top: u(4), fontSize: `max(${u(24)}, 12px)`, lineHeight: 1.1, opacity: 0.8 }}>
              {i + 1}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

/** The smile by the jump button: opens the emotes (G), and 1 to 8 play one straight away. */
export function Emotes() {
  const [open, setOpen] = useState(false)
  const touch = useTouch()
  const box = useRef(null)
  // Nothing in the way of the guide, or over a panel or a big moment.
  const shown = useGame((s) => guideOver(s) && !s.panel && s.unlocked === null && s.reborn === null)
  // Closed with it, or it would be open again afterwards.
  if (open && !shown) setOpen(false)

  useEffect(() => {
    if (!shown) return undefined
    const onKey = (e) => {
      if (e.repeat || typing(e)) return
      if (e.code === 'KeyG') setOpen((v) => !v)
      else if (e.code === 'Escape') setOpen(false)
      else {
        const emote = /^(Digit|Numpad)[1-9]$/.test(e.code) && EMOTES[Number(e.code.slice(-1)) - 1]
        if (!emote) return
        playEmote(emote.id)
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown])

  // Anywhere else closes it (and still steers or turns the camera).
  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => {
      if (!box.current?.contains(e.target)) setOpen(false)
    }
    window.addEventListener('pointerdown', onDown, true)
    return () => window.removeEventListener('pointerdown', onDown, true)
  }, [open])

  if (!shown) return null
  const pick = (id) => {
    playEmote(id)
    setOpen(false)
  }
  return (
    <div ref={box}>
      {open && <Picker onPick={pick} keys={!touch} />}
      <button
        type="button"
        aria-label="Emotes"
        aria-expanded={open}
        onClick={() => {
          sfx.click()
          setOpen(!open)
        }}
        className={`hud-emote ${touch ? 'hud-emote-touch' : ''} pp-btn pp-chunky pointer-events-auto absolute flex items-center justify-center rounded-full`}
        style={{ width: 54, height: 54, border: '4px solid #111', ...brick(COLORS.orange) }}
      >
        <Icon name="emote:laugh" size={38} />
        {!touch && (
          <span className="absolute" style={{ right: -4, bottom: -6, fontSize: 16, lineHeight: 1 }}>
            <StrokeText stroke="0.24em">G</StrokeText>
          </span>
        )}
      </button>
    </div>
  )
}

export default Emotes
