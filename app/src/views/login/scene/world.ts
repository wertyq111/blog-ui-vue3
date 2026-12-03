import * as THREE from "three";
import {
  boxFold,
  createLife,
  crossCard,
  hinge,
  makeCard,
  P2shape,
  paperMaterial,
  paperTextures,
  platform,
  prismFold,
  rng,
  windSway,
  type HingeHandle,
  type LifeHandle,
  type PaperTextures,
} from "@/views/home/components/island-tour/vendor/typed";
import { buildLoginCharacters, type CharactersController } from "./characters";

export const WORK_ISLAND_PALETTE = {
  paperCream: "#faf3e3",
  inkCocoa: "#794f27",
  inkDark: "#4e3319",
  grassLight: "#9be07a",
  grassMid: "#7ec964",
  grassDeep: "#5fa952",
  sandLight: "#f5e3b5",
  sandWarm: "#e6c788",
  seaShallow: "#63dfd8",
  seaMid: "#42b8d4",
  seaDeep: "#2c86b5",
  terracotta: "#e27d4e",
  coralRoof: "#f06b57",
  vermilion: "#e64d3d",
  leafGreen: "#62b856",
  cedarWood: "#c58650",
  darkTimber: "#633c20",
  creamWall: "#fff7e7",
  mintIron: "#76c9b4",
  sakuraDeep: "#ff9bc0",
  sakuraSoft: "#ffd6e6",
  brassGold: "#e5b656",
  ridgeFar: "#a7cfb6",
  ridgeMid: "#8cc0a4",
} as const;

export type ToyKind = "tree" | "cottage" | "lighthouse" | "signpost" | "lamp" | "water";

export interface LoginWorld {
  root: THREE.Group;
  hinges: HingeHandle[];
  pickables: THREE.Object3D[];
  waterClickPlane: THREE.Mesh;
  characters: CharactersController;
  glowSetters: Array<(v: number) => void>;
  lampLights: THREE.PointLight[];
  lampWorldPos: THREE.Vector3;
  beaconMat: THREE.MeshBasicMaterial;
  extraEmissives: Array<{ mat: THREE.MeshLambertMaterial | THREE.MeshBasicMaterial; base: number }>;
  life: LifeHandle;
  setNightVisual(isNight: boolean): void;
  triggerToy(kind: ToyKind, hitPoint?: THREE.Vector3): string;
  triggerConfetti(): void;
  replayUnfold(): void;
  update(dt: number, sec: number, focusTarget: THREE.Vector3): void;
  dispose(): void;
}

function tagPick(obj: THREE.Object3D, kind: ToyKind) {
  obj.userData.pickKind = kind;
  obj.traverse((child) => {
    child.userData.pickKind = kind;
  });
}

function makeGroundTexture(paper: PaperTextures): THREE.CanvasTexture {
  const W = 1536;
  const H = 1152;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  const x0 = -46;
  const x1 = 46;
  const z0 = -38;
  const z1 = 34;
  const toX = (x: number) => ((x - x0) / (x1 - x0)) * W;
  const toY = (z: number) => ((z - z0) / (z1 - z0)) * H;

  const seaGrad = g.createLinearGradient(0, 0, 0, H);
  seaGrad.addColorStop(0, "#8adfe4");
  seaGrad.addColorStop(0.55, "#65dcd6");
  seaGrad.addColorStop(1, "#3ba5cc");
  g.fillStyle = seaGrad;
  g.fillRect(0, 0, W, H);

  const coveGrad = g.createRadialGradient(toX(-0.4), toY(-1), 60, toX(-0.4), toY(0), 500);
  coveGrad.addColorStop(0, "rgba(182, 245, 228, 0.72)");
  coveGrad.addColorStop(0.62, "rgba(128, 229, 218, 0.44)");
  coveGrad.addColorStop(1, "rgba(66, 184, 212, 0)");
  g.fillStyle = coveGrad;
  g.fillRect(0, 0, W, H);

  const traceIsland = (scaleX: number, scaleZ: number, offsetZ = 0) => {
    const pts: Array<[number, number]> = [
      [-10.2, -9.8],
      [-1.0, -11.4],
      [10.2, -9.6],
      [12.4, -3.5],
      [10.4, 2.6],
      [5.4, 3.8],
      [-0.5, 4.4],
      [-6.8, 3.8],
      [-11.2, 1.2],
      [-12.0, -4.8],
    ];
    g.beginPath();
    const mapped = pts.map(([px, pz]) => [toX(px * scaleX), toY(pz * scaleZ + offsetZ)] as const);
    for (let i = 0; i < mapped.length; i++) {
      const curr = mapped[i];
      const next = mapped[(i + 1) % mapped.length];
      const mx = (curr[0] + next[0]) / 2;
      const my = (curr[1] + next[1]) / 2;
      if (i === 0) {
        const prev = mapped[mapped.length - 1];
        g.moveTo((prev[0] + curr[0]) / 2, (prev[1] + curr[1]) / 2);
      }
      g.quadraticCurveTo(curr[0], curr[1], mx, my);
    }
    g.closePath();
  };

  traceIsland(1.06, 1.07, 0.25);
  g.fillStyle = "rgba(255, 252, 240, 0.56)";
  g.fill();

  traceIsland(1.01, 1.02, 0.12);
  g.fillStyle = WORK_ISLAND_PALETTE.sandLight;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = "rgba(182, 145, 92, 0.35)";
  g.stroke();

  traceIsland(0.91, 0.9, -0.25);
  const grassGrad = g.createLinearGradient(0, toY(-12), 0, toY(5));
  grassGrad.addColorStop(0, WORK_ISLAND_PALETTE.grassMid);
  grassGrad.addColorStop(0.55, WORK_ISLAND_PALETTE.grassLight);
  grassGrad.addColorStop(1, "#ace887");
  g.fillStyle = grassGrad;
  g.fill();

  const rnd = rng(301);
  g.save();
  traceIsland(0.89, 0.88, -0.25);
  g.clip();
  for (let i = 0; i < 32; i++) {
    const px = toX((rnd() - 0.5) * 22);
    const py = toY((rnd() - 0.5) * 16 - 2);
    g.fillStyle = rnd() > 0.5 ? "rgba(255, 249, 210, 0.17)" : "rgba(86, 156, 74, 0.13)";
    g.beginPath();
    g.ellipse(px, py, 20 + rnd() * 38, 14 + rnd() * 24, rnd() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  g.strokeStyle = "rgba(248, 236, 204, 0.88)";
  g.lineWidth = 18;
  g.beginPath();
  g.moveTo(toX(-0.2), toY(2.3));
  g.quadraticCurveTo(toX(2.4), toY(1.6), toX(5.4), toY(-1.8));
  g.moveTo(toX(-0.2), toY(2.3));
  g.quadraticCurveTo(toX(-3.0), toY(0.2), toX(-4.4), toY(-5.8));
  g.stroke();
  g.restore();

  g.save();
  g.globalCompositeOperation = "multiply";
  g.globalAlpha = 0.24;
  const pat = g.createPattern(paper.sheet, "repeat");
  if (pat) {
    g.fillStyle = pat;
    g.fillRect(0, 0, W, H);
  }
  g.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function attachBackWall(
  house: THREE.Group,
  w: number,
  d: number,
  wallH: number,
  paper: PaperTextures,
  color: string,
  seed: number
) {
  const back = makeCard(P2shape.rect(w, wallH), {
    paper,
    seed,
    thickness: 0.08,
    back: "kraft",
    pxPerUnit: 40,
    folds: ["bottom", "left", "right"],
    paint: (P: any) => {
      P.fill(color);
      P.marks("panel", { color: WORK_ISLAND_PALETTE.inkCocoa, alpha: 0.14, size: 0.22 });
    },
  });
  back.position.set(0, 0, -d);
  back.rotation.y = Math.PI;
  house.add(back);
  const origFollow = house.userData.follow;
  house.userData.follow = (p: number) => {
    origFollow?.(p);
    const k = Math.min(1, Math.max(0, (p - 0.1) / 0.5));
    back.position.z = -d * k - 0.06 * (1 - k);
  };
}

export function buildLoginWorld(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  mobile: boolean
): LoginWorld {
  const root = new THREE.Group();
  scene.add(root);

  const paper = paperTextures(renderer, {
    color: WORK_ISLAND_PALETTE.paperCream,
    seed: 23,
    size: 512,
    unitsPerTile: 6,
    normalStrength: 2.1,
    fibres: 1.0,
    mottle: 0.05,
  });

  const hinges: HingeHandle[] = [];
  const pickables: THREE.Object3D[] = [];
  const glowSetters: Array<(v: number) => void> = [];
  const lampLights: THREE.PointLight[] = [];
  const extraEmissives: Array<{
    mat: THREE.MeshLambertMaterial | THREE.MeshBasicMaterial;
    base: number;
  }> = [];

  const registerGlow = (obj: THREE.Object3D) => {
    obj.traverse((child) => {
      if (typeof child.userData.setGlow === "function") {
        glowSetters.push(child.userData.setGlow);
      }
    });
  };

  const addHinged = (
    child: THREE.Object3D,
    opts: {
      at: [number, number, number];
      yaw?: number;
      size?: number;
      delay?: number;
      parent?: THREE.Object3D;
    }
  ): HingeHandle => {
    const h = hinge(child, {
      at: new THREE.Vector3(...opts.at),
      yaw: opts.yaw ?? 0,
      open: 1,
      size: opts.size ?? 1.2,
      delay: opts.delay ?? 0.2,
    });
    (opts.parent || root).add(h.group);
    hinges.push(h);
    registerGlow(child);
    return h;
  };

  // 1. 水彩海湾底板
  const groundTex = makeGroundTexture(paper);
  const groundMat = paperMaterial({
    map: groundTex,
    normalMap: paper.normalMap,
    normalScale: 0.42,
  });
  const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(92, 72), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(0, 0, -2);
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  const outerMat = paperMaterial({
    color: WORK_ISLAND_PALETTE.seaMid,
    map: paper.map,
    normalMap: paper.normalMap,
    normalScale: 0.25,
  });
  const outerPlane = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), outerMat);
  outerPlane.rotation.x = -Math.PI / 2;
  outerPlane.position.y = -0.04;
  outerPlane.receiveShadow = true;
  root.add(outerPlane);

  // 2. 毛茸茸 3D Q 版四小只
  const characters = buildLoginCharacters(root, hinges, pickables, mobile);

  // 3. 左侧英雄红苹果纸艺树
  const appleTreePts = P2shape.radial(rng(401), {
    cx: 0,
    cy: 3.15,
    rx: 2.05,
    ry: 1.85,
    lobes: 7,
    depth: 0.16,
    stalk: { w: 0.56, base: 0 },
  });
  const appleTree = crossCard(appleTreePts, {
    paper,
    seed: 401,
    thickness: 0.1,
    pxPerUnit: 48,
    paint: (P: any) => {
      P.gradient("#8ed479", "#5ca84f", 0);
      P.layer(
        (lg: CanvasRenderingContext2D) => {
          lg.fillStyle = "#8a6a3a";
          lg.fillRect(-0.3, 0, 0.6, 2.05);
          lg.strokeStyle = "#5a3a18";
          lg.lineWidth = 0.05;
          lg.strokeRect(-0.3, 0, 0.6, 2.05);
        },
        { depth: 0.65 }
      );
      P.layer(
        (lg: CanvasRenderingContext2D) => {
          const apples: Array<[number, number]> = [
            [-0.95, 3.0],
            [0.72, 3.65],
            [1.05, 2.45],
            [-0.45, 4.05],
          ];
          for (const [ax, ay] of apples) {
            lg.fillStyle = "#fc736d";
            lg.beginPath();
            lg.arc(ax, ay, 0.22, 0, Math.PI * 2);
            lg.fill();
            lg.fillStyle = "#ffe5df";
            lg.beginPath();
            lg.arc(ax - 0.07, ay + 0.08, 0.06, 0, Math.PI * 2);
            lg.fill();
          }
        },
        { depth: 0.7 }
      );
    },
  });
  tagPick(appleTree, "tree");
  pickables.push(appleTree);
  const treeHinge = addHinged(appleTree, {
    at: [-5.6, 0, -0.5],
    yaw: 0.26,
    size: 2.4,
    delay: 0.14,
  });

  interface FallingApple {
    mesh: THREE.Mesh;
    active: boolean;
    t: number;
    vx: number;
    vz: number;
    startPos: THREE.Vector3;
  }
  const appleMat = paperMaterial({ color: "#fc736d", map: paper.map });
  const appleGeo = new THREE.SphereGeometry(0.22, 12, 10);
  const fallingApples: FallingApple[] = [];
  for (let i = 0; i < 4; i++) {
    const am = new THREE.Mesh(appleGeo, appleMat);
    am.castShadow = true;
    am.visible = false;
    root.add(am);
    fallingApples.push({
      mesh: am,
      active: false,
      t: 0,
      vx: 0,
      vz: 0,
      startPos: new THREE.Vector3(-5.2, 3.2, -0.1),
    });
  }

  // 4. 远景台地树屋小屋与守望灯塔
  const terrace = platform({
    w: 6.4,
    d: 4.8,
    h: 1.15,
    paper,
    seed: 410,
    thickness: 0.1,
    print: { pxPerUnit: 40 },
    paints: {
      face: (P: any) => {
        P.gradient("#9d7e60", "#765d47", 0);
        P.marks("brick", { color: WORK_ISLAND_PALETTE.inkDark, alpha: 0.16, size: 0.18 });
      },
      deck: (P: any) => {
        P.fill(WORK_ISLAND_PALETTE.grassLight);
        P.marks("dot", { color: WORK_ISLAND_PALETTE.grassDeep, alpha: 0.18, size: 0.06 });
      },
      support: (P: any) => P.fill("#8c7056"),
    },
  });
  addHinged(terrace, { at: [5.2, 0, -3.6], yaw: -0.22, size: 2.6, delay: 0.08 });

  const welcomeHouse = boxFold({
    w: 2.7,
    d: 2.1,
    wallH: 1.85,
    roofH: 1.15,
    overhang: 0.24,
    paper,
    seed: 411,
    print: { pxPerUnit: 52 },
    paints: {
      front: (P: any) => {
        P.fill(WORK_ISLAND_PALETTE.creamWall);
        P.layer(
          (lg: CanvasRenderingContext2D) => {
            lg.fillStyle = WORK_ISLAND_PALETTE.terracotta;
            lg.beginPath();
            lg.roundRect(-0.38, 0.05, 0.76, 1.08, [0.06, 0.06, 0.36, 0.36]);
            lg.fill();
            lg.fillStyle = "#ffe58c";
            lg.fillRect(-1.05, 0.68, 0.48, 0.56);
            lg.fillRect(0.57, 0.68, 0.48, 0.56);
          },
          { depth: 0.85 }
        );
        P.glow((gc: CanvasRenderingContext2D) => {
          gc.fillRect(-1.03, 0.7, 0.44, 0.52);
          gc.fillRect(0.59, 0.7, 0.44, 0.52);
        });
      },
      gable: (P: any) => {
        P.fill("#f7ebd2");
      },
      roof: (P: any) => {
        P.fill(WORK_ISLAND_PALETTE.coralRoof);
        P.marks("scallop", { color: "#c94b3b", alpha: 0.28, size: 0.16 });
      },
    },
  });
  attachBackWall(welcomeHouse, 2.7, 2.1, 1.85, paper, WORK_ISLAND_PALETTE.creamWall, 412);
  tagPick(welcomeHouse, "cottage");
  pickables.push(welcomeHouse);
  const cottageHinge = addHinged(welcomeHouse, {
    at: [5.1, 1.15, -4.8],
    yaw: -0.22,
    size: 1.8,
    delay: 0.2,
  });

  const lighthouseGroup = new THREE.Group();
  const towerBody = prismFold(P2shape.ngon(8, 0.85), {
    h: 3.1,
    roof: "flat",
    paper,
    seed: 420,
    center: true,
    print: { pxPerUnit: 48 },
    paints: {
      wall: (P: any) => {
        P.fill("#fffbf0");
        P.layer(
          (lg: CanvasRenderingContext2D) => {
            lg.fillStyle = WORK_ISLAND_PALETTE.vermilion;
            lg.fillRect(-2, 0.55, 4, 0.55);
            lg.fillRect(-2, 1.7, 4, 0.55);
          },
          { depth: 0.4 }
        );
      },
      roof: (P: any) => P.fill("#4a5362"),
    },
  });
  lighthouseGroup.add(towerBody);

  const lanternRoom = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.54, 0.65, 8),
    paperMaterial({
      color: "#fff2a8",
      emissive: "#ffc95e",
      emissiveIntensity: 0.35,
    })
  );
  lanternRoom.position.y = 3.42;
  extraEmissives.push({ mat: lanternRoom.material as THREE.MeshLambertMaterial, base: 0.35 });
  lighthouseGroup.add(lanternRoom);

  const lanternCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.7, 0.65, 8),
    paperMaterial({ color: WORK_ISLAND_PALETTE.vermilion, map: paper.map })
  );
  lanternCap.position.y = 4.02;
  lanternCap.castShadow = true;
  lighthouseGroup.add(lanternCap);

  const beaconPivot = new THREE.Group();
  beaconPivot.position.y = 3.42;
  const beaconMat = new THREE.MeshBasicMaterial({
    color: "#ffe494",
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamGeo = new THREE.ConeGeometry(1.75, 6.2, 16, 1, true);
  beamGeo.translate(0, -3.1, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamA = new THREE.Mesh(beamGeo, beaconMat);
  const beamB = new THREE.Mesh(beamGeo, beaconMat);
  beamB.rotation.y = Math.PI;
  beaconPivot.add(beamA, beamB);
  lighthouseGroup.add(beaconPivot);

  lighthouseGroup.userData.follow = (p: number) => towerBody.userData.follow?.(p);
  tagPick(lighthouseGroup, "lighthouse");
  pickables.push(lighthouseGroup);
  const lighthouseHinge = addHinged(lighthouseGroup, {
    at: [-4.4, 0, -6.8],
    yaw: 0.12,
    size: 2.2,
    delay: 0.1,
  });

  // 5. 3D 纸艺木路牌
  const signpostGroup = new THREE.Group();
  const postCard = makeCard(P2shape.rect(0.24, 1.55), {
    paper,
    seed: 430,
    thickness: 0.09,
    pxPerUnit: 56,
    paint: (P: any) => {
      P.fill("#8a6a3a");
      P.marks("hatch", { color: "#5a3a18", alpha: 0.25, size: 0.14 });
    },
  });
  signpostGroup.add(postCard);

  const plankPts: Array<[number, number]> = [
    [-1.1, -0.34],
    [0.92, -0.34],
    [1.22, 0],
    [0.92, 0.34],
    [-1.1, 0.34],
  ];
  const plankCard = makeCard(plankPts, {
    paper,
    seed: 431,
    thickness: 0.09,
    pxPerUnit: 72,
    folds: [],
    back: "mirror",
    paint: (P: any) => {
      P.fill("#d5a362");
      P.layer(
        (lg: CanvasRenderingContext2D) => {
          lg.save();
          lg.scale(1, -1);
          lg.fillStyle = "#5a3a18";
          lg.font = "900 0.30px 'PingFang SC', 'Noto Sans SC', sans-serif";
          lg.textAlign = "center";
          lg.textBaseline = "middle";
          lg.fillText("岛主回家路 →", 0, 0);
          lg.restore();
        },
        { depth: 0.6 }
      );
    },
  });
  plankCard.position.set(0.05, 1.25, 0.09);
  plankCard.rotation.z = -0.05;
  signpostGroup.add(plankCard);
  tagPick(signpostGroup, "signpost");
  pickables.push(signpostGroup);
  const signpostHinge = addHinged(signpostGroup, {
    at: [3.85, 0, 1.78],
    yaw: -0.24,
    size: 1.0,
    delay: 0.44,
  });

  // 6. 灌木、野花与铁艺暖光路灯
  const bushCoords: Array<[number, number, number, number, string]> = [
    [-3.7, -1.6, 2.2, 1.15, "#7cba70"],
    [3.8, -1.4, 2.1, 1.05, "#8ac68a"],
    [-5.8, 1.9, 1.8, 0.9, "#93ce7f"],
  ];
  const swayTargets: Array<{ hinge: HingeHandle; x: number; z: number; phase: number }> = [];
  bushCoords.forEach(([bx, bz, bw, bh, col], i) => {
    const bm = makeCard(P2shape.mound(rng(440 + i), { w: bw, h: bh, lobes: 6, depth: 0.16 }), {
      paper,
      seed: 440 + i,
      thickness: 0.08,
      pxPerUnit: 44,
      back: "mirror",
      paint: (P: any) => {
        P.gradient(col, "#57984c", 0);
        P.marks("dot", { color: "#fff8de", alpha: 0.28, size: 0.08 });
      },
    });
    const bhdl = addHinged(bm, {
      at: [bx, 0, bz],
      yaw: (i - 1) * 0.18,
      size: 0.9,
      delay: 0.25 + i * 0.05,
    });
    swayTargets.push({ hinge: bhdl, x: bx, z: bz, phase: i * 1.4 });
  });

  const flowerCoords: Array<[number, number, string]> = [
    [-3.1, 2.4, "#f8a6b2"],
    [2.65, 2.15, "#fffef6"],
    [-0.1, 2.45, "#b77dee"],
    [-4.35, 0.85, "#f8a6b2"],
    [4.1, 0.4, "#ffe48a"],
  ];
  flowerCoords.forEach(([fx, fz, petalCol], i) => {
    const fGroup = new THREE.Group();
    const stem = makeCard(P2shape.rect(0.06, 0.42), {
      paper,
      seed: 460 + i,
      thickness: 0.04,
      pxPerUnit: 48,
      paint: (P: any) => P.fill("#4a8a36"),
    });
    const head = makeCard(
      P2shape.radial(rng(470 + i), { cx: 0, cy: 0, rx: 0.2, ry: 0.2, lobes: 5, depth: 0.25 }),
      {
        paper,
        seed: 470 + i,
        thickness: 0.05,
        pxPerUnit: 56,
        folds: [],
        paint: (P: any) => {
          P.fill(petalCol);
          P.layer(
            (lg: CanvasRenderingContext2D) => {
              lg.fillStyle = "#f7cd67";
              lg.beginPath();
              lg.arc(0, 0, 0.06, 0, Math.PI * 2);
              lg.fill();
            },
            { depth: 0.5 }
          );
        },
      }
    );
    head.position.set(0, 0.45, 0.02);
    fGroup.add(stem, head);
    const fh = addHinged(fGroup, { at: [fx, 0, fz], size: 0.5, delay: 0.46 + i * 0.03 });
    swayTargets.push({ hinge: fh, x: fx, z: fz, phase: i * 0.9 });
  });

  const lampGroup = new THREE.Group();
  const lampPostMat = paperMaterial({ color: "#404654", map: paper.map });
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 2.55, 6), lampPostMat);
  lampPole.position.y = 1.27;
  lampPole.castShadow = true;
  const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 6), lampPostMat);
  lampCap.position.y = 2.68;
  const lampBulbMat = paperMaterial({
    color: "#fff3b5",
    emissive: "#ffc95e",
    emissiveIntensity: 0.3,
  });
  extraEmissives.push({ mat: lampBulbMat, base: 0.3 });
  const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), lampBulbMat);
  lampBulb.position.y = 2.46;
  const pointLight = new THREE.PointLight(0xffcf78, 0, 11.5, 1.5);
  pointLight.position.y = 2.46;
  lampLights.push(pointLight);
  lampGroup.add(lampPole, lampCap, lampBulb, pointLight);
  tagPick(lampGroup, "lamp");
  pickables.push(lampGroup);
  const lampHinge = addHinged(lampGroup, { at: [-3.3, 0, 1.9], size: 1.0, delay: 0.34 });

  // 7. 前景层叠剪纸海浪与跃海小纸鱼
  interface WaveStrip {
    hinge: HingeHandle;
    baseZ: number;
    phase: number;
    amp: number;
  }
  const waveStrips: WaveStrip[] = [];
  const waveSpecs = [
    { z: 5.5, w: 38, h: 1.1, color: "#68e2db", crests: 9, seed: 501, amp: 0.06 },
    { z: 6.5, w: 42, h: 1.25, color: "#4cc5db", crests: 8, seed: 502, amp: 0.08 },
    { z: 7.7, w: 46, h: 1.4, color: "#329bc4", crests: 7, seed: 503, amp: 0.1 },
  ];
  waveSpecs.forEach((ws, idx) => {
    const waveCard = makeCard(
      P2shape.waves(rng(ws.seed), { w: ws.w, h: ws.h, crests: ws.crests }),
      {
        paper,
        seed: ws.seed,
        thickness: 0.07,
        pxPerUnit: 24,
        effects: 0,
        paint: (P: any) => P.gradient(ws.color, "#f2fdff", 0),
      }
    );
    const wh = addHinged(waveCard, { at: [0, 0, ws.z], size: 2.0, delay: 0.4 + idx * 0.05 });
    waveStrips.push({ hinge: wh, baseZ: ws.z, phase: idx * 1.3, amp: ws.amp });
  });

  const waterClickPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 14),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  waterClickPlane.rotation.x = -Math.PI / 2;
  waterClickPlane.position.set(0, 0.05, 9.5);
  tagPick(waterClickPlane, "water");
  root.add(waterClickPlane);

  interface JumpFish {
    mesh: THREE.Mesh;
    active: boolean;
    t: number;
    duration: number;
    startX: number;
    startZ: number;
    dx: number;
    dz: number;
    peakY: number;
  }
  const jumpFishes: JumpFish[] = [];
  const fishColors = ["#ff7e4f", "#ffd057", "#53d8fb"];
  const fishPts: Array<[number, number]> = [
    [-0.5, 0.16],
    [-0.25, 0.04],
    [0.05, 0.3],
    [0.46, 0.12],
    [0.52, 0],
    [0.4, -0.16],
    [-0.08, -0.22],
    [-0.28, -0.05],
    [-0.5, -0.16],
  ];
  for (let i = 0; i < 6; i++) {
    const fm = makeCard(fishPts, {
      paper,
      seed: 510 + i,
      thickness: 0.06,
      pxPerUnit: 48,
      back: "mirror",
      paint: (P: any) => {
        P.fill(fishColors[i % fishColors.length]);
        P.layer(
          (lg: CanvasRenderingContext2D) => {
            lg.fillStyle = "#fff8ea";
            lg.beginPath();
            lg.arc(0.28, 0.05, 0.055, 0, Math.PI * 2);
            lg.fill();
          },
          { depth: 0.5 }
        );
      },
    });
    fm.visible = false;
    root.add(fm);
    jumpFishes.push({
      mesh: fm,
      active: false,
      t: 0,
      duration: 0.95,
      startX: 0,
      startZ: 6.5,
      dx: 1,
      dz: 0.2,
      peakY: 2.0,
    });
  }

  // 8. 远景剪纸群山、漂浮纸云、纸太阳与星夜弯月
  const ridgeSpecs = [
    { z: -15.5, w: 54, h: 7.2, color: WORK_ISLAND_PALETTE.ridgeMid, seed: 601 },
    { z: -21.0, w: 68, h: 10.6, color: WORK_ISLAND_PALETTE.ridgeFar, seed: 602 },
  ];
  ridgeSpecs.forEach((spec, idx) => {
    const pts: Array<[number, number]> = [[-spec.w / 2, 0]];
    const peaks = 8;
    const r = rng(spec.seed);
    for (let i = 0; i <= peaks; i++) {
      const px = -spec.w / 2 + (i / peaks) * spec.w;
      const py = i === 0 || i === peaks ? 1.2 : spec.h * (0.45 + r() * 0.55);
      pts.push([px, py]);
    }
    pts.push([spec.w / 2, 0]);
    const ridge = makeCard(pts, {
      paper,
      seed: spec.seed,
      thickness: 0.1,
      pxPerUnit: 18,
      effects: 0,
      paint: (P: any) => P.gradient(spec.color, "#d8efe0", 0),
    });
    addHinged(ridge, { at: [0, 0, spec.z], size: 4.0, delay: 0.02 + idx * 0.05 });
  });

  const cloudActors: Array<{
    group: THREE.Group;
    baseX: number;
    baseY: number;
    speed: number;
    phase: number;
  }> = [];
  for (let i = 0; i < 4; i++) {
    const cm = makeCard(P2shape.cloud(620 + i, { w: 4.0 + (i % 2) * 1.1, h: 1.85, puffs: 5 }), {
      paper,
      seed: 620 + i,
      thickness: 0.08,
      pxPerUnit: 24,
      effects: 0,
      paint: (P: any) => P.fill("#fffdf7"),
    });
    const cg = new THREE.Group();
    cg.add(cm);
    const bx = -14 + i * 9.5;
    const by = 8.4 + (i % 2) * 1.3;
    cg.position.set(bx, by, -12.8 - (i % 2) * 2.5);
    root.add(cg);
    cloudActors.push({ group: cg, baseX: bx, baseY: by, speed: 0.3 + i * 0.06, phase: i * 1.7 });
  }

  const sunCard = makeCard(
    P2shape.radial(rng(640), {
      cx: 0,
      cy: 0,
      rx: 1.45,
      ry: 1.45,
      lobes: 14,
      spiky: true,
      depth: 0.16,
    }),
    {
      paper,
      seed: 640,
      thickness: 0.09,
      pxPerUnit: 40,
      folds: [],
      paint: (P: any) => P.gradient("#fff4b8", "#ffd46a", 0),
    }
  );
  sunCard.position.set(-7.6, 9.2, -13.5);
  root.add(sunCard);

  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 1.3, -Math.PI * 0.45, Math.PI * 0.72, false);
  moonShape.bezierCurveTo(
    0.2,
    0.75,
    0.2,
    -0.75,
    Math.cos(-Math.PI * 0.45) * 1.3,
    Math.sin(-Math.PI * 0.45) * 1.3
  );
  const moonMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(moonShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      curveSegments: 24,
    }),
    new THREE.MeshBasicMaterial({ color: "#ffeaa0" })
  );
  moonMesh.position.set(-7.6, 9.4, -13.5);
  moonMesh.visible = false;
  root.add(moonMesh);

  // 9. paper-life.js 生命力粒子与登岛成功彩色纸屑礼花池
  const life = createLife({
    scene,
    camera,
    heroHeight: 3.4,
    seed: 88,
    wind: [0.92, 0.36],
    box: { w: 8, d: 6, h: 3.6 },
  });
  life.fallers({
    count: mobile ? 12 : 20,
    cut: "petal",
    colors: [WORK_ISLAND_PALETTE.sakuraDeep, WORK_ISLAND_PALETTE.sakuraSoft, "#ffe8f0"],
    size: [0.08, 0.13],
    fall: [0.28, 0.46],
    day: 1,
    night: 0.35,
  });
  life.flyers({
    count: mobile ? 6 : 10,
    colors: ["#f8a6b2", "#ffd97a", "#b77dee"],
    size: 0.16,
    roam: 2.2,
    height: [0.55, 1.4],
    day: 1,
    night: 0,
  });
  life.flyers({
    count: mobile ? 12 : 20,
    cut: "disc",
    colors: ["#ffe680", "#fff2a8"],
    size: 0.06,
    glow: 1.5,
    day: 0,
    night: 1,
  });

  interface ConfettiPiece {
    mesh: THREE.Mesh;
    active: boolean;
    age: number;
    life: number;
    vel: THREE.Vector3;
    spin: THREE.Vector3;
  }
  const confettiPool: ConfettiPiece[] = [];
  const confettiGeo = new THREE.BoxGeometry(0.18, 0.12, 0.025);
  const confettiColors = ["#ff7e4f", "#ffd057", "#19c8b9", "#b77dee", "#f8a6b2", "#8ac68a"];
  const confettiMats = confettiColors.map((c) => paperMaterial({ color: c, map: paper.map }));
  for (let i = 0; i < 36; i++) {
    const cm = new THREE.Mesh(confettiGeo, confettiMats[i % confettiMats.length]);
    cm.visible = false;
    root.add(cm);
    confettiPool.push({
      mesh: cm,
      active: false,
      age: 0,
      life: 2.4,
      vel: new THREE.Vector3(),
      spin: new THREE.Vector3(),
    });
  }

  let towerBoost = 0;
  let wavePulse = 0;
  let manualLampBoost = 0;

  const launchFishBurst = (x: number, z: number) => {
    let spawned = 0;
    for (const f of jumpFishes) {
      if (f.active) continue;
      f.active = true;
      f.t = 0;
      f.duration = 0.92 + spawned * 0.12;
      f.startX = THREE.MathUtils.clamp(x + (spawned - 1) * 0.9, -10, 10);
      f.startZ = THREE.MathUtils.clamp(z, 5.2, 8.2);
      f.dx = (spawned - 1) * 1.15;
      f.dz = (spawned % 2 === 0 ? -1 : 1) * 0.65;
      f.peakY = 1.9 + spawned * 0.35;
      f.mesh.visible = true;
      spawned++;
      if (spawned >= 3) break;
    }
    wavePulse = 1.0;
  };

  const launchAppleDrop = () => {
    for (const a of fallingApples) {
      if (a.active) continue;
      a.active = true;
      a.t = 0;
      a.startPos.set(-5.2 + (Math.random() - 0.5) * 1.4, 3.4, -0.1 + (Math.random() - 0.5) * 0.7);
      a.vx = (Math.random() - 0.5) * 1.2;
      a.vz = 0.6 + Math.random() * 0.7;
      a.mesh.position.copy(a.startPos);
      a.mesh.visible = true;
      break;
    }
  };

  const triggerConfetti = () => {
    confettiPool.forEach((c, i) => {
      c.active = true;
      c.age = 0;
      c.life = 2.2 + (i % 5) * 0.25;
      const angle = (i / confettiPool.length) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.2 + Math.random() * 2.8;
      c.mesh.position.set(-0.2 + (Math.random() - 0.5) * 1.5, 2.2 + Math.random() * 0.8, 0.6);
      c.vel.set(Math.cos(angle) * spd, 4.2 + Math.random() * 2.8, Math.sin(angle) * spd * 0.6);
      c.spin.set(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      );
      c.mesh.visible = true;
    });
    towerBoost = 1.0;
  };

  const triggerToy = (kind: ToyKind, hitPoint?: THREE.Vector3): string => {
    if (kind === "tree") {
      treeHinge.spring.v += 2.6;
      launchAppleDrop();
      return "🍎 晃落了一颗纸艺红苹果！";
    }
    if (kind === "cottage") {
      cottageHinge.spring.v += 2.2;
      return "🏡 樱林小屋窗灯闪了闪，正在等你回家！";
    }
    if (kind === "lighthouse") {
      lighthouseHinge.spring.v += 2.4;
      towerBoost = 1.0;
      return "🔭 守望灯塔加快旋转，点亮登岛航线！";
    }
    if (kind === "signpost") {
      signpostHinge.spring.v += 4.2;
      return "🪧 路牌提示：填好右边的通行证就能登岛啦！";
    }
    if (kind === "lamp") {
      lampHinge.spring.v += 2.4;
      manualLampBoost = manualLampBoost > 0.5 ? 0 : 3.5;
      return manualLampBoost > 0 ? "🏮 街灯已手动点亮暖光！" : "🏮 街灯恢复随昼夜自动照明";
    }
    const hx = hitPoint ? hitPoint.x : 0;
    const hz = hitPoint ? hitPoint.z : 6.4;
    launchFishBurst(hx, hz);
    return "🐟 剪纸海浪翻涌，小纸鱼跃出了海面！";
  };

  const replayUnfold = () => {
    for (const h of hinges) h.reset(0);
    for (const h of hinges) h.set(1, h.delay);
    characters.replayPop();
  };

  const setNightVisual = (isNight: boolean) => {
    sunCard.visible = !isNight;
    moonMesh.visible = isNight;
  };

  const update = (dt: number, sec: number, focusTarget: THREE.Vector3) => {
    towerBoost = Math.max(0, towerBoost - dt * 0.35);
    wavePulse = Math.max(0, wavePulse - dt * 0.9);

    for (const h of hinges) h.update(dt * 0.78);

    characters.update(dt, sec);

    treeHinge.sway = windSway(sec, -5.6, -0.5, {
      amp: 1.1,
      hz: 0.52,
      phase: 0.4,
      heroHeight: 3.5,
    });
    for (const st of swayTargets) {
      st.hinge.sway = windSway(sec, st.x, st.z, {
        amp: 1.8,
        hz: 0.75,
        phase: st.phase,
        heroHeight: 1.4,
      });
    }

    beaconPivot.rotation.y += dt * (0.7 + towerBoost * 3.2);
    if (manualLampBoost > 0 && lampLights[0]) {
      lampLights[0].intensity = Math.max(lampLights[0].intensity, manualLampBoost);
    }

    sunCard.rotation.z = sec * 0.08;
    sunCard.position.y = 9.2 + Math.sin(sec * 0.7) * 0.16;
    moonMesh.position.y = 9.4 + Math.sin(sec * 0.7) * 0.16;

    for (const c of cloudActors) {
      const ox = ((sec * c.speed + c.baseX + 20) % 40) - 20;
      c.group.position.x = ox;
      c.group.position.y = c.baseY + Math.sin(sec * 0.6 + c.phase) * 0.22;
    }

    for (const w of waveStrips) {
      const surge = 1 + wavePulse * 1.8;
      w.hinge.group.position.z = w.baseZ + Math.sin(sec * 1.6 + w.phase) * 0.22;
      w.hinge.sway = Math.sin(sec * 1.9 + w.phase) * w.amp * surge;
    }

    for (const f of jumpFishes) {
      if (!f.active) continue;
      f.t += dt;
      const k = f.t / f.duration;
      if (k >= 1) {
        f.active = false;
        f.mesh.visible = false;
        continue;
      }
      const x = f.startX + f.dx * k;
      const z = f.startZ + f.dz * k;
      const y = 0.05 + Math.sin(k * Math.PI) * f.peakY;
      f.mesh.position.set(x, y, z);
      f.mesh.rotation.y = Math.atan2(f.dz, f.dx);
      f.mesh.rotation.z = (0.5 - k) * 1.3;
    }

    for (const a of fallingApples) {
      if (!a.active) continue;
      a.t += dt;
      if (a.t >= 2.2) {
        a.active = false;
        a.mesh.visible = false;
        continue;
      }
      const grav = 13.5;
      const y = Math.max(0.22, a.startPos.y - 0.5 * grav * a.t * a.t);
      const bounce =
        y <= 0.225 ? Math.abs(Math.sin((a.t - 0.7) * 8)) * Math.max(0, 1 - a.t * 0.5) * 0.45 : 0;
      a.mesh.position.set(
        a.startPos.x + a.vx * Math.min(a.t, 1.1),
        y + bounce,
        a.startPos.z + a.vz * Math.min(a.t, 1.1)
      );
    }

    for (const c of confettiPool) {
      if (!c.active) continue;
      c.age += dt;
      if (c.age >= c.life) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.vel.y -= 7.8 * dt;
      c.vel.multiplyScalar(0.992);
      c.mesh.position.addScaledVector(c.vel, dt);
      if (c.mesh.position.y < 0.06) {
        c.mesh.position.y = 0.06;
        c.vel.y = Math.abs(c.vel.y) * 0.35;
        c.vel.x *= 0.85;
        c.vel.z *= 0.85;
      }
      c.mesh.rotation.x += c.spin.x * dt;
      c.mesh.rotation.y += c.spin.y * dt;
      c.mesh.rotation.z += c.spin.z * dt;
    }

    life.update(dt, focusTarget);
  };

  const dispose = () => {
    groundTex.dispose();
    paper.map.dispose();
    paper.normalMap.dispose();
    const seenGeos = new Set<THREE.BufferGeometry>();
    const seenMats = new Set<THREE.Material>();
    const collectDispose = (group: THREE.Object3D) => {
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !seenGeos.has(mesh.geometry)) {
          seenGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : mesh.material
            ? [mesh.material]
            : [];
        for (const m of mats) {
          if (!seenMats.has(m)) {
            seenMats.add(m);
            const std = m as THREE.MeshStandardMaterial;
            std.map?.dispose?.();
            std.emissiveMap?.dispose?.();
            m.dispose();
          }
        }
      });
    };
    collectDispose(root);
    collectDispose(life.group);
    scene.remove(root, life.group);
  };

  return {
    root,
    hinges,
    pickables,
    waterClickPlane,
    characters,
    glowSetters,
    lampLights,
    lampWorldPos: new THREE.Vector3(-3.3, 2.46, 1.9),
    beaconMat,
    extraEmissives,
    life,
    setNightVisual,
    triggerToy,
    triggerConfetti,
    replayUnfold,
    update,
    dispose,
  };
}
