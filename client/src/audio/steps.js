/**
 * The sound of one little foot: a soft shoe going pit-pat, the same on everything you walk on
 * or climb.
 *
 * It's the most heard sound in the game, so it's calm: no note, nothing low (a thud in time is
 * a drum), and well under the music. It is worked out once, while the audio engine is built;
 * a step then only plays it back, which takes two audio nodes.
 */

/** Enough for a sound this soft, and half the memory of the usual rate. */
const RATE = 24000
const SECONDS = 0.14
const VOLUME = 0.034
/** Heel, then toe: when (s), how loud, how bright (Hz), and gone after about 3 x `fade` seconds. */
const TAPS = [
  { at: 0, level: 1, pitch: 850, fade: 0.013 },
  { at: 0.05, level: 0.55, pitch: 1250, fade: 0.011 },
]
const RISE = 0.004

/** Adds one tap to `data`: noise ringing softly round `pitch`. */
function tap(data, { at, level, pitch, fade }) {
  const turn = 2 * Math.cos((2 * Math.PI * pitch) / RATE)
  const ring = 0.93
  let a = 0
  let b = 0
  for (let i = Math.round(at * RATE); i < data.length; i += 1) {
    const t = i / RATE - at
    const next = Math.random() * 2 - 1 + turn * ring * a - ring * ring * b
    // The difference of two samples has no lows in it.
    data[i] += (next - b) * level * Math.min(1, t / RISE) * Math.exp(-t / fade)
    b = a
    a = next
  }
}

export function createSteps(ctx, destination) {
  const buffer = ctx.createBuffer(1, SECONDS * RATE, RATE)
  const data = buffer.getChannelData(0)
  for (const one of TAPS) tap(data, one)
  let peak = 0
  for (let i = 0; i < data.length; i += 1) peak = Math.max(peak, Math.abs(data[i]))
  for (let i = 0; i < data.length; i += 1) data[i] *= Math.min(1, (data.length - i) / 480) / peak

  /** One step at time `t`; `loud` 1 for a plain one. Each a hair different from the last. */
  return function step(t, loud = 1) {
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    source.playbackRate.value = 0.94 + Math.random() * 0.12
    gain.gain.value = VOLUME * loud
    source.connect(gain).connect(destination)
    source.start(t)
  }
}
