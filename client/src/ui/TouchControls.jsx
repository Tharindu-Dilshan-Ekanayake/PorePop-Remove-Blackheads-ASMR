import { useEffect, useRef } from 'react'

import { runtime } from '../game/runtime'
import { useGame } from '../store/game'
import { COLORS } from './hud/style'
import { useTouch } from './useTouch'

/** Joystick travel radius, in CSS pixels. */
const RADIUS = 56

/** The chunky round look of the HUD's buttons, sized in CSS pixels. */
const roundButton = (size, background) => ({
  width: size,
  height: size,
  background,
  border: '4px solid #111',
})

/** Lets go of the stick: standing still, and faint in its corner again (.touch-joy-rest). */
function release(stick, base, knob) {
  stick.id = null
  runtime.input.joyX = 0
  runtime.input.joyY = 0
  if (knob) knob.style.transform = 'translate(0px, 0px)'
  if (!base) return
  base.style.opacity = '0.35'
  base.style.transform = ''
  base.style.left = ''
  base.style.top = ''
}

/**
 * On-screen controls for touch: a floating joystick that appears wherever the left side of
 * the screen is touched, and a jump button. Everything else is walking onto things: a
 * treadmill, a wall to climb, a body stand.
 *
 * The stick takes fingers only, from the window: on a touchscreen laptop the very first touch
 * steers already, and the mouse still turns the camera anywhere on the screen.
 *
 * Writes straight into `runtime.input` and moves the knob through refs, so dragging
 * never re-renders React.
 */
export function TouchControls() {
  const isTouch = useTouch()
  // Out of the way of a win, an unlock or a rebirth.
  const hidden = useGame((s) => s.unlocked !== null || s.reborn !== null)
  const zoneRef = useRef(null)
  const baseRef = useRef(null)
  const knobRef = useRef(null)
  const stick = useRef({ id: null, x: 0, y: 0 })

  useEffect(() => {
    if (hidden) return undefined
    const s = stick.current
    const base = baseRef.current
    const knob = knobRef.current

    const onDown = (e) => {
      if (e.pointerType === 'mouse' || s.id !== null || e.target?.tagName !== 'CANVAS') return
      const rect = zoneRef.current.getBoundingClientRect()
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return
      // The camera, further in, never hears of this finger.
      e.stopPropagation()
      s.id = e.pointerId
      s.x = e.clientX
      s.y = e.clientY
      base.style.opacity = '1'
      base.style.transform = 'none'
      base.style.left = `${e.clientX - rect.left - RADIUS}px`
      base.style.top = `${e.clientY - rect.top - RADIUS}px`
    }

    const onMove = (e) => {
      if (s.id !== e.pointerId) return
      let dx = e.clientX - s.x
      let dy = e.clientY - s.y
      const len = Math.hypot(dx, dy)
      if (len > RADIUS) {
        dx = (dx / len) * RADIUS
        dy = (dy / len) * RADIUS
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`
      // Unit direction times strength, with a small dead zone so a resting thumb
      // doesn't creep.
      const strength = Math.max(0, Math.min(len, RADIUS) / RADIUS - 0.08) / 0.92
      runtime.input.joyX = len > 0 ? (dx / Math.min(len, RADIUS)) * strength : 0
      runtime.input.joyY = len > 0 ? (-dy / Math.min(len, RADIUS)) * strength : 0
    }

    const onUp = (e) => {
      if (s.id === e.pointerId) release(s, base, knob)
    }
    const onBlur = () => release(s, base, knob)

    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('blur', onBlur)
      release(s, base, knob)
      runtime.input.jump = false
    }
  }, [hidden])

  const visibility = hidden || !isTouch ? 'hidden' : 'visible'

  return (
    <>
      <div ref={zoneRef} className="pointer-events-none absolute bottom-0 left-0 z-10 h-[62%] w-[42%]" style={{ visibility }}>
        <div
          ref={baseRef}
          // Resting low in the corner, clear of the menu tiles above it (and, held
          // upright, of the level bar below it): .touch-joy-rest in index.css.
          className="touch-joy-rest pointer-events-none absolute rounded-full border-4 border-white/70 bg-black/25"
          style={{
            width: RADIUS * 2,
            height: RADIUS * 2,
            opacity: 0.35,
          }}
        >
          <div
            ref={knobRef}
            className="absolute rounded-full border-4 border-black/40 bg-white/90 shadow-lg"
            style={{ width: RADIUS, height: RADIUS, left: RADIUS / 2, top: RADIUS / 2 }}
          />
        </div>
      </div>

      <button
        type="button"
        aria-label="Jump"
        className="touch-jump pp-btn pp-chunky absolute z-20 flex touch-none items-center justify-center rounded-full text-white"
        style={{ ...roundButton(70, COLORS.slate), visibility }}
        onPointerDown={(e) => {
          e.preventDefault()
          runtime.input.jump = true
        }}
        onPointerUp={() => {
          runtime.input.jump = false
        }}
        onPointerCancel={() => {
          runtime.input.jump = false
        }}
        onPointerLeave={() => {
          runtime.input.jump = false
        }}
      >
        <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="3.5">
          <path d="M5 15l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </>
  )
}

export default TouchControls
