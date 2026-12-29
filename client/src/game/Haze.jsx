import { useEffect } from 'react'

import { useGame } from '../store/game'
import { useQuality } from '../store/quality'
import { skyUniforms } from './skyState'

/** At the thickest haze, how much of its usual reach is left. */
const THICK = 0.55

/**
 * The haze far walls fade into, and the colours of the sky: the game's own, or what a Boxity
 * event makes of them (shared/knobs.js). Numbers in what's drawn anyway, so an event costs
 * nothing on any level of graphics.
 */
export function Haze() {
  const top = useGame((s) => s.knobs.skyColor)
  const horizon = useGame((s) => s.knobs.fogColor)
  const reach = useGame((s) => 1 - s.knobs.fogDensity * (1 - THICK))
  const near = useQuality((s) => s.settings.fogNear)
  const far = useQuality((s) => s.settings.viewDistance * 0.95)

  useEffect(() => {
    skyUniforms.topColor.value.set(top).convertLinearToSRGB()
    skyUniforms.horizonColor.value.set(horizon).convertLinearToSRGB()
  }, [top, horizon])

  return <fog attach="fog" color={horizon} near={near * reach} far={far * reach} />
}
