import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial, PlaneGeometry, ShaderMaterial } from 'three'

import { bodyById } from '@shared/balance'

import { useGame } from '../../store/game'
import { getQuality } from '../../store/quality'
import { runtime } from '../runtime'
import { SPACING, standingPose, wholeBodyGeometry } from './bodies'

/** Segments of the body on show. */
const COUNT = 6
/** In front of everything else in the scene. */
const ON_TOP = 1000

/** A dark screen with a burst of light turning on it, drawn over the world. */
function createVeil() {
  const material = new ShaderMaterial({
    uniforms: { uColor: { value: new Color() }, uTime: { value: 0 }, uAspect: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      uniform float uAspect;
      void main() {
        vAt = position.xy * vec2(uAspect, 1.0);
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vAt;
      void main() {
        float d = length(vAt);
        float ray = smoothstep(0.42, 0.56, sin(atan(vAt.y, vAt.x) * 20.0 + uTime * 0.8) * 0.5 + 0.5);
        float light = (0.14 + 0.86 * ray) * (1.0 - smoothstep(0.1, 1.3, d));
        float grown = min(1.0, uTime * 4.0);
        gl_FragColor = vec4(mix(vec3(0.02, 0.02, 0.05), uColor, light * 0.85 * grown), 0.86 * grown);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  })
  const veil = new Mesh(new PlaneGeometry(2, 2), material)
  veil.frustumCulled = false
  veil.renderOrder = ON_TOP
  // Whatever comes next is in front of the whole world.
  veil.onAfterRender = (renderer) => renderer.clearDepth()
  return veil
}

/** One triangle of nothing, so the material compiles with everything else at the start. */
function placeholder() {
  const g = new BufferGeometry()
  for (const name of ['position', 'normal', 'color']) g.setAttribute(name, new Float32BufferAttribute(new Float32Array(9), 3))
  return g
}

/**
 * The body you just unlocked, turning in a burst of light in front of the camera. The
 * words over it are HTML (ui/hud/Moments.jsx). Costs nothing while there's nothing to show.
 */
export function Showcase() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const id = useGame((s) => s.unlocked?.id ?? null)
  const ref = useRef(null)
  const since = useRef(0)

  /** The veil, then the body, hanging off the camera. */
  const group = useMemo(() => {
    // Transparent only so that it's drawn after the veil; no fog, it's right here.
    const model = new Mesh(placeholder(), new MeshLambertMaterial({ vertexColors: true, transparent: true, fog: false }))
    model.frustumCulled = false
    model.renderOrder = ON_TOP + 1
    const out = new Group()
    out.matrixAutoUpdate = false
    out.visible = false
    out.add(createVeil(), model)
    return out
  }, [])
  useEffect(
    () => () => {
      for (const mesh of group.children) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    },
    [group],
  )

  useEffect(() => {
    const shown = ref.current
    if (!id || !shown) return undefined
    const [veil, model] = shown.children
    const legs = `#${runtime.creature.legs.getHexString()}`
    const geometry = wholeBodyGeometry(id, getQuality().critterDetail, COUNT, standingPose(COUNT), legs)
    model.geometry.dispose()
    model.geometry = geometry
    veil.material.uniforms.uColor.value.set(bodyById(id).color)
    since.current = 0
    shown.visible = true
    return () => {
      shown.visible = false
      geometry.dispose()
      model.geometry = placeholder()
    }
  }, [id])

  useFrame((_, delta) => {
    const shown = ref.current
    if (!shown?.visible) return
    since.current += Math.min(delta, 0.05)
    const t = since.current
    const [veil, model] = shown.children
    veil.material.uniforms.uTime.value = t
    veil.material.uniforms.uAspect.value = size.width / size.height
    // Far enough off that all of it fits, whichever way the phone is held.
    const tall = Math.tan((camera.fov * Math.PI) / 360)
    const away = Math.max(4.6 / tall, ((COUNT + 1) * SPACING * 0.5) / (tall * (size.width / size.height)))
    const pop = Math.min(1, t * 3.5)
    model.position.set(0, -0.75, -away)
    model.rotation.set(0.24, 0.5 + t * 1.1, 0)
    model.scale.setScalar(pop * (2 - pop))
    shown.matrix.copy(camera.matrixWorld)
    shown.matrixWorldNeedsUpdate = true
  })

  return <primitive ref={ref} object={group} />
}

export default Showcase
