<template>
  <div class="fishing" :data-phase="phase" :data-period="period">
    <canvas
      ref="canvas"
      class="morning-fishing"
      role="button"
      tabindex="0"
      aria-label="栈桥钓鱼，点击人物打招呼，左右拖动观察，点击水面或按回车抛竿"
      @pointerdown="press"
      @pointerup="cast"
      @pointermove="move"
      @pointercancel="cancel"
      @lostpointercapture="cancel"
      @keydown.enter.prevent="keyboardCast"
      @keydown.space.prevent="keyboardCast"
    />
    <span v-if="gameReady" class="fishing__hint" role="status">
      <i aria-hidden="true"></i>
      {{ fishingHints[phase] }}{{ phase === "catch" ? fishName : "" }}
    </span>
    <button v-if="canLeave" type="button" class="fishing__leave" @click="endFishing">
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.3"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M9 4 3 10l6 6M4 10h10a6 6 0 0 1 0 12h-2" />
      </svg>
      结束钓鱼
    </button>
    <button
      v-if="phase === 'fight'"
      type="button"
      class="fishing__meter"
      :aria-label="`收线，目标力度 ${low} 到 ${high}`"
      @click="game?.reel()"
    >
      <span class="fishing__power">力度 {{ power }}%</span>
      <span class="fishing__track">
        <span class="fishing__zone" :style="{ left: low + '%', width: high - low + '%' }"></span>
        <span class="fishing__needle" :style="{ left: power + '%' }"></span>
      </span>
      <span class="fishing__pull">收线</span>
    </button>
    <button
      v-show="phase === 'bite' || phase === 'wait' || phase === 'fight'"
      ref="strike"
      type="button"
      class="fishing__strike"
      :aria-label="
        phase === 'fight' ? '点浮漂收线' : phase === 'bite' ? '点击浮漂提竿' : '提前收线'
      "
      @click="game?.reel()"
    ></button>
  </div>
</template>

<script setup lang="ts">
import { onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from "vue";
import {
  useDocumentVisibility,
  useElementVisibility,
  usePreferredReducedMotion,
  useResizeObserver,
} from "@vueuse/core";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

import { setupFishing, fishingHints, type FishingPhase } from "./fishing";

import { pierLight, type PierTime } from "./pierLight";

const props = defineProps<{ period: PierTime }>();
const strike = ref<HTMLButtonElement>();
const phase = ref<FishingPhase>("ready");
const fishName = ref("");
const low = ref(0);
const high = ref(0);
const power = ref(0);
const gameReady = ref(false);
const canLeave = ref(false);
let game: ReturnType<typeof setupFishing> | undefined;
let down: PointerEvent | undefined;

function press(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return;
  down = event;
  canvas.value?.setPointerCapture(event.pointerId);
}
let moved = false;
function move(event: PointerEvent) {
  if (event.pointerId !== down?.pointerId) return;
  const dx = event.clientX - down.clientX;
  if (!moved && Math.abs(dx) < 6) return;
  moved = true;
  game?.drag(THREE.MathUtils.clamp(dx / 195, -0.88, 0.88));
  if (motion.value === "reduce") update?.();
}
function cancel() {
  down = undefined;
  moved = false;
  game?.drag(0);
  if (motion.value === "reduce") update?.();
}

function cast(event: PointerEvent) {
  if (!down || down.pointerId !== event.pointerId || !canvas.value) return;
  const drag = Math.hypot(down.clientX - event.clientX, down.clientY - event.clientY);
  const isDrag = moved || drag > 6;
  cancel();
  if (isDrag) return;
  const rect = canvas.value.getBoundingClientRect();
  game?.cast(
    (2 * (event.clientX - rect.left)) / rect.width - 1,
    1 - (2 * (event.clientY - rect.top)) / rect.height
  );
}

function endFishing() {
  game?.leave();
  canvas.value?.focus({ preventScroll: true });
  if (motion.value === "reduce") update?.();
}

function keyboardCast(event: KeyboardEvent) {
  if (event.repeat) return;
  if (phase.value === "bite" || phase.value === "wait" || phase.value === "fight") game?.reel();
  else game?.cast();
}

const canvas = ref<HTMLCanvasElement>();
const visible = useElementVisibility(canvas);
const visibility = useDocumentVisibility();
const motion = usePreferredReducedMotion();
const active = ref(true);
const pointer = new THREE.Vector2();
const gaze = new THREE.Vector2();
let disposed = false;
let resize: (() => void) | undefined;
let update: (() => void) | undefined;
let release: (() => void) | undefined;

defineExpose({
  lookAt(x: number, y: number) {
    pointer.set(x, y);
  },
});

useResizeObserver(canvas, () => resize?.());
watch([active, visible, visibility, motion, () => props.period], () => update?.());
onActivated(() => (active.value = true));
onDeactivated(() => (active.value = false));
onBeforeUnmount(() => {
  disposed = true;
  release?.();
});

onMounted(async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [{ scene: model }, catches, dolphin] = await Promise.all([
    loader.loadAsync("/models/profile/male-morning.glb"),
    loader.loadAsync("/models/profile/catches.glb"),
    loader.loadAsync("/models/profile/dolphin.glb"),
  ]);
  if (disposed || !canvas.value) return;

  const renderer = new THREE.WebGLRenderer({ canvas: canvas.value, antialias: true });
  renderer.localClippingEnabled = true;
  const view = new THREE.OrthographicCamera(-360, 360, 1280, 0, 1, 6000);
  view.position.z = 3000;
  const foreground = new THREE.Scene();
  const distance = new THREE.Scene();
  // 远景缩小后再采样，保留原图柔焦效果。人物、鱼线与木板按屏幕分辨率绘制。
  const backdrop = new THREE.WebGLRenderTarget(1, 1, { samples: 4 });
  foreground.background = backdrop.texture;
  const paint = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const sea = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexColors: true,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 water;
      varying vec3 tint;
      void main() {
        water = position.xy;
        tint = color.rgb;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform float time, night;
      uniform vec2 disk;
      uniform vec3 tintSea, light;
      varying vec2 water;
      varying vec3 tint;
      void main() {
        float y = water.y;
        float x = water.x;
        float wave = sin(y*.28 + sin(.038*x + time)*1.4 + time*1.2)
                   + sin(y*.59 - .016*x + sin(.054*x - time));
        float shimmer = pow(max(0., wave*.5), 8.) * (.55 + .45*sin(.013*x + y*.03));
        vec3 sea = tint + vec3(.012*wave) + vec3(.26,.21,.15)*shimmer;
        float shaft = exp(-pow(abs(x-disk.x+wave*18.)/(42.+max(0.,671.-y)*.31),2.));
        float glint = shaft * (.05 + .52*shimmer) * (1.-smoothstep(310.,510.,671.-y));
        vec3 surface = mix(tint, sea, smoothstep(0.,130.,672.-y)) * tintSea;
        gl_FragColor = vec4(surface + light * glint * mix(1.,.62,night), 1.);
      }
    `,
  });

  // 模型中的光照已经烘焙到顶点颜色。以 Blender 的命名节点为轴，避免手和鱼竿脱开。
  const part = (name: string) => model.getObjectByName(name)!;
  const jacket = part("Jacket");
  const head = part("HairAndFace");

  const boat = part("Dinghy");
  const clouds = model.children.filter((item) => item.name.startsWith("Cloud"));
  const birds = model.children.filter((item) => item.name.startsWith("Gull"));
  const origins = new Map(model.children.map((item) => [item, item.position.clone()]));
  model.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    mesh.material.dispose();
    mesh.material = mesh.name === "SeaMesh" ? sea : paint;
  });
  for (const node of [...model.children]) {
    const near = ["Fisher", "Pier", "Stool", "Bobber", "Visitor"].includes(node.name);
    (near ? foreground : distance).add(node);
  }

  const sky = pierLight(props.period, distance, sea, paint, view);
  const fishing = setupFishing(
    foreground,
    distance,
    view,
    catches,
    dolphin,
    (next, fish, seated) => {
      canLeave.value = next !== "leave" && (seated || next === "sit");
      fishName.value = fish.name;
      low.value = fish.low;
      high.value = fish.high;
      phase.value = next;
      if ((next === "sit" || next === "cast") && motion.value === "reduce") update?.();
    }
  );
  game = fishing;
  gameReady.value = true;
  const startY = jacket.position.y;
  const startAngle = head.rotation.z;
  let elapsed = 0;
  let previous = 0;
  let frame = 0;
  function draw(t: number, dt = 0) {
    sky.draw(props.period, dt, motion.value === "reduce");
    const breath = Math.sin(t * 1.75);
    const tilt = Math.pow(Math.max(0, Math.sin(t * 0.64)), 3);
    jacket.position.y = startY + 3.2 * breath;
    head.rotation.z = startAngle + 0.115 * tilt + 0.025 * breath;
    head.rotation.y = gaze.x * 0.21 + Math.sin(t * 0.76) * 0.025;
    head.rotation.x = gaze.y * 0.12;
    const bobber = fishing.draw(dt, t, motion.value === "reduce");
    if (
      (phase.value === "bite" || phase.value === "wait" || phase.value === "fight") &&
      strike.value
    ) {
      power.value = bobber.power;
      strike.value.style.left = ((bobber.x - view.left) / (view.right - view.left)) * 100 + "%";
      strike.value.style.top = ((view.top - bobber.y) / (view.top - view.bottom)) * 100 + "%";
    }
    boat.scale.setScalar(0.78);
    boat.position.x = Math.max(-355, view.left + 96);
    boat.position.y = origins.get(boat)!.y + 61 + 4 * Math.sin(t * 1.45);
    boat.rotation.z = 0.035 * Math.sin(t * 1.45 + 1);
    clouds.forEach((cloud, i) => {
      cloud.position.x = origins.get(cloud)!.x + 48 * Math.sin(t * 0.11 + i);
    });
    birds.forEach((bird, i) => {
      const origin = origins.get(bird)!;
      bird.position.x = origin.x - 105 * Math.sin(t * 0.21 + i * 0.2);
      bird.position.y = origin.y + 21 * Math.sin(t * 0.46 + i);
      bird.rotation.z = 0.2 * Math.sin(t * 0.9 + i);
      bird.scale.y = 1 + 0.38 * Math.sin(t * 3.3 + i);
    });
    distance.position.x = -24 * gaze.x;
    sea.uniforms.time.value = t;
    renderer.setRenderTarget(backdrop);
    renderer.render(distance, view);
    renderer.setRenderTarget(null);
    renderer.render(foreground, view);
  }

  function tick(now: number) {
    if (motion.value === "reduce" && phase.value === "ready") return;
    frame = requestAnimationFrame(tick);
    if (now - previous < 1000 / 30 - 1) return;
    const dt = Math.min(0.2, (now - previous) / 1000);
    elapsed += dt;
    previous = now;
    const reduced = motion.value === "reduce";
    if (!reduced) gaze.lerp(pointer, 0.12);
    draw(reduced ? 0 : elapsed, dt);
  }
  update = () => {
    cancelAnimationFrame(frame);
    if (!active.value || !visible.value || visibility.value !== "visible") return;
    if (motion.value === "reduce") {
      gaze.set(0, 0);
      if (phase.value === "ready") draw(0);
    }
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  };
  resize = () => {
    const { clientWidth: w, clientHeight: h } = renderer.domElement;
    if (!w || !h) return;
    const width = Math.min(2800, Math.max(740, (1280 * w) / h));
    const height = Math.min(1650, (width * h) / w);
    view.left = -width / 2;
    view.right = width / 2;
    view.top = 640 + height / 2;
    view.bottom = 640 - height / 2;
    view.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    backdrop.setSize(Math.ceil(w * 0.55), Math.ceil(h * 0.55));
    draw(motion.value === "reduce" ? 0 : elapsed);
  };
  release = () => {
    cancelAnimationFrame(frame);
    fishing.dispose();
    sky.dispose();
    for (const scene of [foreground, distance]) {
      scene.traverse((node) => {
        if (node instanceof THREE.Mesh) node.geometry.dispose();
      });
    }
    paint.dispose();
    sea.dispose();
    backdrop.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  resize();
  update();
});
</script>

<style scoped>
.fishing {
  position: absolute;
  inset: 0;
  container-type: inline-size;
}
.morning-fishing {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: pan-y pinch-zoom;
}
.fishing[data-phase="ready"] canvas {
  cursor: crosshair;
}
.fishing__hint {
  position: absolute;
  top: 35px;
  left: 34px;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 13px;
  color: #704834;
  font-size: 13px;
  font-weight: 800;
  background: rgb(255 249 232 / 86%);
  border: 1px solid #fff9ec;
  border-radius: 24px;
  box-shadow: 0 4px 14px #85482c15;
  pointer-events: none;
}
.fishing__hint i {
  width: 12px;
  height: 14px;
  border-radius: 50%;
  background: linear-gradient(#ea6549 50%, #fff 50%);
  border: 1px solid #8445296b;
  transform: rotate(22deg);
}
.fishing[data-phase="bite"] .fishing__hint {
  color: white;
  background: #bb4d29;
}
.fishing__leave {
  position: absolute;
  left: 24px;
  bottom: 70px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 14px;
  min-height: 44px;
  border: 1px solid #fff9ec;
  border-radius: 24px;
  background: #fff6e6;
  color: #704834;
  box-shadow: 0 3px 10px #542e2730;
  font: 800 13px/1 system-ui;
  cursor: pointer;
  touch-action: manipulation;
}
.fishing__leave:hover {
  background: #fffdf6;
  color: #16735d;
}
.fishing__leave:active {
  transform: translateY(1px);
}
.fishing__meter {
  position: absolute;
  z-index: 5;
  top: 86px;
  left: 34px;
  width: min(286px, calc(100% - 174px));
  padding: 9px 10px 9px 15px;
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 5px 14px;
  border: 2px solid #fff9eb;
  border-radius: 20px;
  background: #fff6e6;
  box-shadow: 0 4px 14px #85482c26;
  color: #704834;
  font: 800 13px/1.3 system-ui;
  text-align: left;
  cursor: pointer;
  touch-action: manipulation;
}
.fishing__power {
  font-variant-numeric: tabular-nums;
}
.fishing__track {
  grid-row: 2;
  position: relative;
  height: 12px;
  border-radius: 12px;
  background: linear-gradient(90deg, #f2c27a, #f48358);
}
.fishing__zone {
  position: absolute;
  height: 100%;
  background: #33b893;
  box-shadow: 0 0 0 2px #fff6e6;
  border-radius: 5px;
}
.fishing__needle {
  position: absolute;
  top: -5px;
  height: 22px;
  width: 5px;
  border: 1px solid white;
  background: #62412f;
  border-radius: 5px;
  transform: translateX(-50%);
  box-shadow: 0 1px 3px #70483455;
}
.fishing__pull {
  grid-column: 2;
  grid-row: 1 / 3;
  padding: 10px 14px;
  color: white;
  border-radius: 24px;
  background: #22876e;
}
.fishing__meter:active .fishing__pull {
  transform: scale(0.95);
}
.fishing__strike {
  position: absolute;
  z-index: 5;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  transform: translate(-50%, -50%);
  width: 58px;
  height: 58px;
  border: 0;
  border-radius: 50%;
  padding: 0;
  line-height: 1;
  text-indent: 0;
  cursor: pointer;
  color: #fff;
  font: 1000 26px/1 system-ui;
  text-shadow:
    0 2px 3px #bc4525,
    0 0 6px #ff7738;
  background: transparent;
  touch-action: manipulation;
}
.fishing[data-phase="bite"] .fishing__strike::before {
  content: "!";
  position: absolute;
  top: -18px;
}
.fishing[data-phase="bite"] .fishing__strike::after {
  content: "";
  position: absolute;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 2px solid #fffad4;
  box-shadow: 0 0 10px #ffb347;
  animation: signal 0.85s ease-out infinite;
}
@keyframes signal {
  from {
    transform: scale(0.9);
  }
  to {
    transform: scale(1.45);
    opacity: 0.22;
  }
}
@media (prefers-reduced-motion: reduce) {
  .fishing[data-phase="bite"] .fishing__strike::after {
    animation: none;
  }
}
@container (max-width: 480px) {
  .fishing__meter {
    left: 24px;
    top: 74px;
    width: calc(100% - 178px);
    padding: 6px 7px 6px 12px;
    gap: 4px 10px;
    font-size: 12px;
  }
  .fishing__pull {
    padding: 9px 10px;
  }
  .fishing__hint {
    top: 32px;
    left: 26px;
    padding: 6px 8px;
    font-size: 12px;
  }
}
@container (max-width: 320px) {
  .fishing__meter {
    top: 151px;
    width: calc(100% - 48px);
  }
}
</style>
