import { picKey, usePics } from '../pics'
import { useSpa } from '../store'

/** Every picture in the menus: flat vector shapes, and the tools as they are. */
const O = '#5a3a30'
const line = { stroke: O, strokeWidth: 2.4, strokeLinejoin: 'round', strokeLinecap: 'round' }

/** The tool itself, photographed (pics.js). */
export function ToolIcon({ id, level = 0, size = 44 }) {
  const src = usePics((p) => p[picKey(id, level, useSpa.getState())])
  return <img className="po-pic" src={src} width={size} height={size} alt="" draggable="false" />
}

const ART = {
  coin: (
    <>
      <circle cx="12" cy="12" r="10" fill="#ffcc4d" stroke="#a7631a" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="6.6" fill="#ffe08a" />
      <path d="M12 7.2 C15 11 15.6 12.4 15.6 13.6 A3.6 3.6 0 0 1 8.4 13.6 C8.4 12.4 9 11 12 7.2Z" fill="#e08a2b" />
    </>
  ),
  find: (
    <g stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round">
      <circle cx="12" cy="12" r="6" />
      <path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5" />
    </g>
  ),
  orbit: (
    <g stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M20.5 3.5v4.4h-4.4" />
    </g>
  ),
  shop: (
    <g stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinejoin="round">
      <path d="M4 8h16l-1.2 12.5H5.2Z" />
      <path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" strokeLinecap="round" />
    </g>
  ),
  gear: (
    <g stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round">
      <circle cx="12" cy="12" r="3.4" />
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" />
    </g>
  ),
  eye: (
    <g stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </g>
  ),
  left: <path d="M15 5 8 12l7 7" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
  right: <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
  plus: <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />,
  minus: <path d="M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />,
  close: <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />,
  face: (
    <g stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.500A1.5 1.5 0 0 1 20 5.500V9M20 15v3.500a1.5 1.5 0 0 1-1.5 1.500H15M9 20H5.500A1.5 1.5 0 0 1 4 18.500V15" />
      <path d="M9 10v.6M15 10v.6M9.3 14.300q2.7 2 5.4 0" />
    </g>
  ),
  ear: (
    <g stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 10a6.300 6.300 0 0 1 12.600 0c0 4.200-3.600 5-4.300 8.200-.5 2.300-1.700 3.300-3.300 3.300-2 0-3.200-1.300-3.200-3" />
      <path d="M9.300 10.300a3 3 0 0 1 6 0c0 2-2.600 2.200-2.600 4.300" />
    </g>
  ),
  back: (
    <g stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.300 3v3.200C9.300 8 4 7.600 4 11.500V21M14.700 3v3.200C14.700 8 20 7.600 20 11.500V21M12 10.500v5.500M7.500 13.500V21M16.500 13.500V21M7.500 18.500h9" />
    </g>
  ),
  lock: (
    <>
      <rect x="4.5" y="10" width="15" height="11" rx="3" fill="#ffcc4d" stroke="#8a5320" strokeWidth="2" />
      <path d="M8 10V7.500a4 4 0 0 1 8 0V10" fill="none" stroke="#8a5320" strokeWidth="2.4" />
    </>
  ),
  heart: <path d="M12 20C5 15 3 12 3 8.500A4.5 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20Z" fill="#ff7d6b" stroke="#a83c33" strokeWidth="1.8" strokeLinejoin="round" />,
  gift: (
    <g stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d="M4 11h16v9H4ZM3 7.5h18V11H3ZM12 7.500V20" />
      <path d="M12 7.500C8 7.5 6.5 3.5 9 3.500S12 7.5 12 7.5 12.5 3.5 15 3.5 16 7.5 12 7.500Z" />
    </g>
  ),
  cup: (
    <g stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d="M7 4h10v6a5 5 0 0 1-10 0ZM7 6H3.500c0 3.5 1.5 5 3.8 5M17 6h3.500c0 3.5-1.5 5-3.8 5M12 15v4M8 20h8" />
    </g>
  ),
  bolt: <path d="M13.5 2.5 5 13.500h6l-1.5 8 9-11.500h-6.200Z" fill="#ffcc4d" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />,
  check: <path d="m5 12.5 4.5 4.500L19 7" stroke="currentColor" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
}
/** A rare plug of the book: a curl in its two colours, or only its shadow. */
export const PlugIcon = ({ plug, known, size = 52 }) => {
  const d = 'M17 11C30 15 35 20 27 27S15 38 34 43'
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" fill="none" strokeLinecap="round" aria-hidden="true">
      <path d={d} stroke={known ? O : '#dccabb'} strokeWidth="17" />
      {known && <path d={d} stroke={plug.a} strokeWidth="12.5" />}
      {known && <path d={d} stroke={plug.b} strokeWidth="12.5" strokeLinecap="butt" strokeDasharray="5 6.500" />}
    </svg>
  )
}

export const Icon = ({ name, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    {ART[name]}
  </svg>
)

export const Star = ({ on, size = 60 }) => (
  <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden="true">
    <path
      d="M30 5.5 37 21.5 54.5 23.3 41.3 34.9 45.2 52.1 30 43.1 14.8 52.1 18.7 34.9 5.5 23.3 23 21.500Z"
      fill={on ? '#ffc93d' : '#e9e1d8'}
      stroke={on ? '#b56a17' : '#c7b9ab'}
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
    {on && <path d="M30 13 34 23 30 27 20 25.500Z" fill="#ffe89a" />}
  </svg>
)

/** Dew, a drop of toner in a towel: the one who talks to you. */
export const Dew = ({ size = 64 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <path d="M32 6 C44 20 53 29 53 40 A21 19 0 0 1 11 40 C11 29 20 20 32 6Z" fill="#a9e2dc" stroke="#3f7f7c" strokeWidth="2.6" strokeLinejoin="round" />
    <path d="M17 40 C17 33 21 27 26 21" fill="none" stroke="#e9fffb" strokeWidth="4" strokeLinecap="round" />
    <path d="M16.5 27.5 C25 33 39 33 47.5 27.5 L50.5 33 C40 40 24 40 13.5 33Z" fill="#fff6e6" stroke="#3f7f7c" strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M44 30 l9 -6 l2 7 l-7 3Z" fill="#ffc6b4" stroke="#3f7f7c" strokeWidth="2.2" strokeLinejoin="round" />
    <circle cx="25" cy="44" r="2.7" fill="#23494a" />
    <circle cx="39" cy="44" r="2.7" fill="#23494a" />
    <path d="M28.5 47.5 q3.5 3.6 7 0" fill="none" stroke="#23494a" strokeWidth="2.2" strokeLinecap="round" />
    <ellipse cx="20" cy="48.5" rx="3.2" ry="2" fill="#ffb3a6" />
    <ellipse cx="44" cy="48.5" rx="3.2" ry="2" fill="#ffb3a6" />
  </svg>
)

/** A client to choose: towel round the hair, eyes closed. */
export const Client = ({ tone, sex, size = 64 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <path d="M12 60 C13 50 22 48 32 48 S51 50 52 60Z" fill={sex === 'female' ? '#7fb3a5' : '#8b91c4'} />
    <rect x="26" y="42" width="12" height="11" rx="5" fill={tone.flush} />
    {sex === 'male' && <path d="M15 30 a3.5 4.5 0 0 0 1 9 M49 30 a3.5 4.5 0 0 1 -1 9" fill={tone.skin} stroke={tone.flush} strokeWidth="2" />}
    <path d={sex === 'female' ? 'M17 28 C17 44 24 50 32 50 S47 44 47 28 L46 20 H18Z' : 'M16 26 C16 45 23 51 32 51 S48 45 48 26 L46 19 H18Z'} fill={tone.skin} />
    <path d="M22 34.5 q3 2.2 6 0 M36 34.5 q3 2.2 6 0" stroke={tone.race === 'african' ? '#170b08' : '#3a231d'} strokeWidth="1.9" fill="none" strokeLinecap="round" />
    <path d="M28.5 43.5 q3.5 2.6 7 0" stroke={tone.lip} strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <circle cx="21.5" cy="40" r="1" fill="#3a231d" />
    <circle cx="33.5" cy="38.3" r=".9" fill="#3a231d" />
    <circle cx="41" cy="41" r="1" fill="#3a231d" />
    {sex === 'female' ? (
      <path d="M14 27 C10 9 24 4 33 5 C46 5 54 14 50 27 C42 20 22 20 14 27Z" fill="#fff6ee" stroke="#e8cfc0" strokeWidth="1.6" />
    ) : (
      <path d="M15 27 C13 12 22 8 32 8 S51 12 49 27 C45 20 42 18 32 18 S19 20 15 27Z" fill="#3a2520" />
    )}
  </svg>
)

const HAT_ART = {
  towel: <path d="M8 40 C14 18 46 18 52 40 C46 32 14 32 8 40Z" fill="#dff1ea" {...line} />,
  cat: (
    <>
      <path d="M12 34 L14 10 L28 24ZM48 34 L46 10 L32 24Z" fill="#fff4ea" {...line} />
      <path d="M17 26 L18 17 L23 23ZM43 26 L42 17 L37 23Z" fill="#ffb3b8" />
      <path d="M8 44 C14 26 46 26 52 44 C46 37 14 37 8 44Z" fill="#dff1ea" {...line} />
    </>
  ),
  bunny: (
    <>
      <path d="M24 32 C12 26 12 4 20 4 S29 20 27 32ZM36 32 C48 26 48 4 40 4 S31 20 33 32Z" fill="#fff4ea" {...line} />
      <path d="M22 26 C17 20 17 9 20 9 S25 18 24 26ZM38 26 C43 20 43 9 40 9 S35 18 36 26Z" fill="#ffc2c8" />
      <path d="M8 46 C14 28 46 28 52 46 C46 39 14 39 8 46Z" fill="#dff1ea" {...line} />
    </>
  ),
  bow: (
    <>
      <path d="M8 46 C14 28 46 28 52 46 C46 39 14 39 8 46Z" fill="#dff1ea" {...line} />
      <path d="M29 24 C20 8 8 14 10 24 S20 38 29 26ZM31 24 C40 8 52 14 50 24 S40 38 31 26Z" fill="#f58ea0" {...line} />
      <circle cx="30" cy="25" r="5" fill="#e0667c" {...line} />
    </>
  ),
  frog: (
    <>
      <path d="M8 48 C14 28 46 28 52 48 C46 41 14 41 8 48Z" fill="#8ccf7e" {...line} />
      <circle cx="19" cy="24" r="11" fill="#8ccf7e" {...line} />
      <circle cx="41" cy="24" r="11" fill="#8ccf7e" {...line} />
      <circle cx="20" cy="24" r="6.5" fill="#fff" />
      <circle cx="40" cy="24" r="6.5" fill="#fff" />
      <circle cx="21" cy="25" r="3.2" fill="#2b2320" />
      <circle cx="39" cy="25" r="3.2" fill="#2b2320" />
    </>
  ),
  crown: (
    <>
      <path d="M11 46 L8 18 L20 30 L30 12 L40 30 L52 18 L49 46Z" fill="#ffcf5a" {...line} />
      <circle cx="21" cy="39" r="3" fill="#ff7f9f" />
      <circle cx="30" cy="39" r="3" fill="#7fd4ff" />
      <circle cx="39" cy="39" r="3" fill="#ff7f9f" />
    </>
  ),
}
const AIR_ART = {
  none: <path d="M14 24h8l11-9v30l-11-9h-8ZM40 24l10 12M50 24 40 36" fill="#fff" {...line} />,
  bells: <path d="M30 10c10 0 13 8 13 16 0 7 2 10 6 13H11c4-3 6-6 6-13 0-8 3-16 13-16ZM25 44c1 6 9 6 10 0" fill="#ffd774" {...line} />,
  rain: (
    <>
      <path d="M17 34a9 9 0 0 1 1-18 13 13 0 0 1 24-1 10 10 0 0 1 1 19Z" fill="#d8ebf7" {...line} />
      <path d="M20 41l-3 8M31 41l-3 8M42 41l-3 8" {...line} stroke="#4f8fc0" />
    </>
  ),
  ocean: <path d="M6 24c8-9 12 6 20 0s10-9 16-3 8 4 12 1v26H6Z" fill="#8fc7e6" {...line} />,
  fire: (
    <>
      <path d="M30 8c3 10 15 15 15 29a15 14 0 0 1-30 0c0-7 5-10 6-16 5 2 6 6 6 9 3-4 5-12 3-22Z" fill="#ff9a4d" {...line} />
      <path d="M30 32c5 5 7 8 6 12a6 6 0 0 1-12 0c0-4 5-6 6-12Z" fill="#ffe08a" />
    </>
  ),
  crickets: (
    <>
      <path d="M40 10a20 20 0 1 0 10 30A17 17 0 0 1 40 10Z" fill="#ffe9a8" {...line} />
      <path d="M47 14l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.500Z" fill="#fff" {...line} strokeWidth="1.6" />
    </>
  ),
  box: (
    <>
      <path d="M10 30h40v18H10ZM10 30 16 14h28l6 16Z" fill="#f3b7a4" {...line} />
      <path d="M27 42V20l10-2v20" fill="none" {...line} />
      <circle cx="24.5" cy="42" r="3" fill={O} />
      <circle cx="34.5" cy="38" r="3" fill={O} />
    </>
  ),
}
/** The picture of anything in the shop's other tabs. */
export const LookIcon = ({ kind, item, size = 52 }) => (
  <svg width={size} height={size} viewBox="0 0 60 60" fill="none" aria-hidden="true">
    {kind === 'hat' && HAT_ART[item.id]}
    {kind === 'air' && AIR_ART[item.id]}
    {kind === 'nail' && (
      <>
        <path d="M14 56 C12 34 14 8 30 8 S48 34 46 56Z" fill="#f0c3a6" {...line} />
        <path d="M20 26 C20 10 40 10 40 26 C40 38 20 38 20 26Z" fill={item.color} {...line} strokeWidth="2" />
        {item.id === 'french' && <path d="M21 20 C23 11 37 11 39 20 C34 17 26 17 21 20Z" fill="#fff" />}
      </>
    )}
    {kind === 'mask' && <path d="M12 16 C20 6 40 8 48 15 C54 26 48 32 50 42 C44 54 34 48 26 52 C14 54 12 44 13 36 C8 30 8 22 12 16Z" fill={item.color} {...line} />}
    {kind === 'room' && (
      <>
        <rect x="7" y="9" width="46" height="42" rx="8" fill={item.color} {...line} />
        <path d="M9 45 C20 34 26 44 36 36 S48 34 51 38 V44 a5 5 0 0 1-5 5 H14 a5 5 0 0 1-5-4Z" fill={item.art} />
      </>
    )}
    {item.glitter && <path d="M22 24l1.5 3.5 3.5 1.5-3.5 1.500L22 34l-1.5-3.500L17 29l3.5-1.500ZM36 16l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1Z" fill="#fff" />}
  </svg>
)
