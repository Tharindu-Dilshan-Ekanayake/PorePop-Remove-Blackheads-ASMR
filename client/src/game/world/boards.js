import { formatDuration, formatNumber } from '@shared/format'

/** Your own value on each board, for offline play, and how each is written. */
const BOARDS = {
  wins: { own: (p) => p.stats.totalWins, format: formatNumber },
  rebirths: { own: (p) => p.rebirths, format: formatNumber },
  playtime: { own: (p) => p.stats.playtime, format: (v) => formatDuration(v * 1000) },
}

/** Rows for a board, `{ name, text }`: the server's top 10, or just you when offline. */
export function boardRows(leaderboards, profile, id) {
  const { own, format } = BOARDS[id]
  const rows = leaderboards?.[id]?.length ? leaderboards[id] : [{ name: profile.name, value: own(profile) }]
  return rows.slice(0, 10).map(({ name, value }) => ({ name, text: format(value) }))
}
