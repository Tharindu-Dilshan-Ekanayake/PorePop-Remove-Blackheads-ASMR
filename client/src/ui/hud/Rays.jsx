/** Sixteen wedges round the middle, as one path. */
const WEDGES = Array.from({ length: 16 }, (_, i) => {
  const at = (deg) => `${(50 * Math.cos((deg * Math.PI) / 180)).toFixed(2)} ${(50 * Math.sin((deg * Math.PI) / 180)).toFixed(2)}`
  return `M0 0L${at(i * 22.5)}L${at(i * 22.5 + 8.5)}Z`
}).join('')

/**
 * A burst of light turning behind whatever it's put under. Flat shapes, longer and fainter
 * towards the rim: a conic gradient with a mask looks the same, but the first one froze the
 * game for 300 ms while the browser built its shader.
 */
export function Rays({ size, color }) {
  return (
    <svg viewBox="-50 -50 100 100" className="pp-rays absolute" style={{ left: '50%', top: '50%', width: size, height: size, marginLeft: `calc(${size} / -2)`, marginTop: `calc(${size} / -2)`, fill: color }}>
      <path d={WEDGES} fillOpacity="0.3" />
      <path d={WEDGES} fillOpacity="0.4" transform="scale(0.8)" />
      <path d={WEDGES} fillOpacity="0.5" transform="scale(0.6)" />
    </svg>
  )
}

export default Rays
