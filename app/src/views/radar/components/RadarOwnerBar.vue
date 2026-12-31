<!-- 岛主专属运营管理条：仅已登录岛主可见，保留单批次切换、预算与调度依据查阅能力 -->
<template>
  <section class="radar-owner-bar" aria-label="岛主运营批次控制台">
    <div class="radar-owner-bar__head">
      <div class="radar-owner-bar__title-group">
        <span class="radar-owner-bar__badge">岛主管理视角</span>
        <span class="radar-owner-bar__note">
          {{
            selectedBatchKey === "ALL"
              ? "当前跟随上方日期 / 全部视图；也可切至单批次核查运行预算、调度依据与待核候选"
              : "已切至单批次运营明细，点击清除可回到按日新增 / 全部视图"
          }}
        </span>
      </div>

      <div class="radar-owner-bar__controls">
        <div class="radar-owner-bar__select">
          <AnimalSelect
            :model-value="selectedBatchKey"
            :options="batchOptions"
            placeholder="跟随日期 / 全部视图"
            @update:model-value="emit('select-batch', $event || 'ALL')"
          />
        </div>

        <button
          v-if="selectedBatchKey !== 'ALL'"
          type="button"
          class="radar-owner-bar__clear"
          @click="emit('select-batch', 'ALL')"
        >
          返回日期视图
        </button>
      </div>
    </div>

    <!-- 单批次运行摘要（检索预算、目标/交付/缺口、调度依据） -->
    <div v-if="activeBatch" class="radar-owner-digest">
      <div class="radar-owner-digest__top">
        <strong class="radar-owner-digest__title">{{ activeBatch.title }}</strong>
        <span class="radar-owner-digest__origin">{{ activeBatch.origin_source }}</span>
        <span v-if="activeBatch.formal_date" class="radar-owner-digest__time">
          入库日：{{ activeBatch.formal_date }}
        </span>
        <span v-if="activeBatch.batch_created_at" class="radar-owner-digest__time">
          批次时间：{{ activeBatch.batch_created_at }}
        </span>
      </div>

      <div class="radar-owner-digest__metrics">
        <span class="radar-owner-pill">目标 {{ activeBatch.target_count }} 家</span>
        <span class="radar-owner-pill">交付 {{ activeBatch.delivered_count }} 家</span>
        <span class="radar-owner-pill">可直拨 {{ activeBatch.contactable_count }} 家</span>
        <span v-if="activeBatch.hold_count > 0" class="radar-owner-pill radar-owner-pill--warn">
          暂缓 {{ activeBatch.hold_count }} 家
        </span>
        <span v-if="activeBatch.shortfall_count > 0" class="radar-owner-pill radar-owner-pill--warn">
          缺口 {{ activeBatch.shortfall_count }} 家
        </span>
        <span
          v-if="activeBatch.budget_used !== null && activeBatch.budget_limit !== null"
          class="radar-owner-pill radar-owner-pill--teal"
        >
          检索预算 {{ activeBatch.budget_used }} / {{ activeBatch.budget_limit }}
        </span>
      </div>

      <div v-if="activeBatch.reasons?.length" class="radar-owner-digest__reasons">
        <span class="radar-owner-digest__reasons-label">调度依据：</span>
        <span>{{ activeBatch.reasons.join("；") }}</span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import AnimalSelect from "@/components/AnimalSelect/index.vue";
import type { RadarBatchItem } from "@/types/api/radar";
import type { RadarSelectOption } from "../utils";

defineOptions({ name: "RadarOwnerBar" });

const props = defineProps<{
  batches: RadarBatchItem[];
  selectedBatchKey: string;
  activeBatch: RadarBatchItem | null;
}>();

const emit = defineEmits<{
  "select-batch": [batchKey: string];
}>();

const batchOptions = computed<RadarSelectOption[]>(() => [
  { key: "ALL", label: "跟随按日新增 / 全部视图（不限单批）" },
  ...props.batches.map((batch) => {
    const count = batch.company_count ?? batch.delivered_count;
    return {
      key: batch.batch_key,
      label: `${batch.title}（${count}家）`,
    };
  }),
]);
</script>

<style scoped lang="scss">
.radar-owner-bar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 18px;
  background: var(--radar-surface);
  border: 2.5px dashed var(--ai-border);
  border-radius: 22px;
  box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
}

.radar-owner-bar__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
}

.radar-owner-bar__title-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  min-width: 0;
}

.radar-owner-bar__badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  font-size: 11.5px;
  font-weight: 900;
  color: #7c5800;
  background: #fff2c2;
  border: 1.5px solid #e7ca70;
  border-radius: 999px;
}

.radar-owner-bar__note {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.radar-owner-bar__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.radar-owner-bar__select {
  width: 320px;
  max-width: 100%;

  :deep(.asel__trigger) {
    min-height: 38px;
    border: 2px solid var(--ai-border);
    border-radius: 14px;
    background: var(--radar-input-bg);
    box-shadow: 0 2px 0 0 var(--ai-btn-shadow);
  }
}

.radar-owner-bar__clear {
  min-height: 36px;
  padding: 5px 12px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 800;
  color: #08796d;
  background: var(--radar-active-bg);
  border: 1.5px solid #19c8b9;
  border-radius: 999px;
  cursor: pointer;
}

.radar-owner-digest {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 12px;
  border-top: 1.5px dashed var(--ai-border);
}

.radar-owner-digest__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.radar-owner-digest__title {
  font-size: 14px;
  font-weight: 900;
  color: var(--ai-text);
}

.radar-owner-digest__origin,
.radar-owner-digest__time {
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.radar-owner-digest__metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.radar-owner-pill {
  padding: 3px 10px;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text);
  background: var(--radar-surface-soft);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
}

.radar-owner-pill--warn {
  color: #9e4b16;
  background: #ffefd6;
  border-color: #f0be7a;
}

.radar-owner-pill--teal {
  color: #08796d;
  background: var(--radar-active-bg);
  border-color: #79d8cc;
}

.radar-owner-digest__reasons {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.55;
  color: var(--ai-text-2);
}

.radar-owner-digest__reasons-label {
  font-weight: 900;
  color: var(--ai-text);
}

.radar-page--night .radar-owner-bar__badge {
  color: #ffe394;
  background: #47391c;
  border-color: #7a6128;
}

.radar-page--night .radar-owner-bar__select {
  :deep(.asel__trigger) {
    background: #1c284b;
    border-color: #364572;
  }

  :deep(.asel__value) {
    color: #fffdec;
  }

  :deep(.asel__placeholder) {
    color: #8b99c4;
  }
}

.radar-page--night .radar-owner-bar__clear,
.radar-page--night .radar-owner-pill--teal {
  color: #66e0c2;
}

@media (max-width: 640px) {
  .radar-owner-bar__select {
    width: 100%;
  }
}
</style>
