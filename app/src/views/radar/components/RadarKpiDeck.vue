<!-- 获客雷达 6 张 KPI 道具木牌 + 大宗品种可点击贴纸靶场 + 单批交付摘要 -->
<template>
  <section class="radar-kpi-section" aria-label="获客核心指标与大宗品种分布">
    <!-- 6 张动森风道具统计木牌 -->
    <div class="radar-kpi-deck">
      <template v-if="loading">
        <div v-for="idx in 6" :key="idx" class="radar-kpi-card radar-kpi-card--loading">
          <div class="radar-kpi-card__skeleton-line radar-kpi-card__skeleton-line--sm"></div>
          <div class="radar-kpi-card__skeleton-line radar-kpi-card__skeleton-line--lg"></div>
          <div class="radar-kpi-card__skeleton-line radar-kpi-card__skeleton-line--md"></div>
        </div>
      </template>

      <template v-else>
        <button
          type="button"
          class="radar-kpi-card radar-kpi-card--gold"
          :class="{ 'radar-kpi-card--active': activeTierFilter === '' }"
          @click="emit('quick-tier', '')"
        >
          <span class="radar-kpi-card__icon-box radar-kpi-card__icon-box--gold">
            <AnimalMenuIcon name="radar-bell-bag" :size="26" />
          </span>
          <div class="radar-kpi-card__body">
            <span class="radar-kpi-card__label">正式客户池</span>
            <strong class="radar-kpi-card__value">{{ kpis.total_companies.toLocaleString() }}</strong>
            <span class="radar-kpi-card__sub">
              可直拨 {{ kpis.contactable_count }} · 需关注 {{ kpis.attention_count }}
            </span>
          </div>
        </button>

        <button
          type="button"
          class="radar-kpi-card radar-kpi-card--leaf"
          :class="{ 'radar-kpi-card--active': activeTierFilter === 'A' }"
          @click="emit('quick-tier', activeTierFilter === 'A' ? '' : 'A')"
        >
          <span class="radar-kpi-card__icon-box radar-kpi-card__icon-box--leaf">
            <AnimalMenuIcon name="radar-leaf-badge" :size="26" />
          </span>
          <div class="radar-kpi-card__body">
            <span class="radar-kpi-card__label">A级 · 精准核实</span>
            <strong class="radar-kpi-card__value">{{ kpis.tier_a_count.toLocaleString() }}</strong>
            <span class="radar-kpi-card__sub">优先拨打 · 主体已双核</span>
          </div>
        </button>

        <button
          type="button"
          class="radar-kpi-card radar-kpi-card--amber"
          :class="{ 'radar-kpi-card--active': activeTierFilter === 'B' }"
          @click="emit('quick-tier', activeTierFilter === 'B' ? '' : 'B')"
        >
          <span class="radar-kpi-card__icon-box radar-kpi-card__icon-box--amber">
            <AnimalMenuIcon name="radar-loupe-card" :size="26" />
          </span>
          <div class="radar-kpi-card__body">
            <span class="radar-kpi-card__label">B级 · 待确认主体</span>
            <strong class="radar-kpi-card__value">{{ kpis.tier_b_count.toLocaleString() }}</strong>
            <span class="radar-kpi-card__sub">先确认名称与主营产品</span>
          </div>
        </button>

        <button
          type="button"
          class="radar-kpi-card radar-kpi-card--sky"
          :class="{ 'radar-kpi-card--active': activeTierFilter === 'C' }"
          @click="emit('quick-tier', activeTierFilter === 'C' ? '' : 'C')"
        >
          <span class="radar-kpi-card__icon-box radar-kpi-card__icon-box--sky">
            <AnimalMenuIcon name="radar-paper-plane" :size="26" />
          </span>
          <div class="radar-kpi-card__body">
            <span class="radar-kpi-card__label">C级拓展 / 旧库</span>
            <strong class="radar-kpi-card__value">
              {{ (kpis.tier_c_count + kpis.legacy_count).toLocaleString() }}
            </strong>
            <span class="radar-kpi-card__sub">
              C级 {{ kpis.tier_c_count }} · 旧库 {{ kpis.legacy_count }}
            </span>
          </div>
        </button>

        <div class="radar-kpi-card radar-kpi-card--teal radar-kpi-card--static">
          <span class="radar-kpi-card__icon-box radar-kpi-card__icon-box--teal">
            <AnimalMenuIcon name="radar-phone" :size="26" />
          </span>
          <div class="radar-kpi-card__body">
            <span class="radar-kpi-card__label">核实电话 / 邮箱</span>
            <strong class="radar-kpi-card__value">{{ kpis.total_phones.toLocaleString() }}</strong>
            <span class="radar-kpi-card__sub">
              含 V3.6 核实邮箱 {{ kpis.total_emails }} 个
            </span>
          </div>
        </div>

        <button
          type="button"
          class="radar-kpi-card radar-kpi-card--violet"
          :class="{ 'radar-kpi-card--active': activeMemberFilter === 'vip' }"
          @click="emit('quick-member', activeMemberFilter === 'vip' ? '' : 'vip')"
        >
          <span class="radar-kpi-card__icon-box radar-kpi-card__icon-box--violet">
            <AnimalMenuIcon name="radar-crown" :size="26" />
          </span>
          <div class="radar-kpi-card__body">
            <span class="radar-kpi-card__label">钻石 / 金牌会员</span>
            <strong class="radar-kpi-card__value">{{ kpis.vip_count.toLocaleString() }}</strong>
            <span class="radar-kpi-card__sub">
              钻石 {{ kpis.diamond_count }} · 金牌 {{ kpis.gold_count }} · 待核 {{ kpis.pending_vip_count }}
            </span>
          </div>
        </button>
      </template>
    </div>

    <!-- 单批交付预算摘要条（仅选定具体批次时展示） -->
    <div v-if="selectedBatch" class="radar-batch-digest">
      <div class="radar-batch-digest__head">
        <span class="radar-batch-digest__tag">单批交付摘要</span>
        <strong class="radar-batch-digest__title">{{ selectedBatch.title }}</strong>
        <span class="radar-batch-digest__origin">{{ selectedBatch.origin_source }}</span>
        <span v-if="selectedBatch.batch_created_at" class="radar-batch-digest__time">
          {{ selectedBatch.batch_created_at }}
        </span>
      </div>
      <div class="radar-batch-digest__metrics">
        <span class="radar-batch-pill">目标 {{ selectedBatch.target_count }} 家</span>
        <span class="radar-batch-pill">交付 {{ selectedBatch.delivered_count }} 家</span>
        <span class="radar-batch-pill">可直拨 {{ selectedBatch.contactable_count }} 家</span>
        <span v-if="selectedBatch.hold_count > 0" class="radar-batch-pill radar-batch-pill--warn">
          暂缓 {{ selectedBatch.hold_count }} 家
        </span>
        <span v-if="selectedBatch.shortfall_count > 0" class="radar-batch-pill radar-batch-pill--warn">
          缺口 {{ selectedBatch.shortfall_count }} 家
        </span>
        <span
          v-if="selectedBatch.budget_used !== null && selectedBatch.budget_limit !== null"
          class="radar-batch-pill radar-batch-pill--teal"
        >
          检索预算 {{ selectedBatch.budget_used }} / {{ selectedBatch.budget_limit }}
        </span>
      </div>
      <div v-if="selectedBatch.reasons?.length" class="radar-batch-digest__reasons">
        <span class="radar-batch-digest__reasons-label">调度依据：</span>
        <span>{{ selectedBatch.reasons.join("；") }}</span>
      </div>
    </div>

    <!-- 大宗品种分布：可点击筛选的动森胶囊贴纸 -->
    <div v-if="commodities.length" class="radar-commodity-rack">
      <div class="radar-commodity-rack__head">
        <span class="radar-commodity-rack__title">大宗品种分布</span>
        <span class="radar-commodity-rack__hint">点击任意品种贴纸即可瞬时筛选，再次点击取消</span>
      </div>
      <div class="radar-commodity-stickers" role="group" aria-label="按大宗品种快捷筛选">
        <button
          type="button"
          class="radar-commodity-sticker"
          :class="{ 'radar-commodity-sticker--active': activeCommodity === '' }"
          @click="emit('select-commodity', '')"
        >
          <span class="radar-commodity-sticker__name">全部品种</span>
          <span class="radar-commodity-sticker__count">{{ kpis.total_companies }}</span>
        </button>

        <button
          v-for="item in commodities"
          :key="item.commodity"
          type="button"
          class="radar-commodity-sticker"
          :class="{ 'radar-commodity-sticker--active': activeCommodity === item.commodity }"
          @click="
            emit('select-commodity', activeCommodity === item.commodity ? '' : item.commodity)
          "
        >
          <span v-if="item.sector" class="radar-commodity-sticker__sector">{{ item.sector }}</span>
          <span class="radar-commodity-sticker__name">{{ item.commodity }}</span>
          <span class="radar-commodity-sticker__count">{{ item.count }}</span>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import AnimalMenuIcon from "@/components/AnimalMenuIcon/index.vue";
import type { RadarBatchItem, RadarCommodityStat, RadarKpis } from "@/types/api/radar";

defineOptions({ name: "RadarKpiDeck" });

defineProps<{
  kpis: RadarKpis;
  commodities: RadarCommodityStat[];
  selectedBatch: RadarBatchItem | null;
  activeCommodity: string;
  activeTierFilter: string;
  activeMemberFilter: string;
  loading: boolean;
}>();

const emit = defineEmits<{
  "select-commodity": [commodity: string];
  "quick-tier": [tier: string];
  "quick-member": [member: string];
}>();
</script>

<style scoped lang="scss">
.radar-kpi-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.radar-kpi-deck {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 14px;
}

.radar-kpi-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 16px 14px;
  text-align: left;
  font-family: inherit;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 24px;
  box-shadow: 0 5px 0 0 var(--ai-btn-shadow);
  transition:
    transform 0.2s cubic-bezier(0.25, 1, 0.5, 1),
    box-shadow 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease;

  &:hover:not(.radar-kpi-card--static) {
    transform: translateY(-3px);
    box-shadow: 0 7px 0 0 var(--ai-btn-shadow);
    border-color: var(--ai-primary);
  }

  &:active:not(.radar-kpi-card--static) {
    transform: translateY(2px);
    box-shadow: 0 2px 0 0 var(--ai-btn-shadow);
  }
}

.radar-kpi-card--static {
  cursor: default;
}

.radar-kpi-card--active {
  border-color: var(--ai-primary);
  background: var(--radar-active-card-bg);
  box-shadow:
    0 5px 0 0 var(--ai-primary-active),
    0 0 0 3px rgba(25, 200, 185, 0.16);
}

.radar-kpi-card--loading {
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
  min-height: 98px;
  cursor: default;
}

.radar-kpi-card__skeleton-line {
  border-radius: 999px;
  background: var(--radar-surface-soft);
}

.radar-kpi-card__skeleton-line--sm {
  width: 52%;
  height: 12px;
}

.radar-kpi-card__skeleton-line--lg {
  width: 44%;
  height: 26px;
}

.radar-kpi-card__skeleton-line--md {
  width: 78%;
  height: 11px;
}

.radar-kpi-card__icon-box {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border: 2.5px solid var(--ai-outline);
  border-radius: 16px;
  box-shadow: 0 2px 0 0 rgba(121, 79, 39, 0.14);
}

.radar-kpi-card__icon-box--gold {
  background: #fff3c4;
}

.radar-kpi-card__icon-box--leaf {
  background: #e4f7d5;
}

.radar-kpi-card__icon-box--amber {
  background: #ffefd1;
}

.radar-kpi-card__icon-box--sky {
  background: #e0f2fc;
}

.radar-kpi-card__icon-box--teal {
  background: #dcf8f3;
}

.radar-kpi-card__icon-box--violet {
  background: #f2e8ff;
}

.radar-kpi-card__body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.radar-kpi-card__label {
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.radar-kpi-card__value {
  margin-top: 2px;
  font-family: Nunito, "M PLUS Rounded 1c", sans-serif;
  font-size: 26px;
  font-weight: 900;
  line-height: 1.1;
  color: var(--ai-text);
}

.radar-kpi-card__sub {
  margin-top: 4px;
  font-size: 11px;
  font-weight: 700;
  color: var(--ai-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 单批摘要条 */
.radar-batch-digest {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 18px;
  background: var(--radar-surface-soft);
  border: 2.5px dashed var(--ai-border);
  border-radius: 22px;
}

.radar-batch-digest__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
}

.radar-batch-digest__tag {
  padding: 3px 10px;
  font-size: 11px;
  font-weight: 900;
  color: #fff;
  background: var(--ai-primary-active);
  border: 1.5px solid var(--ai-outline);
  border-radius: 999px;
}

.radar-batch-digest__title {
  font-size: 15px;
  font-weight: 900;
  color: var(--ai-text);
}

.radar-batch-digest__origin,
.radar-batch-digest__time {
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.radar-batch-digest__metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.radar-batch-pill {
  padding: 4px 12px;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text);
  background: var(--radar-surface);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
}

.radar-batch-pill--warn {
  background: #fff3d6;
  border-color: #e2b857;
  color: #8b5a00;
}

.radar-batch-pill--teal {
  background: #dff8f3;
  border-color: #62cfc4;
  color: #0e7a70;
}

.radar-batch-digest__reasons {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ai-text-2);
  line-height: 1.55;
}

.radar-batch-digest__reasons-label {
  font-weight: 800;
  color: var(--ai-text);
}

/* 大宗品种贴纸靶场 */
.radar-commodity-rack {
  padding: 16px 20px;
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 24px;
  box-shadow: 0 5px 0 0 var(--ai-btn-shadow);
}

.radar-commodity-rack__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.radar-commodity-rack__title {
  font-size: 14px;
  font-weight: 900;
  color: var(--ai-text);
}

.radar-commodity-rack__hint {
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.radar-commodity-stickers {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.radar-commodity-sticker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 13px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--radar-chip-bg);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  box-shadow: 0 2px 0 0 var(--ai-btn-shadow);
  transition:
    transform 0.18s cubic-bezier(0.25, 1, 0.5, 1),
    border-color 0.18s ease,
    background 0.18s ease,
    box-shadow 0.18s ease,
    color 0.18s ease;

  &:hover {
    transform: translateY(-2px);
    border-color: var(--ai-primary);
    box-shadow: 0 4px 0 0 var(--ai-btn-shadow);
  }

  &:active {
    transform: translateY(1px);
    box-shadow: 0 1px 0 0 var(--ai-btn-shadow);
  }
}

.radar-commodity-sticker--active {
  background: #19c8b9;
  border-color: var(--ai-outline);
  color: #fffef6;
  transform: translateY(-2px);
  box-shadow: 0 4px 0 0 #118c81;

  .radar-commodity-sticker__sector {
    background: rgba(255, 255, 255, 0.22);
    color: #fffef6;
  }

  .radar-commodity-sticker__count {
    background: #fffef6;
    color: #0e7a70;
  }
}

.radar-commodity-sticker__sector {
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 900;
  color: var(--ai-text-2);
  background: rgba(121, 79, 39, 0.08);
  border-radius: 999px;
}

.radar-commodity-sticker__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 20px;
  padding: 0 6px;
  font-family: Nunito, sans-serif;
  font-size: 11px;
  font-weight: 900;
  color: var(--ai-text);
  background: rgba(121, 79, 39, 0.1);
  border-radius: 999px;
}

// 夜间模式适配
.radar-page--night .radar-kpi-card__icon-box--gold {
  background: #3d331d;
}

.radar-page--night .radar-kpi-card__icon-box--leaf {
  background: #233b28;
}

.radar-page--night .radar-kpi-card__icon-box--amber {
  background: #402f1b;
}

.radar-page--night .radar-kpi-card__icon-box--sky {
  background: #1c3554;
}

.radar-page--night .radar-kpi-card__icon-box--teal {
  background: #173b3e;
}

.radar-page--night .radar-kpi-card__icon-box--violet {
  background: #312752;
}

.radar-page--night .radar-batch-pill--warn {
  background: rgba(245, 195, 28, 0.16);
  border-color: rgba(245, 195, 28, 0.45);
  color: #fde68a;
}

.radar-page--night .radar-batch-pill--teal {
  background: rgba(25, 200, 185, 0.18);
  border-color: rgba(92, 225, 214, 0.45);
  color: #8bf3e9;
}

.radar-page--night .radar-commodity-sticker__sector,
.radar-page--night .radar-commodity-sticker__count {
  background: rgba(165, 180, 252, 0.16);
  color: #e2e8ff;
}

.radar-page--night .radar-commodity-sticker--active {
  background: #19c8b9;
  color: #0b2221;
  box-shadow: 0 4px 0 0 #0c6961;

  .radar-commodity-sticker__sector {
    background: rgba(11, 34, 33, 0.16);
    color: #0b2221;
  }

  .radar-commodity-sticker__count {
    background: #fffef6;
    color: #0b2221;
  }
}

@media (max-width: 1280px) {
  .radar-kpi-deck {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .radar-kpi-deck {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .radar-kpi-card {
    padding: 12px;
    border-radius: 20px;
  }

  .radar-kpi-card__icon-box {
    width: 40px;
    height: 40px;
    border-radius: 13px;
  }

  .radar-kpi-card__value {
    font-size: 22px;
  }
}
</style>
