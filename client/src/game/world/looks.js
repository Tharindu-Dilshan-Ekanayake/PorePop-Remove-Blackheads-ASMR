import { STYLE } from '../materials'
import { PALETTE } from '../sceneStyle'

/**
 * How each kind of solid (its `look` in shared/world.js) is painted: a colour and a
 * pattern. `lip` is the grass (or snow, or tile) along the top edge.
 */
export const LOOKS = {
  yardWall: { color: PALETTE.yard, style: STYLE.CHECKER },

  // Floors.
  lawn: { color: PALETTE.lawn, style: STYLE.LAWN },
  sand: { color: '#ffe9ad', style: STYLE.STUDS },
  white: { color: '#e9edf8', style: STYLE.STUDS },
  plank: { color: '#e0a05a', style: STYLE.PLANK },
  lime: { color: '#9cf06a', style: STYLE.LAWN },
  blossom: { color: '#ffd9f4', style: STYLE.PLANK },
  cream: { color: '#fff0d2', style: STYLE.LAWN },
  night: { color: '#3a2a8c', style: STYLE.STARS },
  gold: { color: '#ffd21c', style: STYLE.LAWN },
  frost: { color: '#eaf8ff', style: STYLE.LAWN },
  mist: { color: '#d3ecff', style: STYLE.LAWN },
  steel: { color: '#9aa8c2', style: STYLE.LAWN },
  ember: { color: '#6b3a3a', style: STYLE.LAWN },
  float: { color: '#ffd23c', style: STYLE.STUDS },

  // Walls you climb.
  red: { color: '#b5313b', style: STYLE.BANDS, lip: PALETTE.lip },
  mint: { color: '#c4e8cf', style: STYLE.BANDS, lip: PALETTE.lip },
  blue: { color: '#a6dcf2', style: STYLE.BANDS, lip: PALETTE.lip },
  olive: { color: '#d3d877', style: STYLE.BANDS },
  green: { color: '#35ec84', style: STYLE.BANDS },
  teal: { color: '#1cc4b4', style: STYLE.BANDS },
  purple: { color: '#7a3cd6', style: STYLE.BANDS },
  candy: { color: '#ff9ecb', style: STYLE.BANDS },
  bark: { color: '#a07428', style: STYLE.BANDS },
  icing: { color: '#ffd3ef', style: STYLE.BANDS },
  frame: { color: '#bfe9ee', style: STYLE.STUDS },
  roof: { color: '#a9791f', style: STYLE.STRIPES },
  candyRoof: { color: '#ff6fae', style: STYLE.STRIPES },

  // Stages 11 to 20. Ice has streaks running down it, and nothing else does.
  ice: { color: '#a8e4ff', style: STYLE.STRIPES },
  iceBlue: { color: '#6fc3f5', style: STYLE.STRIPES },
  iceFrame: { color: '#d8f5ff', style: STYLE.STRIPES },
  overhang: { color: '#5aa9ee', style: STYLE.STRIPES },
  cloud: { color: '#b7cdf5', style: STYLE.BANDS },
  storm: { color: '#5f78b8', style: STYLE.BANDS },
  panel: { color: '#8e9cc0', style: STYLE.BANDS },
  panelDark: { color: '#5b6791', style: STYLE.BANDS },
  amber: { color: '#ffb648', style: STYLE.BANDS },
  copper: { color: '#d97a3e', style: STYLE.BANDS },
  lava: { color: '#a33a35', style: STYLE.BANDS },
  lavaDark: { color: '#7a2b3a', style: STYLE.BANDS },
  grape: { color: '#8a5cf0', style: STYLE.BANDS },
  sunset: { color: '#ff9e6b', style: STYLE.BANDS },
  dusk: { color: '#b0559e', style: STYLE.BANDS },
  mintDark: { color: '#2fae8f', style: STYLE.BANDS },
  crown: { color: '#ffc21f', style: STYLE.BANDS },

  // The pit, and the glass.
  neon: { color: '#ff3fa8', style: STYLE.NEON },
  glass: { color: '#a32338', style: STYLE.SMOOTH, glass: true },

  // Side walls.
  orange: { color: '#f29a3c', style: STYLE.CHECKER },
  tan: { color: '#ffb45e', style: STYLE.BANDS },
  royal: { color: '#3f7df0', style: STYLE.CHECKER },
  sky: { color: '#4cc6f7', style: STYLE.CHECKER },
  jade: { color: '#38ef8c', style: STYLE.CHECKER },
  aqua: { color: '#1fe0dc', style: STYLE.CHECKER },
  violet: { color: '#c08aff', style: STYLE.CHECKER },
  emerald: { color: '#1fd693', style: STYLE.CHECKER },
  pink: { color: '#ff7cc4', style: STYLE.CHECKER },
  galaxy: { color: '#2c1f7a', style: STYLE.STARS },
  glacier: { color: '#7fcdf2', style: STYLE.CHECKER },
  graphite: { color: '#46527a', style: STYLE.CHECKER },
  rust: { color: '#e06a35', style: STYLE.CHECKER },
  basalt: { color: '#8a3d3d', style: STYLE.CHECKER },
  crystal: { color: '#8f8cf5', style: STYLE.CHECKER },
  sunny: { color: '#ff8e72', style: STYLE.LAWN },
  dune: { color: '#f7b56b', style: STYLE.BANDS },
  circuit: { color: '#2bb59a', style: STYLE.CHECKER },
  castle: { color: '#6a4bc4', style: STYLE.CHECKER },
  goldWall: { color: '#ffb81c', style: STYLE.CHECKER },
}

/** Draws one solid into `blocks` (or `glass`, for the see-through ones). Movers.jsx draws what moves. */
export function paintSolid(solid, blocks, glass) {
  const look = LOOKS[solid.look]
  if (!look || solid.move || solid.blink) return
  const { minX, maxX, minY, maxY, minZ, maxZ } = solid
  const target = look.glass ? glass : blocks
  target.add((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2, maxX - minX, maxY - minY, maxZ - minZ, look.color, look.style)
}
