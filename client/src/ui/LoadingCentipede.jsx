/**
 * The centipede that runs over the loading screen: balls, shoes and a square head, as in the
 * game. Every part is a layer of its own that only moves by `transform`, so it keeps running
 * while the game behind it is starting up. Sized in `em`: about 27 wide and 10 high.
 */
const LINE = '#14161c'
const BALLS = 7
/** From one ball to the next, and how much later it does what the one before it does (s). */
const PITCH = 2.9
const LAG = 0.09

function Leg({ at, delay, far }) {
  return (
    <svg viewBox="0 0 20 34" className="pp-crawl-leg absolute" style={{ left: `${at}em`, top: '3em', width: '2em', height: '3.4em', animationDelay: `${delay}s` }}>
      <path d="M10 3v20" stroke={LINE} strokeWidth="10" strokeLinecap="round" />
      <path d="M10 3v20" stroke={far ? '#8f6344' : '#c08a62'} strokeWidth="5" strokeLinecap="round" />
      <path d="M5 23h9q5 1 5 8H5z" fill={far ? '#3d2616' : '#5a3a26'} stroke={LINE} strokeWidth="2.6" strokeLinejoin="round" />
    </svg>
  )
}

function Ball({ index }) {
  const delay = -index * LAG
  return (
    <div className="pp-crawl-ball absolute" style={{ left: `${1.6 + index * PITCH}em`, bottom: 0, width: '4.6em', height: '6.4em', animationDelay: `${delay * 2}s` }}>
      <Leg at={2} delay={delay - 0.32} far />
      <Leg at={0.7} delay={delay} />
      <svg viewBox="0 0 46 46" className="absolute" style={{ left: 0, top: 0, width: '4.6em', height: '4.6em' }}>
        <circle cx="23" cy="23" r="20.5" fill="#f2502f" stroke={LINE} strokeWidth="3" />
        <path d="M6 31a19 19 0 0 0 34 0q-17 8-34 0z" fill="#f3dfae" />
        <path d="M11 10a19 19 0 0 1 24 0q-3 9-12 9t-12-9z" fill="#b3171c" />
        <circle cx="33" cy="24" r="3.2" fill="#b3171c" />
      </svg>
    </div>
  )
}

export function LoadingCentipede() {
  return (
    <div className="relative" style={{ width: '27.4em', height: '10em' }} aria-hidden="true">
      <svg viewBox="0 0 30 20" className="absolute" style={{ left: 0, bottom: '2.6em', width: '3em', height: '2em' }}>
        <path d="M29 13 2 3l9 9-7 5z" fill="#b3171c" stroke={LINE} strokeWidth="2.4" strokeLinejoin="round" />
      </svg>
      {Array.from({ length: BALLS }, (_, i) => (
        <Ball key={i} index={i} />
      ))}
      <svg viewBox="0 0 70 76" className="pp-crawl-ball absolute" style={{ right: 0, bottom: '2.9em', width: '6.6em', height: '7.2em', animationDelay: `${-BALLS * LAG * 2}s` }}>
        <rect x="5" y="9" width="60" height="62" rx="7" fill="#f0b98a" stroke={LINE} strokeWidth="4" />
        <path d="M3 34V13q0-9 9-9h46q9 0 9 9v17l-10-6-9 7-9-7-9 7-9-7-9 9z" fill="#5a3216" stroke={LINE} strokeWidth="4" strokeLinejoin="round" />
        <path d="M31 39v9M52 39v9" stroke={LINE} strokeWidth="6" strokeLinecap="round" />
        <path d="M31 56q11 11 22 0z" fill="#8c1d2b" stroke={LINE} strokeWidth="3.4" strokeLinejoin="round" />
        <path d="M18 53h7M58 53h4" stroke="#ff8f7a" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </div>
  )
}

export default LoadingCentipede
