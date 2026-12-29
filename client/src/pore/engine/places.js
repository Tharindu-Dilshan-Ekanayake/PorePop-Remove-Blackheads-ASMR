import { BufferAttribute, Vector3 } from 'three'

import { hairAt } from './hair'

/**
 * Where on someone the work is, besides the face: ears and the back. For each: how the camera
 * looks at it, and where its pores go. The face's own pores are in Spa.scatter.
 *
 * `home`: what the camera turns round. `yaw`: as far as it goes round to either side.
 * `far(aspect)`: how far away it all fits on the screen. `near`: how close Find goes. `big`: tools, against those for a face.
 */
export const PLACES = {
  face: { home: new Vector3(0, 0.12, 0.25), yaw: Infinity, near: 1.9, big: 1, far: (aspect) => Math.max(6.7, 5.2 / Math.max(aspect, 0.3)) },
  // Close enough to see one ear at a time; the other is on the other side.
  ear: { home: new Vector3(0, 0.06, -0.1), yaw: Infinity, near: 1.7, big: 1, far: (aspect) => Math.max(4.9, 3.4 / Math.max(aspect, 0.3)) },
  back: { home: new Vector3(0, 0.36, 0.3), yaw: 0.95, near: 2.5, big: 1.35, far: (aspect) => Math.max(8.4, 8.2 / Math.max(aspect, 0.3)) },
}

/** The paint for the ears: seen from the side, the left half of the picture for one and the right for the other. */
export function earUv(geo) {
  const p = geo.getAttribute('position').array
  const uv = new Uint16Array((p.length / 3) * 2)
  const byte = (x) => Math.round(Math.min(1, Math.max(0, x)) * 65535)
  for (let i = 0; i < p.length / 3; i++) {
    const side = p[i * 3] < 0 ? 0 : 0.5
    // The middle of the face and the back of the head share a corner nobody paints.
    const at = Math.abs(p[i * 3]) < 0.4 ? 0 : (p[i * 3 + 2] + 1.0) / 1.7
    uv[i * 2] = byte(side + 0.01 + Math.min(1, Math.max(0, at)) * 0.48)
    uv[i * 2 + 1] = byte(at ? (p[i * 3 + 1] + 1.0) / 1.9 : 0)
  }
  geo.setAttribute('uv', new BufferAttribute(uv, 2, true))
}

/** The paint for the back: seen straight on. */
export function backUv(geo) {
  const p = geo.getAttribute('position').array
  const uv = new Uint16Array((p.length / 3) * 2)
  for (let i = 0; i < p.length / 3; i++) {
    uv[i * 2] = Math.round(Math.min(1, Math.max(0, 0.5 + p[i * 3] / 5)) * 65535)
    uv[i * 2 + 1] = Math.round(Math.min(1, Math.max(0, (p[i * 3 + 1] + 1.6) / 4.2)) * 65535)
  }
  geo.setAttribute('uv', new BufferAttribute(uv, 2, true))
}

/** Where the ears are: the middle of what sticks out furthest at the side of the head. */
export function earAt(geo) {
  const p = geo.getAttribute('position').array
  let most = 0
  for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 1]) < 0.6 && p[i] > most) most = p[i]
  let [y0, y1, z0, z1] = [9, -9, 9, -9]
  for (let i = 0; i < p.length; i += 3) {
    if (p[i] < most - 0.13 || Math.abs(p[i + 1]) > 0.7) continue
    y0 = Math.min(y0, p[i + 1])
    y1 = Math.max(y1, p[i + 1])
    z0 = Math.min(z0, p[i + 2])
    z1 = Math.max(z1, p[i + 2])
  }
  return { x: most, y: (y0 + y1) / 2, z: (z0 + z1) / 2, high: (y1 - y0) / 2, wide: (z1 - z0) / 2 }
}

/**
 * One try at a place for a pore: a ray, or null. `rnd` is a source of numbers from 0 to 1.
 * Returns {o, d, ok(point, normal)}.
 */
const ray = { o: new Vector3(), d: new Vector3() }
const bell = (rnd) => (rnd() + rnd() + rnd() - 1.5) / 0.75

export function earRay(rnd, ear) {
  const side = rnd() < 0.5 ? -1 : 1
  const k = rnd()
  let y
  let z
  if (k < 0.66) {
    // All over the ear itself.
    const a = rnd() * Math.PI * 2
    const r = Math.sqrt(rnd()) * 1.05
    y = ear.y + Math.sin(a) * r * ear.high
    z = ear.z + Math.cos(a) * r * ear.wide
  } else if (k < 0.88) {
    // In front of it.
    y = ear.y - 0.12 + bell(rnd) * 0.2
    z = ear.z + ear.wide + 0.16 + bell(rnd) * 0.09
  } else {
    // Under the lobe.
    y = ear.y - ear.high - 0.13 + bell(rnd) * 0.07
    z = ear.z + bell(rnd) * 0.13
  }
  ray.o.set(side * 4, y, z)
  ray.d.set(-side, 0, 0)
  return ray
}
export const earOk = (p, n) => Math.abs(p.x) > 0.5 && n.x * Math.sign(p.x) > 0.25 && (hairAt(p.x, p.y, p.z) < -0.05)

// [share, x, y, spread x, spread y]: down the spine, between and on the shoulder blades, the shoulders, the neck.
const BACK = [[0.2, 0, 0.05, 0.1, 0.42], [0.38, 0.58, 0.05, 0.25, 0.3], [0.26, 1.1, 0.5, 0.24, 0.12], [0.16, 0, 1.0, 0.19, 0.16]]
export function backRay(rnd) {
  let k = rnd()
  let spot = BACK[0]
  for (const s of BACK) {
    spot = s
    if ((k -= s[0]) < 0) break
  }
  const x = (spot[1] ? spot[1] * (rnd() < 0.5 ? -1 : 1) : 0) + bell(rnd) * spot[3]
  ray.o.set(x, spot[2] + bell(rnd) * spot[4], 5)
  ray.d.set(0, 0, -1)
  return ray
}
export const backOk = (p, n, towel) => n.z > 0.3 && p.y > towel + 0.2 && p.y < 1.55
