import { useEffect } from 'react'

import { putOn, takeOff } from './creatures'
import { dropHat, takeHat } from './hats'

/** Puts funny hat `id` ('' = none) on `creature`'s head, over whatever its avatar wears. */
export function useHat(creature, id) {
  useEffect(() => {
    if (!id) return undefined
    const mesh = takeHat(id)
    putOn(creature, mesh)
    return () => {
      takeOff(creature, mesh)
      dropHat(mesh)
    }
  }, [creature, id])
}

export default useHat
