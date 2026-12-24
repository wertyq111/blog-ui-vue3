<template>
  <div class="grove" :data-phase="phase" :data-persona="persona">
    <canvas
      ref="canvas"
      :aria-label="garden ? '玫瑰花园里的女孩，点人物打招呼' : '森林小溪旁的兔子，点人物打招呼'"
      role="button"
      tabindex="0"
      @click="interact"
      @keydown.enter.prevent="start('wave')"
      @keydown.space.prevent="start('wave')"
    ></canvas>
    <button
      v-if="phase !== 'loading'"
      type="button"
      :disabled="phase !== 'ready'"
      aria-live="polite"
      @click="start('work')"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path v-if="garden" fill="#63aaa9" d="M12 1C10 5 4 11 4 15a8 8 0 0 0 16 0c0-4-6-10-8-14Z" />
        <g v-else>
          <path fill="#ca9058" d="M9 12h6l2 8q-5 3-10 0Z" />
          <path fill="#b85f3f" d="M2 12a10 10 0 0 1 20 0q-10 3-20 0Z" />
        </g>
        <path
          :d="garden ? 'M8 15q0 3 3 4' : 'M7 9q1-2 3-2'"
          stroke="#fff9ea"
          stroke-width="2"
          stroke-linecap="round"
          fill="none"
        />
      </svg>
      {{ label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from "vue";
import {
  useDocumentVisibility,
  useElementVisibility,
  usePreferredReducedMotion,
  useResizeObserver,
} from "@vueuse/core";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { groveMotion } from "./groveMotion";
import { groveLight, type GrovePeriod } from "./groveLight";

const props = defineProps<{ persona: "female" | "private"; period: GrovePeriod }>();
// 上层用 persona 作为 key，切换角色时释放整套场景，时段切换保留正在进行的动作。
const garden = props.persona === "female";
const canvas = ref<HTMLCanvasElement>();
const visible = useElementVisibility(canvas);
const visibility = useDocumentVisibility();
const motion = usePreferredReducedMotion();
const active = ref(true);
const phase = ref<"loading" | "ready" | "work" | "wave">("loading");
const label = computed(() => {
  if (phase.value === "wave") return "你好呀！";
  if (phase.value === "work") return garden ? "正在浇花…" : "正在采菇…";
  return garden ? "给玫瑰浇水" : "采一朵蘑菇";
});
const gaze = new THREE.Vector2(),
  pointer = new THREE.Vector2();
const camera = new THREE.OrthographicCamera(-360, 360, 1280, 0, 1, 6000);
camera.position.z = 3000;
let elapsed = 0,
  progress = 0;
let update: (() => void) | undefined,
  resize: (() => void) | undefined,
  release: (() => void) | undefined;
let disposed = false;
defineExpose({
  lookAt(x: number, y: number) {
    pointer.set(x, y);
  },
});
function start(action: "wave" | "work") {
  if (phase.value !== "ready") return;
  progress = 0;
  phase.value = action;
  update?.();
}
function interact(event: MouseEvent) {
  const rect = canvas.value!.getBoundingClientRect();
  const x = camera.left + ((event.clientX - rect.left) / rect.width) * (camera.right - camera.left);
  const y = camera.top - ((event.clientY - rect.top) / rect.height) * (camera.top - camera.bottom);
  if (
    (x < -95 && x > -360 && y < 520 && y > 132) ||
    (!garden && x > 95 && x < 270 && y > 245 && y < 478)
  )
    start("work");
  else if (Math.abs(x) < 222 && y > 173 && y < 1160) start("wave");
}
useResizeObserver(canvas, () => resize?.());
watch([visible, visibility, active, motion, () => props.period], () => update?.());
onActivated(() => (active.value = true));
onDeactivated(() => (active.value = false));
onBeforeUnmount(() => {
  disposed = true;
  release?.();
});

onMounted(async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene: model } = await loader.loadAsync(
    `/models/profile/${garden ? "garden" : "woodland"}.glb`
  );
  if (disposed || !canvas.value) return;
  const renderer = new THREE.WebGLRenderer({ canvas: canvas.value, antialias: true });
  const scene = new THREE.Scene();
  scene.add(model);
  const light = groveLight(scene, garden, props.period);
  const pose = groveMotion(scene, garden);
  let frame = 0,
    prev = 0;
  phase.value = "ready";
  function draw(dt: number) {
    const reduced = motion.value === "reduce";
    if (reduced) gaze.set(0, 0);
    else gaze.lerp(pointer, 1 - Math.exp(-dt * 6));
    const t = reduced ? 0 : elapsed;
    const mushroomShadow = pose.draw(
      t,
      phase.value === "work" ? progress : 0,
      phase.value === "wave" ? progress : 0,
      gaze,
      reduced
    );
    light.draw(t, dt, props.period, gaze.x, reduced, mushroomShadow);
    light.render(renderer, camera);
  }
  function tick(now: number) {
    if (now - prev >= 1000 / 30 - 1) {
      const dt = Math.min(0.15, (now - prev) / 1000);
      prev = now;
      elapsed += dt;
      progress += dt;
      if (phase.value !== "ready" && progress >= (phase.value === "work" ? 5.9 : 2.16))
        phase.value = "ready";
      draw(dt);
    }
    if (phase.value !== "ready" || motion.value !== "reduce") frame = requestAnimationFrame(tick);
  }
  update = () => {
    cancelAnimationFrame(frame);
    if (!active.value || !visible.value || visibility.value !== "visible") return;
    prev = performance.now();
    draw(0);
    if (motion.value !== "reduce" || phase.value !== "ready") frame = requestAnimationFrame(tick);
  };
  resize = () => {
    const { clientWidth: w, clientHeight: h } = renderer.domElement;
    if (!w || !h) return;
    const width = Math.min(2800, (1280 * w) / h);
    const height = (width * h) / w;
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = 640 + height / 2;
    camera.bottom = 640 - height / 2;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(w, h, false);
    light.resize(w, h);
    draw(0);
  };
  release = () => {
    cancelAnimationFrame(frame);
    scene.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        node.material.dispose();
        if (node instanceof THREE.InstancedMesh) node.dispose();
      }
    });
    light.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  resize();
  update();
});
</script>
<style scoped>
.grove {
  position: absolute;
  inset: 0;
  container-type: inline-size;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: pan-y pinch-zoom;
  cursor: pointer;
}
button {
  position: absolute;
  top: 34px;
  left: 34px;
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 800;
  color: #6d442d;
  cursor: pointer;
  background: rgb(255 249 232 / 92%);
  border: 1px solid #fff9ec;
  border-radius: 24px;
  box-shadow: 0 4px 14px #85482c15;
}
button:hover:enabled {
  background: #fffdf3;
}
button:disabled {
  cursor: default;
}
@container (max-width:480px) {
  button {
    top: 23px;
    left: 21px;
    padding: 8px 10px;
    font-size: 12px;
  }
}
</style>
