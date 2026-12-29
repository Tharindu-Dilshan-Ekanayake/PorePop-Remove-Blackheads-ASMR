import { random } from './engine/random'

/** Every number and name of the spa: tools and their prices, clients, coins. */
export const TITLE = 'PorePop'

/**
 * `does`: extract (gets plugs out), tidy (takes loose ones away), soothe (calms red skin) or
 * mend (closes pores). `up`: what each better version costs.
 */
export const TOOLS = [
  { id: 'loop', name: 'Pore loop', does: 'extract', price: 0, up: [40, 140, 420], hint: 'Hold over a spot until it pops' },
  { id: 'tweezers', name: 'Tweezers', does: 'extract', price: 0, up: [40, 140, 420], hint: 'Grab a spot and pull away slowly' },
  { id: 'fingers', name: 'Fingers', does: 'extract', price: 0, up: [60, 180, 500], hint: 'Hold to squeeze, let go to rest' },
  { id: 'vacuum', name: 'Candy vacuum', does: 'extract', price: 0, up: [120, 320, 800], hint: 'Hold and glide: it swallows everything' },
  { id: 'spatula', name: 'Skin spatula', does: 'extract', price: 200, up: [150, 400, 900], hint: 'Glide the blade under the tips' },
  { id: 'wax', name: 'Warm wax', does: 'extract', price: 350, up: [180, 450, 1000], hint: 'Spread a strip, let it set, then drag to pull it off' },
  { id: 'clay', name: 'Peel-off mask', does: 'extract', price: 500, up: [200, 500, 1200], hint: 'Paint it on, let it dry, then drag to peel' },
  { id: 'cloth', name: 'Cotton pad', does: 'tidy', price: 0, up: [30, 90, 260], hint: 'Wipe away the loose bits' },
  { id: 'gel', name: 'Cooling gel', does: 'soothe', price: 0, up: [30, 90, 260], hint: 'Brush over the red patches' },
  { id: 'cream', name: 'Pore cream', does: 'mend', price: 0, up: [30, 90, 260], hint: 'Smooth over the open pores' },
]
export const TOOL = Object.fromEntries(TOOLS.map((t) => [t.id, t]))
/** The look and names of versions 1 to 4. */
export const FINISH = [
  { name: 'Steel', tint: '#ffffff' },
  { name: 'Rose gold', tint: '#ffc3ae' },
  { name: 'Gold', tint: '#ffd774' },
  { name: 'Aurora', tint: '#a9e6ff' },
]
export const SPEED = [1, 1.4, 1.9, 2.6]
export const REACH = [1, 1.15, 1.3, 1.5]
export const TANK = [40, 60, 90, 140]
/** Dabs of wax in one strip: it takes everything under it, hard ones too, but it's no mask for a whole face. */
export const STRIP = [22, 28, 36, 48]

/** Seconds of work a plug takes with the first loop. */
export const workOf = (r) => 0.28 + r * 26
export const GOLD = 15
export const coinsFor = (r, kind) => (kind === 2 ? GOLD : r > 0.0235 ? 5 : r > 0.0115 ? 2 : 1)
/** Every tenth pop of a combo pays extra. */
export const comboCoins = (n) => (n > 0 && n % 10 === 0 ? 2 + Math.min(n / 10, 5) : 0)
export const bonusFor = (stars, served) => stars * (10 + Math.min(served, 30) * 2)

/** How many pores the nth client (from 0) comes with. */
export const poresFor = (n) => Math.min(150, 46 + n * 9)

/** What the first choice stands on: that client is made ready while the player looks. */
export const FIRST_PICK = { tone: 'peach', sex: 'female', hands: 'porcelain' }
export const TONES = [
  { id: 'porcelain', race: 'caucasian', skin: '#f3d0b8', flush: '#e58a78', lip: '#cf7f7c' },
  { id: 'peach', race: 'asian', skin: '#ecbd98', flush: '#dd7f68', lip: '#c4706b' },
  { id: 'honey', race: 'caucasian', skin: '#d79f77', flush: '#c96e56', lip: '#b0635b' },
  { id: 'caramel', race: 'asian', skin: '#b87b53', flush: '#ad5846', lip: '#98534b' },
  { id: 'chestnut', race: 'african', skin: '#8a5638', flush: '#8c4636', lip: '#7c4640' },
  { id: 'cocoa', race: 'african', skin: '#5d3827', flush: '#6e3329', lip: '#5e3331' },
]
/** Every third client has something about them. */
export const SPECIALS = {
  giant: { name: 'Giant pores', text: 'Fewer pores, but huge ones!' },
  nose: { name: 'Strawberry nose', text: 'It’s all on the nose. Zoom in!' },
  vip: { name: 'VIP', text: 'A VIP! Every coin counts double.' },
  tiny: { name: 'Tiny pores', text: 'Lots and lots of tiny ones.' },
  gold: { name: 'Golden day', text: 'So many golden plugs in there!' },
  boss: { name: 'Boss pore', text: 'A boss pore! It takes four tools, one after the other.' },
}

/** The boss pore, every fifth client: which tool each step takes, and how far out it brings the plug. */
export const BOSS = [
  { tool: 'gel', to: 0.04, text: 'Soften it with cooling gel' },
  { tool: 'loop', to: 0.3, text: 'Loosen it with the pore loop' },
  { tool: 'fingers', to: 0.6, text: 'Squeeze it up with your fingers' },
  { tool: 'tweezers', to: 1, text: 'Pull it out with tweezers, slowly' },
]
export const BOSS_COINS = 30
const isBoss = (n) => n % 5 === 4

/**
 * Where the work is. From `from` on every third client comes for their back, and later every third
 * for their ears; specials and bosses (never on those turns) stay on the face. `share`: how many
 * pores, against a face. `size`: how big they are.
 */
export const PLACES = {
  face: { name: 'Face', what: 'face', share: 1, size: 1 },
  back: { name: 'Back', what: 'back', from: 7, turn: 1, share: 1, size: 1.6, text: 'Something new: a back! Lots of room for wax and masks.' },
  ear: { name: 'Ears', what: 'pair of ears', from: 12, turn: 0, share: 0.5, size: 0.72, text: 'Something new: ears! Do both: Find takes you to the other one.' },
}
export const placeOf = (n) => (isBoss(n) ? 'face' : (Object.keys(PLACES).find((id) => n >= PLACES[id].from && n % 3 === PLACES[id].turn) ?? 'face'))
/** The next new place after the nth client, and how many clients until then; or null. */
export function nextPlace(n) {
  const id = Object.keys(PLACES).find((k) => PLACES[k].from > n)
  return id ? { ...PLACES[id], id, left: PLACES[id].from - n } : null
}
/** The downloads a client needs. */
export const filesOf = (client) => (client.place === 'back' ? [`back-${client.sex}`] : ['shape', client.head, 'shirt'])

/** From which client on some pores are hard (gel first) or sore (tweezers only), and how many of them. */
export const HARD = { from: 3, text: 'Some are rock hard today. Brush cooling gel on those first!' }
export const SORE = { from: 6, text: 'The ones with a red ring are sore. Only use tweezers there!' }
export const hardShare = (n) => (n < HARD.from ? 0 : Math.min(0.25, 0.08 + (n - HARD.from) * 0.015))
export const soreShare = (n) => (n < SORE.from ? 0 : Math.min(0.15, 0.06 + (n - SORE.from) * 0.01))

/** What a client asks for. Granting it pays; missing it costs nothing. `goal(n)` grows with the clients. */
export const WISHES = {
  combo: { text: (g) => `A combo of ${g}, please!`, goal: (n) => Math.min(40, 8 + n * 2) },
  steady: { text: (g) => `${g} with tweezers, no slips`, goal: (n) => Math.min(12, 4 + Math.floor(n / 2)) },
  fingers: { text: (g) => `Squeeze ${g} by hand`, goal: (n) => Math.min(40, 12 + n * 2) },
  novac: { text: () => 'No vacuum, it tickles!', goal: () => 0 },
  hunt: { text: (g) => `Find my gold plug in ${g} pops`, goal: () => 20 },
  gentle: { text: () => 'Be gentle: not one ouch!', goal: () => 0, from: SORE.from },
}
export const wishPay = (n) => 20 + Math.min(n, 20) * 3
function wishOf(n, seed) {
  if (n < 1 || isBoss(n)) return null
  const ids = Object.keys(WISHES)
  // In turns, so never the same one twice in a row.
  const at = Math.floor(random(seed * 17 + 5)() * ids.length)
  let id = ids[(at + n) % ids.length]
  if (n < WISHES[id].from) id = 'fingers'
  return { id, goal: WISHES[id].goal(n) }
}

/** The plug book: rare ones in two colours. The last three only come out of a boss pore. `odds`: how often, against each other. */
export const PLUGS = [
  { id: 'strawberry', name: 'Strawberry', a: '#ee5f74', b: '#ffe0dc', odds: 10 },
  { id: 'blueberry', name: 'Blueberry', a: '#4666c0', b: '#b4c5f7', odds: 10 },
  { id: 'mint', name: 'Mint', a: '#58c8a8', b: '#eafff6', odds: 10 },
  { id: 'pumpkin', name: 'Pumpkin', a: '#f08528', b: '#7a4218', odds: 7 },
  { id: 'lavender', name: 'Lavender', a: '#a182de', b: '#f3eaff', odds: 7 },
  { id: 'bee', name: 'Bumblebee', a: '#ffc52e', b: '#2a201d', odds: 5 },
  { id: 'candy', name: 'Candy', a: '#d61c3c', b: '#ffffff', odds: 4 },
  { id: 'zebra', name: 'Zebra', a: '#f8f4ee', b: '#2a2425', odds: 3 },
  { id: 'bubblegum', name: 'Bubblegum', a: '#ff70b4', b: '#66d2ff', odds: 2 },
  { id: 'king', name: 'The King', a: '#5a2796', b: '#ffcc4d', boss: true },
  { id: 'dragon', name: 'The Dragon', a: '#17855a', b: '#d6f06a', boss: true },
  { id: 'galaxy', name: 'The Galaxy', a: '#16245f', b: '#ff98e6', boss: true },
]
/** Coins for a rare plug: the first of its kind, or one more. And for filling the book. */
export const FOUND = { first: 25, again: 10 }
export const BOOK_GIFTS = [[4, 80], [8, 200], [12, 500]]
export const bookSize = (book) => PLUGS.filter((p) => book[p.id]).length
export const bookReady = (book, paid) => BOOK_GIFTS.some(([n]) => bookSize(book) >= n && !paid.includes(n))
/** Which one the nth client carries (an index into PLUGS), or -1: about two clients in three. */
function rareOf(n, seed) {
  if (isBoss(n)) return 9 + (Math.floor(n / 5) % 3)
  const rnd = random(seed * 13 + n * 104729 + 3)
  rnd()
  // The second client always has one, so that everyone finds out about the book.
  if (n < 1 || (rnd() > 0.65 && n > 1)) return -1
  const list = PLUGS.filter((p) => !p.boss)
  let k = rnd() * list.reduce((sum, p) => sum + p.odds, 0)
  return Math.max(0, list.findIndex((p) => (k -= p.odds) < 0))
}
const TURNS = ['giant', 'nose', 'vip', 'tiny', 'gold']

const HAIRS = ['#2a1a16', '#4b2d1f', '#6d432a', '#171315', '#9a6a3c', '#5f3328', '#c79a5c']
const SHIRTS = ['#6fa697', '#7f86bd', '#cf8d86', '#8fb0c9', '#c9a56b', '#a07fae']
const BANDS = ['#ffe3df', '#fff3d6', '#d9f0ea', '#e6e0fa', '#ffffff', '#ffd0c2']
const FEMALE = { light: ['bun', 'bob', 'long', 'bun'], dark: ['puff', 'bun', 'afro', 'puff'] }
const MALE = { light: ['short', 'crop', 'short'], dark: ['crop', 'afro', 'crop'] }
const NAMES = {
  female: ['Mina', 'Lola', 'Ada', 'Suri', 'Nia', 'Ivy', 'Rosa', 'Kiri', 'Zoe', 'Amara'],
  male: ['Leo', 'Kofi', 'Ren', 'Milo', 'Theo', 'Dev', 'Juno', 'Sam', 'Ravi', 'Otis'],
}

/** The nth client: always the same one for the same seed. `pick` is the first one's {tone, sex}. */
export function clientOf(n, seed, pick) {
  const rnd = random(seed * 31 + n * 7919 + 11)
  rnd()
  const from = (list) => list[Math.floor(rnd() * list.length)]
  let sex = rnd() < 0.5 ? 'female' : 'male'
  let tone = from(TONES)
  if (n === 0 && pick) {
    sex = pick.sex
    tone = TONES.find((t) => t.id === pick.tone) ?? tone
  }
  const dark = tone.race === 'african'
  // Four turns between one boss that falls on a third client and the next (every 15).
  const special = isBoss(n) ? 'boss' : n % 3 === 2 ? TURNS[(Math.floor(n / 15) * 4 + Math.floor((n % 15) / 3)) % TURNS.length] : null
  const place = placeOf(n)
  const pores = Math.round(poresFor(n) * PLACES[place].share)
  return {
    n,
    place,
    special,
    wish: wishOf(n, seed),
    rare: rareOf(n, seed),
    seed: Math.floor(rnd() * 1e9),
    sex,
    tone,
    head: `${tone.race}-${sex}`,
    name: from(NAMES[sex]),
    // Hair that hangs over the ears would be in the way.
    style: place === 'ear' ? (dark ? 'crop' : sex === 'female' ? 'bun' : 'crop') : from((sex === 'female' ? FEMALE : MALE)[dark ? 'dark' : 'light']),
    hair: dark || tone.id === 'caramel' ? from(['#171315', '#2a1a16', '#23150f']) : from(HAIRS),
    shirt: from(SHIRTS),
    band: from(BANDS),
    brow: { arch: 0.02 + rnd() * 0.05, thick: (sex === 'male' ? 1.25 : 0.85) + rnd() * 0.3 },
    beard: sex === 'male' ? [0, 0.55, 1][Math.floor(random(seed * 7 + n * 131 + 9)() * 3)] : 0,
    pores: special === 'boss' ? Math.round(pores * 0.45) : special === 'giant' ? Math.round(pores * 0.6) : special === 'tiny' ? Math.min(150, Math.round(pores * 1.3)) : pores,
  }
}

/** The rush: a minute, pores that fill up again, and the same plain tools for everyone. */
export const RUSH = { seconds: 60, tools: ['loop', 'tweezers', 'fingers'], from: 2 }
export const rushClient = (seed) => ({ ...clientOf(0, seed), n: -1, place: 'face', special: null, wish: null, rare: -1, pores: 110 })
export const rushCoins = (score) => Math.floor(score / 4)

/** What coins buy besides tools. Looks only: none of it makes anyone better. */
export const LOOKS = {
  hat: {
    name: 'Headbands',
    list: [
      { id: 'towel', name: 'Towel band', price: 0 },
      { id: 'cat', name: 'Cat ears', price: 120 },
      { id: 'bow', name: 'Big bow', price: 180 },
      { id: 'bunny', name: 'Bunny ears', price: 260 },
      { id: 'frog', name: 'Froggy', price: 380 },
      { id: 'crown', name: 'Crown', price: 900 },
    ],
  },
  nail: {
    name: 'Nail polish',
    list: [
      { id: 'bare', name: 'Bare', price: 0, color: '#f2b9ae' },
      { id: 'rose', name: 'Rose', price: 40, color: '#e2607c', full: 1 },
      { id: 'cherry', name: 'Cherry', price: 60, color: '#b3122b', full: 1 },
      { id: 'mint', name: 'Mint', price: 60, color: '#79d3bb', full: 1 },
      { id: 'french', name: 'French', price: 140, color: '#ffb7b0', full: 0.3 },
      { id: 'night', name: 'Starry night', price: 320, color: '#2a2a66', full: 1, glitter: 1 },
    ],
  },
  mask: {
    name: 'Peel-off masks',
    list: [
      { id: 'blueberry', name: 'Blueberry', price: 0, color: '#4f78a8' },
      { id: 'charcoal', name: 'Charcoal', price: 80, color: '#3b3a40' },
      { id: 'matcha', name: 'Matcha', price: 80, color: '#7fa65a' },
      { id: 'honey', name: 'Honey', price: 120, color: '#e0a436' },
      { id: 'berry', name: 'Raspberry', price: 120, color: '#d0567f' },
      { id: 'galaxy', name: 'Galaxy', price: 420, color: '#4a3a86', glitter: 1 },
    ],
  },
  room: {
    name: 'Rooms',
    list: [
      { id: 'cream', name: 'Cream', price: 0, color: '#f6f5f0', art: '#eeebe2' },
      { id: 'blush', name: 'Blush', price: 60, color: '#fbe2dc', art: '#f7d3ca' },
      { id: 'mint', name: 'Mint', price: 60, color: '#dff1ea', art: '#cfe8de' },
      { id: 'sky', name: 'Sky', price: 150, color: '#d8ebf7', art: '#ffffff' },
      { id: 'lilac', name: 'Lilac', price: 150, color: '#e9e2f6', art: '#dcd1f0' },
      { id: 'night', name: 'Night', price: 350, color: '#2f3354', art: '#3b4068' },
    ],
  },
  air: {
    name: 'Sounds',
    list: [
      { id: 'none', name: 'Quiet', price: 0 },
      { id: 'bells', name: 'Soft bells', price: 0 },
      { id: 'rain', name: 'Raindrops', price: 0 },
      { id: 'ocean', name: 'Deep sea', price: 100 },
      { id: 'fire', name: 'Fireplace', price: 150 },
      { id: 'crickets', name: 'Summer night', price: 200 },
      { id: 'box', name: 'Music box', price: 400 },
    ],
  },
}
export const LOOK = Object.fromEntries(Object.entries(LOOKS).map(([k, v]) => [k, Object.fromEntries(v.list.map((x) => [x.id, x]))]))
export const FIRST_LOOK = { hat: 'towel', nail: 'bare', mask: 'blueberry', room: 'cream', air: 'bells' }

/** Levels come from every pore ever emptied. */
const RANKS = ['Trainee', 'Pore popper', 'Spa helper', 'Skin fan', 'Extractor', 'Glow maker', 'Pore pro', 'Skin artist', 'Spa star', 'Glow master', 'Pore legend']
export const rankOf = (level) => RANKS[Math.min(Math.floor((level - 1) / 3), RANKS.length - 1)]
/** Pores it takes to go from a level to the next. */
export const poresTo = (level) => 30 + level * 20
export const levelGift = (level) => 15 + level * 5
export function levelOf(pores) {
  let level = 1
  let left = pores
  while (left >= poresTo(level)) left -= poresTo(level++)
  return { level, have: left, need: poresTo(level) }
}

/** What the guide has a new player do, and the engine event that finishes each step. */
export const GUIDE = [
  { tool: 'loop', show: 'hold', text: 'Hi, I’m Dew! Press and hold on the ring until it pops.', touch: 'Hi, I’m Dew! Put your finger just below the ring and hold: the tool reaches up to it.', until: 'pop', times: 2 },
  { tool: 'tweezers', show: 'pull', text: 'Tweezers: press on the ring, then pull away slowly.', touch: 'Tweezers: finger below the ring again, then pull away slowly.', until: 'pop', times: 1 },
  { tool: 'fingers', show: 'hold', text: 'Fingers: press and hold. They squeeze a few at once!', until: 'pop', times: 2 },
  { tool: 'vacuum', show: 'rub', text: 'The vacuum: press and glide. It swallows them all!', until: 'pop', times: 3 },
  { tool: 'cloth', show: 'rub', text: 'Press and rub to wipe up the loose bits.', until: 'wipe', times: 3 },
  { tool: 'gel', show: 'rub', text: 'The skin is red. Rub on some cooling gel.', until: 'calm', times: 2 },
  { tool: 'cream', show: 'rub', text: 'Now rub in cream to close the pores.', until: 'heal', times: 2 },
  { tool: 'loop', show: 'find', text: 'That’s all! Find takes you to the next spot. No hurry: nobody is timing you.', until: 'pop', times: 1 },
]
