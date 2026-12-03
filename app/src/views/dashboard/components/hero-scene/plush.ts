import * as THREE from "three";
import type { WeatherPreset } from "./weatherConfig";

export const PLUSH_LIGHT = {
  uKeyDir: { value: new THREE.Vector3(-0.56, 0.9, 0.58).normalize() },
  uKeyColor: { value: new THREE.Color("#fff4de") },
  uKeyIntensity: { value: 2.75 },
  uFillDir: { value: new THREE.Vector3(0.45, 0.52, 0.95).normalize() },
  uFillColor: { value: new THREE.Color("#d6eef8") },
  uFillIntensity: { value: 1.02 },
  uSkyColor: { value: new THREE.Color("#e4f6fc") },
  uGroundColor: { value: new THREE.Color("#86c478") },
  uSkyIntensity: { value: 0.7 },
  uLeakColor: { value: new THREE.Color("#7e644c") },
  uLampPos: { value: new THREE.Vector3(0, 1.5, 0) },
  uLampColor: { value: new THREE.Color("#ffca6c") },
  uLampIntensity: { value: 0 },
  uTime: { value: 0 },
  uWindStrength: { value: 0.28 },
};

export function syncPlushLights(
  preset: WeatherPreset,
  lampWorldPos: THREE.Vector3,
  lampIntensity: number
) {
  PLUSH_LIGHT.uKeyDir.value.set(...preset.keyDir).normalize();
  PLUSH_LIGHT.uKeyColor.value.set(preset.keyColor);
  PLUSH_LIGHT.uKeyIntensity.value = preset.keyIntensity;
  PLUSH_LIGHT.uFillColor.value.set(preset.fillColor);
  PLUSH_LIGHT.uFillIntensity.value = preset.fillIntensity;
  PLUSH_LIGHT.uSkyColor.value.set(preset.skyLightColor);
  PLUSH_LIGHT.uGroundColor.value.set(preset.groundLightColor);
  PLUSH_LIGHT.uSkyIntensity.value = preset.skyLightIntensity;
  PLUSH_LIGHT.uLeakColor.value.set(preset.leakColor);
  PLUSH_LIGHT.uLampPos.value.copy(lampWorldPos);
  PLUSH_LIGHT.uLampIntensity.value = lampIntensity;
  PLUSH_LIGHT.uWindStrength.value = preset.windStrength;
}

const PLUSH_VERT = /* glsl */ `
uniform float uLayer;
uniform float uFurLength;
uniform float uDroop;
uniform float uTime;
uniform float uWobble;
uniform float uWindStrength;
uniform vec4 uFaceClear;
uniform float uFaceClearZ;
uniform float uTotoroBelly;

varying vec3 vBasePos;
varying vec3 vBaseNormal;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFaceMask;
varying float vBellyMask;

float faceClearFactor(vec3 p) {
  if (uFaceClear.z <= 0.001 || p.z <= uFaceClearZ) return 1.0;
  vec2 d = (p.xy - uFaceClear.xy) / uFaceClear.zw;
  float dist = length(d);
  return smoothstep(0.76, 1.18, dist);
}

float computeBellyMask(vec3 p) {
  if (uTotoroBelly < 0.5) return 0.0;
  vec2 bd = (p.xy - vec2(0.0, 0.58)) / vec2(0.49, 0.40);
  return smoothstep(1.04, 0.78, length(bd)) * smoothstep(0.08, 0.32, p.z);
}

void main() {
  vBasePos = position;
  vBaseNormal = normalize(normal);

  float faceFactor = faceClearFactor(position);
  vFaceMask = faceFactor;
  float bellyMask = computeBellyMask(position);
  vBellyMask = bellyMask;

  float layer2 = uLayer * uLayer;
  float windRipple = sin(uTime * (2.6 + uWindStrength * 4.5) + position.x * 4.8 + position.y * 4.0) * (0.004 + uWindStrength * 0.012);
  float shiver = sin(uTime * 3.4 + position.x * 5.2 + position.y * 4.4 + position.z * 4.8);
  float localLen = uFurLength * faceFactor * mix(1.0, 0.56, bellyMask);
  vec3 offset = vBaseNormal * (uLayer * localLen);
  offset.y -= uDroop * layer2 * faceFactor;
  offset.x += windRipple * layer2 * faceFactor;
  offset += vBaseNormal * (shiver * (0.003 + uWobble * 0.018) * layer2 * faceFactor);

  vec3 displaced = position + offset;
  vec4 wp = modelMatrix * vec4(displaced, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * vBaseNormal);

  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const PLUSH_SHARED_LIGHTING = /* glsl */ `
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform float uKeyIntensity;
uniform vec3 uFillDir;
uniform vec3 uFillColor;
uniform float uFillIntensity;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform float uSkyIntensity;
uniform vec3 uLeakColor;
uniform vec3 uLampPos;
uniform vec3 uLampColor;
uniform float uLampIntensity;

vec3 computePlushLighting(vec3 albedo, vec3 rimTint, vec3 N, vec3 worldPos, float layerFrac) {
  vec3 V = normalize(cameraPosition - worldPos);
  float ndl = dot(N, normalize(uKeyDir));
  float wrapKey = clamp((ndl + 0.52) / 1.52, 0.0, 1.0);
  vec3 keyLight = uKeyColor * (uKeyIntensity * 0.35) * mix(uLeakColor * 0.68, vec3(1.0), wrapKey);

  float ndf = clamp((dot(N, normalize(uFillDir)) + 0.42) / 1.42, 0.0, 1.0);
  vec3 fillLight = uFillColor * (uFillIntensity * 0.27) * ndf;

  float hemi = N.y * 0.5 + 0.5;
  vec3 skyLight = mix(uGroundColor, uSkyColor, hemi) * (uSkyIntensity * 0.55);

  vec3 toLamp = uLampPos - worldPos;
  float dist = length(toLamp);
  float att = 1.0 / (1.0 + 0.20 * dist + 0.06 * dist * dist);
  float ndLamp = clamp((dot(N, toLamp / max(dist, 0.001)) + 0.35) / 1.35, 0.0, 1.0);
  vec3 lampLight = uLampColor * (uLampIntensity * 0.55 * att * ndLamp);

  float rim = pow(1.0 - max(dot(N, V), 0.0), 1.95);
  float crownScatter = max(0.0, N.y) * 0.18 * layerFrac;
  vec3 rimGlow = rimTint * (rim * (0.30 + 0.92 * pow(layerFrac, 1.1)) + crownScatter) * (0.62 + uKeyIntensity * 0.15);

  return albedo * (keyLight + fillLight + skyLight + lampLight) + rimGlow;
}

float singleChevron(vec2 xy, vec2 c, float w, float h) {
  vec2 q = xy - c;
  float arch = h * (1.0 - clamp((q.x * q.x) / (w * w), 0.0, 1.0));
  float d = abs(q.y - arch);
  float xMask = smoothstep(w * 1.10, w * 0.78, abs(q.x));
  return smoothstep(0.032, 0.012, d) * xMask;
}

float totoroChevronMask(vec2 xy) {
  float m = 0.0;
  m = max(m, singleChevron(xy, vec2(-0.20, 0.73), 0.072, 0.046));
  m = max(m, singleChevron(xy, vec2( 0.00, 0.76), 0.074, 0.048));
  m = max(m, singleChevron(xy, vec2( 0.20, 0.73), 0.072, 0.046));
  m = max(m, singleChevron(xy, vec2(-0.28, 0.54), 0.065, 0.042));
  m = max(m, singleChevron(xy, vec2(-0.095, 0.56), 0.066, 0.042));
  m = max(m, singleChevron(xy, vec2( 0.095, 0.56), 0.066, 0.042));
  m = max(m, singleChevron(xy, vec2( 0.28, 0.54), 0.065, 0.042));
  return m;
}
`;

const BASE_FRAG = /* glsl */ `
uniform vec3 uRootColor;
uniform vec3 uBaseColor;
uniform vec3 uTipColor;
uniform vec3 uRimColor;
uniform float uTotoroBelly;

varying vec3 vBasePos;
varying vec3 vBaseNormal;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFaceMask;
varying float vBellyMask;

${PLUSH_SHARED_LIGHTING}

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

void main() {
  float weave = (hash31(floor(vBasePos * 40.0)) * 0.06 - 0.03) * smoothstep(0.15, 0.85, vFaceMask);
  vec3 baseCol = mix(uRootColor, uBaseColor, 0.76 + weave);
  baseCol = mix(baseCol, uTipColor, 0.12 * (1.0 - vFaceMask));

  if (uTotoroBelly > 0.5 && vBellyMask > 0.01) {
    vec3 creamBase = vec3(0.969, 0.945, 0.871);
    float chev = totoroChevronMask(vBasePos.xy);
    vec3 chevCol = vec3(0.32, 0.34, 0.37);
    vec3 bellyCol = mix(creamBase, chevCol, chev);
    baseCol = mix(baseCol, bellyCol, vBellyMask);
  }

  vec3 N = normalize(vWorldNormal);
  vec3 col = computePlushLighting(baseCol, uRimColor, N, vWorldPos, 0.0);
  gl_FragColor = vec4(col, 1.0);
}
`;

const SHELL_FRAG = /* glsl */ `
uniform float uLayer;
uniform float uDensity;
uniform vec3 uRootColor;
uniform vec3 uBaseColor;
uniform vec3 uTipColor;
uniform vec3 uRimColor;
uniform float uTotoroBelly;

varying vec3 vBasePos;
varying vec3 vBaseNormal;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFaceMask;
varying float vBellyMask;

${PLUSH_SHARED_LIGHTING}

vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

float smoothNoise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash33(i + vec3(0.0, 0.0, 0.0)).x;
  float n100 = hash33(i + vec3(1.0, 0.0, 0.0)).x;
  float n010 = hash33(i + vec3(0.0, 1.0, 0.0)).x;
  float n110 = hash33(i + vec3(1.0, 1.0, 0.0)).x;
  float n001 = hash33(i + vec3(0.0, 0.0, 1.0)).x;
  float n101 = hash33(i + vec3(1.0, 0.0, 1.0)).x;
  float n011 = hash33(i + vec3(0.0, 1.0, 1.0)).x;
  float n111 = hash33(i + vec3(1.0, 1.0, 1.0)).x;
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}

void main() {
  if (vFaceMask < 0.08) discard;

  vec3 Nloc = normalize(vBaseNormal);
  vec3 curl = vec3(
    sin(vBasePos.y * 4.7 + vBasePos.z * 3.9),
    cos(vBasePos.x * 4.5 + vBasePos.z * 4.1),
    sin(vBasePos.x * 4.2 - vBasePos.y * 4.6)
  ) * (uLayer * 0.058);
  vec3 combedPos = vBasePos + curl;
  float clump = smoothNoise3D(vBasePos * 7.8);

  vec3 p = combedPos * uDensity;
  vec3 pi = floor(p);
  vec3 pf = fract(p);
  vec3 oBase = step(vec3(0.5), pf) - 1.0;

  float bestDist = 10.0;
  float bestRand = 0.0;
  for (int k = 0; k < 8; k++) {
    vec3 off = oBase + vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1));
    vec3 cell = pi + off;
    vec3 h = hash33(cell);
    vec3 center = off + 0.16 + h * 0.68;
    vec3 delta = pf - center;
    vec3 tangentDelta = delta - Nloc * dot(delta, Nloc);
    float d = length(tangentDelta);
    if (d < bestDist) {
      bestDist = d;
      bestRand = h.x;
    }
  }

  float strandLen = mix(0.54, 1.04, bestRand) * mix(0.86, 1.06, clump) * smoothstep(0.08, 0.56, vFaceMask);
  float t = uLayer / max(strandLen, 0.001);
  if (t >= 1.0) discard;

  float radius = mix(0.78, 0.16, pow(t, 0.85));
  float softEdge = smoothstep(radius, radius * 0.22, bestDist);
  float alpha = softEdge * mix(0.88, 0.24, pow(t, 0.88)) * (1.0 - smoothstep(0.80, 1.0, t)) * smoothstep(0.08, 0.44, vFaceMask);
  if (alpha < 0.02) discard;

  vec3 strandCol = mix(uRootColor, uBaseColor, mix(0.86, 1.05, pow(uLayer, 0.62)));
  strandCol = mix(strandCol, uTipColor, smoothstep(0.40, 1.0, uLayer) * 0.70);
  if (uTotoroBelly > 0.5 && vBellyMask > 0.01) {
    vec3 creamStrand = mix(vec3(0.835, 0.784, 0.678), vec3(0.969, 0.945, 0.871), pow(uLayer, 0.55));
    creamStrand = mix(creamStrand, vec3(1.0, 0.992, 0.965), smoothstep(0.45, 1.0, uLayer) * 0.65);
    float chev = totoroChevronMask(vBasePos.xy);
    creamStrand = mix(creamStrand, vec3(0.32, 0.34, 0.37), chev);
    strandCol = mix(strandCol, creamStrand, vBellyMask);
  }
  strandCol *= mix(0.94, 1.05, bestRand);

  vec3 N = normalize(vWorldNormal);
  vec3 col = computePlushLighting(strandCol, mix(uRimColor, vec3(1.0, 0.98, 0.92), vBellyMask), N, vWorldPos, uLayer);
  gl_FragColor = vec4(col, alpha);
}
`;

export interface PlushMeshOptions {
  baseColor: string;
  rootColor: string;
  tipColor: string;
  rimColor?: string;
  shells?: number;
  furLength?: number;
  density?: number;
  droop?: number;
  faceClear?: [number, number, number, number];
  faceClearZ?: number;
  totoroBelly?: boolean;
  renderOrderBase?: number;
}

export interface FluffyPlushHandle {
  group: THREE.Group;
  wobbleUniform: { value: number };
}

export function createFluffyPlushMesh(
  geometry: THREE.BufferGeometry,
  opts: PlushMeshOptions
): FluffyPlushHandle {
  const group = new THREE.Group();
  const shells = opts.shells ?? 28;
  const furLength = opts.furLength ?? 0.19;
  const density = opts.density ?? 38.0;
  const droop = opts.droop ?? 0.026;
  const faceClear = new THREE.Vector4(...(opts.faceClear ?? [0, 0, 0, 0]));
  const faceClearZ = opts.faceClearZ ?? 99;
  const totoroBelly = opts.totoroBelly ? 1.0 : 0.0;
  const renderOrderBase = opts.renderOrderBase ?? 10;

  const baseCol = new THREE.Color(opts.baseColor);
  const rootCol = new THREE.Color(opts.rootColor);
  const tipCol = new THREE.Color(opts.tipColor);
  const rimCol = new THREE.Color(opts.rimColor ?? opts.tipColor);
  const wobbleUniform = { value: 0 };

  const sharedLightUniforms = {
    uKeyDir: PLUSH_LIGHT.uKeyDir,
    uKeyColor: PLUSH_LIGHT.uKeyColor,
    uKeyIntensity: PLUSH_LIGHT.uKeyIntensity,
    uFillDir: PLUSH_LIGHT.uFillDir,
    uFillColor: PLUSH_LIGHT.uFillColor,
    uFillIntensity: PLUSH_LIGHT.uFillIntensity,
    uSkyColor: PLUSH_LIGHT.uSkyColor,
    uGroundColor: PLUSH_LIGHT.uGroundColor,
    uSkyIntensity: PLUSH_LIGHT.uSkyIntensity,
    uLeakColor: PLUSH_LIGHT.uLeakColor,
    uLampPos: PLUSH_LIGHT.uLampPos,
    uLampColor: PLUSH_LIGHT.uLampColor,
    uLampIntensity: PLUSH_LIGHT.uLampIntensity,
    uTime: PLUSH_LIGHT.uTime,
    uWindStrength: PLUSH_LIGHT.uWindStrength,
    uFaceClear: { value: faceClear },
    uFaceClearZ: { value: faceClearZ },
    uTotoroBelly: { value: totoroBelly },
  };

  const baseMat = new THREE.ShaderMaterial({
    vertexShader: PLUSH_VERT,
    fragmentShader: BASE_FRAG,
    uniforms: {
      ...sharedLightUniforms,
      uLayer: { value: 0 },
      uFurLength: { value: 0 },
      uDroop: { value: 0 },
      uWobble: wobbleUniform,
      uRootColor: { value: rootCol },
      uBaseColor: { value: baseCol },
      uTipColor: { value: tipCol },
      uRimColor: { value: rimCol },
    },
  });
  const baseMesh = new THREE.Mesh(geometry, baseMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  baseMesh.renderOrder = 0;
  group.add(baseMesh);

  for (let i = 1; i <= shells; i++) {
    const layer = i / shells;
    const mat = new THREE.ShaderMaterial({
      vertexShader: PLUSH_VERT,
      fragmentShader: SHELL_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
      uniforms: {
        ...sharedLightUniforms,
        uLayer: { value: layer },
        uFurLength: { value: furLength },
        uDroop: { value: droop },
        uDensity: { value: density },
        uWobble: wobbleUniform,
        uRootColor: { value: rootCol },
        uBaseColor: { value: baseCol },
        uTipColor: { value: tipCol },
        uRimColor: { value: rimCol },
      },
    });
    const shellMesh = new THREE.Mesh(geometry, mat);
    shellMesh.castShadow = false;
    shellMesh.receiveShadow = false;
    shellMesh.renderOrder = renderOrderBase + i;
    group.add(shellMesh);
  }

  return { group, wobbleUniform };
}

/** 经典胖嘟嘟龙猫橡果团子身材（浑圆饱满下半身，自然收肩圆头顶） */
export function makeTotoroBodyGeo(
  radiusX: number,
  height: number,
  scaleZ = 0.86
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const segs = 36;
  const botY = 0.06;
  pts.push(new THREE.Vector2(0.001, botY));
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = t * Math.PI;
    const baseArc = Math.sin(angle);
    const bellyBulge = 1.0 + 0.12 * Math.sin(Math.pow(1 - t, 1.4) * Math.PI);
    const r = Math.max(0.001, baseArc * radiusX * bellyBulge);
    const y = botY + t * (height - botY);
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.scale(1, 1, scaleZ);
  geo.computeVertexNormals();
  return geo;
}

/** 龙猫尖尖毛绒兔状立耳 */
export function makePointedEarGeo(radius = 0.16, height = 0.62): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const segs = 22;
  pts.push(new THREE.Vector2(0.001, 0));
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const rootPinch = t < 0.18 ? THREE.MathUtils.lerp(0.65, 1.0, t / 0.18) : 1.0;
    const midSwell = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const r = Math.max(0.001, radius * rootPinch * Math.pow(midSwell, 0.72));
    const y = t * height;
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.0, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

/** 立体雕刻小叶片（龙猫头顶标志性绿叶） */
export function makeSculptedLeafMesh(color: string, veinColor: string, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(
    0.26 * scale,
    0.1 * scale,
    0.36 * scale,
    0.36 * scale,
    0.04 * scale,
    0.56 * scale
  );
  shape.bezierCurveTo(-0.28 * scale, 0.4 * scale, -0.24 * scale, 0.12 * scale, 0, 0);

  const leafGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.04 * scale,
    bevelEnabled: true,
    bevelThickness: 0.015 * scale,
    bevelSize: 0.015 * scale,
    bevelSegments: 2,
    curveSegments: 14,
  });
  leafGeo.center();
  const leafMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.54,
    metalness: 0.02,
  });
  const mesh = new THREE.Mesh(leafGeo, leafMat);
  mesh.castShadow = true;
  g.add(mesh);

  const veinGeo = new THREE.CylinderGeometry(0.012 * scale, 0.018 * scale, 0.34 * scale, 8);
  const veinMat = new THREE.MeshStandardMaterial({ color: veinColor, roughness: 0.5 });
  const vein = new THREE.Mesh(veinGeo, veinMat);
  vein.position.set(0, -0.02 * scale, 0.026 * scale);
  vein.rotation.z = -0.06;
  g.add(vein);
  return g;
}
