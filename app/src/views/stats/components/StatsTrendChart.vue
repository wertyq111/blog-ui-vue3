<!-- 公开数据统计：双曲线趋势图卡片 -->
<template>
  <section class="stats-chart-card">
    <div class="stats-chart-card__head">
      <div class="stats-chart-card__title-group">
        <h2 class="stats-chart-card__title">每日总资讯量 vs API 资讯量趋势</h2>
        <p class="stats-chart-card__sub">
          <template v-if="startDate && endDate">
            统计区间：{{ startDate }} ~ {{ endDate }} · 点击图例可显隐对应曲线
          </template>
          <template v-else>点击上方图例可显隐对应曲线，悬浮查看每日明细与占比</template>
        </p>
      </div>
      <div v-if="updatedAt && !loading && !errorMessage" class="stats-chart-card__updated">
        更新于 {{ updatedAt }}
      </div>
    </div>

    <div v-if="loading" class="stats-chart-card__skeleton" aria-busy="true">
      <el-skeleton animated>
        <template #template>
          <el-skeleton-item
            variant="rect"
            style="width: 100%; height: 340px; border-radius: 18px"
          />
        </template>
      </el-skeleton>
    </div>

    <div v-else-if="errorMessage" class="stats-chart-card__state stats-chart-card__state--error">
      <div class="stats-chart-card__state-badge" aria-hidden="true">!</div>
      <div class="stats-chart-card__state-title">统计数据加载失败</div>
      <p class="stats-chart-card__state-desc">{{ errorMessage }}</p>
      <button type="button" class="stats-chart-card__retry-btn" @click="emit('retry')">
        重新加载
      </button>
    </div>

    <div v-else-if="!series.length" class="stats-chart-card__state">
      <div class="stats-chart-card__state-title">暂无趋势数据</div>
      <p class="stats-chart-card__state-desc">当前统计区间与口径下未返回日度趋势记录。</p>
    </div>

    <div v-else class="stats-chart-card__canvas">
      <ECharts :options="chartOptions" width="100%" height="360px" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ECharts from "@/components/ECharts/index.vue";
import type { PublicStatsSeriesItem } from "@/types/api/public-stats";

defineOptions({ name: "StatsTrendChart" });

const props = defineProps<{
  series: PublicStatsSeriesItem[];
  startDate: string;
  endDate: string;
  updatedAt: string;
  loading: boolean;
  errorMessage: string;
  isNight: boolean;
}>();

const emit = defineEmits<{
  retry: [];
}>();

const TOTAL_SERIES_NAME = "每日总资讯量";
const API_SERIES_NAME = "每日 API 资讯量";

function buildTickSet(length: number): Set<number> {
  const indices = new Set<number>();
  if (length <= 0) {
    return indices;
  }
  if (length <= 7) {
    for (let i = 0; i < length; i += 1) {
      indices.add(i);
    }
    return indices;
  }
  const targetTicks = length <= 31 ? 6 : 7;
  const step = (length - 1) / (targetTicks - 1);
  for (let i = 0; i < targetTicks; i += 1) {
    indices.add(Math.round(i * step));
  }
  indices.add(0);
  indices.add(length - 1);
  return indices;
}

const chartOptions = computed(() => {
  const rows = props.series ?? [];
  const tickSet = buildTickSet(rows.length);
  const night = props.isNight;

  const palette = night
    ? {
        totalLine: "#5ce1d6",
        totalAreaTop: "rgba(92, 225, 214, 0.28)",
        totalAreaBottom: "rgba(92, 225, 214, 0.02)",
        apiLine: "#fbbf67",
        apiAreaTop: "rgba(251, 191, 103, 0.26)",
        apiAreaBottom: "rgba(251, 191, 103, 0.02)",
        axisLabel: "#a9b3d8",
        splitLine: "rgba(165, 180, 252, 0.14)",
        axisPointer: "rgba(165, 180, 252, 0.45)",
        legendText: "#fffdec",
        tooltipBg: "#1b284b",
        tooltipBorder: "#34446f",
        tooltipText: "#fffdec",
        tooltipSub: "#a9b3d8",
        pointFill: "#182342",
      }
    : {
        totalLine: "#19c8b9",
        totalAreaTop: "rgba(25, 200, 185, 0.30)",
        totalAreaBottom: "rgba(25, 200, 185, 0.02)",
        apiLine: "#f08c4b",
        apiAreaTop: "rgba(240, 140, 75, 0.26)",
        apiAreaBottom: "rgba(240, 140, 75, 0.02)",
        axisLabel: "#8c7a62",
        splitLine: "#ece6d8",
        axisPointer: "rgba(121, 79, 39, 0.28)",
        legendText: "#794f27",
        tooltipBg: "#fffef8",
        tooltipBorder: "#dfd6c5",
        tooltipText: "#614223",
        tooltipSub: "#8c7a62",
        pointFill: "#ffffff",
      };

  // 注意：项目 ECharts 封装仅注册 LineChart/BarChart/PieChart + Grid/Tooltip/Legend/Polar，
  // 严禁在此使用未注册的 title / graphic / markPoint 组件（lessons l28）。
  return {
    animationDuration: 420,
    grid: { left: 16, right: 20, top: 52, bottom: 28, containLabel: true },
    legend: {
      top: 4,
      right: 6,
      icon: "roundRect",
      itemWidth: 14,
      itemHeight: 8,
      itemGap: 18,
      textStyle: {
        color: palette.legendText,
        fontSize: 12,
        fontWeight: 700,
      },
      data: [TOTAL_SERIES_NAME, API_SERIES_NAME],
    },
    tooltip: {
      trigger: "axis",
      backgroundColor: palette.tooltipBg,
      borderColor: palette.tooltipBorder,
      borderWidth: 1.5,
      padding: [10, 14],
      textStyle: {
        color: palette.tooltipText,
        fontSize: 12,
        fontWeight: 600,
      },
      axisPointer: {
        type: "line",
        lineStyle: {
          color: palette.axisPointer,
          width: 1.5,
          type: "dashed",
        },
      },
      formatter: (rawParams: unknown) => {
        const list = Array.isArray(rawParams) ? rawParams : [rawParams];
        const first = list[0] as { dataIndex?: number } | undefined;
        const idx = typeof first?.dataIndex === "number" ? first.dataIndex : -1;
        const row = idx >= 0 ? rows[idx] : undefined;
        if (!row) {
          return "";
        }

        const ratio =
          row.total_count > 0
            ? ((row.api_count / row.total_count) * 100).toFixed(2)
            : Number(row.api_ratio ?? 0).toFixed(2);

        return [
          `<div style="font-weight:800;margin-bottom:6px;font-size:13px;">${row.date}</div>`,
          `<div style="display:flex;align-items:center;justify-content:space-between;gap:18px;margin-bottom:4px;">`,
          `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:8px;height:8px;border-radius:50%;background:${palette.totalLine};display:inline-block;"></span>${TOTAL_SERIES_NAME}</span>`,
          `<b>${row.total_count.toLocaleString()}</b>`,
          `</div>`,
          `<div style="display:flex;align-items:center;justify-content:space-between;gap:18px;margin-bottom:6px;">`,
          `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:8px;height:8px;border-radius:50%;background:${palette.apiLine};display:inline-block;"></span>${API_SERIES_NAME}</span>`,
          `<b>${row.api_count.toLocaleString()}</b>`,
          `</div>`,
          `<div style="padding-top:6px;border-top:1px dashed ${palette.tooltipBorder};display:flex;align-items:center;justify-content:space-between;gap:18px;color:${palette.tooltipSub};">`,
          `<span>当日 API 占比</span>`,
          `<b style="color:${palette.tooltipText};">${ratio}%</b>`,
          `</div>`,
        ].join("");
      },
    },
    xAxis: {
      type: "category",
      data: rows.map((item) => item.date.slice(5)),
      boundaryGap: false,
      axisLine: { lineStyle: { color: palette.splitLine } },
      axisTick: { show: false },
      axisLabel: {
        color: palette.axisLabel,
        fontSize: 11,
        fontWeight: 700,
        margin: 12,
        interval: (index: number) => tickSet.has(index),
      },
    },
    yAxis: {
      type: "value",
      minInterval: 1,
      splitNumber: 4,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: palette.axisLabel,
        fontSize: 11,
        fontWeight: 700,
        formatter: (value: number) => value.toLocaleString(),
      },
      splitLine: {
        lineStyle: {
          color: palette.splitLine,
          type: "dashed",
        },
      },
    },
    series: [
      {
        name: TOTAL_SERIES_NAME,
        type: "line",
        smooth: 0.35,
        showSymbol: rows.length <= 7,
        symbol: "circle",
        symbolSize: 6,
        lineStyle: {
          color: palette.totalLine,
          width: 2.8,
        },
        itemStyle: {
          color: palette.totalLine,
          borderColor: palette.pointFill,
          borderWidth: 2,
        },
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: palette.totalAreaTop },
              { offset: 1, color: palette.totalAreaBottom },
            ],
          },
        },
        emphasis: { focus: "series" },
        data: rows.map((item) => item.total_count),
      },
      {
        name: API_SERIES_NAME,
        type: "line",
        smooth: 0.35,
        showSymbol: rows.length <= 7,
        symbol: "circle",
        symbolSize: 6,
        lineStyle: {
          color: palette.apiLine,
          width: 2.8,
        },
        itemStyle: {
          color: palette.apiLine,
          borderColor: palette.pointFill,
          borderWidth: 2,
        },
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: palette.apiAreaTop },
              { offset: 1, color: palette.apiAreaBottom },
            ],
          },
        },
        emphasis: { focus: "series" },
        data: rows.map((item) => item.api_count),
      },
    ],
  };
});
</script>

<style scoped lang="scss">
.stats-chart-card {
  padding: 24px 26px 22px;
  background: var(--stats-surface);
  border: 2px solid var(--ai-border);
  border-radius: 26px;
  box-shadow:
    0 4px 0 0 var(--ai-btn-shadow),
    0 12px 28px rgba(110, 80, 40, 0.06);
  transition:
    background 0.3s ease,
    border-color 0.3s ease;
}

.stats-chart-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.stats-chart-card__title {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
  line-height: 1.3;
  color: var(--ai-text);
}

.stats-chart-card__sub {
  margin: 5px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--ai-text-2);
}

.stats-chart-card__updated {
  display: inline-flex;
  align-items: center;
  padding: 5px 12px;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
  background: var(--stats-chip-bg);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
  white-space: nowrap;
}

.stats-chart-card__skeleton {
  padding: 6px 0;
}

.stats-chart-card__canvas {
  width: 100%;
  min-height: 360px;
}

.stats-chart-card__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  padding: 28px 20px;
  text-align: center;
  background: var(--stats-surface-soft);
  border: 2px dashed var(--ai-border);
  border-radius: 20px;
}

.stats-chart-card__state-badge {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-bottom: 12px;
  font-size: 20px;
  font-weight: 900;
  color: #fff;
  background: var(--ai-danger);
  border: 2px solid var(--ai-outline);
  border-radius: 50%;
  box-shadow: 0 3px 0 0 var(--ai-outline);
}

.stats-chart-card__state-title {
  font-size: 16px;
  font-weight: 900;
  color: var(--ai-text);
}

.stats-chart-card__state-desc {
  max-width: 520px;
  margin: 8px 0 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.6;
  color: var(--ai-text-2);
}

.stats-chart-card__retry-btn {
  margin-top: 18px;
  padding: 9px 22px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-outline);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
  transition:
    transform 0.16s ease,
    border-color 0.18s ease,
    color 0.18s ease;

  &:hover {
    color: var(--ai-primary-active);
    border-color: var(--ai-primary);
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(1px);
  }
}

.stats-page--night .stats-chart-card {
  box-shadow:
    0 4px 0 0 var(--ai-btn-shadow),
    0 14px 32px rgba(4, 8, 22, 0.36);
}

@media (max-width: 767px) {
  .stats-chart-card {
    padding: 18px 16px 16px;
    border-radius: 22px;
  }

  .stats-chart-card__title {
    font-size: 16px;
  }
}
</style>
