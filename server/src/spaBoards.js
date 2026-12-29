import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { resolveIdentity } from './bloxityApi.js'
import { isCentipede } from './bloxityEnv.js'
import { sendScores } from './bloxityLeaderboards.js'

/**
 * The face spa's leaderboards (client/src/pore): this week's best rush, stars, and pores
 * emptied. The spa is played on the player's own device, so what comes in here is a claim:
 * it is kept within what a person could have done since the last one, and never goes down.
 * That stops silly numbers, not a patient cheat.
 *
 * Kept apart from the centipede game's saves: its own MongoDB collection, or its own file.
 */
export const SPA_BOARDS = [
  { id: 'rush', label: 'Best Rush', order: 'desc', mode: 'best', format: 'number', reset: 'none' },
  { id: 'stars', label: 'Glow Stars', order: 'desc', mode: 'best', format: 'number', reset: 'none' },
  { id: 'pores', label: 'Pores Emptied', order: 'desc', mode: 'best', format: 'compact', reset: 'none' },
]
const TOP = 20
const DAY = 86_400_000
/** More points than a minute with the plain tools can give. */
export const MAX_RUSH = 1500
/** Someone's first score may bring what they did before they were ever online. */
const FIRST_PORES = 5000
const PORES_A_SECOND = 8

/** Weeks start on Monday, UTC. */
export const weekOf = (now) => Math.floor((now / DAY + 3) / 7)
const whole = (n) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0)

/** What we take of a claim `{ pores, stars, rush }`, given what we had (`old`, or null). */
export function accept(old, claim, now) {
  const week = weekOf(now)
  const had = old ?? { pores: 0, stars: 0, rush: 0, best: 0, week, at: 0 }
  const room = old ? 200 + Math.min(((now - had.at) / 1000) * PORES_A_SECOND, 20_000) : FIRST_PORES
  const pores = Math.max(had.pores, Math.min(whole(claim?.pores), Math.floor(had.pores + room)))
  // Three stars a client, and the easiest client has 27 pores.
  const stars = Math.max(had.stars, Math.min(whole(claim?.stars), Math.floor(pores / 27) * 3))
  const rush = whole(claim?.rush) <= MAX_RUSH ? whole(claim?.rush) : 0
  return { pores, stars, rush: Math.max(had.week === week ? had.rush : 0, rush), best: Math.max(had.best, rush), week, at: now }
}

/** Guests get a number, so nothing anyone types is ever shown to others. */
export function guestName(id) {
  let h = 7
  for (const c of id) h = (h * 31 + c.codePointAt(0)) % 9000
  return `Guest ${1000 + h}`
}

async function openMongo(uri) {
  const { MongoClient } = await import('mongodb')
  const client = new MongoClient(uri, { maxPoolSize: 5 })
  await client.connect()
  const all = client.db().collection('spa_players')
  await Promise.all([all.createIndex({ week: -1, rush: -1 }), all.createIndex({ stars: -1 }), all.createIndex({ pores: -1 })])
  const filter = (board, week) => ({ [board]: { $gt: 0 }, ...(board === 'rush' ? { week } : {}) })
  return {
    get: (id) => all.findOne({ _id: id }),
    put: (id, row) => all.updateOne({ _id: id }, { $set: row }, { upsert: true }),
    top: async (board, week) => (await all.find(filter(board, week)).sort({ [board]: -1, at: 1 }).limit(TOP).toArray()).map((r) => ({ id: r._id, name: r.name, value: r[board] })),
    above: (board, week, value) => all.countDocuments({ ...filter(board, week), [board]: { $gt: value } }),
    close: () => client.close(),
  }
}

async function openSqlite(path) {
  const { DatabaseSync } = await import('node:sqlite')
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(`CREATE TABLE IF NOT EXISTS spa (id TEXT PRIMARY KEY, name TEXT NOT NULL, pores INTEGER NOT NULL, stars INTEGER NOT NULL,
    rush INTEGER NOT NULL, best INTEGER NOT NULL, week INTEGER NOT NULL, at INTEGER NOT NULL)`)
  // `board` is always one of SPA_BOARDS, never what a client sent.
  const where = (board) => `${board} > 0 AND (? = week OR '${board}' <> 'rush')`
  return {
    get: async (id) => db.prepare('SELECT * FROM spa WHERE id = ?').get(id) ?? null,
    put: async (id, r) =>
      db
        .prepare('INSERT OR REPLACE INTO spa (id, name, pores, stars, rush, best, week, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(id, r.name, r.pores, r.stars, r.rush, r.best, r.week, r.at),
    top: async (board, week) => db.prepare(`SELECT id, name, ${board} AS value FROM spa WHERE ${where(board)} ORDER BY ${board} DESC, at LIMIT ${TOP}`).all(week),
    above: async (board, week, value) => db.prepare(`SELECT COUNT(*) AS n FROM spa WHERE ${where(board)} AND ${board} > ?`).get(week, value).n,
    close: async () => db.close(),
  }
}

const FILE = process.env.SPA_DB_PATH || fileURLToPath(new URL('../data/spa.db', import.meta.url))
let store = null
export async function openSpaBoards({ mongoUri = process.env.MONGODB_URI, path = FILE } = {}) {
  store = mongoUri ? await openMongo(mongoUri) : await openSqlite(path)
}
export async function closeSpaBoards() {
  await store?.close()
  store = null
}

/** Player id -> when they last sent something: once in two seconds is plenty. */
const lastAt = new Map()

/** Takes in a claim. Resolves the player's row, or null when it came too soon. */
export async function submit({ playerId, verified, name }, claim, now = Date.now()) {
  if (now - (lastAt.get(playerId) ?? 0) < 2000) return null
  if (lastAt.size > 5000) lastAt.clear()
  lastAt.set(playerId, now)
  const row = { ...accept(await store.get(playerId), claim, now), name: verified && name ? String(name).slice(0, 24) : guestName(playerId) }
  await store.put(playerId, row)
  if (verified) pending.set(playerId, row)
  return row
}

/** The three boards as `playerId` sees them: `me` marks their line; nobody's id goes out. */
export async function boardsFor(playerId, now = Date.now()) {
  const week = weekOf(now)
  const mine = playerId ? await store.get(playerId) : null
  const out = {}
  for (const { id } of SPA_BOARDS) {
    const top = await store.top(id, week)
    const value = mine && (id !== 'rush' || mine.week === week) ? mine[id] : 0
    out[id] = {
      top: top.map((r) => ({ name: r.name, value: r.value, me: r.id === playerId })),
      you: value ? { value, place: (await store.above(id, week, value)) + 1 } : null,
    }
  }
  return out
}

// --- To Boxity ------------------------------------------------------------------------
const pending = new Map()
const lastSent = new Map()
/**
 * Every 20 s, signed-in players' new scores. Not under the centipede game's id: these boards
 * would turn up in that game.
 */
export function startSpaReports() {
  const token = process.env.BLOXITY_REPORT_TOKEN
  if (!token || isCentipede) return () => {}
  const id = setInterval(async () => {
    if (!pending.size) return
    const rows = [...pending]
    pending.clear()
    const scores = rows.flatMap(([player, r]) => [
      { board: 'rush', userId: `legion_${player}`, score: r.best },
      { board: 'stars', userId: `legion_${player}`, score: r.stars },
      { board: 'pores', userId: `legion_${player}`, score: r.pores },
    ])
    await sendScores(scores, lastSent, { token, boards: SPA_BOARDS })
    // Boxity didn't take them: again next time, unless there's something newer.
    for (const [player, r] of rows) if (!lastSent.has(`legion_${player}|rush`) && !pending.has(player)) pending.set(player, r)
    lastSent.clear()
  }, 20_000)
  return () => clearInterval(id)
}

/** GET /api/spa/boards and POST /api/spa/score. */
export function spaRoutes(app) {
  const answer = (fn) => async (req, res) => {
    try {
      res.json(await fn(req))
    } catch (err) {
      console.warn('[spa]', err?.message || err)
      res.status(err?.message === 'Missing player id' ? 400 : 500).json({ error: 'No boards right now' })
    }
  }
  app.post(
    '/api/spa/score',
    answer(async (req) => {
      const who = await resolveIdentity(req.body)
      await submit(who, req.body?.score)
      return { boards: await boardsFor(who.playerId) }
    }),
  )
  app.get('/api/spa/boards', answer(async () => ({ boards: await boardsFor(null) })))
}
