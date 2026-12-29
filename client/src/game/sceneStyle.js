/**
 * The scene's whole look in one place: a cyan sky with puffy clouds over a brick yard,
 * bright green lawns, white paths edged in lavender, and stages in loud toy colours.
 *
 * Colours are sRGB hex, exactly as you would pick them in an image editor.
 *
 * Light intensities are three.js physical units: a light of intensity PI (~3.14) lights
 * a surface facing it to its full colour. The sky fill plus the sun add up to a little
 * over that on the ground, which keeps the colours vivid without tone mapping.
 */

/** (skyColor and fogColor in shared/knobs.js start from the same two.) */
export const SKY = {
  top: '#19b9f2',
  /** At eye level. Fog uses the same colour, so far walls melt into the sky. */
  horizon: '#b8f4f4',
}

export const LIGHTS = {
  hemiSky: '#e8f8ff',
  hemiGround: '#a9b98f',
  hemiIntensity: 2.1,
  sunColor: '#fff4dc',
  sunIntensity: 1.75,
  /** From the south-west and high up: the walls you climb face south, into the light. */
  sunDirection: [-0.42, 0.78, 0.55],
  shadowSoftness: 2,
  shadowIntensity: 0.5,
}

export const PALETTE = {
  lawn: '#66e81c',
  /** Grass lips along the tops of walls. */
  lip: '#43f020',
  path: '#f1f1fb',
  pathEdge: '#a99bf0',
  aisle: '#8ff0fa',
  stand: '#ffffff',
  yard: '#c98a35',
  trunk: '#8a4d1c',
  leaf: '#4cf03c',
  leafDark: '#3bd72f',
  signBoard: '#2aa9f2',
  signPost: '#a8783a',
  win: '#ffee12',
  winEdge: '#ff9f1c',
  winDouble: '#d634ff',
  winDoubleEdge: '#7a26e6',
  arrow: '#ffe81a',
}
