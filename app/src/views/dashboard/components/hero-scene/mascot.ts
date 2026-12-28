import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  createFluffyPlushMesh,
  makePointedEarGeo,
  makeSculptedLeafMesh,
  makeTotoroBodyGeo,
  type FluffyPlushHandle,
} from "./plush";
import type { MascotMood, MascotProp } from "./weatherConfig";

export type FishingPhase = "none" | "casting" | "waiting" | "biting" | "reeling";

export interface MascotHandle {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headAnchor: THREE.Object3D;
  lanternLightPos: THREE.Vector3;
  lanternIntensity: () => number;
  setWeatherLook: (prop: MascotProp, mood: MascotMood, wind: number, lanternTarget: number) => void;
  setLocomotion: (walkSpeed: number, targetYaw: number, isInspecting: boolean) => void;
  setFishingState: (phase: FishingPhase, progress: number) => void;
  getRodTipWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  triggerPet: (cameraWorldPos?: THREE.Vector3) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function shortestAngleDiff(a: number, b: number): number {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createTotoroMascot(modelBaseUrl: string): MascotHandle {
  let disposed = false;
  const root = new THREE.Group();
  root.name = "totoro-mascot";

  // Compact ground contact shadow oval
  const shadowGeo = new THREE.CircleGeometry(0.78, 28);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: "#1a302d",
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  const groundShadow = new THREE.Mesh(shadowGeo, shadowMat);
  groundShadow.position.y = 0.02;
  root.add(groundShadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const plushHandles: FluffyPlushHandle[] = [];

  // 1. Unified seamless Totoro body (16-shell Cloud-Fur + integrated cream belly & grey chevrons + smooth fur-free face)
  const bodyGeo = makeTotoroBodyGeo(0.78, 1.66, 0.86);
  const mainBody = createFluffyPlushMesh(bodyGeo, {
    baseColor: "#8a8f93",
    rootColor: "#575c62",
    tipColor: "#c0c6ca",
    rimColor: "#e6edf2",
    shells: 16,
    furLength: 0.185,
    density: 38.0,
    droop: 0.022,
    faceClear: [0, 1.19, 0.46, 0.22],
    faceClearZ: 0.18,
    totoroBelly: true,
    renderOrderBase: 10,
  });
  bodyGroup.add(mainBody.group);
  plushHandles.push(mainBody);

  // 2. Twin tall pointed Totoro ears (10 plush shells each)
  const earGeo = makePointedEarGeo(0.15, 0.56);
  const leftEarPivot = new THREE.Group();
  leftEarPivot.position.set(-0.3, 1.48, 0.02);
  leftEarPivot.rotation.set(0.05, 0.05, 0.16);
  const leftEarPlush = createFluffyPlushMesh(earGeo, {
    baseColor: "#8a8f93",
    rootColor: "#575c62",
    tipColor: "#c4cacf",
    rimColor: "#e6edf2",
    shells: 10,
    furLength: 0.11,
    density: 42.0,
    droop: 0.012,
    renderOrderBase: 58,
  });
  leftEarPivot.add(leftEarPlush.group);
  plushHandles.push(leftEarPlush);

  const rightEarPivot = new THREE.Group();
  rightEarPivot.position.set(0.3, 1.48, 0.02);
  rightEarPivot.rotation.set(0.05, -0.05, -0.16);
  const rightEarPlush = createFluffyPlushMesh(earGeo, {
    baseColor: "#8a8f93",
    rootColor: "#575c62",
    tipColor: "#c4cacf",
    rimColor: "#e6edf2",
    shells: 10,
    furLength: 0.11,
    density: 42.0,
    droop: 0.012,
    renderOrderBase: 58,
  });
  rightEarPivot.add(rightEarPlush.group);
  plushHandles.push(rightEarPlush);
  bodyGroup.add(leftEarPivot, rightEarPivot);

  // 3. Neater tucked bushy Totoro tail (10 shells hugging lower back cleanly)
  const tailGeo = new THREE.SphereGeometry(0.24, 20, 16);
  tailGeo.scale(0.85, 0.88, 1.25);
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.3, -0.58);
  tailPivot.rotation.x = 0.22;
  const tailPlush = createFluffyPlushMesh(tailGeo, {
    baseColor: "#808589",
    rootColor: "#51565b",
    tipColor: "#bcc2c7",
    rimColor: "#e0e7ec",
    shells: 10,
    furLength: 0.1,
    density: 40.0,
    droop: 0.015,
    renderOrderBase: 48,
  });
  tailPivot.add(tailPlush.group);
  bodyGroup.add(tailPivot);
  plushHandles.push(tailPlush);

  // 4. Sleeker tucked chubby arms & cute rounded velvet bean-feet (no spiky claws!)
  const armGeo = new THREE.SphereGeometry(0.19, 18, 14);
  armGeo.scale(0.72, 1.25, 0.72);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.66, 0.78, 0.08);
  const leftArm = createFluffyPlushMesh(armGeo, {
    baseColor: "#8a8f93",
    rootColor: "#575c62",
    tipColor: "#bfc5c9",
    shells: 8,
    furLength: 0.085,
    density: 44.0,
    renderOrderBase: 52,
  });
  leftArm.group.position.set(-0.07, -0.15, 0.04);
  leftArm.group.rotation.z = 0.28;
  leftArmPivot.add(leftArm.group);
  bodyGroup.add(leftArmPivot);
  plushHandles.push(leftArm);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.66, 0.78, 0.08);
  const rightArm = createFluffyPlushMesh(armGeo, {
    baseColor: "#8a8f93",
    rootColor: "#575c62",
    tipColor: "#bfc5c9",
    shells: 8,
    furLength: 0.085,
    density: 44.0,
    renderOrderBase: 52,
  });
  rightArm.group.position.set(0.07, -0.15, 0.04);
  rightArm.group.rotation.z = -0.28;
  rightArmPivot.add(rightArm.group);
  bodyGroup.add(rightArmPivot);
  plushHandles.push(rightArm);

  const beanFootGeo = new THREE.SphereGeometry(0.155, 16, 12);
  beanFootGeo.scale(0.95, 0.52, 1.15);
  const beanFootMat = new THREE.MeshStandardMaterial({ color: "#74797e", roughness: 0.68 });
  const leftFootPivot = new THREE.Group();
  leftFootPivot.position.set(-0.24, 0.08, 0.22);
  leftFootPivot.rotation.y = -0.14;
  const leftFootMesh = new THREE.Mesh(beanFootGeo, beanFootMat);
  leftFootMesh.castShadow = true;
  leftFootPivot.add(leftFootMesh);

  const rightFootPivot = new THREE.Group();
  rightFootPivot.position.set(0.24, 0.08, 0.22);
  rightFootPivot.rotation.y = 0.14;
  const rightFootMesh = new THREE.Mesh(beanFootGeo, beanFootMat);
  rightFootMesh.castShadow = true;
  rightFootPivot.add(rightFootMesh);
  bodyGroup.add(leftFootPivot, rightFootPivot);

  // 5. Iconic prominent Totoro crown leaf hat perched boldly between ears
  const leafHatPivot = new THREE.Group();
  leafHatPivot.position.set(0.02, 1.78, 0.04);
  const crownLeaf = makeSculptedLeafMesh("#44ca6c", "#a8f7bf", 0.92);
  crownLeaf.rotation.set(0.46, 0.24, -0.14);
  crownLeaf.position.set(0, 0.08, 0.04);
  leafHatPivot.add(crownLeaf);
  bodyGroup.add(leafHatPivot);

  // 6. Clean Fur-Free Totoro Face flush on smoothed body surface (r_z ≈ 0.563 at y = 1.19)
  const faceGroup = new THREE.Group();
  faceGroup.position.set(0, 1.19, 0.555);
  bodyGroup.add(faceGroup);

  const scleraMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.22 });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: "#231a15",
    roughness: 0.1,
    metalness: 0.1,
  });
  const eyelidMat = new THREE.MeshStandardMaterial({ color: "#888d91", roughness: 0.72 });
  const whiteBasic = new THREE.MeshBasicMaterial({ color: "#ffffff" });

  const scleraGeo = new THREE.SphereGeometry(0.1, 18, 16);
  scleraGeo.scale(1.0, 1.0, 0.58);
  const pupilGeo = new THREE.SphereGeometry(0.056, 14, 12);
  pupilGeo.scale(1.0, 1.0, 0.6);
  const specGeo = new THREE.SphereGeometry(0.02, 8, 8);
  const lidGeo = new THREE.SphereGeometry(0.106, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
  lidGeo.scale(1.02, 1.02, 0.64);

  const leftEyelid = new THREE.Mesh(lidGeo, eyelidMat);
  const rightEyelid = new THREE.Mesh(lidGeo, eyelidMat);

  for (const [ex, lid] of [
    [-0.22, leftEyelid],
    [0.22, rightEyelid],
  ] as const) {
    const eg = new THREE.Group();
    eg.position.set(ex, 0.06, 0);
    eg.rotation.y = ex < 0 ? -0.18 : 0.18;
    const sc = new THREE.Mesh(scleraGeo, scleraMat);
    const pu = new THREE.Mesh(pupilGeo, pupilMat);
    pu.position.set(0, 0, 0.042);
    const sp = new THREE.Mesh(specGeo, whiteBasic);
    sp.position.set(-0.018, 0.022, 0.072);
    lid.rotation.x = -Math.PI * 0.45;
    eg.add(sc, pu, sp, lid);
    faceGroup.add(eg);
  }

  // Cute charcoal triangular-oval Totoro nose
  const noseGeo = new THREE.SphereGeometry(0.055, 14, 12);
  noseGeo.scale(1.38, 0.72, 0.68);
  const nose = new THREE.Mesh(
    noseGeo,
    new THREE.MeshStandardMaterial({ color: "#34302d", roughness: 0.3 })
  );
  nose.position.set(0, 0.01, 0.068);
  faceGroup.add(nose);

  // Soft warm pink cheek blushes
  const blushMat = new THREE.MeshStandardMaterial({ color: "#f59ca9", roughness: 0.78 });
  const blushGeo = new THREE.SphereGeometry(0.062, 12, 10);
  blushGeo.scale(1.3, 0.7, 0.35);
  const blushL = new THREE.Mesh(blushGeo, blushMat);
  blushL.position.set(-0.34, -0.02, -0.02);
  blushL.rotation.y = -0.35;
  const blushR = blushL.clone();
  blushR.position.set(0.34, -0.02, -0.02);
  blushR.rotation.y = 0.35;
  faceGroup.add(blushL, blushR);

  // 3 slender whiskers on each cheek
  const whiskerMat = new THREE.MeshStandardMaterial({ color: "#383533", roughness: 0.45 });
  const whiskerGeo = new THREE.CylinderGeometry(0.008, 0.006, 0.28, 6);
  whiskerGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (let w = 0; w < 3; w++) {
      const wh = new THREE.Mesh(whiskerGeo, whiskerMat);
      const angle = (w - 1) * 0.18;
      wh.position.set(side * 0.43, -0.015 + (w - 1) * 0.036, -0.01);
      wh.rotation.set(0, side * -0.26, side * angle);
      faceGroup.add(wh);
    }
  }

  // Multi-mood Totoro mouths
  const darkMouthMat = new THREE.MeshStandardMaterial({ color: "#4a403a", roughness: 0.45 });
  const closedSmile = new THREE.Mesh(
    new THREE.TorusGeometry(0.075, 0.013, 8, 16, Math.PI * 0.72),
    darkMouthMat
  );
  closedSmile.rotation.z = Math.PI + 0.44;
  closedSmile.position.set(0, -0.032, 0.055);

  // Classic wide joyful Totoro toothy grin (active on pet!)
  const wideGrinGroup = new THREE.Group();
  wideGrinGroup.position.set(0, -0.09, 0.048);
  const grinBg = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 16, 12),
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.3 })
  );
  grinBg.scale.set(1.55, 0.48, 0.36);
  const grinBorder = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, 8, 22), darkMouthMat);
  grinBorder.scale.set(1.55, 0.48, 0.35);
  wideGrinGroup.add(grinBg, grinBorder);
  for (const tx of [-0.11, 0, 0.11]) {
    const toothLine = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.02), darkMouthMat);
    toothLine.position.set(tx, 0, 0.044);
    wideGrinGroup.add(toothLine);
  }
  wideGrinGroup.visible = false;

  const surprisedMouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 12, 10),
    new THREE.MeshStandardMaterial({ color: "#d46a7e", roughness: 0.4 })
  );
  surprisedMouth.scale.set(0.95, 1.15, 0.45);
  surprisedMouth.position.set(0, -0.08, 0.054);
  surprisedMouth.visible = false;

  faceGroup.add(closedSmile, wideGrinGroup, surprisedMouth);

  // 9. Weather Props attached cleanly to Totoro
  // 9a. Sunny Sunglasses
  const sunglassesGroup = new THREE.Group();
  sunglassesGroup.position.set(0, 0.055, 0.095);
  const frameMat = new THREE.MeshStandardMaterial({
    color: "#262b38",
    roughness: 0.25,
    metalness: 0.35,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: "#152130",
    roughness: 0.08,
    metalness: 0.55,
    clearcoat: 1.0,
  });
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 10, 22), frameMat);
    rim.position.set(side * 0.215, 0, 0);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.014, 20), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(side * 0.215, 0, -0.004);
    sunglassesGroup.add(rim, lens);
  }
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 8), frameMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.028, 0);
  sunglassesGroup.add(bridge);
  sunglassesGroup.visible = false;
  faceGroup.add(sunglassesGroup);

  // 9b. Classic Giant Lotus-Leaf Umbrella (Totoro rainy icon!)
  const umbrellaGroup = new THREE.Group();
  umbrellaGroup.position.set(0.26, 0.55, 0.1);
  const stickMat = new THREE.MeshStandardMaterial({ color: "#7d512f", roughness: 0.72 });
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.85, 10), stickMat);
  stick.position.set(0.3, 0.78, 0.02);
  stick.castShadow = true;
  umbrellaGroup.add(stick);

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.14, 0.36, 12, 1, false),
    new THREE.MeshStandardMaterial({ color: "#3ab875", roughness: 0.48, side: THREE.DoubleSide })
  );
  canopy.position.set(0.12, 1.72, 0.02);
  canopy.rotation.z = 0.14;
  canopy.castShadow = true;
  umbrellaGroup.add(canopy);
  umbrellaGroup.visible = false;
  bodyGroup.add(umbrellaGroup);

  // 9c. Glowing Paper Lantern (Snow / Haze / Night) held by left paw
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(-0.78, 0.7, 0.26);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.72, 8), stickMat);
  pole.rotation.z = 0.28;
  pole.position.set(-0.08, 0.26, 0.02);
  lanternGroup.add(pole);

  const lanternBodyMat = new THREE.MeshStandardMaterial({
    color: "#ffd175",
    emissive: new THREE.Color("#ff9d2e"),
    emissiveIntensity: 1.6,
    roughness: 0.35,
  });
  const lanternBody = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), lanternBodyMat);
  lanternBody.scale.set(0.92, 1.2, 0.92);
  lanternBody.position.set(-0.24, 0.3, 0.04);
  lanternGroup.add(lanternBody);

  const capMat = new THREE.MeshStandardMaterial({ color: "#684128", roughness: 0.65 });
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.04, 14), capMat);
  capTop.position.set(-0.24, 0.53, 0.04);
  const capBot = capTop.clone();
  capBot.position.set(-0.24, 0.07, 0.04);
  lanternGroup.add(capTop, capBot);

  const lanternPointLight = new THREE.PointLight("#ffbe5c", 0, 9.5, 1.5);
  lanternPointLight.position.set(-0.24, 0.3, 0.04);
  lanternGroup.add(lanternPointLight);
  lanternGroup.visible = false;
  bodyGroup.add(lanternGroup);

  // 9d. Sakura ear blossom
  const sakuraPin = new THREE.Group();
  sakuraPin.position.set(-0.42, 1.48, 0.18);
  sakuraPin.rotation.z = 0.32;
  const petalMat = new THREE.MeshStandardMaterial({ color: "#ffa8c5", roughness: 0.48 });
  const petalGeo = new THREE.SphereGeometry(0.068, 10, 8);
  petalGeo.scale(1.0, 1.35, 0.35);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = new THREE.Mesh(petalGeo, petalMat);
    p.position.set(Math.cos(a) * 0.078, Math.sin(a) * 0.078, 0);
    p.rotation.z = a - Math.PI / 2;
    sakuraPin.add(p);
  }
  const sakuraCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 10, 8),
    new THREE.MeshStandardMaterial({ color: "#ffe17b", roughness: 0.4 })
  );
  sakuraCore.position.z = 0.025;
  sakuraPin.add(sakuraCore);
  sakuraPin.visible = false;
  bodyGroup.add(sakuraPin);

  // 10. Speech anchor & heart/star pet burst pool
  const headAnchor = new THREE.Object3D();
  headAnchor.position.set(0, 2.35, 0);
  bodyGroup.add(headAnchor);

  const burstGroup = new THREE.Group();
  root.add(burstGroup);
  const bursts: BurstParticle[] = [];

  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, 0.05);
  heartShape.bezierCurveTo(0, 0.11, -0.09, 0.12, -0.09, 0.04);
  heartShape.bezierCurveTo(-0.09, -0.03, 0, -0.07, 0, -0.11);
  heartShape.bezierCurveTo(0, -0.07, 0.09, -0.03, 0.09, 0.04);
  heartShape.bezierCurveTo(0.09, 0.12, 0, 0.11, 0, 0.05);
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
  });
  heartGeo.center();

  // 9e. Open-Source Stylized Fishing Rod GLB (fallback sleek bamboo shaft until GLB finishes loading)
  const rodPivot = new THREE.Group();
  rodPivot.position.set(0.06, -0.24, 0.14);
  const poleLen = 2.25;
  const fallbackShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.032, poleLen, 8),
    new THREE.MeshStandardMaterial({ color: "#cfa154", roughness: 0.55 })
  );
  fallbackShaft.rotation.x = Math.PI / 2;
  fallbackShaft.position.z = poleLen * 0.5;
  rodPivot.add(fallbackShaft);

  const rodTip = new THREE.Object3D();
  rodTip.position.set(0, 0, poleLen);
  rodPivot.add(rodTip);
  rodPivot.visible = false;
  rightArmPivot.add(rodPivot);

  new GLTFLoader().load(`${modelBaseUrl}fishing-rod.glb`, (gltf) => {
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
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const maxLen = Math.max(sz.x, sz.y, sz.z, 0.001);
    const sc = poleLen / maxLen;
    model.scale.multiplyScalar(sc);
    // FishingRod_Lvl3 stands upright +Y from handle (min.y) to tip (max.y); lay +Y onto +Z
    const holder = new THREE.Group();
    model.position.set(
      -(box.min.x + box.max.x) * 0.5 * sc,
      -box.min.y * sc,
      -(box.min.z + box.max.z) * 0.5 * sc
    );
    holder.add(model);
    holder.rotation.x = Math.PI / 2;
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.castShadow = true;
    });
    fallbackShaft.visible = false;
    rodPivot.add(holder);
  });

  let currentMood: MascotMood = "happy";
  let windAmt = 0.28;
  let lanternTarget = 0;
  let lanternCurrent = 0;

  let walkSpeed = 0;
  let targetYaw = 0;
  let currentYaw = 0;
  let isInspecting = false;
  let walkPhase = 0;

  let fishingPhase: FishingPhase = "none";
  let fishingProgress = 0;
  let lastFishingPhase: FishingPhase = "none";

  let petOverrideTimer = 0;
  let petCameraYaw = 0;
  let hopEnergy = 0;
  let hopPhase = 0;
  let wobbleAmt = 0;
  let blinkTimer = 2.6;
  let blinkAmount = 0;

  const lanternLightPos = new THREE.Vector3();

  function spawnHearts() {
    const colors = ["#ff7896", "#ffd460", "#5ad9ca", "#ff9db7"];
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        emissive: colors[i % colors.length],
        emissiveIntensity: 0.38,
        roughness: 0.25,
      });
      const mesh = new THREE.Mesh(heartGeo, mat);
      mesh.scale.setScalar(0.9 + Math.random() * 0.55);
      mesh.position.set(
        (Math.random() - 0.5) * 0.9,
        1.4 + Math.random() * 0.4,
        (Math.random() - 0.5) * 0.4
      );
      burstGroup.add(mesh);
      bursts.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 1.1,
          1.45 + Math.random() * 0.9,
          (Math.random() - 0.5) * 0.6
        ),
        life: 0,
        maxLife: 1.1 + Math.random() * 0.35,
      });
    }
  }

  return {
    root,
    bodyGroup,
    headAnchor,
    lanternLightPos,
    lanternIntensity: () => lanternCurrent,
    setWeatherLook(prop, mood, wind, lanternInt) {
      currentMood = mood;
      windAmt = wind;
      lanternTarget = lanternInt;

      sunglassesGroup.visible = prop === "sunglasses";
      umbrellaGroup.visible = prop === "umbrella";
      lanternGroup.visible = prop === "lantern";
      sakuraPin.visible = prop === "sakura";
      leafHatPivot.visible = prop !== "umbrella";
    },
    setLocomotion(speed, yaw, inspecting) {
      walkSpeed = speed;
      targetYaw = yaw;
      isInspecting = inspecting;
    },
    setFishingState(phase, progress) {
      fishingPhase = phase;
      fishingProgress = progress;
      rodPivot.visible = phase !== "none";
      if (phase === "reeling" && lastFishingPhase !== "reeling") {
        hopEnergy = 0.85;
        hopPhase = 0;
        wobbleAmt = 0.8;
        spawnHearts();
      }
      lastFishingPhase = phase;
    },
    getRodTipWorldPos(out) {
      return rodTip.getWorldPosition(out);
    },
    triggerPet(cameraWorldPos?: THREE.Vector3) {
      hopEnergy = 1.0;
      hopPhase = 0;
      wobbleAmt = 1.0;
      petOverrideTimer = 2.6;
      if (cameraWorldPos) {
        const dx = cameraWorldPos.x - root.position.x;
        const dz = cameraWorldPos.z - root.position.z;
        petCameraYaw = Math.atan2(dx, dz);
      }
      spawnHearts();
    },
    update(dt, elapsed) {
      // Yaw turning (face camera momentarily when petted, otherwise smoothly follow patrol tangent)
      if (petOverrideTimer > 0) {
        petOverrideTimer = Math.max(0, petOverrideTimer - dt);
      }
      const desiredYaw = petOverrideTimer > 0 ? petCameraYaw : targetYaw;
      currentYaw += shortestAngleDiff(currentYaw, desiredYaw) * Math.min(1, dt * 6.5);
      bodyGroup.rotation.y = currentYaw;

      // Walking bouncy waddle + pet hop + idle breathing
      let hopY = 0;
      let waddleRoll: number;
      if (walkSpeed > 0.05 && petOverrideTimer <= 0) {
        walkPhase += dt * (4.8 + walkSpeed * 3.2);
        hopY += Math.abs(Math.sin(walkPhase)) * 0.13;
        waddleRoll = Math.sin(walkPhase) * 0.055;
      } else {
        waddleRoll = Math.sin(elapsed * 1.9) * (isInspecting ? 0.045 : 0.02);
      }

      let scaleY = 1 + Math.sin(elapsed * 2.4) * 0.02;
      let scaleXZ = 1 - Math.sin(elapsed * 2.4) * 0.012;
      if (hopEnergy > 0.005) {
        hopPhase += dt * 11.2;
        hopEnergy = Math.max(0, hopEnergy - dt * 1.1);
        hopY += Math.abs(Math.sin(hopPhase)) * 0.44 * hopEnergy;
        const squash = Math.cos(hopPhase * 2.0) * 0.12 * hopEnergy;
        scaleY += squash;
        scaleXZ -= squash * 0.55;
      }

      wobbleAmt = Math.max(0, wobbleAmt - dt * 1.35);
      for (const ph of plushHandles) {
        ph.wobbleUniform.value = wobbleAmt;
      }

      bodyGroup.position.y = hopY;
      bodyGroup.scale.set(scaleXZ, scaleY, scaleXZ);
      bodyGroup.rotation.z = waddleRoll;

      groundShadow.scale.setScalar(1 - hopY * 0.32);
      shadowMat.opacity = 0.26 - hopY * 0.14;

      // Mouth mood + wide joyful Totoro grin during pet jump or catching fish
      const showGrin = petOverrideTimer > 0.4 || fishingPhase === "reeling";
      const showSurprised = !showGrin && (currentMood === "alert" || fishingPhase === "biting");
      wideGrinGroup.visible = showGrin;
      closedSmile.visible = !showGrin && !showSurprised;
      surprisedMouth.visible = showSurprised;

      // Pointed ears & bushy tail & leaf hat gentle sway
      const walkBounce = walkSpeed > 0.05 ? Math.sin(walkPhase * 2) * 0.05 : 0;
      leftEarPivot.rotation.z =
        0.16 + Math.sin(elapsed * 2.8) * 0.035 + windAmt * 0.06 + hopEnergy * 0.14;
      rightEarPivot.rotation.z =
        -0.16 - Math.sin(elapsed * 3.0 + 0.5) * 0.035 - windAmt * 0.06 - hopEnergy * 0.14;
      tailPivot.rotation.x = 0.24 + Math.sin(elapsed * 4.2 + walkPhase) * 0.08;
      leafHatPivot.rotation.z =
        Math.sin(elapsed * (3.0 + windAmt * 4.5)) * (0.05 + windAmt * 0.1) + walkBounce;

      // Chubby arm & tucked foot swing + multi-phase fishing rod poses
      const swing = walkSpeed > 0.05 ? Math.sin(walkPhase) * 0.22 : Math.sin(elapsed * 2.4) * 0.06;
      const footSwing = walkSpeed > 0.05 ? Math.sin(walkPhase) * 0.26 : 0;
      leftFootPivot.rotation.x = footSwing;
      rightFootPivot.rotation.x = -footSwing;
      leftArmPivot.rotation.x = swing;
      leftArmPivot.rotation.z = lanternGroup.visible ? 0.36 : 0;

      if (fishingPhase !== "none") {
        let rodPitch = -0.25;
        let leanBack = 0;
        if (fishingPhase === "casting") {
          rodPitch = THREE.MathUtils.lerp(-1.25, -0.18, Math.sin(fishingProgress * Math.PI * 0.5));
          leanBack = THREE.MathUtils.lerp(-0.14, 0.06, fishingProgress);
        } else if (fishingPhase === "waiting") {
          rodPitch = -0.22 + Math.sin(elapsed * 1.8) * 0.04;
        } else if (fishingPhase === "biting") {
          rodPitch = -0.05 + Math.sin(elapsed * 28) * 0.16;
          leanBack = -0.1;
        } else if (fishingPhase === "reeling") {
          rodPitch = -0.82 - Math.sin(fishingProgress * Math.PI) * 0.22;
          leanBack = -0.12;
        }
        rightArmPivot.rotation.x = rodPitch;
        rightArmPivot.rotation.z = -0.18;
        rodPivot.rotation.x = -0.18;
        bodyGroup.rotation.x = leanBack;
      } else {
        bodyGroup.rotation.x = 0;
        rightArmPivot.rotation.x = -swing;
        rightArmPivot.rotation.z =
          -(hopEnergy > 0.1 ? Math.sin(hopPhase * 2) * 0.55 : isInspecting ? 0.24 : 0) -
          (umbrellaGroup.visible ? 0.32 : 0);
      }

      // Blinking + sleepy eyelids
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkTimer = 2.8 + Math.random() * 2.6;
        blinkAmount = 1.0;
      }
      if (blinkAmount > 0) {
        blinkAmount = Math.max(0, blinkAmount - dt * 6.5);
      }
      const sleepyDrop = currentMood === "sleepy" ? 0.34 : currentMood === "chill" ? 0.12 : 0;
      const lidClose = Math.max(sleepyDrop, Math.sin(blinkAmount * Math.PI));
      const lidRot = THREE.MathUtils.lerp(-Math.PI * 0.46, 0.02, lidClose);
      leftEyelid.rotation.x = lidRot;
      rightEyelid.rotation.x = lidRot;

      // Lantern light tracking
      lanternCurrent += (lanternTarget - lanternCurrent) * Math.min(1, dt * 4);
      const flicker = 0.93 + Math.sin(elapsed * 9.5) * 0.04 + Math.cos(elapsed * 14.3) * 0.03;
      lanternPointLight.intensity = lanternCurrent * flicker;
      lanternBodyMat.emissiveIntensity = 0.8 + lanternCurrent * 0.6 * flicker;
      lanternBody.getWorldPosition(lanternLightPos);
      if (lanternGroup.visible) {
        lanternGroup.rotation.z = Math.sin(elapsed * 2.6) * (0.05 + windAmt * 0.1);
      }

      // Floating pet hearts
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life += dt;
        const p = b.life / b.maxLife;
        if (p >= 1) {
          burstGroup.remove(b.mesh);
          (b.mesh.material as THREE.Material).dispose();
          bursts.splice(i, 1);
          continue;
        }
        b.mesh.position.addScaledVector(b.vel, dt);
        b.vel.y -= dt * 0.45;
        b.mesh.rotation.y += dt * 2.8;
        const sc = (1 - Math.pow(p, 2)) * 1.1;
        b.mesh.scale.setScalar(Math.max(0.01, sc));
      }
    },
    dispose() {
      disposed = true;
      for (const b of bursts) {
        burstGroup.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
      }
      bursts.length = 0;
    },
  };
}
