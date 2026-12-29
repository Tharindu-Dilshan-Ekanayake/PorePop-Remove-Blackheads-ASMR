/**
 * The game's icon set, hand-drawn as SVG: glossy cartoon style with thick dark outlines,
 * shown as <img> (Icon.jsx) so repeated icons share one decoded picture.
 *
 * Every icon uses a 100x100 viewBox. Gradient ids are prefixed per icon so icons can
 * be inlined side by side without clashing.
 */

import { bodyById } from '@shared/balance'

import rebirthImage from '../assets/rebirth.webp'

const OUT = '#1b1b1f'

/** Icons that are artwork rather than drawn SVG, by name. */
const IMAGE_ICONS = {
  // The game's own rebirth art: pink and ice-blue chasing arrows (150 px, 5 KB).
  rebirth: rebirthImage,
}

const svg = (body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${defs}</defs>${body}</svg>`

/** For paths only: a gradient on a rect or a stroke freezes the game the first time it's drawn. */
const vgrad = (id, stops) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops
    .map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`)
    .join('')}</linearGradient>`

const GOLD = [
  [0, '#fff6a3'],
  [0.45, '#ffcf2e'],
  [1, '#f08c00'],
]

const trophy = svg(
  `<g stroke="${OUT}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M27 24H11c0 19 9 28 22 30" fill="none" stroke-width="13"/>
    <path d="M73 24h16c0 19-9 28-22 30" fill="none" stroke-width="13"/>
  </g>
  <g fill="none" stroke="#ffcf2e" stroke-width="5" stroke-linecap="round">
    <path d="M27 24H11c0 19 9 28 22 30"/><path d="M73 24h16c0 19-9 28-22 30"/>
  </g>
  <g stroke="${OUT}" stroke-width="5" stroke-linejoin="round" fill="url(#tr-g)">
    <path d="M42 62h16l3 15H39z"/>
    <rect x="27" y="76" width="46" height="15" rx="5" fill="#f79a0a"/>
    <path d="M22 12h56v22c0 19-12 30-28 30S22 53 22 34z"/>
  </g>
  <path d="M50 21l4.6 9.4 10.4 1.5-7.5 7.3 1.8 10.3L50 44.6l-9.3 4.9 1.8-10.3-7.5-7.3 10.4-1.5z" fill="#fffbd1" stroke="#d98900" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M30 18v16c0 8 3 14 8 18" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".75"/>`,
  vgrad('tr-g', GOLD),
)

/** Levels and legs: one of the centipede's own, on its ball, in a big shoe. */
const legs = svg(
  `<g stroke-linejoin="round" stroke-linecap="round">
    <path d="M36 32l19 20-14 24" fill="none" stroke="${OUT}" stroke-width="35"/>
    <path d="M36 32l19 20-14 24" fill="none" stroke="#f0b98a" stroke-width="23"/>
    <path d="M22 95V78c0-7 5-11 11-9l21 3c6 7 14 6 25 9 10 2 16 7 16 14z" fill="#b5682f" stroke="${OUT}" stroke-width="6"/>
    <path d="M25 90h67" fill="none" stroke="#fff3d6" stroke-width="7"/>
  </g>
  <circle cx="30" cy="25" r="22" fill="#ff5a34" stroke="${OUT}" stroke-width="6"/>
  <path d="M12 33a20 20 0 0 0 36 0q-18 6-36 0z" fill="#fbe6b4"/>
  <path d="M18 10a19 19 0 0 1 24 0q-3 8-12 8t-12-8z" fill="#b3171c"/>`,
)

/** A chunky cog for Settings. */
const settingsTeeth = Array.from({ length: 8 }, (_, i) => `<rect x="42" y="6" width="16" height="20" rx="4" transform="rotate(${i * 45} 50 50)"/>`).join('')
const settings = svg(
  `<g fill="url(#se-g)" stroke="${OUT}" stroke-width="5" stroke-linejoin="round">${settingsTeeth}<circle cx="50" cy="50" r="31"/></g>
  <g fill="url(#se-g)">${settingsTeeth}</g>
  <circle cx="50" cy="50" r="27" fill="url(#se-g)"/>
  <circle cx="50" cy="50" r="12" fill="#2c344d" stroke="${OUT}" stroke-width="5"/>
  <path d="M30 40c3-7 9-12 16-13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>`,
  vgrad('se-g', [
    [0, '#e8eef6'],
    [1, '#9aa6b8'],
  ]),
)

const close = svg(
  `<path d="M24 24l52 52M76 24L24 76" stroke="${OUT}" stroke-width="22" stroke-linecap="round"/>
  <path d="M24 24l52 52M76 24L24 76" stroke="#fff" stroke-width="11" stroke-linecap="round"/>`,
)

const arrowDown = svg(
  `<path d="M36 8h28v40h20L50 90 16 48h20z" fill="#ffffff" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>`,
)

const check = svg(
  `<path d="M16 52l22 22 46-48" fill="none" stroke="${OUT}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M16 52l22 22 46-48" fill="none" stroke="#5cf064" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`,
)

const SPEAKER = `<path d="M14 38h16l22-18v60L30 62H14z" fill="url(#sp-g)" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M20 44h8" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>`
const SPEAKER_GRADIENT = vgrad('sp-g', [
  [0, '#ffffff'],
  [1, '#c7d3e3'],
])

const sound = svg(
  `${SPEAKER}
  <path d="M62 38c6 7 6 17 0 24M72 30c11 11 11 29 0 40" fill="none" stroke="${OUT}" stroke-width="12" stroke-linecap="round"/>
  <path d="M62 38c6 7 6 17 0 24M72 30c11 11 11 29 0 40" fill="none" stroke="#7fe2ff" stroke-width="5" stroke-linecap="round"/>`,
  SPEAKER_GRADIENT,
)

const soundOff = svg(
  `${SPEAKER}
  <path d="M62 38l22 24M84 38L62 62" stroke="${OUT}" stroke-width="13" stroke-linecap="round"/>
  <path d="M62 38l22 24M84 38L62 62" stroke="#ff5a5a" stroke-width="6" stroke-linecap="round"/>`,
  SPEAKER_GRADIENT,
)


/** XP: a chunky lightning bolt, glossy yellow with a white shine. */
const bolt = svg(
  `<path d="M58 6L18 56h24l-8 38 48-54H56z" fill="url(#bo-g)" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M52 16L28 48" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`,
  vgrad('bo-g', [
    [0, '#fffbd0'],
    [0.45, '#ffd21f'],
    [1, '#ff8a00'],
  ]),
)

/** The shop: a pink crate with a handle. */
const shop = svg(
  `<path d="M30 40L62 8l12 8-20 30" fill="none" stroke="${OUT}" stroke-width="13" stroke-linejoin="round"/>
  <path d="M30 40L62 8l12 8-20 30" fill="none" stroke="#ff6a94" stroke-width="5" stroke-linejoin="round"/>
  <path d="M8 34l42-14 42 14-7 44-35 16-35-16z" fill="url(#sh-g)" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M8 34l42 16 42-16M50 50v44" fill="none" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M8 34l42-14 42 14-42 16z" fill="#7a1236" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M20 50l4 24M34 56l2 26" stroke="#ff9ab8" stroke-width="5" stroke-linecap="round" opacity=".7"/>`,
  vgrad('sh-g', [
    [0, '#ff4f80'],
    [1, '#b8174c'],
  ]),
)

/** A tear-off calendar; the day's number is written on it by the HUD. */
const calendar = svg(
  `<rect x="10" y="16" width="80" height="78" rx="12" fill="#ffffff" stroke="${OUT}" stroke-width="6"/>
  <path d="M10 28c0-7 5-12 12-12h56c7 0 12 5 12 12v14H10z" fill="url(#cl-r)" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <g fill="#e6edf5" stroke="${OUT}" stroke-width="4"><rect x="24" y="6" width="9" height="20" rx="4"/><rect x="45" y="6" width="9" height="20" rx="4"/><rect x="66" y="6" width="9" height="20" rx="4"/></g>`,
  vgrad('cl-r', [
    [0, '#ff6b6b'],
    [1, '#d91c3a'],
  ]),
)

const gift = svg(
  `<rect x="14" y="44" width="72" height="48" rx="6" fill="#e0302f" stroke="${OUT}" stroke-width="6"/>
  <rect x="8" y="30" width="84" height="20" rx="6" fill="#ff5a4a" stroke="${OUT}" stroke-width="6"/>
  <path d="M42 30h16v62H42z" fill="#ffd52a" stroke="${OUT}" stroke-width="5"/>
  <path d="M50 30C36 30 22 24 26 13s20-3 24 17c4-20 20-28 24-17s-10 17-24 17z" fill="#ffd52a" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M22 54v28" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>`,
)

const bubble = svg(
  `<circle cx="50" cy="50" r="42" fill="#4fbaff" stroke="${OUT}" stroke-width="6"/>
  <circle cx="50" cy="50" r="34" fill="none" stroke="#fff" stroke-width="3" opacity=".6"/>
  <path d="M54 22L34 54h13l-5 24 26-34H54z" fill="#ffd21f" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>`,
)

const treadmill = svg(
  `<path d="M58 14h30v14H70l4 44H60z" fill="#4a5578" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M6 66l64-6 22 14v14H14L6 80z" fill="url(#tm-g)" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M22 66l8 20M38 64l8 22M54 62l8 24" stroke="${OUT}" stroke-width="5"/>`,
  vgrad('tm-g', [
    [0, '#ffd21f'],
    [1, '#ff9a12'],
  ]),
)

const lock = svg(
  `<path d="M28 46V32c0-28 44-28 44 0v14" fill="none" stroke="${OUT}" stroke-width="16"/>
  <path d="M28 46V32c0-28 44-28 44 0v14" fill="none" stroke="#dfe6ef" stroke-width="7"/>
  <rect x="16" y="44" width="68" height="48" rx="10" fill="#ffbe35" stroke="${OUT}" stroke-width="6"/>
  <path d="M50 60v14" stroke="${OUT}" stroke-width="9" stroke-linecap="round"/>`,
)

/** Daily quests: a list, two of three ticked. */
const quest = svg(
  `<rect x="14" y="14" width="72" height="80" rx="10" fill="#b9763a" stroke="${OUT}" stroke-width="6"/>
  <rect x="24" y="24" width="52" height="60" rx="4" fill="#fffaf0" stroke="${OUT}" stroke-width="4"/>
  <rect x="36" y="6" width="28" height="18" rx="6" fill="#dfe6ef" stroke="${OUT}" stroke-width="5"/>
  <path d="M52 40h16M52 56h16M52 72h16" stroke="#8a93a6" stroke-width="6" stroke-linecap="round"/>
  <path d="M31 39l5 5 8-9M31 55l5 5 8-9" fill="none" stroke="#21b83c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M32 72h9" stroke="#ff6a3a" stroke-width="7" stroke-linecap="round"/>`,
)

/** A race: the chequered flag. */
const flag = svg(
  `<path d="M20 8v86" stroke="${OUT}" stroke-width="13" stroke-linecap="round"/><path d="M20 8v86" stroke="#d9a25a" stroke-width="5" stroke-linecap="round"/>
  <path d="M24 12c22-10 40 10 66 0v46c-26 10-44-10-66 0z" fill="#ffffff" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M27 14c5-2 9-2 13-2v14c-4 0-8 0-13 2zM56 14c5 2 10 3 16 3v14c-6 0-11-1-16-3zM40 26c5 0 10 1 16 2v14c-6-2-11-3-16-3zM72 31c5 0 10-1 15-2v14c-5 2-10 2-15 2zM27 42c5-2 9-3 13-3v14c-4 0-8 0-13 2zM56 42c5 2 10 3 16 3v14c-6 0-11-1-16-4z" fill="${OUT}"/>`,
)

/** Back to the lobby. */
const home = svg(
  `<path d="M20 48v44h60V48" fill="#fff3d6" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M50 8L6 50l10 9 34-32 34 32 10-9z" fill="url(#ho-g)" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M41 92V64h18v28z" fill="#a8652a" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>`,
  vgrad('ho-g', [
    [0, '#ff7a6b'],
    [1, '#d92c3f'],
  ]),
)

/** Three segments of a body, in its colours, for the shop and the unlock buttons. */
function bodySvg(id) {
  const { color } = bodyById(id)
  const segment = (x, r) =>
    `<path d="M${x - 9} ${66 + r * 0.3}v14M${x + 9} ${66 + r * 0.3}v14" stroke="${OUT}" stroke-width="13" stroke-linecap="round"/><path d="M${x - 9} ${66 + r * 0.3}v14M${x + 9} ${66 + r * 0.3}v14" stroke="#79bdf5" stroke-width="6" stroke-linecap="round"/>
    <circle cx="${x}" cy="52" r="${r}" fill="${color}" stroke="${OUT}" stroke-width="5"/><path d="M${x - r * 0.7} 64q${r * 0.7} ${r * 0.6} ${r * 1.4} 0" fill="#fff4d0" opacity=".85"/><ellipse cx="${x}" cy="39" rx="${r * 0.45}" ry="${r * 0.26}" fill="#000" opacity=".28"/>`
  return svg(`${segment(20, 16)}${segment(44, 19)}${segment(72, 22)}`)
}

/** The emotes' faces: a little centipede's head, feelers and all, flat colours only. */
const face = (color, dark, features) =>
  svg(`<g fill="none" stroke-linecap="round" stroke="${OUT}"><path d="M36 28L26 10M64 28L74 10" stroke-width="7"/></g>
  <g fill="${dark}" stroke="${OUT}" stroke-width="4"><circle cx="25" cy="10" r="7"/><circle cx="75" cy="10" r="7"/></g>
  <circle cx="50" cy="57" r="36" fill="${color}" stroke="${OUT}" stroke-width="6"/>
  <path d="M22 50c3-9 9-15 17-18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>${features}`)
const line = (d, width = 6, color = OUT) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const EYES = `<g fill="${OUT}"><circle cx="37" cy="52" r="6"/><circle cx="63" cy="52" r="6"/></g>`
const SHUT = line('M30 54c3-6 11-6 14 0M56 54c3-6 11-6 14 0')
const MOUTH = `<path d="M30 63h40c0 14-9 22-20 22s-20-8-20-22z" fill="#8c1230" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>`
const EMOTE_SVGS = {
  hi: face('#8fe04c', '#4fa32a', `${EYES}${line('M36 68c7 9 21 9 28 0')}`),
  laugh: face('#ffd63a', '#f09a12', `${SHUT}${MOUTH}<path d="M38 80c7-7 17-7 24 0-7 6-17 6-24 0z" fill="#ff6f8d"/>`),
  dance: face('#ff8ad0', '#d13d95', `${EYES}${MOUTH}${line('M84 34V60M84 34l10 4', 5)}<ellipse cx="80" cy="61" rx="7" ry="5" fill="${OUT}"/>`),
  roll: face('#66c6ff', '#2583d6', `${line('M44 52a7 7 0 1 1-7-7a4 4 0 1 1 0 7M70 52a7 7 0 1 1-7-7a4 4 0 1 1 0 7', 4)}<circle cx="50" cy="73" r="8" fill="#8c1230" stroke="${OUT}" stroke-width="5"/>`),
  cry: face('#7fb2ff', '#3f6fd0', `${SHUT}${line('M36 78c7-10 21-10 28 0')}<path d="M32 60c-8 11-6 18 0 18s8-7 0-18zM68 60c-8 11-6 18 0 18s8-7 0-18z" fill="#e3f4ff" stroke="${OUT}" stroke-width="3"/>`),
  angry: face('#ff5a4a', '#b81f1f', `${EYES}${line('M27 40l17 8M73 40l-17 8', 7)}${line('M34 76l8-7 8 7 8-7 8 7')}`),
  sleep: face('#b79bff', '#7650d6', `${line('M30 53c4 5 10 5 14 0M56 53c4 5 10 5 14 0')}<circle cx="50" cy="72" r="6" fill="#4b2a96" stroke="${OUT}" stroke-width="4"/>${line('M74 24h14L74 40h14', 9)}${line('M74 24h14L74 40h14', 4, '#fff')}`),
  toot: face('#b6d64a', '#7b9a20', `${line('M30 52h14')}<circle cx="63" cy="52" r="6" fill="${OUT}"/>${line('M38 72c8 6 18 4 24-4')}<g fill="#e9f7b0" stroke="${OUT}" stroke-width="4"><circle cx="84" cy="80" r="11"/><circle cx="70" cy="88" r="8"/></g>`),
}

/** The funny hats, flat colours only. `part` is a shape with the black line round it. */
const part = (d, fill, width = 5) => `<path d="${d}" fill="${fill}" stroke="${OUT}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`
const HAT_SVGS = {
  banana: svg(`${part('M12 40c4 30 30 48 62 40 8-2 12-8 10-12-28 4-46-10-52-34z', '#ffe14a')}${part('M10 28l12-4 10 10-20 8z', '#8a6a2a')}${part('M80 66l10 2 1 12-12 2z', '#7a5a20')}${line('M26 46c6 16 20 27 40 29', 4, '#e0a800')}`),
  roll: svg(`${part('M34 18h36c10 0 14 12 14 24v44l-10-6-10 6-10-6-10 6V42z', '#fbf9f2')}<ellipse cx="34" cy="42" rx="18" ry="24" fill="#fbf9f2" stroke="${OUT}" stroke-width="5"/><ellipse cx="34" cy="42" rx="7" ry="10" fill="#b98a55" stroke="${OUT}" stroke-width="4"/>${line('M54 62h22', 3, '#cfcabb')}`),
  plunger: svg(`${part('M54 54L76 10l10 5-22 44z', '#d9a25a')}${part('M18 82c0-26 14-38 32-38s32 12 32 38z', '#e0372f')}${part('M12 80h76v11H12z', '#a81f22')}${line('M30 72c1-10 6-16 13-18', 5, '#ff9a8a')}`),
  duck: svg(`${part('M14 56c10 4 22 2 28-4h34c12 4 14 34-6 38H36C20 90 10 76 14 56z', '#ffdf2e')}<circle cx="62" cy="34" r="22" fill="#ffdf2e" stroke="${OUT}" stroke-width="5"/>${part('M80 32l16 4-2 8-16 2z', '#ff8a1c')}<circle cx="68" cy="29" r="4.5" fill="${OUT}"/>${line('M36 66c4 10 18 10 24 0', 5, '#d99e00')}`),
  chicken: svg(`${part('M12 40c8 10 18 14 28 14l12-8h26c10 24-4 44-28 44S10 72 12 40z', '#fbf9f2')}${part('M50 20c0-10 9-8 10-2 2-8 12-6 11 2 7-4 11 3 6 9H52z', '#e5262f')}<circle cx="64" cy="42" r="18" fill="#fbf9f2" stroke="${OUT}" stroke-width="5"/>${part('M81 38l14 6-14 7z', '#ffa51f')}${part('M76 54c6 2 6 12 0 13-6-1-6-10 0-13z', '#e5262f', 4)}<circle cx="69" cy="39" r="4" fill="${OUT}"/>${line('M34 68c4 8 14 8 20 0', 5, '#c9c2ae')}`),
  cone: svg(`${part('M44 10h12l20 70H24z', '#ff6a1c')}${part('M39 30h22l5 17H34z', '#fbf9f2')}${part('M31 59h38l4 13H27z', '#fbf9f2')}${part('M10 78h80v12H10z', '#e65412')}`),
  burger: svg(`${part('M12 44c0-22 18-32 38-32s38 10 38 32z', '#e8a94e')}${part('M10 44h80c0 8-8 10-13 6-5 6-12 6-17 0-5 6-14 6-19 0-5 6-13 6-18 0-6 4-13 2-13-6z', '#6fc23a')}${part('M14 58h72v12H14z', '#6e3a1c')}${part('M14 72h72c0 12-6 18-16 18H30c-10 0-16-6-16-18z', '#e0a04a')}<path d="M32 28l6-3M50 22h6M66 30l6 3M46 34h6" stroke="#fff3cf" stroke-width="5" stroke-linecap="round"/>`),
  toilet: svg(`${part('M18 10h22v44H18z', '#ffcf33')}${part('M14 6h30v10H14z', '#fff0a0')}${part('M30 54h54c0 16-10 24-20 26l4 12H34l2-14c-6-6-8-14-6-24z', '#ffcf33')}${part('M28 46h60v11H28z', '#fff0a0')}<path d="M78 20l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#fff"/>`),
}

/** Icons that come in sets: `<set>:<id>`. */
const SETS = { body: bodySvg, emote: (id) => EMOTE_SVGS[id], hat: (id) => HAT_SVGS[id] }

export const ICON_SVGS = { trophy, legs, bolt, shop, calendar, gift, bubble, treadmill, lock, settings, close, arrowDown, check, sound, soundOff, quest, home, flag }

const urlCache = new Map()

/** `data:` URL for an icon name, `body:<id>` for a body, `emote:<id>` for an emote or `hat:<id>` for a hat. */
export function iconUrl(name) {
  if (IMAGE_ICONS[name]) return IMAGE_ICONS[name]
  let url = urlCache.get(name)
  if (url) return url
  const [kind, id] = name.split(':')
  const markup = id ? SETS[kind](id) : ICON_SVGS[name]
  if (!markup) return null
  url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  urlCache.set(name, url)
  return url
}
