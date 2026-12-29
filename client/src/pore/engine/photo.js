import { Box3, Color, Group, Matrix4, Mesh, OrthographicCamera, Quaternion, Scene, Vector3 } from 'three'

import { FINISH } from '../rules'
import { buildBits, buildGlass, buildJar, buildTool } from './tools3d'

const SIZE = 132
const EDGE = 7

/** How each tool lies in its picture: where the handle points; [head, k]: the handle beyond `head` is k as long, or it'd be a thin line. */
const HANDLE = new Vector3(0.66, -0.7, 0.28).normalize()
const SHORT = { loop: [0.2, 0.42, 1.5], tweezers: [0.1, 0.62, 1.45], vacuum: [0.6, 0.72, 1.18], spatula: [0.24, 0.36, 1.25], gel: [0.38, 0.6, 1.15], cream: [0.38, 0.6, 1.15], clay: [0.38, 0.6, 1.15], wax: [0.3, 0.72, 1.35] }

function stout(geo, [head, k, wide]) {
  const p = geo.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    p.setXYZ(i, p.getX(i) * wide, y > head ? head + (y - head) * k : y, p.getZ(i) * wide)
  }
  return geo
}

/**
 * Takes the tools' pictures with the game's own renderer: drawn on its canvas, copied from there, all
 * before the screen shows it. The caller draws the scene again afterwards. `list` as from picsMissing().
 */
export function photograph(gl, spa, list) {
  const { mats, style } = spa
  const css = gl.domElement.width / gl.getPixelRatio()
  const tall = gl.domElement.height / gl.getPixelRatio()
  // Large, then made smaller: smooth edges on every graphics level.
  const px = Math.min(gl.domElement.width, gl.domElement.height, 420)
  const side = px / gl.getPixelRatio()
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 40)
  camera.position.z = 20
  const tint = mats.tool.uniforms.uTint.value
  const alpha = gl.getClearAlpha()
  gl.setClearAlpha(0)
  gl.setViewport(0, tall - side, side, side)
  const made = {}
  for (const [key, id, level] of list) {
    const group = new Group()
    const own = []
    const add = (geo, mat, order = 0) => {
      const mesh = new Mesh(geo, mat)
      mesh.renderOrder = order
      mesh.frustumCulled = false
      group.add(mesh)
      own.push(geo)
      return mesh
    }
    mats.tool.uniforms.uTint.value = new Color(FINISH[level].tint)
    const box = new Box3()
    if (id === 'fingers') {
      // Two fingertips, side by side; the rest of the hands is outside the picture.
      for (const s of [1, -1]) {
        const mesh = new Mesh(spa.hands[0].geometry, mats.hand)
        mesh.scale.x = s
        mesh.position.set(-s * 0.082, s * 0.012, 0)
        mesh.rotation.z = s * 0.1
        mesh.frustumCulled = false
        group.add(mesh)
      }
      box.set(new Vector3(-0.19, -0.33, 0), new Vector3(0.19, 0.03, 0))
    } else {
      const mesh = add(id === 'cloth' ? buildTool(id) : stout(buildTool(id, style.mask), SHORT[id]), mats.tool)
      if (id === 'cloth') mesh.rotation.set(-0.5, 0.25, 0.18)
      else if (SHORT[id] && (id === 'clay' || id === 'gel' || id === 'cream' || id === 'wax')) {
        // Standing in its jar.
        const jar = add(buildJar(id, style.mask), mats.tool)
        jar.rotation.x = 0.62
        mesh.position.set(0.05, 0.05, 0.16)
        mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0.6, 0.78, 0.18).normalize())
      } else {
        const side = new Vector3(0, 0, 1).addScaledVector(HANDLE, -HANDLE.z).normalize()
        const turn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(HANDLE, side), HANDLE, side))
        mesh.quaternion.copy(turn)
        if (id === 'vacuum') {
          for (const [geo, mat, order] of [[buildBits(), mats.tool, 1], [buildGlass(), mats.glass, 2]]) add(stout(geo, SHORT[id]), mat, order).quaternion.copy(turn)
        }
      }
      group.updateMatrixWorld(true)
      for (const m of group.children) box.expandByObject(m, true)
    }
    const mid = box.getCenter(new Vector3())
    const size = box.getSize(new Vector3())
    const half = Math.max(size.x, size.y) / 2
    camera.left = mid.x - half
    camera.right = mid.x + half
    camera.top = mid.y + half
    camera.bottom = mid.y - half
    camera.updateProjectionMatrix()
    scene.add(group)
    gl.clear()
    gl.render(scene, camera)
    made[key] = sticker(gl.domElement, px, id === 'fingers')
    scene.remove(group)
    own.forEach((g) => g.dispose())
  }
  mats.tool.uniforms.uTint.value = tint
  gl.setClearAlpha(alpha)
  gl.setViewport(0, 0, css, tall)
  return made
}

const sheet = () => {
  const c = document.createElement('canvas')
  c.width = c.height = SIZE
  const x = c.getContext('2d')
  x.imageSmoothingQuality = 'high'
  return [c, x]
}
/** Cuts it out like a sticker: a white edge and a soft dark one, so it shows on skin of any colour. */
function sticker(from, px, cut) {
  const [pic, p] = sheet()
  if (cut) {
    // Fingers end in a round, not at the edge of the picture.
    p.beginPath()
    p.roundRect(EDGE, EDGE - 20, SIZE - EDGE * 2, SIZE - EDGE * 2 + 20, 30)
    p.clip()
  }
  p.drawImage(from, 0, 0, px, px, EDGE, EDGE, SIZE - EDGE * 2, SIZE - EDGE * 2)
  const shape = (color) => {
    const [c, x] = sheet()
    x.drawImage(pic, 0, 0)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = color
    x.fillRect(0, 0, SIZE, SIZE)
    return c
  }
  const [out, o] = sheet()
  const ring = (c, r) => {
    for (let i = 0; i < 20; i++) o.drawImage(c, Math.cos((i / 20) * Math.PI * 2) * r, Math.sin((i / 20) * Math.PI * 2) * r)
  }
  ring(shape('#6b4a3e'), 5.6)
  ring(shape('#ffffff'), 3.8)
  o.drawImage(pic, 0, 0)
  return out.toDataURL('image/png')
}
