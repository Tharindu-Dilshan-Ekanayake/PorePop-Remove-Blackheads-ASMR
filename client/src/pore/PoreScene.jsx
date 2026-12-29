import { useEffect, useRef, useState } from 'react'
import { NoToneMapping, PerspectiveCamera, Scene, WebGLRenderer } from 'three'

import { RENDER_SCALES, useQuality } from '../store/quality'
import { photograph } from './engine/photo'
import { FOV, Spa } from './engine/Spa'
import { live } from './live'
import { picsMissing, usePics } from './pics'
import { LOOK, TONES } from './rules'
import { keepNotes, useSpa } from './store'

/** Frames closer together than this (ms) are left out: a 120 Hz screen gets 60, and a phone stays cool. */
const TOO_SOON = 10

const pixels = ({ settings, renderStep }) => Math.min(window.devicePixelRatio || 1, settings.dpr) * RENDER_SCALES[renderStep]

/** What the player picked, handed to the spa. */
function hand(spa, s) {
  // In a rush everyone has the same plain tools.
  spa.setTool(s.tool, s.rush ? 0 : (s.owned[s.tool] ?? 0))
  spa.setStyle({ mask: LOOK.mask[s.look.mask], nail: LOOK.nail[s.look.nail], hat: s.look.hat === 'towel' ? null : s.look.hat })
  spa.showTray(s.tray)
  spa.setHandTone(TONES.find((t) => t.id === s.handTone) ?? TONES[1])
  spa.orbitOnly = s.orbit
  spa.above = s.above
  spa.locked = Boolean(s.panel || (s.rush && s.rush.phase !== 'go'))
  spa.rush = Boolean(s.rush)
  spa.stir()
}

/**
 * The 3D view in one box: renderer, camera, the spa and its frames. No React in here, and no
 * library between the game and three.js. `box`: the element to fill. Returns {seat, stop}.
 */
function openView(box, onLost) {
  const { settings, antialias } = useQuality.getState()
  const gl = new WebGLRenderer({ antialias, alpha: true, powerPreference: 'high-performance', stencil: false })
  gl.toneMapping = NoToneMapping
  gl.setClearColor(0x000000, 0)
  // Stats are read for a whole frame: painting and the scene together.
  gl.info.autoReset = false
  const canvas = gl.domElement
  canvas.style.cssText = 'display:block;touch-action:none'
  box.append(canvas)
  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.05, 60)
  const spa = (live.spa = new Spa(scene, camera, canvas, settings))
  let stopped = false

  const fit = () => {
    const w = box.clientWidth
    const h = box.clientHeight
    if (!w || !h) return
    gl.setPixelRatio(pixels(useQuality.getState()))
    gl.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    spa.stir()
    // A canvas is empty after a change of size: filled again before anyone sees.
    if (spa.client && live.shown) gl.render(scene, camera)
  }
  fit()
  const sizes = new ResizeObserver(fit)
  sizes.observe(box)
  const offQuality = useQuality.subscribe((s, was) => s.renderStep !== was.renderStep && fit())

  keepNotes((who) => (spa.client === who ? spa.notes() : null))
  // A new version or polish gets a new picture; the scene is drawn again before anyone sees.
  const takePics = (s = useSpa.getState()) => {
    const list = spa.hands ? picsMissing(s) : []
    if (!list.length) return
    usePics.setState(photograph(gl, spa, list))
    gl.render(scene, camera)
  }
  hand(spa, useSpa.getState())
  const offStore = useSpa.subscribe((s, was) => {
    if (s.tool !== was.tool || s.owned !== was.owned || s.orbit !== was.orbit || s.panel !== was.panel || s.handTone !== was.handTone || s.look !== was.look || s.tray !== was.tray || s.above !== was.above || s.rush?.phase !== was.rush?.phase) {
      hand(spa, s)
      takePics(s)
    }
    live.shown = s.screen === 'play'
  })
  live.shown = useSpa.getState().screen === 'play'
  if (new URLSearchParams(window.location.search).has('debug')) window.__pore = { spa, gl, useSpa, useQuality, live }

  let last = 0
  let drew = false
  let raf = 0
  const frame = (now) => {
    raf = requestAnimationFrame(frame)
    if (now - last < TOO_SOON) return
    const ms = now - last
    last = now
    // Behind the cover there's nothing to see.
    if (!live.shown) return
    gl.info.reset()
    // A picture that would come out the same isn't drawn again.
    const draw = spa.update(gl, Math.min(ms / 1000, 0.05))
    if (draw) {
      gl.render(scene, camera)
      live.calls = gl.info.render.calls
      live.triangles = gl.info.render.triangles
      live.maxCalls = Math.max(live.maxCalls, live.calls)
      live.maxTriangles = Math.max(live.maxTriangles, live.triangles)
      live.drawn++
      // For the frame rate: only from one drawn frame to the next.
      if (drew) {
        live.timed++
        live.spent += ms
      }
    }
    drew = draw
    live.frames++
    live.afterFrame?.(spa)
  }
  raf = requestAnimationFrame(frame)

  const lose = (e) => {
    e.preventDefault()
    if (!stopped) setTimeout(() => !stopped && onLost(), 600)
  }
  canvas.addEventListener('webglcontextlost', lose)

  return {
    /** Puts someone in the chair, every shader ready; resolves to false if someone else came first. */
    async seat(client) {
      // After a change of graphics the same client comes back as they were.
      const saved = live.notes?.client === client ? live.notes.pores : useSpa.getState().pores
      if (!(await spa.seat(client, saved)) || stopped) return false
      spa.moveCamera(0)
      // Every shader is made now, behind the loading screen, tools and hands included.
      const hidden = []
      scene.traverse((o) => {
        if (o.isMesh && !o.visible) hidden.push(o)
      })
      hidden.forEach((o) => (o.visible = true))
      await gl.compileAsync(scene, camera).catch(() => {})
      if (stopped || spa.client !== client) return false
      // And drawn once: some drivers only finish a shader when it's first used.
      spa.warmPaint(gl)
      gl.render(scene, camera)
      hidden.forEach((o) => (o.visible = false))
      takePics()
      gl.render(scene, camera)
      spa.stir()
      return true
    },
    stop() {
      stopped = true
      cancelAnimationFrame(raf)
      sizes.disconnect()
      offQuality()
      offStore()
      keepNotes(null)
      // For the next view, after a change of graphics or a lost context.
      if (spa.pores.length) live.notes = { client: spa.client, pores: spa.notes() }
      spa.dispose()
      if (live.spa === spa) live.spa = null
      const gone = gl.getContext().isContextLost()
      gl.dispose()
      if (!gone) gl.forceContextLoss()
      canvas.remove()
    },
  }
}

export default function PoreScene({ onReady, onFail }) {
  const rebuild = useQuality((s) => s.rebuild)
  const client = useSpa((s) => s.client)
  const [lost, setLost] = useState(0)
  const box = useRef(null)
  const view = useRef(null)

  useEffect(() => {
    try {
      view.current = openView(box.current, () => setLost((n) => n + 1))
    } catch (err) {
      console.error('[porepop] no 3D here:', err)
      onFail()
      return undefined
    }
    return () => {
      view.current.stop()
      view.current = null
    }
  }, [rebuild, lost, onFail])

  useEffect(() => {
    if (!client || !view.current) return undefined
    let on = true
    view.current
      .seat(client)
      .then((ok) => ok && on && onReady(client))
      .catch((err) => {
        console.error('[porepop] could not load the face:', err)
        if (on) onFail()
      })
    return () => {
      on = false
    }
  }, [client, rebuild, lost, onReady, onFail])

  return <div ref={box} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }} />
}
