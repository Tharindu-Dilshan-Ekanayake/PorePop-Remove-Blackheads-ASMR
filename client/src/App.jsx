import { useCallback, useEffect, useState } from 'react'

import { useBloxity } from './bloxity/BloxityContext'
import GameController from './GameController'
import GameScene from './game/GameScene'
import { runtime } from './game/runtime'
import { useGame } from './store/game'
import HUD from './ui/hud/HUD'
import LoadingScreen from './ui/LoadingScreen'
import NameplateLayer from './ui/NameplateLayer'
import { prefetchPanels } from './ui/panels/panelLoaders'
import Panels from './ui/panels/Panels'
import PopupLayer from './ui/PopupLayer'
import ReplacedOverlay from './ui/ReplacedOverlay'
import ScreenFade from './ui/ScreenFade'
import TouchControls from './ui/TouchControls'

function App() {
  const { game } = useBloxity()
  const [ready, setReady] = useState(false)
  /** In the lobby, for good: the scene is up and you're in a room. Losing it later doesn't bring the loading screen back. */
  const [entered, setEntered] = useState(false)
  const arrived = useGame((s) => s.arrived)
  if (ready && arrived && !entered) setEntered(true)
  const handleReady = useCallback(() => {
    setReady(true)
    useGame.getState().setPlayable()
  }, [])

  // The HUD is mounted once the 3D scene is up rather than underneath the loading
  // screen, where its first style/layout/paint (dozens of outlined labels and SVG
  // icons) would delay the scene's own start-up for a screen nobody can see yet.
  useEffect(() => {
    if (!ready) return
    requestAnimationFrame(() => performance.mark('pp:hud-shown'))
    prefetchPanels()
  }, [ready])

  useEffect(() => {
    if (!entered) return
    performance.mark('pp:entered')
    runtime.player.frozen = false
    game.loadingEnd()
  }, [entered, game])

  return (
    <div className="relative h-full w-full select-none overflow-hidden">
      <GameController />
      <GameScene onReady={handleReady} />
      <TouchControls />
      {ready && (
        <>
          <NameplateLayer />
          <PopupLayer />
          <HUD />
          <Panels />
        </>
      )}
      <ScreenFade />
      <ReplacedOverlay />
      <LoadingScreen built={ready} done={entered} />
    </div>
  )
}

export default App
