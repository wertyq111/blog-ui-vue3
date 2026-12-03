<!-- 博客小岛 3D 工作岛登录页 -->
<template>
  <div class="login-page" :class="{ 'login-page--night': currentPeriod === 'night' }">
    <!-- 全屏 3D 工作岛纸艺与毛绒四小只舞台 -->
    <div v-if="!sceneFailed" ref="stageEl" class="login-3d-stage" />
    <div v-else class="login-fallback-bg" />

    <!-- 左上角品牌标识与时段光影切换 -->
    <div class="login-hud-top-left">
      <a class="login-hud-brand" href="/">
        <div class="login-brand-mark">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M3 21c4 0 8-2 11-7 2-3 3-7 3-11-4 0-8 1-11 4-3 3-5 7-5 12 0 1 0 2 2 2z" />
          </svg>
        </div>
        <span class="login-brand-text">博客小岛</span>
      </a>

      <div class="login-welcome-chip">
        <span class="login-welcome-dot" />
        WELCOME · 欢迎登岛
      </div>

      <div v-if="sceneReady" class="login-mood-bar" role="group" aria-label="光影时段切换">
        <button
          v-for="m in LOGIN_MOOD_OPTIONS"
          :key="m.key"
          type="button"
          class="login-pill-btn"
          :class="{ 'login-pill-btn--on': currentPeriod === m.key }"
          @click="selectPeriod(m.key)"
        >
          {{ m.icon }} {{ m.label }}
        </button>
      </div>
    </div>

    <!-- 右上角视角把玩与语言切换 -->
    <div class="login-hud-top-right">
      <template v-if="sceneReady">
        <button
          v-if="!reducedMotion"
          type="button"
          class="login-pill-btn"
          @click="handleReplayUnfold"
        >
          📖 重播展开
        </button>
        <button type="button" class="login-pill-btn" @click="handleResetCamera">🧭 复位视角</button>
        <button
          type="button"
          class="login-pill-btn"
          :class="{ 'login-pill-btn--on': !cardVisible }"
          @click="toggleCardVisible"
        >
          {{ cardVisible ? "👁️ 纯享场景" : "🪪 显示登录卡" }}
        </button>
      </template>

      <div class="login-lang-wrap">
        <LangSelect size="text-22px" />
      </div>
    </div>

    <!-- 3D 角色锚点对话气泡 -->
    <div
      class="login-speech-bubble"
      :class="{ 'login-speech-bubble--on': bubblePos.visible && speechText }"
      :style="bubbleStyle"
    >
      {{ speechText }}
    </div>

    <!-- 顶部机关轻提示 -->
    <Transition name="login-toast">
      <div v-if="toastText" class="login-scene-toast">{{ toastText }}</div>
    </Transition>

    <!-- 左下角法律声明与交互指引 -->
    <div class="login-hud-bottom-left">
      <span v-if="sceneReady" class="login-interact-hint">
        拖拽可 3D 环视 · 点击四小只 / 苹果树 / 灯塔 / 海浪触发机关
      </span>
      <div class="login-legal-links">
        <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">隐私政策</a>
        <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">服务条款</a>
      </div>
    </div>

    <!-- 右侧浮空手账登录卡 -->
    <section
      class="login-panel"
      :class="{ 'login-panel--hidden': !cardVisible, 'login-panel--shake': cardShaking }"
      aria-label="登岛通行证"
    >
      <transition name="fade-slide" mode="out-in">
        <component
          :is="formComponents[component]"
          ref="loginFormRef"
          v-model="component"
          class="auth-panel__form"
          @field-focus="onFieldFocus"
          @field-blur="onFieldBlur"
          @password-visibility="onPasswordVisibility"
          @typing-tick="onTypingTick"
          @caps-lock="onCapsLock"
          @login-error="onLoginError"
          @login-success="onLoginSuccess"
        />
      </transition>
    </section>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  shallowRef,
} from "vue";
import { usePublicPageScroll } from "@/composables";
import type { TimePeriod } from "@/views/home/day-cycle";
import {
  getAutoLoginPeriod,
  LOGIN_MOOD_OPTIONS,
  type BubbleScreenPos,
  type InteractionMode,
  type Login3DScene,
} from "./scene/types";

defineOptions({ name: "LoginPage" });

usePublicPageScroll();

type LayoutMap = "login" | "register" | "resetPwd";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const component = ref<LayoutMap>("login");
const loginFormRef = ref<any>(null);

const stageEl = ref<HTMLElement | null>(null);
const sceneApi = shallowRef<Login3DScene | null>(null);
const sceneReady = ref(false);
const sceneFailed = ref(false);

const currentPeriod = ref<TimePeriod>(getAutoLoginPeriod());
const activeField = ref("");
const isPasswordVisible = ref(false);
const capsLock = ref(false);
const cardVisible = ref(true);
const cardShaking = ref(false);
const speechText = ref("");
const toastText = ref("");
const bubblePos = reactive<BubbleScreenPos>({ x: 0, y: 0, visible: false });

const formComponents = {
  login: defineAsyncComponent(() => import("./components/Login.vue")),
  register: defineAsyncComponent(() => import("./components/Register.vue")),
  resetPwd: defineAsyncComponent(() => import("./components/ResetPwd.vue")),
};

const bubbleStyle = computed(() => ({
  transform: `translate3d(${bubblePos.x.toFixed(1)}px, ${bubblePos.y.toFixed(1)}px, 0) translate(-50%, -110%)`,
}));

let toastTimer: number | null = null;
let shakeTimer: number | null = null;
let blurTimer: number | null = null;
let unmounted = false;

function showToast(msg: string) {
  toastText.value = msg;
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastText.value = "";
  }, 2400);
}

function resolveMode(): InteractionMode {
  if (activeField.value === "username") return "username";
  if (activeField.value === "password") {
    return isPasswordVisible.value ? "passwordVisible" : "passwordHidden";
  }
  if (activeField.value === "captcha") return "captcha";
  return "idle";
}

function syncInteraction(overrideMode?: InteractionMode, typedLen?: number) {
  const mode = overrideMode ?? resolveMode();
  const form = loginFormRef.value?.loginFormData as Record<string, unknown> | undefined;
  const fallbackLen = activeField.value ? String(form?.[activeField.value] ?? "").length : 0;
  const len = typedLen ?? fallbackLen;

  sceneApi.value?.setInteraction({
    mode,
    typingProgress: Math.min(1, len / 14),
    capsLock: capsLock.value,
  });
}

function selectPeriod(period: TimePeriod) {
  currentPeriod.value = period;
  sceneApi.value?.setPeriod(period);
}

function handleReplayUnfold() {
  sceneApi.value?.replayUnfold();
  showToast("📖 工作岛立体纸艺书重新展开");
}

function handleResetCamera() {
  sceneApi.value?.resetCamera();
  showToast("🧭 已复位默认登岛视角");
}

function toggleCardVisible() {
  cardVisible.value = !cardVisible.value;
  sceneApi.value?.setSplitLayout(cardVisible.value);
}

function onFieldFocus(field: string) {
  if (blurTimer !== null) {
    window.clearTimeout(blurTimer);
    blurTimer = null;
  }
  activeField.value = field;
  syncInteraction();
}

function onFieldBlur(field: string) {
  if (blurTimer !== null) window.clearTimeout(blurTimer);
  blurTimer = window.setTimeout(() => {
    if (activeField.value === field) {
      activeField.value = "";
      syncInteraction("idle");
    }
  }, 80);
}

function onPasswordVisibility(visible: boolean) {
  isPasswordVisible.value = visible;
  if (activeField.value === "password") {
    syncInteraction();
  }
}

function onTypingTick(payload: { field: string; length: number }) {
  activeField.value = payload.field;
  sceneApi.value?.triggerTypingTick();
  syncInteraction(undefined, payload.length);
}

function onCapsLock(active: boolean) {
  capsLock.value = active;
  syncInteraction();
}

function onLoginError() {
  cardShaking.value = false;
  if (shakeTimer !== null) window.clearTimeout(shakeTimer);
  window.requestAnimationFrame(() => {
    cardShaking.value = true;
    shakeTimer = window.setTimeout(() => {
      cardShaking.value = false;
    }, 480);
  });
  syncInteraction("error");
  sceneApi.value?.triggerError();
}

function onLoginSuccess() {
  syncInteraction("celebrate");
  sceneApi.value?.triggerCelebrate();
}

const onPointerMove = (ev: PointerEvent) => {
  const nx = (ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
  const ny = -((ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
  sceneApi.value?.setPointer(nx, ny);
};

const onVisibilityChange = () => {
  if (!sceneApi.value) return;
  if (document.visibilityState === "visible") sceneApi.value.resume();
  else sceneApi.value.pause();
};

onMounted(async () => {
  window.addEventListener("pointermove", onPointerMove);
  document.addEventListener("visibilitychange", onVisibilityChange);

  if (!stageEl.value) return;
  try {
    const { createLogin3DScene } = await import("./scene/scene");
    if (unmounted || !stageEl.value) return;
    sceneApi.value = createLogin3DScene(stageEl.value, {
      period: currentPeriod.value,
      reducedMotion,
      mobile: window.matchMedia("(max-width: 767px)").matches,
      onSpeech: (_cid, text) => {
        speechText.value = text;
      },
      onToyToast: showToast,
      onBubblePosition: (pos) => {
        bubblePos.x = pos.x;
        bubblePos.y = pos.y;
        bubblePos.visible = pos.visible;
      },
    });
    sceneReady.value = true;
  } catch (err) {
    console.error("Failed to initialize 3D login scene:", err);
    sceneFailed.value = true;
  }
});

onBeforeUnmount(() => {
  unmounted = true;
  window.removeEventListener("pointermove", onPointerMove);
  document.removeEventListener("visibilitychange", onVisibilityChange);
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  if (shakeTimer !== null) window.clearTimeout(shakeTimer);
  if (blurTimer !== null) window.clearTimeout(blurTimer);
  sceneApi.value?.dispose();
  sceneApi.value = null;
});
</script>

<style lang="scss" scoped>
.login-page {
  position: relative;
  width: 100%;
  min-height: 100vh;
  overflow: hidden;
  background: #d8f2f7;
  font-family: inherit;
}

.login-page--night {
  background: #172554;
  --cyber-text: #eef4ff;
  --cyber-text-soft: #b8c8ee;
  --cyber-text-muted: #93a7d8;
  --cyber-panel-strong: #1e2a54;
  --cyber-border: #4862a8;
  --cyber-primary-strong: #6ce8dc;
  --ai-paper: #192348;
  --ai-border: #4862a8;
  --ai-shadow-color: rgba(7, 13, 35, 0.55);
}

.login-3d-stage {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
}

.login-fallback-bg {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(1100px 700px at 45% 0%, #d6f0db 0%, transparent 60%),
    linear-gradient(180deg, #cce8d5 0%, #b5d4a5 70%, #8fc384 100%);
  z-index: 1;
}

/* 左上 HUD */
.login-hud-top-left {
  position: absolute;
  top: 24px;
  left: 28px;
  z-index: 15;
  display: flex;
  flex-direction: column;
  gap: 10px;
  pointer-events: none;
}

.login-hud-brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  text-decoration: none;
  pointer-events: auto;
  width: fit-content;
}

.login-brand-mark {
  width: 42px;
  height: 42px;
  background: linear-gradient(135deg, var(--cyber-primary) 0%, #82d5bb 100%);
  border: 2.5px solid var(--ai-outline, #794f27);
  border-radius: 50% 45% 50% 48% / 48% 50% 45% 50%;
  display: grid;
  place-items: center;
  box-shadow: 0 4px 0 0 var(--cyber-primary-strong);
  color: #fff;

  svg {
    width: 24px;
    height: 24px;
  }
}

.login-brand-text {
  font-size: 21px;
  font-weight: 900;
  color: var(--cyber-text);
  text-shadow: 0 2px 0 rgba(255, 255, 255, 0.65);
  letter-spacing: 0.5px;
}

.login-page--night .login-brand-text {
  text-shadow: 0 2px 10px rgba(8, 14, 40, 0.9);
}

.login-welcome-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  width: fit-content;
  background: var(--ai-paper);
  padding: 7px 15px;
  border: 2px solid var(--ai-outline, #794f27);
  border-radius: 999px;
  font-weight: 800;
  font-size: 12px;
  color: var(--cyber-primary-strong);
  letter-spacing: 2.5px;
  box-shadow: 0 3px 0 0 var(--ai-shadow-color);
}

.login-welcome-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--cyber-primary);
  box-shadow: 0 0 0 4px rgba(25, 200, 185, 0.22);
}

.login-mood-bar {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  pointer-events: auto;
}

/* 右上 HUD */
.login-hud-top-right {
  position: absolute;
  top: 24px;
  right: 28px;
  z-index: 16;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.login-lang-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 5px 8px;
  border-radius: 999px;
  background: var(--ai-paper);
  border: 2px solid var(--ai-outline, #794f27);
  box-shadow: 0 3px 0 0 var(--ai-shadow-color);
  color: var(--cyber-text-soft);
}

.login-pill-btn {
  padding: 6px 12px;
  border: 2px solid var(--ai-outline, #794f27);
  border-radius: 999px;
  background: var(--ai-paper);
  box-shadow: 0 3px 0 0 var(--ai-shadow-color);
  color: var(--cyber-text);
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.1;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    border-color 0.15s ease,
    background 0.15s ease;

  &:hover {
    transform: translateY(-1px);
    border-color: var(--cyber-primary);
  }
}

.login-pill-btn--on {
  background: #e6f9f6;
  border-color: var(--cyber-primary);
  color: #0e887d;
}

.login-page--night .login-pill-btn--on {
  background: #233b72;
  color: #6ce8dc;
}

/* 3D 锚点对话气泡 */
.login-speech-bubble {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 14;
  max-width: 240px;
  padding: 9px 14px;
  border-radius: 18px;
  background: #fffef6;
  border: 2.5px solid #794f27;
  box-shadow: 0 4px 0 rgba(121, 79, 39, 0.24);
  color: #794f27;
  font-size: 13px;
  font-weight: 800;
  line-height: 1.4;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.18s ease;

  &::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: -9px;
    width: 14px;
    height: 14px;
    background: #fffef6;
    border-right: 2.5px solid #794f27;
    border-bottom: 2.5px solid #794f27;
    transform: translateX(-50%) rotate(45deg);
  }
}

.login-speech-bubble--on {
  opacity: 1;
}

.login-scene-toast {
  position: absolute;
  top: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 18;
  padding: 8px 16px;
  border-radius: 999px;
  background: var(--ai-paper);
  border: 2px solid var(--ai-outline, #794f27);
  box-shadow: 0 4px 0 0 var(--ai-shadow-color);
  color: var(--cyber-text);
  font-size: 12px;
  font-weight: 900;
  white-space: nowrap;
  pointer-events: none;
}

/* 左下法律声明与提示 */
.login-hud-bottom-left {
  position: absolute;
  bottom: 22px;
  left: 28px;
  z-index: 15;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}

.login-interact-hint {
  display: inline-block;
  width: fit-content;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(255, 254, 246, 0.86);
  border: 1.5px solid var(--ai-border);
  font-size: 12px;
  font-weight: 700;
  color: var(--cyber-text-soft);
}

.login-page--night .login-interact-hint {
  background: rgba(25, 35, 72, 0.86);
}

.login-legal-links {
  display: flex;
  gap: 20px;
  pointer-events: auto;

  a {
    font-size: 13px;
    color: var(--cyber-text-soft);
    text-decoration: none;
    font-weight: 700;
    transition: color 0.2s;

    &:hover {
      color: var(--cyber-text);
    }
  }
}

/* 右侧浮空手账登录卡 */
.login-panel {
  position: absolute;
  right: clamp(20px, 5vw, 76px);
  top: 50%;
  transform: translateY(-50%);
  z-index: 15;
  width: 440px;
  max-width: calc(100% - 40px);
  background: var(--ai-paper);
  border: 3px solid var(--ai-border);
  border-radius: 40px 50px 36px 44px / 44px 36px 50px 40px;
  padding: 36px 38px 32px;
  box-shadow:
    0 0 0 6px rgba(255, 255, 255, 0.48),
    0 18px 42px rgba(92, 62, 28, 0.22);
  transition:
    transform 0.35s cubic-bezier(0.34, 1.4, 0.64, 1),
    opacity 0.28s ease;

  &::before {
    content: "";
    position: absolute;
    top: -16px;
    left: 50%;
    transform: translateX(-50%) rotate(-2deg);
    width: 120px;
    height: 28px;
    background: var(--ai-warning);
    border: 2px solid #c89a3a;
    border-radius: 6px;
    box-shadow:
      0 3px 0 0 #c89a3a,
      inset 0 0 0 2px rgba(255, 255, 255, 0.5);
    z-index: 2;
  }
}

.login-page--night .login-panel {
  box-shadow:
    0 0 0 5px rgba(108, 142, 224, 0.2),
    0 20px 46px rgba(6, 11, 30, 0.62);
}

.login-panel--hidden {
  opacity: 0;
  pointer-events: none;
  transform: translateY(-46%) scale(0.94);
}

.login-panel--shake {
  animation: login-card-shake 0.45s cubic-bezier(0.36, 0.07, 0.19, 0.97);
}

@keyframes login-card-shake {
  0%,
  100% {
    transform: translateY(-50%) translateX(0);
  }
  20% {
    transform: translateY(-50%) translateX(-10px);
  }
  40% {
    transform: translateY(-50%) translateX(10px);
  }
  60% {
    transform: translateY(-50%) translateX(-6px);
  }
  80% {
    transform: translateY(-50%) translateX(6px);
  }
}

/* Transitions */
.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}

.fade-slide-enter-from {
  opacity: 0;
  transform: translateX(-40px) scale(0.95);
}

.fade-slide-leave-to {
  opacity: 0;
  transform: translateX(40px) scale(0.95);
}

.login-toast-enter-active,
.login-toast-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.login-toast-enter-from,
.login-toast-leave-to {
  opacity: 0;
  transform: translate(-50%, -10px);
}

@media (max-width: 1024px) {
  .login-page {
    min-height: 100vh;
    padding-bottom: 24px;
  }

  .login-hud-bottom-left {
    display: none;
  }

  .login-panel {
    position: relative;
    right: auto;
    top: auto;
    transform: none;
    margin: 260px auto 0;
    border-radius: 32px;
  }

  .login-panel--hidden {
    transform: translateY(16px) scale(0.95);
  }

  @keyframes login-card-shake {
    0%,
    100% {
      transform: translateX(0);
    }
    25% {
      transform: translateX(-10px);
    }
    75% {
      transform: translateX(10px);
    }
  }
}

@media (max-width: 768px) {
  .login-hud-top-left {
    top: 14px;
    left: 14px;
  }

  .login-hud-top-right {
    top: 14px;
    right: 14px;
  }

  .login-panel {
    margin-top: 220px;
    padding: 28px 22px 24px;
  }
}
</style>
