import './pore.css'

import { lazy, Suspense, useCallback, useEffect, useState } from 'react'

import { useQuality } from '../store/quality'
import ErrorBoundary from '../ui/ErrorBoundary'
import { file } from './engine/files'
import { live } from './live'
import { syncBoards } from './online'
import { loadingDone, startPlatform } from './platform'
import { clientOf, filesOf, FIRST_PICK, GUIDE, LOOK } from './rules'
import { playAir, prepareSound, setAirVolume, setVolume, wakeSound } from './sound'
import { digest, runRush, useSpa, write } from './store'
import Cover from './ui/Cover'
import { showGain } from './ui/gains'
import Hud from './ui/Hud'
import Panels from './ui/Panels'

const loadScene = () => import('./PoreScene')
const PoreScene = lazy(loadScene)

/** Ten times a second: what happened in the 3D view goes into the store. */
function useTicker(on) {
  useEffect(() => {
    if (!on) return undefined
    const t = setInterval(() => {
      const { spa } = live
      if (!spa?.client || !spa.pores.length || spa.client !== useSpa.getState().client) return
      const events = spa.events.splice(0)
      for (const e of events) if (e.type === 'pop') showGain(e.x, e.y, e.coins)
      const todo = spa.todo()
      if (!todo) spa.glow = true
      digest(events, spa.counts(), todo, spa.time - spa.lastPop < 2.2 ? spa.combo : 0)
      runRush(spa)
    }, 100)
    // Scores go out when a face or a rush is finished, not while someone plays.
    const off = useSpa.subscribe((now, was) => {
      // Whoever is next can come straight in.
      if (now.result && !was.result) for (const name of filesOf(clientOf(now.n + 1, now.seed))) file(name).catch(() => {})
      if ((now.result && !was.result) || (now.rush?.phase === 'over' && was.rush?.phase !== 'over')) syncBoards()
    })
    const s = setInterval(write, 4000)
    const leave = () => document.visibilityState === 'hidden' && write()
    document.addEventListener('visibilitychange', leave)
    return () => {
      clearInterval(t)
      clearInterval(s)
      off()
      document.removeEventListener('visibilitychange', leave)
    }
  }, [on])
}

/** Watches the frame rate: a slow device gets lighter graphics, then fewer pixels. */
function useFrameRate(on) {
  useEffect(() => {
    if (!on) return undefined
    live.timed = live.spent = 0
    let slow = 0
    let fast = 0
    const t = setInterval(() => {
      const { timed, spent } = live
      live.timed = live.spent = 0
      // Too little drawn to say: nothing moved.
      if (document.visibilityState !== 'visible' || spent < 700) return
      const fps = (timed / spent) * 1000
      if (fps < 2) return
      slow = fps < 45 ? slow + 1 : 0
      fast = fps > 57 ? fast + 1 : 0
      if (slow >= 2) {
        slow = 0
        useQuality.getState().degrade()
      } else if (fast >= 15) {
        fast = 0
        const { level, manual, renderStep, recover } = useQuality.getState()
        recover()
        // Half a minute without a hitch: there's room for more.
        const s = useSpa.getState()
        if (level === 'LOW' && !manual && !renderStep && s.guide < 0 && !s.rush) s.tellOnce('sharp', 'It runs smoothly here! For an even more real face: Settings, Graphics, High.', 7000)
      }
    }, 2000)
    return () => clearInterval(t)
  }, [on])
}

/** The guide points at spots, close up. */
function useGuide(on) {
  const guide = useSpa((s) => s.guide)
  const client = useSpa((s) => s.client)
  useEffect(() => {
    if (!on || guide < 0) return undefined
    const t = setTimeout(() => {
      const spa = live.spa
      if (!spa) return
      if (useSpa.getState().tool !== GUIDE[guide].tool) useSpa.getState().setTool(GUIDE[guide].tool)
      spa.guiding = true
      spa.find()
    }, 350)
    return () => {
      clearTimeout(t)
      if (live.spa) live.spa.guiding = false
    }
  }, [on, guide, client])
}

/** Someone who played before tools moved above the finger hears about it once; the guide tells the others. */
function useNews(on) {
  const touch = useSpa((s) => s.touch)
  const guide = useSpa((s) => s.guide)
  useEffect(() => {
    if (!on || !touch) return undefined
    const t = setTimeout(() => {
      const s = useSpa.getState()
      if (guide >= 0) useSpa.setState({ told: { ...s.told, above: 1 } })
      else if (s.above) s.tellOnce('above', 'New: tools now reach out above your finger, so you see every pop. Touch a little below the spot!', 7000)
    }, 1200)
    return () => clearTimeout(t)
  }, [on, touch, guide])
}

export default function PoreApp() {
  const screen = useSpa((s) => s.screen)
  const client = useSpa((s) => s.client)
  const [part, setPart] = useState(0.15)
  const [failed, setFailed] = useState(false)
  const room = LOOK.room[useSpa((s) => s.look.room)]
  const playing = screen === 'play'

  useEffect(() => {
    startPlatform()
    const { volume, airVolume, look } = useSpa.getState()
    setVolume(volume)
    setAirVolume(airVolume)
    playAir(look.air)
    window.addEventListener('pointerdown', wakeSound)
    const by = (e) => {
      const touch = e.pointerType === 'touch'
      if (touch !== useSpa.getState().touch) useSpa.setState({ touch })
    }
    window.addEventListener('pointerdown', by)
    const { pick, begin, rehearse, n, seed } = useSpa.getState()
    // The face that's about to be needed, next to the 3D code instead of after it.
    const fine = useQuality.getState().settings.fineHair
    for (const name of [...filesOf(clientOf(n, seed, pick ?? FIRST_PICK)), fine ? 'hand' : 'hand-low']) file(name).catch(() => {})
    // Someone new chooses while the rest comes in; anyone else goes straight back to the face they left.
    if (!pick) {
      useSpa.setState({ screen: 'start' })
      loadingDone()
    }
    loadScene()
      .then(() => {
        setPart(0.6)
        if (pick) begin()
        else if (!useSpa.getState().client) rehearse()
      })
      .catch(() => setFailed(true))
    return () => {
      window.removeEventListener('pointerdown', wakeSound)
      window.removeEventListener('pointerdown', by)
    }
  }, [])

  const ready = useCallback((who) => {
    prepareSound()
    setPart(1)
    setFailed(false)
    // Still choosing: the first client waits behind the cover.
    if (useSpa.getState().screen === 'start') return useSpa.setState({ seated: who })
    performance.mark('po:ready')
    useSpa.setState({ screen: 'play' })
    loadingDone()
  }, [])
  const fail = useCallback(() => setFailed(true), [])

  useTicker(playing)
  useFrameRate(playing)
  useGuide(playing)
  useNews(playing)

  return (
    <div className="po" style={{ background: room.color }}>
      {/* The room, behind the see-through canvas: costs the GPU nothing. */}
      <svg className="po-room" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 62 C24 50 44 66 70 58 S124 46 160 56 V90 H0Z" fill={room.art} />
      </svg>
      {client && (
        <ErrorBoundary fallback={<Cover part={part} failed />}>
          <Suspense fallback={null}>
            <PoreScene onReady={ready} onFail={fail} />
          </Suspense>
        </ErrorBoundary>
      )}
      {playing && <Hud />}
      {playing && <Panels />}
      <Cover part={part} failed={failed} />
    </div>
  )
}
