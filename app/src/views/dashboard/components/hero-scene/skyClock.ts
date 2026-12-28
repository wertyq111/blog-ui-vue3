import * as THREE from "three";
import type { WeatherMode, WeatherPreset } from "./weatherConfig";

export interface SkyClockHandle {
  group: THREE.Group;
  applyWeather: (preset: WeatherPreset) => void;
  pulse: () => void;
  flashLightning: () => void;
  update: (dt: number, elapsed: number, preset: WeatherPreset) => void;
}

/** Procedural circular brushed metal bump texture for champagne brass bezel & gimbals */
function makeBrushedBrassBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  for (let i = 0; i < 420; i++) {
    const r = 16 + ((i * 73) % 108);
    const a0 = ((i * 19) % 360) * (Math.PI / 180);
    const span = 0.35 + ((i * 11) % 10) * 0.12;
    const lum = 108 + ((i * 29) % 44);
    ctx.strokeStyle = `rgb(${lum},${lum},${lum})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a0 + span);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Turned double-stepped pocket-watch case geometry (lathe profile around Y, rotated to Z front) */
function makeWatchCaseLatheGeo(radius: number): THREE.BufferGeometry {
  const r = radius;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.22),
    new THREE.Vector2(r * 0.68, -0.21),
    new THREE.Vector2(r * 0.96, -0.14),
    new THREE.Vector2(r * 1.07, -0.05),
    new THREE.Vector2(r * 1.09, 0.04),
    new THREE.Vector2(r * 1.03, 0.09),
    new THREE.Vector2(r * 0.985, 0.115),
    new THREE.Vector2(r * 0.93, 0.128),
    new THREE.Vector2(r * 0.885, 0.06),
    new THREE.Vector2(r * 0.87, 0.015),
  ];
  const geo = new THREE.LatheGeometry(pts, 64);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted vintage onion crown lathe profile */
function makeOnionCrownGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.078, 0.0),
    new THREE.Vector2(0.086, 0.035),
    new THREE.Vector2(0.062, 0.055),
    new THREE.Vector2(0.112, 0.115),
    new THREE.Vector2(0.118, 0.165),
    new THREE.Vector2(0.088, 0.218),
    new THREE.Vector2(0.036, 0.248),
    new THREE.Vector2(0.044, 0.272),
    new THREE.Vector2(0.0, 0.285),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
}

/** Faceted sapphire teardrop pendant geometry */
function makeTeardropGemGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.18),
    new THREE.Vector2(0.036, 0.12),
    new THREE.Vector2(0.088, 0.025),
    new THREE.Vector2(0.108, -0.06),
    new THREE.Vector2(0.088, -0.145),
    new THREE.Vector2(0.044, -0.195),
    new THREE.Vector2(0.0, -0.215),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.0, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

/** Carved 5-point bevel star geometry */
function makeStarGeo(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSize: depth * 0.25,
    bevelThickness: depth * 0.25,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/** Ornate filigree clock hand geometry extending +Y from pivot at (0,0) */
function makeFiligreeHandGeo(length: number, width: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -length * 0.16);
  s.quadraticCurveTo(width * 0.75, -length * 0.05, width * 0.42, length * 0.28);
  s.quadraticCurveTo(width * 1.15, length * 0.56, width * 0.28, length * 0.78);
  s.lineTo(0, length);
  s.lineTo(-width * 0.28, length * 0.78);
  s.quadraticCurveTo(-width * 1.15, length * 0.56, -width * 0.42, length * 0.28);
  s.quadraticCurveTo(-width * 0.75, -length * 0.05, 0, -length * 0.16);

  // Decorative pierced eyelet near upper swell
  const hole = new THREE.Path();
  hole.absellipse(0, length * 0.56, width * 0.34, length * 0.09, 0, Math.PI * 2, false, 0);
  s.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

export function createSkyClock(): SkyClockHandle {
  const group = new THREE.Group();
  group.name = "sky-clock";
  group.position.set(0, 5.25, -1.05);

  const tiltWrap = new THREE.Group();
  tiltWrap.rotation.x = -0.14;
  group.add(tiltWrap);

  const radius = 1.06;
  const effectRadius = 1.38;

  // ==========================================
  // 1. PBR Materials (derived from reference extraction palette)
  // ==========================================
  const brassBumpTex = makeBrushedBrassBumpTexture();
  const brassMat = new THREE.MeshStandardMaterial({
    color: "#d4b986",
    roughness: 0.27,
    metalness: 0.84,
    bumpMap: brassBumpTex,
    bumpScale: 0.004,
  });
  const warmGoldMat = new THREE.MeshStandardMaterial({
    color: "#e6c36d",
    roughness: 0.2,
    metalness: 0.9,
  });
  const silverMoonMat = new THREE.MeshStandardMaterial({
    color: "#edf3f9",
    roughness: 0.18,
    metalness: 0.88,
  });
  const enamelTealMat = new THREE.MeshStandardMaterial({
    color: "#158f83",
    emissive: new THREE.Color("#0e5d56"),
    emissiveIntensity: 0.22,
    roughness: 0.14,
    metalness: 0.18,
  });
  const mintLeafMat = new THREE.MeshStandardMaterial({
    color: "#8ce0b8",
    roughness: 0.42,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: "#434a35",
    roughness: 0.35,
    metalness: 0.55,
  });
  const gemMat = new THREE.MeshStandardMaterial({
    color: "#6be2ef",
    emissive: new THREE.Color("#29b9cc"),
    emissiveIntensity: 0.45,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.9,
  });
  const secondHandMat = new THREE.MeshStandardMaterial({
    color: "#ef5f4b",
    emissive: new THREE.Color("#e84934"),
    emissiveIntensity: 0.35,
    roughness: 0.24,
    metalness: 0.25,
  });

  // ==========================================
  // 2. Macro Body: Stepped Lathe Case + Outer Bezel Rim + 48 Instanced Micro-Rivets
  // ==========================================
  const caseMesh = new THREE.Mesh(makeWatchCaseLatheGeo(radius), brassMat);
  caseMesh.castShadow = true;
  tiltWrap.add(caseMesh);

  // Subtle champagne inner bezel chamfer torus
  const innerBezel = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.935, 0.026, 12, 64),
    warmGoldMat
  );
  innerBezel.position.z = 0.098;
  tiltWrap.add(innerBezel);

  // 48 instanced metallic micro-rivets along the stepped outer bezel ring
  const rivetCount = 48;
  const rivetGeo = new THREE.SphereGeometry(0.017, 8, 6);
  const rivetInst = new THREE.InstancedMesh(rivetGeo, warmGoldMat, rivetCount);
  const rivetDummy = new THREE.Object3D();
  for (let i = 0; i < rivetCount; i++) {
    const a = (i / rivetCount) * Math.PI * 2;
    rivetDummy.position.set(Math.cos(a) * (radius * 1.005), Math.sin(a) * (radius * 1.005), 0.105);
    rivetDummy.updateMatrix();
    rivetInst.setMatrixAt(i, rivetDummy.matrix);
  }
  rivetInst.instanceMatrix.needsUpdate = true;
  tiltWrap.add(rivetInst);

  // ==========================================
  // 3. Cardinal Emerald Enamel Lugs (North, South, East, West)
  // ==========================================
  const lugBodyGeo = new THREE.BoxGeometry(0.24, 0.15, 0.21);
  const lugTrimGeo = new THREE.BoxGeometry(0.265, 0.032, 0.23);
  const lugRidgeGeo = new THREE.BoxGeometry(0.18, 0.014, 0.22);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const lugGroup = new THREE.Group();
    lugGroup.rotation.z = ang;

    const lugMain = new THREE.Mesh(lugBodyGeo, enamelTealMat);
    lugMain.position.set(0, radius * 1.06, -0.01);
    lugMain.castShadow = true;

    const rimBot = new THREE.Mesh(lugTrimGeo, brassMat);
    rimBot.position.set(0, radius * 0.995, -0.01);

    const rimTop = new THREE.Mesh(lugTrimGeo, brassMat);
    rimTop.position.set(0, radius * 1.125, -0.01);

    const ridge = new THREE.Mesh(lugRidgeGeo, warmGoldMat);
    ridge.position.set(0, radius * 1.06, -0.01);

    lugGroup.add(lugMain, rimBot, rimTop, ridge);
    tiltWrap.add(lugGroup);
  }

  // ==========================================
  // 4. Outer Astronomical Armillary Gimbal Rings + Sun / Crescent / Stars
  // ==========================================
  // Fixed cardinal support cradle ring connecting the 4 emerald lugs
  const cardinalGimbal = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.175, 0.025, 12, 72),
    brassMat
  );
  cardinalGimbal.castShadow = true;
  tiltWrap.add(cardinalGimbal);

  // Side swivel pivots on East/West cardinal points
  for (const sx of [-1, 1]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10), warmGoldMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(sx * radius * 1.19, 0, -0.01);
    tiltWrap.add(pin);
  }

  // Tilted dynamic gimbal ring A carrying the miniature Sun & Star beads
  const gimbalRingAGroup = new THREE.Group();
  gimbalRingAGroup.rotation.set(0.58, -0.26, 0.34);
  const gimbalTorusA = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.26, 0.02, 10, 72),
    warmGoldMat
  );
  gimbalTorusA.castShadow = true;
  gimbalRingAGroup.add(gimbalTorusA);

  // Miniature sculpted Sun charm on Gimbal A
  const sunCharm = new THREE.Group();
  sunCharm.position.set(radius * 1.26 * Math.cos(-0.68), radius * 1.26 * Math.sin(-0.68), 0);
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), warmGoldMat);
  sunCharm.add(sunCore);
  const flareGeo = new THREE.ConeGeometry(0.018, 0.058, 6);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const flare = new THREE.Mesh(flareGeo, warmGoldMat);
    flare.position.set(Math.cos(a) * 0.082, Math.sin(a) * 0.082, 0);
    flare.rotation.z = a - Math.PI / 2;
    sunCharm.add(flare);
  }
  gimbalRingAGroup.add(sunCharm);

  // 2 carved five-point stars along Gimbal A
  const starGeo = makeStarGeo(0.06, 0.026, 0.022);
  for (const starAng of [0.16, Math.PI * 1.18]) {
    const starMesh = new THREE.Mesh(starGeo, warmGoldMat);
    starMesh.position.set(radius * 1.26 * Math.cos(starAng), radius * 1.26 * Math.sin(starAng), 0);
    gimbalRingAGroup.add(starMesh);
  }
  tiltWrap.add(gimbalRingAGroup);

  // Counter-tilted gimbal ring B carrying the silver Crescent Moon & star
  const gimbalRingBGroup = new THREE.Group();
  gimbalRingBGroup.rotation.set(-0.48, 0.42, -0.45);
  const gimbalTorusB = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.21, 0.015, 8, 68),
    brassMat
  );
  gimbalRingBGroup.add(gimbalTorusB);

  const crescentShape = new THREE.Shape();
  crescentShape.absarc(0, 0, 0.088, -Math.PI * 0.46, Math.PI * 0.46, true);
  crescentShape.absarc(0.036, 0, 0.072, Math.PI * 0.46, -Math.PI * 0.46, false);
  const crescentGeo = new THREE.ExtrudeGeometry(crescentShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 2,
  });
  crescentGeo.center();
  const silverCrescent = new THREE.Mesh(crescentGeo, silverMoonMat);
  silverCrescent.position.set(radius * 1.21 * Math.cos(-2.12), radius * 1.21 * Math.sin(-2.12), 0);
  silverCrescent.rotation.z = 0.65;
  gimbalRingBGroup.add(silverCrescent);
  tiltWrap.add(gimbalRingBGroup);

  // ==========================================
  // 5. Top Fluted Pocket-Watch Crown & Sculpted Leaf Weathervane
  // ==========================================
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, radius * 1.175, -0.01);
  tiltWrap.add(crownGroup);

  const onionCrown = new THREE.Mesh(makeOnionCrownGeo(), brassMat);
  onionCrown.castShadow = true;
  crownGroup.add(onionCrown);

  // Vertical decorative flutes on onion crown
  for (let f = 0; f < 10; f++) {
    const a = (f / 10) * Math.PI * 2;
    const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.13, 6), warmGoldMat);
    flute.position.set(Math.cos(a) * 0.105, 0.145, Math.sin(a) * 0.105);
    crownGroup.add(flute);
  }

  // Spinning Weathervane Assembly above crown
  const weathervanePivot = new THREE.Group();
  weathervanePivot.position.set(0, 0.32, 0);
  crownGroup.add(weathervanePivot);

  const vaneMast = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.16, 8), warmGoldMat);
  vaneMast.position.y = 0.02;
  const vaneBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), warmGoldMat);
  vaneBar.rotation.z = Math.PI / 2;
  vaneBar.position.y = 0.05;
  const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.08, 6), mintLeafMat);
  arrowHead.rotation.z = Math.PI / 2;
  arrowHead.position.set(-0.18, 0.05, 0);
  const arrowTail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.014), warmGoldMat);
  arrowTail.position.set(0.16, 0.05, 0);

  // Carved mint leaf crest on top of weathervane
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.075, 0.03, 0.088, 0.13, 0.015, 0.21);
  leafShape.bezierCurveTo(-0.065, 0.14, -0.072, 0.04, 0, 0);
  const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSize: 0.005,
    bevelThickness: 0.005,
    bevelSegments: 2,
  });
  leafGeo.translate(0, 0, -0.009);
  const topLeaf = new THREE.Mesh(leafGeo, mintLeafMat);
  topLeaf.position.set(0, 0.075, 0);
  topLeaf.rotation.z = -0.18;
  topLeaf.castShadow = true;

  weathervanePivot.add(vaneMast, vaneBar, arrowHead, arrowTail, topLeaf);

  // ==========================================
  // 6. Bottom Brass Scrollwork Cradle & Sapphire Teardrop Pendant
  // ==========================================
  const pendantPivot = new THREE.Group();
  pendantPivot.position.set(0, -radius * 1.185, -0.01);
  tiltWrap.add(pendantPivot);

  const bailRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 18), brassMat);
  bailRing.position.y = -0.04;
  const scrollLeft = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.014, 8, 16, Math.PI * 1.4),
    warmGoldMat
  );
  scrollLeft.position.set(-0.048, -0.12, 0);
  scrollLeft.rotation.z = 0.5;
  const scrollRight = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.014, 8, 16, Math.PI * 1.4),
    warmGoldMat
  );
  scrollRight.position.set(0.048, -0.12, 0);
  scrollRight.rotation.z = Math.PI - 0.5;

  const gemMesh = new THREE.Mesh(makeTeardropGemGeo(), gemMat);
  gemMesh.position.y = -0.22;
  gemMesh.castShadow = true;

  const gemBezelCollar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 10, 28), warmGoldMat);
  gemBezelCollar.scale.set(0.95, 1.58, 0.85);
  gemBezelCollar.position.y = -0.245;

  pendantPivot.add(bailRing, scrollLeft, scrollRight, gemMesh, gemBezelCollar);

  // ==========================================
  // 7. Mother-of-Pearl Dial + 3D Metallic Hour Indices + Filigree Hands + Domed Glass
  // ==========================================
  const DIAL_LOGICAL = 1024;
  const dialCanvas = document.createElement("canvas");
  dialCanvas.width = 512;
  dialCanvas.height = 512;
  const dialCtx = dialCanvas.getContext("2d")!;
  dialCtx.setTransform(0.5, 0, 0, 0.5, 0, 0);
  const dialTex = new THREE.CanvasTexture(dialCanvas);
  dialTex.colorSpace = THREE.SRGBColorSpace;
  dialTex.anisotropy = 4;

  const dialMat = new THREE.MeshStandardMaterial({
    map: dialTex,
    roughness: 0.42,
    metalness: 0.08,
    emissive: new THREE.Color("#ffffff"),
    emissiveMap: dialTex,
    emissiveIntensity: 0.14,
  });
  const dialDisc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.9, 64), dialMat);
  dialDisc.position.z = 0.022;
  tiltWrap.add(dialDisc);

  // 12 sculpted 3D bevel gold hour markers (12 o'clock features twin parallel bars like the reference!)
  const indexGeo = new THREE.BoxGeometry(0.036, 0.125, 0.022);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const mx = Math.sin(a) * radius * 0.745;
    const my = Math.cos(a) * radius * 0.745;
    if (i === 0) {
      for (const offset of [-0.032, 0.032]) {
        const bar = new THREE.Mesh(indexGeo, warmGoldMat);
        bar.position.set(offset, radius * 0.745, 0.034);
        tiltWrap.add(bar);
      }
    } else {
      const bar = new THREE.Mesh(indexGeo, warmGoldMat);
      bar.position.set(mx, my, 0.034);
      bar.rotation.z = -a;
      tiltWrap.add(bar);
    }
  }

  // Ornate pierced filigree golden Hour & Minute hands + coral-red Second hand
  const hourPivot = new THREE.Group();
  hourPivot.position.z = 0.056;
  const hourMesh = new THREE.Mesh(makeFiligreeHandGeo(0.45, 0.075, 0.016), warmGoldMat);
  hourPivot.add(hourMesh);
  tiltWrap.add(hourPivot);

  const minPivot = new THREE.Group();
  minPivot.position.z = 0.072;
  const minMesh = new THREE.Mesh(makeFiligreeHandGeo(0.66, 0.06, 0.014), warmGoldMat);
  minPivot.add(minMesh);
  tiltWrap.add(minPivot);

  const secPivot = new THREE.Group();
  secPivot.position.z = 0.088;
  const secMesh = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.78, 0.012), secondHandMat);
  secMesh.position.y = 0.24;
  secPivot.add(secMesh);
  tiltWrap.add(secPivot);

  const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.032, 20), warmGoldMat);
  centerCap.rotation.x = Math.PI / 2;
  centerCap.position.z = 0.092;
  tiltWrap.add(centerCap);

  // Subtle convex translucent crystal watch glass
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.925, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.2),
    new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: 0.16,
      roughness: 0.04,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45,
      depthWrite: false,
    })
  );
  glass.rotation.x = Math.PI / 2;
  glass.position.z = -0.66;
  tiltWrap.add(glass);

  // ==========================================
  // 8. 12 Unique Weather Effects orbiting smoothly outside the Armillary Ring
  // ==========================================
  const fxRoot = new THREE.Group();
  tiltWrap.add(fxRoot);

  // A. Sunny: 12 sculpted golden sun-ray petals
  const sunRaysGroup = new THREE.Group();
  const sunRayMat = new THREE.MeshStandardMaterial({
    color: "#ffd55a",
    emissive: new THREE.Color("#ffab2e"),
    emissiveIntensity: 0.55,
    roughness: 0.28,
  });
  const rayGeo = new THREE.ConeGeometry(0.088, 0.25, 10);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = new THREE.Mesh(rayGeo, sunRayMat);
    r.position.set(Math.cos(a) * (effectRadius + 0.16), Math.sin(a) * (effectRadius + 0.16), -0.02);
    r.rotation.z = a - Math.PI / 2;
    sunRaysGroup.add(r);
  }
  fxRoot.add(sunRaysGroup);

  // B. Partly Cloudy: 3 mini puffy 3D cloudlets gliding softly on upper shoulders (keeping bottom pendant clear)
  const clockCloudsGroup = new THREE.Group();
  const miniCloudMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.78 });
  const miniClouds: { g: THREE.Group; baseAngle: number }[] = [];
  const cloudAngles = [0.42, 2.68, 3.02];
  for (let i = 0; i < 3; i++) {
    const cg = new THREE.Group();
    for (const [cx, cy, s] of [
      [0, 0, 0.125],
      [-0.095, -0.03, 0.09],
      [0.095, -0.02, 0.095],
    ]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 10), miniCloudMat);
      m.position.set(cx, cy, 0);
      cg.add(m);
    }
    const baseAngle = cloudAngles[i];
    cg.position.set(
      Math.cos(baseAngle) * (effectRadius + 0.06),
      Math.sin(baseAngle) * (effectRadius + 0.06),
      0.1
    );
    clockCloudsGroup.add(cg);
    miniClouds.push({ g: cg, baseAngle });
  }
  fxRoot.add(clockCloudsGroup);

  // C. Cloudy / Haze Aura Ring
  const haloMat = new THREE.MeshBasicMaterial({
    color: "#dfe8f2",
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(effectRadius + 0.04, effectRadius + 0.26, 48),
    haloMat
  );
  haloRing.position.z = -0.03;
  fxRoot.add(haloRing);

  // D. Rain / HeavyRain: crystal water beads & falling droplets
  const rainDropsGroup = new THREE.Group();
  // Avoid transmission > 0 so Three.js does not allocate a full-screen transmission RenderTarget and double-render the scene
  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: "#9ce0ff",
    emissive: new THREE.Color("#4db8ff"),
    emissiveIntensity: 0.35,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.82,
  });
  const pearls: { mesh: THREE.Mesh; x: number; phase: number; speed: number }[] = [];
  const pearlGeo = new THREE.SphereGeometry(0.052, 10, 10);
  pearlGeo.scale(0.82, 1.35, 0.82);
  for (let i = 0; i < 8; i++) {
    const pm = new THREE.Mesh(pearlGeo, pearlMat);
    const x = -0.84 + i * 0.24;
    rainDropsGroup.add(pm);
    pearls.push({ mesh: pm, x, phase: Math.random(), speed: 0.9 + Math.random() * 0.6 });
  }
  fxRoot.add(rainDropsGroup);

  // E. Thunder: jagged electric spark arcs crackling around outer gimbal
  const sparkGroup = new THREE.Group();
  const sparkMat = new THREE.LineBasicMaterial({
    color: "#99e2ff",
    transparent: true,
    opacity: 0.95,
  });
  const sparkLines: THREE.Line[] = [];
  for (let s = 0; s < 4; s++) {
    const pts = Array.from({ length: 6 }, () => new THREE.Vector3());
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(geo, sparkMat);
    sparkGroup.add(line);
    sparkLines.push(line);
  }
  fxRoot.add(sparkGroup);

  // F. Snow: 6 sculpted 3D crystal stars orbiting outside armillary ring
  const snowGroup = new THREE.Group();
  const snowMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    emissive: new THREE.Color("#bfe8ff"),
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const flake = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.026), snowMat);
      bar.rotation.z = (k * Math.PI) / 3;
      flake.add(bar);
    }
    flake.position.set(
      Math.cos(a) * (effectRadius + 0.14),
      Math.sin(a) * (effectRadius + 0.14),
      0.06
    );
    snowGroup.add(flake);
  }
  fxRoot.add(snowGroup);

  // G. Wind: twin slanted velocity ribbons
  const windGroup = new THREE.Group();
  const windRingMat = new THREE.MeshBasicMaterial({
    color: "#9ef8ec",
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const windRingA = new THREE.Mesh(
    new THREE.TorusGeometry(effectRadius + 0.14, 0.02, 8, 48, Math.PI * 1.35),
    windRingMat
  );
  windRingA.rotation.x = 0.28;
  const windRingB = new THREE.Mesh(
    new THREE.TorusGeometry(effectRadius + 0.26, 0.016, 8, 48, Math.PI * 1.15),
    windRingMat
  );
  windRingB.rotation.set(-0.24, 0, Math.PI);
  windGroup.add(windRingA, windRingB);
  fxRoot.add(windGroup);

  // H. Rainbow: custom 360 prismatic ring shader
  const rainbowRing = new THREE.Mesh(
    new THREE.RingGeometry(effectRadius + 0.04, effectRadius + 0.28, 64),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vPos;
        void main() {
          float ang = atan(vPos.y, vPos.x) + uTime * 0.65;
          vec3 col = 0.55 + 0.42 * cos(ang + vec3(0.0, 2.094, 4.188));
          float r = length(vPos);
          float band = smoothstep(${(effectRadius + 0.04).toFixed(2)}, ${(effectRadius + 0.1).toFixed(2)}, r)
                     * (1.0 - smoothstep(${(effectRadius + 0.22).toFixed(2)}, ${(effectRadius + 0.28).toFixed(2)}, r));
          gl_FragColor = vec4(col, band * 0.78);
        }
      `,
    })
  );
  rainbowRing.position.z = -0.02;
  fxRoot.add(rainbowRing);

  // I. Sakura: 4 pink 5-petal blossoms perched along armillary cradle
  const sakuraGroup = new THREE.Group();
  const sPetalMat = new THREE.MeshStandardMaterial({ color: "#ffa2c4", roughness: 0.45 });
  const sCoreMat = new THREE.MeshStandardMaterial({ color: "#ffe382", roughness: 0.38 });
  const sPetalGeo = new THREE.SphereGeometry(0.055, 8, 8);
  sPetalGeo.scale(1, 1.35, 0.35);
  for (const ang of [0.55, 2.25, 3.65, 5.2]) {
    const fl = new THREE.Group();
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      const pm = new THREE.Mesh(sPetalGeo, sPetalMat);
      pm.position.set(Math.cos(pa) * 0.065, Math.sin(pa) * 0.065, 0);
      pm.rotation.z = pa - Math.PI / 2;
      fl.add(pm);
    }
    fl.add(new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), sCoreMat));
    fl.position.set(Math.cos(ang) * (radius * 1.18), Math.sin(ang) * (radius * 1.18), 0.07);
    sakuraGroup.add(fl);
  }
  fxRoot.add(sakuraGroup);

  // J. Night: Golden stars & crescent aura around armillary
  const nightGroup = new THREE.Group();
  const moonGoldMat = new THREE.MeshStandardMaterial({
    color: "#ffe37b",
    emissive: new THREE.Color("#ffb638"),
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), moonGoldMat);
    star.position.set(
      Math.cos(a) * (effectRadius + 0.14),
      Math.sin(a) * (effectRadius + 0.14),
      0.04
    );
    nightGroup.add(star);
  }
  fxRoot.add(nightGroup);

  // State tracking
  let currentWeather: WeatherMode = "partlyCloudy";
  let currentPreset: WeatherPreset | null = null;
  let lastMinuteKey = "";
  let pulseTimer = 0;
  let sparkTimer = 0;
  let flashBoost = 0;
  const tzOffsetMs = new Date().getTimezoneOffset() * 60_000;

  function redrawDial(preset: WeatherPreset, hhmm: string) {
    const w = DIAL_LOGICAL;
    const h = DIAL_LOGICAL;
    const cx = w / 2;
    const cy = h / 2;
    dialCtx.clearRect(0, 0, w, h);

    // Mother-of-pearl iridescent dial backdrop
    const grad = dialCtx.createRadialGradient(cx - 80, cy - 90, 40, cx, cy, w * 0.48);
    if (preset.isNight) {
      grad.addColorStop(0, "#2b3b75");
      grad.addColorStop(0.55, preset.clockDialTop);
      grad.addColorStop(1, preset.clockDialBottom);
    } else {
      grad.addColorStop(0, "#fffdf6");
      grad.addColorStop(0.65, preset.clockDialTop);
      grad.addColorStop(0, "#fbf1dd");
      grad.addColorStop(0.62, "#f0dfc0");
      grad.addColorStop(1, "#dac49f");
    }
    dialCtx.fillStyle = grad;
    dialCtx.beginPath();
    dialCtx.arc(cx, cy, w * 0.49, 0, Math.PI * 2);
    dialCtx.fill();

    // Richer iridescent mother-of-pearl pastel shimmer washes (daytime)
    if (!preset.isNight) {
      const shimmerPink = dialCtx.createRadialGradient(cx + 85, cy + 45, 10, cx + 85, cy + 45, 240);
      shimmerPink.addColorStop(0, "rgba(244, 162, 190, 0.62)");
      shimmerPink.addColorStop(1, "rgba(244, 162, 190, 0)");
      dialCtx.fillStyle = shimmerPink;
      dialCtx.beginPath();
      dialCtx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
      dialCtx.fill();

      const shimmerMint = dialCtx.createRadialGradient(
        cx + 140,
        cy - 55,
        8,
        cx + 140,
        cy - 55,
        200
      );
      shimmerMint.addColorStop(0, "rgba(136, 218, 186, 0.56)");
      shimmerMint.addColorStop(1, "rgba(136, 218, 186, 0)");
      dialCtx.fillStyle = shimmerMint;
      dialCtx.beginPath();
      dialCtx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
      dialCtx.fill();
    }

    // Outer brass minute-bead track (60 delicate pearls around inner bezel)
    for (let i = 0; i < 60; i++) {
      const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const dotR = i % 5 === 0 ? 5.2 : 2.8;
      const rad = w * 0.442;
      dialCtx.fillStyle = preset.isNight ? "rgba(255, 228, 146, 0.85)" : "rgba(148, 112, 46, 0.9)";
      dialCtx.beginPath();
      dialCtx.arc(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, dotR, 0, Math.PI * 2);
      dialCtx.fill();
    }

    // Celestial golden astrolabe inner tracks + etched micro stars
    dialCtx.strokeStyle = preset.isNight ? "rgba(255, 226, 138, 0.78)" : "rgba(162, 116, 42, 0.86)";
    dialCtx.lineWidth = 4.6;
    for (const ringR of [w * 0.258, w * 0.224, w * 0.145]) {
      dialCtx.beginPath();
      dialCtx.arc(cx, cy, ringR, 0, Math.PI * 2);
      dialCtx.stroke();
    }

    // Eccentric intersecting celestial orbit arc (like reference dial center etching)
    dialCtx.strokeStyle = preset.isNight ? "rgba(255, 226, 138, 0.62)" : "rgba(162, 116, 42, 0.7)";
    dialCtx.lineWidth = 3.2;
    dialCtx.beginPath();
    dialCtx.arc(cx + 18, cy - 16, w * 0.165, 0, Math.PI * 2);
    dialCtx.stroke();

    // Small etched golden starlets around celestial ring
    dialCtx.fillStyle = preset.isNight ? "#ffe494" : "#b89042";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sx = cx + Math.cos(a) * w * 0.238;
      const sy = cy + Math.sin(a) * w * 0.238;
      dialCtx.beginPath();
      dialCtx.arc(sx, sy, i % 3 === 0 ? 4.5 : 2.6, 0, Math.PI * 2);
      dialCtx.fill();
    }

    // Clean luminous recessed HH:MM aperture window at 6 o'clock sub-dial (subtle & crisp)
    const winW = 248;
    const winH = 84;
    const winX = cx - winW / 2;
    const winY = cy + 165;
    dialCtx.fillStyle = preset.isNight ? "rgba(20, 32, 74, 0.68)" : "rgba(255, 252, 244, 0.84)";
    dialCtx.beginPath();
    dialCtx.roundRect(winX, winY, winW, winH, 22);
    dialCtx.fill();
    dialCtx.strokeStyle = preset.isNight ? "rgba(255, 228, 146, 0.55)" : "rgba(190, 156, 86, 0.5)";
    dialCtx.lineWidth = 3.5;
    dialCtx.stroke();

    dialCtx.fillStyle = preset.isNight ? "#fff4d2" : "#2e484a";
    dialCtx.font = '800 58px ui-rounded, "PingFang SC", sans-serif';
    dialCtx.textAlign = "center";
    dialCtx.textBaseline = "middle";
    dialCtx.fillText(hhmm, cx, winY + winH / 2 + 2);

    dialTex.needsUpdate = true;
  }

  function refreshSparks() {
    for (let s = 0; s < sparkLines.length; s++) {
      const baseAngle = Math.random() * Math.PI * 2;
      const posAttr = sparkLines[s].geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < 6; i++) {
        const a = baseAngle + i * 0.17;
        const jitterR = effectRadius + 0.04 + (i % 2 === 0 ? 0.18 : -0.05) + Math.random() * 0.14;
        posAttr.setXYZ(
          i,
          Math.cos(a) * jitterR,
          Math.sin(a) * jitterR,
          0.06 + (Math.random() - 0.5) * 0.08
        );
      }
      posAttr.needsUpdate = true;
    }
  }

  return {
    group,
    applyWeather(preset) {
      currentWeather = preset.key;
      currentPreset = preset;

      brassMat.color.set(preset.isNight ? "#dfca9b" : "#d4b986");
      enamelTealMat.color.set("#0f8278").lerp(new THREE.Color(preset.clockAccent), 0.35);
      enamelTealMat.emissive.set("#0a4a45");
      enamelTealMat.emissiveIntensity = preset.isNight ? 0.42 : 0.12;
      darkMetalMat.color.set(preset.isNight ? "#242c44" : "#434a35");
      gemMat.emissiveIntensity = preset.isNight ? 0.85 : 0.42;
      dialMat.emissiveIntensity = preset.isNight ? 0.38 : 0.04;

      sunRaysGroup.visible = currentWeather === "sunny";
      clockCloudsGroup.visible = currentWeather === "partlyCloudy";
      haloRing.visible = currentWeather === "cloudy" || currentWeather === "haze";
      haloMat.color.set(currentWeather === "haze" ? "#ffe39d" : "#dce6f2");
      haloMat.opacity = currentWeather === "haze" ? 0.42 : 0.32;
      rainDropsGroup.visible = currentWeather === "rain" || currentWeather === "heavyRain";
      sparkGroup.visible = currentWeather === "thunder";
      snowGroup.visible = currentWeather === "snow";
      windGroup.visible = currentWeather === "wind";
      rainbowRing.visible = currentWeather === "rainbow";
      sakuraGroup.visible = currentWeather === "sakura";
      nightGroup.visible = currentWeather === "night";

      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      lastMinuteKey = hhmm;
      redrawDial(preset, hhmm);
    },
    pulse() {
      pulseTimer = 1.0;
    },
    flashLightning() {
      flashBoost = 1.0;
      refreshSparks();
    },
    update(dt, elapsed, preset) {
      // Gentle aerial float high in center sky
      group.position.y = 5.25 + Math.sin(elapsed * 1.45) * 0.065;
      if (pulseTimer > 0) {
        pulseTimer = Math.max(0, pulseTimer - dt * 1.8);
      }
      const sc = 1 + Math.sin(pulseTimer * Math.PI) * 0.11;
      tiltWrap.scale.setScalar(sc);

      // Smooth astronomical armillary ring precession
      gimbalRingAGroup.rotation.z = 0.34 + Math.sin(elapsed * 0.45) * 0.16;
      gimbalRingAGroup.rotation.y = -0.26 + elapsed * 0.22;
      gimbalRingBGroup.rotation.x = -0.48 + Math.cos(elapsed * 0.38) * 0.14;
      gimbalRingBGroup.rotation.y = 0.42 - elapsed * 0.18;

      // Top leaf weathervane & bottom sapphire crystal pendant respond gently to breeze
      weathervanePivot.rotation.y =
        Math.sin(elapsed * (1.6 + preset.windStrength * 3.8)) * (0.28 + preset.windStrength * 0.55);
      pendantPivot.rotation.z = Math.sin(elapsed * 1.8) * (0.045 + preset.windStrength * 0.08);

      // Real-time filigree watch hands & dial minute text (avoid per-frame Date allocation)
      const nowMs = Date.now();
      const localDaySec = (((nowMs - tzOffsetMs) / 1000) % 86400 + 86400) % 86400;
      const secs = localDaySec % 60;
      const mins = (localDaySec / 60) % 60;
      const hrs = (localDaySec / 3600) % 12;
      hourPivot.rotation.z = -(hrs / 12) * Math.PI * 2;
      minPivot.rotation.z = -(mins / 60) * Math.PI * 2;
      secPivot.rotation.z = -(secs / 60) * Math.PI * 2;

      const curH = Math.floor(localDaySec / 3600);
      const curM = Math.floor((localDaySec % 3600) / 60);
      const hhmm = `${curH < 10 ? "0" : ""}${curH}:${curM < 10 ? "0" : ""}${curM}`;
      if (hhmm !== lastMinuteKey && currentPreset) {
        lastMinuteKey = hhmm;
        redrawDial(currentPreset, hhmm);
      }

      // Per-weather clock effect animations
      if (sunRaysGroup.visible) {
        sunRaysGroup.rotation.z += dt * 0.35;
        sunRayMat.emissiveIntensity = 0.55 + Math.sin(elapsed * 2.8) * 0.18;
      }
      if (clockCloudsGroup.visible) {
        miniClouds.forEach((c, idx) => {
          const a = c.baseAngle + Math.sin(elapsed * 0.9 + idx * 1.7) * 0.14;
          c.g.position.set(
            Math.cos(a) * (effectRadius + 0.04),
            Math.sin(a) * (effectRadius + 0.04),
            0.12
          );
        });
      }
      if (rainDropsGroup.visible) {
        for (const p of pearls) {
          p.phase = (p.phase + dt * p.speed * (preset.rainIntensity + 0.35)) % 1;
          p.mesh.position.set(p.x, -effectRadius + 0.08 - p.phase * 1.3, 0.05);
          p.mesh.scale.setScalar(1 - p.phase * 0.55);
        }
      }
      if (sparkGroup.visible) {
        sparkTimer -= dt;
        if (sparkTimer <= 0) {
          sparkTimer = 0.14;
          refreshSparks();
        }
        flashBoost = Math.max(0, flashBoost - dt * 2.5);
        sparkMat.opacity = 0.55 + Math.sin(elapsed * 22) * 0.35 + flashBoost * 0.4;
      }
      if (snowGroup.visible) {
        snowGroup.rotation.z += dt * 0.25;
      }
      if (windGroup.visible) {
        windRingA.rotation.z -= dt * 2.6;
        windRingB.rotation.z += dt * 2.2;
      }
      if (rainbowRing.visible) {
        (rainbowRing.material as THREE.ShaderMaterial).uniforms.uTime.value = elapsed;
      }
      if (sakuraGroup.visible) {
        sakuraGroup.rotation.z = Math.sin(elapsed * 0.7) * 0.12;
      }
      if (nightGroup.visible) {
        nightGroup.rotation.z = Math.sin(elapsed * 0.5) * 0.05;
      }
    },
  };
}
