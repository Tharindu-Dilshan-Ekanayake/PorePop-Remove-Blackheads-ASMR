import { useEffect } from 'react'

import { useGame } from '../../store/game'
import { brick, COLORS, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'

/**
 * The game's modal panel: a tinted see-through plate of studs, the title riding its top
 * edge with an icon, and a red X on the corner. Escape or a click outside closes it.
 *
 * @param {{ title: string, icon?: string, width?: number, tint?: string,
 *           children: React.ReactNode }} props `width` in reference pixels; `tint` an
 *   'r g b' colour for the plate
 */
export function Panel({ title, icon, width = 950, tint = '34 52 96', children }) {
  const close = useGame((s) => s.closePanel)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  return (
    <div
      className="pp-font pp-panel-room pointer-events-auto absolute inset-0 z-40 flex items-center justify-center"
      style={{ background: 'rgba(10, 12, 22, 0.35)' }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="pp-panel-in pp-panel-fit relative" style={{ '--fit': width + 110, width: u(width) }}>
        <div
          className="pp-studs"
          style={{
            marginTop: u(50),
            padding: `${u(36)} 0 ${u(6)}`,
            // As solid as the player's Bloxity background_transparency setting (integration.js).
            backgroundColor: `rgb(${tint} / var(--panel-alpha, 0.9))`,
            backgroundImage: 'var(--studs)',
            border: `${u(5)} solid #16182a`,
            borderRadius: u(8),
          }}
        >
          {/* The list is a layer of its own: buttons cut off at the edge are then cut by the
              compositor, not by a shader the game has to wait for (see index.css). */}
          <div style={{ maxHeight: `calc(100dvh - var(--ad-bottom) - ${u(150)} - 12px)`, overflowY: 'auto' }}>
            <div style={{ padding: u(24), willChange: 'transform' }}>{children}</div>
          </div>
        </div>
        <div className="pointer-events-none absolute flex items-center leading-none" style={{ left: u(-18), top: u(4), fontSize: u(56), gap: u(12) }}>
          {icon && <Icon name={icon} size={u(94)} />}
          <StrokeText stroke={u(11)}>{title}</StrokeText>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="pp-btn pp-chunky absolute flex items-center justify-center"
          style={{ right: u(-46), top: u(2), width: `max(${u(98)}, 38px)`, height: `max(${u(98)}, 38px)`, ...brick(COLORS.red), border: `${u(6)} solid #1b1b1f`, borderRadius: u(18) }}
        >
          <Icon name="close" size="62%" />
        </button>
      </div>
    </div>
  )
}

export default Panel
