import { useEffect, useMemo } from 'react'
import { BoxGeometry, MeshLambertMaterial } from 'three'

import { SECTIONS } from '@shared/world'

import { useGame } from '../../store/game'
import { Builder } from '../critter/bodies'

const POST_X = 10.4
const COLS = 16
const CELL = 1.3

/** Two posts and a chequered banner between them. */
function gate() {
  const b = new Builder()
  const box = new BoxGeometry(1, 1, 1)
  for (const side of [-1, 1]) {
    b.at(box, [side * (POST_X + 0.25), 3.9, 0], [0.5, 8, 0.5], '#ee4751')
    b.at(box, [side * (POST_X + 0.25), 8.1, 0], [0.9, 0.5, 0.9], '#ffd23a')
  }
  for (let i = 0; i < COLS; i += 1) {
    for (let row = 0; row < 2; row += 1) b.at(box, [(i - (COLS - 1) / 2) * CELL, 5.6 + row * CELL, 0], [CELL, CELL, 0.18], (i + row) % 2 ? '#fbf9f2' : '#23232b')
  }
  box.dispose()
  const geometry = b.build()
  geometry.deleteAttribute('aPart')
  return geometry
}

/** Where the race you're in ends: one draw call, and only while you're in it. */
export function FinishLine() {
  const finish = useGame((s) => (s.race?.running ? s.race.finish : -1))
  return finish < 0 ? null : <Gate section={SECTIONS[finish]} />
}

function Gate({ section }) {
  // The same kind of material as the bodies on the shelves: its shader is there already.
  const [geometry, material] = useMemo(() => [gate(), new MeshLambertMaterial({ vertexColors: true })], [])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  return <mesh geometry={geometry} material={material} position={[0, section.y0, section.z0 - 2]} />
}

export default FinishLine
