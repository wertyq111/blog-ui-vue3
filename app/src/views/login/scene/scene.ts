import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { TimePeriod } from "@/views/home/day-cycle";
import { applyMoodToScene } from "@/views/home/components/island-tour/moods";
import {
  enableSoftShadows,
  fitShadow,
  LENS_DEFAULTS,
  paperLights,
  PaperPost,
  type PaperPostInstance,
} from "@/views/home/components/island-tour/vendor/typed";
import { PLUSH_LIGHT, syncPlushLights } from "./plush";
import type { CharId, Login3DScene, LoginInteractionState, LoginSceneOptions } from "./types";
import { buildLoginWorld, type ToyKind } from "./world";

export function createLogin3DScene(
  container: HTMLElement,
  options: LoginSceneOptions
): Login3DScene {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;

  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.cursor = "grab";
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.3, 160);

  const getRestView = (cardVisible: boolean) => {
    const narrow = container.clientWidth < 1024;
    if (narrow || !cardVisible) {
      return {
        position: new THREE.Vector3(-0.2, 6.4, 18.8),
        target: new THREE.Vector3(-0.2, 1.9, 0.4),
      };
    }
    return {
      position: new THREE.Vector3(3.2, 6.8, 19.6),
      target: new THREE.Vector3(2.4, 2.0, 0.35),
    };
  };

  let cardVisible = true;
  const initView = getRestView(true);
  camera.position.copy(initView.position);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(initView.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minAzimuthAngle = -0.56;
  controls.maxAzimuthAngle = 0.56;
  controls.minPolarAngle = THREE.MathUtils.degToRad(44);
  controls.maxPolarAngle = THREE.MathUtils.degToRad(80);
  controls.minDistance = 12.5;
  controls.maxDistance = 27;
  controls.update();

  const shadowTarget = new THREE.Vector3(0, 0.5, -1);
  const lights = paperLights(scene, {
    target: shadowTarget,
    shadowExtent: 20,
    mapSize: options.mobile ? 1024 : 2048,
    distance: 54,
  });
  enableSoftShadows(lights.key, {
    softness: 0.24,
    maxPenumbra: 1.0,
    minPenumbra: 0.02,
    sheet: 0.3,
    blockerSamples: options.mobile ? 6 : 12,
    filterSamples: options.mobile ? 10 : 18,
  });

  let post: PaperPostInstance | null = null;
  try {
    post = new PaperPost(renderer, scene, camera, {
      ...LENS_DEFAULTS,
      taps: options.mobile ? 16 : 24,
    });
  } catch (err) {
    console.warn("PaperPost init failed, falling back to direct renderer:", err);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
  }

  const world = buildLoginWorld(renderer, scene, camera, options.mobile);

  const dummyPost: PaperPostInstance =
    post ??
    ({
      o: { ...LENS_DEFAULTS },
      focus: new THREE.Vector3(),
      apply() {},
      setSize() {},
      render() {},
      dispose() {},
    } as PaperPostInstance);

  const syncMood = (period: TimePeriod) => {
    applyMoodToScene(period, {
      scene,
      lights,
      post: dummyPost,
      shadowTarget,
      glowSetters: world.glowSetters,
      lampLights: world.lampLights,
      beaconMat: world.beaconMat,
      extraEmissives: world.extraEmissives,
      life: world.life,
    });
    world.setNightVisual(period === "night");
    syncPlushLights(lights, period, world.lampWorldPos, world.lampLights[0]?.intensity ?? 0);
    if (post) {
      post.o.focusBand = 0.48;
      post.o.ramp = 0.42;
      post.o.maxBlur = 8.0;
      post.o.nearGain = 1.1;
      post.apply();
    }
  };

  syncMood(options.period);
  fitShadow(lights, shadowTarget);
  if (!options.reducedMotion) {
    world.replayUnfold();
  }

  let currentMode: LoginInteractionState["mode"] = "idle";
  let userDragging = false;
  let cameraFlightActive = false;
  const desiredPos = initView.position.clone();
  const desiredTarget = initView.target.clone();
  let activeSpeechChar: CharId | null = null;
  let speechUntil = 0;

  const setDesiredPoseForMode = () => {
    const base = getRestView(cardVisible);
    desiredPos.copy(base.position);
    desiredTarget.copy(base.target);
    if (currentMode === "username" || currentMode === "captcha") {
      desiredPos.z -= 1.3;
      desiredPos.y -= 0.25;
      desiredTarget.x -= 0.18;
    } else if (currentMode === "passwordVisible") {
      desiredPos.x -= 1.0;
      desiredPos.z -= 0.6;
    } else if (currentMode === "celebrate") {
      desiredPos.z += 1.4;
      desiredPos.y += 1.0;
      desiredTarget.y += 0.45;
    }
    if (options.reducedMotion) {
      camera.position.copy(desiredPos);
      controls.target.copy(desiredTarget);
      cameraFlightActive = false;
    } else {
      cameraFlightActive = true;
    }
  };

  const onControlStart = () => {
    userDragging = true;
    cameraFlightActive = false;
  };
  const onControlEnd = () => {
    userDragging = false;
  };
  controls.addEventListener("start", onControlStart);
  controls.addEventListener("end", onControlEnd);

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downAt: { x: number; y: number } | null = null;
  let hovered = false;

  const updateNdc = (ev: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    return true;
  };

  const pickTarget = (ev: PointerEvent): THREE.Object3D | null => {
    if (!updateNdc(ev)) return null;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(world.pickables, true);
    return hits[0]?.object ?? null;
  };

  const onPointerDown = (ev: PointerEvent) => {
    downAt = { x: ev.clientX, y: ev.clientY };
    canvas.style.cursor = "grabbing";
  };
  const onPointerMove = (ev: PointerEvent) => {
    if (ev.pointerType !== "mouse") return;
    hovered = Boolean(pickTarget(ev));
    if (!downAt) canvas.style.cursor = hovered ? "pointer" : "grab";
  };
  const onPointerUp = (ev: PointerEvent) => {
    if (downAt && Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) < 6) {
      const hitObj = pickTarget(ev);
      if (hitObj) {
        const kind = hitObj.userData.pickKind as string | undefined;
        if (kind === "char" && hitObj.userData.charId) {
          const cid = hitObj.userData.charId as CharId;
          const line = world.characters.poke(cid);
          activeSpeechChar = cid;
          speechUntil = performance.now() + 3000;
          options.onSpeech?.(cid, line);
        } else if (kind) {
          const msg = world.triggerToy(kind as ToyKind);
          options.onToyToast?.(msg);
        }
      } else if (updateNdc(ev)) {
        raycaster.setFromCamera(ndc, camera);
        const waterHit = raycaster.intersectObject(world.waterClickPlane, false)[0];
        if (waterHit) {
          const msg = world.triggerToy("water", waterHit.point);
          options.onToyToast?.(msg);
        }
      }
    }
    downAt = null;
    canvas.style.cursor = hovered ? "pointer" : "grab";
  };
  const onPointerLeave = () => {
    hovered = false;
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointerleave", onPointerLeave);

  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    post?.setSize(w, h);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  const speechVec = new THREE.Vector3();
  const focusWorld = new THREE.Vector3(-0.2, 1.8, 0.4);
  let raf = 0;
  let running = false;
  let last = performance.now();
  let elapsed = 0;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    elapsed += dt;

    if (cameraFlightActive && !userDragging) {
      const k = Math.min(1, dt * 4.2);
      camera.position.lerp(desiredPos, k);
      controls.target.lerp(desiredTarget, k);
      if (camera.position.distanceTo(desiredPos) < 0.04) {
        cameraFlightActive = false;
      }
    }

    controls.update();
    PLUSH_LIGHT.uTime.value = options.reducedMotion ? 0 : elapsed;
    PLUSH_LIGHT.uLampIntensity.value = world.lampLights[0]?.intensity ?? 0;

    if (!options.reducedMotion) {
      world.update(dt, elapsed, controls.target);
    } else {
      world.characters.update(dt, elapsed);
    }

    if (post) {
      post.focus.copy(focusWorld);
      fitShadow(lights, shadowTarget);
      post.render(elapsed);
    } else {
      fitShadow(lights, shadowTarget);
      renderer.render(scene, camera);
    }

    if (options.onBubblePosition) {
      if (activeSpeechChar && now < speechUntil) {
        world.characters.getSpeechAnchor(activeSpeechChar, speechVec);
        speechVec.project(camera);
        const w = container.clientWidth;
        const h = container.clientHeight;
        options.onBubblePosition({
          x: (speechVec.x * 0.5 + 0.5) * w,
          y: (-speechVec.y * 0.5 + 0.5) * h,
          visible: speechVec.z < 1 && speechVec.z > -1,
        });
      } else {
        options.onBubblePosition({ x: 0, y: 0, visible: false });
      }
    }
  };

  const api: Login3DScene = {
    setPeriod(period: TimePeriod) {
      syncMood(period);
    },
    setInteraction(state: LoginInteractionState) {
      currentMode = state.mode;
      world.characters.setState(state);
      setDesiredPoseForMode();
    },
    setPointer(nx: number, ny: number) {
      world.characters.setPointer(nx, ny);
    },
    setSplitLayout(visible: boolean) {
      cardVisible = visible;
      setDesiredPoseForMode();
    },
    triggerTypingTick() {
      world.characters.triggerTypingTick();
    },
    triggerError() {
      world.characters.triggerError();
      activeSpeechChar = "yellow";
      speechUntil = performance.now() + 2800;
      options.onSpeech?.("yellow", "哎呀！验证码或口令没对上，再检查一下~");
    },
    triggerCelebrate() {
      world.characters.triggerCelebrate();
      world.triggerConfetti();
      activeSpeechChar = "purple";
      speechUntil = performance.now() + 3400;
      options.onSpeech?.("purple", "太棒啦！欢迎回到博客小岛 🎉");
    },
    replayUnfold() {
      if (options.reducedMotion) return;
      world.replayUnfold();
    },
    resetCamera() {
      setDesiredPoseForMode();
    },
    pause() {
      running = false;
      cancelAnimationFrame(raf);
    },
    resume() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    dispose() {
      api.pause();
      ro.disconnect();
      controls.removeEventListener("start", onControlStart);
      controls.removeEventListener("end", onControlEnd);
      controls.dispose();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      world.dispose();
      post?.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };

  api.resume();
  return api;
}
