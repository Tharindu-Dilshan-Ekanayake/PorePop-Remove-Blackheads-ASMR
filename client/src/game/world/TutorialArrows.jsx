import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { ExtrudeGeometry, Matrix4, Shape, Vector3 } from 'three'

import { BODY_STANDS, inLobby, LOBBY, PAD, SECTIONS, STAGES, TREADMILL, treadmillZ } from '@shared/world'

import { getGame, guideStep } from '../../store/game'
import { createToyInstances, PropBuilder } from '../blocks'
import { sharedMaterials, STYLE } from '../materials'
import { runtime } from '../runtime'

const MAX_ARROWS = 14
const GAP = 2.6
/** Off the surface they lie on. */
const LIFT = 0.14

/** From the foot of the first wall to its top. */
const CLIMB = [[0, STAGES[0].y0, STAGES[0].z1], [0, STAGES[0].y1, STAGES[0].z1]]

/** The way to each tutorial step's goal, corner by corner. */
const WAYS = {
  train: [[TREADMILL.x, 0, treadmillZ(0)]],
  climb: CLIMB,
  pad: [...CLIMB, [PAD.x, SECTIONS[1].y0, SECTIONS[1].z0 - PAD.z]],
  body: [[BODY_STANDS[1].x, 0, BODY_STANDS[1].z + 3]],
}
/** These stay in the yard: no arrows to them from up the climb. */
const LOBBY_ONLY = ['train', 'body']

const _m = new Matrix4()
const _from = new Vector3()
const _to = new Vector3()
const _dir = new Vector3()
const _up = new Vector3()
const _side = new Vector3()
const _scale = new Vector3()

/** A white arrow lying flat, pointing along +Z. */
function arrowGeometry() {
  const shape = new Shape()
  const outline = [[0, 0.95], [0.85, 0.05], [0.36, 0.05], [0.36, -0.8], [-0.36, -0.8], [-0.36, 0.05], [-0.85, 0.05]]
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  const flat = new ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }).rotateX(Math.PI / 2)
  const p = new PropBuilder()
  p.add(flat, { color: '#ffffff', style: STYLE.GLOW })
  flat.dispose()
  return p.build()
}

/** Has the player got as far as corner (x, y, z) of the way? Everything leads up and north. */
const passed = (player, [, y, z]) => player.z < z + 1.2 && player.y > y - 0.8

/**
 * White arrows along the floor and up the walls to the current tutorial goal, marching
 * towards it, gone once you're there.
 */
export function TutorialArrows() {
  const ref = useRef(null)
  const mesh = useMemo(() => createToyInstances(arrowGeometry(), sharedMaterials().toy, MAX_ARROWS), [])
  useEffect(
    () => () => {
      mesh.geometry.dispose()
      mesh.dispose()
    },
    [mesh],
  )

  useFrame((state) => {
    const instanced = ref.current
    if (!instanced) return
    const id = guideStep(getGame())?.id
    const way = WAYS[id]
    const { position: player, pad, frozen } = runtime.player
    let count = 0
    if (way && pad < 0 && !frozen && (inLobby(player.z) || !LOBBY_ONLY.includes(id))) {
      let next = 0
      while (next < way.length - 1 && passed(player, way[next])) next += 1
      _from.copy(player)
      // March towards the goal: every arrow a step on, the first one fading in.
      let d = 1.8 + ((state.clock.elapsedTime * 3) % GAP)
      for (let i = next; i < way.length && count < MAX_ARROWS; i += 1) {
        _to.fromArray(way[i])
        // Mostly upwards is up a wall, which faces south; the rest is floor.
        const wall = Math.abs(_to.y - _from.y) > 2
        if (wall) _to.z = _from.z = Math.min(_from.z, way[i][2])
        else _from.y = _to.y
        _dir.subVectors(_to, _from)
        const length = _dir.length()
        if (length < 0.5) continue
        _dir.divideScalar(length)
        _up.set(0, wall ? 0 : 1, wall ? 1 : 0)
        _side.crossVectors(_up, _dir)
        const last = i === way.length - 1
        while (d < length - (last ? 1.2 : 0) && count < MAX_ARROWS) {
          const near = i === next ? Math.min(1, (d - 1.4) / 1.5) : 1
          const scale = Math.max(0.01, near * (last ? Math.min(1, (length - d) / 2) : 1))
          _m.makeBasis(_side, _up, _dir).scale(_scale.setScalar(scale))
          const z = _from.z + _dir.z * d
          // The yard is a step lower than the first stage's lawn.
          const y = !wall && z > LOBBY.minZ ? 0 : _from.y + _dir.y * d
          _m.setPosition(_from.x + _dir.x * d, y + _up.y * LIFT, z + _up.z * LIFT)
          instanced.setMatrixAt(count, _m)
          count += 1
          d += GAP
        }
        d -= length
        _from.copy(_to)
      }
    }
    instanced.count = count
    if (count) instanced.instanceMatrix.needsUpdate = true
  })

  return <primitive ref={ref} object={mesh} />
}

export default TutorialArrows
