/**
 * The walls of Stages 11 to 20. Each is a stack of bands with a ledge to rest on over every
 * one of them - unless the next hangs out over it like a roof. Heights go bottom to top.
 *
 * @typedef {object} Band
 * @property {number} h how high it is
 * @property {string} look how its wall is painted
 * @property {boolean} [ice] you slide down it when you don't push
 * @property {number[][]} [rows] white frames, as in Stage 8: which of the five columns,
 *   from and to, row by row; the rest is red glass
 * @property {number} [blink] seconds a round: the frames come and go, with nothing beside them
 * @property {number} [stay] how much of each round they're there (0-1), if not BLINK_ON (hazards.js)
 * @property {number[]} [wind] a gust for every part of its height: which way, and how hard (m/s)
 * @property {number} [gusts] seconds a round of those
 * @property {number[]} [beams] how far up beams burn (0-1), and `pulse`, seconds a round
 * @property {number} [slides] panels sliding to and fro, one over another, and `sway`,
 *   seconds a round; `half`, half the width of their white part
 * @property {number} [roof] metres it hangs out over the band below
 */

/** How deep a ledge is. */
export const LEDGE = 4
/** Frames and panels stand this far off their wall. */
export const PANEL = 0.5
/** The strip along the top of a band whose panels don't stay put: something to get over. */
const LIP = 1.4
const GRASS = 0.6
/** A sliding panel: white in the middle (`half` of it, unless the band says), red glass at its ends. */
const SLIDE = { half: 3.6, glass: 2, reach: 6.2 }

/** How far out of the stage's wall each band stands. */
export function bandDepths(bands) {
  const out = [0]
  for (let k = bands.length - 1; k > 0; k -= 1) out.unshift(out[0] + (bands[k].roof ? -bands[k].roof : LEDGE))
  const least = Math.min(...out)
  return out.map((d) => d - least)
}

/**
 * Builds `plan.bands` up from height `y0` against the wall at `z1`, into `to`: solids,
 * arrows, route (world.js), beams and winds. Returns how that wall itself looks.
 */
export function buildBands(plan, { y0, z1, W, cols, solid, to }) {
  const { bands } = plan
  const depths = bandDepths(bands)
  const colW = (W * 2) / cols
  const colX = (col) => -W + colW * (col + 0.5)
  let face = null
  let y = y0

  bands.forEach((band, k) => {
    const top = y + band.h
    const wall = z1 + depths[k]
    const next = bands[k + 1]
    const paneled = Boolean(band.rows || band.slides)
    const kind = paneled ? 'solid' : 'climb'
    const extra = band.ice && !paneled ? { ice: true } : undefined
    if (depths[k] === 0) face ??= { kind, look: band.look, extra }
    else {
      // Grass along the ledge; none where the next one hangs over it.
      const under = next?.roof ? top : top - GRASS
      to.solids.push(solid(kind, band.roof ? 'overhang' : band.look, -W, W, y, under, z1, wall, extra))
      if (under < top) to.solids.push(solid(kind, plan.floor, -W, W, under, top, z1, wall))
    }
    if (band.roof) {
      const from = wall - band.roof
      to.route.push([5, 0, y, wall])
      for (let z = from + 3; z < wall - 1; z += 4.5) to.arrows.push({ x: 0, y, z, s: 5, a: 0 })
    }

    const front = paneled ? wall + PANEL : wall
    const lip = band.slides || band.blink ? LIP : 0
    if (lip) to.solids.push(solid('climb', 'frame', -W, W, top - lip, top, wall, front))

    if (band.rows) {
      const rowH = (band.h - lip) / band.rows.length
      // From the middle, where you come from.
      let col = Math.min(band.rows[0][1], Math.max(band.rows[0][0], (cols - 1) / 2))
      band.rows.forEach(([a, b], r) => {
        const low = y + r * rowH
        const mid = low + rowH / 2
        const come = band.blink ? { noMount: true, blink: { period: band.blink, phase: (r % 2) / 2, stay: band.stay } } : band.ice ? { ice: true } : undefined
        to.solids.push(solid('climb', band.blink ? 'blink' : band.ice ? 'iceFrame' : 'frame', -W + a * colW, -W + (b + 1) * colW, low, low + rowH, wall, front, come))
        if (!band.blink) {
          if (a > 0) to.solids.push(solid('glass', 'glass', -W, -W + a * colW, low, low + rowH, wall, front))
          if (b < cols - 1) to.solids.push(solid('glass', 'glass', -W + (b + 1) * colW, W, low, low + rowH, wall, front))
        }
        // Into the part of this row that the next one stands on.
        const [na, nb] = band.rows[r + 1] ?? [a, b]
        const goal = Math.min(nb, Math.max(na, Math.min(b, Math.max(a, col))))
        const at = Math.min(b, Math.max(a, goal))
        if (at !== col) {
          to.route.push([3, colX(col), mid, front], [3, colX(at), mid, front])
          if (!band.blink) to.arrows.push({ x: (colX(col) + colX(at)) / 2, y: mid, z: front, s: 3, a: at > col ? Math.PI / 2 : -Math.PI / 2 })
        } else if (!band.blink && r % 2 === 0) to.arrows.push({ x: colX(col), y: mid, z: front, s: 3, a: 0 })
        col = at
      })
      to.route.push([3, colX(col), top, front])
    } else if (band.slides) {
      const rowH = (band.h - lip) / band.slides
      for (let r = 0; r < band.slides; r += 1) {
        const { glass } = SLIDE
        const half = band.half ?? SLIDE.half
        // The narrower, the further it goes: always to the side walls.
        const reach = SLIDE.reach + SLIDE.half - half
        const move = { period: band.sway, phase: (r * 0.37) % 1, reach: r % 2 ? -reach : reach }
        const low = y + r * rowH
        to.solids.push(
          solid('climb', 'slide', -half, half, low, low + rowH, wall, front, { noMount: true, move }),
          solid('glass', 'slideEnd', -half - glass, -half, low, low + rowH, wall, front, { move }),
          solid('glass', 'slideEnd', half, half + glass, low, low + rowH, wall, front, { move }),
        )
      }
      to.route.push([3, 0, top, front])
    } else {
      to.route.push([3, 0, top, front])
      // (On the first wall, room between the first two for the stage's title.)
      for (let a = y + (k ? 5 : 4); a < top - 2; a += k || a > y + 4 ? 8 : 10) to.arrows.push({ x: 0, y: a, z: front, s: 3, a: 0 })
    }
    // Onto the ledge and across it, for a rest - unless it's under a roof.
    if (next && !next.roof) to.route.push([0, 0, top, z1 + depths[k + 1] + (next.rows || next.slides ? PANEL : 0) + 0.6])

    band.beams?.forEach((at, i) => {
      to.beams.push({ minX: -W, maxX: W, y: y + band.h * at, z: front + 0.45, period: band.pulse, phase: (i * 0.43) % 1 })
    })
    band.wind?.forEach((force, i) => {
      const part = band.h / band.wind.length
      to.winds.push({ minY: y + part * i, maxY: y + part * (i + 1), z: front, force, period: band.gusts, phase: (i * 0.31 + k * 0.2) % 1 })
    })
    y = top
  })
  return face
}
