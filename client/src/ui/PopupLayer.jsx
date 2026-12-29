import { useEffect, useRef } from 'react'

import { POPUP_POOL_SIZE, registerPopupElements } from '../game/fx/popups'
import { u } from './hud/style'

const SLOTS = Array.from({ length: POPUP_POOL_SIZE }, (_, i) => i)

/**
 * The DOM side of the popup pool: renders the fixed set of elements once and hands
 * them to popups.js, which moves them without React.
 */
export function PopupLayer() {
  const refs = useRef([])

  useEffect(() => {
    registerPopupElements(refs.current)
  }, [])

  return (
    <div className="pp-font pointer-events-none absolute inset-0 z-[15] overflow-hidden">
      {SLOTS.map((i) => (
        <div
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          className="absolute left-0 top-0 whitespace-nowrap"
          // Moved every frame (popups.js): its own layer, and contained, so each move
          // restyles this popup alone rather than invalidating the whole page.
          style={{ display: 'none', fontSize: `max(${u(46)}, 18px)`, willChange: 'transform, opacity', contain: 'layout style' }}
        >
          <span className="pp-text">
            <span data-popup-text aria-hidden="true" className="pp-text-stroke" style={{ WebkitTextStrokeWidth: '0.22em', WebkitTextStrokeColor: '#1c2a44', color: '#1c2a44' }} />
            <span data-popup-text className="pp-text-fill" />
          </span>
        </div>
      ))}
    </div>
  )
}

export default PopupLayer
