import * as THREE from "three";
import type { WeatherPreset } from "./weatherConfig";

export interface MarqueeProfileState {
  greeting: string;
  nickname: string;
  weatherSummary: string;
}

export interface MarqueeRingHandle {
  group: THREE.Group;
  setContent: (content: MarqueeProfileState) => void;
  applyWeather: (preset: WeatherPreset) => void;
  update: (dt: number, elapsed: number) => void;
}

function getGreetingByHour(): string {
  const h = new Date().getHours();
  if (h < 6) return "夜深了";
  if (h < 11) return "早上好";
  if (h < 14) return "中午好";
  if (h < 18) return "下午好";
  return "晚上好";
}

export function createMarqueeRing(): MarqueeRingHandle {
  const group = new THREE.Group();
  group.name = "marquee-ring";

  // Sloped open amphitheater frustum (botR > topR tilts outer face UPWARD toward bird's-eye camera!)
  const topR = 5.62;
  const botR = 6.24;
  const bandH = 0.64;
  const centerY = 1.06;

  // Dynamic repeating marquee CanvasTexture (logical 2048x180 rendered to 1024x128 for lower VRAM)
  const MARQUEE_W = 2048;
  const MARQUEE_H = 180;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(canvas.width / MARQUEE_W, 0, 0, canvas.height / MARQUEE_H, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const ribbonMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color("#ffffff"),
    emissiveMap: tex,
    emissiveIntensity: 0.95,
    roughness: 0.28,
    metalness: 0.05,
    side: THREE.FrontSide,
  });

  const outerRibbon = new THREE.Mesh(
    new THREE.CylinderGeometry(topR, botR, bandH, 112, 1, true),
    ribbonMat
  );
  outerRibbon.position.y = centerY;
  group.add(outerRibbon);

  // Light champagne-pearl inner casing
  const innerMat = new THREE.MeshStandardMaterial({
    color: "#e6f2ed",
    roughness: 0.5,
    metalness: 0.1,
    side: THREE.BackSide,
  });
  const innerRibbon = new THREE.Mesh(
    new THREE.CylinderGeometry(topR - 0.03, botR - 0.03, bandH, 96, 1, true),
    innerMat
  );
  innerRibbon.position.y = centerY;
  group.add(innerRibbon);

  // Top & Bottom Neon LED Light-Pipe Rims
  const glowMat = new THREE.MeshStandardMaterial({
    color: "#3be3cf",
    emissive: new THREE.Color("#3be3cf"),
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  const topNeon = new THREE.Mesh(new THREE.TorusGeometry(topR, 0.038, 12, 112), glowMat);
  topNeon.rotation.x = Math.PI / 2;
  topNeon.position.y = centerY + bandH * 0.5;

  const botNeon = new THREE.Mesh(new THREE.TorusGeometry(botR, 0.038, 12, 112), glowMat);
  botNeon.rotation.x = Math.PI / 2;
  botNeon.position.y = centerY - bandH * 0.5;
  group.add(topNeon, botNeon);

  // 6 Minimalist Cream & Brass Support Pillars along the island perimeter
  const postMat = new THREE.MeshStandardMaterial({
    color: "#e9dfc8",
    roughness: 0.55,
    metalness: 0.15,
  });
  const baseRingMat = new THREE.MeshStandardMaterial({
    color: "#d6b576",
    roughness: 0.35,
    metalness: 0.5,
  });
  const pillarGeo = new THREE.CylinderGeometry(0.052, 0.068, centerY - 0.42, 10);
  const footGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.12, 12);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = Math.sin(a) * botR;
    const pz = Math.cos(a) * botR;
    const pillar = new THREE.Mesh(pillarGeo, postMat);
    pillar.position.set(px, (centerY + 0.42) * 0.5 - 0.05, pz);
    pillar.castShadow = true;
    const foot = new THREE.Mesh(footGeo, baseRingMat);
    foot.position.set(px, 0.5, pz);
    group.add(pillar, foot);
  }

  let lastHour = -1;
  let hourCheckAccum = 0;
  let currentPreset: WeatherPreset | null = null;
  let profile: MarqueeProfileState = {
    greeting: getGreetingByHour(),
    nickname: "",
    weatherSummary: "",
  };

  function redrawRibbon(preset: WeatherPreset) {
    const w = MARQUEE_W;
    const h = MARQUEE_H;
    ctx.clearRect(0, 0, w, h);

    // Rich translucent-jewel LED gradient strip
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, preset.marqueeBg);
    bg.addColorStop(0.5, preset.isNight ? "#1c2d61" : "#1f5a5c");
    bg.addColorStop(1, preset.marqueeBg);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Crisp glowing border bands
    ctx.fillStyle = preset.marqueeGlow;
    ctx.fillRect(0, 0, w, 12);
    ctx.fillRect(0, h - 12, w, 12);

    const activeGreeting = profile.greeting || getGreetingByHour();
    const greetSeg = profile.nickname ? `${activeGreeting}，${profile.nickname}` : activeGreeting;
    const line = profile.weatherSummary
      ? `✦ ${greetSeg}  ·  ${preset.emoji} ${profile.weatherSummary}   `
      : `✦ ${greetSeg}  ·  ${preset.emoji} ${preset.label} ${preset.temp}  ·  ${preset.advice}   `;

    ctx.font = '900 76px ui-rounded, "PingFang SC", "Hiragino Sans GB", sans-serif';
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.shadowColor = preset.marqueeGlow;
    ctx.shadowBlur = 18;
    ctx.fillStyle = preset.marqueeText;

    const metrics = ctx.measureText(line);
    const scaleX = Math.min(1.0, (w - 64) / Math.max(1, metrics.width));
    ctx.save();
    ctx.translate(32, h / 2 + 2);
    ctx.scale(scaleX, 1);
    ctx.fillText(line, 0, 0);
    ctx.restore();

    tex.needsUpdate = true;
  }

  return {
    group,
    setContent(content) {
      profile = { ...content };
      if (currentPreset) {
        redrawRibbon(currentPreset);
      }
    },
    applyWeather(preset) {
      currentPreset = preset;
      lastHour = new Date().getHours();
      innerMat.color.set(preset.isNight ? "#223161" : "#e3f2ec");
      glowMat.color.set(preset.marqueeGlow);
      glowMat.emissive.set(preset.marqueeGlow);
      glowMat.emissiveIntensity = preset.isNight ? 1.85 : 1.3;
      ribbonMat.emissiveIntensity = preset.isNight ? 1.1 : 0.92;
      redrawRibbon(preset);
    },
    update(dt, elapsed) {
      // Right-to-left continuous circular ticker scroll
      tex.offset.x = (tex.offset.x + dt * 0.045) % 1;

      hourCheckAccum += dt;
      if (hourCheckAccum >= 30) {
        hourCheckAccum = 0;
        const hr = new Date().getHours();
        if (hr !== lastHour && currentPreset) {
          lastHour = hr;
          redrawRibbon(currentPreset);
        }
      }
      glowMat.emissiveIntensity =
        (currentPreset?.isNight ? 1.55 : 1.08) + Math.sin(elapsed * 2.6) * 0.14;
    },
  };
}
