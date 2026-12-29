import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, LinearFilter, Mesh, OneFactor, OrthographicCamera,
  PlaneGeometry, ReverseSubtractEquation, Scene, ShaderMaterial, Vector3, Vector4, WebGLRenderTarget, DoubleSide,
} from 'three'

import { trianglesNear } from './bvh'

/**
 * What lies on the skin, as a picture wrapped round the face: soreness (red), cooling gel
 * (green), cream (blue) and clay (alpha). A brush is a ball in space, so it's round whatever
 * the wrapping does; only the few triangles it touches are drawn.
 */
const MAX_INDEX = 9000
const QUEUE = 160

export class Paint {
  constructor(size, geo, bvh) {
    this.bvh = bvh
    this.target = new WebGLRenderTarget(size, size, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false })
    this.index = new Uint16Array(MAX_INDEX)
    this.geo = new BufferGeometry()
    this.geo.setAttribute('position', geo.getAttribute('position'))
    this.geo.setAttribute('uv', geo.getAttribute('uv'))
    this.geo.setIndex(new BufferAttribute(this.index, 1))
    this.brush = new ShaderMaterial({
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor,
      blendEquation: AddEquation, depthTest: false, depthWrite: false, transparent: true, side: DoubleSide,
      uniforms: { uAt: { value: new Vector4() }, uAdd: { value: new Vector4() }, uSoft: { value: 0.2 } },
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }',
      fragmentShader: `
        uniform vec4 uAt; uniform vec4 uAdd; uniform float uSoft; varying vec3 vP;
        void main() {
          vec3 d = vP - uAt.xyz;
          float wob = sin(vP.x * 47.0 + vP.y * 31.0) * sin(vP.y * 53.0 - vP.z * 37.0 + vP.x * 19.0);
          float r = length(d) / uAt.w + wob * 0.10;
          gl_FragColor = uAdd * smoothstep(1.0, uSoft, r);
        }`,
    })
    this.fade = this.brush.clone()
    this.fade.fragmentShader = 'uniform vec4 uAdd; void main() { gl_FragColor = uAdd; }'
    this.fade.vertexShader = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }'
    this.fade.blendEquation = this.fade.blendEquationAlpha = ReverseSubtractEquation
    this.scene = new Scene()
    this.mesh = new Mesh(this.geo, this.brush)
    this.mesh.frustumCulled = false
    this.scene.add(this.mesh)
    this.fadeScene = new Scene()
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.fade)
    this.quad.frustumCulled = false
    this.fadeScene.add(this.quad)
    this.camera = new OrthographicCamera()
    this.jobs = Array.from({ length: QUEUE }, () => ({ at: new Vector4(), add: new Vector4(), soft: 0, minus: false }))
    this.first = 0
    this.count = 0
    this.owed = new Vector4()
    this.fresh = true
  }

  /** Queues a dab: `add` goes on (or comes off, with `minus`) within `r` of the point. */
  dab(p, r, x, y, z, w, soft = 0.2, minus = false) {
    if (this.count === QUEUE) return
    const j = this.jobs[(this.first + this.count++) % QUEUE]
    j.at.set(p.x, p.y, p.z, r)
    j.add.set(x, y, z, w)
    j.soft = soft
    j.minus = minus
  }

  /** Lets everything fade by this much; small amounts add up until they show. */
  wane(x, y, z, w) {
    this.owed.x += x
    this.owed.y += y
    this.owed.z += z
    this.owed.w += w
  }

  /** Draws what is waiting, `most` dabs at a time; true if there was anything. */
  flush(gl, most = 4) {
    const { owed } = this
    const due = Math.max(owed.x, owed.y, owed.z, owed.w) > 1 / 250
    if (!this.count && !due && !this.fresh) return false
    const before = gl.getRenderTarget()
    const auto = gl.autoClear
    gl.autoClear = false
    gl.setRenderTarget(this.target)
    if (this.fresh) {
      gl.setClearColor(0x000000, 0)
      gl.clear(true, false, false)
      this.fresh = false
    }
    if (due) {
      this.fade.uniforms.uAdd.value.copy(owed)
      owed.set(0, 0, 0, 0)
      gl.render(this.fadeScene, this.camera)
    }
    for (let i = 0; i < most && this.count; i++) {
      const j = this.jobs[this.first]
      this.first = (this.first + 1) % QUEUE
      this.count--
      const n = trianglesNear(this.bvh, j.at.x, j.at.y, j.at.z, j.at.w * 1.1, this.index)
      if (!n) continue
      this.geo.index.needsUpdate = true
      this.geo.setDrawRange(0, n)
      this.brush.uniforms.uAt.value.copy(j.at)
      this.brush.uniforms.uAdd.value.copy(j.add)
      this.brush.uniforms.uSoft.value = j.soft
      this.brush.blendEquation = this.brush.blendEquationAlpha = j.minus ? ReverseSubtractEquation : AddEquation
      gl.render(this.scene, this.camera)
    }
    gl.setRenderTarget(before)
    gl.autoClear = auto
    return true
  }

  dispose() {
    this.target.dispose()
    this.geo.dispose()
    this.quad.geometry.dispose()
    this.brush.dispose()
    this.fade.dispose()
  }
}

export const scratch = new Vector3()
