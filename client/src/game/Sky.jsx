import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { BackSide } from 'three'

import { useQuality } from '../store/quality'
import { skyUniforms } from './skyState'

const skyVertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    // As far off as anything can be: behind the whole world, however big the dome is.
    gl_Position.z = gl_Position.w;
  }
`

/**
 * A toy sky, all in one shader: zenith to horizon, and big puffy clouds built from a few
 * soft circles. No textures, no geometry beyond the dome, nothing per frame on the CPU.
 * Its colours are the screen's own, so there is nothing to convert at the end.
 */
const skyFragmentShader = /* glsl */ `
  uniform vec3 topColor;
  uniform vec3 horizonColor;
  varying vec3 vDirection;

  // Smooth noise; the four corners of a cell are worked out side by side.
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    vec4 x = fract((i.x + vec4(0.0, 1.0, 0.0, 1.0)) * 0.1031);
    vec4 y = fract((i.y + vec4(0.0, 0.0, 1.0, 1.0)) * 0.1137);
    vec4 d = x * (y + 33.33) + y * (x + 33.33);
    x += d;
    vec4 h = fract((x + y + d) * x);
    vec2 side = mix(h.xz, h.yw, u.x);
    return mix(side.x, side.y, u.y);
  }

  void main() {
    vec3 dir = normalize(vDirection);
    float h = dir.y;
    // Below the horizon stays horizon-coloured, matching the fog on distant walls.
    vec3 color = mix(horizonColor, topColor, max(h, 0.0));
    if (h > 0.03) {
      vec2 p = dir.xz / (h + 0.32) * 1.9 + vec2(37.0, 12.0);
      float n = noise(p) * 0.62 + noise(p * 2.7 + 5.2) * 0.3 + noise(p * 6.1) * 0.08;
      float puff = smoothstep(0.56, 0.6, n) * smoothstep(0.03, 0.12, h);
      // Undersides a touch blue: the same clouds, looked up a little higher.
      float lit = smoothstep(0.56, 0.74, n);
      color = mix(color, mix(vec3(0.94, 0.98, 1.0), vec3(1.0), lit), puff * 0.92);
    }
    gl_FragColor = vec4(color, 1.0);
  }
`

/**
 * The sky dome. Follows the camera, so it can never be walked out of. Drawn after everything
 * solid: only the pixels nothing covers are worked out, which in the lobby is a few of them.
 */
export function Sky() {
  const ref = useRef(null)
  const camera = useThree((s) => s.camera)
  const radius = useQuality((s) => s.settings.viewDistance) * 0.9

  useFrame(() => {
    ref.current?.position.copy(camera.position)
  })

  return (
    <mesh ref={ref} renderOrder={1} frustumCulled={false} scale={radius}>
      <sphereGeometry args={[1, 24, 12]} />
      <shaderMaterial side={BackSide} depthWrite={false} uniforms={skyUniforms} vertexShader={skyVertexShader} fragmentShader={skyFragmentShader} />
    </mesh>
  )
}

export default Sky
