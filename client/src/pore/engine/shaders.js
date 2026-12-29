import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, ShaderMaterial, Vector3, Vector4 } from 'three'

import { PLUGS } from '../rules'

/** To the lamp; the same as LAMP in scripts/build-face.mjs, which bakes its shadow. */
const L = new Vector3(-0.42, 0.62, 0.72).normalize()
const LAMP = `const vec3 LAMP = vec3(${L.x.toFixed(4)}, ${L.y.toFixed(4)}, ${L.z.toFixed(4)});`

/** Where the skin is being pushed: three soft dents, shared by the skin and what sits in it. */
export const press = {
  uPress: { value: [new Vector4(0, 0, 0, 0.1), new Vector4(0, 0, 0, 0.1), new Vector4(0, 0, 0, 0.1)] },
  uPush: { value: [new Vector3(), new Vector3(), new Vector3()] },
}
const PRESS = `
uniform vec4 uPress[3];
uniform vec3 uPush[3];
vec3 pressed(vec3 p) {
  vec3 q = p;
  for (int i = 0; i < 3; i++) {
    vec3 d = p - uPress[i].xyz;
    q += uPush[i] * exp(-dot(d, d) / (uPress[i].w * uPress[i].w));
  }
  return q;
}`

/** What is held over the skin, as four sticks with round ends: from A (radius in w) to B (how dark in w). */
export const shade = {
  uCastA: { value: [0, 1, 2, 3].map(() => new Vector4(0, 0, 9, 0.05)) },
  uCastB: { value: [0, 1, 2, 3].map(() => new Vector4(0, 0, 9, 0)) },
}
/** Their shadow, worked out per corner: sharp and dark where something touches, wide and faint far below it. */
const SHADE = `
uniform vec4 uCastA[4];
uniform vec4 uCastB[4];
float shaded(vec3 p) {
  float left = 1.0;
  for (int i = 0; i < 4; i++) {
    if (uCastB[i].w <= 0.0) continue;
    vec3 o = p - uCastA[i].xyz;
    vec3 b = uCastB[i].xyz - uCastA[i].xyz;
    float bb = dot(b, b), bl = dot(b, LAMP), bo = dot(b, o), lo = dot(LAMP, o);
    float s = clamp((bo - bl * lo) / max(bb - bl * bl, 1e-5), 0.0, 1.0);
    float t = max(bl * s - lo, 0.0);
    float d = length(o + LAMP * t - b * s);
    float r = uCastA[i].w;
    left *= 1.0 - uCastB[i].w * 0.85 / (1.0 + t * 1.1) * (1.0 - smoothstep(r * 0.55, r * 1.35 + t * 0.4, d));
  }
  return left;
}`

const LIGHT = `
${LAMP}
/** wrap: how far light creeps past the edge of shadow, per colour (skin lets red through). */
vec3 light(vec3 N, float lamp, float sky, vec3 wrap) {
  vec3 d = clamp((dot(N, LAMP) + wrap) / (1.0 + wrap), 0.0, 1.0);
  vec3 soft = pow(vec3(max(lamp, 0.002)), vec3(0.65, 1.0, 1.15));
  vec3 around = mix(vec3(0.44, 0.37, 0.35), vec3(0.60, 0.61, 0.66), N.y * 0.5 + 0.5);
  float side = clamp(dot(N, vec3(0.80, 0.05, 0.55)), 0.0, 1.0);
  return d * soft * vec3(0.71, 0.68, 0.64) + (around + side * vec3(0.12, 0.11, 0.12)) * sky * 0.96;
}`

/**
 * The skin's own relief, made once: pits, fine creases and bumps as slopes (r, g), how deep a
 * spot lies (b), and how the colour varies (a). Tiles in both directions.
 */
export function makeDetail(size) {
  const h = new Float32Array(size * size)
  let seed = 7
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const wrap = (i) => ((i % size) + size) % size
  const dab = (cx, cy, rx, ry, turn, k) => {
    const R = Math.ceil(Math.max(rx, ry) * 2.2)
    const c = Math.cos(turn)
    const s = Math.sin(turn)
    // Each row only from edge to edge: most of the box round a thin crease is empty.
    const p = 1 / (rx * rx)
    const q = 1 / (ry * ry)
    const A = c * c * p + s * s * q
    for (let y = -R; y <= R; y++) {
      const B = y * c * s * (p - q)
      const D = B * B - A * (y * y * (s * s * p + c * c * q) - 5)
      if (D < 0) continue
      const w = Math.sqrt(D)
      const to = Math.min(R, Math.floor((w - B) / A))
      for (let x = Math.max(-R, Math.ceil((-w - B) / A)); x <= to; x++) {
        const u = (x * c + y * s) / rx
        const v = (y * c - x * s) / ry
        const d = u * u + v * v
        if (d < 5) h[wrap(cy + y) * size + wrap(cx + x)] += k * Math.exp(-d)
      }
    }
  }
  const u = size / 512
  const at = () => Math.floor(rnd() * size)
  // Soft unevenness, then creases, then pores: a little pit with a raised lip.
  for (let i = 0; i < 420; i++) dab(at(), at(), (9 + rnd() * 12) * u, (7 + rnd() * 9) * u, rnd() * 3, (rnd() - 0.5) * 0.5)
  for (let i = 0; i < 2600; i++) dab(at(), at(), (6 + rnd() * 9) * u, 0.9 * u, rnd() * 3.14, -0.09 - rnd() * 0.13)
  // Many fine ones, and few that catch the eye.
  for (let i = 0; i < 1300; i++) {
    const x = at()
    const y = at()
    const r = (1.1 + rnd() ** 4 * 2.6) * u
    dab(x + Math.round(r), y - Math.round(r), r * 1.7, r * 1.5, rnd(), 0.2)
    dab(x, y, r, r * 0.8, rnd() * 3, -0.62)
  }
  // Colour is never even: big and small patches of pigment, some redder, some paler.
  const tan = new Float32Array(size * size)
  const patch = (n, from, to, k) => {
    for (let i = 0; i < n; i++) {
      const cx = at()
      const cy = at()
      const r = (from + rnd() * (to - from)) * u
      const R = Math.ceil(r * 2)
      const by = (rnd() - 0.5) * k
      for (let y = -R; y <= R; y++) {
        for (let x = -R; x <= R; x++) {
          const d = (x * x + y * y) / (r * r)
          if (d < 4) tan[wrap(cy + y) * size + wrap(cx + x)] += by * (1 - d / 4) ** 2
        }
      }
    }
  }
  patch(70, 22, 46, 0.7)
  patch(500, 5, 12, 0.6)
  patch(2600, 1.6, 3.4, 0.5)
  const data = new Uint8Array(size * size * 4)
  const byte = (x) => Math.max(0, Math.min(255, Math.round(x)))
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const dx = (h[y * size + wrap(x + 1)] - h[y * size + wrap(x - 1)]) / u
      const dy = (h[wrap(y + 1) * size + x] - h[wrap(y - 1) * size + x]) / u
      data[i * 4] = byte(128 - dx * 150)
      data[i * 4 + 1] = byte(128 - dy * 150)
      data[i * 4 + 2] = byte(190 + h[i] * 120)
      data[i * 4 + 3] = byte(128 + 110 * tan[i])
    }
  }
  const tex = new DataTexture(data, size, size, RGBAFormat)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.magFilter = LinearFilter
  tex.minFilter = LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = size > 512 ? 4 : 1
  tex.needsUpdate = true
  return tex
}

/** `lite`: the relief from two sides instead of three, for weak GPUs. */
export function skinMaterial(detail, lite) {
  return new ShaderMaterial({
    defines: lite ? { LITE: 1 } : {},
    uniforms: {
      ...press,
      ...shade,
      uBeard: { value: 0 },
      uWax: { value: 0 },
      uDetail: { value: detail },
      uPaint: { value: null },
      uTone: { value: new Color() },
      uFlush: { value: new Color() },
      uLipColor: { value: new Color() },
      uHair: { value: new Color() },
      uNose: { value: new Vector3() },
      uEyes: { value: new Vector3() },
      uLipEdge: { value: 0.3 },
      // The lids' seam (eye's x, then a parabola), and the brow: eye's height, arch, thickness.
      uLash: { value: new Vector4(0.35, -9, 0, 0) },
      uBrow: { value: new Vector4(0, 0.05, 1, 0) },
      uBrowColor: { value: new Color() },
      uPeel: { value: new Vector4(0, 1, 0, -99) },
      uClay: { value: new Color('#4f78a8') },
      uGlitter: { value: 0 },
    },
    vertexShader: `
      attribute float aLamp; attribute float aSky; attribute float aRing; attribute float aScalp;
      uniform vec3 uNose; uniform vec3 uEyes; uniform float uBeard;
      varying vec3 vP; varying vec3 vN; varying vec3 vEye; varying vec2 vUv; varying vec4 vBake; varying vec4 vSoft; varying vec4 vDent;
      ${LAMP}
      ${PRESS}
      ${SHADE}
      float blob(vec3 p, vec3 c, vec3 r) { vec3 d = (p - c) / r; return exp(-dot(d, d)); }
      void main() {
        vP = position; vN = normal; vUv = uv; 
        float held = shaded(position);
        vBake = vec4(aLamp * held, aSky * (0.62 + 0.38 * held), aRing, aScalp);
        // Whatever changes slowly over the face is worked out here, not for every pixel: slow blotches
        // of colour (as in makeDetail's alpha), warm cheeks, the tip of the nose, the lids.
        vec2 q = (position.xy * 0.31 + position.z * 0.17) * 6.28319;
        float slow = 0.17647 * (sin(q.x * 2.0 + sin(q.y * 3.0) * 1.4) + sin(q.y * 2.0 + sin(q.x * 3.0 + 1.0) * 1.7));
        vec3 M = vec3(abs(position.x), position.yz);
        float tip = blob(position, uNose + vec3(0.0, 0.0, -0.05), vec3(0.24, 0.20, 0.26));
        float lid = blob(M, uEyes, vec3(0.30, 0.19, 0.5));
        float cheek = blob(M, vec3(0.50, uNose.y + 0.05, uNose.z - 0.45), vec3(0.30, 0.24, 0.6));
        vSoft = vec4(slow, cheek * 0.34 + tip * 0.30 + lid * 0.20 + slow * 0.12, tip, lid);
        // Pushed skin catches the light on its slopes.
        vDent = vec4(0.0);
        for (int i = 0; i < 3; i++) {
          vec3 d = position - uPress[i].xyz;
          float w = uPress[i].w * uPress[i].w;
          vDent.xyz += d * (dot(uPush[i], normal) * exp(-dot(d, d) / w) * 2.0 / w);
        }
        // A day's beard: upper lip, chin and jaw, up to the ears at the sides.
        float up = position.y - uNose.y;
        vDent.w = uBeard * smoothstep(-0.10, -0.24, up - max(abs(position.x) - 0.42, 0.0) * 0.9) * smoothstep(-1.25, -0.95, up) * smoothstep(-0.35, 0.1, normal.z + abs(normal.x));
        vec3 p = pressed(position);
        vEye = cameraPosition - p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uDetail; uniform sampler2D uPaint;
      uniform vec3 uTone; uniform vec3 uFlush; uniform vec3 uLipColor; uniform vec3 uHair;
      uniform float uLipEdge; uniform vec4 uPeel; uniform vec3 uClay; uniform float uGlitter; uniform float uWax;
      uniform vec4 uLash; uniform vec4 uBrow; uniform vec3 uBrowColor;
      varying vec3 vP; varying vec3 vN; varying vec3 vEye; varying vec2 vUv; varying vec4 vBake; varying vec4 vSoft; varying vec4 vDent;
      ${LIGHT}
      void main() {
        vec3 G = normalize(vN);
        vec3 V = normalize(vEye);
        vec4 paint = texture2D(uPaint, vUv);

        // Relief, from three sides, so that nothing stretches.
        vec3 b = G * G; b *= b;
        #ifdef LITE
          b.y = 0.0; b.z += 0.001;
        #endif
        b /= b.x + b.y + b.z;
        vec4 dx = texture2D(uDetail, vP.zy * 2.3);
        vec4 dz = texture2D(uDetail, vP.xy * 2.3);
        vec4 det = dx * b.x + dz * b.z;
        vec2 sx = dx.xy - 0.502; vec2 sz = dz.xy - 0.502;
        vec3 bump = vec3(b.z * sz.x, b.x * sx.y + b.z * sz.y, b.x * sx.x);
        #ifndef LITE
          vec4 dy = texture2D(uDetail, vP.xz * 2.3);
          det += dy * b.y;
          bump += b.y * vec3(dy.x - 0.502, 0.0, dy.y - 0.502);
        #endif
        float slow = vSoft.x;

        float ring = vBake.z + slow * 0.012;
        float lip = 1.0 - smoothstep(uLipEdge - 0.075, uLipEdge + 0.045, ring);
        float tip = vSoft.z;
        float lid = vSoft.w;

        vec3 col = uTone * (1.0 + slow * 0.16);
        col = mix(col, uFlush, clamp(vSoft.y, 0.0, 1.0) * 0.5);
        // Uneven, as skin is: redder here, browner there.
        float tan_ = det.a - 0.5;
        col = mix(col, uFlush, clamp(tan_ * 0.62 + 0.03, 0.0, 0.4) * (1.0 - lip));
        col *= 1.0 + min(tan_, 0.0) * vec3(0.10, 0.20, 0.26);
        // A shaved beard: grey-blue under the skin, and the stubs themselves.
        float beard = vDent.w * (1.0 - lip);
        if (beard > 0.01) {
          vec2 s = vP.xy * 300.0 + sx * 9.0 + sz * 9.0 + vec2(vP.z * 170.0 + slow * 11.0, vP.z * 120.0);
          float stub = smoothstep(0.30, 0.85, sin(s.x + sin(s.y * 0.37) * 1.6) * sin(s.y + sin(s.x * 0.43) * 1.6));
          col = mix(col, uHair * vec3(0.8, 0.9, 1.0) + uTone * 0.25, beard * (0.15 + 0.38 * stub));
        }
        col *= mix(1.0, 0.78 + det.b * 0.30, 1.0 - lip);
        // A little shade on the lids, and round the lips where the skin turns under.
        col *= mix(vec3(1.0), vec3(0.90, 0.80, 0.76), lid * 0.55);

        // Sore patches, blotchy at the edge.
        float sore = smoothstep(0.03, 0.95, paint.r + paint.r * slow * 0.9);
        col = mix(col, uFlush * vec3(1.02, 0.52, 0.50), sore * 0.80);

        if (lip > 0.0) {
          float crease = sin(vP.x * 150.0 + slow * 26.0) * 0.45 + sin(vP.x * 67.0 + vP.y * 14.0 + slow * 9.0) * 0.55;
          col = mix(col, uLipColor * vec3(1.0, 0.92, 0.94) * (0.97 + crease * 0.05), lip * 0.95);
          bump = mix(bump, vec3(crease * 0.07, 0.0, 0.0), lip * 0.9);
        }

        // The shade under the brow's hairs, and the dark seam where the lids meet.
        if (vP.z > 0.0 && abs(vP.y - uBrow.x - 0.12) < 0.36) {
        float ax = abs(vP.x);
        float bt = (ax - 0.14) / 0.42;
        float by = uBrow.x + 0.245 + uBrow.y * sin(min(bt * 1.35, 1.5) * 1.948) - 0.09 * smoothstep(0.6, 1.0, bt);
        float bh = 0.030 * uBrow.z * smoothstep(-0.12, 0.2, bt) * (1.0 - smoothstep(0.5, 1.05, bt) * 0.8);
        float under = step(-0.12, bt) * (1.0 - smoothstep(0.72, 0.94, bt)) * (1.0 - smoothstep(0.3, 1.25, abs(vP.y - by) / max(bh, 0.004)));
        col = mix(col, uBrowColor * 1.5, under * 0.42);
        float lq = ax - uLash.x;
        float seam = abs(vP.y - (uLash.y + lq * uLash.z + lq * lq * uLash.w));
        float seamIn = (1.0 - smoothstep(0.125, 0.165, abs(lq)));
        col = mix(col, uBrowColor * 0.55, (1.0 - smoothstep(0.003, 0.0085, seam)) * seamIn * 0.9);
        col *= 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.03, seam)) * seamIn;
        }

        // Stubble of the hair's roots under the hair itself.
        float scalp = 0.0;
        if (vBake.w > 0.1) {
          scalp = smoothstep(0.30, 0.85, vBake.w + slow * 0.2 + sin(vP.z * 210.0 + vP.y * 150.0 + slow * 20.0) * 0.10);
          col = mix(col, uHair * 0.7, scalp * 0.85);
        }

        // Gel (g) and cream (b) lie on top and smooth the relief; clay (a) hides it all.
        float gel = smoothstep(0.08, 0.7, paint.g + (det.a - 0.5) * 0.25);
        float cream = smoothstep(0.08, 0.7, paint.b + (det.a - 0.5) * 0.25);
        float left = step(uPeel.w, dot(vP, uPeel.xyz));
        float clay = smoothstep(0.42, 0.5, paint.a) * left;
        float cover = max(max(gel, cream) * 0.8, clay);
        col = mix(col, vec3(0.42, 0.86, 0.74), gel * 0.72);
        col = mix(col, vec3(0.97, 0.93, 0.84), cream * 0.85);

        vec3 N = normalize(G + bump * mix(1.0, 0.14, cover)) + vDent.xyz;
        // A slab's edge, from how fast its thickness changes here.
        float thick = smoothstep(0.25, 0.85, paint.a) * 0.7 * left + max(paint.g, paint.b) * 0.25;
        vec3 px = dFdx(vP); vec3 py = dFdy(vP);
        vec3 r1 = cross(py, G); vec3 r2 = cross(G, px);
        float area = dot(px, r1);
        vec3 slope = (dFdx(thick) * r1 + dFdy(thick) * r2) * sign(area) / max(abs(area), 1e-9);
        N = normalize(N - slope * 0.028 * step(0.02, thick));

        vec3 wrap = mix(vec3(0.42, 0.20, 0.13), vec3(0.15), clay);
        vec3 lit = light(N, vBake.x, vBake.y, wrap);
        // Light gathers red in the folds.
        lit *= mix(vec3(1.0, 0.80, 0.74), vec3(1.0), smoothstep(0.1, 0.95, vBake.y));
        if (clay > 0.0) {
          vec3 claycol = uClay * (0.92 + (det.b - 0.7) * 0.35 + slow * 0.3);
          claycol += uGlitter * step(0.985, fract(sin(dot(floor(vP.xy * 90.0), vec2(12.9898, 78.233))) * 43758.5453)) * 0.9;
          // Wax is clear: thin parts let the skin through, thick ones are dark honey.
          float deep = smoothstep(0.45, 0.95, paint.a);
          claycol = mix(claycol, uClay * mix(vec3(1.35, 1.25, 1.0), vec3(0.80, 0.68, 0.55), deep), uWax);
          col = mix(col, claycol, clay * mix(1.0, 0.70 + deep * 0.20, uWax));
        }

        vec3 H = normalize(LAMP + V);
        float nh = max(dot(N, H), 0.0);
        float edge = 1.0 - max(dot(N, V), 0.0); edge *= edge; edge *= edge;
        float wet = max(gel, cream * 0.5);
        // Powers by multiplying: pow() for every pixel is what a weak GPU feels.
        float sheen = nh * nh; sheen *= sheen; sheen *= sheen; sheen *= sheen;
        float gloss = wet > 0.0 ? pow(nh, mix(14.0, 90.0, wet)) * mix(0.055, 0.5, wet) : sheen * 0.055;
        gloss += sheen * sheen * sheen * (0.02 + lip * 0.13 + tip * 0.05);
        // Oil on the nose, the forehead and the chin, broken up by the relief.
        gloss += sheen * (0.035 + tip * 0.10) * (1.0 - cover) * smoothstep(0.55, 0.85, det.b);
        if (clay * uWax > 0.0) gloss = mix(gloss, pow(nh, 70.0) * 0.75 + pow(nh, 12.0) * 0.10, clay);
        gloss *= mix(1.0, 0.45, clay * (1.0 - uWax)) * (1.0 - scalp * 0.8) * mix(1.0, det.b * 1.2, 1.0 - cover);
        vec3 outc = max(col * lit, uLipColor * mix(0.10, 0.26, lip)) + gloss * vBake.x * vec3(1.0, 0.96, 0.9) + edge * vBake.y * 0.10 * vec3(1.0, 0.9, 0.86);
        gl_FragColor = vec4(outc, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** Hands, shirt, hair and headband: one plain, softly lit material with a pattern each. */
export function softMaterial(kind, detail = null) {
  const PATTERN = {
    hand: `
      // The skin's own relief and uneven colour, from the same picture as the face's.
      vec4 det = texture2D(uPaint, vP.xy * 1.7 + vP.z * 0.6);
      vec3 grain = (vT * (det.x - 0.502) + cross(N, vT) * (det.y - 0.502));
      // Rosy at the edges, fingertips and knuckles; a glossy nail on the first finger.
      float knuckle = exp(-pow((vP.y + 0.27) / 0.035, 2.0)) + exp(-pow((vP.y + 0.50) / 0.05, 2.0));
      col = mix(col, uColorB, pow(1.0 - max(dot(N, V), 0.0), 2.0) * 0.45 + smoothstep(-0.22, 0.0, vP.y) * 0.28 + knuckle * 0.10);
      col *= (0.90 + 0.05 * sin(vP.y * 240.0 + sin(vP.x * 60.0) * 1.5) * knuckle) * (0.80 + det.b * 0.27);
      col = mix(col, uColorB, clamp((det.a - 0.5) * 0.8 + 0.04, 0.0, 0.5));
      col *= 1.0 + min(det.a - 0.5, 0.0) * vec3(0.12, 0.22, 0.28);
      vec2 q = vec2(vP.x / 0.050, (vP.y + 0.075) / 0.062);
      float nail = (1.0 - smoothstep(0.86, 1.0, pow(abs(q.x), 3.0) + pow(abs(q.y), 3.0))) * step(-0.005, vP.z);
      float white = smoothstep(0.55, 0.70, q.y) * (1.0 - step(0.5, uNail.a));
      vec3 polish = mix(mix(uColorB, vec3(1.0, 0.62, 0.60), 0.6), uNail.rgb, step(0.25, uNail.a));
      N = normalize(N + grain * 0.9 * (1.0 - nail));
      col = mix(col, mix(polish, vec3(0.98, 0.93, 0.89), white), nail * mix(0.85, 0.96, step(0.25, uNail.a)));
      float speck = step(0.93, fract(sin(dot(floor(vP.xy * 700.0), vec2(12.9898, 78.233))) * 43758.5453));
      gloss = (1.0 - nail) * pow(max(dot(N, normalize(LAMP + V)), 0.0), 18.0) * 0.07 * det.b + nail * (pow(max(dot(N, normalize(LAMP + V)), 0.0), 30.0) * 0.45 + uGlitter * speck * 0.7);
      wrap = vec3(0.42, 0.22, 0.16);`,
    shirt: `
      if (!gl_FrontFacing) N = -N;
      vBakeSky = max(vBakeSky, 0.42);
      float weave = sin(vP.x * 210.0) * sin(vP.y * 210.0);
      float rib = sin(atan(vP.x, vP.z + 0.42) * 170.0);
      col *= 0.97 + weave * 0.03;
      float collar = step(0.05, vBand);
      float stripe = smoothstep(0.42, 0.45, vBand) * (1.0 - smoothstep(0.55, 0.58, vBand));
      col = mix(col, mix(uColorB * (0.95 + rib * 0.05), col * 0.75, stripe), collar);`,
    hair: `
      float strand = sin(vBand * 260.0) * 0.5 + sin(vBand * 97.0 + 1.3) * 0.8 + sin(vBand * 611.0) * 0.35;
      col *= 1.0 + strand * 0.16;
      N = normalize(N + vT * strand * 0.10);
      float th = dot(normalize(cross(N, vT) + 1e-4), normalize(LAMP + V));
      gloss = uGloss * pow(max(1.0 - th * th, 0.0), 40.0) * (0.75 + strand * 0.3);
      wrap = vec3(0.25);`,
    towel: `
      float loop = sin(vP.x * 130.0 + sin(vP.y * 90.0) * 2.0) * sin(vP.y * 150.0 + sin(vP.z * 110.0) * 2.0);
      col *= 0.95 + loop * 0.07;
      N = normalize(N + loop * 0.10);
      wrap = vec3(0.35);`,
    // The loose mask: only where it was painted. aBand and aSky are that spot's place in the paint.
    clay: `
      float on = texture2D(uPaint, vec2(vBand, vBake.y)).a;
      if (on < 0.45) discard;
      if (dot(N, V) < 0.0) N = -N;
      col *= 0.92 + 0.10 * smoothstep(0.45, 0.62, on) + 0.03 * sin(vP.x * 60.0) * sin(vP.y * 55.0);
      col *= mix(vec3(1.0), mix(vec3(1.35, 1.25, 1.0), vec3(0.95, 0.85, 0.7), smoothstep(0.5, 0.95, on)), uWax);
      gloss = uWax * pow(max(dot(N, normalize(LAMP + V)), 0.0), 60.0) * 0.6 + pow(max(dot(N, normalize(LAMP + V)), 0.0), 26.0) * 0.14 + uGlitter * step(0.985, fract(sin(dot(floor(vec2(vBand, vBake.y) * 500.0), vec2(12.9898, 78.233))) * 43758.5453)) * 0.8;
      wrap = vec3(0.35);
      vBakeSky = 0.95;`,
  }
  const defines = {}
  if (kind === 'hair') defines.HAIR = 1
  if (kind === 'shirt' || kind === 'hair' || kind === 'clay') defines.BAND = 1
  return new ShaderMaterial({
    defines,
    uniforms: {
      uColor: { value: new Color() }, uColorB: { value: new Color() }, uGloss: { value: 0 }, uGlitter: { value: 0 },
      // Polish: its colour, and 0 for none, 0.3 with white tips, 1 all over.
      uNail: { value: new Vector4() }, uPaint: { value: detail }, uWax: { value: 0 },
    },
    vertexShader: `
      attribute float aSky;
      #ifdef BAND
        attribute float aBand;
      #endif
      #ifdef HAIR
        attribute vec3 aSide;
      #else
        attribute float aLamp;
      #endif
      varying vec3 vP; varying vec3 vN; varying vec3 vEye; varying vec2 vBake; varying float vBand; varying vec3 vT;
      void main() {
        vP = position; vN = mat3(modelMatrix) * normal;
        vBand = 0.0; vT = vec3(0.0); vBake = vec2(1.0, aSky);
        #ifdef BAND
          vBand = aBand;
        #endif
        #ifdef HAIR
          vT = aSide;
        #endif
        ${kind === 'shirt' ? 'vBake.x = aLamp;' : ''}
        ${kind === 'hand' ? 'vT = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));' : ''}
        vec4 w = modelMatrix * vec4(position, 1.0);
        vEye = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform vec3 uColorB; uniform float uGloss; uniform float uGlitter; uniform float uWax; uniform vec4 uNail; uniform sampler2D uPaint;
      varying vec3 vP; varying vec3 vN; varying vec3 vEye; varying vec2 vBake; varying float vBand; varying vec3 vT;
      ${LIGHT}
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(vEye);
        ${kind === 'hair' ? 'if (dot(N, V) < 0.0) N = -N;' : ''}
        vec3 col = uColor;
        vec3 wrap = vec3(0.2);
        float gloss = 0.0;
        float vBakeSky = vBake.y;
        ${PATTERN[kind]}
        gl_FragColor = vec4(col * light(N, vBake.x, vBakeSky, wrap) + gloss, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** Everything held: colour per vertex, and in its alpha how much it mirrors. */
export function toolMaterial() {
  return new ShaderMaterial({
    uniforms: { uTint: { value: new Color('#ffffff') } },
    vertexShader: `
      attribute vec4 color;
      varying vec4 vC; varying vec3 vN; varying vec3 vEye; varying vec3 vL;
      void main() {
        vL = position; vC = color; vN = mat3(modelMatrix) * normal;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vEye = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 uTint;
      varying vec4 vC; varying vec3 vN; varying vec3 vEye; varying vec3 vL;
      ${LIGHT}
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(vEye);
        vec3 R = reflect(-V, N);
        float shine = vC.a;
        vec3 col = vC.rgb * mix(vec3(1.0), uTint, step(0.55, shine));
        // A made-up room: a bright ceiling, a window by the lamp, a warm floor.
        float up = R.y * 0.5 + 0.5;
        vec3 room = mix(vec3(0.30, 0.25, 0.25), vec3(0.95, 0.97, 1.0), smoothstep(0.25, 0.8, up));
        room = mix(room, vec3(0.38, 0.42, 0.50), smoothstep(0.10, 0.0, abs(up - 0.52)) * 0.75);
        room += pow(max(dot(R, LAMP), 0.0), 24.0) * 1.3;
        float f = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        float quilt = (1.0 - step(0.01, shine)) * sin(vL.x * 95.0) * sin(vL.y * 95.0);
        vec3 matte = col * light(normalize(N + quilt * 0.12), 1.0, 1.0, vec3(0.25)) * (0.80 + quilt * 0.02);
        // Enamel: the window as a soft band of light, and a bright rim.
        float gloss = smoothstep(0.12, 0.2, shine) * (1.0 - step(0.55, shine));
        matte += gloss * (0.26 * smoothstep(0.66, 0.78, up) * (1.0 - smoothstep(0.86, 0.97, up)) + f * 0.22);
        vec3 c = mix(matte + pow(max(dot(R, LAMP), 0.0), 40.0) * 0.35, col * room, clamp(shine - 0.1 + f * 0.25, 0.0, 1.0));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** The vacuum's clear nozzle: nearly nothing face on, bright at the edges. */
export function glassMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vN; varying vec3 vEye;
      void main() {
        vN = mat3(modelMatrix) * normal;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vEye = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      varying vec3 vN; varying vec3 vEye;
      ${LAMP}
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(vEye);
        float f = pow(1.0 - abs(dot(N, V)), 2.0);
        float s = pow(max(dot(reflect(-V, N), LAMP), 0.0), 40.0);
        gl_FragColor = vec4(vec3(0.80, 0.90, 0.95) + s, 0.16 + f * 0.55 + s * 0.7);
        #include <colorspace_fragment>
      }`,
  })
}

/** What sits in the pores: a soft plug that is pushed out, bends over, and lies down. */
export function plugMaterial() {
  return new ShaderMaterial({
    uniforms: { ...press, uRare: { value: PLUGS.flatMap((p) => [new Color(p.a), new Color(p.b)]) } },
    vertexShader: `
      uniform vec3 uRare[${PLUGS.length * 2}];
      varying vec4 vA; varying vec3 vB;
      attribute vec4 aPos;   // where, radius
      attribute vec4 aDir;   // out of the skin, which way it bends
      attribute vec4 aPlug;  // how far out, length, curl, kind (0 black, 1 white, 2 gold, 3 hard, 4 sore, 10+ rare)
      attribute float aLie;
      varying vec3 vN; varying vec3 vEye; varying vec4 vI; varying float vDepth;
      ${PRESS}
      void main() {
        float t = position.z;
        float r = aPos.w;
        float len = aPlug.y;
        vec3 n = aDir.xyz;
        vec3 a = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0)));
        vec3 b = cross(n, a);
        float c = cos(aDir.w), s = sin(aDir.w);
        vec3 side = a * c + b * s;
        vec3 over = b * c - a * s;
        vec3 axis = normalize(mix(n, side + n * 0.06, aLie));
        vec3 bend = normalize(mix(side, over, aLie));
        bend = normalize(bend - axis * dot(bend, axis));
        vec3 third = cross(axis, bend);
        float seed = fract(aDir.w * 7.13);
        float body = mix(0.62, 1.0, smoothstep(0.0, 0.55, t)) * (1.0 + 0.09 * sin(t * 11.0 + seed * 20.0));
        // No two are quite round.
        float px = position.x, py = position.y;
        float R = r * body * uv.x * (1.0 + 0.10 * (px * px - py * py) * sin(seed * 43.0) + 0.09 * px * (px * px - 3.0 * py * py) * cos(seed * 71.0));
        float along = aPlug.x - len * (1.0 - t) + uv.y * r * 0.75;
        float k = aPlug.z / len;
        float th = k * max(along, 0.0);
        vec3 mid = th > 0.001 ? bend * (1.0 - cos(th)) / k + axis * sin(th) / k : axis * along;
        vec3 ax = axis * cos(th) + bend * sin(th);
        vec3 be = bend * cos(th) - axis * sin(th);
        vec3 out_ = be * position.x + third * position.y;
        vec3 base = pressed(aPos.xyz) + n * r * 0.85 * aLie;
        vec3 p = base + mid + out_ * R;
        vN = normalize(out_ * max(uv.x, 0.05) + ax * uv.y);
        vEye = cameraPosition - p;
        vI = vec4(t + uv.y * 0.02, aPlug.w, seed, position.x);
        vDepth = along / max(r, 1e-4);
        int q = int(max(aPlug.w - 9.5, 0.0)) * 2;
        vA = vec4(uRare[q], step(9.5, aPlug.w));
        vB = uRare[q + 1];
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vN; varying vec3 vEye; varying vec4 vI; varying float vDepth; varying vec4 vA; varying vec3 vB;
      ${LIGHT}
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(vEye);
        float rough = sin(vI.x * 23.0 + vI.w * 5.0 + vI.z * 30.0) * sin(vI.w * 4.0 + vI.x * 9.0 + vI.z * 11.0);
        vec3 wax = mix(vec3(0.80, 0.68, 0.30), vec3(0.88, 0.80, 0.56), vI.z);
        vec3 tip = mix(vec3(0.030, 0.018, 0.014), vec3(0.92, 0.86, 0.70), step(0.5, vI.y) * step(vI.y, 1.5));
        // Hard ones have a grey crust, sore ones a dark red head.
        float hard = step(2.5, vI.y) * step(vI.y, 3.5);
        float sore = step(3.5, vI.y) * step(vI.y, 4.5);
        tip = mix(tip, vec3(0.36, 0.39, 0.43) * (1.0 + rough * 0.8), hard);
        tip = mix(tip, vec3(0.42, 0.045, 0.04), sore);
        float dark = smoothstep(0.74, 0.90, vI.x + rough * 0.03);
        vec3 col = mix(wax, tip, dark) * (1.0 + rough * 0.12);
        // Kind 2: the golden one.
        float gold = step(1.5, vI.y) * step(vI.y, 2.5);
        col = mix(col, vec3(1.0, 0.66, 0.14) * (0.95 + rough * 0.12), gold);
        // The rare ones: striped like sweets.
        col = mix(col, mix(vA.rgb, vB, smoothstep(-0.12, 0.12, sin(vI.x * 25.0 + vI.w * 1.6))), vA.a);
        gold = max(gold, vA.a * 0.6);
        N = normalize(N + rough * 0.07);
        float sky = clamp(0.45 + vDepth * 0.35, 0.35, 1.0);
        vec3 H = normalize(LAMP + V);
        float gloss = pow(max(dot(N, H), 0.0), 36.0) * mix(mix(0.32, 0.16, dark), 0.9, gold) + gold * 0.10;
        gl_FragColor = vec4(col * light(N, 1.0, sky, vec3(0.45, 0.35, 0.2)) + gloss, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** The pore itself: a sunk rim while it's full, an open hole after, closing as it heals. */
export function holeMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
    uniforms: { ...press, uFlush: { value: new Color() } },
    vertexShader: `
      attribute vec4 aPos;
      attribute vec4 aDir;
      attribute vec3 aHole; // open, strength, kind (1 sore, 2 hard, 3 a mole)
      varying vec2 vQ; varying vec3 vHole; varying vec2 vLight;
      ${LAMP}
      ${PRESS}
      void main() {
        vec3 n = aDir.xyz;
        vec3 a = normalize(abs(n.y) < 0.9 ? cross(vec3(0.0, 1.0, 0.0), n) : cross(vec3(1.0, 0.0, 0.0), n));
        vec3 b = cross(n, a);
        vQ = position.xy * 2.1;
        vHole = aHole;
        vLight = vec2(dot(LAMP, a), dot(LAMP, b));
        vec3 p = pressed(aPos.xyz) + n * 0.004 + (a * vQ.x + b * vQ.y) * aPos.w * mix(1.0, 0.82, aHole.x);
        if (aHole.y <= 0.0) p = vec3(1e5);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uFlush;
      varying vec2 vQ; varying vec3 vHole; varying vec2 vLight;
      void main() {
        float d = length(vQ);
        float turn = dot(vQ / max(d, 1e-3), normalize(vLight + 1e-4));
        // Full: a thin dark crevice round the plug, then skin that swells up round it: lit on the
        // lamp's side, in shade on the other, and a little red. Over the plug itself: nothing.
        float over = smoothstep(0.72, 0.98, d);
        float groove = smoothstep(1.34, 1.0, d) * over * 0.72;
        float swell = smoothstep(2.1, 1.35, d) * over;
        vec3 rim = mix(uFlush * vec3(0.80, 0.50, 0.46), uFlush * 1.15 + 0.05, smoothstep(-0.5, 0.7, turn));
        vec4 full = vec4(mix(rim, uFlush * 0.16, groove), max(groove, swell * (0.20 + 0.16 * abs(turn))));
        // Sore: a swollen red ring.
        float ring = smoothstep(2.1, 1.55, d) * smoothstep(0.95, 1.3, d);
        full = mix(full, vec4(mix(full.rgb, vec3(0.86, 0.10, 0.09) * (1.0 + turn * 0.3), smoothstep(1.0, 1.25, d)), max(groove, ring * 0.92)), step(0.5, vHole.z) * step(vHole.z, 1.5));
        // Hard: a dry, cracked crust.
        float crack = smoothstep(-0.75, -0.35, sin(atan(vQ.y, vQ.x) * 7.0 + d * 3.0));
        float crust = smoothstep(2.0, 1.7, d + crack * 0.12) * smoothstep(0.95, 1.1, d) * crack;
        full = mix(full, vec4(mix(full.rgb, vec3(0.62, 0.64, 0.66) * (1.0 + turn * 0.3), crust), max(groove, crust * 0.9)), step(1.5, vHole.z) * step(vHole.z, 2.5));
        // A mole: flat, brown, darker in the middle.
        full = mix(full, vec4(uFlush * vec3(0.44, 0.34, 0.30) * (0.8 + d * 0.2), smoothstep(1.15 + turn * 0.12, 0.45, d)), step(2.5, vHole.z));
        // Open: dark in the middle, the wall across from the lamp lit, a swollen lip round it.
        float wall = smoothstep(0.35, 1.0, d);
        vec3 deep = mix(vec3(0.030, 0.004, 0.006), uFlush * vec3(0.62, 0.17, 0.17) * (0.62 - turn * 0.55), wall);
        float inside = 1.0 - smoothstep(0.92, 1.06, d);
        float lip = smoothstep(1.7, 1.12, d) * (1.0 - inside);
        vec3 lipc = uFlush * vec3(1.0, 0.50, 0.48) * (1.0 + turn * 0.45);
        vec4 open = vec4(mix(lipc, deep, inside), max(inside, lip * 0.6));
        gl_FragColor = mix(full, open, vHole.x);
        gl_FragColor.a *= vHole.y;
        if (gl_FragColor.a < 0.01) discard;
        #include <colorspace_fragment>
      }`,
  })
}
