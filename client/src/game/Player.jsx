import { useFrame } from '@react-three/fiber'
import { useCallback, useEffect, useRef } from 'react'

import { segmentsOf } from '@shared/logic'
import { stepMover } from '@shared/mover'
import { TREADMILL, treadmillAt, treadmillZ } from '@shared/world'

import { sfx } from '../audio/sfx'
import { useBloxity } from '../bloxity/BloxityContext'
import { actions } from '../net/actions'
import { shareLook } from '../net/connection'
import { getGame, useGame } from '../store/game'
import { PADDLE, RUN_SPEED, STRIDE } from './critter/bodies'
import { creatures, setBody, squash } from './critter/creatures'
import { useHat } from './critter/useHat'
import { useHead } from './critter/useHead'
import { keepEmote, playEmote } from './emotes'
import { footsteps } from './footsteps'
import { burned, dropped, landed, slipped, zapped } from './moments'
import { TREADMILL_LAY, placePlayer, runtime } from './runtime'
import useKeyboard from './useKeyboard'

/** Hopping off a treadmill: this fast back and up. */
const HOP_BACK = 9
const HOP_UP = 9
/** Falling off a wall, the legs run on nothing: this much faster and wider than in a jump. */
const FLAIL = 26
const FLAIL_SWING = 1.7
/** Left alone this long (ms), a centipede starts dancing by itself, for DANCE_MS. */
const BORED_MS = 12000
const DANCE_MS = 3200

/** Feet on treadmill `index`, facing its screen: it's locked in place until a jump. */
function getOn(index) {
  const { player } = runtime
  placePlayer(TREADMILL.x, TREADMILL.height, treadmillZ(index), { hx: 1, hz: 0, soft: true, ...TREADMILL_LAY })
  player.pad = index
  actions.run(index)
  sfx.treadmillEnter()
}

function getOff() {
  const { player } = runtime
  const m = player.mover
  player.left = player.pad
  player.pad = -1
  m.mode = 'air'
  m.vx = -HOP_BACK
  m.vy = HOP_UP
  runtime.creature.chain.backing = true
  actions.hop()
  sfx.treadmillStop()
  sfx.jump()
}

/**
 * You: a centipede moved by your keys or the joystick, relative to the camera.
 *
 * No physics engine: everything solid is an axis-aligned box and shared/mover.js walks,
 * climbs and hangs on them exactly, the same code the server checks you with. That keeps
 * the active rigid body count at zero. Pushing into a wall climbs it; a jump lets go.
 * Walking onto an open treadmill sets you running on it until you jump off.
 *
 * Reads and writes `runtime`; never touches React state per frame.
 *
 * @param {{ onAvatarReady?: () => void }} props
 */
export function Player({ onAvatarReady }) {
  const keys = useKeyboard()
  const held = useRef(false)
  /** Holding forward as you go from a wall to the roof over it keeps you going outwards. */
  const outward = useRef(false)
  /** When you last did anything. */
  const busyAt = useRef(0)

  const { avatar, proportions } = useBloxity()
  const { creature } = runtime
  useHead(creature, { equipped: avatar, proportions, local: true, onReady: onAvatarReady })
  const hat = useGame((s) => s.profile.hat)
  useHat(creature, hat)
  useEffect(() => shareLook(avatar, proportions), [avatar, proportions])

  const profile = useGame((s) => s.profile)
  useEffect(() => {
    creature.segments = segmentsOf(profile)
    if (creature.body !== profile.body) setBody(creature, profile.body)
  }, [creature, profile])

  useEffect(() => {
    creatures.add(creature)
    if (creature.chain.count === 0) placePlayer(runtime.player.position.x, runtime.player.position.y, runtime.player.position.z)
    return () => creatures.delete(creature)
  }, [creature])

  const handleEvent = useCallback((event) => {
    switch (event) {
      case 'jump':
        sfx.jump()
        break
      case 'slip':
      case 'glass':
        slipped(event === 'glass')
        break
      case 'zap':
        zapped()
        break
      case 'fade':
        dropped()
        break
      case 'edge':
        // At the glass, held back for a moment: felt more than heard.
        navigator.vibrate?.(18)
        sfx.click()
        break
      case 'kill':
        burned()
        break
      default:
    }
  }, [])

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)
    const { player, input, camera, creature } = runtime
    const m = player.mover
    const k = keys.current
    const now = performance.now()

    const pressed = k.jump || input.jump
    const still = player.frozen || now < player.holdUntil
    const jump = pressed && !held.current && !still
    held.current = pressed

    if (player.pad >= 0) {
      // Running on the spot.
      if (jump) getOff()
      else {
        creature.phase += RUN_SPEED * STRIDE * dt
        creature.stride += (1 - creature.stride) * Math.min(1, 10 * dt)
        keepEmote(now, false, false, false)
        creature.chain.advance(m.x, m.y, m.z, 0, 1, 0, 0, 0, dt, 0)
        player.speed = 0
        player.grounded = true
        player.anim = 'run'
        return
      }
    }

    let side = 0
    let ahead = 0
    if (!still) {
      side = (k.right ? 1 : 0) - (k.left ? 1 : 0) + input.joyX
      ahead = (k.forward ? 1 : 0) - (k.backward ? 1 : 0) + input.joyY
      const l = Math.hypot(side, ahead)
      if (l > 1) {
        side /= l
        ahead /= l
      }
    }
    if (ahead < 0.2) outward.current = false
    const away = outward.current ? -ahead : ahead
    const sin = Math.sin(camera.yaw)
    const cos = Math.cos(camera.yaw)
    const ix = -sin * away + cos * side
    const iz = -cos * away - sin * side

    const wasOn = m.n
    stepMover(m, ix, iz, jump, dt, player.can, runtime.time)
    // Up a wall and under the roof over it, still holding forward: carry on outwards.
    if (m.n === 5 && wasOn !== 5 && wasOn !== 0) outward.current = ahead >= 0.2 && ix * m.hx + iz * m.hz < 0
    else if (m.n !== 5) outward.current = false
    if (m.event) {
      const { event } = m
      handleEvent(event)
    }

    const air = m.mode === 'air' ? 1 : 0
    const reach = m.mode === 'climb' ? player.can.climb : Math.max(player.can.walk, Math.abs(m.vy))
    const moved = creature.chain.advance(m.x, m.y, m.z, m.n, m.hx, m.hy, m.hz, air, dt, reach)
    footsteps(m, moved, dt, player.can.grip)
    const falling = air && m.slipped
    creature.phase += moved * STRIDE + air * (falling ? FLAIL : PADDLE) * dt
    if (air) player.top = Math.max(player.top, m.y)
    else {
      const drop = m.mode === 'ground' ? player.top - m.y : 0
      player.top = -Infinity
      if (drop > 0.6) {
        squash(creature, drop)
        landed(drop)
      }
    }
    // In a jump too: most of the body is still running along behind.
    const going = falling ? FLAIL_SWING : m.speed > 0.5 ? Math.min(1, 0.4 + m.speed / 9) : 0
    creature.stride += (going - creature.stride) * Math.min(1, 10 * dt)

    player.position.set(m.x, m.y, m.z)
    player.speed = m.speed
    player.grounded = !air
    if (m.speed > 0.5 || air || m.mode === 'climb' || player.frozen || !busyAt.current) busyAt.current = now
    else if (now - busyAt.current > BORED_MS) {
      busyAt.current = now
      if (!creature.emote) playEmote('dance', { ms: DANCE_MS, still: true, quiet: true })
    }
    keepEmote(now, m.speed > 0.5 || air === 1, m.mode === 'climb', falling)
    player.anim = air ? 'jump' : m.mode === 'climb' ? 'climb' : m.speed > 0.5 ? 'walk' : 'idle'

    // Walked onto a treadmill: off you go. (One you just hopped off has to be left first.)
    if (m.mode !== 'ground' || player.frozen) return
    const pad = m.y > TREADMILL.height - 0.1 && m.y < TREADMILL.height + 0.1 && m.x > TREADMILL.minX + 1 ? treadmillAt(m.x, m.z) : -1
    if (pad !== player.left) player.left = -1
    if (pad >= 0 && player.left !== pad && getGame().openPads[pad]) getOn(pad)
  })

  return <primitive object={creature.head} />
}

export default Player
