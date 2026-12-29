import { create } from 'zustand'

import { TOOLS } from './rules'

/** Pictures of the tools, taken of the very models in your hand (engine/photo.js): key -> image. */
export const usePics = create(() => ({}))

/** What a tool's picture depends on: its version, your mask, your hands and their polish. */
export const picKey = (id, level, { look, handTone }) => (id === 'fingers' ? `fingers:${handTone}:${look.nail}` : `${id}:${level}${id === 'clay' ? look.mask : ''}`)

/** The pictures the menus want now and don't have yet: [key, tool, version]. */
export function picsMissing(s) {
  const have = usePics.getState()
  return TOOLS.map(({ id }) => [id, s.rush ? 0 : (s.owned[id] ?? 0)])
    .map(([id, level]) => [picKey(id, level, s), id, level])
    .filter(([key]) => !have[key])
}
