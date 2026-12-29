import { useSyncExternalStore } from 'react'

/**
 * Whether whoever is playing uses their fingers right now. A touchscreen laptop has fingers,
 * a mouse and a keyboard, and they can all be used at once: this goes by the last one used,
 * so the joystick comes with the first touch and leaves with the first key or click.
 */
let touch = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches)
const fingers = new Set()
const listeners = new Set()
const PLAY_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyG', 'KeyR', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'])

function change(value) {
  if (touch === value) return
  touch = value
  for (const listener of listeners) listener()
}

if (typeof window !== 'undefined') {
  // On the way down: the joystick keeps the touches it takes from everyone further in.
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'mouse') {
        if (!fingers.size) change(false)
        return
      }
      fingers.add(e.pointerId)
      change(true)
    },
    true,
  )
  const lift = (e) => fingers.delete(e.pointerId)
  window.addEventListener('pointerup', lift, true)
  window.addEventListener('pointercancel', lift, true)
  window.addEventListener('blur', () => fingers.clear())
  // Not with a finger down: steering by thumb and jumping with Space is fine too.
  window.addEventListener('keydown', (e) => {
    if (!fingers.size && PLAY_KEYS.has(e.code)) change(false)
  })
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const now = () => touch

export const useTouch = () => useSyncExternalStore(subscribe, now)

export default useTouch
