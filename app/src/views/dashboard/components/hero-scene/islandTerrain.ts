import * as THREE from "three";
import { makeTimberPlankTextures } from "./textures";
import type { WeatherPreset } from "./weatherConfig";

export interface IslandTerrainHandle {
  group: THREE.Group;
  applyWeather: (preset: WeatherPreset) => void;
  update: (dt: number, elapsed: number, preset: WeatherPreset) => void;
}

/** Organic island coast wobble — matches ocean GLSL shader in diorama.ts exactly */
export function islandCoastWobble(ang: number): number {
  return 1.0 + 0.04 * Math.sin(ang * 3.0 + 0.7) + 0.025 * Math.cos(ang * 5.0 - 1.1);
}

/** Golden-cream sandy beach grain CanvasTexture */
function makeBeachSandTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#efe0b8";
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i++) {
    const x = (i * 197.3) % 512;
    const y = (i * 313.7) % 512;
    const r = 0.8 + (i % 4) * 0.6;
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,250,235,0.28)" : "rgba(188,158,104,0.16)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Tiered sandstone retaining cliff color + bump CanvasTextures (vertical grooves & mossy crevices) */
function makeSandstoneCliffTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);

  const b = document.createElement("canvas");
  b.width = 512;
  b.height = 128;
  const bCtx = b.getContext("2d")!;
  bCtx.setTransform(0.5, 0, 0, 0.5, 0, 0);

  // Horizontal sandstone strata gradient (warm honey beige to wet coastal terracotta base)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, "#dfb987");
  grad.addColorStop(0.35, "#cfa470");
  grad.addColorStop(0.75, "#ba8c59");
  grad.addColorStop(1.0, "#976d42");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = "#888888";
  bCtx.fillRect(0, 0, w, h);

  // Subtle horizontal sedimentary strata bands
  for (let row = 0; row < 10; row++) {
    const ry = 18 + row * 22 + (row % 3) * 4;
    ctx.fillStyle = row % 2 === 0 ? "rgba(255,240,210,0.12)" : "rgba(110,72,38,0.14)";
    ctx.fillRect(0, ry, w, 6);
    bCtx.fillStyle = row % 2 === 0 ? "rgba(215,215,215,0.22)" : "rgba(65,65,65,0.24)";
    bCtx.fillRect(0, ry, w, 4);
  }

  // Carved vertical columnar joints (matches stylized sculpted clay sandstone cliff look)
  const cols = 42;
  const step = w / cols;
  for (let i = 0; i < cols; i++) {
    const x = i * step + Math.sin(i * 2.1) * 5;
    const grooveW = 3 + (i % 3);
    ctx.fillStyle = "rgba(96, 62, 32, 0.34)";
    ctx.fillRect(x, 0, grooveW, h);
    ctx.fillStyle = "rgba(255, 240, 212, 0.22)";
    ctx.fillRect(x + grooveW, 0, 2.5, h);

    bCtx.fillStyle = "#303030";
    bCtx.fillRect(x, 0, grooveW + 1, h);
    bCtx.fillStyle = "#d8d8d8";
    bCtx.fillRect(x + grooveW + 1, 0, 3, h);

    // Subtle moss streaks tucked near top turf overhang & lower crevices
    if (i % 3 === 0) {
      ctx.fillStyle = "rgba(92, 148, 72, 0.38)";
      ctx.beginPath();
      ctx.ellipse(x + 2, 16, 8, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (i % 5 === 1) {
      ctx.fillStyle = "rgba(84, 134, 62, 0.30)";
      ctx.beginPath();
      ctx.ellipse(x, h - 18, 7, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(3, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.repeat.set(3, 1);

  return { map, bumpMap };
}

/** Lush plush meadow plateau CanvasTexture with gentle sandy-meadow building plots & clover speckles */
function makeSculptedMeadowTexture(): THREE.CanvasTexture {
  const s = 1024;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);

  const grad = ctx.createRadialGradient(s * 0.5, s * 0.52, s * 0.08, s * 0.5, s * 0.5, s * 0.52);
  grad.addColorStop(0, "#9be082");
  grad.addColorStop(0.55, "#83cf6e");
  grad.addColorStop(0.86, "#69b75b");
  grad.addColorStop(1.0, "#559f4b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Warm compacted meadow clearings under each of the 4 landmarks + center plaza (like reference plots)
  const plotNorms: [number, number, number][] = [
    [0.5, 0.52, 0.14], // central plaza
    [0.25, 0.34, 0.12], // avatar billboard
    [0.22, 0.65, 0.12], // treehouse
    [0.76, 0.34, 0.12], // cream bakery/doc cottage
    [0.78, 0.64, 0.12], // candy gazebo
  ];
  for (const [nx, ny, nr] of plotNorms) {
    const gx = nx * s;
    const gy = ny * s;
    const pr = nr * s;
    const pGrad = ctx.createRadialGradient(gx, gy, pr * 0.15, gx, gy, pr);
    pGrad.addColorStop(0, "rgba(218, 206, 152, 0.42)");
    pGrad.addColorStop(0.65, "rgba(190, 214, 134, 0.24)");
    pGrad.addColorStop(1, "rgba(155, 224, 130, 0)");
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(gx, gy, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft velvet grass tufts & clover shading
  for (let i = 0; i < 1400; i++) {
    const x = (i * 271.7 + Math.sin(i) * 43) % s;
    const y = (i * 419.3 + Math.cos(i) * 37) % s;
    const rad = 2.0 + (i % 5) * 1.4;
    ctx.fillStyle = i % 3 === 0 ? "rgba(255, 255, 220, 0.08)" : "rgba(48, 114, 48, 0.09)";
    ctx.beginPath();
    ctx.arc(x < 0 ? x + s : x, y < 0 ? y + s : y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Concentric radial cobblestone courtyard CanvasTextures matching island-base-ref.png */
function makeCobblePlazaTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const s = 512;
  const cx = s / 2;
  const cy = s / 2;
  const c = document.createElement("canvas");
  c.width = s;
  c.height = s;
  const ctx = c.getContext("2d")!;

  const b = document.createElement("canvas");
  b.width = s;
  b.height = s;
  const bCtx = b.getContext("2d")!;

  // Mortar bed
  ctx.fillStyle = "#c8ba9f";
  ctx.fillRect(0, 0, s, s);
  bCtx.fillStyle = "#3c3c3c";
  bCtx.fillRect(0, 0, s, s);

  const rings = [
    { r0: 0, r1: 42, count: 1, col: "#e9dfc8" },
    { r0: 47, r1: 92, count: 12, col: "#f1e8d3" },
    { r0: 97, r1: 146, count: 20, col: "#ece2cb" },
    { r0: 151, r1: 202, count: 28, col: "#f3ead6" },
    { r0: 207, r1: 248, count: 34, col: "#e6dac0" },
  ];

  for (let ri = 0; ri < rings.length; ri++) {
    const ring = rings[ri];
    if (ring.count === 1) {
      ctx.fillStyle = ring.col;
      ctx.beginPath();
      ctx.arc(cx, cy, ring.r1, 0, Math.PI * 2);
      ctx.fill();
      bCtx.fillStyle = "#dedede";
      bCtx.beginPath();
      bCtx.arc(cx, cy, ring.r1, 0, Math.PI * 2);
      bCtx.fill();
      continue;
    }

    const angleStep = (Math.PI * 2) / ring.count;
    const offset = (ri % 2) * (angleStep * 0.5);
    const gap = 0.032;
    for (let k = 0; k < ring.count; k++) {
      const a0 = k * angleStep + offset + gap;
      const a1 = (k + 1) * angleStep + offset - gap;
      const tint = (k + ri) % 3 === 0 ? "#efe5ce" : (k + ri) % 3 === 1 ? "#e6dac0" : "#f5eedc";

      const drawSector = (target: CanvasRenderingContext2D, fill: string) => {
        target.fillStyle = fill;
        target.beginPath();
        target.arc(cx, cy, ring.r1, a0, a1);
        target.arc(cx, cy, ring.r0, a1, a0, true);
        target.closePath();
        target.fill();
      };
      drawSector(ctx, tint);
      drawSector(bCtx, (k + ri) % 2 === 0 ? "#e4e4e4" : "#d0d0d0");
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const bumpMap = new THREE.CanvasTexture(b);
  return { map, bumpMap };
}

/** Custom organic sculpted sand beach skirt geometry matching coastline SDF */
function makeOrganicBeachGeo(rx: number, rz: number): THREE.BufferGeometry {
  const segs = 96;
  const rings = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    // Inner margin inside cliff -> outer sandy water shore sloping below sea level
    const scale = THREE.MathUtils.lerp(0.84, 1.03, t);
    const y = THREE.MathUtils.lerp(0.24, -0.14, Math.pow(t, 1.35));
    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const wobble = islandCoastWobble(ang);
      const x = Math.cos(ang) * rx * wobble * scale;
      const z = Math.sin(ang) * rz * wobble * scale;
      positions.push(x, y, z);
      uvs.push((i / segs) * 4, t);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let i = 0; i < segs; i++) {
      const a = r * (segs + 1) + i;
      const b = a + segs + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted vertical-grooved sandstone cliff wall matching organic island curve */
function makeSculptedCliffWallGeo(
  rx: number,
  rz: number,
  yBot: number,
  yTop: number
): THREE.BufferGeometry {
  const segs = 144;
  const rows = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    const y = THREE.MathUtils.lerp(yBot, yTop, v);
    // Subtle outward batter at cliff base
    const batter = THREE.MathUtils.lerp(1.035, 0.992, v);
    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const wobble = islandCoastWobble(ang);
      // Gentle natural columnar vertical fluting along the sandstone rim
      const flute = 1.0 + Math.sin(ang * 28.0) * 0.009 * Math.sin(v * Math.PI);
      // Soft carved recess near southwest staircase gap (~2.18 rad)
      const stairAngleDiff = Math.abs(Math.atan2(Math.sin(ang - 2.18), Math.cos(ang - 2.18)));
      const stairIndent = stairAngleDiff < 0.24 ? (1.0 - stairAngleDiff / 0.24) * 0.045 : 0.0;

      const x = Math.cos(ang) * rx * wobble * batter * flute * (1.0 - stairIndent);
      const z = Math.sin(ang) * rz * wobble * batter * flute * (1.0 - stairIndent);
      positions.push(x, y, z);
      uvs.push(i / segs, 1 - v);
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < segs; i++) {
      const a = r * (segs + 1) + i;
      const b = a + segs + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Organic rounded meadow top + bulging turf overhang lip (top strictly flat at y=0.58 for landmarks) */
function makeMeadowCapAndOverhangGeo(rx: number, rz: number): THREE.BufferGeometry {
  const segs = 128;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Ring profile: center -> flat meadow edge -> puffy turf overhang -> tucked underside against cliff
  const rings = [
    { scale: 0.0, y: 0.58 },
    { scale: 0.55, y: 0.58 },
    { scale: 0.96, y: 0.58 },
    { scale: 1.015, y: 0.568 },
    { scale: 1.028, y: 0.532 },
    { scale: 0.992, y: 0.495 },
  ];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const wobble = islandCoastWobble(ang);
      const lipRipple = r >= 3 ? Math.sin(ang * 19.0) * 0.012 : 0;
      const stairDiff = Math.abs(Math.atan2(Math.sin(ang - 2.18), Math.cos(ang - 2.18)));
      const stairNotch = r >= 2 && stairDiff < 0.19 ? (1 - stairDiff / 0.19) * 0.04 : 0;

      const x = Math.cos(ang) * rx * wobble * (ring.scale - stairNotch);
      const z = Math.sin(ang) * rz * wobble * (ring.scale - stairNotch);
      positions.push(x, ring.y + lipRipple, z);
      uvs.push(0.5 + x / (rx * 2.15), 0.5 + z / (rz * 2.15));
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < segs; i++) {
      const a = r * (segs + 1) + i;
      const b = a + segs + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Elevated peripheral sandstone+turf terrace arc (used on quiet back/side edges without touching buildings) */
function makePerimeterTerraceArc(
  rx: number,
  rz: number,
  angStart: number,
  angEnd: number,
  radialWidth: number,
  height: number,
  cliffMat: THREE.Material,
  grassMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const steps = 22;
  const pts: THREE.Vector2[] = [];

  for (let i = 0; i <= steps; i++) {
    const a = THREE.MathUtils.lerp(angStart, angEnd, i / steps);
    const w = islandCoastWobble(a);
    pts.push(new THREE.Vector2(Math.cos(a) * rx * w, Math.sin(a) * rz * w));
  }
  for (let i = steps; i >= 0; i--) {
    const a = THREE.MathUtils.lerp(angStart, angEnd, i / steps);
    const w = islandCoastWobble(a);
    const inS = 1.0 - radialWidth / rx;
    pts.push(new THREE.Vector2(Math.cos(a) * rx * w * inS, Math.sin(a) * rz * w * inS));
  }

  const shape = new THREE.Shape(pts);
  const cliffGeo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 2,
  });
  cliffGeo.rotateX(Math.PI / 2);
  cliffGeo.translate(0, 0.58 + height, 0);
  const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
  cliffMesh.castShadow = true;
  cliffMesh.receiveShadow = true;

  const capGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelSize: 0.06,
    bevelThickness: 0.05,
    bevelSegments: 2,
  });
  capGeo.rotateX(Math.PI / 2);
  capGeo.translate(0, 0.58 + height + 0.1, 0);
  const capMesh = new THREE.Mesh(capGeo, grassMat);
  capMesh.castShadow = true;
  capMesh.receiveShadow = true;

  g.add(cliffMesh, capMesh);
  return g;
}

/** 3D Coral Starfish ornament for sandy beaches */
function makeStarfishMesh(color: string): THREE.Mesh {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.14 : 0.058;
    const a = (i / 10) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.032,
    bevelEnabled: true,
    bevelSize: 0.014,
    bevelThickness: 0.014,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.58 }));
}

export function createIslandTerrain(): IslandTerrainHandle {
  const group = new THREE.Group();
  group.name = "sculpted-work-island-terrain";

  // 1. Golden Sandy Coastline Skirt
  const sandTex = makeBeachSandTexture();
  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    color: "#ffffff",
    roughness: 0.9,
  });
  const sandSnowColor = new THREE.Color("#e8f2fc");
  const sandDayColor = new THREE.Color("#ffffff");

  const beachMesh = new THREE.Mesh(makeOrganicBeachGeo(6.95, 5.38), sandMat);
  beachMesh.receiveShadow = true;
  group.add(beachMesh);

  // 2. Sculpted Sandstone Retaining Cliff + Mossy Crevices
  const cliffTextures = makeSandstoneCliffTextures();
  const cliffMat = new THREE.MeshStandardMaterial({
    map: cliffTextures.map,
    bumpMap: cliffTextures.bumpMap,
    bumpScale: 0.032,
    roughness: 0.85,
  });
  const cliffWall = new THREE.Mesh(makeSculptedCliffWallGeo(6.32, 4.74, 0.1, 0.56), cliffMat);
  cliffWall.castShadow = true;
  cliffWall.receiveShadow = true;
  group.add(cliffWall);

  // 3. Plush Velvet Meadow Plateau + Rounded Turf Overhang Lip (top strictly at y = 0.58)
  const grassTex = makeSculptedMeadowTexture();
  const grassDayColor = new THREE.Color("#ffffff");
  const grassSnowColor = new THREE.Color("#eef6ff");
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    color: grassDayColor.clone(),
    roughness: 0.82,
  });
  const turfCap = new THREE.Mesh(makeMeadowCapAndOverhangGeo(6.34, 4.76), grassMat);
  turfCap.receiveShadow = true;
  turfCap.castShadow = true;
  group.add(turfCap);

  // 4. Elevated Back & East Perimeter Terraces (safely tucked behind/outside landmarks!)
  // NW gap arc (between avatar-billboard and path portal)
  const nwTerrace = makePerimeterTerraceArc(
    6.24,
    4.68,
    -2.36,
    -1.86,
    0.68,
    0.44,
    cliffMat,
    grassMat
  );
  // NE gap arc (between path portal and doc cottage)
  const neTerrace = makePerimeterTerraceArc(
    6.24,
    4.68,
    -1.24,
    -0.76,
    0.68,
    0.44,
    cliffMat,
    grassMat
  );
  // East rocky coastal step shelf (matching reference right-side outcrop)
  const eastTerrace = makePerimeterTerraceArc(
    6.34,
    4.76,
    -0.1,
    0.24,
    0.6,
    0.28,
    cliffMat,
    grassMat
  );
  group.add(nwTerrace, neTerrace, eastTerrace);

  // 5. Concentric Radial Cobblestone Courtyard + Curved Stepping Paths + SW Beach Stairs
  const plazaTex = makeCobblePlazaTextures();
  const plazaMat = new THREE.MeshStandardMaterial({
    map: plazaTex.map,
    bumpMap: plazaTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.78,
  });
  const plazaRimMat = new THREE.MeshStandardMaterial({ color: "#e5d9bf", roughness: 0.8 });

  const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.54, 0.04, 36), plazaMat);
  plazaDisc.position.set(0, 0.59, 0.15);
  plazaDisc.receiveShadow = true;
  group.add(plazaDisc);

  const plazaTrimRing = new THREE.Mesh(new THREE.TorusGeometry(1.49, 0.042, 8, 42), plazaRimMat);
  plazaTrimRing.rotation.x = Math.PI / 2;
  plazaTrimRing.position.set(0, 0.595, 0.15);
  group.add(plazaTrimRing);

  // Curved sandy-dirt bed trails + irregular stepping stones toward all 4 landmarks & starlight portal
  const dirtMat = new THREE.MeshStandardMaterial({ color: "#dcc99e", roughness: 0.92 });
  const steppingStoneMat = new THREE.MeshStandardMaterial({ color: "#efe6d2", roughness: 0.76 });
  const spokeCurves: [number, number][][] = [
    [
      [-0.9, -0.4],
      [-1.75, -0.82],
      [-2.42, -1.22],
    ],
    [
      [0.9, -0.4],
      [1.75, -0.82],
      [2.48, -1.22],
    ],
    [
      [-1.05, 0.65],
      [-1.95, 0.98],
      [-2.75, 1.28],
    ],
    [
      [1.05, 0.65],
      [1.98, 0.98],
      [2.78, 1.28],
    ],
    [
      [0.05, -0.98],
      [0.1, -1.68],
      [0.14, -2.35],
    ],
    // Path toward SW stone stairs leading down to wooden pier
    [
      [-0.78, 1.15],
      [-1.48, 2.02],
      [-2.18, 2.82],
    ],
  ];

  for (const pts of spokeCurves) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0.588, z)));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.28, 6, false), dirtMat);
    tube.scale.set(1, 0.08, 1);
    tube.position.y = 0.542;
    tube.receiveShadow = true;
    group.add(tube);

    for (let s = 1; s <= 4; s++) {
      const p = curve.getPointAt(s / 4.4);
      const st = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18 + (s % 2) * 0.04, 0.21 + (s % 2) * 0.04, 0.045, 10),
        steppingStoneMat
      );
      st.scale.set(1.15, 1, 0.85);
      st.rotation.y = s * 0.7;
      st.position.set(p.x, 0.592, p.z);
      st.receiveShadow = true;
      group.add(st);
    }
  }

  // Carved 7-step Stone Staircase descending the SW slope toward the pier & sandy shore
  for (let step = 0; step < 7; step++) {
    const t = step / 6;
    const sx = THREE.MathUtils.lerp(-2.35, -3.72, t);
    const sz = THREE.MathUtils.lerp(3.15, 4.22, t);
    const sy = THREE.MathUtils.lerp(0.56, 0.16, t);
    const stairBlock = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.28), steppingStoneMat);
    stairBlock.position.set(sx, sy, sz);
    stairBlock.rotation.y = -0.58;
    stairBlock.castShadow = true;
    stairBlock.receiveShadow = true;
    group.add(stairBlock);
  }

  // 6. Detailed Weathered-Timber 7-Plank Pier Dock (keep exact deck surface height y=0.38 for fishing!)
  const woodTextures = makeTimberPlankTextures("#a87143", "#643e20", 1, 1);
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTextures.map,
    bumpMap: woodTextures.bumpMap,
    bumpScale: 0.02,
    roughness: 0.76,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: "#5c3b22", roughness: 0.8 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: "#d5be8f", roughness: 0.88 });
  const gardenLampMat = new THREE.MeshStandardMaterial({
    color: "#ffeeb2",
    emissive: new THREE.Color("#ffb840"),
    emissiveIntensity: 0.7,
    roughness: 0.25,
  });

  const dockGroup = new THREE.Group();
  dockGroup.position.set(-4.95, 0.2, 3.45);
  dockGroup.rotation.y = -0.68;

  for (const sx of [-0.38, 0.38]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 1.78), darkWoodMat);
    beam.position.set(sx, 0.09, 0.56);
    dockGroup.add(beam);
  }
  for (let p = 0; p < 7; p++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.056, 0.205), woodMat);
    plank.position.set(0, 0.146, -0.18 + p * 0.245);
    plank.rotation.y = (p % 2 === 0 ? 1 : -1) * 0.015;
    plank.castShadow = true;
    plank.receiveShadow = true;
    dockGroup.add(plank);
  }
  for (const [px, pz] of [
    [-0.42, -0.04],
    [0.42, -0.04],
    [-0.42, 0.65],
    [0.42, 0.65],
    [-0.42, 1.32],
    [0.42, 1.32],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.64, 10), darkWoodMat);
    leg.position.set(px, 0.05, pz);
    leg.castShadow = true;
    dockGroup.add(leg);
  }
  // Dock end lantern post & mooring rope coil
  const pierPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 0.64, 8), darkWoodMat);
  pierPost.position.set(0.42, 0.5, 1.32);
  const pierBulb = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), gardenLampMat);
  pierBulb.position.set(0.42, 0.85, 1.32);
  const pierHat = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.075, 10), darkWoodMat);
  pierHat.position.set(0.42, 0.92, 1.32);
  const mooringBollard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.068, 0.26, 10),
    darkWoodMat
  );
  mooringBollard.position.set(-0.42, 0.28, 1.32);
  const mooringRope = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 14), ropeMat);
  mooringRope.rotation.x = Math.PI / 2;
  mooringRope.position.set(-0.42, 0.24, 1.32);
  dockGroup.add(pierPost, pierBulb, pierHat, mooringBollard, mooringRope);
  group.add(dockGroup);

  // 7. Moored Sculpted Wooden Rowboat matching island-base-ref.png
  const boatGroup = new THREE.Group();
  boatGroup.position.set(-5.95, 0.04, 4.38);
  boatGroup.rotation.y = 0.58;

  const boatHull = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.28, 0.25, 16), woodMat);
  boatHull.scale.set(0.76, 1, 1.56);
  boatHull.castShadow = true;
  const boatInside = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.24, 0.2, 14), darkWoodMat);
  boatInside.scale.set(0.7, 1, 1.46);
  boatInside.position.y = 0.04;
  const boatRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.44, 0.036, 8, 22),
    new THREE.MeshStandardMaterial({ color: "#c99662", roughness: 0.65 })
  );
  boatRim.rotation.x = Math.PI / 2;
  boatRim.scale.set(0.76, 1.56, 1);
  boatRim.position.y = 0.13;
  for (const bz of [-0.22, 0.2]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.036, 0.14), woodMat);
    bench.position.set(0, 0.13, bz);
    boatGroup.add(bench);
  }
  boatGroup.add(boatHull, boatInside, boatRim);
  group.add(boatGroup);

  // 8. Coastal Pebble Clusters, Mossy Rocks, Starfish & Shells along Beach Rim
  const boulderMat = new THREE.MeshStandardMaterial({ color: "#b7ad9a", roughness: 0.86 });
  const mossyRockMat = new THREE.MeshStandardMaterial({ color: "#9da28d", roughness: 0.88 });
  const pebbleSpecs: [number, number, number, number, number][] = [
    // South-East beach boulder cluster (reference foreground right!)
    [4.65, 0.18, 3.72, 0.36, 0.72],
    [5.08, 0.14, 3.42, 0.25, 0.68],
    [4.22, 0.13, 3.92, 0.22, 0.65],
    // South-West beach boulders beside stairs
    [-3.48, 0.16, 4.42, 0.32, 0.7],
    [-3.92, 0.13, 4.24, 0.22, 0.65],
    [-1.45, 0.15, 4.72, 0.24, 0.66],
    // Upper cliff-edge mossy stones
    [-4.85, 0.64, 0.65, 0.25, 0.72],
    [4.75, 0.64, 0.45, 0.23, 0.7],
    [-1.35, 0.64, -3.55, 0.27, 0.72],
    [1.65, 0.64, -3.45, 0.22, 0.68],
  ];
  for (let i = 0; i < pebbleSpecs.length; i++) {
    const [rx, ry, rz, rad, sy] = pebbleSpecs[i];
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rad, 1),
      i % 2 === 0 ? boulderMat : mossyRockMat
    );
    rock.scale.set(1.22, sy, 0.98);
    rock.rotation.set(i * 0.4, i * 1.1, 0);
    rock.position.set(rx, ry, rz);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // Sculpted Starfish & Shells on the sandy shore
  for (const [sx, sz, col, rot] of [
    [-4.32, 4.02, "#f27a63", 0.4],
    [3.98, 4.05, "#f48868", -0.5],
    [1.92, 4.65, "#eb6f5a", 1.1],
  ] as const) {
    const sf = makeStarfishMesh(col);
    sf.position.set(sx, 0.135, sz);
    sf.rotation.y = rot;
    group.add(sf);
  }
  const shellMat = new THREE.MeshStandardMaterial({ color: "#fce0e4", roughness: 0.48 });
  for (const [shx, shz] of [
    [-4.68, 3.65],
    [4.38, 3.88],
    [2.32, 4.58],
    [-1.12, 4.78],
  ]) {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 6), shellMat);
    shell.scale.set(1.25, 0.55, 1.0);
    shell.position.set(shx, 0.13, shz);
    group.add(shell);
  }

  // 9. 4 Plaza Garden Lanterns + 2 Wooden Benches
  for (const [lx, lz] of [
    [-1.48, 1.32],
    [1.48, 1.32],
    [-1.42, -0.95],
    [1.42, -0.95],
  ]) {
    const lGroup = new THREE.Group();
    lGroup.position.set(lx, 0.59, lz);
    const lBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.095, 0.1, 8),
      steppingStoneMat
    );
    lBase.position.y = 0.05;
    const lStem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.34, 8), darkWoodMat);
    lStem.position.y = 0.24;
    const lBulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), gardenLampMat);
    lBulb.position.y = 0.43;
    const lHat = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.07, 8), darkWoodMat);
    lHat.position.y = 0.5;
    lGroup.add(lBase, lStem, lBulb, lHat);
    group.add(lGroup);
  }

  for (const [bx, bz, rotY] of [
    [-1.25, 2.52, 0.35],
    [1.25, 2.52, -0.35],
  ] as const) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0.59, bz);
    bench.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.24), woodMat);
    seat.position.y = 0.16;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.045), woodMat);
    back.position.set(0, 0.28, -0.1);
    back.rotation.x = -0.15;
    for (const lx of [-0.24, 0.24]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.2), darkWoodMat);
      leg.position.set(lx, 0.08, 0);
      bench.add(leg);
    }
    bench.add(seat, back);
    group.add(bench);
  }

  // 10. Decorative Stylized Trees & Meadow Flower Shrubs (never blocking landmarks or ring)
  const foliageDay = new THREE.Color("#56bf78");
  const foliageSakura = new THREE.Color("#f6a6c4");
  const foliageSnow = new THREE.Color("#eef7ff");
  const foliageMat = new THREE.MeshStandardMaterial({ color: foliageDay.clone(), roughness: 0.78 });
  const decTrees: { g: THREE.Group; phase: number }[] = [];

  function addDecTree(x: number, z: number, s = 0.85, baseY = 0.58) {
    const tg = new THREE.Group();
    tg.position.set(x, baseY, z);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1 * s, 0.15 * s, 0.75 * s, 10),
      woodMat
    );
    trunk.position.y = 0.36 * s;
    trunk.castShadow = true;
    tg.add(trunk);
    for (const [px, py, pz, r] of [
      [0, 0.94 * s, 0, 0.46 * s],
      [-0.25 * s, 0.8 * s, 0.1 * s, 0.34 * s],
      [0.24 * s, 0.82 * s, -0.06 * s, 0.32 * s],
    ]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), foliageMat);
      m.position.set(px, py, pz);
      m.castShadow = true;
      tg.add(m);
    }
    group.add(tg);
    decTrees.push({ g: tg, phase: Math.random() * 6 });
  }

  addDecTree(-4.95, -0.35, 0.85);
  addDecTree(-1.85, -3.25, 0.8);
  addDecTree(2.05, -3.15, 0.82);
  addDecTree(5.05, -0.15, 0.86);
  addDecTree(0.15, 3.35, 0.78);

  const flowerCols = ["#ff8ea8", "#ffd464", "#8ce4d8", "#ffffff"];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.18;
    const radScale = 0.74 + (i % 3) * 0.08;
    const fx = Math.cos(a) * 5.25 * radScale;
    const fz = Math.sin(a) * 3.55 * radScale;
    const fl = new THREE.Group();
    fl.position.set(fx, 0.59, fz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.18, 6), foliageMat);
    stem.position.y = 0.09;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 6),
      new THREE.MeshStandardMaterial({ color: flowerCols[i % flowerCols.length], roughness: 0.45 })
    );
    head.scale.y = 0.55;
    head.position.y = 0.19;
    fl.add(stem, head);
    group.add(fl);
  }

  return {
    group,
    applyWeather(preset) {
      sandMat.color.copy(sandDayColor).lerp(sandSnowColor, preset.snowGroundMix * 0.65);
      grassMat.color.copy(grassDayColor).lerp(grassSnowColor, preset.snowGroundMix);
      foliageMat.color.copy(foliageDay).lerp(foliageSakura, preset.sakuraIntensity * 0.78);
      if (preset.snowGroundMix > 0.1) {
        foliageMat.color.lerp(foliageSnow, preset.snowGroundMix * 0.58);
      }
      gardenLampMat.emissiveIntensity = preset.isNight
        ? 1.9
        : preset.rainIntensity > 0.2 || preset.hazeOpacity > 0.2
          ? 1.3
          : 0.55;
    },
    update(_dt, elapsed, preset) {
      boatGroup.position.y = 0.04 + Math.sin(elapsed * 2.0) * 0.04;
      boatGroup.rotation.z = Math.sin(elapsed * 1.7) * 0.05;
      for (const dtItem of decTrees) {
        dtItem.g.rotation.z =
          Math.sin(elapsed * (1.8 + preset.windStrength * 3.2) + dtItem.phase) *
          (0.016 + preset.windStrength * 0.05);
      }
    },
  };
}
