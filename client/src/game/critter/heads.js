import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'

import { assetUrls, baseBodyUrl, HAT_BONE, isRealId, skinCompositeUrl, skinIdOrDefault, WORN_SLOTS } from '../../bloxity/avatarAssets'
import { loadCharacterGLB, loadOBJ, loadPartGLB, loadTexture } from '../../bloxity/avatarLoader'
import { getSDK, safeCall } from '../../bloxity/sdk'
import { applyPart, collectRig } from './avatarRig'
import { DEFAULT_LEGS, FIRST } from './creatures'

/**
 * The head on the front of a centipede: the player's own Bloxity head, face, hair, hat
 * and mask. Everything is baked once into one still mesh with one small texture, so a
 * head is a single draw call whatever is worn, and costs nothing per frame.
 */

/** Height of a head without its hair, in metres, neck to crown. */
const HEAD_HEIGHT = 0.86
/** Worn on the head; anything else has nowhere to go on a centipede. */
const HEADWEAR = ['hair', 'hat', 'mask']
/** An item with more triangles than this isn't worn: one hat mustn't outweigh the lobby. */
const MAX_ITEM_TRIANGLES = 4000

const _v = new Vector3()
const _m = new Matrix4()

/** One texture for the whole head: skin, hair, hat and mask in its four quarters. */
function createAtlas(size) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  return canvas
}

function atlasTexture(canvas) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.flipY = false
  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.generateMipmaps = false
  return texture
}

/** Draws `image` into quarter `cell` (0-3) of the atlas. */
function drawCell(canvas, image, cell) {
  const half = canvas.width / 2
  const g = canvas.getContext('2d')
  // Pixel art stays crisp blown up; big textures are smoothed down.
  g.imageSmoothingEnabled = image.width > half
  g.drawImage(image, (cell % 2) * half, (cell >> 1) * half, half, half)
}

/** Moves a geometry's texture coordinates into quarter `cell`, a hair in from its edges. */
function fitUv(geometry, cell) {
  const uv = geometry.getAttribute('uv')
  const inset = 0.002
  for (let i = 0; i < uv.count; i += 3) {
    // Tiled coordinates come back to 0-1, a whole triangle at a time.
    const u0 = Math.floor(Math.min(uv.getX(i), uv.getX(i + 1), uv.getX(i + 2)) + 1e-3)
    const v0 = Math.floor(Math.min(uv.getY(i), uv.getY(i + 1), uv.getY(i + 2)) + 1e-3)
    for (let k = i; k < i + 3; k += 1) {
      const u = Math.min(1 - inset, Math.max(inset, uv.getX(k) - u0))
      const v = Math.min(1 - inset, Math.max(inset, uv.getY(k) - v0))
      uv.setXY(k, (u + (cell % 2)) / 2, (v + (cell >> 1)) / 2)
    }
  }
}

const makeMaterial = (map) => new MeshLambertMaterial({ map })

function headMesh(geometry, canvas) {
  const mesh = new Mesh(geometry, makeMaterial(atlasTexture(canvas)))
  mesh.castShadow = true
  mesh.renderOrder = FIRST
  return mesh
}

export function disposeHead(mesh) {
  mesh.parent?.remove(mesh)
  mesh.geometry.dispose()
  mesh.material.map?.dispose()
  mesh.material.dispose()
}

/**
 * A plain blocky head for while the real one loads, or if it can't: skin, eyes, a smile
 * and brown hair. Also what gets the heads' shader compiled before the game starts.
 */
export function createFallbackHead() {
  const canvas = createAtlas(64)
  const g = canvas.getContext('2d')
  g.fillStyle = '#f3d2ae'
  g.fillRect(0, 0, 64, 64)
  g.fillStyle = '#20222b'
  g.fillRect(9, 11, 3, 6)
  g.fillRect(20, 11, 3, 6)
  g.fillRect(12, 22, 8, 2)
  g.fillStyle = '#7a4a22'
  g.fillRect(32, 0, 32, 32)
  const box = (sx, sy, sz, x, y, z, cell, face) => {
    const b = new BoxGeometry(sx, sy, sz).toNonIndexed().translate(x, y, z)
    const uv = b.getAttribute('uv')
    // Only the front (+Z, the box's fifth side) shows the face; the rest is plain.
    for (let i = 0; i < uv.count; i += 1) {
      if (cell === 0 && !(face && i >= 24 && i < 30)) uv.setXY(i, 0.05, 0.05)
      else if (cell === 0) uv.setY(i, 1 - uv.getY(i))
    }
    fitUv(b, cell)
    return b
  }
  const parts = [box(0.78, 0.78, 0.74, 0, 0.42, 0, 0, true), box(0.88, 0.3, 0.86, 0, 0.82, -0.03, 1), box(0.88, 0.5, 0.2, 0, 0.55, -0.4, 1)]
  const geometry = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  return headMesh(geometry, canvas)
}

/** A mesh's triangles as they stand in the rig's rest pose; only the head's, if `bones`. */
function bakeSkinned(mesh, bones) {
  const source = mesh.geometry
  const index = source.index
  const uv = source.getAttribute('uv')
  const skinIndex = source.getAttribute('skinIndex')
  const skinWeight = source.getAttribute('skinWeight')
  const count = index ? index.count : source.getAttribute('position').count
  const boneOf = (v) => {
    let best = 0
    for (let k = 1; k < 4; k += 1) if (skinWeight.getComponent(v, k) > skinWeight.getComponent(v, best)) best = k
    return skinIndex.getComponent(v, best)
  }
  const positions = []
  const uvs = []
  for (let i = 0; i < count; i += 3) {
    const tri = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k))
    if (bones && !tri.every((v) => bones.has(boneOf(v)))) continue
    for (const v of tri) {
      mesh.getVertexPosition(v, _v).applyMatrix4(mesh.matrixWorld)
      positions.push(_v.x, _v.y, _v.z)
      uvs.push(uv ? uv.getX(v) : 0, uv ? uv.getY(v) : 0)
    }
  }
  if (positions.length === 0) return null
  const out = new BufferGeometry()
  out.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  out.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  out.computeVertexNormals()
  return out
}

/** Everything in a loaded OBJ, placed by `matrix`, as one plain geometry. */
function bakeItem(object, matrix) {
  const parts = []
  let triangles = 0
  object.updateMatrixWorld(true)
  object.traverse((child) => {
    if (!child.isMesh) return
    const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone()
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    if (!g.getAttribute('uv')) g.setAttribute('uv', new BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2))
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    g.applyMatrix4(_m.multiplyMatrices(matrix, child.matrixWorld))
    triangles += g.getAttribute('position').count / 3
    parts.push(g)
  })
  if (parts.length === 0 || triangles > MAX_ITEM_TRIANGLES) return null
  return parts.length === 1 ? parts[0] : mergeGeometries(parts, false)
}

/**
 * The average colour of the trousers on a skin: what the centipede's legs are wearing.
 * Lightened, dark ones most: black legs under a body are only a dark smudge.
 */
function trouserColor(canvas, rig) {
  const uv = rig.partMeshes.leg_L?.geometry.getAttribute('uv')
  if (!uv) return new Color(DEFAULT_LEGS)
  const size = canvas.width / 2
  const { data } = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, size, size)
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  for (let i = 0; i < uv.count; i += 1) {
    const x = Math.min(size - 1, Math.max(0, Math.floor(uv.getX(i) * size)))
    const y = Math.min(size - 1, Math.max(0, Math.floor(uv.getY(i) * size)))
    const o = (y * size + x) * 4
    if (data[o + 3] < 128) continue
    r += data[o]
    g += data[o + 1]
    b += data[o + 2]
    n += 1
  }
  if (n === 0) return new Color(DEFAULT_LEGS)
  const color = new Color().setRGB(r / n / 255, g / n / 255, b / n / 255, SRGBColorSpace)
  const { h, s, l } = color.getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace)
  return color.setHSL(h, Math.min(1, s * 1.15), 0.44 + 0.42 * l, SRGBColorSpace)
}

/** The player's own uploaded character, if they wear one: { info, scene } or null. */
async function customCharacter(equipped, local) {
  if (!isRealId(equipped?.characterId)) return null
  const avatar = getSDK()?.avatar
  const describe = local ? avatar?.getCharacter : avatar?.getCharacterFor
  if (typeof describe !== 'function') return null
  const info = await Promise.resolve(safeCall(describe.bind(avatar), equipped)).catch(() => null)
  const scene = info?.glbUrl ? await loadCharacterGLB(info.glbUrl) : null
  return scene ? { info, scene } : null
}

/**
 * Loads and bakes the head of an avatar wearing `equipped`. Resolves to
 * `{ mesh, legs }` (the mesh stands on its neck, facing +Z), or null if the avatar can't
 * be had - then the plain head stays.
 *
 * @param {{ equipped?: object, proportions?: object, local?: boolean, atlas?: number }} options
 */
export async function loadHead({ equipped, proportions, local = false, atlas = 512 }) {
  const custom = await customCharacter(equipped, local)
  const base = custom?.scene ?? (await loadPartGLB(baseBodyUrl()))
  if (!base) return null

  const model = cloneSkeleton(base)
  const rig = collectRig(model)
  if (!rig.skeleton) return null
  if (!custom && isRealId(equipped?.headId)) applyPart(rig, 'head', await loadPartGLB(assetUrls.part('head', equipped.headId)))

  // Skin (with the face, shirt and trousers drawn on), then whatever is on the head.
  let skin
  if (custom) skin = custom.info?.textureUrl ? await loadTexture(custom.info.textureUrl) : (rig.skinnedMeshes[0]?.material?.map ?? null)
  else {
    const composite = skinCompositeUrl(equipped)
    skin = (composite && (await loadTexture(composite))) || (await loadTexture(assetUrls.skinTexture(skinIdOrDefault(equipped?.skinId))))
  }
  if (!skin?.image) return null
  const worn = await Promise.all(
    HEADWEAR.map(async (slot) => {
      const cfg = WORN_SLOTS[slot]
      const id = equipped?.[cfg.idKey]
      if (!isRealId(id)) return null
      const [object, texture] = await Promise.all([loadOBJ(cfg.mesh(id)), loadTexture(cfg.texture(id))])
      return object && texture?.image ? { slot, object, texture } : null
    }),
  )

  model.updateMatrixWorld(true)
  const canvas = createAtlas(atlas)
  drawCell(canvas, skin.image, 0)
  const neck = rig.bones[HAT_BONE]?.bone
  const parts = []
  if (custom) {
    const bones = new Set(rig.skeleton.bones.flatMap((b, i) => (b.name.startsWith(HAT_BONE) ? [i] : [])))
    for (const mesh of rig.skinnedMeshes) {
      const part = bakeSkinned(mesh, bones)
      if (part) parts.push(part)
    }
  } else {
    const part = rig.partMeshes.head && bakeSkinned(rig.partMeshes.head, null)
    if (part) parts.push(part)
  }
  if (parts.length === 0) return null
  // The bare head sets the size and where the neck is.
  let minY = Infinity
  let maxY = -Infinity
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const part of parts) {
    fitUv(part, 0)
    part.computeBoundingBox()
    const { min, max } = part.boundingBox
    minY = Math.min(minY, min.y)
    maxY = Math.max(maxY, max.y)
    minX = Math.min(minX, min.x)
    maxX = Math.max(maxX, max.x)
    minZ = Math.min(minZ, min.z)
    maxZ = Math.max(maxZ, max.z)
  }

  const accessoryMatrix = custom && getSDK()?.avatar?.characterAccessoryMatrix
  worn.forEach((item, i) => {
    if (!item || !neck) return
    const cfg = WORN_SLOTS[item.slot]
    const placed = new Matrix4().copy(neck.matrixWorld)
    const fitted = accessoryMatrix ? safeCall(accessoryMatrix.bind(getSDK().avatar), custom.info, cfg.bone) : null
    if (Array.isArray(fitted) && fitted.length === 16) placed.multiply(new Matrix4().fromArray(fitted)).multiply(new Matrix4().makeTranslation(...cfg.model))
    else placed.multiply(new Matrix4().makeTranslation(...cfg.local))
    const part = bakeItem(item.object, placed)
    if (!part) return
    drawCell(canvas, item.texture.image, i + 1)
    fitUv(part, i + 1)
    parts.push(part)
  })

  const geometry = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  if (!geometry) return null
  const size = Math.min(1.4, Math.max(0.7, Number(proportions?.headScale) || 1))
  const scale = (HEAD_HEIGHT * size) / Math.max(1e-3, maxY - minY)
  geometry.translate(-(minX + maxX) / 2, -minY, -(minZ + maxZ) / 2)
  geometry.scale(scale, scale, scale)
  geometry.computeBoundingSphere()
  return { mesh: headMesh(geometry, canvas), legs: custom ? new Color(DEFAULT_LEGS) : trouserColor(canvas, rig) }
}
