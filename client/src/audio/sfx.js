import { createMusic } from './music'
import { createSteps } from './steps'

/**
 * Sound effects and the background music, synthesised with WebAudio: no audio files to
 * download.
 *
 * Browsers only allow audio after a user gesture. The audio engine (AudioContext, echo,
 * noise, music) is built while the game loads (prepareAudio), where it costs nothing
 * anyone sees - built on the first tap instead, it froze whatever that tap did. It
 * starts suspended; the first tap/click/key resumes it and starts the music, and every
 * sound before that is silently skipped.
 */

const MUTE_KEY = 'pp.muted'
/**
 * Master gain at full volume. The sounds themselves are mixed low; this brings them up to
 * what a phone's little speaker needs, and the limiter behind it catches big moments.
 */
const BASE_GAIN = 2

let ctx = null
let master = null
/** Input of the echo the chimes ring out into (see createEcho). */
let echo = null
let noiseBuffer = null
let music = null
/** Plays one footstep (steps.js). */
let foot = null
/** The player's own mute button (persisted). */
let muted = readMuted()
/**
 * Muted for a Boxity ad break. Kept apart from `muted` so the break ending restores
 * whatever the player had chosen, never overwrites it.
 */
let adMuted = false
/** Boxity's master_volume / music_volume settings, 0..1 (not persisted: Boxity keeps them). */
let masterVolume = 1
let musicVolume = 1
const lastPlayed = new Map()
const muteListeners = new Set()

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

const silent = () => muted || adMuted

function applyMaster() {
  if (master) master.gain.value = silent() ? 0 : BASE_GAIN * masterVolume
}

/**
 * Builds the audio engine, suspended: the context, the master gain, the echo, the noise
 * and the music. Call while loading (GameScene does); the first gesture then only has
 * to resume it. Safe to call again.
 */
export function prepareAudio() {
  if (ctx) return
  const Ctor = window.AudioContext || window.webkitAudioContext
  if (!Ctor) return
  ctx = new Ctor()
  // Created outside a gesture it starts suspended anyway; make sure of it until a tap.
  if (ctx.state === 'running') ctx.suspend()
  master = ctx.createGain()
  applyMaster()
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.knee.value = 6
  limiter.ratio.value = 12
  limiter.attack.value = 0.003
  limiter.release.value = 0.15
  master.connect(limiter).connect(ctx.destination)
  echo = createEcho()
  // One second of white noise, reused by every whoosh and crack.
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = noiseBuffer.getChannelData(0)
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
  foot = createSteps(ctx, master)
  music = createMusic(ctx, master, noiseBuffer)
  music.setVolume(musicVolume)
}

let musicStarted = false
function unlock() {
  // Built already while loading, normally; on the spot if a tap beat it to it.
  prepareAudio()
  if (!ctx) return
  if (!musicStarted) {
    musicStarted = true
    music.start()
  }
  if (adMuted) ctx.suspend()
  else if (ctx.state === 'suspended') ctx.resume()
}

/**
 * A short, darkening echo for the chimes to ring out into, so they sparkle instead of
 * clicking off. Built once; every sound sent to it shares it.
 */
function createEcho() {
  const input = ctx.createGain()
  input.gain.value = 0.25
  const delay = ctx.createDelay(1)
  delay.delayTime.value = 0.13
  const damp = ctx.createBiquadFilter()
  damp.type = 'lowpass'
  damp.frequency.value = 3200
  const feedback = ctx.createGain()
  feedback.gain.value = 0.32
  input.connect(delay)
  delay.connect(damp).connect(feedback).connect(delay)
  damp.connect(master)
  return input
}

/** Installs the first-gesture unlock. Call once at startup. */
export function installAudioUnlock() {
  const events = ['pointerdown', 'keydown', 'touchend']
  const handler = () => {
    unlock()
    for (const e of events) window.removeEventListener(e, handler, true)
  }
  for (const e of events) window.addEventListener(e, handler, true)
  // Mobile browsers suspend audio in the background; resume on return.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ctx?.state === 'suspended' && !adMuted) ctx.resume()
  })
}

export function isMuted() {
  return muted
}

export function setMuted(value) {
  muted = value
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0')
  } catch {
    // Not persisted; fine.
  }
  applyMaster()
  for (const listener of muteListeners) listener(muted)
}

const clampVolume = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1)

/** Overall volume 0..1 (Boxity's master_volume setting). */
export function setMasterVolume(volume) {
  masterVolume = clampVolume(volume)
  applyMaster()
}

/** Music volume 0..1 (Boxity's music_volume setting), on top of the master volume. */
export function setMusicVolume(volume) {
  musicVolume = clampVolume(volume)
  music?.setVolume(musicVolume)
}

/**
 * Silences everything for a Boxity ad break, and suspends the audio clock so the music
 * scheduler doesn't pile notes up behind it. Ending the break restores the player's
 * own mute choice and volumes exactly as they were.
 */
export function setAdBreakMuted(on) {
  adMuted = Boolean(on)
  applyMaster()
  if (!ctx) return
  if (adMuted) ctx.suspend()
  else if (ctx.state === 'suspended' && document.visibilityState === 'visible') ctx.resume()
}

/** Calls `listener(muted)` on every change; returns the unsubscribe. */
export function onMutedChange(listener) {
  muteListeners.add(listener)
  return () => muteListeners.delete(listener)
}

// --- Running on a treadmill: a hundred little feet ------------------------------------

/** Seconds between patters. */
const PATTER = 0.26
let feet = null

/** Starts the patter of your feet under you, scheduled a little ahead on the audio clock. */
function treadmillStart() {
  if (!ctx || feet || silent() || ctx.state !== 'running') return
  let next = ctx.currentTime + 0.05
  let n = 0
  const schedule = () => {
    next = Math.max(next, ctx.currentTime + 0.02)
    while (next < ctx.currentTime + 0.35) {
      foot(next, n % 2 ? 0.4 : 0.6)
      next += PATTER
      n += 1
    }
  }
  feet = setInterval(schedule, 120)
  schedule()
}

function treadmillStop() {
  clearInterval(feet)
  feet = null
}

function ready(name, minGapMs = 0) {
  if (!ctx || silent() || ctx.state !== 'running') return false
  const now = performance.now()
  if (minGapMs && now - (lastPlayed.get(name) || 0) < minGapMs) return false
  lastPlayed.set(name, now)
  return true
}

/**
 * Runs `build(t)` for a sound due `at` seconds from now: straight away when it's due
 * soon, otherwise just before it's due (`t` still lands it on time). So a chord or a run of
 * bells doesn't create dozens of audio nodes in the one frame that
 * asked for it - on a slow phone that frame stuck.
 */
function whenDue(at, build) {
  const due = ctx.currentTime + at
  if (at <= LEAD) {
    build(due)
    return
  }
  setTimeout(() => {
    if (ctx) build(Math.max(ctx.currentTime, due))
  }, (at - LEAD) * 1000)
}
/** How early (s) a deferred sound is built before it's due. */
const LEAD = 0.06

/** A short enveloped oscillator note; `echo` also sends it into the echo. */
function tone(freq, opts = {}) {
  whenDue(opts.at ?? 0, (t) => toneAt(freq, t, opts))
}

function toneAt(freq, t, { type = 'sine', duration = 0.12, volume = 0.3, slideTo = null, attack = 0.01, echo: wet = false } = {}) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(gain).connect(master)
  if (wet) gain.connect(echo)
  osc.start(t)
  osc.stop(t + duration + 0.02)
}

/** A struck bell: the note, a quieter octave and a glassy strike, ringing into the echo. */
function bell(freq, { at = 0, volume = 0.1, decay = 0.4 } = {}) {
  tone(freq, { at, duration: decay, volume, echo: true })
  tone(freq * 2, { at, duration: decay * 0.6, volume: volume * 0.35, echo: true })
  tone(freq * 3.01, { type: 'triangle', at, duration: 0.05, volume: volume * 0.3 })
}

/** Filtered noise: whooshes and cracks. */
function noise(opts = {}) {
  whenDue(opts.at ?? 0, (t) => noiseAt(t, opts))
}

function noiseAt(t, { duration = 0.3, volume = 0.25, from = 400, to = 2400, q = 1.2 } = {}) {
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = q
  filter.frequency.setValueAtTime(from, t)
  filter.frequency.exponentialRampToValueAtTime(to, t + duration)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + duration * 0.3)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  src.connect(filter).connect(gain).connect(master)
  // Looped, so a long one from a random spot never runs off the end of the second.
  src.loop = true
  src.start(t, Math.random() * 0.5)
  src.stop(t + duration + 0.02)
}

/** What each emote sounds like, `k` times as loud. */
const EMOTE_SOUNDS = {
  hi(k) {
    tone(520, { duration: 0.14, volume: 0.09 * k, slideTo: 880 })
    tone(700, { at: 0.18, duration: 0.24, volume: 0.09 * k, slideTo: 1250 })
  },
  laugh(k) {
    for (let i = 0; i < 9; i += 1) tone(620 - (i % 5) * 45, { type: 'triangle', at: i * 0.15 + (i > 4 ? 0.2 : 0), duration: 0.1, volume: 0.1 * k, slideTo: 400 - (i % 5) * 30 })
  },
  dance(k) {
    ;[523, 659, 784, 659, 880, 784, 659, 784].forEach((f, i) => tone(f, { type: 'square', at: i * 0.17, duration: 0.11, volume: 0.035 * k }))
  },
  roll(k) {
    tone(380, { duration: 0.6, volume: 0.07 * k, slideTo: 1500 })
    tone(1500, { at: 0.6, duration: 0.5, volume: 0.06 * k, slideTo: 520 })
  },
  cry(k) {
    for (let i = 0; i < 3; i += 1) tone(780 - i * 60, { type: 'sawtooth', at: i * 0.6, duration: 0.48, volume: 0.035 * k, slideTo: 420 - i * 40, attack: 0.08 })
  },
  angry(k) {
    for (let i = 0; i < 9; i += 1) tone(105 + (i % 2) * 22, { type: 'sawtooth', at: i * 0.07, duration: 0.09, volume: 0.08 * k, slideTo: 80 })
  },
  sleep(k) {
    for (let i = 0; i < 2; i += 1) {
      noise({ at: i * 2.2, duration: 0.9, volume: 0.07 * k, from: 160, to: 420, q: 3 })
      tone(900, { at: i * 2.2 + 1.05, duration: 0.7, volume: 0.02 * k, slideTo: 420, attack: 0.15 })
    }
  },
  /** As its tail goes up (critter/poses.js TOOT_AT, TOOT_EVERY): a long one and a short one. */
  toot(k) {
    for (let i = 0; i < 11; i += 1) tone(150 - i * 5 + (i % 2) * 24, { type: 'sawtooth', at: 0.45 + i * 0.045, duration: 0.05, volume: 0.09 * k, slideTo: 90 })
    for (let i = 0; i < 5; i += 1) tone(170 + i * 26, { type: 'sawtooth', at: 1.85 + i * 0.04, duration: 0.045, volume: 0.08 * k, slideTo: 120 + i * 20 })
  },
}

export const sfx = {
  click() {
    if (ready('click', 40)) tone(660, { type: 'triangle', duration: 0.05, volume: 0.15 })
  },
  /** XP from a step: a bright tick, softer for the ones that trickle in while you train. */
  gain(soft = false) {
    if (ready('gain', 110)) tone(880 + Math.random() * 120, { type: 'triangle', duration: 0.07, volume: soft ? 0.018 : 0.05, slideTo: 1400 })
  },
  levelUp() {
    if (!ready('levelUp')) return
    ;[523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'square', at: i * 0.07, duration: 0.14, volume: 0.09 }))
  },
  /** Losing your grip: a cartoon falling whistle. */
  fallWhistle(duration = 0.9) {
    if (!ready('fallWhistle', 300) || duration < 0.3) return
    tone(1800, { duration, volume: 0.045, slideTo: 420, attack: Math.min(0.3, duration * 0.2) })
  },
  /** Touched a beam: a crackle and a drop. */
  zap() {
    if (!ready('zap', 200)) return
    noise({ duration: 0.16, volume: 0.12, from: 4200, to: 900, q: 0.8 })
    tone(720, { type: 'sawtooth', duration: 0.32, volume: 0.07, slideTo: 90 })
  },
  /** Off to the start of a race: a rising rush of air. */
  jumpWhoosh() {
    if (ready('jumpWhoosh', 250)) noise({ duration: 0.25, volume: 0.08, from: 300, to: 1200, q: 0.9 })
  },
  /** Trophies landing in the Wins counter: little coin pings, one after another. */
  coins(count = 8) {
    if (!ready('coins', 400)) return
    for (let i = 0; i < count; i += 1) bell(1900 + (i % 4) * 230, { at: 0.55 + i * 0.07, volume: 0.04, decay: 0.12 })
  },
  /** Onto a WIN pad: one clear bell. */
  trophy() {
    if (ready('trophy', 90)) bell(1047, { volume: 0.1, decay: 0.5 })
  },
  /** Wins paid out: a fanfare, a shimmering chord and a shower of coins. */
  wins() {
    if (!ready('wins')) return
    ;[784, 988, 1175, 1568].forEach((f, i) => tone(f, { type: 'triangle', at: i * 0.07, duration: 0.2, volume: 0.1, echo: true }))
    // G major, held, each voice doubled a hair apart so it shimmers.
    for (const f of [784, 988, 1175]) {
      tone(f * 1.003, { at: 0.28, duration: 0.9, volume: 0.045, attack: 0.05, echo: true })
      tone(f * 0.997, { at: 0.28, duration: 0.9, volume: 0.045, attack: 0.05 })
    }
    for (let i = 0; i < 6; i += 1) bell(2093 + Math.random() * 1200, { at: 0.3 + i * 0.07 + Math.random() * 0.03, volume: 0.035, decay: 0.2 })
  },
  reveal() {
    if (!ready('reveal')) return
    ;[392, 523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', at: i * 0.06, duration: 0.22, volume: 0.12 }))
  },
  buy() {
    if (!ready('buy')) return
    tone(1047, { type: 'square', duration: 0.07, volume: 0.08 })
    tone(1568, { type: 'square', at: 0.08, duration: 0.16, volume: 0.08 })
  },
  error() {
    if (ready('error', 200)) tone(160, { type: 'sawtooth', duration: 0.18, volume: 0.07, slideTo: 110 })
  },
  rebirth() {
    if (!ready('rebirth')) return
    noise({ duration: 0.5, volume: 0.07, from: 200, to: 1800, q: 0.6 })
    ;[262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, { type: 'sawtooth', at: 0.1 + i * 0.07, duration: 0.25, volume: 0.06 }))
  },
  /** Onto a treadmill: a soft rising chime, and your feet start. */
  treadmillEnter() {
    if (!ready('treadmillEnter', 400)) return
    ;[523, 784, 1047].forEach((f, i) => tone(f, { type: 'sine', at: i * 0.05, duration: 0.28, volume: 0.07 }))
    treadmillStart()
  },
  treadmillStop,
  /** A jump: a springy little boing, never quite the same. */
  jump() {
    const up = 0.9 + Math.random() * 0.3
    if (ready('jump', 120)) tone(260 * up, { type: 'triangle', duration: 0.18, volume: 0.1, slideTo: 620 * up })
  },
  /** Flat on the floor from high up: a wet slap, a boing, and a squeak like a rubber duck. */
  splat() {
    if (!ready('splat', 250)) return
    tone(150, { duration: 0.16, volume: 0.16, slideTo: 48 })
    noise({ duration: 0.14, volume: 0.13, from: 1500, to: 240, q: 0.6 })
    tone(170, { type: 'triangle', at: 0.09, duration: 0.22, volume: 0.1, slideTo: 430 })
    tone(760, { type: 'square', at: 0.24, duration: 0.09, volume: 0.03, slideTo: 1250 })
    tone(1150, { type: 'square', at: 0.35, duration: 0.11, volume: 0.03, slideTo: 640 })
  },
  /** 3, 2, 1 before a race, and `go`. */
  count(go = false) {
    if (ready('count', 200)) tone(go ? 1047 : 523, { type: 'square', duration: go ? 0.4 : 0.14, volume: 0.09, echo: go })
  },
  /** An emote (shared/emotes.js); `far` for someone else's, further off. */
  emote(id, far = false) {
    if (EMOTE_SOUNDS[id] && ready(far ? 'emoteFar' : 'emote', far ? 500 : 150)) EMOTE_SOUNDS[id](far ? 0.4 : 1)
  },
  /** One of your own feet (steps.js). */
  step(loud) {
    if (ready('step', 60)) foot(ctx.currentTime, loud)
  },
  /** Onto a wall: the same, a little firmer. */
  grab() {
    if (ready('grab', 250)) foot(ctx.currentTime, 1.6)
  },
  /** Over the top of a wall: made it! */
  top() {
    if (!ready('top', 700)) return
    ;[784, 1047, 1319].forEach((f, i) => bell(f, { at: i * 0.075, volume: 0.06, decay: i === 2 ? 0.5 : 0.22 }))
  },
  /** Grip nearly gone: a worried little tick-tick, quicker the less is `left` (1 to 0). */
  weak(left) {
    if (!ready('weak', 260 + 260 * left)) return
    tone(1175, { type: 'triangle', duration: 0.06, volume: 0.07, slideTo: 1050 })
    tone(988, { type: 'triangle', at: 0.09, duration: 0.06, volume: 0.06, slideTo: 880 })
  },
  /** A gust of wind along the wall, `seconds` long. */
  gust(seconds) {
    if (seconds < 0.4 || !ready('gust', 300)) return
    noise({ duration: seconds, volume: 0.1, from: 320, to: 760, q: 1.6 })
    noise({ duration: seconds * 0.8, volume: 0.03, from: 900, to: 1500, q: 7 })
  },
  /** Landing from a jump: a soft thump. */
  jumpLand() {
    if (!ready('jumpLand', 150)) return
    tone(180, { type: 'sine', duration: 0.1, volume: 0.05, slideTo: 90 })
    noise({ duration: 0.1, volume: 0.035, from: 1200, to: 500, q: 0.7 })
  },
}
