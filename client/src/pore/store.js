import { create } from 'zustand'

import { ALL_THREE, freshDay, GIFTS, tasksOf, today } from './daily'
import { BOOK_GIFTS, bookSize, bonusFor, BOSS, clientOf, comboCoins, FIRST_LOOK, FIRST_PICK, FOUND, GUIDE, HARD, levelGift, levelOf, LOOK, PLACES, PLUGS, RUSH, rushClient, rushCoins, SORE, SPECIALS, TOOL, TOOLS, WISHES, wishPay } from './rules'
import { playAir, setAirVolume, setVolume, sound } from './sound'

/** The player's progress, kept on this device. */
const KEY = 'porepop.save.v1'
const FREE = Object.fromEntries(TOOLS.filter((t) => !t.price).map((t) => [t.id, 0]))
const NONE = { total: 0, popped: 0, loose: 0, calm: 0, healed: 0, hard: 0, sore: 0, step: -1, part: 0 }
/** How this client's wish is going: `state` is on, met or missed. */
const HOPING = { did: 0, state: 'on' }

function readSave() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    return s && typeof s.coins === 'number' && Number.isInteger(s.n) ? s : null
  } catch {
    return null
  }
}
const save = readSave()
const look = { ...FIRST_LOOK, ...save?.look }
for (const k of Object.keys(FIRST_LOOK)) if (!LOOK[k][look[k]]) look[k] = FIRST_LOOK[k]

export const useSpa = create((set, get) => ({
  /** load, start (choosing the first client) or play. */
  screen: 'load',
  coins: save?.coins ?? 0,
  /** Tool id -> version (0-3); missing = not bought. */
  owned: { ...FREE, ...save?.owned },
  tool: 'loop',
  seed: save?.seed ?? Math.floor(Math.random() * 1e6) + 1,
  n: save?.n ?? 0,
  pick: save?.pick ?? null,
  handTone: save?.handTone ?? 'peach',
  client: null,
  /** Pores of the client who was in the chair when the game was closed. */
  pores: save?.pores ?? null,
  counts: NONE,
  /** Index into GUIDE, or -1 once it's over. */
  guide: save?.guide ?? 0,
  guideLeft: GUIDE[0].times,
  /** What Dew is saying, and until when. */
  say: null,
  orbit: false,
  panel: null,
  result: null,
  hidden: false,
  /** Playing with a finger rather than a mouse (the last one used), and whether tools reach out above it. */
  touch: window.matchMedia?.('(pointer: coarse)').matches ?? false,
  above: save?.above ?? true,
  /** What has been explained once: {above, sharp}. */
  told: save?.told ?? {},
  volume: save?.volume ?? 1,
  airVolume: save?.airVolume ?? 0.5,

  /** All the pores ever emptied, stars won, best combo and best rush. */
  life: { pores: 0, stars: 0, combo: 0, rush: 0, ...save?.life },
  /** What's worn and playing: {hat, nail, mask, room, air}, and what has been bought ('hat:cat'). */
  look,
  bought: save?.bought ?? [],
  daily: save?.daily?.day === today() ? save.daily : freshDay(),
  /** Daily gifts taken so far: the next one is GIFTS[gifts % 7]. */
  gifts: save?.gifts ?? 0,
  /** The plug book: {plug id: how many}, and the sizes already paid for. */
  book: save?.book ?? {},
  bookPaid: save?.bookPaid ?? [],
  wish: save?.wish ?? HOPING,
  /** The rare plug this client had, if it was a new one. */
  found: null,
  combo: 0,
  /** The towel with everything that came out of this face is being shown. */
  tray: false,
  /** null, or {phase: wait | count | go | over, left, score, best, record}. */
  rush: null,

  /** The client who is ready behind the first choice. */
  seated: null,
  /** Makes the first client ready while the player is still choosing, as if they left it as it is. */
  rehearse: () => {
    const { n, seed } = get()
    set({ client: clientOf(n, seed, FIRST_PICK) })
  },
  begin: (pick) => {
    const s = get()
    if (pick) set({ pick, handTone: pick.hands })
    // Already in the chair?
    if (pick && s.client && pick.tone === FIRST_PICK.tone && pick.sex === FIRST_PICK.sex) {
      set({ screen: s.seated === s.client ? 'play' : 'load' })
      return
    }
    set({ screen: 'load', client: clientOf(s.n, s.seed, pick ?? s.pick) })
  },
  setTool: (tool) => {
    const s = get()
    if (!(tool in s.owned) || (s.rush && !RUSH.tools.includes(tool))) return
    set({ tool, orbit: false })
    sound.tap()
  },
  /** Buys a tool, or its next version. */
  buy: (id) => {
    const { coins, owned, rush } = get()
    const t = TOOL[id]
    const has = id in owned
    const cost = has ? t.up[owned[id]] : t.price
    if (rush || cost === undefined || coins < cost) return false
    set({ coins: coins - cost, owned: { ...owned, [id]: has ? owned[id] + 1 : 0 }, tool: id, orbit: false })
    sound.done(0)
    write()
    return true
  },
  /** Puts on something of the shop's looks, buying it first. */
  wear: (kind, id) => {
    const { coins, bought, look: now } = get()
    const { price } = LOOK[kind][id]
    const key = `${kind}:${id}`
    const has = !price || bought.includes(key)
    if (!has && coins < price) return false
    set({ look: { ...now, [kind]: id }, ...(has ? {} : { coins: coins - price, bought: [...bought, key] }) })
    if (has) sound.tap()
    else sound.done(0)
    if (kind === 'air') playAir(id)
    write()
    return true
  },
  setVolumes: (v) => {
    set(v)
    if (v.volume !== undefined) setVolume(v.volume)
    if (v.airVolume !== undefined) setAirVolume(v.airVolume)
    write()
  },
  next: () => {
    const { n, seed } = get()
    const client = clientOf(n + 1, seed)
    set({ n: n + 1, client, pores: null, result: null, tray: false, combo: 0, say: null, counts: NONE, tool: 'loop', orbit: false, wish: HOPING, found: null })
    const news = client.n === PLACES[client.place].from ? PLACES[client.place].text : client.special ? SPECIALS[client.special].text : client.n === HARD.from ? HARD.text : client.n === SORE.from ? SORE.text : null
    if (news) get().tell(news, 7000)
    else if (client.wish) get().tell(`${client.name} has a wish: “${WISHES[client.wish.id].text(client.wish.goal)}”`, 6000)
    write()
  },
  /** Something worth saying once ever. */
  tellOnce: (key, text, ms) => {
    const { told, tell } = get()
    if (told[key]) return
    set({ told: { ...told, [key]: 1 } })
    tell(text, ms)
  },
  tell: (text, ms = 4200) => set({ say: { text, id: Math.random(), ms } }),

  // --- today's gift and tasks ---
  takeGift: () => {
    const { daily, gifts, coins } = get()
    if (daily.gift) return
    set({ daily: { ...daily, gift: true }, gifts: gifts + 1, coins: coins + GIFTS[gifts % GIFTS.length] })
    sound.done()
    write()
  },
  takeTask: (id) => {
    const { daily, coins } = get()
    const tasks = tasksOf(daily.day)
    const pays = id === 'all' ? ALL_THREE : tasks.find((t) => t.id === id)?.pays
    const ready = id === 'all' ? tasks.every((t) => daily.paid.includes(t.id)) : tasks.some((t) => t.id === id && (daily.did[id] ?? 0) >= t.goal)
    if (!ready || !pays || daily.paid.includes(id)) return
    set({ daily: { ...daily, paid: [...daily.paid, id] }, coins: coins + pays })
    sound.done(0)
    write()
  },

  /** The book's gift for `size` different plugs. */
  takeBook: (size) => {
    const { book, bookPaid, coins } = get()
    const pays = BOOK_GIFTS.find(([n]) => n === size)?.[1]
    if (!pays || bookSize(book) < size || bookPaid.includes(size)) return
    set({ bookPaid: [...bookPaid, size], coins: coins + pays })
    sound.done(1)
    write()
  },

  // --- the rush ---
  /** A minute against the clock. Whoever is in the chair waits, just as they are. */
  startRush: () => {
    const s = get()
    if (s.rush && s.rush.phase !== 'over') return
    if (!s.rush) {
      write()
      parked = { client: s.client, pores: notes?.(s.client) ?? s.pores, counts: s.counts, result: s.result, tool: s.tool }
    }
    const client = rushClient(Math.floor(Math.random() * 1e6) + 1)
    set({ rush: { phase: 'wait', left: RUSH.seconds, score: 0 }, client, pores: null, result: null, tray: false, counts: NONE, tool: 'fingers', panel: null, say: null, combo: 0, orbit: false })
  },
  leaveRush: () => {
    if (!get().rush || !parked) return
    const p = parked
    parked = null
    // Back in a new chair, so that the view takes them for someone else.
    set({ rush: null, client: { ...p.client }, pores: p.pores, counts: p.counts, result: p.result, tool: p.tool, combo: 0 })
    write()
  },
}))

/** Who waits while a rush is on: {client, pores, ...}. */
let parked = null
let notes = null
/** `notes`: where to ask for the state of the pores (Spa.notes). */
export function keepNotes(fn) {
  notes = fn
}
export function write() {
  const s = useSpa.getState()
  if (!s.client) return
  const { coins, owned, seed, n, pick, handTone, guide, volume, airVolume, life, look: worn, bought, daily, gifts, book, bookPaid, wish, above, told } = s
  // A client who has gone home glowing isn't due again: the next visit starts with the next one.
  const over = parked ? parked.result : s.result
  const pores = over ? null : parked ? parked.pores : (notes?.(s.client) ?? null)
  try {
    localStorage.setItem(KEY, JSON.stringify({ coins, owned, seed, n: over ? n + 1 : n, pick, handTone, guide, volume, airVolume, life, look: worn, bought, daily, gifts, pores, book, bookPaid, wish: over ? undefined : wish, above, told }))
  } catch {
    // Private mode: this visit still works, it just isn't remembered.
  }
}
export function wipeSave() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing was saved, then.
  }
}

const CHEER = ['Ooh, satisfying!', 'That was a deep one!', 'So clean!', 'You have gentle hands.', 'Glowing already!', 'Pop pop pop!', 'Ahh… much better.']
let sinceCheer = 0

/** Adds to today's tasks: {id: how much}. `combo` counts the best one, the others add up. */
function count(daily, add) {
  const day = daily.day === today() ? daily : freshDay()
  const did = { ...day.did }
  for (const [k, n] of Object.entries(add)) if (n) did[k] = k === 'combo' ? Math.max(did[k] ?? 0, n) : (did[k] ?? 0) + n
  return { ...day, did }
}

/** What a finished face pays, and what it counts for. */
function finished(s, change, stars) {
  const bonus = bonusFor(stars, s.n) * (s.client.special === 'vip' ? 2 : 1)
  const life = change.life ?? s.life
  // Wishes about what not to do come true at the end.
  const wish = change.wish ?? s.wish
  const id = s.client.wish?.id
  const late = wish.state === 'on' && (id === 'novac' || id === 'gentle')
  const pay = wishPay(s.n)
  if (late) change.wish = { ...wish, state: 'met' }
  const met = id && (late || wish.state === 'met')
  change.result = { stars, bonus, wish: met ? pay : 0 }
  change.coins = (change.coins ?? s.coins) + bonus + (late ? pay : 0)
  change.life = { ...life, stars: life.stars + stars }
  change.daily = count(change.daily ?? s.daily, { clients: 1, wish: late ? 1 : 0 })
  change.panel = null
  change.combo = 0
  sound.done(stars - 1)
}

/** One thing that happened, as the client's wish sees it: the wish as it is now. */
function wishAfter(wish, { id, goal }, e) {
  if (wish.state !== 'on') return wish
  let { did } = wish
  let ok = true
  if (id === 'steady') did = e.type === 'slip' ? 0 : did + (e.type === 'pop' && e.tool === 'tweezers' ? 1 : 0)
  else if (id === 'fingers') did += e.type === 'pop' && e.tool === 'fingers' ? 1 : 0
  else if (id === 'hunt' && e.type === 'pop') {
    did++
    if (e.gold) return { did, state: 'met' }
    ok = did < goal
  } else if (id === 'novac') ok = e.tool !== 'vacuum'
  else if (id === 'gentle') ok = e.type !== 'ouch'
  if (!ok) return { did, state: 'missed' }
  if (did === wish.did) return wish
  return { did, state: id !== 'hunt' && did >= goal ? 'met' : 'on' }
}

/** Takes in what happened in the last tenth of a second. Never called from a frame. */
export function digest(events, counts, todo, combo = 0) {
  const s = useSpa.getState()
  const change = {}
  const rush = s.rush
  let coins = 0
  let points = 0
  let popped = 0
  const did = { pores: 0, big: 0, gold: 0, calm: 0, fingers: 0, combo: rush ? 0 : combo }
  let { guide, guideLeft, wish, book } = s
  const asked = rush ? null : s.client.wish
  for (const e of events) {
    if (asked) wish = wishAfter(wish, asked, e)
    if (e.type === 'pop') {
      coins += e.coins
      points += e.coins
      popped++
      if (e.coins >= 5 && !e.gold) did.big++
      if (e.gold) did.gold++
      if (e.tool === 'fingers') did.fingers++
      if (rush) continue
      if (e.rare >= 0) {
        const { id, name } = PLUGS[e.rare]
        const first = !book[id]
        const pays = first ? FOUND.first : FOUND.again
        book = { ...book, [id]: (book[id] ?? 0) + 1 }
        coins += pays
        if (first) change.found = id
        s.tell(first ? `${name}! New in your plug book: +${pays} coins.` : `Another one for the book: ${name}, +${pays} coins.`, 5000)
        sound.done(1)
      } else if (e.gold) s.tell('A golden plug! Lucky you!')
      else if (e.coins >= 5 && guide < 0) s.tell('Wow, a giant one!')
      else if (++sinceCheer > 24 && guide < 0) {
        sinceCheer = 0
        s.tell(CHEER[Math.floor(Math.random() * CHEER.length)], 2600)
      }
    } else if (e.type === 'calm') did.calm++
    else if (e.type === 'dry') s.tell(e.wax ? 'The wax is set. Drag across it to pull it off!' : 'The mask is dry. Drag across it to peel!')
    else if (e.type === 'strip') s.tell('That’s a whole strip. Let go: it sets in a second.', 2600)
    else if (e.type === 'tank') s.tell('Tank’s full! Emptying it…', 2200)
    else if (e.type === 'slip' && !rush) s.tell('It slipped! Pull a little slower.', 2200)
    else if (e.type === 'ouch') s.tell('Ouch! The red ones are sore: tweezers only, please.', 3000)
    else if (e.type === 'hard') s.tell('Hard as stone! Brush cooling gel on it first.', 3000)
    else if (e.type === 'boss' || e.type === 'step') s.tell(`${BOSS[e.step].text}.`, 3500)
    if (guide >= 0 && e.type === GUIDE[guide].until && --guideLeft <= 0) {
      guide = guide + 1 < GUIDE.length ? guide + 1 : -1
      guideLeft = guide < 0 ? 0 : GUIDE[guide].times
    }
  }
  if (combo !== s.combo) {
    change.combo = combo
    // Every ten on the way from the last look to this one.
    if (combo > s.combo) for (let k = Math.floor(s.combo / 10) + 1; k * 10 <= combo; k++) (coins += comboCoins(k * 10)), (points += 2)
  }
  did.pores = popped
  if (popped) {
    // Combos of a rush, where pores fill up again, are another matter.
    const life = { ...s.life, pores: s.life.pores + popped, combo: Math.max(s.life.combo, did.combo) }
    const was = levelOf(s.life.pores).level
    const now = levelOf(life.pores).level
    if (now > was) {
      coins += levelGift(now)
      if (!rush) s.tell(`Level ${now}! Here are ${levelGift(now)} coins.`)
      sound.done(1)
    }
    change.life = life
  }
  if (asked?.id === 'combo' && wish.state === 'on' && combo > wish.did) wish = { did: Math.min(combo, asked.goal), state: combo >= asked.goal ? 'met' : 'on' }
  if (wish !== s.wish) {
    change.wish = wish
    if (wish.state === 'met') {
      did.wish = 1
      coins += wishPay(s.n)
      s.tell(`Wish granted! ${s.client.name} gives you ${wishPay(s.n)} coins.`)
      sound.done(1)
    } else if (wish.state === 'missed') s.tell('Never mind the wish. You’re doing great!', 2600)
  }
  if (book !== s.book) change.book = book
  if (popped || did.calm) change.daily = count(s.daily, did)
  if (rush) {
    if (rush.phase === 'go' && points) change.rush = { ...rush, score: rush.score + points }
    // The rush pays at the end, by its score: only a level's gift comes on the way.
    coins = Math.max(0, coins - points)
    if (coins) change.coins = s.coins + coins
    if (counts.total !== s.counts.total) change.counts = counts
    if (Object.keys(change).length) useSpa.setState(change)
    return
  }
  // Nothing left of what this step asks for: on to the next.
  const none = { pop: counts.popped === counts.total, wipe: !counts.loose, calm: counts.calm === counts.popped, heal: counts.healed === counts.popped }
  if (guide >= 0 && counts.total && none[GUIDE[guide].until]) {
    guide = guide + 1 < GUIDE.length ? guide + 1 : -1
    guideLeft = guide < 0 ? 0 : GUIDE[guide].times
  }
  if (coins) change.coins = s.coins + coins
  if (guide !== s.guide) {
    change.guide = guide
    sound.coin()
    if (guide >= 0) change.tool = GUIDE[guide].tool
  }
  if (guideLeft !== s.guideLeft) change.guideLeft = guideLeft
  const c = s.counts
  if (Object.keys(counts).some((k) => c[k] !== counts[k])) {
    change.counts = counts
    if (counts.total && counts.popped === counts.total && c.popped < c.total && guide < 0) s.tell('Every pore is empty! Now tidy up, cool and close them all: then the next client can come in.', 6000)
    // Nobody goes home half done: the next client comes when the whole face is.
    if (counts.total && !todo && !s.result) finished(s, change, 3)
  }
  if (Object.keys(change).length) useSpa.setState(change)
}

/** The rush's clock, ten times a second: 3, 2, 1, a minute, and the score. */
export function runRush(spa, now = performance.now()) {
  const { rush } = useSpa.getState()
  if (!rush) return
  const set = (r) => useSpa.setState({ rush: { ...rush, ...r } })
  if (rush.phase === 'wait') {
    spa.find()
    set({ phase: 'count', from: now, left: 3 })
    sound.tick()
  } else if (rush.phase === 'count') {
    const left = 3 - Math.floor((now - rush.from) / 800)
    if (left === rush.left) return
    sound.tick(left <= 0)
    if (left > 0) return set({ left })
    set({ phase: 'go', from: now, left: RUSH.seconds })
  } else if (rush.phase === 'go') {
    const left = Math.max(0, Math.ceil(RUSH.seconds - (now - rush.from) / 1000))
    if (left === rush.left) return
    if (left <= 3 && left > 0) sound.tick()
    if (left) return set({ left })
    spa.stopWork()
    const s = useSpa.getState()
    const { score } = s.rush
    const record = score > s.life.rush
    useSpa.setState({
      rush: { ...rush, phase: 'over', left: 0, score, record },
      coins: s.coins + rushCoins(score),
      life: { ...s.life, rush: Math.max(s.life.rush, score) },
      daily: count(s.daily, { rush: 1 }),
      combo: 0,
    })
    sound.done(record ? 2 : 1)
    write()
  }
}
