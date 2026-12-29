/**
 * Shared HUD styling. Sizes are in reference-layout pixels (a 1920x1080 screen) and
 * scaled by the --px CSS variable, so the whole HUD keeps its proportions on any screen.
 */

/** `u(48)` -> a CSS length equal to 48 reference pixels. */
export const u = (n) => `calc(var(--px) * ${n})`

/** For lettering, and the two offers that shine like a rainbow. */
export const GRADIENTS = {
  gold: 'linear-gradient(180deg, #fff3a0 0%, #ffd23a 50%, #ffab1a 100%)',
  rainbow: 'linear-gradient(180deg, #ff8ab0 0%, #ffd06a 26%, #f6ff8a 42%, #8af5a0 58%, #7fd0ff 76%, #c79bff 100%)',
}

/** Buttons, cards and bars: flat, like toy bricks (and like index.css asks for). */
export const COLORS = {
  orange: '#fbae3c',
  blue: '#4ca3f8',
  red: '#ee4751',
  green: '#5ada3a',
  pink: '#ec3e9b',
  grey: '#adb4c1',
  slate: '#465273',
}

/** The studded face of a brick, from a colour or a gradient. */
export const brick = (face) => (face.includes('gradient') ? { backgroundImage: `var(--studs), ${face}` } : { backgroundColor: face, backgroundImage: 'var(--studs)' })

/** The dark see-through plate behind numbers. */
export const PLATE = 'rgba(28, 32, 44, 0.62)'
/** The solid dark bar behind the level and Grip. */
export const BAR = '#1f2433'
