import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Matrix4, Quaternion, Vector3 } from 'three'

import { sectionAt, SECTIONS } from '@shared/world'

import { useQuality } from '../../store/quality'
import { BlockSet, createToyInstances, disposeBlocks } from '../blocks'
import { sharedMaterials } from '../materials'
import { runtime } from '../runtime'
import { glyphsReady } from '../text/glyphs'
import { TextBuilder } from '../text/TextBuilder'
import FinishLine from './FinishLine'
import Movers from './Movers'
import { buildSection, trophyGeometry, trophySpots } from './stages'

/** Sections drawn below and above the one you're on. */
const BELOW = 1
const ABOVE = 2
const CHECK_MS = 200

const _m = new Matrix4()
const _q = new Quaternion()
const _p = new Vector3()
const _s = new Vector3(1, 1, 1)
const _up = new Vector3(0, 1, 0)

/** One slice of the climb: its boxes, any glass, and its lettering. Freed when it goes. */
function Section({ index, lettered }) {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const { blocks, glass, text } = useMemo(() => {
    const set = new BlockSet()
    const clear = new BlockSet()
    const words = new TextBuilder()
    buildSection(index, set, clear, words)
    return { blocks: set.buildAll(), glass: clear.count ? clear.build(sharedMaterials().glass) : null, text: words }
  }, [index])
  useEffect(
    () => () => {
      blocks.forEach(disposeBlocks)
      disposeBlocks(glass)
    },
    [blocks, glass],
  )
  const words = useMemo(() => (lettered ? text.build() : []), [lettered, text])
  useEffect(
    () => () => {
      for (const mesh of words) mesh.geometry.dispose()
    },
    [words],
  )
  return (
    <>
      {blocks.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} castShadow={shadows} receiveShadow={shadows} />
      ))}
      {glass && <primitive object={glass} renderOrder={2} />}
      {words.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  )
}

/** The trophies turning over the WIN pads of every section in sight: one draw call. */
function Trophies({ from, to }) {
  const ref = useRef(null)
  const spots = useMemo(() => {
    const out = []
    for (let i = from; i <= to; i += 1) out.push(...trophySpots(i))
    return out
  }, [from, to])
  const mesh = useMemo(() => createToyInstances(trophyGeometry(), sharedMaterials().toy, 6 * (BELOW + ABOVE + 1)), [])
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
    const t = state.clock.elapsedTime
    for (let i = 0; i < spots.length; i += 1) {
      const [x, y, z] = spots[i]
      _q.setFromAxisAngle(_up, t * 1.8 + i * 1.3)
      instanced.setMatrixAt(i, _m.compose(_p.set(x, y + Math.sin(t * 2 + i) * 0.14, z), _q, _s))
    }
    instanced.count = spots.length
    instanced.instanceMatrix.needsUpdate = true
  })
  return <primitive ref={ref} object={mesh} />
}

/**
 * The climb. Only the stages round you exist at any time: the one you're on, the one
 * below and the next two. The rest are built as you get near and freed as you leave.
 */
export function Climb() {
  const [here, setHere] = useState(() => sectionAt(runtime.player.position.z))
  const [lettered, setLettered] = useState(false)

  useEffect(() => {
    const id = setInterval(() => setHere(sectionAt(runtime.player.position.z)), CHECK_MS)
    let cancelled = false
    glyphsReady().then(() => !cancelled && setLettered(true))
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  const from = Math.max(0, here - BELOW)
  const to = Math.min(SECTIONS.length - 1, here + ABOVE)
  const shown = []
  for (let i = from; i <= to; i += 1) shown.push(i)
  return (
    <>
      {shown.map((i) => (
        <Section key={i} index={i} lettered={lettered} />
      ))}
      <Trophies from={from} to={to} />
      <FinishLine />
      <Movers from={from} to={to} />
    </>
  )
}

export default Climb
