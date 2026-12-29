import { useEffect } from 'react'

import { getQuality } from '../../store/quality'
import { CROWN, DEFAULT_LEGS, setCrown } from './creatures'
import { createFallbackHead, disposeHead, loadHead } from './heads'

/** Where a hat sits on `mesh`: on its hair or its own hat, but not up on a long spike of it. */
function crownOf(mesh) {
  mesh.geometry.computeBoundingBox()
  return Math.min(CROWN + 0.45, Math.max(CROWN - 0.2, mesh.geometry.boundingBox.max.y - 0.03))
}

/**
 * Puts a player's head on `creature`: a plain one at once, their own as soon as it has
 * loaded. A head that can't be loaded just leaves the plain one there.
 */
export function useHead(creature, { equipped, proportions, local = false, onReady }) {
  useEffect(() => {
    let cancelled = false
    let shown = createFallbackHead()
    creature.head.add(shown)
    setCrown(creature, crownOf(shown))
    loadHead({ equipped, proportions, local, atlas: getQuality().headTexture })
      .then((head) => {
        if (!head) return
        if (cancelled) {
          disposeHead(head.mesh)
          return
        }
        disposeHead(shown)
        shown = head.mesh
        creature.head.add(shown)
        setCrown(creature, crownOf(shown))
        creature.legs.copy(head.legs)
      })
      .catch((err) => console.warn('[avatar] head unavailable, showing a plain one', err))
      .finally(() => !cancelled && onReady?.())
    return () => {
      cancelled = true
      disposeHead(shown)
      creature.legs.set(DEFAULT_LEGS)
    }
  }, [creature, equipped, proportions, local, onReady])
}

export default useHead
