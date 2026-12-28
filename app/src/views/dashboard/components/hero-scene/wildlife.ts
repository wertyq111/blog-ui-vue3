import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

export interface WildlifeHandle {
  update: (dt: number, elapsed: number) => void;
  triggerShowcase: () => void;
  dispose: () => void;
}

interface SplashDrop {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

interface SplashRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
  active: boolean;
}

function normalizeGlbInstance(
  template: GLTF,
  targetMaxDim: number,
  rotY = 0,
  tintHex?: string,
  emissiveTintHex?: string
): { model: THREE.Group; mixer: THREE.AnimationMixer; action: THREE.AnimationAction | null } {
  const cloned = cloneSkinned(template.scene) as THREE.Group;
  cloned.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(cloned);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const s = targetMaxDim / maxDim;

  const wrapper = new THREE.Group();
  const inner = new THREE.Group();
  cloned.scale.multiplyScalar(s);
  cloned.position.set(-center.x * s, -center.y * s, -center.z * s);
  inner.add(cloned);
  inner.rotation.y = rotY;
  wrapper.add(inner);

  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (tintHex || emissiveTintHex) {
      const cloneMat = (m: THREE.Material) => {
        const cm = m.clone() as THREE.MeshStandardMaterial;
        if (tintHex && cm.color) cm.color.set(tintHex);
        if (emissiveTintHex && cm.emissive) {
          cm.emissive.set(emissiveTintHex);
          cm.emissiveIntensity = 0.08;
        }
        return cm;
      };
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(cloneMat)
        : cloneMat(mesh.material);
    }
  });

  const mixer = new THREE.AnimationMixer(cloned);
  let action: THREE.AnimationAction | null = null;
  if (template.animations.length > 0) {
    action = mixer.clipAction(template.animations[0]);
    action.play();
  }

  return { model: wrapper, mixer, action };
}

export function createIslandWildlife(
  scene: THREE.Scene,
  perchSpots: THREE.Vector3[],
  modelBaseUrl: string
): WildlifeHandle {
  let disposed = false;
  const root = new THREE.Group();
  root.name = "island-wildlife";
  scene.add(root);

  // ==========================================
  // 1. Pre-allocated Ocean Splash Foam Rings & Droplet Spray Pool (zero runtime Material allocs)
  // ==========================================
  const RING_POOL_SIZE = 8;
  const DROP_POOL_SIZE = 36;
  const dropGeo = new THREE.SphereGeometry(0.065, 8, 6);
  const ringGeo = new THREE.RingGeometry(0.24, 0.38, 22);
  ringGeo.rotateX(-Math.PI / 2);

  const rings: SplashRing[] = [];
  for (let i = 0; i < RING_POOL_SIZE; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    rings.push({ mesh, mat, life: 0, maxLife: 1.05, maxScale: 3.0, active: false });
  }

  const drops: SplashDrop[] = [];
  for (let i = 0; i < DROP_POOL_SIZE; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: "#effaff",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(dropGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    drops.push({ mesh, mat, vel: new THREE.Vector3(), life: 0, maxLife: 0.75, active: false });
  }

  let ringCursor = 0;
  let dropCursor = 0;

  function spawnSplash(x: number, z: number, scale = 1.0) {
    let ring = rings.find((r) => !r.active);
    if (!ring) ring = rings[ringCursor++ % RING_POOL_SIZE];
    ring.active = true;
    ring.life = 0;
    ring.maxLife = 1.05;
    ring.maxScale = 3.0 * scale;
    ring.mesh.position.set(x, 0.04, z);
    ring.mesh.scale.setScalar(0.5 * scale);
    ring.mat.opacity = 0.68;
    ring.mesh.visible = true;

    const count = Math.min(12, Math.round(8 * scale));
    for (let i = 0; i < count; i++) {
      let drop = drops.find((d) => !d.active);
      if (!drop) drop = drops[dropCursor++ % DROP_POOL_SIZE];
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = (1.1 + Math.random() * 1.4) * Math.sqrt(scale);
      drop.active = true;
      drop.life = 0;
      drop.maxLife = 0.68 + Math.random() * 0.25;
      drop.mesh.position.set(x + Math.cos(a) * 0.15 * scale, 0.08, z + Math.sin(a) * 0.15 * scale);
      drop.mesh.scale.setScalar((0.6 + Math.random() * 0.7) * Math.min(1.4, scale));
      drop.vel.set(
        Math.cos(a) * spd,
        (2.4 + Math.random() * 1.8) * Math.sqrt(scale),
        Math.sin(a) * spd
      );
      drop.mat.opacity = 0.85;
      drop.mesh.visible = true;
    }
  }

  // ==========================================
  // 2. Actor Pools (Populated seamlessly from verified local .glb assets)
  // ==========================================
  const allMixers: THREE.AnimationMixer[] = [];

  // A. Persistent Single Blue Whale
  const whalePivot = new THREE.Group();
  root.add(whalePivot);
  let whaleMixer: THREE.AnimationMixer | null = null;

  const spoutGroup = new THREE.Group();
  spoutGroup.position.set(0, 0.55, 0.72);
  const spoutMat = new THREE.MeshBasicMaterial({
    color: "#effaff",
    transparent: true,
    opacity: 0.72,
  });
  for (const s of [-1, 1]) {
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 8), spoutMat);
    jet.position.set(s * 0.14, 0.45, 0);
    jet.rotation.z = s * -0.22;
    jet.rotation.x = Math.PI;
    spoutGroup.add(jet);
  }
  spoutGroup.visible = false;
  whalePivot.add(spoutGroup);

  let whaleTheta = 0.75;
  let whaleBreachT = -1;
  let whaleCooldown = 2.6;
  let whaleExitSplashed = false;
  let whaleEntrySplashed = false;
  const whalePos = new THREE.Vector3();
  const whaleNextPos = new THREE.Vector3();

  function triggerWhaleBreach() {
    if (whaleBreachT >= 0) return;
    whaleBreachT = 0;
    whaleExitSplashed = false;
    whaleEntrySplashed = false;
  }

  // B. 3 Dolphins Pod
  const dolphinPool = Array.from({ length: 3 }, () => {
    const g = new THREE.Group();
    g.visible = false;
    root.add(g);
    return {
      group: g,
      mixer: null as THREE.AnimationMixer | null,
      active: false,
      t: 0,
      baseTheta: 0,
      radScale: 1,
      leaps: 2,
      lastJumpIdx: -1,
    };
  });
  let dolphinCooldown = 3.6;

  function triggerDolphinPod(forceCount?: number) {
    const count = forceCount ?? 1 + Math.floor(Math.random() * 3);
    const startTheta = 0.25 + Math.random() * 2.6;
    const leaps = 2 + Math.floor(Math.random() * 2);
    dolphinPool.forEach((d, idx) => {
      if (idx < count) {
        d.active = true;
        d.t = -idx * 0.28;
        d.baseTheta = startTheta - idx * 0.09;
        d.radScale = 0.94 + idx * 0.07;
        d.leaps = leaps;
        d.lastJumpIdx = -1;
        d.group.visible = false;
      } else {
        d.active = false;
        d.group.visible = false;
      }
    });
    dolphinCooldown = 6.5 + Math.random() * 4.0;
  }

  // C. 2 Sharks
  const sharkPool = Array.from({ length: 2 }, () => {
    const g = new THREE.Group();
    g.visible = false;
    root.add(g);
    return {
      group: g,
      mixer: null as THREE.AnimationMixer | null,
      active: false,
      phaseT: 0,
      duration: 5.4,
      baseTheta: 0,
      radScale: 1,
      splashedExit: false,
      splashedEntry: false,
    };
  });
  let sharkCooldown = 5.0;

  function triggerSharks(forceCount?: number) {
    const count = forceCount ?? 1 + Math.floor(Math.random() * 2);
    const baseTheta = Math.random() * Math.PI * 2;
    sharkPool.forEach((s, idx) => {
      if (idx < count) {
        s.active = true;
        s.phaseT = -idx * 0.6;
        s.duration = 5.4;
        s.baseTheta = baseTheta + idx * 0.25;
        s.radScale = 0.95 + idx * 0.1;
        s.splashedExit = false;
        s.splashedEntry = false;
        s.group.visible = false;
      } else {
        s.active = false;
        s.group.visible = false;
      }
    });
    sharkCooldown = 9.0 + Math.random() * 5.0;
  }

  // D. 3 Seagulls (flying + descending to perch on island buildings)
  type GullState = "cruising" | "descending" | "perched" | "taking_off";
  const perchOccupied = new Array<boolean>(perchSpots.length).fill(false);

  const gulls = Array.from({ length: 3 }, (_, idx) => {
    const g = new THREE.Group();
    root.add(g);
    return {
      group: g,
      mixer: null as THREE.AnimationMixer | null,
      action: null as THREE.AnimationAction | null,
      state: "cruising" as GullState,
      stateTimer: idx === 0 ? 1.8 : 4.5 + idx * 3.5,
      orbitPhase: idx * 2.1,
      orbitSpeed: 0.34 + idx * 0.05,
      orbitRx: 5.2 + idx * 1.1,
      orbitRz: 3.6 + idx * 0.7,
      baseY: 4.1 + idx * 0.55,
      perchIdx: -1,
      startPos: new THREE.Vector3(),
      lookYaw: 0,
    };
  });

  function pickFreePerch(): number {
    const free = perchSpots.map((_, i) => i).filter((i) => !perchOccupied[i]);
    if (free.length === 0) return -1;
    return free[Math.floor(Math.random() * free.length)];
  }

  // E. 5 Wild Geese (V-formation or solo)
  const goosePool = Array.from({ length: 5 }, (_, idx) => {
    const g = new THREE.Group();
    g.visible = false;
    root.add(g);
    return {
      group: g,
      mixer: null as THREE.AnimationMixer | null,
      action: null as THREE.AnimationAction | null,
      active: false,
      slot: idx,
    };
  });
  let gooseActiveCount = 0;
  let gooseProgress = 0;
  let gooseDir = 1;
  let gooseY = 6.2;
  let gooseZ = -4.2;
  let gooseCooldown = 1.8;

  function triggerGeeseFlyby(forceCount?: number) {
    gooseActiveCount = forceCount ?? (Math.random() < 0.25 ? 1 : 3 + Math.floor(Math.random() * 3));
    gooseProgress = 0;
    gooseDir = Math.random() < 0.5 ? 1 : -1;
    gooseY = 5.6 + Math.random() * 1.5;
    gooseZ = -5.5 + Math.random() * 4.5;
    goosePool.forEach((g, idx) => {
      g.active = idx < gooseActiveCount;
      g.group.visible = g.active;
    });
    gooseCooldown = 11 + Math.random() * 6;
  }

  // ==========================================
  // 3. Async Load Verified Local Open-Source GLB Models
  // ==========================================
  const loader = new GLTFLoader();
  const loadGlb = (url: string) =>
    new Promise<GLTF>((resolve, reject) => loader.load(url, resolve, undefined, reject));

  Promise.all([
    loadGlb(`${modelBaseUrl}whale.glb`),
    loadGlb(`${modelBaseUrl}dolphin.glb`),
    loadGlb(`${modelBaseUrl}shark.glb`),
    loadGlb(`${modelBaseUrl}stork.glb`),
  ])
    .then(([whaleGltf, dolphinGltf, sharkGltf, storkGltf]) => {
      if (disposed) {
        for (const g of [whaleGltf, dolphinGltf, sharkGltf, storkGltf]) {
          g.scene.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.geometry) mesh.geometry.dispose();
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : mesh.material
                ? [mesh.material]
                : [];
            for (const m of mats) m.dispose();
          });
        }
        return;
      }
      // Blue Whale (nose faces +Z directly in Quaternius fish_pack)
      const wInst = normalizeGlbInstance(whaleGltf, 3.85, 0);
      whalePivot.add(wInst.model);
      whaleMixer = wInst.mixer;
      allMixers.push(wInst.mixer);

      // 3 Dolphins
      dolphinPool.forEach((d, idx) => {
        const inst = normalizeGlbInstance(dolphinGltf, 1.85, 0);
        if (inst.action) inst.action.time = idx * 0.35;
        d.group.add(inst.model);
        d.mixer = inst.mixer;
        allMixers.push(inst.mixer);
      });

      // 2 Sharks
      sharkPool.forEach((s, idx) => {
        const inst = normalizeGlbInstance(sharkGltf, 2.25, 0);
        if (inst.action) inst.action.time = idx * 0.4;
        s.group.add(inst.model);
        s.mixer = inst.mixer;
        allMixers.push(inst.mixer);
      });

      // 3 White/Silver Seagulls (Three.js official Stork.glb, scale ~0.95)
      gulls.forEach((g, idx) => {
        const inst = normalizeGlbInstance(storkGltf, 0.96, 0, "#f8fbff");
        if (inst.action) {
          inst.action.time = idx * 0.25;
          inst.action.timeScale = 1.25;
        }
        g.group.add(inst.model);
        g.mixer = inst.mixer;
        g.action = inst.action;
        allMixers.push(inst.mixer);
      });

      // 5 Chestnut-Taupe Wild Geese (Three.js Stork.glb tinted warm goose brown)
      goosePool.forEach((go, idx) => {
        const inst = normalizeGlbInstance(storkGltf, 1.08, 0, "#8f6f54");
        if (inst.action) {
          inst.action.time = idx * 0.22;
          inst.action.timeScale = 0.95;
        }
        go.group.add(inst.model);
        go.mixer = inst.mixer;
        go.action = inst.action;
        allMixers.push(inst.mixer);
      });
    })
    .catch((err) => {
      console.error("Failed to load local wildlife GLB models:", err);
    });

  const tmpNext = new THREE.Vector3();

  return {
    triggerShowcase() {
      triggerWhaleBreach();
      triggerDolphinPod(3);
      triggerSharks(2);
      triggerGeeseFlyby(5);
      const g = gulls.find((x) => x.state === "cruising");
      if (g) {
        const pi = pickFreePerch();
        if (pi >= 0) {
          perchOccupied[pi] = true;
          g.perchIdx = pi;
          g.startPos.copy(g.group.position);
          g.state = "descending";
          g.stateTimer = 2.0;
        }
      }
    },
    update(dt, elapsed) {
      // Advance skeletal & morph animations
      for (const m of allMixers) {
        m.update(dt);
      }

      // --- 1. Persistent Blue Whale ---
      const rx = 12.6;
      const rz = 8.4;
      whaleTheta = (whaleTheta + dt * 0.14) % (Math.PI * 2);

      const wx = Math.cos(whaleTheta) * rx;
      const wz = Math.sin(whaleTheta) * rz;
      const nTheta = whaleTheta + 0.03;
      const nwx = Math.cos(nTheta) * rx;
      const nwz = Math.sin(nTheta) * rz;

      let wy = -0.26 + Math.sin(elapsed * 1.5) * 0.06;
      let nwy = -0.26 + Math.sin(elapsed * 1.5 + 0.1) * 0.06;

      if (whaleBreachT >= 0) {
        whaleBreachT += dt * 0.36;
        if (whaleBreachT >= 1) {
          whaleBreachT = -1;
          whaleCooldown = 12 + Math.random() * 5;
          spoutGroup.visible = false;
        } else {
          const arc = Math.sin(whaleBreachT * Math.PI);
          wy = -0.95 + arc * 2.85;
          const nextT = Math.min(1, whaleBreachT + 0.03);
          nwy = -0.95 + Math.sin(nextT * Math.PI) * 2.85;
          if (!whaleExitSplashed && whaleBreachT > 0.12) {
            whaleExitSplashed = true;
            spawnSplash(wx, wz, 1.75);
          }
          if (!whaleEntrySplashed && whaleBreachT > 0.86) {
            whaleEntrySplashed = true;
            spawnSplash(wx, wz, 1.9);
          }
          spoutGroup.visible = whaleBreachT > 0.35 && whaleBreachT < 0.65;
        }
      } else {
        whaleCooldown -= dt;
        if (whaleCooldown <= 0) triggerWhaleBreach();
        spoutGroup.visible = Math.sin(elapsed * 0.9) > 0.88;
      }

      whalePos.set(wx, wy, wz);
      whaleNextPos.set(nwx, nwy, nwz);
      whalePivot.position.copy(whalePos);
      whalePivot.lookAt(whaleNextPos);
      if (whaleMixer) {
        // Slightly quicker tail beats during breach
        whaleMixer.timeScale = whaleBreachT >= 0 ? 1.5 : 0.9;
      }

      // --- 2. Dolphin Pod ---
      dolphinCooldown -= dt;
      if (dolphinCooldown <= 0 && !dolphinPool.some((d) => d.active)) {
        triggerDolphinPod();
      }
      for (const d of dolphinPool) {
        if (!d.active) continue;
        d.t += dt * 0.42;
        if (d.t < 0) continue;
        if (d.t >= d.leaps) {
          d.active = false;
          d.group.visible = false;
          continue;
        }
        d.group.visible = true;
        const jumpIdx = Math.floor(d.t);
        const f = d.t - jumpIdx;
        const theta = d.baseTheta + d.t * 0.28;
        const dRx = 9.4 * d.radScale;
        const dRz = 6.7 * d.radScale;
        const px = Math.cos(theta) * dRx;
        const pz = Math.sin(theta) * dRz;
        const py = -0.35 + Math.sin(f * Math.PI) * 1.65;

        const nf = Math.min(1, f + 0.04);
        const nT = theta + 0.02;
        tmpNext.set(Math.cos(nT) * dRx, -0.35 + Math.sin(nf * Math.PI) * 1.65, Math.sin(nT) * dRz);
        d.group.position.set(px, py, pz);
        d.group.lookAt(tmpNext);

        if (jumpIdx !== d.lastJumpIdx && f > 0.06) {
          d.lastJumpIdx = jumpIdx;
          spawnSplash(px, pz, 0.85);
        }
      }

      // --- 3. Sleek Sharks ---
      sharkCooldown -= dt;
      if (sharkCooldown <= 0 && !sharkPool.some((s) => s.active)) {
        triggerSharks();
      }
      for (const s of sharkPool) {
        if (!s.active) continue;
        s.phaseT += dt;
        if (s.phaseT < 0) continue;
        const p = s.phaseT / s.duration;
        if (p >= 1) {
          s.active = false;
          s.group.visible = false;
          continue;
        }
        s.group.visible = true;
        const theta = s.baseTheta + p * 0.95;
        const sRx = 10.2 * s.radScale;
        const sRz = 7.2 * s.radScale;
        const px = Math.cos(theta) * sRx;
        const pz = Math.sin(theta) * sRz;
        let py = -0.14;
        let npy = -0.14;
        if (p > 0.65) {
          const lt = (p - 0.65) / 0.35;
          py = -0.35 + Math.sin(lt * Math.PI) * 1.58;
          const nlt = Math.min(1, lt + 0.04);
          npy = -0.35 + Math.sin(nlt * Math.PI) * 1.58;
          if (!s.splashedExit && lt > 0.1) {
            s.splashedExit = true;
            spawnSplash(px, pz, 1.0);
          }
          if (!s.splashedEntry && lt > 0.88) {
            s.splashedEntry = true;
            spawnSplash(px, pz, 1.05);
          }
        }
        const nTheta2 = theta + 0.03;
        tmpNext.set(Math.cos(nTheta2) * sRx, npy, Math.sin(nTheta2) * sRz);
        s.group.position.set(px, py, pz);
        s.group.lookAt(tmpNext);
      }

      // --- 4. Seagulls (Soaring + Descending & Perching on Building Roofs) ---
      for (const g of gulls) {
        if (g.state === "cruising") {
          if (g.action) g.action.paused = false;
          g.orbitPhase += dt * g.orbitSpeed;
          const px = Math.cos(g.orbitPhase) * g.orbitRx;
          const pz = Math.sin(g.orbitPhase) * g.orbitRz;
          const py = g.baseY + Math.sin(elapsed * 1.4 + g.orbitPhase) * 0.32;
          const nt = g.orbitPhase + 0.04;
          tmpNext.set(Math.cos(nt) * g.orbitRx, py, Math.sin(nt) * g.orbitRz);
          g.group.position.set(px, py, pz);
          g.group.lookAt(tmpNext);

          g.stateTimer -= dt;
          if (g.stateTimer <= 0) {
            const pi = pickFreePerch();
            if (pi >= 0) {
              perchOccupied[pi] = true;
              g.perchIdx = pi;
              g.startPos.copy(g.group.position);
              g.state = "descending";
              g.stateTimer = 2.2;
            } else {
              g.stateTimer = 4.0;
            }
          }
        } else if (g.state === "descending") {
          if (g.action) g.action.paused = false;
          g.stateTimer -= dt;
          const p = THREE.MathUtils.clamp(1 - g.stateTimer / 2.2, 0, 1);
          const ease = p * p * (3 - 2 * p);
          const target = perchSpots[g.perchIdx];
          g.group.position.lerpVectors(g.startPos, target, ease);
          g.group.position.y += Math.sin(p * Math.PI) * 0.45;
          g.group.lookAt(target.x, g.group.position.y, target.z);
          if (g.stateTimer <= 0) {
            g.state = "perched";
            g.stateTimer = 4.5 + Math.random() * 3.5;
            g.group.position.copy(target);
            g.lookYaw = Math.random() * Math.PI * 2;
            g.group.rotation.set(0, g.lookYaw, 0);
            if (g.action) {
              // Level resting wing frame & pause flapping cleanly
              g.action.time = 0.08;
              g.action.paused = true;
            }
          }
        } else if (g.state === "perched") {
          g.stateTimer -= dt;
          // Curious side-to-side head/body turns on roof
          g.group.rotation.y = g.lookYaw + Math.sin(elapsed * 1.8 + g.perchIdx) * 0.45;
          if (g.stateTimer <= 0) {
            g.startPos.copy(g.group.position);
            g.state = "taking_off";
            g.stateTimer = 1.8;
            if (g.action) g.action.paused = false;
          }
        } else if (g.state === "taking_off") {
          if (g.action) g.action.paused = false;
          g.stateTimer -= dt;
          const p = THREE.MathUtils.clamp(1 - g.stateTimer / 1.8, 0, 1);
          const px = Math.cos(g.orbitPhase) * g.orbitRx;
          const pz = Math.sin(g.orbitPhase) * g.orbitRz;
          tmpNext.set(px, g.baseY, pz);
          g.group.position.lerpVectors(g.startPos, tmpNext, p * p);
          g.group.lookAt(tmpNext);
          if (g.stateTimer <= 0) {
            if (g.perchIdx >= 0) perchOccupied[g.perchIdx] = false;
            g.perchIdx = -1;
            g.state = "cruising";
            g.stateTimer = 6.5 + Math.random() * 6.5;
          }
        }
      }

      // --- 5. Wild Geese (Solo or V-Formation Sky Pass) ---
      if (gooseActiveCount > 0) {
        gooseProgress += dt * 0.085;
        if (gooseProgress >= 1) {
          gooseActiveCount = 0;
          goosePool.forEach((g) => (g.group.visible = false));
        } else {
          const leadX = THREE.MathUtils.lerp(-20 * gooseDir, 20 * gooseDir, gooseProgress);
          const leadY = gooseY + Math.sin(gooseProgress * Math.PI) * 0.4;
          const leadZ = gooseZ + Math.sin(gooseProgress * Math.PI * 1.4) * 0.8;

          for (let i = 0; i < gooseActiveCount; i++) {
            const g = goosePool[i];
            const rank = Math.ceil(i / 2);
            const side = i === 0 ? 0 : i % 2 === 1 ? -1 : 1;
            const gx = leadX - gooseDir * rank * 0.96;
            const gz = leadZ + side * rank * 0.76;
            const gy = leadY + rank * 0.06;
            g.group.position.set(gx, gy, gz);
            g.group.lookAt(gx + gooseDir * 2.0, gy, gz);
          }
        }
      } else {
        gooseCooldown -= dt;
        if (gooseCooldown <= 0) {
          triggerGeeseFlyby();
        }
      }

      // --- 6. Update Pooled Water Splash Rings & Droplet Spray ---
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        if (!r.active) continue;
        r.life += dt;
        const p = r.life / r.maxLife;
        if (p >= 1) {
          r.active = false;
          r.mesh.visible = false;
          continue;
        }
        r.mesh.scale.setScalar(THREE.MathUtils.lerp(0.5, r.maxScale, p));
        r.mat.opacity = (1 - p) * 0.68;
      }

      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        if (!d.active) continue;
        d.life += dt;
        const p = d.life / d.maxLife;
        if (p >= 1 || d.mesh.position.y < -0.05) {
          d.active = false;
          d.mesh.visible = false;
          continue;
        }
        d.mesh.position.addScaledVector(d.vel, dt);
        d.vel.y -= dt * 8.2;
        d.mat.opacity = (1 - p) * 0.85;
      }
    },
    dispose() {
      disposed = true;
      for (const m of allMixers) {
        m.stopAllAction();
        m.uncacheRoot(m.getRoot());
      }
      allMixers.length = 0;
      for (const r of rings) {
        r.active = false;
        r.mesh.visible = false;
      }
      for (const d of drops) {
        d.active = false;
        d.mesh.visible = false;
      }
    },
  };
}
