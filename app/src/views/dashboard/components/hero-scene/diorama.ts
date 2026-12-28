import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createIslandTerrain } from "./islandTerrain";
import {
  createIslandLandmarks,
  type ActionLandmark,
  type IslandLandmarksHandle,
} from "./landmarks";
import { createMarqueeRing, type MarqueeRingHandle } from "./marqueeRing";
import { createTotoroMascot, type MascotHandle } from "./mascot";
import { syncPlushLights } from "./plush";
import { createSkyClock, type SkyClockHandle } from "./skyClock";
import type { WeatherPreset } from "./weatherConfig";
import { createIslandWildlife } from "./wildlife";

export interface HeroProfilePayload {
  nickname: string;
  avatarSrc: string;
  greeting: string;
  weatherSummary: string;
  weatherBadgeText?: string;
}

export interface DioramaHandle {
  group: THREE.Group;
  mascot: MascotHandle;
  skyClock: SkyClockHandle;
  marqueeRing: MarqueeRingHandle;
  landmarks: IslandLandmarksHandle;
  clickableActions: ActionLandmark[];
  setProfile: (profile: HeroProfilePayload) => void;
  applyWeather: (preset: WeatherPreset) => void;
  triggerLightning: () => void;
  startTotoroFishing: () => void;
  triggerWildlifeShowcase: () => void;
  update: (
    dt: number,
    elapsed: number,
    preset: WeatherPreset,
    onPatrolSpeech?: (line: string) => void
  ) => void;
  dispose: () => void;
}

function makeSoftSnowSprite(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.45, "rgba(240,250,255,0.85)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeBokehSprite(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, "rgba(255,252,210,1)");
  g.addColorStop(0.35, "rgba(255,222,108,0.8)");
  g.addColorStop(1, "rgba(255,200,70,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createSingleIslandDiorama(scene: THREE.Scene, modelBaseUrl: string): DioramaHandle {
  let disposed = false;
  const group = new THREE.Group();
  scene.add(group);

  // ==========================================
  // 1. Lights & Atmospheric Fog
  // ==========================================
  const hemiLight = new THREE.HemisphereLight("#e4f6fc", "#86c478", 0.7);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight("#fff4de", 2.75);
  keyLight.position.set(-10, 16, 11);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 36;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight("#d6eef8", 1.02);
  fillLight.position.set(10, 9, 13);
  scene.add(fillLight);

  const fog = new THREE.FogExp2("#e1f3f8", 0.0065);
  scene.fog = fog;

  // ==========================================
  // 2. High-Craft 3-Stop Atmospheric Sky Dome + Sun + Moon + Stars + Rainbow
  // ==========================================
  const skyUniforms = {
    uZenith: { value: new THREE.Color("#45a4d6") },
    uMid: { value: new THREE.Color("#89cde8") },
    uHorizon: { value: new THREE.Color("#e8f6fb") },
    uSunDir: { value: new THREE.Vector3(-0.5, 0.45, -0.74).normalize() },
    uSunColor: { value: new THREE.Color("#ffe999") },
    uSunStrength: { value: 0.55 },
    uTime: { value: 0 },
    uFlash: { value: 0 },
  };

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(72, 36, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunStrength;
        uniform float uTime;
        uniform float uFlash;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          float y = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, y));
          col = mix(col, uZenith, smoothstep(0.24, 0.85, y));

          // Soft Mie atmospheric scatter around sun/moon
          float sunDot = max(dot(vDir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 7.0) * (0.34 * uSunStrength);

          // Delicate painted high cirrus wisps
          if (y > 0.04) {
            vec2 cuv = vDir.xz / (y + 0.25) * 1.4 + vec2(uTime * 0.015, 0.0);
            float wisp = noise2(cuv * 2.2) * 0.65 + noise2(cuv * 4.5) * 0.35;
            float wMask = smoothstep(0.58, 0.86, wisp) * smoothstep(0.04, 0.26, y) * (1.0 - smoothstep(0.55, 0.9, y));
            col = mix(col, mix(uHorizon, vec3(1.0), 0.5), wMask * 0.22);
          }

          col += vec3(0.76, 0.85, 1.0) * uFlash;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(skyDome);

  // Sun + Aura
  const sunGroup = new THREE.Group();
  sunGroup.position.set(-13.5, 9.2, -20);
  const sunMat = new THREE.MeshBasicMaterial({ color: "#ffe999", fog: false });
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(1.35, 22, 16), sunMat);
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 22, 16),
    new THREE.MeshBasicMaterial({
      color: "#fff6bf",
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      fog: false,
    })
  );
  sunGroup.add(sunDisc, sunHalo);
  scene.add(sunGroup);

  // Moon + Aura
  const moonGroup = new THREE.Group();
  moonGroup.position.set(12.2, 8.8, -19.5);
  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 22, 16),
    new THREE.MeshBasicMaterial({ color: "#fff4c9", fog: false })
  );
  const moonHalo = new THREE.Mesh(
    new THREE.SphereGeometry(1.85, 22, 16),
    new THREE.MeshBasicMaterial({
      color: "#9ebeff",
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      fog: false,
    })
  );
  moonGroup.add(moonDisc, moonHalo);
  moonGroup.visible = false;
  scene.add(moonGroup);

  // Twinkling Stars
  const starCount = 240;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = 0.25 + Math.random() * 1.15;
    const R = 52;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * R;
    starPos[i * 3 + 1] = Math.sin(phi) * R * 0.65;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * R;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: "#fff8db",
    size: 0.28,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  scene.add(new THREE.Points(starGeo, starMat));

  // Wide Spectral Rainbow Arch framing the island backdrop
  const rainbowUniforms = { uOpacity: { value: 0 } };
  const rainbowMesh = new THREE.Mesh(
    new THREE.RingGeometry(8.5, 11.4, 72, 1, 0, Math.PI),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: rainbowUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUvPos;
        void main() {
          vUvPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec2 vUvPos;
        void main() {
          float r = length(vUvPos);
          float t = clamp((r - 8.5) / 2.9, 0.0, 1.0);
          float angleFade = smoothstep(0.0, 1.4, vUvPos.y);
          vec3 c0 = vec3(0.58, 0.48, 0.96);
          vec3 c1 = vec3(0.32, 0.78, 0.96);
          vec3 c2 = vec3(0.45, 0.88, 0.62);
          vec3 c3 = vec3(0.99, 0.86, 0.42);
          vec3 c4 = vec3(0.98, 0.56, 0.56);
          vec3 col = mix(c0, c1, smoothstep(0.0, 0.25, t));
          col = mix(col, c2, smoothstep(0.25, 0.5, t));
          col = mix(col, c3, smoothstep(0.5, 0.75, t));
          col = mix(col, c4, smoothstep(0.75, 1.0, t));
          float bandMask = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.86, 1.0, t));
          float alpha = uOpacity * 0.58 * bandMask * angleFade;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
  );
  rainbowMesh.position.set(0, -0.5, -14.5);
  rainbowMesh.visible = false;
  scene.add(rainbowMesh);

  // ==========================================
  // 3. High-Craft Custom GLSL Stylized Crystal Ocean
  // ==========================================
  const oceanUniforms = {
    uTime: { value: 0 },
    uShallow: { value: new THREE.Color("#4ad8d4") },
    uDeep: { value: new THREE.Color("#1e85a1") },
    uFoam: { value: new THREE.Color("#f2feff") },
    uSkyHorizon: { value: new THREE.Color("#e8f6fb") },
    uSunDir: { value: new THREE.Vector3(-0.56, 0.9, 0.58).normalize() },
    uSunColor: { value: new THREE.Color("#fff4de") },
    uRain: { value: 0 },
  };

  const oceanGeo = new THREE.CircleGeometry(68, 96);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w = sin(wp.x * 0.55 + uTime * 1.55) * 0.045 + cos(wp.z * 0.65 - uTime * 1.25) * 0.04;
        wp.y += w;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uRain;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 xz = vWorldPos.xz;

        // Organic slightly irregular elliptical island coast SDF
        float ang = atan(xz.y, xz.x);
        float coastWobble = 1.0 + 0.04 * sin(ang * 3.0 + 0.7) + 0.025 * cos(ang * 5.0 - 1.1);
        float normDist = length(vec2(xz.x / (6.95 * coastWobble), xz.y / (5.38 * coastWobble)));
        float shoreDist = normDist - 1.0;

        // Depth water palette gradient
        float deepFactor = smoothstep(0.0, 0.55, shoreDist);
        vec3 col = mix(uShallow, uDeep, deepFactor);

        // Sparkling surface wave caustics
        float n1 = noise2(xz * 0.85 + vec2(uTime * 0.35, -uTime * 0.22));
        float n2 = noise2(xz * 1.95 - vec2(uTime * 0.28, uTime * 0.42));
        float wavePattern = n1 * 0.6 + n2 * 0.4;
        col += mix(vec3(0.0), uShallow * 0.22, smoothstep(0.55, 0.86, wavePattern) * (1.0 - deepFactor * 0.6));

        // Animated double shoreline surf foam hugging beach coast
        float surfWave = sin(shoreDist * 42.0 - uTime * 2.6 + wavePattern * 4.5);
        float innerFoam = smoothstep(0.09, 0.0, abs(shoreDist - 0.025)) * smoothstep(-0.2, 0.7, surfWave);
        float coastHug = smoothstep(0.045, 0.0, max(shoreDist, 0.0));
        float foamMask = clamp(max(coastHug * 0.85, innerFoam * 0.72), 0.0, 1.0);
        col = mix(col, uFoam, foamMask);

        // Perturbed normal for specular sun/moon wave sparkles + Fresnel sky reflection
        float nx = (n1 - 0.5) * 0.24 + (n2 - 0.5) * 0.14;
        float nz = (n2 - 0.5) * 0.24 - (n1 - 0.5) * 0.14;
        vec3 N = normalize(vec3(nx, 1.0, nz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(normalize(uSunDir) + V);
        float spec = pow(max(dot(N, H), 0.0), 86.0);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);

        col = mix(col, uSkyHorizon, clamp(fresnel * 0.48, 0.0, 0.55));
        col += uSunColor * (spec * 0.62);

        // Animated raindrop ripple rings across water surface
        if (uRain > 0.02) {
          vec2 cellUv = xz * 1.45;
          vec2 cid = floor(cellUv);
          vec2 cf = fract(cellUv) - 0.5;
          float rnd = hash21(cid);
          float tCycle = fract(uTime * 1.15 + rnd * 5.0);
          float rDist = abs(length(cf) - tCycle * 0.42);
          float ripple = smoothstep(0.045, 0.0, rDist) * (1.0 - tCycle) * uRain;
          col = mix(col, uFoam, clamp(ripple * 0.65, 0.0, 0.65));
        }

        // Seamless radial horizon fade into sky fog
        float distCam = length(xz);
        float horizonFade = smoothstep(26.0, 62.0, distCam);
        col = mix(col, uSkyHorizon, horizonFade);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -0.02;
  scene.add(oceanMesh);

  // ==========================================
  // 4. Sculpted Tiered Work-Island Terrain Base
  // ==========================================
  const terrain = createIslandTerrain();
  group.add(terrain.group);

  // ==========================================
  // 5. Sub-Modules: Sky Clock, 3D Marquee Ring, Landmarks & Totoro Mascot
  // ==========================================
  const skyClock = createSkyClock();
  scene.add(skyClock.group);

  const marqueeRing = createMarqueeRing();
  group.add(marqueeRing.group);

  const landmarks = createIslandLandmarks();
  group.add(landmarks.group);

  const mascot = createTotoroMascot(modelBaseUrl);
  mascot.root.scale.setScalar(0.56);
  group.add(mascot.root);

  // ==========================================
  // 6. Totoro Random Loop Patrol & Live Drawn Route Trail
  // ==========================================
  interface PatrolPoint {
    pos: THREE.Vector3;
    inspectQuote?: string;
    lookAngle?: number;
  }

  const candidateWaypoints: PatrolPoint[] = [
    { pos: new THREE.Vector3(-1.35, 0.59, 1.15), inspectQuote: "树屋那边今天也绿油油的呢～" },
    { pos: new THREE.Vector3(-1.95, 0.59, 0.15), inspectQuote: "岛主广告牌今日在线营业中！" },
    { pos: new THREE.Vector3(-1.45, 0.59, -1.15) },
    { pos: new THREE.Vector3(-0.35, 0.59, -1.75), inspectQuote: "星轨传送门发出清脆微光啦～" },
    { pos: new THREE.Vector3(1.15, 0.59, -1.45), inspectQuote: "奶油手账书屋正飘出面包香呢～" },
    { pos: new THREE.Vector3(1.95, 0.59, -0.35) },
    { pos: new THREE.Vector3(1.85, 0.59, 0.95), inspectQuote: "糖果任务亭挂满彩纸条啦！" },
    { pos: new THREE.Vector3(0.65, 0.59, 2.05) },
    { pos: new THREE.Vector3(-0.75, 0.59, 2.15), inspectQuote: "海岸边的浪花好治愈呀～" },
    { pos: new THREE.Vector3(0.1, 0.59, 0.25) },
  ];

  // InstancedMesh of crisp luminous stepping/paw dots drawing Totoro's live patrol loop
  const trailCount = 72;
  const trailDotGeo = new THREE.CircleGeometry(0.155, 14);
  trailDotGeo.rotateX(-Math.PI / 2);
  const trailDotMat = new THREE.MeshBasicMaterial({
    color: "#ffffff",
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const trailMesh = new THREE.InstancedMesh(trailDotGeo, trailDotMat, trailCount);
  trailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(trailMesh);

  let patrolCurve!: THREE.CatmullRomCurve3;
  let patrolStopAngles: { u: number; point: PatrolPoint }[] = [];
  let patrolU = 0;
  let pauseTimer = 0;
  let lastPausedIdx = -1;
  let lapCounter = 0;
  const trailPoints: THREE.Vector3[] = Array.from({ length: trailCount }, () => new THREE.Vector3());
  const tmpPatrolPos = new THREE.Vector3();
  const tmpPatrolTan = new THREE.Vector3();
  const tmpFishTarget = new THREE.Vector3();
  const tmpLinePt = new THREE.Vector3();

  function buildNewPatrolLoop() {
    // Pick 6 distinct waypoints around the island sorted clockwise + small jitter
    const pool = [...candidateWaypoints];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const chosen = pool
      .slice(0, 6)
      .sort((a, b) => Math.atan2(a.pos.z, a.pos.x) - Math.atan2(b.pos.z, b.pos.x));
    const curvePts = chosen.map(
      (c) =>
        new THREE.Vector3(
          c.pos.x + (Math.random() - 0.5) * 0.28,
          0.59,
          c.pos.z + (Math.random() - 0.5) * 0.28
        )
    );
    patrolCurve = new THREE.CatmullRomCurve3(curvePts, true, "catmullrom", 0.55);
    for (let i = 0; i < trailCount; i++) {
      patrolCurve.getPointAt(i / trailCount, trailPoints[i]);
    }
    patrolStopAngles = chosen.map((pt, idx) => ({ u: idx / chosen.length, point: pt }));
    lastPausedIdx = -1;
    lapCounter++;
  }
  buildNewPatrolLoop();
  // Start mascot nicely in front-right meadow on first load
  patrolU = 0.72;
  mascot.root.position.copy(patrolCurve.getPointAt(patrolU));

  const trailDummy = new THREE.Object3D();
  const cAhead = new THREE.Color("#93ded2");
  const cGlow = new THREE.Color("#ffd046");
  const cGlowNight = new THREE.Color("#52ffec");
  const cTemp = new THREE.Color();

  // ==========================================
  // 7. Outer Volumetric Clouds + 12 Weather Particles
  // ==========================================
  const cloudsGroup = new THREE.Group();
  scene.add(cloudsGroup);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: "#fbfdff",
    roughness: 0.85,
    transparent: true,
    opacity: 0.94,
  });
  interface CloudItem {
    g: THREE.Group;
    baseY: number;
    speed: number;
    s: number;
  }
  const clouds: CloudItem[] = [];
  const cloudPuffGeo = new THREE.SphereGeometry(0.75, 16, 14);
  for (let i = 0; i < 8; i++) {
    const cg = new THREE.Group();
    for (const [px, py, pz, r] of [
      [0, 0.1, 0, 1.0],
      [-0.75, -0.05, 0.08, 0.78],
      [0.75, -0.04, -0.06, 0.82],
      [0.18, 0.35, 0.04, 0.72],
    ]) {
      const m = new THREE.Mesh(cloudPuffGeo, cloudMat);
      m.position.set(px, py, pz);
      m.scale.setScalar(r);
      cg.add(m);
    }
    const baseY = 5.4 + (i % 3) * 0.9;
    cg.position.set(-16 + i * 4.6, baseY, -8.5 - (i % 3) * 2.5);
    const s = 0.95 + (i % 3) * 0.25;
    cg.scale.setScalar(s);
    cloudsGroup.add(cg);
    clouds.push({ g: cg, baseY, speed: 0.25 + (i % 4) * 0.1, s });
  }

  // Rain streaks
  const rainCount = 190;
  const rainMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.012, 0.016, 0.65, 5),
    new THREE.MeshBasicMaterial({
      color: "#c5ecff",
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
    rainCount
  );
  rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rainMesh.visible = false;
  scene.add(rainMesh);
  const rainDrops = Array.from({ length: rainCount }, () => ({
    x: (Math.random() - 0.5) * 18,
    y: Math.random() * 10,
    z: (Math.random() - 0.5) * 14,
    speed: 13 + Math.random() * 6,
  }));

  // Soft Feathered Snowflakes (Points with canvas sprite)
  const snowCount = 180;
  const snowPos = new Float32Array(snowCount * 3);
  const snowMeta = Array.from({ length: snowCount }, (_, i) => {
    const x = (Math.random() - 0.5) * 18;
    const y = Math.random() * 10;
    const z = (Math.random() - 0.5) * 14;
    snowPos[i * 3] = x;
    snowPos[i * 3 + 1] = y;
    snowPos[i * 3 + 2] = z;
    return { phase: Math.random() * Math.PI * 2, speed: 1.4 + Math.random() * 1.0 };
  });
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      map: makeSoftSnowSprite(),
      color: "#ffffff",
      size: 0.34,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  );
  snowPoints.visible = false;
  scene.add(snowPoints);

  // Sakura petals
  const sakuraCount = 110;
  const sakuraMesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.095, 5),
    new THREE.MeshBasicMaterial({
      color: "#ff9fc1",
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    }),
    sakuraCount
  );
  sakuraMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sakuraMesh.visible = false;
  scene.add(sakuraMesh);
  const sakuraPetals = Array.from({ length: sakuraCount }, () => ({
    x: (Math.random() - 0.5) * 18,
    y: Math.random() * 9.5,
    z: (Math.random() - 0.5) * 13,
    rot: Math.random() * Math.PI * 2,
    speed: 1.1 + Math.random() * 0.9,
  }));

  // Wind streaks
  const windCount = 22;
  const windGeo = new THREE.CylinderGeometry(0.015, 0.015, 2.4, 6);
  windGeo.rotateZ(Math.PI / 2);
  const windMat = new THREE.MeshBasicMaterial({
    color: "#ecfcff",
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const windMesh = new THREE.InstancedMesh(windGeo, windMat, windCount);
  windMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  windMesh.visible = false;
  scene.add(windMesh);
  const windStreaks = Array.from({ length: windCount }, () => ({
    x: (Math.random() - 0.5) * 18,
    y: 1.2 + Math.random() * 5.2,
    z: (Math.random() - 0.5) * 11,
    speed: 10 + Math.random() * 7,
    scale: 0.65 + Math.random() * 0.85,
  }));

  // Haze mist rings
  const hazeMat = new THREE.MeshBasicMaterial({
    color: "#efe8dc",
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hazeRibbons: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const hm = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.28, 20), hazeMat);
    hm.scale.set(2.2, 1, 0.5);
    hm.position.set(-6 + i * 3.0, 0.9 + (i % 2) * 0.6, -2.5 + (i % 3) * 2.0);
    scene.add(hm);
    hazeRibbons.push(hm);
  }

  // Night Fireflies (Glowing Bokeh Points)
  const fireflyCount = 46;
  const fireflyPos = new Float32Array(fireflyCount * 3);
  const fireflies = Array.from({ length: fireflyCount }, (_, i) => {
    const bx = (Math.random() - 0.5) * 12;
    const by = 0.8 + Math.random() * 3.0;
    const bz = (Math.random() - 0.5) * 8;
    fireflyPos[i * 3] = bx;
    fireflyPos[i * 3 + 1] = by;
    fireflyPos[i * 3 + 2] = bz;
    return { bx, by, bz, phase: Math.random() * Math.PI * 2 };
  });
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute("position", new THREE.BufferAttribute(fireflyPos, 3));
  const fireflyMat = new THREE.PointsMaterial({
    map: makeBokehSprite(),
    color: "#ffe47a",
    size: 0.42,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflyPoints = new THREE.Points(fireflyGeo, fireflyMat);
  fireflyPoints.visible = false;
  scene.add(fireflyPoints);

  // Branching Procedural Lightning (main trunk + side branch)
  const lightningMat = new THREE.LineBasicMaterial({
    color: "#e8f3ff",
    transparent: true,
    opacity: 0,
  });
  const trunkPts = Array.from({ length: 8 }, () => new THREE.Vector3());
  const branchPts = Array.from({ length: 5 }, () => new THREE.Vector3());
  const lightningTrunk = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(trunkPts),
    lightningMat
  );
  const lightningBranch = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(branchPts),
    lightningMat
  );
  lightningTrunk.visible = false;
  lightningBranch.visible = false;
  scene.add(lightningTrunk, lightningBranch);

  const dummy = new THREE.Object3D();
  let lightningTimer = 2.6;
  let lightningFlash = 0;

  function fireLightningNow() {
    const sx = (Math.random() - 0.5) * 8;
    const sz = -6.5 + Math.random() * 5.0;
    const trunkAttr = lightningTrunk.geometry.attributes.position as THREE.BufferAttribute;
    let bStartX = sx;
    let bStartY = 9.2;
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const x = sx + (i === 0 ? 0 : (Math.random() - 0.5) * 1.4);
      const y = 9.2 - t * 8.6;
      trunkAttr.setXYZ(i, x, y, sz);
      if (i === 3) {
        bStartX = x;
        bStartY = y;
      }
    }
    trunkAttr.needsUpdate = true;

    const branchAttr = lightningBranch.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      branchAttr.setXYZ(
        i,
        bStartX + t * 1.4 + (Math.random() - 0.5) * 0.5,
        bStartY - t * 3.1,
        sz + 0.3
      );
    }
    branchAttr.needsUpdate = true;

    lightningFlash = 1.0;
    lightningTrunk.visible = true;
    lightningBranch.visible = true;
    skyClock.flashLightning();
    lightningTimer = 3.2 + Math.random() * 3.6;
  }

  // ==========================================
  // 8. Living Ocean Wildlife + Sky Birds (with roof perches!)
  // ==========================================
  const perchSpots = [
    new THREE.Vector3(3.35, 2.55, -1.65), // Cream Cottage roof ridge
    new THREE.Vector3(-3.65, 2.75, 1.55), // Ghibli Treehouse ridge
    new THREE.Vector3(-3.15, 2.74, -1.75), // Avatar Billboard crest
    new THREE.Vector3(3.6, 2.98, 1.45), // Candy Gazebo finial
    new THREE.Vector3(-5.15, 1.12, 3.85), // Pier dock lantern hat
  ];
  const wildlife = createIslandWildlife(scene, perchSpots, modelBaseUrl);

  // ==========================================
  // 9. Totoro Fishing World-Space Rig (Line, Bobber, Water Ripple, Leaping Fish)
  // ==========================================
  const linePts = Array.from({ length: 6 }, () => new THREE.Vector3());
  const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
  const fishingLine = new THREE.Line(
    lineGeo,
    new THREE.LineBasicMaterial({ color: "#effcff", transparent: true, opacity: 0.85 })
  );
  fishingLine.visible = false;
  scene.add(fishingLine);

  const bobberGroup = new THREE.Group();
  const bobTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: "#ff5a4f", roughness: 0.3 })
  );
  const bobBot = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.35 })
  );
  const bobberRippleMat = new THREE.MeshBasicMaterial({
    color: "#ffffff",
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bobberRipple = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.22, 20), bobberRippleMat);
  bobberRipple.rotation.x = -Math.PI / 2;
  bobberRipple.position.y = -0.01;
  bobberGroup.add(bobTop, bobBot, bobberRipple);
  bobberGroup.visible = false;
  scene.add(bobberGroup);

  const fishGroup = new THREE.Group();
  let fishMixer: THREE.AnimationMixer | null = null;
  fishGroup.visible = false;
  scene.add(fishGroup);

  new GLTFLoader().load(`${modelBaseUrl}koi.glb`, (gltf) => {
    if (disposed) {
      gltf.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : mesh.material
            ? [mesh.material]
            : [];
        for (const m of mats) m.dispose();
      });
      return;
    }
    const kScene = gltf.scene;
    kScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(kScene);
    const sz = new THREE.Vector3();
    const ctr = new THREE.Vector3();
    box.getSize(sz);
    box.getCenter(ctr);
    const sc = 0.56 / Math.max(sz.x, sz.y, sz.z, 0.001);
    kScene.scale.multiplyScalar(sc);
    kScene.position.set(-ctr.x * sc, -ctr.y * sc, -ctr.z * sc);
    kScene.rotation.y = Math.PI / 2;
    kScene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.castShadow = true;
    });
    fishGroup.add(kScene);
    if (gltf.animations.length > 0) {
      fishMixer = new THREE.AnimationMixer(kScene);
      const clip =
        gltf.animations.find((a) => a.name.includes("Out_Of_Water")) ?? gltf.animations[0];
      fishMixer.clipAction(clip).play();
    }
  });

  interface FishingSpot {
    stand: THREE.Vector3;
    bobber: THREE.Vector3;
    label: string;
  }
  const fishingSpots: FishingSpot[] = [
    {
      stand: new THREE.Vector3(-5.55, 0.38, 4.02),
      bobber: new THREE.Vector3(-7.35, 0.04, 5.65),
      label: "西南木栈桥头",
    },
    {
      stand: new THREE.Vector3(2.35, 0.59, 3.15),
      bobber: new THREE.Vector3(4.15, 0.04, 5.75),
      label: "东南海湾草坡",
    },
  ];

  type TotoroActionMode =
    | "patrol"
    | "walk_to_fish"
    | "cast"
    | "wait"
    | "bite"
    | "reel"
    | "walk_back";
  let totoroMode: TotoroActionMode = "patrol";
  let modeTimer = 0;
  let activeSpot: FishingSpot = fishingSpots[0];
  const walkFromPos = new THREE.Vector3();
  const rodTipPos = new THREE.Vector3();
  const fishStartPos = new THREE.Vector3();
  let autoFishTriggerCooldown = 26;

  function triggerTotoroFishing(onSpeech?: (line: string) => void, preferPier = false) {
    if (totoroMode !== "patrol") return;
    activeSpot = preferPier
      ? fishingSpots[0]
      : fishingSpots[Math.floor(Math.random() * fishingSpots.length)];
    walkFromPos.copy(mascot.root.position);
    const dist = walkFromPos.distanceTo(activeSpot.stand);
    modeTimer = Math.max(1.2, dist / 2.2);
    totoroMode = "walk_to_fish";
    onSpeech?.(`🎣 龙猫拿着钓竿去${activeSpot.label}钓鱼啦～`);
  }

  return {
    group,
    mascot,
    skyClock,
    marqueeRing,
    landmarks,
    clickableActions: landmarks.actions,
    setProfile(profile) {
      marqueeRing.setContent({
        greeting: profile.greeting,
        nickname: profile.nickname,
        weatherSummary: profile.weatherSummary,
      });
      landmarks.setProfile({
        nickname: profile.nickname,
        avatarSrc: profile.avatarSrc,
        weatherBadgeText: profile.weatherBadgeText,
      });
    },
    triggerLightning() {
      fireLightningNow();
    },
    startTotoroFishing() {
      triggerTotoroFishing(undefined, true);
    },
    triggerWildlifeShowcase() {
      wildlife.triggerShowcase();
    },
    applyWeather(preset) {
      skyUniforms.uZenith.value.set(preset.skyZenith);
      skyUniforms.uMid.value.set(preset.skyMid);
      skyUniforms.uHorizon.value.set(preset.skyHorizon);
      skyUniforms.uSunColor.value.set(preset.sunColor);
      skyUniforms.uSunStrength.value = preset.sunVisible ? 1.0 : preset.moonVisible ? 0.45 : 0.15;

      oceanUniforms.uShallow.value.set(preset.seaShallow);
      oceanUniforms.uDeep.value.set(preset.seaDeep);
      oceanUniforms.uFoam.value.set(preset.seaFoam);
      oceanUniforms.uSkyHorizon.value.set(preset.skyHorizon);
      oceanUniforms.uSunDir.value.set(...preset.keyDir).normalize();
      oceanUniforms.uSunColor.value.set(preset.keyColor);
      oceanUniforms.uRain.value = preset.rainIntensity;

      fog.color.set(preset.fogColor);
      fog.density = preset.fogDensity;

      keyLight.color.set(preset.keyColor);
      keyLight.intensity = preset.keyIntensity;
      keyLight.position.set(preset.keyDir[0] * 18, preset.keyDir[1] * 18, preset.keyDir[2] * 18);
      fillLight.color.set(preset.fillColor);
      fillLight.intensity = preset.fillIntensity;
      hemiLight.color.set(preset.skyLightColor);
      hemiLight.groundColor.set(preset.groundLightColor);
      hemiLight.intensity = preset.skyLightIntensity;

      sunGroup.visible = preset.sunVisible;
      sunMat.color.set(preset.sunColor);
      moonGroup.visible = preset.moonVisible;
      starMat.opacity = preset.starOpacity;

      rainbowMesh.visible = preset.rainbowOpacity > 0.01;
      rainbowUniforms.uOpacity.value = preset.rainbowOpacity;

      cloudMat.color.set(preset.cloudColor);
      cloudMat.opacity = preset.cloudOpacity;
      clouds.forEach((c, idx) => {
        c.g.visible = idx < preset.cloudCount;
      });

      terrain.applyWeather(preset);
      skyClock.applyWeather(preset);
      marqueeRing.applyWeather(preset);
      landmarks.applyWeather(preset);
      mascot.setWeatherLook(
        preset.mascotProp,
        preset.mascotMood,
        preset.windStrength,
        preset.lanternIntensity
      );
    },
    update(dt, elapsed, preset, onPatrolSpeech) {
      skyUniforms.uTime.value = elapsed;
      oceanUniforms.uTime.value = elapsed;

      terrain.update(dt, elapsed, preset);

      // Clouds drift
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        if (!c.g.visible) continue;
        c.g.position.x += dt * c.speed * (0.4 + preset.windStrength * 1.6);
        if (c.g.position.x > 20) c.g.position.x = -20;
        c.g.position.y = c.baseY + Math.sin(elapsed * 0.8 + i) * 0.1;
      }

      sunGroup.position.y = 9.2 + Math.sin(elapsed * 0.6) * 0.14;
      moonGroup.position.y = 8.8 + Math.sin(elapsed * 0.55) * 0.12;

      // Totoro Patrol vs Random Multi-Phase Fishing State Machine + Live Drawn Dotted Route
      if (totoroMode === "patrol") {
        autoFishTriggerCooldown -= dt;
        if (autoFishTriggerCooldown <= 0) {
          autoFishTriggerCooldown = 28 + Math.random() * 14;
          triggerTotoroFishing(onPatrolSpeech);
        }
      }

      if (totoroMode === "patrol") {
        mascot.setFishingState("none", 0);
        fishingLine.visible = false;
        bobberGroup.visible = false;
        fishGroup.visible = false;

        if (pauseTimer > 0) {
          pauseTimer -= dt;
          patrolCurve.getPointAt(patrolU, tmpPatrolPos);
          patrolCurve.getTangentAt(patrolU, tmpPatrolTan);
          mascot.root.position.copy(tmpPatrolPos);
          mascot.setLocomotion(0, Math.atan2(tmpPatrolTan.x, tmpPatrolTan.z), true);
        } else {
          const prevU = patrolU;
          patrolU = (patrolU + dt * 0.036) % 1;
          if (patrolU < prevU) {
            buildNewPatrolLoop();
          }
          patrolCurve.getPointAt(patrolU, tmpPatrolPos);
          patrolCurve.getTangentAt(patrolU, tmpPatrolTan);
          mascot.root.position.copy(tmpPatrolPos);
          mascot.setLocomotion(1.0, Math.atan2(tmpPatrolTan.x, tmpPatrolTan.z), false);

          for (let i = 0; i < patrolStopAngles.length; i++) {
            if (i !== lastPausedIdx && Math.abs(patrolU - patrolStopAngles[i].u) < 0.012) {
              lastPausedIdx = i;
              if ((i + lapCounter) % 2 === 0) {
                pauseTimer = 2.3;
                const quote =
                  patrolStopAngles[i].point.inspectQuote ??
                  preset.patrolQuotes[Math.floor(Math.random() * preset.patrolQuotes.length)];
                onPatrolSpeech?.(quote);
              }
              break;
            }
          }
        }
      } else if (totoroMode === "walk_to_fish") {
        const total = Math.max(1.2, walkFromPos.distanceTo(activeSpot.stand) / 2.2);
        modeTimer -= dt;
        const p = THREE.MathUtils.clamp(1 - modeTimer / total, 0, 1);
        mascot.root.position.lerpVectors(walkFromPos, activeSpot.stand, p);
        const yaw = Math.atan2(
          activeSpot.stand.x - walkFromPos.x,
          activeSpot.stand.z - walkFromPos.z
        );
        mascot.setLocomotion(1.0, yaw, false);
        mascot.setFishingState("none", 0);
        if (modeTimer <= 0) {
          totoroMode = "cast";
          modeTimer = 0.9;
        }
      } else if (totoroMode === "cast") {
        const yaw = Math.atan2(
          activeSpot.bobber.x - activeSpot.stand.x,
          activeSpot.bobber.z - activeSpot.stand.z
        );
        modeTimer -= dt;
        const p = THREE.MathUtils.clamp(1 - modeTimer / 0.9, 0, 1);
        mascot.root.position.copy(activeSpot.stand);
        mascot.setLocomotion(0, yaw, false);
        mascot.setFishingState("casting", p);
        mascot.getRodTipWorldPos(rodTipPos);
        bobberGroup.visible = true;
        bobberGroup.position.lerpVectors(rodTipPos, activeSpot.bobber, p);
        bobberGroup.position.y += Math.sin(p * Math.PI) * 1.15;
        fishingLine.visible = true;
        if (modeTimer <= 0) {
          totoroMode = "wait";
          modeTimer = 3.8;
          onPatrolSpeech?.("🎣 抛竿入水！静静等鱼儿上钩哦～");
        }
      } else if (totoroMode === "wait") {
        const yaw = Math.atan2(
          activeSpot.bobber.x - activeSpot.stand.x,
          activeSpot.bobber.z - activeSpot.stand.z
        );
        modeTimer -= dt;
        mascot.setLocomotion(0, yaw, false);
        mascot.setFishingState("waiting", 1 - modeTimer / 3.8);
        bobberGroup.visible = true;
        bobberGroup.position.set(
          activeSpot.bobber.x,
          0.04 + Math.sin(elapsed * 2.6) * 0.025,
          activeSpot.bobber.z
        );
        bobberRipple.scale.setScalar(0.8 + ((elapsed * 0.7) % 1) * 1.2);
        bobberRippleMat.opacity = (1 - ((elapsed * 0.7) % 1)) * 0.35;
        fishingLine.visible = true;
        if (modeTimer <= 0) {
          totoroMode = "bite";
          modeTimer = 1.4;
          onPatrolSpeech?.("❗ 有动静啦！！浮漂沉下去啰！");
        }
      } else if (totoroMode === "bite") {
        const yaw = Math.atan2(
          activeSpot.bobber.x - activeSpot.stand.x,
          activeSpot.bobber.z - activeSpot.stand.z
        );
        modeTimer -= dt;
        mascot.setLocomotion(0, yaw, false);
        mascot.setFishingState("biting", 1 - modeTimer / 1.4);
        bobberGroup.visible = true;
        bobberGroup.position.set(
          activeSpot.bobber.x + Math.sin(elapsed * 24) * 0.06,
          0.02 - Math.abs(Math.sin(elapsed * 18)) * 0.1,
          activeSpot.bobber.z
        );
        bobberRipple.scale.setScalar(1.0 + ((elapsed * 2.2) % 1) * 2.4);
        bobberRippleMat.opacity = (1 - ((elapsed * 2.2) % 1)) * 0.7;
        fishingLine.visible = true;
        if (modeTimer <= 0) {
          totoroMode = "reel";
          modeTimer = 2.2;
          fishStartPos.copy(activeSpot.bobber);
          onPatrolSpeech?.("🐟 耶！！钓到一条金闪闪的小海鱼！呼噜噜～");
        }
      } else if (totoroMode === "reel") {
        const yaw = Math.atan2(
          activeSpot.bobber.x - activeSpot.stand.x,
          activeSpot.bobber.z - activeSpot.stand.z
        );
        modeTimer -= dt;
        const p = THREE.MathUtils.clamp(1 - modeTimer / 2.2, 0, 1);
        mascot.setLocomotion(0, yaw, false);
        mascot.setFishingState("reeling", p);
        bobberGroup.visible = false;
        fishingLine.visible = p < 0.7;

        fishGroup.visible = true;
        tmpFishTarget.copy(mascot.root.position);
        tmpFishTarget.y += 0.85;
        fishGroup.position.lerpVectors(fishStartPos, tmpFishTarget, Math.min(1, p * 1.15));
        fishGroup.position.y += Math.sin(p * Math.PI) * 1.45;
        fishGroup.rotation.set(p * 6.5, yaw, Math.sin(elapsed * 14) * 0.4);
        if (modeTimer <= 0) {
          fishGroup.visible = false;
          fishingLine.visible = false;
          mascot.setFishingState("none", 0);
          walkFromPos.copy(mascot.root.position);
          patrolCurve.getPointAt(patrolU, tmpPatrolPos);
          modeTimer = Math.max(1.0, walkFromPos.distanceTo(tmpPatrolPos) / 1.85);
          totoroMode = "walk_back";
        }
      } else if (totoroMode === "walk_back") {
        patrolCurve.getPointAt(patrolU, tmpPatrolPos);
        const total = Math.max(0.8, walkFromPos.distanceTo(tmpPatrolPos) / 1.85);
        modeTimer -= dt;
        const p = THREE.MathUtils.clamp(1 - modeTimer / total, 0, 1);
        mascot.root.position.lerpVectors(walkFromPos, tmpPatrolPos, p);
        const yaw = Math.atan2(tmpPatrolPos.x - walkFromPos.x, tmpPatrolPos.z - walkFromPos.z);
        mascot.setLocomotion(1.0, yaw, false);
        if (modeTimer <= 0) {
          totoroMode = "patrol";
        }
      }

      // Sync curved fishing line geometry in-place without allocating new BufferAttributes
      if (fishingLine.visible) {
        mascot.getRodTipWorldPos(rodTipPos);
        const endPos = bobberGroup.visible ? bobberGroup.position : fishGroup.position;
        const sag = totoroMode === "wait" ? 0.14 : 0.04;
        const posAttr = fishingLine.geometry.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k <= 5; k++) {
          const t = k / 5;
          tmpLinePt.lerpVectors(rodTipPos, endPos, t);
          tmpLinePt.y -= Math.sin(t * Math.PI) * sag;
          posAttr.setXYZ(k, tmpLinePt.x, tmpLinePt.y, tmpLinePt.z);
        }
        posAttr.needsUpdate = true;
      }

      // Draw dotted patrol route along cached curve points (zero per-frame Vector3 allocations)
      const activeGlowCol = preset.isNight ? cGlowNight : cGlow;
      for (let i = 0; i < trailCount; i++) {
        const uDot = i / trailCount;
        const pt = trailPoints[i];
        // How far behind Totoro is this dot? (0 = right under Totoro, 0.35 = trail tail)
        let behindDist = patrolU - uDot;
        if (behindDist < 0) behindDist += 1;
        const isLit = behindDist < 0.34;
        const fade = isLit ? 1.0 - behindDist / 0.34 : 0.25;
        trailDummy.position.set(pt.x, 0.605, pt.z);
        trailDummy.scale.setScalar(isLit ? 0.65 + fade * 0.55 : 0.52);
        trailDummy.updateMatrix();
        trailMesh.setMatrixAt(i, trailDummy.matrix);
        cTemp.copy(cAhead).lerp(activeGlowCol, isLit ? Math.pow(fade, 0.6) : 0);
        trailMesh.setColorAt(i, cTemp);
      }
      trailMesh.instanceMatrix.needsUpdate = true;
      if (trailMesh.instanceColor) trailMesh.instanceColor.needsUpdate = true;

      // Rain
      const showRain = preset.rainIntensity > 0.02;
      rainMesh.visible = showRain;
      if (showRain) {
        const activeDrops = Math.floor(rainCount * preset.rainIntensity);
        const slant = 0.14 + preset.windStrength * 0.28;
        for (let i = 0; i < rainCount; i++) {
          if (i >= activeDrops) {
            dummy.scale.setScalar(0);
          } else {
            const d = rainDrops[i];
            d.y -= dt * d.speed;
            d.x += dt * slant * d.speed * 0.35;
            if (d.y < 0.1) {
              d.y = 9.5 + Math.random() * 2;
              d.x = (Math.random() - 0.5) * 18;
            }
            dummy.position.set(d.x, d.y, d.z);
            dummy.rotation.set(0, 0, -slant);
            dummy.scale.set(1, 0.8 + preset.rainIntensity * 0.5, 1);
          }
          dummy.updateMatrix();
          rainMesh.setMatrixAt(i, dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }

      // Lightning
      if (preset.lightningEnabled) {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          fireLightningNow();
        }
      }
      if (lightningFlash > 0.005) {
        lightningFlash = Math.max(0, lightningFlash - dt * 3.8);
        skyUniforms.uFlash.value = lightningFlash * 0.85;
        lightningMat.opacity = lightningFlash;
        keyLight.intensity = preset.keyIntensity + lightningFlash * 4.5;
        if (lightningFlash <= 0.02) {
          lightningTrunk.visible = false;
          lightningBranch.visible = false;
        }
      } else {
        skyUniforms.uFlash.value = 0;
        keyLight.intensity = preset.keyIntensity;
      }

      // Soft Snowflakes
      const showSnow = preset.snowIntensity > 0.02;
      snowPoints.visible = showSnow;
      if (showSnow) {
        const attr = snowGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          let x = attr.getX(i);
          let y = attr.getY(i);
          const m = snowMeta[i];
          y -= dt * m.speed;
          x += (Math.sin(elapsed * 1.6 + m.phase) * 0.4 + preset.windStrength * 0.7) * dt;
          if (y < 0.2) {
            y = 9.5 + Math.random() * 2;
            x = (Math.random() - 0.5) * 18;
          }
          attr.setXY(i, x, y);
        }
        attr.needsUpdate = true;
      }

      // Sakura
      const showSakura = preset.sakuraIntensity > 0.02;
      sakuraMesh.visible = showSakura;
      if (showSakura) {
        for (let i = 0; i < sakuraCount; i++) {
          const p = sakuraPetals[i];
          p.y -= dt * p.speed;
          p.x += (0.85 + Math.sin(elapsed * 2 + i) * 0.45 + preset.windStrength * 1.2) * dt;
          p.rot += dt * 2.4;
          if (p.y < 0.2 || p.x > 10.5) {
            p.y = 8.8 + Math.random() * 2;
            p.x = -10 + Math.random() * 18;
          }
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.rot * 0.7, p.rot, p.rot * 0.5);
          dummy.scale.set(1.2, 0.85, 1);
          dummy.updateMatrix();
          sakuraMesh.setMatrixAt(i, dummy.matrix);
        }
        sakuraMesh.instanceMatrix.needsUpdate = true;
      }

      // Wind streaks
      const showWind = preset.windStrength > 0.48;
      windMesh.visible = showWind;
      if (showWind) {
        windMat.opacity = (preset.windStrength - 0.4) * 0.55;
        for (let i = 0; i < windCount; i++) {
          const w = windStreaks[i];
          w.x += dt * w.speed * preset.windStrength;
          if (w.x > 11) w.x = -11;
          dummy.position.set(w.x, w.y + Math.sin(elapsed * 3 + i) * 0.14, w.z);
          dummy.rotation.set(0, 0, Math.sin(elapsed * 2 + i) * 0.04);
          dummy.scale.set(w.scale, 1, 1);
          dummy.updateMatrix();
          windMesh.setMatrixAt(i, dummy.matrix);
        }
        windMesh.instanceMatrix.needsUpdate = true;
      }

      // Haze mist
      hazeMat.opacity = preset.hazeOpacity * 0.25;
      if (preset.hazeOpacity > 0.02) {
        hazeRibbons.forEach((hr, idx) => {
          hr.position.x = -6 + idx * 3.0 + Math.sin(elapsed * 0.35 + idx) * 1.2;
        });
      }

      // Fireflies Bokeh
      const showFireflies = preset.firefliesOpacity > 0.02;
      fireflyPoints.visible = showFireflies;
      if (showFireflies) {
        fireflyMat.opacity = (0.55 + Math.sin(elapsed * 3.8) * 0.32) * preset.firefliesOpacity;
        const attr = fireflyGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < fireflyCount; i++) {
          const f = fireflies[i];
          attr.setXYZ(
            i,
            f.bx + Math.sin(elapsed * 1.1 + f.phase) * 0.7,
            f.by + Math.cos(elapsed * 1.4 + f.phase * 1.3) * 0.4,
            f.bz + Math.sin(elapsed * 0.9 + f.phase * 0.7) * 0.55
          );
        }
        attr.needsUpdate = true;
      }

      // Tick all sub-modules & ocean/sky wildlife
      if (fishMixer && fishGroup.visible) fishMixer.update(dt * 1.4);
      wildlife.update(dt, elapsed);
      skyClock.update(dt, elapsed, preset);
      marqueeRing.update(dt, elapsed);
      landmarks.update(dt, elapsed, preset);
      mascot.update(dt, elapsed);
      syncPlushLights(preset, mascot.lanternLightPos, mascot.lanternIntensity());
    },
    dispose() {
      disposed = true;
      landmarks.dispose();
      mascot.dispose();
      wildlife.dispose();
      if (fishMixer) {
        fishMixer.stopAllAction();
        fishMixer.uncacheRoot(fishMixer.getRoot());
        fishMixer = null;
      }
    },
  };
}
