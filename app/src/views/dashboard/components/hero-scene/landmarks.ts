import * as THREE from "three";
import {
  createAnimatedAvatarPlayer,
  type AnimatedAvatarPlayer,
  type AvatarLoadCandidate,
} from "./animatedAvatar";
import {
  makeCarvedStoneTextures,
  makeCorkBoardTexture,
  makeRoofShingleTextures,
  makeStripedAwningTexture,
  makeStuccoWallTexture,
  makeTimberPlankTextures,
} from "./textures";
import type { WeatherPreset } from "./weatherConfig";

export type ActionId = "daily" | "doc" | "todo" | "path";

export interface ActionLandmark {
  id: ActionId;
  label: string;
  icon: string;
  toastText: string;
  group: THREE.Group;
  pinAnchor: THREE.Object3D;
  setHover: (hovered: boolean) => void;
  triggerAction: () => void;
  update: (dt: number, elapsed: number, preset: WeatherPreset) => void;
}

export interface BillboardProfile {
  nickname: string;
  avatarSrc: string;
  weatherBadgeText?: string;
}

export interface IslandLandmarksHandle {
  group: THREE.Group;
  billboard: THREE.Group;
  actions: ActionLandmark[];
  setProfile: (profile: BillboardProfile) => void;
  triggerBillboard: () => void;
  applyWeather: (preset: WeatherPreset) => void;
  update: (dt: number, elapsed: number, preset: WeatherPreset) => void;
  dispose: () => void;
}

interface PuffSmoke {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  vy: number;
}

/** Turned timber column using LatheGeometry */
function makeTurnedColumnGeo(height: number, r = 0.065): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(r * 1.45, 0),
    new THREE.Vector2(r * 1.45, height * 0.08),
    new THREE.Vector2(r * 1.05, height * 0.14),
    new THREE.Vector2(r * 0.85, height * 0.25),
    new THREE.Vector2(r * 0.96, height * 0.55),
    new THREE.Vector2(r * 0.82, height * 0.82),
    new THREE.Vector2(r * 1.35, height * 0.92),
    new THREE.Vector2(r * 1.4, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  return geo;
}

/** Graceful concave European gazebo pagoda canopy (bottom-to-top order for outward normals) */
function makeBellCanopyGeo(radius: number, height: number, radialSegs = 12): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const segs = 16;
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    // t=1 at bottom flared eave (r=radius, y=0) -> t=0 at top tip (r=0.03, y=height)
    const r = Math.max(0.03, Math.pow(t, 1.35) * radius);
    const y = (1 - Math.pow(t, 0.72)) * height;
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

export function createIslandLandmarks(): IslandLandmarksHandle {
  const group = new THREE.Group();
  group.name = "island-landmarks";

  // Procedural Handcrafted Textures
  const stoneTex = makeCarvedStoneTextures(2, 1);
  const stuccoTex = makeStuccoWallTexture();
  const terraRoofTex = makeRoofShingleTextures("#ee7962", "#b84938", "#ffad98", 3, 2);
  const cabinRoofTex = makeRoofShingleTextures("#d17c50", "#8e4a2b", "#f2b086", 3, 2);
  const plankTex = makeTimberPlankTextures("#b57b4a", "#6e4323", 2, 2);
  const cafeAwningTex = makeStripedAwningTexture("#f37563", "#fffaf0", 12);
  const gazeboStripesTex = makeStripedAwningTexture("#f8d36f", "#fffaf0", 16);
  const corkBoardTex = makeCorkBoardTexture();

  // Shared Artisanal Materials
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.82,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: plankTex.map,
    bumpMap: plankTex.bumpMap,
    bumpScale: 0.02,
    roughness: 0.72,
  });
  const darkOakMat = new THREE.MeshStandardMaterial({ color: "#5c3b23", roughness: 0.75 });
  const creamTrimMat = new THREE.MeshStandardMaterial({ color: "#fffaf0", roughness: 0.58 });
  const stuccoMat = new THREE.MeshStandardMaterial({ map: stuccoTex, roughness: 0.72 });
  const terraRoofMat = new THREE.MeshStandardMaterial({
    map: terraRoofTex.map,
    bumpMap: terraRoofTex.bumpMap,
    bumpScale: 0.035,
    roughness: 0.6,
  });
  const cabinRoofMat = new THREE.MeshStandardMaterial({
    map: cabinRoofTex.map,
    bumpMap: cabinRoofTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.65,
  });
  const tealMat = new THREE.MeshStandardMaterial({ color: "#19c8b9", roughness: 0.42 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: "#e5bd67",
    roughness: 0.28,
    metalness: 0.65,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: "#3d424f",
    roughness: 0.45,
    metalness: 0.35,
  });
  const coralMat = new THREE.MeshStandardMaterial({ color: "#ee715f", roughness: 0.5 });
  const butterMat = new THREE.MeshStandardMaterial({ color: "#f8d36f", roughness: 0.46 });
  const warmWinMat = new THREE.MeshStandardMaterial({
    color: "#ffebb0",
    emissive: new THREE.Color("#ffa92e"),
    emissiveIntensity: 0.85,
    roughness: 0.22,
  });

  // Dynamic 3-tone foliage mats (softly shift in sakura & snow!)
  const folDeepDay = new THREE.Color("#43a567");
  const folMidDay = new THREE.Color("#5bc57c");
  const folTopDay = new THREE.Color("#83df97");
  const folSakuraDeep = new THREE.Color("#e887ab");
  const folSakuraMid = new THREE.Color("#f8a8c6");
  const folSakuraTop = new THREE.Color("#ffd4e5");
  const folSnow = new THREE.Color("#f0f8ff");

  const folDeepMat = new THREE.MeshStandardMaterial({ color: folDeepDay.clone(), roughness: 0.78 });
  const folMidMat = new THREE.MeshStandardMaterial({ color: folMidDay.clone(), roughness: 0.74 });
  const folTopMat = new THREE.MeshStandardMaterial({ color: folTopDay.clone(), roughness: 0.7 });

  function makeHoverRing(r = 1.15): { ring: THREE.Mesh; mat: THREE.MeshBasicMaterial } {
    const mat = new THREE.MeshBasicMaterial({
      color: "#3be3cf",
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.84, r, 36), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    return { ring, mat };
  }

  /** Helper: cute tiny porch hanging brass lantern */
  function makeHangingLantern(scale = 1): THREE.Group {
    const g = new THREE.Group();
    const chain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01 * scale, 0.01 * scale, 0.14 * scale, 6),
      ironMat
    );
    chain.position.y = 0.07 * scale;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.075 * scale, 0.06 * scale, 8), ironMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055 * scale, 10, 8), warmWinMat);
    bulb.position.y = -0.05 * scale;
    const bot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04 * scale, 0.025 * scale, 0.025 * scale, 8),
      ironMat
    );
    bot.position.y = -0.095 * scale;
    g.add(chain, cap, bulb, bot);
    return g;
  }

  /** Helper: mini wooden flower box with colorful pastel blossoms */
  function makeFlowerBox(width = 0.44): THREE.Group {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(width, 0.11, 0.14), darkOakMat);
    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.9, 0.04, 0.1),
      new THREE.MeshStandardMaterial({ color: "#5e4332" })
    );
    soil.position.y = 0.045;
    g.add(box, soil);
    const bloomCols = ["#ff8ea8", "#ffe066", "#ffffff", "#ffad80"];
    const count = 4;
    for (let i = 0; i < count; i++) {
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 8, 6),
        new THREE.MeshStandardMaterial({ color: bloomCols[i % bloomCols.length], roughness: 0.45 })
      );
      fl.position.set(-width * 0.34 + (i * (width * 0.68)) / (count - 1), 0.09, 0.01);
      g.add(fl);
    }
    return g;
  }

  // ==========================================
  // 1. Boutique Avatar Lightbox Pavilion (-3.15, 0.58, -1.75)
  // ==========================================
  const billboard = new THREE.Group();
  billboard.name = "avatar-billboard";
  billboard.position.set(-3.15, 0.58, -1.75);
  billboard.rotation.y = 0.42;
  group.add(billboard);

  // Two-step carved limestone base plinth
  const bbStep1 = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.14, 0.92), stoneMat);
  bbStep1.position.y = 0.07;
  bbStep1.castShadow = true;
  bbStep1.receiveShadow = true;
  const bbStep2 = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.14, 0.72), stoneMat);
  bbStep2.position.y = 0.21;
  bbStep2.castShadow = true;
  bbStep2.receiveShadow = true;
  billboard.add(bbStep1, bbStep2);

  // Side decorative timber posts + brass finial balls
  for (const px of [-1.05, 1.05]) {
    const col = new THREE.Mesh(makeTurnedColumnGeo(1.72, 0.055), darkOakMat);
    col.position.set(px, 0.28, 0);
    col.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), brassMat);
    cap.position.set(px, 2.04, 0);
    billboard.add(col, cap);
  }

  // Recessed cream cabinet frame + arched crown pediment
  const bbBack = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.46, 0.16), creamTrimMat);
  bbBack.position.y = 1.24;
  bbBack.castShadow = true;
  const bbTopArch = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.12, 0.24), tealMat);
  bbTopArch.position.y = 2.01;
  const bbCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.12, 16), brassMat);
  bbCrest.rotation.x = Math.PI / 2;
  bbCrest.position.set(0, 2.12, 0.04);
  billboard.add(bbBack, bbTopArch, bbCrest);

  // Curved brass gooseneck lamps overhead
  for (const lx of [-0.55, 0.55]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lx, 2.02, -0.02),
      new THREE.Vector3(lx, 2.26, 0.16),
      new THREE.Vector3(lx, 2.16, 0.34),
    ]);
    const neck = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.022, 8, false), brassMat);
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.1, 14), tealMat);
    hood.position.set(lx, 2.13, 0.34);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), warmWinMat);
    bulb.position.set(lx, 2.07, 0.34);
    billboard.add(neck, hood, bulb);
  }

  // Planter shrubs with mini blossoms flanking billboard
  for (const sx of [-1.26, 1.26]) {
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.22, 12), stoneMat);
    planter.position.set(sx, 0.11, 0.1);
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), folMidMat);
    bush.position.set(sx, 0.32, 0.1);
    bush.castShadow = true;
    billboard.add(planter, bush);
  }

  // Dynamic Avatar Canvas Board (logical 768x520 scaled to 512x346, no mipmap regen during animated avatar uploads)
  const BB_W = 768;
  const BB_H = 520;
  const bbCanvas = document.createElement("canvas");
  bbCanvas.width = 512;
  bbCanvas.height = 346;
  const bbCtx = bbCanvas.getContext("2d")!;
  bbCtx.setTransform(bbCanvas.width / BB_W, 0, 0, bbCanvas.height / BB_H, 0, 0);
  const bbTex = new THREE.CanvasTexture(bbCanvas);
  bbTex.colorSpace = THREE.SRGBColorSpace;
  bbTex.generateMipmaps = false;
  bbTex.minFilter = THREE.LinearFilter;
  bbTex.magFilter = THREE.LinearFilter;

  const bbScreenMat = new THREE.MeshStandardMaterial({
    map: bbTex,
    roughness: 0.35,
    emissive: new THREE.Color("#ffffff"),
    emissiveMap: bbTex,
    emissiveIntensity: 0.24,
  });
  const bbScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.28), bbScreenMat);
  bbScreen.position.set(0, 1.24, 0.09);
  billboard.add(bbScreen);

  let bbPopTimer = 0;
  let disposed = false;
  let currentPreset: WeatherPreset | null = null;
  let profile: BillboardProfile = { nickname: "岛主", avatarSrc: "" };
  let loadedAvatarImg: HTMLImageElement | null = null;
  let lastAvatarSrc = "";
  let avatarLoadToken = 0;
  let avatarPlayer: AnimatedAvatarPlayer | null = null;

  const AVATAR_X = 205;
  const AVATAR_Y = 260;
  const AVATAR_R = 148;

  function releaseAvatarPlayer() {
    if (avatarPlayer) {
      avatarPlayer.dispose();
      avatarPlayer = null;
    }
  }

  function drawWeatherBadge(preset: WeatherPreset) {
    bbCtx.fillStyle = preset.badgeColor;
    bbCtx.beginPath();
    bbCtx.arc(AVATAR_X + 115, AVATAR_Y - 108, 40, 0, Math.PI * 2);
    bbCtx.fill();
    bbCtx.lineWidth = 6;
    bbCtx.strokeStyle = "#ffffff";
    bbCtx.stroke();
    bbCtx.font = "42px sans-serif";
    bbCtx.textAlign = "center";
    bbCtx.textBaseline = "middle";
    bbCtx.fillText(preset.emoji, AVATAR_X + 115, AVATAR_Y - 106);
  }

  function drawAvatarSourceToCircle(source: CanvasImageSource, sw: number, sh: number) {
    const diameter = AVATAR_R * 2;
    const scale = Math.max(diameter / Math.max(1, sw), diameter / Math.max(1, sh));
    const dw = sw * scale;
    const dh = sh * scale;

    bbCtx.save();
    bbCtx.beginPath();
    bbCtx.arc(AVATAR_X, AVATAR_Y, AVATAR_R, 0, Math.PI * 2);
    const avBg = bbCtx.createRadialGradient(
      AVATAR_X - 35,
      AVATAR_Y - 45,
      20,
      AVATAR_X,
      AVATAR_Y,
      AVATAR_R
    );
    avBg.addColorStop(0, "#ffe4a3");
    avBg.addColorStop(1, "#e89e52");
    bbCtx.fillStyle = avBg;
    bbCtx.fill();
    bbCtx.clip();
    bbCtx.drawImage(source, AVATAR_X - dw / 2, AVATAR_Y - dh / 2, dw, dh);
    bbCtx.restore();
  }

  function refreshAnimatedAvatarOnBillboard() {
    if (!currentPreset || !avatarPlayer) return;
    drawAvatarSourceToCircle(
      avatarPlayer.canvas,
      avatarPlayer.canvas.width,
      avatarPlayer.canvas.height
    );
    drawWeatherBadge(currentPreset);
    bbTex.needsUpdate = true;
  }

  function drawDefaultRabbitAvatar(ax: number, ay: number) {
    bbCtx.fillStyle = "#fff8e8";
    bbCtx.beginPath();
    bbCtx.ellipse(ax - 44, ay - 76, 24, 52, -0.2, 0, Math.PI * 2);
    bbCtx.ellipse(ax + 44, ay - 76, 24, 52, 0.2, 0, Math.PI * 2);
    bbCtx.fill();
    bbCtx.fillStyle = "#ffb4bf";
    bbCtx.beginPath();
    bbCtx.ellipse(ax - 44, ay - 74, 11, 32, -0.2, 0, Math.PI * 2);
    bbCtx.ellipse(ax + 44, ay - 74, 11, 32, 0.2, 0, Math.PI * 2);
    bbCtx.fill();

    bbCtx.fillStyle = "#fff8e8";
    bbCtx.beginPath();
    bbCtx.arc(ax, ay + 16, 98, 0, Math.PI * 2);
    bbCtx.fill();

    bbCtx.fillStyle = "#2b1d15";
    bbCtx.beginPath();
    bbCtx.arc(ax - 36, ay + 6, 13, 0, Math.PI * 2);
    bbCtx.arc(ax + 36, ay + 6, 13, 0, Math.PI * 2);
    bbCtx.fill();
    bbCtx.fillStyle = "#ffffff";
    bbCtx.beginPath();
    bbCtx.arc(ax - 40, ay + 1, 5, 0, Math.PI * 2);
    bbCtx.arc(ax + 32, ay + 1, 5, 0, Math.PI * 2);
    bbCtx.fill();

    bbCtx.fillStyle = "rgba(255, 138, 156, 0.75)";
    bbCtx.beginPath();
    bbCtx.ellipse(ax - 62, ay + 30, 17, 10, 0, 0, Math.PI * 2);
    bbCtx.ellipse(ax + 62, ay + 30, 17, 10, 0, 0, Math.PI * 2);
    bbCtx.fill();

    bbCtx.strokeStyle = "#6c3f26";
    bbCtx.lineWidth = 7;
    bbCtx.lineCap = "round";
    bbCtx.beginPath();
    bbCtx.moveTo(ax - 15, ay + 34);
    bbCtx.quadraticCurveTo(ax - 7, ay + 45, ax, ay + 34);
    bbCtx.quadraticCurveTo(ax + 7, ay + 45, ax + 15, ay + 34);
    bbCtx.stroke();

    bbCtx.fillStyle = "#19c8b9";
    bbCtx.beginPath();
    bbCtx.ellipse(ax, ay + 110, 82, 34, 0, 0, Math.PI * 2);
    bbCtx.fill();
  }

  function drawBillboardCanvas(preset: WeatherPreset) {
    const w = BB_W;
    const h = BB_H;
    bbCtx.clearRect(0, 0, w, h);

    const bg = bbCtx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, preset.isNight ? "#1a2856" : "#eefaf6");
    bg.addColorStop(1, preset.isNight ? "#2a3e7d" : "#fdf5e4");
    bbCtx.fillStyle = bg;
    bbCtx.fillRect(0, 0, w, h);

    // Subtle polka texture
    bbCtx.fillStyle = preset.isNight ? "rgba(130, 165, 255, 0.16)" : "rgba(25, 200, 185, 0.10)";
    for (let gx = 40; gx < w; gx += 72) {
      for (let gy = 40; gy < h; gy += 72) {
        bbCtx.beginPath();
        bbCtx.arc(gx, gy, 5, 0, Math.PI * 2);
        bbCtx.fill();
      }
    }

    const ax = AVATAR_X;
    const ay = AVATAR_Y;
    const ar = AVATAR_R;
    bbCtx.save();
    bbCtx.beginPath();
    bbCtx.arc(ax, ay, ar + 14, 0, Math.PI * 2);
    bbCtx.fillStyle = "#ffffff";
    bbCtx.fill();
    bbCtx.lineWidth = 10;
    bbCtx.strokeStyle = "#19c8b9";
    bbCtx.stroke();

    let drawnReal = false;
    if (avatarPlayer) {
      drawAvatarSourceToCircle(
        avatarPlayer.canvas,
        avatarPlayer.canvas.width,
        avatarPlayer.canvas.height
      );
      drawnReal = true;
    } else if (loadedAvatarImg && loadedAvatarImg.complete && loadedAvatarImg.naturalWidth > 0) {
      try {
        drawAvatarSourceToCircle(
          loadedAvatarImg,
          loadedAvatarImg.naturalWidth,
          loadedAvatarImg.naturalHeight
        );
        drawnReal = true;
      } catch {
        loadedAvatarImg = null;
      }
    }
    if (!drawnReal) {
      bbCtx.beginPath();
      bbCtx.arc(ax, ay, ar, 0, Math.PI * 2);
      const avBg = bbCtx.createRadialGradient(ax - 35, ay - 45, 20, ax, ay, ar);
      avBg.addColorStop(0, "#ffe4a3");
      avBg.addColorStop(1, "#e89e52");
      bbCtx.fillStyle = avBg;
      bbCtx.fill();
      bbCtx.clip();
      drawDefaultRabbitAvatar(ax, ay);
    }
    bbCtx.restore();

    drawWeatherBadge(preset);

    const rx = 408;
    bbCtx.textAlign = "left";
    bbCtx.fillStyle = "#19c8b9";
    bbCtx.beginPath();
    bbCtx.roundRect(rx, 105, 224, 46, 23);
    bbCtx.fill();
    bbCtx.fillStyle = "#ffffff";
    bbCtx.font = '800 24px ui-rounded, "PingFang SC", sans-serif';
    bbCtx.fillText("● 岛主工作台", rx + 26, 129);

    const displayNick = profile.nickname || "岛主";
    const nickFontSize = displayNick.length > 7 ? 42 : displayNick.length > 4 ? 56 : 72;
    bbCtx.fillStyle = preset.isNight ? "#ffffff" : "#253e38";
    bbCtx.font = `900 ${nickFontSize}px ui-rounded, "PingFang SC", sans-serif`;
    bbCtx.fillText(displayNick, rx, 224, 326);

    bbCtx.fillStyle = preset.isNight ? "#bfd0ff" : "#5e756d";
    bbCtx.font = '700 28px ui-rounded, "PingFang SC", sans-serif';
    bbCtx.fillText("Work Island Owner", rx, 286);

    const badgeLine =
      profile.weatherBadgeText || `${preset.emoji} ${preset.label} · ${preset.temp}`;
    bbCtx.fillStyle = preset.isNight ? "rgba(255,255,255,0.14)" : "rgba(25,200,185,0.12)";
    bbCtx.beginPath();
    bbCtx.roundRect(rx, 336, 316, 62, 18);
    bbCtx.fill();
    bbCtx.fillStyle = preset.isNight ? "#ffe9a8" : "#118c81";
    bbCtx.font = '800 28px ui-rounded, "PingFang SC", sans-serif';
    bbCtx.fillText(badgeLine, rx + 20, 369, 276);

    bbTex.needsUpdate = true;
  }

  function buildAvatarLoadCandidates(src: string): AvatarLoadCandidate[] {
    const trimmed = src.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("data:") || trimmed.startsWith("blob:") || trimmed.startsWith("/")) {
      return [{ url: trimmed, useCors: false }];
    }
    try {
      const url = new URL(trimmed, window.location.href);
      if (url.origin === window.location.origin) {
        return [{ url: trimmed, useCors: false }];
      }
      if (url.pathname.startsWith("/uploads/")) {
        // 优先走 Vite / 同源代理避免跨域头像无法写入 WebGL CanvasTexture，保留直连回退兼容生产独立 CORS 域名
        return [
          { url: url.pathname + url.search, useCors: false },
          { url: trimmed, useCors: true },
        ];
      }
      return [{ url: trimmed, useCors: true }];
    } catch {
      return [{ url: trimmed, useCors: true }];
    }
  }

  function isCanvasSafeImage(img: HTMLImageElement): boolean {
    try {
      const testCanvas = document.createElement("canvas");
      testCanvas.width = 2;
      testCanvas.height = 2;
      const tCtx = testCanvas.getContext("2d");
      if (!tCtx) return true;
      tCtx.drawImage(img, 0, 0, 2, 2);
      tCtx.getImageData(0, 0, 1, 1);
      return true;
    } catch {
      return false;
    }
  }

  function loadStaticAvatar(candidates: AvatarLoadCandidate[], token: number) {
    const tryCandidate = (index: number) => {
      if (token !== avatarLoadToken || disposed) return;
      if (index >= candidates.length) {
        loadedAvatarImg = null;
        if (currentPreset) drawBillboardCanvas(currentPreset);
        return;
      }
      const { url, useCors } = candidates[index];
      const img = new Image();
      if (useCors) {
        img.crossOrigin = "anonymous";
      }
      img.onload = () => {
        if (token !== avatarLoadToken || disposed) return;
        if (!isCanvasSafeImage(img)) {
          tryCandidate(index + 1);
          return;
        }
        loadedAvatarImg = img;
        if (currentPreset) drawBillboardCanvas(currentPreset);
      };
      img.onerror = () => {
        if (token !== avatarLoadToken || disposed) return;
        tryCandidate(index + 1);
      };
      img.src = url;
    };

    tryCandidate(0);
  }

  function loadAvatarImage(src: string) {
    releaseAvatarPlayer();
    const candidates = buildAvatarLoadCandidates(src);
    if (candidates.length === 0) {
      loadedAvatarImg = null;
      if (currentPreset) drawBillboardCanvas(currentPreset);
      return;
    }
    const token = ++avatarLoadToken;
    void createAnimatedAvatarPlayer(candidates, () => token !== avatarLoadToken || disposed).then(
      (player) => {
        if (token !== avatarLoadToken || disposed) {
          player?.dispose();
          return;
        }
        if (player) {
          avatarPlayer = player;
          loadedAvatarImg = null;
          if (currentPreset) drawBillboardCanvas(currentPreset);
        } else {
          loadStaticAvatar(candidates, token);
        }
      }
    );
  }

  // ==========================================
  // 2. Landmark 1: 「灵感树屋」 (记录日常 daily) at (-3.65, 0.58, 1.55)
  // ==========================================
  const dailyGroup = new THREE.Group();
  dailyGroup.name = "landmark-daily";
  dailyGroup.position.set(-3.65, 0.58, 1.55);
  dailyGroup.rotation.y = 0.52;
  group.add(dailyGroup);

  const dailyHover = makeHoverRing(1.26);
  dailyGroup.add(dailyHover.ring);

  const dailyContent = new THREE.Group();
  dailyGroup.add(dailyContent);

  // Mossy stone mound & organic twisting trunk + 4 buttress roots
  const rootMound = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.85, 0.14, 16), stoneMat);
  rootMound.position.y = 0.07;
  rootMound.receiveShadow = true;
  dailyContent.add(rootMound);

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(-0.08, 0.55, 0.05),
    new THREE.Vector3(0.05, 1.15, -0.04),
    new THREE.Vector3(0, 1.85, -0.05),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 12, 0.25, 10, false), woodMat);
  trunk.castShadow = true;
  dailyContent.add(trunk);

  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.4;
    const rc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.18, 0.42, Math.sin(a) * 0.18),
      new THREE.Vector3(Math.cos(a) * 0.44, 0.16, Math.sin(a) * 0.44),
      new THREE.Vector3(Math.cos(a) * 0.65, 0.04, Math.sin(a) * 0.65),
    ]);
    const rootMesh = new THREE.Mesh(new THREE.TubeGeometry(rc, 8, 0.075, 8, false), woodMat);
    rootMesh.castShadow = true;
    dailyContent.add(rootMesh);
  }

  // Cantilevered wooden deck terrace + fence rails + rope ladder
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.86, 0.12, 16), woodMat);
  deck.position.set(0.06, 0.88, 0.08);
  deck.castShadow = true;
  deck.receiveShadow = true;
  dailyContent.add(deck);

  for (let p = 0; p < 7; p++) {
    const pa = (p / 8) * Math.PI * 2 + 0.3;
    const px = 0.06 + Math.cos(pa) * 0.8;
    const pz = 0.08 + Math.sin(pa) * 0.8;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.3, 8), darkOakMat);
    post.position.set(px, 1.07, pz);
    dailyContent.add(post);
  }
  const deckRail = new THREE.Mesh(
    new THREE.TorusGeometry(0.8, 0.028, 8, 24, Math.PI * 1.55),
    darkOakMat
  );
  deckRail.rotation.x = Math.PI / 2;
  deckRail.rotation.z = 0.85;
  deckRail.position.set(0.06, 1.18, 0.08);
  dailyContent.add(deckRail);

  // Leaning wooden rope ladder down to grass
  const ladder = new THREE.Group();
  ladder.position.set(0.55, 0.45, 0.78);
  ladder.rotation.set(0.28, 0.35, -0.05);
  for (const lx of [-0.12, 0.12]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.96, 6), creamTrimMat);
    rail.position.x = lx;
    ladder.add(rail);
  }
  for (let s = -2; s <= 2; s++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 6), woodMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.y = s * 0.18;
    ladder.add(rung);
  }
  dailyContent.add(ladder);

  // Cozy Plank-Walled Treehouse Cabin + Overhanging Shingle Roof + Round Brass Window + Porch Lantern
  const tCabin = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.7, 0.86), woodMat);
  tCabin.position.set(0.06, 1.28, 0.06);
  tCabin.castShadow = true;
  dailyContent.add(tCabin);

  // Pitched shingle roof panels
  for (const side of [-1, 1]) {
    const roofSlope = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 1.12), cabinRoofMat);
    roofSlope.position.set(0.06 + side * 0.32, 1.82, 0.06);
    roofSlope.rotation.z = -side * 0.56;
    roofSlope.castShadow = true;
    dailyContent.add(roofSlope);
  }
  const tRidge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.14, 10), darkOakMat);
  tRidge.rotation.x = Math.PI / 2;
  tRidge.position.set(0.06, 2.02, 0.06);
  dailyContent.add(tRidge);

  // Round glowing hobbit window + brass bezel + flowerbox
  const tWinFrame = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 10, 22), brassMat);
  tWinFrame.position.set(0.06, 1.32, 0.5);
  const tWinGlass = new THREE.Mesh(new THREE.CircleGeometry(0.16, 18), warmWinMat);
  tWinGlass.position.set(0.06, 1.32, 0.495);
  const tCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.03), darkOakMat);
  tCrossH.position.set(0.06, 1.32, 0.51);
  const tCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.32, 0.03), darkOakMat);
  tCrossV.position.set(0.06, 1.32, 0.51);
  const tFlowerBox = makeFlowerBox(0.42);
  tFlowerBox.position.set(0.06, 1.07, 0.55);
  dailyContent.add(tWinFrame, tWinGlass, tCrossH, tCrossV, tFlowerBox);

  const treeLantern = makeHangingLantern(0.92);
  treeLantern.position.set(-0.34, 1.56, 0.55);
  dailyContent.add(treeLantern);

  // Lush 3-Tone Multi-Cluster Canopy Crown
  const canopyCrown = new THREE.Group();
  canopyCrown.position.y = 1.92;
  const clusters: [number, number, number, number, THREE.MeshStandardMaterial][] = [
    [-0.64, 0.04, -0.14, 0.54, folDeepMat],
    [0.62, 0.08, -0.1, 0.5, folDeepMat],
    [-0.12, 0.25, -0.45, 0.56, folDeepMat],
    [-0.36, 0.4, 0.14, 0.48, folMidMat],
    [0.36, 0.42, 0.16, 0.46, folMidMat],
    [0.02, 0.62, -0.08, 0.6, folTopMat],
    [-0.22, 0.68, 0.18, 0.4, folTopMat],
    [0.24, 0.66, -0.22, 0.38, folTopMat],
  ];
  for (const [cx, cy, cz, r, mat] of clusters) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
    sp.position.set(cx, cy, cz);
    sp.castShadow = true;
    canopyCrown.add(sp);
  }
  dailyContent.add(canopyCrown);

  // Classic Red Diary Mailbox + Flag beside Treehouse Base
  const diaryBox = new THREE.Group();
  diaryBox.position.set(-0.82, 0, 0.52);
  diaryBox.rotation.y = 0.25;
  const mbPost = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.54, 8), darkOakMat);
  mbPost.position.y = 0.27;
  const mbBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.34), coralMat);
  mbBody.position.y = 0.58;
  mbBody.castShadow = true;
  const mbBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 12), coralMat);
  mbBarrel.rotation.x = Math.PI / 2;
  mbBarrel.position.y = 0.68;
  const mbFlag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.07), brassMat);
  mbFlag.position.set(0.16, 0.68, 0.04);
  diaryBox.add(mbPost, mbBody, mbBarrel, mbFlag);
  dailyContent.add(diaryBox);

  const dailyAnchor = new THREE.Object3D();
  dailyAnchor.position.set(-0.28, 2.55, 0.32);
  dailyGroup.add(dailyAnchor);

  // ==========================================
  // 3. Landmark 2: 「奶油手账书屋」 (新建文档 doc) at (3.35, 0.58, -1.65)
  // ==========================================
  const docGroup = new THREE.Group();
  docGroup.name = "landmark-doc";
  docGroup.position.set(3.35, 0.58, -1.65);
  docGroup.rotation.y = -0.58;
  group.add(docGroup);

  const docHover = makeHoverRing(1.32);
  docGroup.add(docHover.ring);

  const docContent = new THREE.Group();
  docGroup.add(docContent);

  // Stone foundation plinth + front entry steps
  const docPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 1.56), stoneMat);
  docPlinth.position.y = 0.09;
  docPlinth.castShadow = true;
  docPlinth.receiveShadow = true;
  const stepA = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.26), stoneMat);
  stepA.position.set(-0.28, 0.05, 0.86);
  docContent.add(docPlinth, stepA);

  // Warm stucco cottage walls + dark-oak half-timber corner beams
  const cottageBody = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.06, 1.32), stuccoMat);
  cottageBody.position.y = 0.71;
  cottageBody.castShadow = true;
  cottageBody.receiveShadow = true;
  docContent.add(cottageBody);

  for (const bx of [-0.8, 0.8]) {
    for (const bz of [-0.65, 0.65]) {
      const cornerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.08, 0.11), darkOakMat);
      cornerBeam.position.set(bx, 0.71, bz);
      cornerBeam.castShadow = true;
      docContent.add(cornerBeam);
    }
  }
  const tieBeamF = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.09, 0.09), darkOakMat);
  tieBeamF.position.set(0, 1.22, 0.66);
  const tieBeamB = tieBeamF.clone();
  tieBeamB.position.z = -0.66;
  docContent.add(tieBeamF, tieBeamB);

  // Gable attic fill triangles + overhanging scalloped terracotta shingle pitched roof
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-0.82, 0);
  gableShape.lineTo(0.82, 0);
  gableShape.lineTo(0, 0.68);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 1.32, bevelEnabled: false });
  gableGeo.translate(0, 1.24, -0.66);
  const gableBody = new THREE.Mesh(gableGeo, stuccoMat);
  gableBody.castShadow = true;
  docContent.add(gableBody);

  for (const side of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 1.62), terraRoofMat);
    slope.position.set(side * 0.48, 1.56, 0);
    slope.rotation.z = -side * 0.66;
    slope.castShadow = true;
    docContent.add(slope);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.08), creamTrimMat);
    fascia.position.set(side * 0.48, 1.54, 0.79);
    fascia.rotation.z = -side * 0.66;
    docContent.add(fascia);
  }
  const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.66, 10), creamTrimMat);
  ridgeCap.rotation.x = Math.PI / 2;
  ridgeCap.position.set(0, 1.94, 0);
  docContent.add(ridgeCap);

  // Cute front Gabled Dormer Window protruding from roof slope
  const dormer = new THREE.Group();
  dormer.position.set(0.32, 1.58, 0.45);
  const dormBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.36), stuccoMat);
  dormer.add(dormBox);
  for (const side of [-1, 1]) {
    const ds = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.055, 0.44), terraRoofMat);
    ds.position.set(side * 0.12, 0.22, 0.02);
    ds.rotation.z = -side * 0.65;
    dormer.add(ds);
  }
  const dormWin = new THREE.Mesh(new THREE.CircleGeometry(0.11, 14), warmWinMat);
  dormWin.position.set(0, 0.02, 0.185);
  const dormRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 8, 18), creamTrimMat);
  dormRing.position.set(0, 0.02, 0.19);
  dormer.add(dormWin, dormRing);
  docContent.add(dormer);

  // Arched Teal Door + Brass Knocker + Striped Cafe Awning
  const doorSurround = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.08), stoneMat);
  doorSurround.position.set(-0.34, 0.54, 0.66);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.62, 0.09), tealMat);
  doorPanel.position.set(-0.34, 0.5, 0.68);
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), brassMat);
  doorKnob.position.set(-0.22, 0.48, 0.74);
  docContent.add(doorSurround, doorPanel, doorKnob);

  const cafeAwning = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.08, 0.42),
    new THREE.MeshStandardMaterial({ map: cafeAwningTex, roughness: 0.65 })
  );
  cafeAwning.position.set(-0.34, 0.96, 0.84);
  cafeAwning.rotation.x = 0.34;
  cafeAwning.castShadow = true;
  docContent.add(cafeAwning);

  // Warm glowing 4-pane bay window + flower box + hanging porch lantern
  const bayFrame = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.1), creamTrimMat);
  bayFrame.position.set(0.36, 0.74, 0.67);
  const bayGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.38), warmWinMat);
  bayGlass.position.set(0.36, 0.74, 0.725);
  const mulH = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.04), darkOakMat);
  mulH.position.set(0.36, 0.74, 0.73);
  const mulV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4, 0.04), darkOakMat);
  mulV.position.set(0.36, 0.74, 0.73);
  const docFlowerBox = makeFlowerBox(0.52);
  docFlowerBox.position.set(0.36, 0.46, 0.74);
  const docLantern = makeHangingLantern(0.95);
  docLantern.position.set(0.02, 0.94, 0.74);
  docContent.add(bayFrame, bayGlass, mulH, mulV, docFlowerBox, docLantern);

  // Brick Chimney + Ceramic Cap + Smoke Puffs
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.65, 0.28),
    new THREE.MeshStandardMaterial({ color: "#b66854", roughness: 0.78 })
  );
  chimney.position.set(-0.46, 1.82, -0.22);
  chimney.castShadow = true;
  const chimneyLip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.36), stoneMat);
  chimneyLip.position.set(-0.46, 2.15, -0.22);
  docContent.add(chimney, chimneyLip);

  // Pre-allocated fixed smoke pool: zero Mesh/Material allocations during animation
  const SMOKE_CAPACITY = 10;
  const smokeGeo = new THREE.SphereGeometry(0.12, 10, 8);
  const smokePool: Array<PuffSmoke & { active: boolean; mat: THREE.MeshBasicMaterial }> = [];
  for (let i = 0; i < SMOKE_CAPACITY; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const m = new THREE.Mesh(smokeGeo, mat);
    m.visible = false;
    docContent.add(m);
    smokePool.push({ mesh: m, mat, life: 0, maxLife: 1.8, vy: 0.55, active: false });
  }
  let smokeCursor = 0;
  let smokeTimer = 0;

  function emitSmoke(burst = false) {
    const count = burst ? 5 : 1;
    for (let i = 0; i < count; i++) {
      let slot = smokePool.find((s) => !s.active);
      if (!slot) {
        slot = smokePool[smokeCursor++ % SMOKE_CAPACITY];
      }
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 1.8;
      slot.vy = 0.55 + Math.random() * 0.35;
      slot.mesh.visible = true;
      slot.mesh.position.set(
        -0.46 + (Math.random() - 0.5) * 0.12,
        2.25,
        -0.22 + (Math.random() - 0.5) * 0.12
      );
      slot.mesh.scale.setScalar(burst ? 0.9 + Math.random() * 0.6 : 0.7);
      slot.mat.opacity = 0.66;
    }
  }

  const docAnchor = new THREE.Object3D();
  docAnchor.position.set(0, 2.38, 0.2);
  docGroup.add(docAnchor);

  // ==========================================
  // 4. Landmark 3: 「糖果任务亭」 (新建待办 todo) at (3.60, 0.58, 1.45)
  // ==========================================
  const todoGroup = new THREE.Group();
  todoGroup.name = "landmark-todo";
  todoGroup.position.set(3.6, 0.58, 1.45);
  todoGroup.rotation.y = -0.62;
  group.add(todoGroup);

  const todoHover = makeHoverRing(1.24);
  todoGroup.add(todoHover.ring);

  const todoContent = new THREE.Group();
  todoGroup.add(todoContent);

  // Carved Octagonal Stone Dais + Low Wooden Balustrade
  const gazeboBase = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.16, 0.18, 8), stoneMat);
  gazeboBase.position.y = 0.09;
  gazeboBase.castShadow = true;
  gazeboBase.receiveShadow = true;
  todoContent.add(gazeboBase);

  // 4 Turned Timber Columns + Knee Braces
  const colPositions: [number, number][] = [
    [-0.64, 0.52],
    [0.64, 0.52],
    [0.64, -0.52],
    [-0.64, -0.52],
  ];
  for (const [cx, cz] of colPositions) {
    const col = new THREE.Mesh(makeTurnedColumnGeo(1.22, 0.055), creamTrimMat);
    col.position.set(cx, 0.18, cz);
    col.castShadow = true;
    todoContent.add(col);
  }

  // Low Wooden Balustrades on Left, Right, Back
  const backRail = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 0.06), darkOakMat);
  backRail.position.set(0, 0.52, -0.52);
  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.0), darkOakMat);
  leftRail.position.set(-0.64, 0.52, 0);
  const rightRail = leftRail.clone();
  rightRail.position.x = 0.64;
  todoContent.add(backRail, leftRail, rightRail);

  // Graceful Concave Bell-Curve Pagoda Canopy with Striped Canvas + Golden Ribs & Finial
  const gazeboRoof = new THREE.Mesh(
    makeBellCanopyGeo(1.28, 0.88, 12),
    new THREE.MeshStandardMaterial({
      map: gazeboStripesTex,
      roughness: 0.58,
      side: THREE.DoubleSide,
    })
  );
  gazeboRoof.position.y = 1.38;
  gazeboRoof.castShadow = true;
  todoContent.add(gazeboRoof);

  const eaveTrim = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.042, 8, 24), brassMat);
  eaveTrim.rotation.x = Math.PI / 2;
  eaveTrim.position.y = 1.4;
  const spireStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.22, 10), brassMat);
  spireStem.position.y = 2.3;
  const spireOrb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), tealMat);
  spireOrb.position.y = 2.44;
  todoContent.add(eaveTrim, spireStem, spireOrb);

  // Pendant central warm globe lantern + festive bunting triangles
  const gazeboLantern = makeHangingLantern(1.05);
  gazeboLantern.position.set(0, 1.36, 0.02);
  todoContent.add(gazeboLantern);

  const buntingGroup = new THREE.Group();
  const flagCols = ["#ff8ea8", "#ffe066", "#58dfd0", "#b8a6ff", "#ffa87a"];
  const flagGeo = new THREE.ConeGeometry(0.06, 0.11, 3);
  flagGeo.rotateX(Math.PI);
  for (let i = 0; i < 5; i++) {
    const fx = -0.44 + i * 0.22;
    const fy = 1.34 - Math.sin((i / 4) * Math.PI) * 0.08;
    const fl = new THREE.Mesh(
      flagGeo,
      new THREE.MeshStandardMaterial({ color: flagCols[i], roughness: 0.45 })
    );
    fl.position.set(fx, fy, 0.54);
    buntingGroup.add(fl);
  }
  todoContent.add(buntingGroup);

  // Detailed Easel Cork Notice Board + 3D Sticky Notes
  const easelGroup = new THREE.Group();
  easelGroup.position.set(0, 0.18, 0.04);
  for (const ex of [-0.36, 0.36]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.92, 8), darkOakMat);
    leg.position.set(ex, 0.46, 0);
    easelGroup.add(leg);
  }
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.62, 0.07), darkOakMat);
  boardFrame.position.set(0, 0.62, 0.02);
  const corkFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.52),
    new THREE.MeshStandardMaterial({ map: corkBoardTex, roughness: 0.72 })
  );
  corkFace.position.set(0, 0.62, 0.058);
  easelGroup.add(boardFrame, corkFace);
  todoContent.add(easelGroup);

  const stickyGroup = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const nm = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.025),
      new THREE.MeshStandardMaterial({ color: flagCols[i], roughness: 0.45 })
    );
    nm.position.set(-0.27 + i * 0.18, 0.8 + (i % 2 === 0 ? 0.04 : -0.04), 0.12);
    nm.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
    stickyGroup.add(nm);
  }
  todoContent.add(stickyGroup);

  const todoAnchor = new THREE.Object3D();
  todoAnchor.position.set(0, 2.38, 0.1);
  todoGroup.add(todoAnchor);

  // ==========================================
  // 5. Landmark 4: 「星轨传送门」 (路径转换 path) at (0.15, 0.58, -3.15)
  // ==========================================
  const pathGroup = new THREE.Group();
  pathGroup.name = "landmark-path";
  pathGroup.position.set(0.15, 0.58, -3.15);
  group.add(pathGroup);

  const pathHover = makeHoverRing(1.24);
  pathGroup.add(pathHover.ring);

  const pathContent = new THREE.Group();
  pathGroup.add(pathContent);

  // Two-Tier Carved Limestone Dais + Glowing Rune Floor Ring
  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.22, 0.14, 24), stoneMat);
  dais1.position.y = 0.07;
  dais1.receiveShadow = true;
  const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.98, 0.12, 24), stoneMat);
  dais2.position.y = 0.18;
  dais2.receiveShadow = true;
  const floorRuneMat = new THREE.MeshBasicMaterial({
    color: "#3ff5e2",
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const floorRune = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.66, 32), floorRuneMat);
  floorRune.rotation.x = -Math.PI / 2;
  floorRune.position.y = 0.245;
  pathContent.add(dais1, dais2, floorRune);

  // Flanking miniature stone lantern bollards
  for (const bx of [-0.94, 0.94]) {
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.36, 8), stoneMat);
    bol.position.set(bx, 0.32, 0.28);
    const bolGlow = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), warmWinMat);
    bolGlow.position.set(bx, 0.54, 0.28);
    const bolCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 8), stoneMat);
    bolCap.position.set(bx, 0.62, 0.28);
    pathContent.add(bol, bolGlow, bolCap);
  }

  // Sculpted Horseshoe Archway built from 11 distinct Limestone Voussoir Masonry Blocks!
  const archCenterY = 0.95;
  const archRadius = 0.74;
  const blockCount = 11;
  for (let i = 0; i < blockCount; i++) {
    const t = i / (blockCount - 1);
    const ang = THREE.MathUtils.lerp(-0.18, Math.PI + 0.18, t);
    const isKeystone = i === 5;
    const bw = isKeystone ? 0.26 : 0.22;
    const bh = isKeystone ? 0.26 : 0.18;
    const bd = isKeystone ? 0.28 : 0.22;
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      isKeystone ? creamTrimMat : stoneMat
    );
    block.position.set(Math.cos(ang) * archRadius, archCenterY + Math.sin(ang) * archRadius, 0);
    block.rotation.z = ang - Math.PI / 2;
    block.castShadow = true;
    pathContent.add(block);
  }
  // Pillar pedestals supporting arch
  for (const sx of [-archRadius, archRadius]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, 0.26), stoneMat);
    pier.position.set(sx, 0.56, 0);
    pier.castShadow = true;
    pathContent.add(pier);
  }
  // Keystone Gold Astrolabe Crest
  const keystoneBadge = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 18), brassMat);
  keystoneBadge.position.set(0, archCenterY + archRadius, 0.15);
  pathContent.add(keystoneBadge);

  // Concentric Gold Astrolabe Ring + Energy Torus + Custom GLSL Swirling Star-Vortex Disc
  const energyRingMat = new THREE.MeshStandardMaterial({
    color: "#36ebdb",
    emissive: new THREE.Color("#19c8b9"),
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  const astroRing = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.028, 10, 36), brassMat);
  astroRing.position.y = archCenterY;
  const portalInnerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.49, 0.032, 10, 32),
    energyRingMat
  );
  portalInnerRing.position.y = archCenterY;
  const portalOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), energyRingMat);
  portalOrb.position.y = archCenterY;

  const vortexUniforms = { uTime: { value: 0 }, uBoost: { value: 0 } };
  const vortexDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 32),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: vortexUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUvPos;
        void main() {
          vUvPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uBoost;
        varying vec2 vUvPos;
        void main() {
          float r = length(vUvPos) / 0.50;
          float ang = atan(vUvPos.y, vUvPos.x);
          float swirl = sin(ang * 4.0 - r * 12.0 + uTime * (2.8 + uBoost * 5.0)) * 0.5 + 0.5;
          float ringGlow = smoothstep(0.98, 0.65, r);
          vec3 c1 = vec3(0.10, 0.85, 0.78);
          vec3 c2 = vec3(0.65, 0.98, 0.94);
          vec3 col = mix(c1, c2, swirl * 0.75 + (1.0 - r) * 0.35);
          float alpha = ringGlow * (0.28 + swirl * 0.36 + uBoost * 0.25);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
  );
  vortexDisc.position.y = archCenterY;
  pathContent.add(astroRing, portalInnerRing, portalOrb, vortexDisc);

  // Multi-plaque Turned Wooden Wayfinder Signpost
  const signPost = new THREE.Mesh(makeTurnedColumnGeo(1.08, 0.036), darkOakMat);
  signPost.position.set(1.08, 0.14, 0.25);
  const arrowA = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.04), butterMat);
  arrowA.position.set(1.08, 1.0, 0.28);
  arrowA.rotation.y = 0.25;
  const arrowB = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.04), tealMat);
  arrowB.position.set(1.08, 0.84, 0.28);
  arrowB.rotation.y = -0.35;
  const arrowC = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.04), coralMat);
  arrowC.position.set(1.08, 0.68, 0.28);
  arrowC.rotation.y = 0.12;
  pathContent.add(signPost, arrowA, arrowB, arrowC);

  const pathAnchor = new THREE.Object3D();
  pathAnchor.position.set(0.45, 0.88, 0.45);
  pathGroup.add(pathAnchor);

  const animStates = {
    daily: { hovered: false, bounce: 0, hoverMix: 0 },
    doc: { hovered: false, bounce: 0, hoverMix: 0 },
    todo: { hovered: false, bounce: 0, hoverMix: 0 },
    path: { hovered: false, bounce: 0, hoverMix: 0 },
  };

  const actions: ActionLandmark[] = [
    {
      id: "daily",
      label: "记录日常",
      icon: "✎",
      toastText: "✎ 已打开「灵感树屋」· 记录今天的工作日常",
      group: dailyGroup,
      pinAnchor: dailyAnchor,
      setHover: (h) => {
        animStates.daily.hovered = h;
      },
      triggerAction: () => {
        animStates.daily.bounce = 1.0;
      },
      update: (dt, elapsed) => {
        const s = animStates.daily;
        s.hoverMix += ((s.hovered ? 1 : 0) - s.hoverMix) * Math.min(1, dt * 8);
        s.bounce = Math.max(0, s.bounce - dt * 1.4);
        dailyHover.mat.opacity = s.hoverMix * 0.74;
        const sc = 1 + s.hoverMix * 0.07 + Math.sin(s.bounce * Math.PI) * 0.08;
        dailyContent.scale.setScalar(sc);
        canopyCrown.rotation.z =
          Math.sin(elapsed * 2.1) * 0.025 + Math.sin(s.bounce * Math.PI * 3) * 0.08 * s.bounce;
        treeLantern.rotation.z = Math.sin(elapsed * 2.6) * 0.06;
      },
    },
    {
      id: "doc",
      label: "新建文档",
      icon: "📄",
      toastText: "📄 已前往「奶油手账书屋」· 新建工作文档",
      group: docGroup,
      pinAnchor: docAnchor,
      setHover: (h) => {
        animStates.doc.hovered = h;
      },
      triggerAction: () => {
        animStates.doc.bounce = 1.0;
        emitSmoke(true);
      },
      update: (dt, elapsed) => {
        const s = animStates.doc;
        s.hoverMix += ((s.hovered ? 1 : 0) - s.hoverMix) * Math.min(1, dt * 8);
        s.bounce = Math.max(0, s.bounce - dt * 1.4);
        docHover.mat.opacity = s.hoverMix * 0.74;
        docContent.scale.setScalar(1 + s.hoverMix * 0.07 + Math.sin(s.bounce * Math.PI) * 0.07);
        docLantern.rotation.z = Math.sin(elapsed * 2.4 + 0.5) * 0.05;

        smokeTimer -= dt;
        if (smokeTimer <= 0) {
          smokeTimer = 0.72;
          emitSmoke(false);
        }
        for (let i = 0; i < smokePool.length; i++) {
          const sp = smokePool[i];
          if (!sp.active) continue;
          sp.life += dt;
          const p = sp.life / sp.maxLife;
          if (p >= 1) {
            sp.active = false;
            sp.mesh.visible = false;
            continue;
          }
          sp.mesh.position.y += dt * sp.vy;
          sp.mesh.position.x += dt * 0.16;
          sp.mesh.scale.setScalar(0.75 + p * 0.95);
          sp.mat.opacity = (1 - p) * 0.66;
        }
      },
    },
    {
      id: "todo",
      label: "新建待办",
      icon: "☑",
      toastText: "☑ 已前往「糖果任务亭」· 新建待办清单",
      group: todoGroup,
      pinAnchor: todoAnchor,
      setHover: (h) => {
        animStates.todo.hovered = h;
      },
      triggerAction: () => {
        animStates.todo.bounce = 1.0;
      },
      update: (dt, elapsed) => {
        const s = animStates.todo;
        s.hoverMix += ((s.hovered ? 1 : 0) - s.hoverMix) * Math.min(1, dt * 8);
        s.bounce = Math.max(0, s.bounce - dt * 1.4);
        todoHover.mat.opacity = s.hoverMix * 0.74;
        todoContent.scale.setScalar(1 + s.hoverMix * 0.07 + Math.sin(s.bounce * Math.PI) * 0.08);
        stickyGroup.rotation.z =
          Math.sin(elapsed * 2.5) * 0.02 + Math.sin(s.bounce * Math.PI * 4) * 0.08 * s.bounce;
        gazeboLantern.rotation.z = Math.sin(elapsed * 2.1 + 1.0) * 0.05;
      },
    },
    {
      id: "path",
      label: "路径转换",
      icon: "⇄",
      toastText: "⇄ 已激活「星轨传送门」· 打开路径转换器",
      group: pathGroup,
      pinAnchor: pathAnchor,
      setHover: (h) => {
        animStates.path.hovered = h;
      },
      triggerAction: () => {
        animStates.path.bounce = 1.0;
      },
      update: (dt, elapsed) => {
        const s = animStates.path;
        s.hoverMix += ((s.hovered ? 1 : 0) - s.hoverMix) * Math.min(1, dt * 8);
        s.bounce = Math.max(0, s.bounce - dt * 1.1);
        pathHover.mat.opacity = s.hoverMix * 0.74;
        pathContent.scale.setScalar(1 + s.hoverMix * 0.07);
        const speed = 1.2 + s.hoverMix * 2.5 + s.bounce * 8.0;
        astroRing.rotation.z -= dt * speed * 0.45;
        portalInnerRing.rotation.z += dt * speed;
        portalInnerRing.rotation.y = Math.sin(elapsed * 1.4) * 0.24;
        portalOrb.rotation.y -= dt * speed * 1.2;
        portalOrb.position.y = archCenterY + Math.sin(elapsed * 2.6) * 0.06;
        vortexUniforms.uTime.value = elapsed;
        vortexUniforms.uBoost.value = s.bounce;
        energyRingMat.emissiveIntensity = 1.0 + s.hoverMix * 0.6 + s.bounce * 1.4;
      },
    },
  ];

  return {
    group,
    billboard,
    actions,
    setProfile(nextProfile) {
      const avatarChanged = nextProfile.avatarSrc !== lastAvatarSrc;
      profile = { ...nextProfile };
      if (avatarChanged) {
        lastAvatarSrc = nextProfile.avatarSrc;
        loadAvatarImage(nextProfile.avatarSrc);
      } else if (currentPreset) {
        drawBillboardCanvas(currentPreset);
      }
    },
    triggerBillboard() {
      bbPopTimer = 1.0;
    },
    applyWeather(preset) {
      currentPreset = preset;
      drawBillboardCanvas(preset);

      folDeepMat.color.copy(folDeepDay).lerp(folSakuraDeep, preset.sakuraIntensity * 0.85);
      folMidMat.color.copy(folMidDay).lerp(folSakuraMid, preset.sakuraIntensity * 0.85);
      folTopMat.color.copy(folTopDay).lerp(folSakuraTop, preset.sakuraIntensity * 0.85);
      if (preset.snowGroundMix > 0.1) {
        folDeepMat.color.lerp(folSnow, preset.snowGroundMix * 0.42);
        folMidMat.color.lerp(folSnow, preset.snowGroundMix * 0.56);
        folTopMat.color.lerp(folSnow, preset.snowGroundMix * 0.78);
      }

      const glow = preset.isNight
        ? 1.75
        : preset.rainIntensity > 0.2 || preset.hazeOpacity > 0.2
          ? 1.25
          : 0.72;
      warmWinMat.emissiveIntensity = glow;
      bbScreenMat.emissiveIntensity = preset.isNight ? 0.58 : 0.24;
    },
    update(dt, elapsed, preset) {
      if (bbPopTimer > 0) {
        bbPopTimer = Math.max(0, bbPopTimer - dt * 1.6);
      }
      billboard.scale.setScalar(1 + Math.sin(bbPopTimer * Math.PI) * 0.09);

      if (!disposed && avatarPlayer) {
        avatarPlayer.update(dt, refreshAnimatedAvatarOnBillboard);
      }

      for (const act of actions) {
        act.update(dt, elapsed, preset);
      }
    },
    dispose() {
      disposed = true;
      avatarLoadToken++;
      releaseAvatarPlayer();
    },
  };
}
