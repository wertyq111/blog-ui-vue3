<template>
  <section
    class="wb-hero wb-hero3d"
    :class="['weather-mode-' + currentWeather, { 'wb-hero3d--fallback': sceneFailed }]"
    aria-label="工作台三维箱庭横幅"
    @pointerenter="markActive"
    @pointermove.passive="markActive"
    @pointerdown.passive="markActive"
    @touchstart.passive="markActive"
    @wheel.passive="markActive"
  >
    <!-- Three.js 箱庭舞台 -->
    <div v-if="!sceneFailed" ref="stageEl" class="wb-hero3d-canvas"></div>

    <!-- WebGL 不可用时的轻量动森风降级视图（保留全部核心入口与实时天气） -->
    <div v-else class="wb-hero3d-fallback-inner">
      <div class="wb-hero3d-fallback-left">
        <span class="wb-hero3d-fallback-badge">DEVELOP WORKSPACE</span>
        <div class="wb-hero3d-fallback-user">
          <img class="wb-hero3d-fallback-avatar" :src="avatarSrc" :alt="nickname" />
          <div>
            <h1 class="wb-hero3d-fallback-title">
              {{ greeting }}，
              <em>{{ nickname || "岛主" }}</em>
            </h1>
            <p class="wb-hero3d-fallback-weather">
              {{ currentWeatherMeta.emoji }}
              {{ weatherText || `${weatherCity} ${currentWeatherMeta.label}` }}
            </p>
          </div>
        </div>
      </div>
      <div class="wb-hero3d-fallback-actions">
        <button
          v-for="act in ACTION_ITEMS"
          :key="act.id"
          type="button"
          class="wb-hero3d-fallback-btn"
          :class="{ 'wb-hero3d-fallback-btn--primary': act.id === 'daily' }"
          @click="navigateAction(act.id)"
        >
          <span>{{ act.icon }}</span>
          <span>{{ act.label }}</span>
        </button>
      </div>
    </div>

    <!-- 3D 地标实时投影迷你铭牌（点击直达对应业务页） -->
    <div v-if="!sceneFailed && sceneReady" v-show="showPins" class="wb-hero3d-pins-layer">
      <button
        v-for="act in ACTION_ITEMS"
        :key="act.id"
        :ref="(el) => setPinRef(act.id, el)"
        type="button"
        class="wb-hero3d-pin"
        :class="{ 'wb-hero3d-pin--primary': act.id === 'daily' }"
        style="display: none"
        :title="`前往「${act.landmark}」：${act.label}`"
        @mouseenter="handlePinHover(act.id)"
        @mouseleave="handlePinHover(null)"
        @click="handlePinClick(act.id)"
      >
        <span class="wb-hero3d-pin-icon">{{ act.icon }}</span>
        <span class="wb-hero3d-pin-text">{{ act.label }}</span>
      </button>
    </div>

    <!-- 龙猫头顶实时对话气泡 -->
    <div
      v-if="!sceneFailed && sceneReady"
      ref="speechEl"
      class="wb-hero3d-speech"
      :class="{ 'wb-hero3d-speech--on': speechVisible && !!speechText }"
    >
      {{ speechText }}
    </div>

    <!-- 顶部轻提示 Toast -->
    <Transition name="wb-hero3d-toast">
      <div v-if="toastText" class="wb-hero3d-toast">{{ toastText }}</div>
    </Transition>

    <!-- 闲置自动休眠提示（移入或点击即唤醒） -->
    <Transition name="wb-hero3d-toast">
      <div v-if="!sceneFailed && sceneReady && sleeping" class="wb-hero3d-sleep-badge">
        💤 闲置休眠中 · 移入唤醒
      </div>
    </Transition>

    <!-- 右上角紧凑天气开关（点击展开 12 种气象体验） -->
    <div ref="weatherWrapEl" class="wb-hero3d-weather-wrap">
      <button
        type="button"
        class="wb-hero3d-weather-toggle"
        :title="`当前气象：${currentWeatherMeta.label}（点击切换）`"
        @click="weatherMenuOpen = !weatherMenuOpen"
      >
        <span>{{ currentWeatherMeta.emoji }}</span>
        <span class="wb-hero3d-weather-label">{{ currentWeatherMeta.label }}</span>
        <span v-if="weatherTemp" class="wb-hero3d-weather-temp">{{ weatherTemp }}</span>
      </button>

      <div v-if="weatherMenuOpen" class="wb-hero3d-weather-picker" aria-label="切换箱庭气象">
        <button
          v-for="weather in WEATHER_OPTIONS"
          :key="weather.key"
          type="button"
          class="wb-hero3d-weather-btn"
          :class="{ 'wb-hero3d-weather-btn--active': weather.key === currentWeather }"
          :title="weather.label"
          @click="selectWeather(weather.key)"
        >
          {{ weather.emoji }}
        </button>
      </div>
    </div>

    <!-- 右下角轻量视角与箱庭互动控制栏 -->
    <div v-if="!sceneFailed && sceneReady" class="wb-hero3d-tools">
      <button
        type="button"
        class="wb-hero3d-tool-btn"
        :class="{ 'wb-hero3d-tool-btn--active': !followingMascot }"
        title="恢复俯视全貌视角"
        @click="handleResetOverview"
      >
        <span>🧭</span>
        <span class="wb-hero3d-tool-text">俯视</span>
      </button>
      <button
        type="button"
        class="wb-hero3d-tool-btn"
        :class="{ 'wb-hero3d-tool-btn--active': followingMascot }"
        title="切换视角跟拍巡岛龙猫"
        @click="handleToggleFollow"
      >
        <span>🔍</span>
        <span class="wb-hero3d-tool-text">跟拍</span>
      </button>
      <button
        type="button"
        class="wb-hero3d-tool-btn"
        title="让龙猫去木栈桥钓鱼"
        @click="handleStartFishing"
      >
        <span>🎣</span>
        <span class="wb-hero3d-tool-text">钓鱼</span>
      </button>
      <button
        type="button"
        class="wb-hero3d-tool-btn"
        title="召唤鲸鱼跃水、海豚、鲨鱼与南飞大雁"
        @click="handleWildlifeShowcase"
      >
        <span>🐋</span>
        <span class="wb-hero3d-tool-text">海景</span>
      </button>
      <button
        type="button"
        class="wb-hero3d-tool-btn"
        :class="{ 'wb-hero3d-tool-btn--active': showPins }"
        title="显示或隐藏建筑快捷铭牌"
        @click="showPins = !showPins"
      >
        <span>🏷️</span>
        <span class="wb-hero3d-tool-text">铭牌</span>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import {
  computed,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  watch,
  type ComponentPublicInstance,
} from "vue";
import { useRouter } from "vue-router";
import { useUserStore } from "@/store/modules/user";
import { resolveAvatar } from "@/utils/avatar";
import WeatherAPI from "@/api/weather";
import type {
  ActionId,
  HeroProfilePayload,
  LandmarkPinCoord,
  SpeechAnchorCoord,
  WeatherMode,
  WorkbenchHeroController,
} from "./hero-scene/scene";

const WEATHER_OPTIONS = [
  { key: "sunny", label: "晴朗", emoji: "☀️" },
  { key: "partlyCloudy", label: "多云", emoji: "🌤️" },
  { key: "cloudy", label: "阴天", emoji: "☁️" },
  { key: "rain", label: "小雨", emoji: "🌧️" },
  { key: "heavyRain", label: "大雨", emoji: "⛈️" },
  { key: "thunder", label: "雷阵雨", emoji: "🌩️" },
  { key: "snow", label: "下雪", emoji: "🌨️" },
  { key: "haze", label: "雾霾", emoji: "🌫️" },
  { key: "wind", label: "大风", emoji: "💨" },
  { key: "rainbow", label: "彩虹", emoji: "🌈" },
  { key: "sakura", label: "樱花", emoji: "🌸" },
  { key: "night", label: "夜间", emoji: "🌙" },
] as const;

const ACTION_ITEMS: {
  id: ActionId;
  label: string;
  landmark: string;
  icon: string;
  route: { path: string; query: Record<string, string> };
}[] = [
  {
    id: "daily",
    label: "记录日常",
    landmark: "灵感树屋",
    icon: "✎",
    route: { path: "/develop/work-daily", query: { action: "add" } },
  },
  {
    id: "doc",
    label: "新建文档",
    landmark: "奶油手账书屋",
    icon: "📄",
    route: { path: "/develop/work-doc", query: { action: "add" } },
  },
  {
    id: "todo",
    label: "新建待办",
    landmark: "糖果任务亭",
    icon: "☑",
    route: { path: "/develop/todo", query: { action: "add" } },
  },
  {
    id: "path",
    label: "路径转换",
    landmark: "星轨传送门",
    icon: "⇄",
    route: { path: "/develop/convert-path", query: { tool: "open" } },
  },
];

const WEATHER_MAP: Record<string, WeatherMode> = {
  晴: "sunny",
  多云: "partlyCloudy",
  阴: "cloudy",
  小雨: "rain",
  中雨: "rain",
  阵雨: "rain",
  大雨: "heavyRain",
  暴雨: "heavyRain",
  雷阵雨: "thunder",
  雷暴: "thunder",
  小雪: "snow",
  中雪: "snow",
  大雪: "snow",
  暴雪: "snow",
  雨夹雪: "snow",
  雾: "haze",
  霾: "haze",
  浮尘: "haze",
  扬沙: "haze",
  沙尘暴: "haze",
};

const WEATHER_LABEL: Record<WeatherMode, string> = {
  sunny: "晴朗",
  partlyCloudy: "多云",
  cloudy: "阴天",
  rain: "小雨",
  heavyRain: "大雨",
  thunder: "雷阵雨",
  snow: "下雪",
  haze: "雾霾",
  wind: "大风",
  sakura: "樱花盛开",
  rainbow: "雨后彩虹",
  night: "夜间",
};

const WEATHER_ADVICE: Record<WeatherMode, string> = {
  sunny: "天气不错，保持节奏，把今天的关键事项逐个完成。",
  partlyCloudy: "云层较多，节奏放稳一点，按计划推进就很好。",
  cloudy: "天气有点闷，但很适合静下心来处理复杂任务。",
  rain: "出门别忘了带伞，通勤也可以稍微提前一点。",
  heavyRain: "雨势偏强，出门记得带伞，也留意路上时间。",
  thunder: "雷雨天气，注意出行安全，室内办公更安心。",
  snow: "天气偏冷，记得保暖，今天适合把事情稳稳推进。",
  haze: "能见度一般，出门慢一点，今天也适合静下来。",
  wind: "风有点大，关好窗户，把碎片事务集中处理掉。",
  sakura: "轻松一点，让今天的节奏和花瓣一样飘着推进。",
  rainbow: "彩虹挂在天上，今天给自己也留点慢下来的时间。",
  night: "一切都安静下来，适合做收尾、复盘和打磨细节。",
};

const DEFAULT_WEATHER_CITY_CODE = "330100";

const router = useRouter();
const userStore = useUserStore();

const nickname = computed(() => userStore.userInfo.nickname || userStore.userInfo.username || "");
const avatarSrc = computed(() =>
  resolveAvatar(userStore.userInfo.avatar, userStore.userInfo.gender)
);

const greeting = computed(() => {
  const h = new Date().getHours();
  if (h > 6 && h <= 11) return "早上好";
  if (h > 11 && h <= 13) return "中午好";
  if (h > 13 && h <= 18) return "下午好";
  return "晚上好";
});

const currentWeather = ref<WeatherMode>(getDefaultWeather());
const weatherText = ref("");
const weatherCity = ref("杭州市");
const weatherTemp = ref("");
const weatherMenuOpen = ref(false);

const stageEl = ref<HTMLElement | null>(null);
const weatherWrapEl = ref<HTMLElement | null>(null);
const sceneReady = ref(false);
const sceneFailed = ref(false);
const showPins = ref(true);
const followingMascot = ref(false);

const toastText = ref("");
const speechText = ref("");
const speechVisible = ref(false);
const speechEl = ref<HTMLElement | null>(null);

// 直接操作投影 DOM 节点，避免每帧写入 Vue reactive 触发整个组件树重渲染
const pinRefs = new Map<ActionId, HTMLButtonElement>();
const lastPinState = new Map<ActionId, { x: number; y: number; visible: boolean }>();
let lastSpeechState = { x: Number.NaN, y: Number.NaN };

function setPinRef(id: ActionId, el: Element | ComponentPublicInstance | null) {
  if (el instanceof HTMLButtonElement) {
    pinRefs.set(id, el);
    lastPinState.delete(id);
  } else {
    pinRefs.delete(id);
    lastPinState.delete(id);
  }
}

function applyProjectedPins(pins: LandmarkPinCoord[], mPin: SpeechAnchorCoord) {
  if (showPins.value) {
    for (const p of pins) {
      const el = pinRefs.get(p.id);
      if (!el) continue;
      const rx = Math.round(p.x);
      const ry = Math.round(p.y);
      const prev = lastPinState.get(p.id);
      if (!prev || prev.visible !== p.visible) {
        el.style.display = p.visible ? "" : "none";
      }
      if (p.visible && (!prev || prev.x !== rx || prev.y !== ry)) {
        el.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -100%)`;
      }
      if (prev) {
        prev.x = rx;
        prev.y = ry;
        prev.visible = p.visible;
      } else {
        lastPinState.set(p.id, { x: rx, y: ry, visible: p.visible });
      }
    }
  }

  const spEl = speechEl.value;
  if (spEl && speechVisible.value && speechText.value) {
    const mx = Math.round(mPin.x);
    const my = Math.round(mPin.y);
    if (mx !== lastSpeechState.x || my !== lastSpeechState.y) {
      spEl.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, -108%)`;
      lastSpeechState.x = mx;
      lastSpeechState.y = my;
    }
  }
}

const DEACTIVATE_DISPOSE_MS = 5000;
const IDLE_SLEEP_MS = 25000;

const sleeping = ref(false);
let controller: WorkbenchHeroController | null = null;
let unmounted = false;
let isActive = true;
let inView = true;
let sceneGen = 0;
let initializing = false;
let lastActivityAt = performance.now();
let viewObserver: IntersectionObserver | null = null;
let deactivateTimer: number | null = null;
let idleSleepTimer: number | null = null;
let toastTimer: number | null = null;
let speechTimer: number | null = null;

const currentWeatherMeta = computed(
  () => WEATHER_OPTIONS.find((item) => item.key === currentWeather.value) ?? WEATHER_OPTIONS[1]
);

function getDefaultWeather(): WeatherMode {
  const h = new Date().getHours();
  if (h >= 19 || h < 6) return "night";
  return "partlyCloudy";
}

function mapWeatherMode(raw: string, temp: number): WeatherMode {
  const h = new Date().getHours();
  if (h >= 19 || h < 6) return "night";

  const month = new Date().getMonth() + 1;
  const base: WeatherMode = WEATHER_MAP[raw] ?? "partlyCloudy";

  if (raw.includes("风")) return "wind";

  if (
    month >= 3 &&
    month <= 5 &&
    (base === "sunny" || base === "partlyCloudy") &&
    temp >= 15 &&
    temp <= 28
  ) {
    return "sakura";
  }

  return base;
}

function buildWeatherText(
  city: string,
  rawWeather: string,
  temp: number,
  mode: WeatherMode
): string {
  const label = WEATHER_LABEL[mode] || rawWeather;
  const advice = WEATHER_ADVICE[mode] || "按计划推进就很好。";
  if (mode === "sakura") {
    return `${city}今天 ${temp}°C，樱花漫天。${advice}`;
  }
  if (mode === "night") {
    return `${city}夜间 ${temp}°C。${advice}`;
  }
  return `${city}今天${label}，现在大约 ${temp}°C。${advice}`;
}

function buildProfilePayload(): HeroProfilePayload {
  const meta = currentWeatherMeta.value;
  const badgeTemp = weatherTemp.value || meta.label;
  return {
    nickname: nickname.value || "岛主",
    avatarSrc: avatarSrc.value,
    greeting: greeting.value,
    weatherSummary: weatherText.value,
    weatherBadgeText: `${meta.emoji} ${weatherCity.value} · ${badgeTemp}`,
  };
}

function showToast(text: string) {
  toastText.value = text;
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastText.value = "";
  }, 2600);
}

function showSpeech(text: string) {
  if (!text) return;
  speechText.value = text;
  speechVisible.value = true;
  if (speechTimer !== null) window.clearTimeout(speechTimer);
  speechTimer = window.setTimeout(() => {
    speechVisible.value = false;
  }, 4200);
}

function selectWeather(mode: WeatherMode) {
  markActive();
  currentWeather.value = mode;
  weatherMenuOpen.value = false;
  const tempNum = Number.parseInt(weatherTemp.value, 10) || 24;
  weatherText.value = buildWeatherText(
    weatherCity.value,
    WEATHER_LABEL[mode] || mode,
    tempNum,
    mode
  );
  const preset = controller?.setWeather(mode);
  controller?.setProfile(buildProfilePayload());
  if (preset) {
    showToast(`${preset.emoji} 已切换为「${preset.label}」· 天空钟表与小岛气候同步`);
  }
}

function navigateAction(id: ActionId) {
  const target = ACTION_ITEMS.find((item) => item.id === id);
  if (!target) return;
  router.push(target.route);
}

function handlePinHover(id: ActionId | null) {
  if (id) markActive();
  controller?.setHoverActionById(id);
}

function handlePinClick(id: ActionId) {
  markActive();
  controller?.triggerActionById(id);
  navigateAction(id);
}

function handleResetOverview() {
  markActive();
  followingMascot.value = false;
  controller?.resetOverview();
  showToast("🧭 已复位工作小岛俯视全貌");
}

function handleToggleFollow() {
  if (!controller) return;
  markActive();
  followingMascot.value = controller.toggleFollowMascot();
  showToast(followingMascot.value ? "🔍 正在跟拍巡岛龙猫" : "🧭 已切回俯视全貌视角");
}

function handleStartFishing() {
  markActive();
  controller?.startFishing();
}

function handleWildlifeShowcase() {
  markActive();
  controller?.triggerWildlifeShowcase();
  showToast("🐋 鲸鱼跃水、海豚、鲨鱼与大雁群已集结！");
}

async function fetchWeather() {
  try {
    const data = await WeatherAPI.getWeather({ cityCode: DEFAULT_WEATHER_CITY_CODE });
    const temp = Number.parseFloat(data.temperature) || 0;
    const roundedTemp = Math.round(temp);
    const mode = mapWeatherMode(data.weather, temp);
    weatherCity.value = data.city || weatherCity.value;
    weatherTemp.value = `${roundedTemp}°C`;
    currentWeather.value = mode;
    weatherText.value = buildWeatherText(weatherCity.value, data.weather, roundedTemp, mode);
    if (controller) {
      controller.setWeather(mode);
      controller.setProfile(buildProfilePayload());
      if (isActive && inView) markActive();
    }
  } catch {
    currentWeather.value = getDefaultWeather();
  }
}

const onDocumentPointerDown = (ev: PointerEvent) => {
  if (!weatherMenuOpen.value || !weatherWrapEl.value) return;
  if (!weatherWrapEl.value.contains(ev.target as Node)) {
    weatherMenuOpen.value = false;
  }
};

const clearIdleTimer = () => {
  if (idleSleepTimer !== null) {
    window.clearTimeout(idleSleepTimer);
    idleSleepTimer = null;
  }
};

const scheduleIdleSleep = () => {
  clearIdleTimer();
  if (unmounted || !controller || !isActive || !inView || document.visibilityState !== "visible") {
    return;
  }
  const remaining = IDLE_SLEEP_MS - (performance.now() - lastActivityAt);
  if (remaining <= 0) {
    sleeping.value = true;
    controller.pause();
    return;
  }
  idleSleepTimer = window.setTimeout(() => {
    idleSleepTimer = null;
    scheduleIdleSleep();
  }, remaining + 50);
};

const markActive = () => {
  lastActivityAt = performance.now();
  if (sleeping.value) {
    sleeping.value = false;
    syncRunning();
    return;
  }
  if (
    idleSleepTimer === null &&
    controller &&
    isActive &&
    inView &&
    document.visibilityState === "visible"
  ) {
    scheduleIdleSleep();
  }
};

const syncRunning = () => {
  if (!controller) return;
  if (isActive && inView && document.visibilityState === "visible") {
    if (sleeping.value) {
      controller.pause();
    } else {
      controller.resume();
      scheduleIdleSleep();
    }
  } else {
    clearIdleTimer();
    controller.pause();
  }
};

const onVisibilityChange = () => {
  syncRunning();
};

function disposeScene() {
  clearIdleTimer();
  sceneGen++;
  initializing = false;
  sleeping.value = false;
  if (controller) {
    controller.dispose();
    controller = null;
  }
  sceneReady.value = false;
  followingMascot.value = false;
  lastPinState.clear();
  lastSpeechState = { x: Number.NaN, y: Number.NaN };
}

async function initScene() {
  if (unmounted || !stageEl.value || controller || initializing || sceneFailed.value) return;
  initializing = true;
  const gen = ++sceneGen;
  try {
    const { mountWorkbenchHero3D } = await import("./hero-scene/scene");
    if (unmounted || gen !== sceneGen || !isActive || !stageEl.value) {
      initializing = false;
      return;
    }

    const baseUrl = import.meta.env.BASE_URL.endsWith("/")
      ? import.meta.env.BASE_URL
      : `${import.meta.env.BASE_URL}/`;

    controller = mountWorkbenchHero3D({
      container: stageEl.value,
      modelBaseUrl: `${baseUrl}models/workbench/`,
      initialWeather: currentWeather.value,
      initialProfile: buildProfilePayload(),
      onSpeech: showSpeech,
      onToast: showToast,
      onActionTrigger: (id, toast) => {
        showToast(toast);
        navigateAction(id);
      },
      onFrameProject: applyProjectedPins,
    });
    sceneReady.value = true;
    initializing = false;
    sleeping.value = false;
    lastActivityAt = performance.now();
    syncRunning();
  } catch (err) {
    initializing = false;
    console.error("Failed to initialize workbench 3D hero:", err);
    sceneFailed.value = true;
  }
}

watch([nickname, avatarSrc, greeting, weatherText, weatherTemp, weatherCity], () => {
  controller?.setProfile(buildProfilePayload());
});

onMounted(() => {
  document.addEventListener("pointerdown", onDocumentPointerDown);
  document.addEventListener("visibilitychange", onVisibilityChange);
  fetchWeather();

  if (stageEl.value) {
    viewObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        inView = entry.isIntersecting;
        syncRunning();
      },
      { threshold: 0.05 }
    );
    viewObserver.observe(stageEl.value);
  }

  void initScene();
});

onActivated(() => {
  isActive = true;
  sleeping.value = false;
  lastActivityAt = performance.now();
  if (deactivateTimer !== null) {
    window.clearTimeout(deactivateTimer);
    deactivateTimer = null;
  }
  if (!controller && !sceneFailed.value) {
    void initScene();
  } else {
    syncRunning();
  }
});

onDeactivated(() => {
  isActive = false;
  clearIdleTimer();
  syncRunning();
  if (deactivateTimer !== null) window.clearTimeout(deactivateTimer);
  // keep-alive 后台页长期不返回时彻底释放 WebGL 显存与解码器，切回再按需重建
  deactivateTimer = window.setTimeout(() => {
    deactivateTimer = null;
    if (!isActive && !unmounted) {
      disposeScene();
    }
  }, DEACTIVATE_DISPOSE_MS);
});

onBeforeUnmount(() => {
  unmounted = true;
  isActive = false;
  clearIdleTimer();
  document.removeEventListener("pointerdown", onDocumentPointerDown);
  document.removeEventListener("visibilitychange", onVisibilityChange);
  viewObserver?.disconnect();
  viewObserver = null;
  if (deactivateTimer !== null) window.clearTimeout(deactivateTimer);
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  if (speechTimer !== null) window.clearTimeout(speechTimer);
  disposeScene();
});
</script>

<style lang="scss" scoped>
.wb-hero3d {
  position: relative;
  height: clamp(320px, 36vh, 410px);
  min-height: 290px;
  margin: 0;
  overflow: hidden;
  user-select: none;
  background: linear-gradient(180deg, #98d8f0 0%, #c9effa 58%, #54cfcb 100%);
  border: 2px solid rgba(224, 216, 199, 0.85);
  border-radius: 26px;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.56),
    0 5px 0 rgba(151, 135, 104, 0.18);
}

.wb-hero3d--fallback {
  height: auto;
  min-height: 168px;
  padding: 22px 26px;
  background: linear-gradient(135deg, #dff6f2 0%, #fdf7e6 100%);
}

.wb-hero3d-canvas {
  position: absolute;
  inset: 0;
  z-index: 1;
}

/* 降级视图 */
.wb-hero3d-fallback-inner {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: center;
  justify-content: space-between;
}

.wb-hero3d-fallback-left {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.wb-hero3d-fallback-badge {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  padding: 4px 12px;
  font-size: 11px;
  font-weight: 800;
  color: var(--ai-primary-active, #118c81);
  letter-spacing: 2.5px;
  background: #fff;
  border-radius: 999px;
}

.wb-hero3d-fallback-user {
  display: flex;
  gap: 14px;
  align-items: center;
}

.wb-hero3d-fallback-avatar {
  width: 52px;
  height: 52px;
  object-fit: cover;
  border: 3px solid #19c8b9;
  border-radius: 50%;
}

.wb-hero3d-fallback-title {
  margin: 0 0 4px;
  font-size: 22px;
  font-weight: 900;
  color: #253e38;

  em {
    font-style: normal;
    color: #118c81;
  }
}

.wb-hero3d-fallback-weather {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: #536f67;
}

.wb-hero3d-fallback-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.wb-hero3d-fallback-btn {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 9px 16px;
  font-size: 13px;
  font-weight: 700;
  color: #2c4740;
  cursor: pointer;
  background: #fff;
  border: 2px solid rgba(224, 216, 199, 0.9);
  border-radius: 999px;
  box-shadow: 0 3px 0 rgba(151, 135, 104, 0.18);
}

.wb-hero3d-fallback-btn--primary {
  color: #fff;
  background: linear-gradient(180deg, #3dd4c6 0%, #19c8b9 100%);
  border-color: #19c8b9;
}

/* 3D 地标投影铭牌 */
.wb-hero3d-pins-layer {
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
}

.wb-hero3d-pin {
  position: absolute;
  top: 0;
  left: 0;
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding: 5px 11px;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.1;
  color: #253e38;
  white-space: nowrap;
  pointer-events: auto;
  cursor: pointer;
  background: rgba(255, 253, 245, 0.94);
  border: 1.5px solid rgba(25, 200, 185, 0.55);
  border-radius: 999px;
  box-shadow: 0 3px 10px rgba(21, 56, 52, 0.18);
  transition:
    background 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease;

  &:hover {
    background: #fff;
    border-color: #19c8b9;
    box-shadow: 0 6px 16px rgba(25, 200, 185, 0.34);
  }
}

.wb-hero3d-pin--primary {
  color: #fff;
  background: linear-gradient(180deg, #36d7c8 0%, #16b7a9 100%);
  border-color: rgba(255, 255, 255, 0.85);

  &:hover {
    background: linear-gradient(180deg, #43dfd1 0%, #19c8b9 100%);
  }
}

.wb-hero3d-pin-icon {
  font-size: 12px;
}

/* 龙猫对话气泡 */
.wb-hero3d-speech {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 6;
  max-width: 220px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.35;
  color: #253e38;
  pointer-events: none;
  background: rgba(255, 253, 246, 0.96);
  border: 1.5px solid rgba(25, 200, 185, 0.5);
  border-radius: 14px;
  box-shadow: 0 6px 16px rgba(17, 50, 48, 0.16);
  opacity: 0;
  transition: opacity 0.22s ease;
}

.wb-hero3d-speech--on {
  opacity: 1;
}

/* 顶部提示 */
.wb-hero3d-toast {
  position: absolute;
  top: 14px;
  left: 50%;
  z-index: 8;
  padding: 6px 16px;
  font-size: 12.5px;
  font-weight: 800;
  color: #253e38;
  white-space: nowrap;
  pointer-events: none;
  background: rgba(255, 253, 245, 0.96);
  border: 1.5px solid rgba(25, 200, 185, 0.45);
  border-radius: 999px;
  box-shadow: 0 6px 16px rgba(18, 56, 52, 0.16);
  transform: translateX(-50%);
}

.wb-hero3d-toast-enter-active,
.wb-hero3d-toast-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s ease;
}

.wb-hero3d-toast-enter-from,
.wb-hero3d-toast-leave-to {
  opacity: 0;
  transform: translate(-50%, -6px);
}

/* 右上角天气控制 */
.wb-hero3d-weather-wrap {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 7;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-end;
}

.wb-hero3d-weather-toggle {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 6px 12px;
  font-size: 12.5px;
  font-weight: 800;
  color: #253e38;
  cursor: pointer;
  background: rgba(255, 253, 246, 0.9);
  border: 1.5px solid rgba(224, 216, 199, 0.9);
  border-radius: 999px;
  box-shadow: 0 3px 10px rgba(21, 56, 52, 0.14);
  transition:
    background 0.18s ease,
    transform 0.16s ease;

  &:hover {
    background: #fff;
    transform: translateY(-1px);
  }
}

.wb-hero3d-weather-temp {
  padding-left: 6px;
  font-size: 11.5px;
  color: #118c81;
  border-left: 1px solid rgba(17, 140, 129, 0.25);
}

.wb-hero3d-weather-picker {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
  padding: 6px;
  background: rgba(255, 253, 246, 0.95);
  border: 1.5px solid rgba(224, 216, 199, 0.92);
  border-radius: 16px;
  box-shadow: 0 8px 20px rgba(21, 56, 52, 0.18);
}

.wb-hero3d-weather-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 50%;
  transition:
    background 0.16s ease,
    transform 0.16s ease;

  &:hover {
    background: rgba(25, 200, 185, 0.14);
    transform: scale(1.1);
  }
}

.wb-hero3d-weather-btn--active {
  background: #19c8b9;
  box-shadow: 0 2px 0 rgba(17, 140, 129, 0.45);
}

/* 右下角互动栏 */
.wb-hero3d-tools {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 7;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 4px;
  background: rgba(255, 253, 246, 0.78);
  border: 1.5px solid rgba(224, 216, 199, 0.85);
  border-radius: 999px;
  box-shadow: 0 4px 12px rgba(21, 56, 52, 0.14);
  transition: background 0.18s ease;

  &:hover {
    background: rgba(255, 253, 246, 0.95);
  }
}

.wb-hero3d-tool-btn {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 700;
  color: #2c4740;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 999px;
  transition:
    background 0.16s ease,
    color 0.16s ease;

  &:hover {
    background: rgba(25, 200, 185, 0.16);
  }
}

.wb-hero3d-tool-btn--active {
  color: #fff;
  background: #19c8b9;

  &:hover {
    background: #14b3a5;
  }
}

.wb-hero3d-sleep-badge {
  position: absolute;
  bottom: 12px;
  left: 12px;
  z-index: 7;
  padding: 5px 11px;
  font-size: 11.5px;
  font-weight: 800;
  color: #3d5b54;
  pointer-events: none;
  background: rgba(255, 253, 246, 0.84);
  border: 1.5px solid rgba(224, 216, 199, 0.88);
  border-radius: 999px;
  box-shadow: 0 3px 10px rgba(21, 56, 52, 0.12);
}

@media (max-width: 768px) {
  .wb-hero3d {
    height: 290px;
    border-radius: 22px;
  }

  .wb-hero3d-weather-label {
    display: none;
  }

  .wb-hero3d-tool-text {
    display: none;
  }

  .wb-hero3d-tool-btn {
    padding: 5px 8px;
  }

  .wb-hero3d-pin {
    padding: 4px 8px;
    font-size: 11px;
  }
}
</style>
