import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useSyncExternalStore } from 'react'
import { Vector3 } from 'three'

import { emoteById } from '@shared/emotes'
import { headingVector } from '@shared/mover'
import { groundUnder } from '@shared/world'

import { sfx } from '../../audio/sfx'
import { onRemotePlayersChange, remotePlayers, roster } from '../../net/remotePlayers'
import { getQuality } from '../../store/quality'
import { NECK, PADDLE, RUN_SPEED, STRIDE } from '../critter/bodies'
import { setEmote, squash } from '../critter/creatures'
import { useHat } from '../critter/useHat'
import { useHead } from '../critter/useHead'
import { hideNameplatesFrom, NAMEPLATE_POOL_SIZE, placeNameplate } from './nameplates'

/** Remote players are drawn this far in the past, so 10 Hz updates interpolate. */
const INTERP_DELAY_MS = 110
/** Faster than anyone can walk: for smoothing the steps round corners. */
const REACH = 14

/** Close enough to hear someone's emote (m). */
const EARSHOT = 16

const _v = new Vector3()
const _h = { x: 0, y: 0, z: 0 }

function lerpAngle(a, b, t) {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * t
}

/** Interpolates a remote player to `renderTime`. */
function interpolate(r, renderTime) {
  const { snaps } = r
  if (snaps.length === 0) return
  let i = snaps.length - 1
  while (i > 0 && snaps[i - 1].t > renderTime) i -= 1
  const b = snaps[i]
  const a = snaps[Math.max(0, i - 1)]
  const span = b.t - a.t
  const t = span > 0 ? Math.min(1, Math.max(0, (renderTime - a.t) / span)) : 1
  // Sent home, or up a stage: there at once, not gliding across the map.
  const jumped = Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) > 6
  if (jumped) r.position.set(b.x, b.y, b.z)
  else r.position.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
  // On another surface a heading means something else: no mixing the two.
  r.n = t < 0.5 ? a.n : b.n
  r.yaw = a.n === b.n ? lerpAngle(a.r, b.r, t) : t < 0.5 ? a.r : b.r
  // Drop snapshots we've moved past, keeping one to interpolate from.
  while (snaps.length > 2 && snaps[1].t < renderTime) snaps.shift()
}

/** Puts a name tag over `at`, if it's on screen; returns the next free tag. */
function writeNameplate(plate, name, at, distance, maxDistance, camera, size, uid, line) {
  if (plate >= NAMEPLATE_POOL_SIZE) return plate
  if (distance < maxDistance) {
    _v.copy(at).project(camera)
    if (_v.z < 1) {
      const fade = Math.min(1, (maxDistance - distance) / 6)
      placeNameplate(plate, name, (_v.x * 0.5 + 0.5) * size.width, (-_v.y * 0.5 + 0.5) * size.height, fade, uid, line)
      return plate + 1
    }
  }
  placeNameplate(plate, '', null)
  return plate + 1
}

/** One player's head, dressed as they are; plain until it loads, or if it can't. */
function RemoteHead({ player, look, hat }) {
  useHead(player.creature, { equipped: look?.equipped, proportions: look?.proportions })
  useHat(player.creature, hat)
  return <primitive object={player.creature.head} />
}

/**
 * Everyone else in the room: moves their centipedes from what the network said (drawn by
 * critter/Critters.jsx with yours), and puts their names over them. Nobody past the
 * preset's draw distance is drawn.
 */
export function RemotePlayers() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  // Who is here and what they wear: only changes as people come, go or dress up.
  const players = useSyncExternalStore(onRemotePlayersChange, roster)
  useEffect(() => () => hideNameplatesFrom(0), [])

  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)
    const settings = getQuality()
    const renderTime = performance.now() - INTERP_DELAY_MS
    let plate = 0
    for (const r of remotePlayers.values()) {
      const { creature, anim } = r
      interpolate(r, renderTime)
      headingVector(r.n, r.yaw, _h)
      // `anim` is news from ahead of where they're drawn: it starts a jump, landing ends it.
      const { x, y, z } = r.position
      const air = r.n === 0 && (anim === 'jump' || r.inAir) && y - groundUnder(x, z, y + 0.05) > 0.1 ? 1 : 0
      // They go splat too, for everyone to see.
      if (air) r.top = Math.max(r.top ?? y, y)
      else if (r.inAir && r.n === 0 && r.top - y > 0.6) squash(creature, r.top - y)
      if (!air) r.top = undefined
      r.inAir = air === 1
      const running = anim === 'run'
      if (running && !r.running) {
        // Onto a treadmill: stretched out behind it, as they see themselves.
        creature.chain.lay(r.position.x, r.position.y, r.position.z, 1, 0, r.layOnPad)
      }
      if (r.running && anim === 'jump') creature.chain.backing = true
      r.running = running
      const moved = creature.chain.advance(r.position.x, r.position.y, r.position.z, r.n, _h.x, _h.y, _h.z, air, dt, REACH)
      r.speed = r.speed * 0.85 + (moved / Math.max(dt, 1e-3)) * 0.15
      creature.phase += running ? RUN_SPEED * STRIDE * dt : moved * STRIDE + air * PADDLE * dt
      const going = running ? 1 : r.speed > 0.6 ? Math.min(1, 0.4 + r.speed / 9) : 0
      creature.stride += (going - creature.stride) * Math.min(1, 8 * dt)

      const distance = camera.position.distanceTo(r.position)
      if (creature.emote !== r.emote) {
        setEmote(creature, r.emote)
        if (r.emote && distance < EARSHOT) sfx.emote(r.emote, true)
      }
      creature.visible = distance < settings.remoteDrawDistance
      creature.hat.visible = distance < settings.hatDistance
      if (!creature.visible) continue
      // Just over the head and its hat, whichever way up they are.
      const up = creature.chain.up
      const over = 2.4 + creature.hatTall
      _v.set(r.position.x + up[0] * over, r.position.y + up[1] * over + 0.3, r.position.z + up[2] * over)
      // Up with a head that rears up.
      if (creature.posed > 0 && r.n === 0 && creature.head.visible) _v.y += Math.max(0, creature.head.matrix.elements[13] - r.position.y - NECK.y)
      plate = writeNameplate(plate, r.name, _v, distance, settings.remoteNameDistance, camera, size, r.uid, emoteById(r.emote)?.line)
    }
    hideNameplatesFrom(plate)
  })

  return players.map(({ player, look, hat, key }) => <RemoteHead key={key} player={player} look={look} hat={hat} />)
}

export default RemotePlayers
