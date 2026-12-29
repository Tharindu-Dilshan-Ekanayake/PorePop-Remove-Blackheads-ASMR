import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'

import { runtime } from '../runtime'
import { drainStepFx } from './fxQueue'
import { spawnPopup, updatePopups } from './popups'

const _at = new Vector3()
const PLAIN = { color: '#c9dcf2' }
const BIG = { color: '#a6ff6a', scale: 1.7, life: 1600 }
/** Under a bubble's boost the numbers take its colour. */
const BOOSTED = {
  green: { color: '#b6ff7a', scale: 1.15 },
  blue: { color: '#7fd4ff', scale: 1.15 },
  rainbow: { color: '#ffd84a', scale: 1.4 },
}

/** Beside you as the camera sees it, a little scattered so a run of them can be read. */
function show({ text, bubble, big }) {
  const p = runtime.player.position
  const { yaw } = runtime.camera
  const side = big ? 0 : (Math.random() < 0.5 ? -1 : 1) * (1.3 + Math.random() * 0.9)
  _at.set(p.x + Math.cos(yaw) * side, p.y + (big ? 3 : 1.1 + Math.random() * 1.1), p.z - Math.sin(yaw) * side)
  spawnPopup(text, _at, big ? BIG : (BOOSTED[bubble] ?? PLAIN))
}

/** The numbers that float up as you train, and "+2 LEGS!". Moves every live one each frame. */
export function GainFX() {
  const size = useThree((s) => s.size)

  useFrame((state) => {
    drainStepFx(show)
    updatePopups(state.camera, size.width, size.height)
  })

  return null
}

export default GainFX
