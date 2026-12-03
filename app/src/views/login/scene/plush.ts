import * as THREE from "three";
import type { TimePeriod } from "@/views/home/day-cycle";
import { MOODS } from "@/views/home/components/island-tour/moods";
import type { PaperLightsRig } from "@/views/home/components/island-tour/vendor/typed";

export const PLUSH_LIGHT = {
  uKeyDir: { value: new THREE.Vector3(-0.72, 0.92, 0.55).normalize() },
  uKeyColor: { value: new THREE.Color("#fff2d6") },
  uKeyIntensity: { value: 3.25 },
  uFillDir: { value: new THREE.Vector3(0.48, 0.54, 1.0).normalize() },
  uFillColor: { value: new THREE.Color("#d6f0fb") },
  uFillIntensity: { value: 1.05 },
  uSkyColor: { value: new THREE.Color("#e6f8ff") },
  uGroundColor: { value: new THREE.Color("#9ac284") },
  uSkyIntensity: { value: 0.52 },
  uLeakColor: { value: new THREE.Color("#926444") },
  uLampPos: { value: new THREE.Vector3(-3.3, 2.46, 1.9) },
  uLampColor: { value: new THREE.Color("#ffcf78") },
  uLampIntensity: { value: 0 },
  uTime: { value: 0 },
};

export function syncPlushLights(
  lights: PaperLightsRig,
  period: TimePeriod,
  lampWorldPos: THREE.Vector3,
  lampIntensity: number
) {
  const m = MOODS[period] || MOODS.afternoon;
  PLUSH_LIGHT.uKeyDir.value.set(...m.keyDir).normalize();
  PLUSH_LIGHT.uKeyColor.value.copy(lights.key.color);
  PLUSH_LIGHT.uKeyIntensity.value = m.keyIntensity;

  PLUSH_LIGHT.uFillDir.value.set(...m.fillDir).normalize();
  PLUSH_LIGHT.uFillColor.value.copy(lights.fill.color);
  PLUSH_LIGHT.uFillIntensity.value = m.fillIntensity;

  PLUSH_LIGHT.uSkyColor.value.copy(lights.sky.color);
  PLUSH_LIGHT.uGroundColor.value.copy(lights.sky.groundColor);
  PLUSH_LIGHT.uSkyIntensity.value = m.skyIntensity;

  PLUSH_LIGHT.uLeakColor.value.set(m.leak);
  PLUSH_LIGHT.uLampPos.value.copy(lampWorldPos);
  PLUSH_LIGHT.uLampIntensity.value = lampIntensity;
}

const PLUSH_VERT = /* glsl */ `
uniform float uLayer;
uniform float uFurLength;
uniform float uDroop;
uniform float uTime;
uniform float uWobble;
uniform vec4 uFaceClear;
uniform float uFaceClearZ;

varying vec3 vBasePos;
varying vec3 vBaseNormal;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFaceMask;

float faceClearFactor(vec3 p) {
  if (uFaceClear.z <= 0.001 || p.z <= uFaceClearZ) return 1.0;
  vec2 d = (p.xy - uFaceClear.xy) / uFaceClear.zw;
  float dist = length(d);
  return mix(0.12, 1.0, smoothstep(0.55, 1.38, dist));
}

void main() {
  vBasePos = position;
  vBaseNormal = normalize(normal);

  float faceFactor = faceClearFactor(position);
  vFaceMask = faceFactor;

  float layer2 = uLayer * uLayer;
  float shiver = sin(uTime * 3.2 + position.x * 5.0 + position.y * 4.2 + position.z * 4.6);
  float localLen = uFurLength * faceFactor;
  vec3 offset = vBaseNormal * (uLayer * localLen);
  offset.y -= uDroop * layer2 * faceFactor;
  offset += vBaseNormal * (shiver * (0.003 + uWobble * 0.014) * layer2 * faceFactor);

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
  float wrapKey = clamp((ndl + 0.50) / 1.50, 0.0, 1.0);
  vec3 keyLight = uKeyColor * (uKeyIntensity * 0.34) * mix(uLeakColor * 0.68, vec3(1.0), wrapKey);

  float ndf = clamp((dot(N, normalize(uFillDir)) + 0.40) / 1.40, 0.0, 1.0);
  vec3 fillLight = uFillColor * (uFillIntensity * 0.25) * ndf;

  float hemi = N.y * 0.5 + 0.5;
  vec3 skyLight = mix(uGroundColor, uSkyColor, hemi) * (uSkyIntensity * 0.54);

  vec3 toLamp = uLampPos - worldPos;
  float dist = length(toLamp);
  float att = 1.0 / (1.0 + 0.14 * dist + 0.045 * dist * dist);
  float ndLamp = clamp((dot(N, toLamp / max(dist, 0.001)) + 0.3) / 1.3, 0.0, 1.0);
  vec3 lampLight = uLampColor * (uLampIntensity * 0.25 * att * ndLamp);

  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.0);
  float crownScatter = max(0.0, N.y) * 0.16 * layerFrac;
  vec3 rimGlow = rimTint * (rim * (0.28 + 0.88 * pow(layerFrac, 1.12)) + crownScatter) * (0.58 + uKeyIntensity * 0.15);

  return albedo * (keyLight + fillLight + skyLight + lampLight) + rimGlow;
}
`;

const BASE_FRAG = /* glsl */ `
uniform vec3 uRootColor;
uniform vec3 uBaseColor;
uniform vec3 uRimColor;

varying vec3 vBasePos;
varying vec3 vBaseNormal;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFaceMask;

${PLUSH_SHARED_LIGHTING}

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

void main() {
  float weave = hash31(floor(vBasePos * 38.0)) * 0.06 - 0.03;
  vec3 baseCol = mix(uRootColor, uBaseColor, 0.72 + weave);
  float faceAO = mix(0.95, 1.0, smoothstep(0.12, 0.95, vFaceMask));
  baseCol *= faceAO;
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

varying vec3 vBasePos;
varying vec3 vBaseNormal;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFaceMask;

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
  if (vFaceMask < 0.20) discard;

  vec3 Nloc = normalize(vBaseNormal);
  vec3 curl = vec3(
    sin(vBasePos.y * 4.7 + vBasePos.z * 3.9),
    cos(vBasePos.x * 4.5 + vBasePos.z * 4.1),
    sin(vBasePos.x * 4.2 - vBasePos.y * 4.6)
  ) * (uLayer * 0.055);
  vec3 combedPos = vBasePos + curl;
  float clump = smoothNoise3D(vBasePos * 7.5);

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

  float strandLen = mix(0.50, 1.02, bestRand) * mix(0.84, 1.06, clump) * smoothstep(0.18, 0.72, vFaceMask);
  float t = uLayer / max(strandLen, 0.001);
  if (t >= 1.0) discard;

  float radius = mix(0.76, 0.16, pow(t, 0.85));
  float softEdge = smoothstep(radius, radius * 0.22, bestDist);
  float alpha = softEdge * mix(0.86, 0.22, pow(t, 0.90)) * (1.0 - smoothstep(0.80, 1.0, t));
  if (alpha < 0.02) discard;

  vec3 strandCol = mix(uRootColor, uBaseColor, mix(0.84, 1.06, pow(uLayer, 0.65)));
  strandCol = mix(strandCol, uTipColor, smoothstep(0.42, 1.0, uLayer) * 0.68);
  strandCol *= mix(0.93, 1.05, bestRand);

  vec3 N = normalize(vWorldNormal);
  vec3 col = computePlushLighting(strandCol, uRimColor, N, vWorldPos, uLayer);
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
  const shells = opts.shells ?? 24;
  const furLength = opts.furLength ?? 0.135;
  const density = opts.density ?? 46.0;
  const droop = opts.droop ?? 0.024;
  const faceClear = new THREE.Vector4(...(opts.faceClear ?? [0, 0, 0, 0]));
  const faceClearZ = opts.faceClearZ ?? 99;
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
    uFaceClear: { value: faceClear },
    uFaceClearZ: { value: faceClearZ },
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

/** Q 版软萌宽穹顶体型（橙怪） */
export function makePlushDomeGeo(
  radiusX: number,
  height: number,
  scaleZ = 0.86
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const segs = 22;
  pts.push(new THREE.Vector2(0, 0));
  pts.push(new THREE.Vector2(radiusX * 0.72, 0.01));
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = t * Math.PI * 0.5;
    const bulge = Math.sin(t * Math.PI) * 0.08 * radiusX;
    const r = Math.cos(angle) * radiusX + bulge * (1 - t * 0.65);
    const y = Math.pow(Math.sin(angle), 0.88) * height;
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  pts.push(new THREE.Vector2(0, height));
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(1, 1, scaleZ);
  geo.computeVertexNormals();
  return geo;
}

/** Q 版饱满胶囊豆豆体型（紫怪 / 黄怪） */
export function makePlushCapsuleGeo(
  radiusX: number,
  height: number,
  chubbyBelly = 0.08,
  scaleZ = 0.86
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const botBevel = radiusX * 0.28;
  const topDome = radiusX * 0.96;
  const bodyH = Math.max(0.2, height - botBevel - topDome);

  pts.push(new THREE.Vector2(0, 0));
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const a = -Math.PI * 0.5 + t * (Math.PI * 0.5);
    const r = radiusX * 0.72 + Math.cos(a) * radiusX * 0.28;
    const y = botBevel + Math.sin(a) * botBevel;
    pts.push(new THREE.Vector2(r, Math.max(0, y)));
  }
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    const r = radiusX * (1 + Math.sin(t * Math.PI) * chubbyBelly);
    const y = botBevel + t * bodyH;
    pts.push(new THREE.Vector2(r, y));
  }
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    const a = t * Math.PI * 0.5;
    const r = Math.max(0.001, Math.cos(a) * radiusX);
    const y = botBevel + bodyH + Math.sin(a) * topDome;
    pts.push(new THREE.Vector2(r, y));
  }
  pts.push(new THREE.Vector2(0, height));
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(1, 1, scaleZ);
  geo.computeVertexNormals();
  return geo;
}

/** Q 版软萌圆角抱枕方体（黑怪） */
export function makePlushPillowBoxGeo(
  w: number,
  h: number,
  d: number,
  round = 0.24
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 16, 20, 12);
  const pos = geo.attributes.position;
  const hx = w / 2 - round;
  const hy = h / 2 - round;
  const hz = d / 2 - round;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / (w / 2);
    const ny = v.y / (h / 2);
    const nz = v.z / (d / 2);
    const puff = 1 + 0.08 * (1 - nx * nx * 0.45 - ny * ny * 0.35 - nz * nz * 0.45);

    const cx = THREE.MathUtils.clamp(v.x, -hx, hx);
    const cy = THREE.MathUtils.clamp(v.y, -hy, hy);
    const cz = THREE.MathUtils.clamp(v.z, -hz, hz);
    const dir = new THREE.Vector3(v.x - cx, v.y - cy, v.z - cz);
    if (dir.lengthSq() > 1e-6) {
      dir.normalize().multiplyScalar(round);
      v.set(cx + dir.x, cy + dir.y, cz + dir.z);
    }
    v.x *= puff;
    v.z *= puff;
    v.y += h / 2;
    if (v.y < 0.04) v.y = 0;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 立体软萌不织布叶片（带微弧拱与厚圆倒角） */
export function makeSculptedLeafMesh(
  scale: number,
  colorLight: string,
  colorDark: string
): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.55, 0);
  s.bezierCurveTo(-0.22, 0.38, 0.28, 0.42, 0.62, 0.04);
  s.bezierCurveTo(0.28, -0.3, -0.22, -0.28, -0.55, 0);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.038,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.translate(0, 0, -0.04);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const arch = -0.14 * x * x;
    pos.setXYZ(i, x, y + arch, z + Math.sin((x + 0.55) * 2.2) * 0.04);
  }
  geo.computeVertexNormals();

  const leafMat = new THREE.MeshLambertMaterial({ color: colorLight });
  const leafMesh = new THREE.Mesh(geo, leafMat);
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;
  leafMesh.rotation.x = Math.PI * 0.36;

  const stemGeo = new THREE.CylinderGeometry(0.035, 0.048, 0.24, 10);
  const stemMat = new THREE.MeshLambertMaterial({ color: colorDark });
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.position.set(-0.52, -0.08, 0);
  stem.rotation.z = 0.45;
  stem.castShadow = true;

  g.add(leafMesh, stem);
  g.scale.setScalar(scale);
  return g;
}
