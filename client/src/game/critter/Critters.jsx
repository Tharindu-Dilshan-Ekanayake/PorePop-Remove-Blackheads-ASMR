import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import { BODIES } from '@shared/balance'
import { BODY_STANDS, inLobby, STAND } from '@shared/world'

import { MAX_PLAYERS } from '../../store/game'
import { useQuality } from '../../store/quality'
import { runtime } from '../runtime'
import { shadowGeometry, standingPose, wholeBodyGeometry } from './bodies'
import { CreaturePool } from './creatures'
import { critterMaterials } from './critterMaterial'

/** The bodies on show, by preset detail: how many segments, and how finely made. */
const SHELF = { LOW: { count: 4, detail: 'LOW' }, MEDIUM: { count: 5, detail: 'LOW' }, HIGH: { count: 5, detail: 'MEDIUM' } }
/** How far up the climb the shelves are out of sight. */
const HIDDEN_FROM_Z = -90

/** A soft shadow at each of `matrices`, as under the players' segments. */
function shelfShadows(matrices) {
  const geometry = shadowGeometry()
  const standing = new Float32Array(matrices.length * 4)
  for (let i = 0; i < matrices.length; i += 1) standing[i * 4 + 3] = 1
  geometry.setAttribute('aGait', new InstancedBufferAttribute(standing, 4))
  const mesh = new InstancedMesh(geometry, critterMaterials().shadow, matrices.length)
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
  mesh.computeBoundingSphere()
  mesh.renderOrder = 1
  return mesh
}

/**
 * The bodies on their stands: twelve on the shelves in one mesh, three premium turning.
 * Their shadows are soft discs on every preset: they never walk, and the sun's shadow
 * would draw them all a second time.
 */
function Shelves() {
  const level = useQuality((s) => s.settings.critterDetail)
  const groupRef = useRef(null)
  const turning = useRef([])
  const { shelf, premium, material, discs } = useMemo(() => {
    const { count, detail } = SHELF[level]
    const pieces = []
    const special = []
    const under = []
    BODY_STANDS.forEach((stand, i) => {
      const { id } = BODIES[i]
      if (stand.premium) {
        special.push({ id, stand, geometry: wholeBodyGeometry(id, detail, count, standingPose(count, { scale: 1.1 })) })
        under.push(new Matrix4().makeScale(count * 0.6, 1, count * 0.6).setPosition(stand.x, 0.3, stand.z))
      } else {
        const pose = standingPose(count, { x: stand.x, y: STAND.h, z: stand.z - 0.3, scale: 1.12 })
        pieces.push(wholeBodyGeometry(id, detail, count, pose))
        under.push(...pose)
      }
    })
    const merged = mergeGeometries(pieces, false)
    for (const piece of pieces) piece.dispose()
    merged.computeBoundingSphere()
    return { shelf: merged, premium: special, material: new MeshLambertMaterial({ vertexColors: true }), discs: shelfShadows(under) }
  }, [level])
  useEffect(
    () => () => {
      shelf.dispose()
      for (const { geometry } of premium) geometry.dispose()
      material.dispose()
      discs.geometry.dispose()
      discs.dispose()
    },
    [shelf, premium, material, discs],
  )
  useFrame((state) => {
    if (!groupRef.current) return
    const show = runtime.player.position.z > HIDDEN_FROM_Z
    groupRef.current.visible = show
    if (!show || !inLobby(runtime.player.position.z)) return
    for (const mesh of turning.current) if (mesh) mesh.rotation.y = state.clock.elapsedTime * 0.7
  })
  return (
    <group ref={groupRef}>
      <mesh geometry={shelf} material={material} />
      <primitive object={discs} />
      {premium.map(({ id, stand, geometry }, i) => (
        <mesh
          key={id}
          ref={(mesh) => {
            turning.current[i] = mesh
          }}
          geometry={geometry}
          material={material}
          position={[stand.x, 0.3, stand.z]}
        />
      ))}
    </group>
  )
}

/**
 * Everybody's centipede. Whoever moves them has already run this frame (Player,
 * RemotePlayers); this lays out their segments and uploads them (creatures.js).
 */
export function Critters() {
  const camera = useThree((s) => s.camera)
  const settings = useQuality((s) => s.settings)
  const pool = useMemo(() => new CreaturePool(settings, MAX_PLAYERS, settings.shadows === 'realtime'), [settings])
  useEffect(() => () => pool.dispose(), [pool])

  useFrame((state, delta) => {
    pool.draw(camera, Math.min(delta, 0.05), state.clock.elapsedTime)
  })

  return (
    <>
      <primitive object={pool.group} />
      <Shelves />
    </>
  )
}

export default Critters
