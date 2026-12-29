import { priceOf } from '@shared/balance'
import { formatFull, formatNumber } from '@shared/format'

import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { brick, COLORS, GRADIENTS, u } from './style'

/** Red circular "!" attention badge. */
export function AlertBadge({ size = 44, style }) {
  return (
    <span
      className="pointer-events-none absolute flex items-center justify-center rounded-full"
      style={{
        width: u(size),
        height: u(size),
        background: '#ee2436',
        boxShadow: `0 0 0 ${u(4)} #1b1b1f`,
        fontSize: u(size * 0.7),
        ...style,
      }}
    >
      <StrokeText stroke={u(4)}>!</StrokeText>
    </span>
  )
}

/** A key to press, on a white cap. */
export function KeyCap({ children }) {
  return (
    <span className="flex items-center justify-center" style={{ width: u(40), height: u(40), borderRadius: u(8), background: '#ffffff', color: '#1b1b1f', fontSize: u(28), lineHeight: 1 }}>
      {children}
    </span>
  )
}

/** What `sku` costs you now: the trophy and the Wins, golden once you have them. */
export function Price({ sku, size = 34, before = null }) {
  const price = useGame((s) => priceOf(sku, s.profile.level))
  const enough = useGame((s) => s.profile.wins >= price)
  return (
    <span className="inline-flex items-center" style={{ gap: u(size * 0.14), fontSize: u(size), lineHeight: 1 }}>
      {before && <StrokeText stroke={u(size * 0.24)}>{before}</StrokeText>}
      <Icon name="trophy" size={u(size * 1.1)} />
      <StrokeText stroke={u(size * 0.24)} fill={enough ? '#ffe14a' : '#ffffff'}>
        {formatNumber(price)}
      </StrokeText>
    </span>
  )
}

/** An amount of Wins with its trophy. */
export function Wins({ amount, size = 34 }) {
  return (
    <span className="inline-flex items-center" style={{ gap: u(size * 0.14), fontSize: u(size), lineHeight: 1 }}>
      <Icon name="trophy" size={u(size * 1.1)} />
      <StrokeText stroke={u(size * 0.24)} gradient={GRADIENTS.gold}>
        {formatFull(amount)}
      </StrokeText>
    </span>
  )
}

/**
 * The game's studded toy-brick button: a flat bright face with a light top edge, a black
 * outline, and a dark lip it presses down into (see .pp-chunky). Children are centred.
 */
export function ChunkyButton({ onClick, face = COLORS.blue, className = '', style, children, disabled, title, radius = 14, border = 5 }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`pp-btn pp-chunky pointer-events-auto relative flex items-center justify-center ${className}`}
      style={{ ...brick(face), borderRadius: u(radius), border: `${u(border)} solid #1b1b1f`, ...style }}
    >
      {children}
    </button>
  )
}

/** A button that buys `sku` with Wins; short of them, the server says how many are missing. */
export function BuyButton({ sku, ...props }) {
  return <ChunkyButton onClick={() => actions.buy(sku)} {...props} />
}
