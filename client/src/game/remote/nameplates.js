import { Vector3 } from 'three'

import { emoteById } from '@shared/emotes'

import { bubbleFor, localBubble } from '../../bloxity/chat'
import { runtime } from '../runtime'

/**
 * Name tags over other players: a fixed pool of DOM elements (one per possible
 * remote player) positioned from the frame loop, like the power popups.
 *
 * Each tag also carries a chat bubble line above the name, filled from Boxity chat
 * (bloxity/chat.js) while that player's latest message is fresh, else with what their
 * emote says. Your own messages get
 * a lone bubble over your character (`placeLocalBubble`), placed by the follow camera.
 */

export const NAMEPLATE_POOL_SIZE = 9

/** Your bubble floats this far above your feet, or your neck once that is known (the head is about 2.2 tall). */
const LOCAL_BUBBLE_HEIGHT = 2.7
const OVER_NECK = 1.7

const pool = []
/** Your own bubble: { el, text, shown }. */
const local = { el: null, text: '', shown: false }
const _at = new Vector3()

/**
 * Each tag is a container holding an outline copy and a fill copy of the name
 * (`[data-name]`) and a chat bubble (`[data-bubble]`); `localBubbleEl` is the bubble
 * shown over your own character.
 */
export function registerNameplateElements(elements, localBubbleEl = null) {
  pool.length = 0
  for (const el of elements) {
    if (!el) continue
    pool.push({
      el,
      copies: [...el.querySelectorAll('[data-name]')],
      bubble: el.querySelector('[data-bubble]'),
      text: '',
      bubbleText: '',
      opacity: '',
      transform: '',
      shown: false,
    })
  }
  local.el = localBubbleEl
  local.text = ''
  local.shown = false
}

/** Shows `text` in a bubble element (null hides it); touches the DOM only on change. */
function setBubble(holder, el, text) {
  if (!el) return
  const next = text || ''
  if (holder.bubbleText === next) return
  holder.bubbleText = next
  el.textContent = next
  el.style.display = next ? 'block' : 'none'
}

/**
 * Shows slot `i` at screen (x, y) with `text`; null x hides it. `uid` is the player's
 * Boxity id (their synced `uid`, '' for guests): it picks their chat bubble, falling
 * back to matching by name. `line` is what they say without one.
 */
export function placeNameplate(i, text, x, y, alpha = 1, uid = '', line = null) {
  const slot = pool[i]
  if (!slot) return
  if (x === null) {
    if (slot.shown) {
      slot.el.style.display = 'none'
      slot.shown = false
    }
    return
  }
  if (slot.text !== text) {
    slot.text = text
    for (const copy of slot.copies) copy.textContent = text
  }
  setBubble(slot, slot.bubble, bubbleFor(uid, text) || line)
  if (!slot.shown) {
    slot.el.style.display = 'block'
    slot.shown = true
  }
  // Whole pixels and steps of a tenth: a tag that hasn't visibly moved costs nothing.
  const opacity = alpha.toFixed(1)
  if (slot.opacity !== opacity) {
    slot.opacity = opacity
    slot.el.style.opacity = opacity
  }
  const transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`
  if (slot.transform !== transform) {
    slot.transform = transform
    slot.el.style.transform = transform
  }
}

export function hideNameplatesFrom(start) {
  for (let i = start; i < pool.length; i += 1) placeNameplate(i, '', null)
}

function hideLocal() {
  if (!local.shown) return
  local.el.style.display = 'none'
  local.shown = false
}

/**
 * Places your own chat bubble over your character, or hides it when there is none.
 * Call once per frame after the camera has moved; costs one string compare when idle.
 */
export function placeLocalBubble(camera, width, height) {
  if (!local.el) return
  const text = localBubble() || emoteById(runtime.creature.emote)?.line
  if (!text) {
    hideLocal()
    return
  }
  const p = runtime.player.position
  const { head } = runtime.creature
  if (head.visible) _at.setFromMatrixPosition(head.matrix).y += OVER_NECK + runtime.creature.hatTall
  else _at.set(p.x, p.y + LOCAL_BUBBLE_HEIGHT, p.z)
  _at.project(camera)
  if (_at.z > 1 || Math.abs(_at.x) > 1.2 || Math.abs(_at.y) > 1.2) {
    hideLocal()
    return
  }
  if (local.text !== text) {
    local.text = text
    local.el.textContent = text
  }
  if (!local.shown) {
    local.el.style.display = 'block'
    local.shown = true
  }
  local.el.style.transform = `translate(${(_at.x * 0.5 + 0.5) * width}px, ${(-_at.y * 0.5 + 0.5) * height}px) translate(-50%, -100%)`
}
