/** The same numbers every time for the same seed. No three.js here: the menus use it too. */
export function random(seed) {
  let s = (seed % 2147483646) + 1
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}
