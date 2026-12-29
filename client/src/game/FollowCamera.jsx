import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'

import { NORMALS } from '@shared/mover'
import { solidsNear } from '@shared/world'

import { getBloxityState } from '../bloxity/store'
import { placeLocalBubble } from './remote/nameplates'
import { runtime } from './runtime'
import { seeThrough } from './text/glyphs'

/** How far off the surface you're on the camera aims, along it and straight up. */
const LOOK_OUT = 1.1
const LOOK_UP = 0.8

const MIN_DISTANCE = 4.5
const MAX_DISTANCE = 26
/** Extra room for a longer body: metres per drawn segment past the first few. */
const LENGTH_ROOM = 0.16

// Pitch limits, in radians. Low enough to look up under a roof you hang from.
const MIN_PITCH = -0.75
const MAX_PITCH = 1.25

const DRAG_SENSITIVITY = 0.005
const TOUCH_SENSITIVITY = 0.007
const ZOOM_SENSITIVITY = 0.012

// Higher = snappier. Framerate-independent via the exp() smoothing below.
const LOOK_SMOOTHING = 11
/** How quickly the camera comes in when something is in the way, and goes back out. */
const PULL_IN = 18
const LET_OUT = 3
/** Kept this far off walls. */
const CLEARANCE = 0.45
/** Turning by itself (treadmills, roofs) waits this long after you last turned it (ms). */
const HANDS_OFF_MS = 2500

const _target = new Vector3()

/**
 * How far from (x, y, z) along unit (dx, dy, dz) the first solid is, up to `max`: the
 * camera stops short of it rather than looking at the inside of a wall.
 */
function clearDistance(x, y, z, dx, dy, dz, max) {
  const list = solidsNear(z)
  let nearest = max
  for (let i = 0; i < list.length; i += 1) {
    const s = list[i]
    let enter = 0
    let leave = nearest
    // One slab per axis.
    for (let axis = 0; axis < 3; axis += 1) {
      const from = axis === 0 ? x : axis === 1 ? y : z
      const along = axis === 0 ? dx : axis === 1 ? dy : dz
      const min = (axis === 0 ? s.minX : axis === 1 ? s.minY : s.minZ) - CLEARANCE
      const max_ = (axis === 0 ? s.maxX : axis === 1 ? s.maxY : s.maxZ) + CLEARANCE
      if (Math.abs(along) < 1e-6) {
        if (from <= min || from >= max_) {
          leave = -1
          break
        }
        continue
      }
      const a = (min - from) / along
      const b = (max_ - from) / along
      enter = Math.max(enter, Math.min(a, b))
      leave = Math.min(leave, Math.max(a, b))
      if (enter > leave) break
    }
    // (Starting inside one - right up against a wall - doesn't count as in the way.)
    if (enter <= leave && enter > 0.01 && enter < nearest) nearest = enter
  }
  return nearest
}

/** The short way round from angle `a` to `b`. */
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/**
 * Third-person orbit camera around the player.
 *
 * Mouse: drag (either button) orbits, wheel zooms. Touch: one-finger drag orbits (the
 * joystick owns the left side of the screen as a separate element), pinch zooms.
 *
 * It keeps clear of walls, drops under roofs you hang from, and swings round behind you
 * on a treadmill. Drag speed is scaled by the player's Bloxity camera_sensitivity
 * setting. Also places your own chat bubble each frame, once the camera has moved.
 */
export function FollowCamera() {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const lookAt = useRef(new Vector3())
  const initialised = useRef(false)
  const shownDistance = useRef(8)
  const shownPitch = useRef(0.36)

  useEffect(() => {
    const el = gl.domElement
    if (!el) return undefined

    /** pointerId -> last { x, y } */
    const pointers = new Map()
    let pinchDistance = 0

    const orbit = runtime.camera

    const onPointerDown = (e) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      el.setPointerCapture?.(e.pointerId)
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        pinchDistance = Math.hypot(a.x - b.x, a.y - b.y)
      }
    }

    const onPointerMove = (e) => {
      const last = pointers.get(e.pointerId)
      if (!last) return

      if (pointers.size >= 2) {
        last.x = e.clientX
        last.y = e.clientY
        const [a, b] = [...pointers.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        orbit.distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, orbit.distance - (d - pinchDistance) * 0.04))
        pinchDistance = d
        return
      }

      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      last.x = e.clientX
      last.y = e.clientY
      const sensitivity =
        (e.pointerType === 'touch' ? TOUCH_SENSITIVITY : DRAG_SENSITIVITY) * getBloxityState().cameraSensitivity
      orbit.yaw -= dx * sensitivity
      orbit.pitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, orbit.pitch + dy * sensitivity))
      orbit.touchedAt = performance.now()
    }

    const endDrag = (e) => {
      pointers.delete(e.pointerId)
      el.releasePointerCapture?.(e.pointerId)
    }

    const onWheel = (e) => {
      // Without this the page scrolls behind the canvas.
      e.preventDefault()
      orbit.distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, orbit.distance + e.deltaY * ZOOM_SENSITIVITY))
    }

    // Right-dragging otherwise opens the browser context menu mid-orbit.
    const onContextMenu = (e) => e.preventDefault()

    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', endDrag)
    el.addEventListener('pointercancel', endDrag)
    el.addEventListener('contextmenu', onContextMenu)
    // passive:false is required for preventDefault() on wheel to take effect.
    el.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerup', endDrag)
      el.removeEventListener('pointercancel', endDrag)
      el.removeEventListener('contextmenu', onContextMenu)
      el.removeEventListener('wheel', onWheel)
    }
  }, [gl])

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const orbit = runtime.camera
    const { position: p, mover, pad } = runtime.player
    const normal = NORMALS[mover.n]
    _target.set(p.x + normal[0] * LOOK_OUT, p.y + normal[1] * LOOK_OUT + LOOK_UP, p.z + normal[2] * LOOK_OUT)

    const handsOff = performance.now() - orbit.touchedAt > HANDS_OFF_MS
    // Behind you, a little to the side, while you run on a treadmill.
    if (pad >= 0 && handsOff) orbit.yaw += turnTo(orbit.yaw, -Math.PI / 2 + 0.35) * (1 - Math.exp(-3 * delta))
    // Under a roof: from below, or there'd be nothing but roof to see.
    const wantPitch = mover.n === 5 ? Math.min(orbit.pitch, -0.12) : mover.mode === 'climb' ? Math.min(orbit.pitch, 0.3) : orbit.pitch

    if (orbit.snap) {
      orbit.snap = false
      initialised.current = false
    }
    const fresh = !initialised.current
    initialised.current = true

    shownPitch.current += (wantPitch - shownPitch.current) * (fresh ? 1 : 1 - Math.exp(-6 * delta))
    if (fresh) lookAt.current.copy(_target)
    else lookAt.current.lerp(_target, 1 - Math.exp(-LOOK_SMOOTHING * delta))

    // Spherical -> cartesian. yaw 0 puts the camera south of the player, looking north.
    const cos = Math.cos(shownPitch.current)
    const dx = Math.sin(orbit.yaw) * cos
    const dy = Math.sin(shownPitch.current)
    const dz = Math.cos(orbit.yaw) * cos
    const long = Math.max(0, runtime.creature.shown - 5) * LENGTH_ROOM
    const want = Math.min(MAX_DISTANCE, orbit.distance + long)
    const at = lookAt.current
    const clear = clearDistance(at.x, at.y, at.z, dx, dy, dz, want)
    const d = shownDistance.current
    shownDistance.current = fresh ? clear : d + (clear - d) * (1 - Math.exp(-(clear < d ? PULL_IN : LET_OUT) * delta))

    // A stage's big lettering between you and the camera would hide you as you climb.
    const veil = mover.mode === 'climb' ? shownDistance.current * 0.75 : 0
    seeThrough.value += (veil - seeThrough.value) * (1 - Math.exp(-5 * delta))

    camera.position.set(at.x + dx * shownDistance.current, at.y + dy * shownDistance.current, at.z + dz * shownDistance.current)
    camera.lookAt(at)
    camera.updateMatrixWorld()
    placeLocalBubble(camera, state.size.width, state.size.height)
  })

  return null
}

export default FollowCamera
