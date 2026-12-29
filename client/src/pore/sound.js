/**
 * Every sound is made here, softly: no files. Nothing plays before
 * the first tap. Two volumes: what you do (`setVolume`) and the room behind it (`setAirVolume`).
 *
 * It's an ASMR game, so the tools come first: close to the ear, quiet, full of tiny crackles, and
 * on the side of the head they're working on (`sound.at`). The room stays far under them, and
 * nothing is ever sudden or loud.
 *
 * Nothing ever hisses on: a bed of noise (rain, a rubbing cloth) sounds like wind in the
 * microphone. Wet things are made of tiny bubbles (`blip`), dry ones of ticks a few
 * thousandths of a second long, and between them it's quiet.
 */
let ctx = null
let out = null
/** What the hands do: moves from ear to ear. */
let hand = null
let airOut = null
let noise = null
let wet = null
let suction = null
let nextRub = 0
let volume = 1
let side0 = 0
let airVolume = 0.5

/** On a tap: browsers keep a page silent until then. */
export function wakeSound() {
  prepareSound()
  if (ctx?.state === 'suspended' && document.visibilityState === 'visible') ctx.resume()
}
/** Building the sound system takes a tenth of a second: done behind the loading screen, silent. */
export function prepareSound(made) {
  if (ctx) return
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return
  ctx = made ?? new Ctx()
  const limit = ctx.createDynamicsCompressor()
  limit.threshold.value = -14
  limit.ratio.value = 8
  limit.connect(ctx.destination)
  out = ctx.createGain()
  out.gain.value = volume
  out.connect(limit)
  airOut = ctx.createGain()
  airOut.gain.value = airVolume
  airOut.connect(limit)
  // A far, soft echo for the room's drops and bells.
  const echo = ctx.createDelay(0.5)
  echo.delayTime.value = 0.27
  const again = ctx.createGain()
  again.gain.value = 0.3
  airOut.connect(echo).connect(again).connect(echo)
  again.connect(limit)
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  // A small warm room, so pops don't sound dry: short, and dull, or its tail would hiss.
  const room = ctx.createBuffer(2, ctx.sampleRate * 0.35, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const r = room.getChannelData(c)
    let dull = 0
    for (let i = 0; i < r.length; i++) {
      dull += ((Math.random() * 2 - 1) * Math.pow(1 - i / r.length, 6) - dull) * 0.12
      r[i] = dull * 2.2
    }
  }
  const verb = ctx.createConvolver()
  verb.buffer = room
  wet = ctx.createGain()
  wet.gain.value = 0.16
  wet.connect(verb).connect(out)
  hand = ctx.createStereoPanner?.() ?? ctx.createGain()
  hand.connect(out)
  // Nobody wants rain from a tab they left; and a phone in a pocket should rest.
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? ctx.suspend() : ctx.resume()))
  playAir(air)
}
export function setVolume(v) {
  volume = v
  if (out) out.gain.setTargetAtTime(v, ctx.currentTime, 0.05)
}
export function setAirVolume(v) {
  airVolume = v
  if (airOut) airOut.gain.setTargetAtTime(v, ctx.currentTime, 0.1)
}

function env(peak, attack, length, to = out, t = ctx.currentTime) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(peak, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + length)
  g.connect(to)
  if (to !== airOut) g.connect(wet)
  return g
}
function tone(from, to, peak, attack, length, type = 'sine', dest = out, wait = 0) {
  const o = ctx.createOscillator()
  const t = ctx.currentTime + wait
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + attack + length)
  o.connect(env(peak, attack, length, dest, t))
  o.start(t)
  o.stop(t + attack + length + 0.05)
}
function hiss(freq, q, peak, attack, length, to = freq, dest = out, wait = 0) {
  const s = ctx.createBufferSource()
  s.buffer = noise
  const f = ctx.createBiquadFilter()
  const t = ctx.currentTime + wait
  f.type = 'bandpass'
  f.Q.value = q
  f.frequency.setValueAtTime(freq, t)
  f.frequency.exponentialRampToValueAtTime(to, t + attack + length)
  s.connect(f).connect(env(peak, attack, length, dest, t))
  s.start(t, Math.random() * 1.5)
  s.stop(t + attack + length + 0.05)
}
const vary = (x, by = 0.12) => x * (1 + (Math.random() - 0.5) * 2 * by)
/** A sprinkle of tiny dry clicks, never twice the same. */
function crackle(n, span, peak, pitch) {
  for (let i = 0; i < n; i++) {
    const wait = Math.random() * span
    hiss(vary(pitch, 0.4), 3 + Math.random() * 6, peak * (0.3 + Math.random() * 0.7), 0.0008, 0.002 + Math.random() * 0.005, pitch * 0.6, hand, wait)
  }
}
/** A bubble in something thick: a tiny note that slides up. The heart of every wet sound. */
const blip = (f, up, peak, length, dest = hand, wait = 0) => tone(f, f * up, peak, 0.004, length, 'sine', dest, wait)
/** A few of them, close together: gooey. */
function goo(n, span, peak, pitch) {
  for (let i = 0; i < n; i++) blip(vary(pitch, 0.4), 1.25 + Math.random() * 0.7, peak * (0.4 + Math.random() * 0.6), 0.014 + Math.random() * 0.035, hand, Math.random() * span)
}
/** A gentle five-note scale: whatever follows whatever, it fits. */
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760]
const bell = (f, peak, length, dest = out, wait = 0) => {
  tone(f, f, peak, 0.004, length, 'sine', dest, wait)
  tone(f * 2.76, f * 2.76, peak * 0.22, 0.002, length * 0.3, 'sine', dest, wait)
}

/** What each thing sounds like as it moves over skin, once every so many seconds: grains, not a hiss. */
const RUB = {
  // Cotton: soft little pats.
  cloth: [0.075, () => hiss(vary(420, 0.35), 0.9, 0.75, 0.004, 0.022, 260, hand)],
  // Steel: fine ticks.
  spatula: [0.06, () => crackle(1, 0.03, 1.1, 2800)],
  gel: [0.062, () => goo(1, 0.03, 0.13, 620)],
  cream: [0.07, () => goo(1, 0.03, 0.15, 400)],
  clay: [0.08, () => goo(1, 0.03, 0.13, 270)],
  // Thick and warm: slow, low bubbles.
  wax: [0.1, () => goo(1, 0.05, 0.15, 205)],
}

export const sound = {
  /** size 0 (tiny) to 1 (huge): a wet pop, lower and longer the bigger it is; bells as a combo grows. */
  pop(size, combo = 0) {
    if (!ctx) return
    const f = vary(760 - size * 480)
    // It lets go (a click), comes out (a wet little gulp), and settles (bubbles and crumbs).
    hiss(vary(2800 - size * 1200), 1.6, 0.13, 0.001, 0.009, 1800, hand)
    blip(f, 2.2, 0.24, 0.05 + size * 0.05)
    blip(f * 1.5, 1.7, 0.1, 0.035 + size * 0.03, hand, 0.045 + size * 0.03)
    goo(2 + Math.round(size * 4), 0.1 + size * 0.14, 0.08, 620 - size * 260)
    crackle(2 + Math.round(size * 3), 0.1 + size * 0.12, 0.09, 2100)
    if (size > 0.4) {
      tone(vary(150), 74, 0.2, 0.006, 0.18, 'sine', hand)
      blip(vary(210), 1.8, 0.13, 0.09, hand, 0.07)
    }
    if (combo > 2) bell(NOTES[Math.min(combo - 3, 40) % NOTES.length], 0.022, 0.5)
  },
  /** While something is being worked out of its pore, 0 to 1 of the way: tighter and tighter. */
  squish(done = 0.3) {
    if (!ctx) return
    goo(2 + Math.round(done * 3), 0.1, 0.075 + done * 0.05, 300 + done * 420)
    crackle(1 + Math.round(done * 2), 0.1, 0.14 + done * 0.16, 1700 + done * 900)
  },
  /** A tool touches the skin: steel, skin on skin, or nothing much. */
  touch(kind) {
    if (!ctx) return
    if (kind === 'fingers') hiss(320, 1.2, 0.5, 0.012, 0.07, 200, hand)
    else {
      const f = kind === 'tweezers' ? 3900 : 2900
      tone(vary(f, 0.03), f * 0.99, 0.035, 0.001, 0.14, 'sine', hand)
      tone(vary(f * 1.52, 0.03), f * 1.5, 0.017, 0.001, 0.08, 'sine', hand)
      hiss(700, 1.2, 0.26, 0.003, 0.03, 400, hand)
    }
  },
  /** Which side of the face the hands are on: -1 left, 1 right. */
  at(side) {
    if (!hand?.pan || Math.abs(side - side0) < 0.03) return
    side0 = side
    hand.pan.setTargetAtTime(side, ctx.currentTime, 0.05)
  },
  /** Sore: a small, soft "mm-mm". */
  ouch() {
    if (!ctx) return
    tone(330, 290, 0.13, 0.02, 0.11, 'sine', hand)
    tone(262, 215, 0.13, 0.02, 0.16, 'sine', hand, 0.15)
  },
  /** Too hard to get at: a fingernail on a pebble. */
  knock() {
    if (!ctx) return
    tone(520, 430, 0.14, 0.002, 0.035, 'sine', hand)
    tone(480, 400, 0.1, 0.002, 0.04, 'sine', hand, 0.09)
  },
  /** A hard one gives in. */
  soft() {
    if (ctx) goo(3, 0.09, 0.11, 480)
  },
  slip() {
    if (ctx) tone(420, 300, 0.08, 0.004, 0.08, 'triangle')
  },
  peel(wax) {
    if (!ctx) return
    if (wax) {
      // Stickier: lower, and closer together.
      crackle(9, 0.09, 0.7, 1700)
      goo(2, 0.07, 0.08, 230)
      return
    }
    crackle(6, 0.09, 0.8, 2500)
    goo(1, 0.06, 0.07, 340)
  },
  /** The mask lets go of the last of the skin. */
  whoosh() {
    if (!ctx) return
    crackle(9, 0.16, 0.5, 2300)
    tone(170, 84, 0.2, 0.005, 0.14, 'sine', hand, 0.08)
    blip(300, 2, 0.1, 0.07, hand, 0.13)
  },
  /** One lands on the towel. */
  drop(size) {
    if (!ctx) return
    tone(vary(330 - size * 170), 120, 0.09 + size * 0.07, 0.002, 0.06)
  },
  gold() {
    if (ctx) [5, 7, 9, 8].forEach((k, i) => bell(NOTES[k], 0.06, 0.5, out, 0.04 + i * 0.07))
  },
  tap() {
    if (ctx) tone(560, 720, 0.07, 0.003, 0.06)
  },
  coin() {
    if (!ctx) return
    tone(1180, 1190, 0.05, 0.003, 0.12)
    tone(1760, 1770, 0.05, 0.003, 0.2, 'sine', out, 0.06)
  },
  /** Something to be glad about: bigger things get more notes. */
  done(size = 1) {
    if (ctx) [0, 2, 3, 5, 7, 9].slice(0, 3 + size * 2).forEach((k, i) => bell(NOTES[k], 0.09, 0.7, out, i * 0.1))
  },
  tick(last) {
    if (ctx) bell(last ? NOTES[7] : NOTES[3], 0.08, last ? 0.6 : 0.2)
  },
  /** Whatever moves over the skin, how fast from 0 to 1. Called every frame; the faster, the closer the grains. */
  glide(kind, fast) {
    if (!ctx || fast < 0.05 || !RUB[kind] || ctx.currentTime < nextRub) return
    const [every, grain] = RUB[kind]
    nextRub = ctx.currentTime + (every * (0.6 + Math.random() * 0.8)) / (0.35 + fast * 0.65)
    grain()
  },
  /** The vacuum purrs like a cat while it's held. */
  suck(on) {
    if (!ctx || Boolean(suction) === on) return
    const t = ctx.currentTime
    if (!on) {
      suction.gain.gain.setTargetAtTime(0, t, 0.05)
      suction.parts.forEach((o) => o.stop(t + 0.4))
      suction = null
      return
    }
    const osc = (f, type = 'sine') => {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = f
      o.start()
      return o
    }
    const by = (v) => {
      const g = ctx.createGain()
      g.gain.value = v
      return g
    }
    const purr = by(0.6)
    const low = osc(118, 'triangle')
    const high = osc(177)
    const beat = osc(21)
    const gain = by(0)
    gain.gain.setTargetAtTime(0.065, t, 0.07)
    low.connect(purr)
    high.connect(by(0.45)).connect(purr)
    beat.connect(by(0.4)).connect(purr.gain)
    purr.connect(gain).connect(hand)
    suction = { gain, parts: [low, high, beat] }
  },
}

// --- the room behind it ---------------------------------------------------------------------
let air = 'none'
let playing = null

/** `step` runs four times a second and drops a sound in now and then; in between it's quiet. */
const some = (chance) => Math.random() < chance
const soon = () => Math.random() * 0.25
const AIRS = {
  bells: (n) => {
    if (some(0.16)) bell(NOTES[Math.floor(Math.random() * 7)] / 2, vary(0.024, 0.3), 2.6, airOut, soon())
    if (n % 30 === 8) [130.8, 196, 261.6].forEach((f) => tone(f, f, 0.014, 1.6, 4.5, 'sine', airOut))
  },
  // Drops on a leaf and into a bowl, one by one.
  rain: () => {
    for (let i = 0; i < 2; i++) if (some(0.55)) blip(vary(1250, 0.45), 1.3, vary(0.03, 0.5), 0.03, airOut, soon())
    if (some(0.22)) blip(vary(520, 0.3), 1.7, vary(0.06, 0.4), 0.06, airOut, soon())
  },
  // Slow deep notes, and bubbles on their way up.
  ocean: (n) => {
    if (n % 18 === 0) [65.4, 98, 130.8].forEach((f, i) => tone(f, f * 1.01, 0.04 - i * 0.009, 2, 3, 'sine', airOut))
    if (some(0.09)) for (let i = 0; i < 4; i++) blip(300 + i * vary(110, 0.4), 1.5, 0.04, 0.05, airOut, i * vary(0.09, 0.4))
  },
  fire: (n) => {
    for (let i = 0; i < 3; i++) if (some(0.27)) hiss(vary(1900, 0.5), 4, Math.random() ** 2 * 0.24, 0.001, 0.005 + Math.random() * 0.008, 900, airOut, soon())
    if (n % 14 === 0) tone(vary(82), 78, 0.03, 1.2, 2.4, 'sine', airOut)
  },
  crickets: (n) => {
    if (n % 5 < 2) for (let i = 0; i < 3; i++) tone(4100, 4150, 0.012, 0.012, 0.03, 'sine', airOut, i * 0.06)
    if (some(0.05)) for (let i = 0; i < 4; i++) tone(3300, 3340, 0.009, 0.015, 0.04, 'sine', airOut, i * 0.08)
    if (n % 24 === 0) [110, 164.8].forEach((f) => tone(f, f, 0.017, 2, 4, 'sine', airOut))
  },
  box: (n) => {
    // Four little tunes, never quite the same way twice.
    const tune = [[0, 2, 4, 2], [3, 4, 5, 3], [5, 4, 2, 0], [1, 2, 3, 1]][Math.floor(n / 8) % 4]
    if (n % 2 === 0 && some(0.85)) bell(NOTES[tune[(n / 2) % 4]], 0.03, 1.4, airOut, Math.random() * 0.03)
    if (n % 8 === 0) bell(NOTES[tune[0]] / 4, 0.04, 2.2, airOut)
  },
}

/** Fills the room with rain, bells... `id` as in rules.js LOOKS.air. */
export function playAir(id) {
  air = id
  if (!ctx) return
  clearInterval(playing)
  const step = AIRS[id]
  let n = 0
  if (step) playing = setInterval(() => ctx.state === 'running' && step(n++), 250)
}
