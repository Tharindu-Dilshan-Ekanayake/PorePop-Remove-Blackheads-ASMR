import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, CanvasTexture, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, SRGBColorSpace } from 'three'

import { BOARD, LEADERBOARDS } from '@shared/world'

import { useGame } from '../../store/game'
import { getQuality } from '../../store/quality'
import { runtime } from '../runtime'
import { boardRows } from './boards'
import { BOARD_LOOKS } from './lobby'

const FONT = '"Fredoka One", "Arial Rounded MT Bold", sans-serif'
/** Boards across and down the texture: a quarter of it each, one to spare. */
const GRID = 2
/** Out of sight from this far up the climb. */
const HIDDEN_FROM_Z = -90

const outlined = (ctx, text, x, y, size, fill) => {
  ctx.font = `${size}px ${FONT}`
  ctx.lineWidth = size * 0.2
  ctx.strokeText(text, x, y)
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
}

/** Draws every board into its quarter of the canvas. */
function drawBoards(canvas, leaderboards, profile) {
  const ctx = canvas.getContext('2d')
  const w = canvas.width / GRID
  const h = canvas.height / GRID
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#1b1b1f'
  ctx.textBaseline = 'middle'
  LEADERBOARDS.forEach((board, i) => {
    const look = BOARD_LOOKS[board.id]
    ctx.save()
    ctx.translate((i % GRID) * w, Math.floor(i / GRID) * h)
    ctx.beginPath()
    ctx.rect(0, 0, w, h)
    ctx.clip()
    ctx.fillStyle = look.face
    ctx.fillRect(0, 0, w, h)
    // The board is taller than its quarter of the texture: drawn squashed, shown right.
    ctx.scale(1, BOARD.w / BOARD.h)
    const tall = (h * BOARD.h) / BOARD.w

    ctx.textAlign = 'center'
    const title = w * 0.125
    outlined(ctx, look.title, w / 2, title * 0.95, title, '#ffffff')

    const top = title * 1.9
    const rowH = (tall - top - w * 0.04) / 10
    const rows = boardRows(leaderboards, profile, board.id)
    for (let r = 0; r < 10; r += 1) {
      const y = top + r * rowH
      ctx.fillStyle = r % 2 ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 255, 255, 0.2)'
      ctx.fillRect(w * 0.04, y + rowH * 0.06, w * 0.92, rowH * 0.88)
      const row = rows[r]
      if (!row) continue
      const size = rowH * 0.6
      const mid = y + rowH / 2
      ctx.textAlign = 'left'
      outlined(ctx, `${r + 1}`, w * 0.07, mid, size, ['#ffe53b', '#e6eef7', '#ffb27a'][r] ?? '#ffffff')
      outlined(ctx, row.name.length > 13 ? `${row.name.slice(0, 12)}…` : row.name, w * 0.19, mid, size, '#ffffff')
      ctx.textAlign = 'right'
      outlined(ctx, row.text, w * 0.93, mid, size, '#fff27a')
    }
    ctx.restore()
  })
}

/**
 * The words on the three leaderboards in the yard (their frames are part of the lobby's
 * blocks): one mesh on one canvas texture, redrawn when the boards update, once a minute.
 */
export function Leaderboards() {
  const leaderboards = useGame((s) => s.leaderboards)
  const name = useGame((s) => s.profile.name)
  const rebirths = useGame((s) => s.profile.rebirths)
  const wins = useGame((s) => s.profile.stats.totalWins)
  const playable = useGame((s) => s.playable)
  const ref = useRef(null)

  const { canvas, texture, geometry, material } = useMemo(() => {
    const face = document.createElement('canvas')
    face.width = face.height = Math.min(1024, getQuality().maxTexture)
    const map = new CanvasTexture(face)
    map.colorSpace = SRGBColorSpace
    map.minFilter = LinearMipmapLinearFilter
    map.magFilter = LinearFilter
    map.anisotropy = 4

    const positions = []
    const uvs = []
    const index = []
    LEADERBOARDS.forEach((b, i) => {
      const left = b.x - (b.face * BOARD.w) / 2
      const right = b.x + (b.face * BOARD.w) / 2
      const z = b.z + b.face * 0.62
      const y0 = 1.95
      const y1 = y0 + BOARD.h
      const u0 = (i % GRID) / GRID
      const v1 = 1 - Math.floor(i / GRID) / GRID
      const u1 = u0 + 1 / GRID
      const v0 = v1 - 1 / GRID
      positions.push(left, y0, z, right, y0, z, right, y1, z, left, y1, z)
      uvs.push(u0, v0, u1, v0, u1, v1, u0, v1)
      const k = i * 4
      index.push(k, k + 1, k + 2, k, k + 2, k + 3)
    })
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
    g.setIndex(index)
    return { canvas: face, texture: map, geometry: g, material: new MeshBasicMaterial({ map }) }
  }, [])
  useEffect(
    () => () => {
      texture.dispose()
      geometry.dispose()
      material.dispose()
    },
    [texture, geometry, material],
  )

  useEffect(() => {
    // Not needed to start playing: drawn once the game is on screen.
    if (!playable) return undefined
    let cancelled = false
    document.fonts?.load(`32px ${FONT}`).finally(() => {
      if (cancelled) return
      drawBoards(canvas, leaderboards, useGame.getState().profile)
      texture.needsUpdate = true
    })
    return () => {
      cancelled = true
    }
  }, [canvas, texture, playable, leaderboards, name, rebirths, wins])

  useFrame(() => {
    if (ref.current) ref.current.visible = playable && runtime.player.position.z > HIDDEN_FROM_Z
  })

  return <mesh ref={ref} geometry={geometry} material={material} />
}

export default Leaderboards
