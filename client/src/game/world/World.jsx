import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'

import { sectionAt } from '@shared/world'

import { useGame } from '../../store/game'
import { useQuality } from '../../store/quality'
import { asToyInstance, BlockSet, disposeBlocks, PropBuilder } from '../blocks'
import { sharedMaterials, toyTime } from '../materials'
import { runtime, worldTime } from '../runtime'
import { glyphsReady, textMaterial } from '../text/glyphs'
import { TextBuilder } from '../text/TextBuilder'
import { buildBodySigns, buildLobby } from './lobby'

/** From this far up the climb the yard is below the fog: not drawn at all. */
const LOBBY_GONE = 3

const disposeText = (meshes) => {
  for (const mesh of meshes) mesh.geometry.dispose()
}

/**
 * The lobby: every box in one InstancedMesh (and those whose pattern moves in another),
 * every round thing merged into one mesh, the ground, and the lettering as two on the shared
 * glyph texture. Six draw calls in all, plus one for the signs that change as you unlock
 * bodies.
 */
export function World() {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const labelDistance = useQuality((s) => s.settings.labelDistance)
  const bodies = useGame((s) => s.profile.bodies)
  const owned = bodies.join()
  const groupRef = useRef(null)
  const [lettered, setLettered] = useState(false)

  useFrame((state) => {
    // The clock of every animated pattern in the game.
    toyTime.value = state.clock.elapsedTime
    runtime.time = worldTime()
    if (groupRef.current) groupRef.current.visible = sectionAt(runtime.player.position.z) < LOBBY_GONE
  })

  useEffect(() => {
    let cancelled = false
    glyphsReady().then(() => !cancelled && setLettered(true))
    return () => {
      cancelled = true
    }
  }, [])
  useEffect(() => {
    textMaterial('billboard').uniforms.uMaxDistance.value = labelDistance
  }, [labelDistance])

  const { blocks, props, floor, words } = useMemo(() => {
    performance.mark('pp:world-start')
    const set = new BlockSet()
    const round = new PropBuilder()
    const text = new TextBuilder()
    const ground = buildLobby(set, round, text)
    const { toy } = sharedMaterials()
    const out = { blocks: set.buildAll(), props: asToyInstance(round.build(), toy), floor: asToyInstance(ground, toy), words: text }
    performance.mark('pp:world-end')
    return out
  }, [])
  useEffect(
    () => () => {
      blocks.forEach(disposeBlocks)
      for (const mesh of [props, floor]) {
        mesh.geometry.dispose()
        mesh.dispose()
      }
    },
    [blocks, props, floor],
  )

  const lettering = useMemo(() => (lettered ? words.build() : []), [lettered, words])
  useEffect(() => () => disposeText(lettering), [lettering])

  const signs = useMemo(() => {
    if (!lettered) return []
    const text = new TextBuilder()
    buildBodySigns(text, owned.split(','))
    return text.build()
  }, [lettered, owned])
  useEffect(() => () => disposeText(signs), [signs])

  return (
    <group ref={groupRef}>
      {blocks.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} castShadow={shadows} receiveShadow={shadows} />
      ))}
      <primitive object={props} castShadow={shadows} />
      {/* After all that stands on it: what is hidden is never painted. */}
      <primitive object={floor} receiveShadow={shadows} renderOrder={0.5} />
      {[...lettering, ...signs].map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  )
}

export default World
