import { computed, onMounted, onUnmounted, ref } from "vue";

function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function isNightHour(hour: number): boolean {
  return hour >= 19 || hour < 5;
}

/** 公开开发文档页：本机时钟、昼夜自动判定与手动切换 */
export function useDocsDayNight() {
  const now = new Date();
  const formattedTime = ref(formatClock(now));
  const autoIsNight = ref(isNightHour(now.getHours()));
  // 手动覆盖模式；null 表示跟随本机时间，刷新后回到自动判定
  const manualMode = ref<"day" | "night" | null>(null);
  let clockTimer: ReturnType<typeof setInterval> | null = null;

  const isNight = computed<boolean>(() =>
    manualMode.value === null ? autoIsNight.value : manualMode.value === "night"
  );

  const periodName = computed(() => (isNight.value ? "星夜" : "白天"));
  const periodIcon = computed(() => (isNight.value ? "🌙" : "☀️"));

  const dayNightTitle = computed(() => {
    const source = manualMode.value === null ? "跟随本机时间" : "手动";
    return `昼夜切换：当前 ${periodName.value}（${source}）`;
  });

  const markdownTheme = computed<"light" | "dark">(() => (isNight.value ? "dark" : "light"));

  const updateClock = (): void => {
    const current = new Date();
    formattedTime.value = formatClock(current);
    autoIsNight.value = isNightHour(current.getHours());
  };

  const toggleDayNight = (): void => {
    manualMode.value = isNight.value ? "day" : "night";
  };

  onMounted(() => {
    updateClock();
    clockTimer = setInterval(updateClock, 1000);
  });

  onUnmounted(() => {
    if (clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  });

  return {
    formattedTime,
    isNight,
    periodName,
    periodIcon,
    dayNightTitle,
    markdownTheme,
    toggleDayNight,
  };
}
