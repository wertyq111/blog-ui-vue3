import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createSingleIslandDiorama, type DioramaHandle, type HeroProfilePayload } from "./diorama";
import type { ActionId } from "./landmarks";
import { PLUSH_LIGHT } from "./plush";
import { WEATHER_BY_KEY, type WeatherMode, type WeatherPreset } from "./weatherConfig";

export type { HeroProfilePayload } from "./diorama";
export type { ActionId } from "./landmarks";
export {
  WEATHER_BY_KEY,
  WEATHER_PRESETS,
  type WeatherMode,
  type WeatherPreset,
} from "./weatherConfig";

export interface LandmarkPinCoord {
  id: ActionId;
  x: number;
  y: number;
  visible: boolean;
}

export interface SpeechAnchorCoord {
  x: number;
  y: number;
  visible: boolean;
}

export interface WorkbenchHeroController {
  setWeather: (mode: WeatherMode) => WeatherPreset;
  setProfile: (profile: HeroProfilePayload) => void;
  petMascot: () => string;
  startFishing: () => void;
  triggerWildlifeShowcase: () => void;
  triggerActionById: (id: ActionId) => string | undefined;
  setHoverActionById: (id: ActionId | null) => void;
  triggerLightning: () => void;
  resetOverview: () => void;
  toggleFollowMascot: () => boolean;
  pause: () => void;
  resume: () => void;
  dispose: () => void;
}

export interface MountOptions {
  container: HTMLElement;
  modelBaseUrl: string;
  initialWeather?: WeatherMode;
  initialProfile?: HeroProfilePayload;
  onSpeech?: (text: string) => void;
  onActionTrigger?: (id: ActionId, toastText: string) => void;
  onToast?: (text: string) => void;
  onFrameProject?: (pins: LandmarkPinCoord[], mascotPin: SpeechAnchorCoord) => void;
}

function disposeMaterial(mat: THREE.Material) {
  const std = mat as THREE.MeshStandardMaterial & THREE.MeshBasicMaterial;
  if (std.map) std.map.dispose();
  if (std.bumpMap) std.bumpMap.dispose();
  if (std.emissiveMap) std.emissiveMap.dispose();
  if (std.alphaMap) std.alphaMap.dispose();
  if (std.roughnessMap) std.roughnessMap.dispose();
  if (std.metalnessMap) std.metalnessMap.dispose();
  if (std.normalMap) std.normalMap.dispose();
  mat.dispose();
}

export function mountWorkbenchHero3D(opts: MountOptions): WorkbenchHeroController {
  const { container, modelBaseUrl } = opts;
  const scene = new THREE.Scene();

  const width = Math.max(container.clientWidth, 280);
  const height = Math.max(container.clientHeight, 220);

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 150);
  const overviewTarget = new THREE.Vector3(0, 2.7, -0.45);
  const overviewPos = new THREE.Vector3(0, 6.85, 16.6);
  camera.position.copy(overviewPos);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  pmrem.dispose();
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.45;

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(overviewTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minPolarAngle = 0.32;
  controls.maxPolarAngle = 1.24;
  controls.minDistance = 3.2;
  controls.maxDistance = 28.0;
  controls.enablePan = false;
  controls.update();

  const diorama: DioramaHandle = createSingleIslandDiorama(scene, modelBaseUrl);
  let activeNickname = opts.initialProfile?.nickname ?? "";
  let currentPreset: WeatherPreset =
    WEATHER_BY_KEY[opts.initialWeather ?? "partlyCloudy"] ?? WEATHER_BY_KEY.partlyCloudy;
  if (opts.initialProfile) {
    diorama.setProfile(opts.initialProfile);
  }
  diorama.applyWeather(currentPreset);

  let followMascot = false;
  let easingToOverview = false;
  let paused = false;
  let disposed = false;
  let downX = 0;
  let downY = 0;
  let movedDist = 0;
  let hoveredActionId: ActionId | null = null;
  let externalHoverId: ActionId | null = null;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function updateNdc(ev: PointerEvent) {
    const rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function applyHoverHighlight() {
    const active = externalHoverId ?? hoveredActionId;
    for (const act of diorama.clickableActions) {
      act.setHover(act.id === active);
    }
    renderer.domElement.style.cursor = active ? "pointer" : "grab";
  }

  let interactiveUntil = 0;
  const boostFps = (ms = 900) => {
    interactiveUntil = Math.max(interactiveUntil, performance.now() + ms);
  };
  const onControlStart = () => boostFps(1200);
  const onControlChange = () => boostFps(450);
  controls.addEventListener("start", onControlStart);
  controls.addEventListener("change", onControlChange);

  function handlePointerDown(ev: PointerEvent) {
    downX = ev.clientX;
    downY = ev.clientY;
    movedDist = 0;
    easingToOverview = false;
    boostFps(1000);
  }

  function handlePointerMove(ev: PointerEvent) {
    movedDist = Math.max(movedDist, Math.hypot(ev.clientX - downX, ev.clientY - downY));
    updateNdc(ev);
    raycaster.setFromCamera(ndc, camera);

    let hitId: ActionId | null = null;
    for (const act of diorama.clickableActions) {
      if (raycaster.intersectObject(act.group, true).length > 0) {
        hitId = act.id;
        break;
      }
    }
    if (hitId !== hoveredActionId) {
      hoveredActionId = hitId;
      applyHoverHighlight();
    }
    if (
      !hitId &&
      (raycaster.intersectObject(diorama.mascot.root, true).length > 0 ||
        raycaster.intersectObject(diorama.landmarks.billboard, true).length > 0 ||
        raycaster.intersectObject(diorama.skyClock.group, true).length > 0)
    ) {
      renderer.domElement.style.cursor = "pointer";
    }
  }

  function handlePointerUp(ev: PointerEvent) {
    if (movedDist > 6) return;
    updateNdc(ev);
    raycaster.setFromCamera(ndc, camera);

    if (raycaster.intersectObject(diorama.mascot.root, true).length > 0) {
      diorama.mascot.triggerPet(camera.position);
      const quotes = currentPreset.petQuotes;
      opts.onSpeech?.(quotes[Math.floor(Math.random() * quotes.length)]);
      return;
    }

    for (const act of diorama.clickableActions) {
      if (raycaster.intersectObject(act.group, true).length > 0) {
        act.triggerAction();
        opts.onActionTrigger?.(act.id, act.toastText);
        return;
      }
    }

    if (raycaster.intersectObject(diorama.landmarks.billboard, true).length > 0) {
      diorama.landmarks.triggerBillboard();
      opts.onToast?.(
        `🪧 岛主${activeNickname || "工作岛"}今日在线 · 当前气象：${currentPreset.emoji} ${currentPreset.label}`
      );
      return;
    }

    if (raycaster.intersectObject(diorama.skyClock.group, true).length > 0) {
      diorama.skyClock.pulse();
      if (currentPreset.lightningEnabled) {
        diorama.triggerLightning();
      }
      opts.onToast?.(`🕰️ 天空钟表共鸣中（${currentPreset.emoji} ${currentPreset.label}特效）`);
    }
  }

  const dom = renderer.domElement;
  dom.addEventListener("pointerdown", handlePointerDown);
  dom.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointerup", handlePointerUp);

  function computeOverviewForAspect(aspect: number) {
    const zoomScale = THREE.MathUtils.clamp(
      aspect > 3.55 ? 1.0 + (aspect - 3.55) * 0.11 : 1.0,
      1.0,
      1.22
    );
    overviewPos.set(0, 6.85 * zoomScale, 16.6 * zoomScale);
  }

  function handleResize() {
    if (disposed || container.clientWidth === 0 || container.clientHeight === 0) return;
    const w = Math.max(container.clientWidth, 280);
    const h = Math.max(container.clientHeight, 220);
    camera.aspect = w / h;
    computeOverviewForAspect(camera.aspect);
    if (!followMascot && movedDist === 0) {
      camera.position.copy(overviewPos);
      controls.target.copy(overviewTarget);
      controls.update();
    }
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (paused) {
      renderer.render(scene, camera);
    }
  }
  const resizeObs = new ResizeObserver(handleResize);
  resizeObs.observe(container);
  handleResize();

  const projVec = new THREE.Vector3();
  const followTargetWant = new THREE.Vector3();
  const followCamWant = new THREE.Vector3();
  const reusablePins: LandmarkPinCoord[] = diorama.clickableActions.map((act) => ({
    id: act.id,
    x: 0,
    y: 0,
    visible: false,
  }));
  const reusableMascotPin: SpeechAnchorCoord = { x: 0, y: 0, visible: false };

  const AMBIENT_FRAME_MS = 1000 / 30 - 1;
  let rafId = 0;
  let prevTime = performance.now();

  function tick(now: number) {
    if (paused || disposed) return;
    rafId = requestAnimationFrame(tick);

    // 静置巡游限 30 FPS 控温降耗，用户拖拽或镜头过渡时自动提至 60 FPS
    const highFps = now < interactiveUntil || easingToOverview || followMascot;
    if (!highFps && now - prevTime < AMBIENT_FRAME_MS) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
    prevTime = now;
    const elapsed = now / 1000;
    PLUSH_LIGHT.uTime.value = elapsed;

    diorama.update(dt, elapsed, currentPreset, opts.onSpeech);

    if (followMascot) {
      const mPos = diorama.mascot.root.position;
      followTargetWant.set(mPos.x, mPos.y + 0.56, mPos.z);
      followCamWant.set(mPos.x + 1.15, mPos.y + 1.38, mPos.z + 3.05);
      controls.target.lerp(followTargetWant, Math.min(1, dt * 4.5));
      camera.position.lerp(followCamWant, Math.min(1, dt * 3.8));
    } else if (easingToOverview) {
      controls.target.lerp(overviewTarget, Math.min(1, dt * 5.2));
      camera.position.lerp(overviewPos, Math.min(1, dt * 4.6));
      if (camera.position.distanceTo(overviewPos) < 0.08) {
        easingToOverview = false;
      }
    }

    controls.update();
    renderer.render(scene, camera);

    if (opts.onFrameProject) {
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      for (let i = 0; i < diorama.clickableActions.length; i++) {
        const act = diorama.clickableActions[i];
        const pin = reusablePins[i];
        act.pinAnchor.getWorldPosition(projVec);
        projVec.project(camera);
        pin.visible =
          projVec.z < 1 &&
          projVec.x > -1.05 &&
          projVec.x < 1.05 &&
          projVec.y > -1.05 &&
          projVec.y < 1.05;
        pin.x = (projVec.x * 0.5 + 0.5) * cw;
        pin.y = (-projVec.y * 0.5 + 0.5) * ch;
      }

      diorama.mascot.headAnchor.getWorldPosition(projVec);
      projVec.project(camera);
      reusableMascotPin.x = (projVec.x * 0.5 + 0.5) * cw;
      reusableMascotPin.y = (-projVec.y * 0.5 + 0.5) * ch;
      reusableMascotPin.visible =
        projVec.z < 1 && projVec.x > -1 && projVec.x < 1 && projVec.y > -1 && projVec.y < 1;
      opts.onFrameProject(reusablePins, reusableMascotPin);
    }
  }
  rafId = requestAnimationFrame(tick);

  return {
    setWeather(mode) {
      currentPreset = WEATHER_BY_KEY[mode] ?? WEATHER_BY_KEY.partlyCloudy;
      diorama.applyWeather(currentPreset);
      if (currentPreset.lightningEnabled) {
        diorama.triggerLightning();
      }
      return currentPreset;
    },
    setProfile(profile) {
      activeNickname = profile.nickname;
      diorama.setProfile(profile);
    },
    petMascot() {
      diorama.mascot.triggerPet(camera.position);
      const quotes = currentPreset.petQuotes;
      return quotes[Math.floor(Math.random() * quotes.length)];
    },
    triggerActionById(id) {
      const found = diorama.clickableActions.find((a) => a.id === id);
      if (!found) return undefined;
      found.triggerAction();
      return found.toastText;
    },
    setHoverActionById(id) {
      externalHoverId = id;
      applyHoverHighlight();
    },
    triggerLightning() {
      diorama.triggerLightning();
    },
    startFishing() {
      diorama.startTotoroFishing();
    },
    triggerWildlifeShowcase() {
      diorama.triggerWildlifeShowcase();
    },
    resetOverview() {
      followMascot = false;
      easingToOverview = true;
    },
    toggleFollowMascot() {
      followMascot = !followMascot;
      easingToOverview = !followMascot;
      return followMascot;
    },
    pause() {
      if (paused || disposed) return;
      paused = true;
      cancelAnimationFrame(rafId);
    },
    resume() {
      if (!paused || disposed) return;
      paused = false;
      prevTime = performance.now();
      rafId = requestAnimationFrame(tick);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      paused = true;
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      controls.removeEventListener("start", onControlStart);
      controls.removeEventListener("change", onControlChange);
      dom.removeEventListener("pointerdown", handlePointerDown);
      dom.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      diorama.dispose();
      const seenGeos = new Set<THREE.BufferGeometry>();
      const seenMats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) {
          obj.dispose();
        }
        const mesh = obj as THREE.Mesh & THREE.Points & THREE.Line;
        if (mesh.geometry && !seenGeos.has(mesh.geometry)) {
          seenGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (!seenMats.has(m)) {
              seenMats.add(m);
              disposeMaterial(m);
            }
          }
        }
      });
      controls.dispose();
      scene.environment = null;
      envRT.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      dom.width = 0;
      dom.height = 0;
      dom.remove();
    },
  };
}
