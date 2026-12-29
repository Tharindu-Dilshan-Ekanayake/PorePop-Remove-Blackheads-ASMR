import { BackSide, Color, MeshBasicMaterial, MeshDepthMaterial, MeshLambertMaterial, ShaderMaterial, UniformsLib, UniformsUtils } from 'three'

import { getQuality } from '../../store/quality'
import { lightGLSL, studGLSL } from '../materials'
import { HIP, KNEE } from './bodies'

/**
 * How a segment moves, in its vertex shader. Per instance, `aGait` is
 * (phase, swing, end, ground): where in its stride it is, how wide it swings its legs,
 * whether it's the first (1), the last (2) or the only segment (3), and how far under its
 * feet the ground is, plus 1; 0 if there is none to throw a shadow on.
 */
const gaitHead = /* glsl */ `
  attribute float aPart;
  attribute vec4 aGait;

  // Turns a point and its normal back round an axis across the body, at pivot (y, z).
  void gaitTurn(inout vec3 p, inout vec3 n, vec2 pivot, float angle) {
    mat2 turn = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
    p.yz = pivot + turn * (p.yz - pivot);
    n.yz = turn * n.yz;
  }

  void gait(inout vec3 p, inout vec3 n) {
    float part = floor(aPart + 0.5);
    if (part > 3.5) {
      if (mod(aGait.z, 2.0) < 0.5) p = vec3(0.0, ${HIP.toFixed(2)}, 0.0);
    } else if (part > 2.5) {
      if (aGait.z < 1.5) p = vec3(0.0, ${HIP.toFixed(2)}, 0.0);
      else p.x += sin(aGait.x * 0.5) * 0.1 * (-0.4 - p.z);
    } else if (part > 0.5) {
      float t = aGait.x + (part < 1.5 ? 0.0 : 3.14159);
      // The knee folds while the foot comes forward, and is straight while it's down.
      float fold = max(0.0, -cos(t)) * aGait.y * 1.5 * smoothstep(${(KNEE.y + 0.06).toFixed(2)}, ${(KNEE.y - 0.08).toFixed(2)}, p.y);
      gaitTurn(p, n, vec2(${KNEE.y.toFixed(2)}, ${KNEE.z.toFixed(2)}), fold);
      gaitTurn(p, n, vec2(${HIP.toFixed(2)}, 0.0), sin(t) * aGait.y);
    }
    p.y += abs(sin(aGait.x)) * aGait.y * 0.07;
  }
`

/** Moves a segment's vertices and normals, in a material that's `lit` or one that isn't. */
function walk(shader, lit) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${gaitHead}`)
  if (lit) {
    shader.vertexShader = shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 gaitPosition = position;\ngait(gaitPosition, objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = gaitPosition;')
  } else shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 gaitNormal = normal;\ngait(transformed, gaitNormal);')
}

/**
 * `lit` is three's Lambert, for HIGH's realtime shadows. The others are lit at their corners
 * (materials.js): on shapes this round it looks the same, and every pixel is much cheaper.
 */
function patchBody(shader, lit) {
  walk(shader, lit)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vBody;\nvarying float vStud;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBody = position;\nvStud = aPart < 0.5 ? 1.0 : 0.0;')
    // Only the legs take the instance's colour.
    .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n  if (aPart < 0.5 || aPart > 2.5) vColor.rgb = color.rgb;\n#endif')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vBody;\nvarying float vStud;\n${studGLSL}`)
    .replace(
      '#include <color_fragment>',
      /* glsl */ `#include <color_fragment>
      diffuseColor.rgb *= 1.0 - ${lit ? '0.14' : '0.07'} * vStud * step(1.05, vBody.y) * step(toyStud(vBody.xz * 2.6 + 0.4), 0.97);`,
    )
  if (lit) return
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${lightGLSL}`)
    .replace('#include <project_vertex>', '#include <project_vertex>\nvColor.rgb = toyScreen(vColor.rgb * toyLight(normalize(mat3(modelMatrix) * mat3(instanceMatrix) * gaitNormal)));')
  shader.fragmentShader = shader.fragmentShader.replace('#include <colorspace_fragment>', '')
}

const made = {}

/** The bodies' materials, made once and shared: `body`, its black `outline` (and `depth`), `shadow`. */
export function critterMaterials() {
  const lit = getQuality().shadows === 'realtime'
  const kind = lit ? 'lit' : 'flat'
  if (made[kind]) return made[kind]
  const body = lit ? new MeshLambertMaterial({ vertexColors: true }) : new MeshBasicMaterial({ vertexColors: true })
  body.onBeforeCompile = (shader) => patchBody(shader, lit)
  body.customProgramCacheKey = () => `critter-body-v3-${kind}`

  const outline = new MeshBasicMaterial({ color: '#0b0b10', side: BackSide })
  outline.onBeforeCompile = (shader) => {
    walk(shader, false)
    // Pushed out along the normals, further the further away it is, so the line keeps
    // about the same width on screen.
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      /* glsl */ `
      {
        vec4 middle = modelViewMatrix * instanceMatrix * vec4(0.0, 0.9, 0.0, 1.0);
        transformed += normalize(gaitNormal) * clamp(-middle.z * 0.0042, 0.03, 0.16);
      }
      #include <project_vertex>`,
    )
  }
  outline.customProgramCacheKey = () => 'critter-outline-v2'

  // How the outline looks to the sun (HIGH's realtime shadows): the same shape, walking.
  const depth = new MeshDepthMaterial()
  depth.onBeforeCompile = (shader) => walk(shader, false)
  depth.customProgramCacheKey = () => 'critter-depth-v1'

  const shadow = new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog, { color: { value: new Color('#000000') } }]),
    vertexShader: /* glsl */ `
      attribute vec4 aGait;
      varying vec2 vUv;
      #include <common>
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        // In a jump the shadow stays down on the floor, smaller the higher it goes.
        float high = max(0.0, aGait.w - 1.0);
        vec4 at = instanceMatrix * vec4(position * min(1.0, aGait.w) / (1.0 + high * 0.35), 1.0);
        if (high > 0.0) at.y = instanceMatrix[3].y - high + position.y;
        vec4 mvPosition = modelViewMatrix * at;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = (1.0 - smoothstep(0.3, 1.0, d)) * 0.3;
        gl_FragColor = vec4(0.0, 0.0, 0.0, a);
        #include <fog_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    // Over the floor it lies on, however far off that is.
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    fog: true,
  })
  made[kind] = { body, outline, depth, shadow }
  return made[kind]
}
