import { Vector3 } from 'three'

/**
 * Floating "+12" text: a fixed pool of DOM elements (max 10 alive), positioned by
 * projecting a world point each frame. When the pool is full the oldest popup is
 * recycled, so a fast treadmill can never pile up elements.
 */

export const POPUP_POOL_SIZE = 10
const LIFE_MS = 1000
const RISE = 1.5

/** @type {Array<{ el: HTMLElement, texts: HTMLElement[], active: boolean, born: number, life: number, pos: Vector3, scale: number }>} */
const pool = []
const _v = new Vector3()

/** Called by PopupLayer once its elements exist. */
export function registerPopupElements(elements) {
  pool.length = 0
  for (const el of elements) {
    if (!el) continue
    pool.push({
      el,
      texts: [...el.querySelectorAll('[data-popup-text]')],
      // What the DOM currently shows, so spawning only writes what changed.
      text: null,
      color: null,
      active: false,
      born: 0,
      life: LIFE_MS,
      pos: new Vector3(),
      scale: 1,
    })
  }
}

/**
 * @param {string} text
 * @param {{ x: number, y: number, z: number }} position world point to rise from
 * @param {{ scale?: number, color?: string, life?: number }} [style]
 */
export function spawnPopup(text, position, { scale = 1, color = '#c9dcf2', life = LIFE_MS } = {}) {
  if (pool.length === 0) return
  let slot = null
  for (const p of pool) {
    if (!p.active) {
      slot = p
      break
    }
    if (!slot || p.born < slot.born) slot = p
  }
  slot.active = true
  slot.born = performance.now()
  slot.life = life
  slot.scale = scale
  slot.pos.set(position.x, position.y, position.z)
  if (slot.text !== text) {
    slot.text = text
    for (const t of slot.texts) t.textContent = text
  }
  if (slot.color !== color) {
    slot.color = color
    slot.texts[1].style.color = color
  }
  // Hidden until the next frame places it, so it never shows at the corner first.
  slot.el.style.opacity = '0'
  slot.el.style.display = 'block'
}

/** Positions every live popup. Runs inside the frame loop; touches only DOM styles. */
export function updatePopups(camera, width, height) {
  const now = performance.now()
  for (const p of pool) {
    if (!p.active) continue
    const t = (now - p.born) / p.life
    if (t >= 1) {
      p.active = false
      p.el.style.display = 'none'
      continue
    }
    // Pop in, hold, fade out.
    const pop = t < 0.12 ? 0.6 + (t / 0.12) * 0.55 : t < 0.22 ? 1.15 - ((t - 0.12) / 0.1) * 0.15 : 1
    const fade = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1
    _v.copy(p.pos)
    _v.y += t * RISE
    _v.project(camera)
    if (_v.z > 1) {
      p.el.style.opacity = '0'
      continue
    }
    const x = (_v.x * 0.5 + 0.5) * width
    const y = (-_v.y * 0.5 + 0.5) * height
    p.el.style.opacity = String(fade)
    p.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${pop * p.scale})`
  }
}
