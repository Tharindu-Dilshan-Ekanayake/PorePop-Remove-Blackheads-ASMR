import { create } from 'zustand'

/**
 * Graphics quality presets. Every visual feature reads its settings from here rather
 * than deciding for itself, so dropping a preset reliably sheds load everywhere.
 *
 * LOW is the mobile / weak-PC baseline: no realtime shadows, no particles, no
 * post-processing, short view distance and textures capped at 512px.
 *
 * The centipedes are most of what's on screen in a full room: `ownSegments` and
 * `otherSegments` cap how many body segments of yours and of each other player are
 * drawn. A longer body than that still climbs and trains as its real length.
 */
export const QUALITY_LEVELS = ['LOW', 'MEDIUM', 'HIGH']

export const PRESETS = {
  LOW: {
    dpr: 1,
    /** The spa (src/pore): the skin's relief, what's painted on it, hair, and plugs (round, long). */
    skinTexture: 512,
    skinLite: true,
    paintTexture: 512,
    fineHair: false,
    plugDetail: [10, 5],
    antialias: false,
    /** 'blob' = a soft disc under every segment; 'realtime' = shadow-mapped sun. */
    shadows: 'blob',
    shadowMapSize: 0,
    particles: false,
    viewDistance: 190,
    fogNear: 70,
    /** Max side of any generated texture. */
    maxTexture: 512,
    /** Side of the texture a player's head, hair and hat are baked into. */
    headTexture: 256,
    /**
     * How finely bodies are made (critter/bodies.js): `Detail` for yours and the `Near`
     * closest others within `NearTo` metres of the camera, `Far` for the rest.
     */
    critterDetail: 'LOW',
    critterFar: 'FAR',
    critterNear: 4,
    critterNearTo: 20,
    ownSegments: 28,
    otherSegments: 14,
    /** The black line round every body. */
    outlines: true,
    /** Other players further than this aren't drawn. */
    remoteDrawDistance: 130,
    remoteNameDistance: 40,
    /** Funny hats on others further than this aren't drawn. */
    hatDistance: 35,
    /** Floating words in the world fade out past this. */
    labelDistance: 70,
  },
  MEDIUM: {
    dpr: 1.25,
    /** The spa (src/pore): the skin's relief, what's painted on it, hair, and plugs (round, long). */
    skinTexture: 512,
    skinLite: false,
    paintTexture: 1024,
    fineHair: true,
    plugDetail: [10, 8],
    antialias: true,
    shadows: 'blob',
    shadowMapSize: 0,
    particles: true,
    viewDistance: 260,
    fogNear: 110,
    maxTexture: 1024,
    headTexture: 512,
    critterDetail: 'MEDIUM',
    critterFar: 'LOW',
    critterNear: 4,
    critterNearTo: 24,
    ownSegments: 40,
    otherSegments: 20,
    outlines: true,
    remoteDrawDistance: 170,
    remoteNameDistance: 55,
    hatDistance: 50,
    labelDistance: 110,
  },
  HIGH: {
    dpr: 1.5,
    /** The spa (src/pore): the skin's relief, what's painted on it, hair, and plugs (round, long). */
    skinTexture: 1024,
    skinLite: false,
    paintTexture: 1024,
    fineHair: true,
    plugDetail: [14, 10],
    antialias: true,
    shadows: 'realtime',
    shadowMapSize: 1024,
    particles: true,
    viewDistance: 360,
    fogNear: 150,
    maxTexture: 1024,
    headTexture: 512,
    critterDetail: 'HIGH',
    critterFar: 'LOW',
    critterNear: 4,
    critterNearTo: 28,
    ownSegments: 48,
    otherSegments: 18,
    outlines: true,
    remoteDrawDistance: 220,
    remoteNameDistance: 70,
    hatDistance: 70,
    labelDistance: 150,
  },
}

const STORAGE_KEY = 'pp.quality'

/**
 * Resolution steps, as a fraction of the preset's pixel ratio. Below LOW, a weak PC or
 * phone still under 45 FPS renders fewer pixels: the scene is the same, only softer.
 * Shading every pixel is what an integrated GPU runs out of first, so this is the
 * biggest single saving there is.
 */
export const RENDER_SCALES = [1, 0.85, 0.7, 0.6]

function isMobileDevice() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  if (/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua)) return true
  // iPadOS reports itself as a Mac; touch points give it away.
  return navigator.maxTouchPoints > 1 && /Macintosh/.test(ua)
}

function readSaved() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return QUALITY_LEVELS.includes(saved) ? saved : null
  } catch {
    return null
  }
}

/**
 * Everyone starts on LOW, whatever the device. A level picked in Settings is remembered on
 * this device and wins over it.
 */
export const DEFAULT_LEVEL = 'LOW'

const initialLevel = readSaved() || DEFAULT_LEVEL

export const useQuality = create((set, get) => ({
  level: initialLevel,
  /** True when the player picked the level by hand; auto-drop then stays out of it. */
  manual: readSaved() !== null,
  isMobile: isMobileDevice(),
  /** Antialiasing can't change without recreating the WebGL context (see `rebuild`). */
  antialias: PRESETS[initialLevel].antialias,
  settings: PRESETS[initialLevel],
  /**
   * Bumped when the level changes, by hand or by itself: the 3D view is rebuilt from
   * scratch, so things set when it's made (antialiasing, texture sizes, how round the
   * bodies are) take the new level at once.
   */
  rebuild: 0,
  /** Index into RENDER_SCALES: how far resolution has been dropped to keep FPS up. */
  renderStep: 0,

  setLevel: (level, manual = true) => {
    if (!QUALITY_LEVELS.includes(level)) return
    if (manual) {
      try {
        localStorage.setItem(STORAGE_KEY, level)
      } catch {
        // Private mode: the choice just won't persist.
      }
    }
    const changed = level !== get().level
    set((s) => ({
      level,
      manual,
      settings: PRESETS[level],
      antialias: PRESETS[level].antialias,
      renderStep: changed ? 0 : s.renderStep,
      rebuild: changed ? s.rebuild + 1 : s.rebuild,
    }))
  },

  /**
   * Called by the performance monitor when FPS stays under budget: drops a preset if it
   * can (not one the player picked by hand), and once on LOW (or a hand-picked level),
   * renders at a lower resolution instead, a step at a time.
   */
  degrade: () => {
    const { level, manual, renderStep, setLevel } = get()
    const index = QUALITY_LEVELS.indexOf(level)
    if (!manual && index > 0) {
      const next = QUALITY_LEVELS[index - 1]
      console.info(`[quality] FPS under budget, dropping ${level} -> ${next}`)
      setLevel(next, false)
      return
    }
    if (renderStep + 1 < RENDER_SCALES.length) {
      console.info(`[quality] FPS under budget, rendering at ${RENDER_SCALES[renderStep + 1] * 100}%`)
      set({ renderStep: renderStep + 1 })
    }
  },

  /** Called when FPS has plenty of headroom again: resolution comes back a step. */
  recover: () => {
    const { renderStep } = get()
    if (renderStep > 0) set({ renderStep: renderStep - 1 })
  },
}))

/** Non-reactive read, safe inside useFrame. */
export const getQuality = () => useQuality.getState().settings
