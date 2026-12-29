import { BufferAttribute, BufferGeometry } from 'three'

import { file } from './files'

/** Reads the files scripts/build-face.mjs makes: a line of JSON, then the arrays it names. */
const TYPES = { Int16Array, Uint16Array, Int8Array, Uint8Array }
const cache = new Map()

function load(name) {
  if (!cache.has(name)) {
    const job = file(name).then((buf) => {
      const size = new DataView(buf).getUint32(0, true)
      const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size)))
      const parts = { meta }
      for (const [key, [type, at, length]] of Object.entries(meta.arrays)) parts[key] = new TYPES[type](buf, 4 + size + at, length)
      return parts
    })
    // A download that failed may be tried again.
    job.catch(() => cache.delete(name))
    cache.set(name, job)
  }
  return cache.get(name)
}

const attr = (geo, name, array, size, normalized = true) => geo.setAttribute(name, new BufferAttribute(array, size, normalized))

function unpack({ pos, meta }) {
  const out = new Float32Array(pos.length)
  for (let i = 0; i < pos.length; i++) out[i] = (pos[i] / 32767) * meta.scale
  return out
}

export async function loadHead(name) {
  const [shape, head] = await Promise.all([load('shape'), load(name)])
  const geo = new BufferGeometry()
  attr(geo, 'position', unpack(head), 3, false)
  attr(geo, 'normal', head.nor, 3)
  attr(geo, 'uv', shape.uv, 2)
  attr(geo, 'aLamp', head.lamp, 1)
  attr(geo, 'aSky', head.sky, 1)
  attr(geo, 'aRing', shape.ring, 1)
  geo.setIndex(new BufferAttribute(shape.index, 1))
  return { geo, marks: head.meta.marks, ring: shape.ring }
}

/** Someone from behind, and the towels round them; `uv` is where each point lies in the paint. */
export async function loadBack(sex) {
  const f = await load(`back-${sex}`)
  const geo = new BufferGeometry()
  const pos = unpack(f)
  const n = pos.length / 3
  attr(geo, 'position', pos, 3, false)
  attr(geo, 'normal', f.nor, 3)
  attr(geo, 'aLamp', f.lamp, 1)
  attr(geo, 'aSky', f.sky, 1)
  // No lips and no hair here.
  attr(geo, 'aRing', new Uint8Array(n).fill(255), 1)
  attr(geo, 'aScalp', new Uint8Array(n), 1)
  geo.setIndex(new BufferAttribute(f.index, 1))
  const cloth = new BufferGeometry()
  attr(cloth, 'position', unpack({ pos: f.clothPos, meta: f.meta }), 3, false)
  attr(cloth, 'normal', f.clothNor, 3)
  attr(cloth, 'aSky', f.clothSky, 1)
  cloth.setIndex(new BufferAttribute(f.clothIndex, 1))
  return { geo, cloth, towel: f.meta.towel }
}

export async function loadShirt() {
  const f = await load('shirt')
  const geo = new BufferGeometry()
  attr(geo, 'position', unpack(f), 3, false)
  attr(geo, 'normal', f.nor, 3)
  attr(geo, 'aLamp', f.lamp, 1)
  attr(geo, 'aSky', f.sky, 1)
  attr(geo, 'aBand', f.band, 1)
  geo.setIndex(new BufferAttribute(f.index, 1))
  return geo
}

export async function loadHand(fine) {
  const f = await load(fine ? 'hand' : 'hand-low')
  const geo = new BufferGeometry()
  attr(geo, 'position', unpack(f), 3, false)
  attr(geo, 'normal', f.nor, 3)
  attr(geo, 'aSky', f.sky, 1)
  geo.setIndex(new BufferAttribute(f.index, 1))
  return geo
}
