<!-- 单批次待核实 / 待补查候选池折叠抽屉 -->
<template>
  <section id="radar-pending-drawer" class="radar-pending" aria-label="本批待核实候选池">
    <button
      type="button"
      class="radar-pending__header"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      <span
        class="radar-pending__toggle-orb"
        :class="{ 'radar-pending__toggle-orb--open': expanded }"
      >
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          stroke-width="2.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </span>
      <span class="radar-pending__title">岛主待核实 / 待补查候选池</span>
      <span class="radar-pending__count">{{ items.length }} 家待补查</span>
      <span class="radar-pending__hint">{{ contextLabel }} 暂未核出有效电话的店铺留档</span>
    </button>

    <div class="radar-pending__collapse" :class="{ 'radar-pending__collapse--open': expanded }">
      <div class="radar-pending__collapse-inner">
        <div class="radar-pending__table-wrap">
          <table class="radar-pending__table">
            <thead>
              <tr>
                <th>店铺编号</th>
                <th>店铺英文名 / 链接</th>
                <th>品种</th>
                <th>会员</th>
                <th>待核实原因</th>
                <th>复查 / 重试日期</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in items" :key="item.id || item.sub_id">
                <td class="radar-pending__subid">{{ item.sub_id }}</td>
                <td>
                  <a
                    v-if="item.shop_url"
                    class="radar-pending__link"
                    :href="item.shop_url"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {{ item.shop_en || item.shop_url }}
                  </a>
                  <span v-else>{{ item.shop_en || "—" }}</span>
                </td>
                <td>{{ item.commodity || "—" }}</td>
                <td>{{ item.member_level || "—" }}</td>
                <td class="radar-pending__reason">
                  <div>{{ item.reason || "待进一步核实国内联系方式" }}</div>
                  <div v-if="item.checked_urls?.length" class="radar-pending__checked-urls">
                    <a
                      v-for="(url, uIdx) in item.checked_urls.slice(0, 3)"
                      :key="url"
                      class="radar-pending__checked-link"
                      :href="url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      已核页面[{{ uIdx + 1 }}]
                    </a>
                  </div>
                </td>
                <td class="radar-pending__dates">
                  <div v-if="item.checked_date">核查：{{ item.checked_date }}</div>
                  <div v-if="item.retry_date">重试：{{ item.retry_date }}</div>
                  <div v-if="!item.checked_date && !item.retry_date">—</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { RadarPendingItem } from "@/types/api/radar";

defineOptions({ name: "RadarPendingDrawer" });

defineProps<{
  contextLabel: string;
  items: RadarPendingItem[];
}>();

const expanded = defineModel<boolean>("expanded", { default: false });
</script>

<style scoped lang="scss">
.radar-pending {
  background: var(--radar-surface);
  border: 3px dashed var(--ai-outline);
  border-radius: 24px;
  box-shadow: 0 5px 0 0 var(--ai-btn-shadow);
  overflow: hidden;
}

.radar-pending__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 12px;
  width: 100%;
  padding: 14px 20px;
  font-family: inherit;
  text-align: left;
  color: var(--ai-text);
  cursor: pointer;
  background: transparent;
  border: none;
  transition: background 0.2s ease;

  &:hover {
    background: var(--radar-hover-bg);
  }
}

.radar-pending__toggle-orb {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: #794f27;
  background: #f5c31c;
  border: 2px solid var(--ai-outline);
  border-radius: 50%;
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}

.radar-pending__toggle-orb--open {
  transform: rotate(180deg);
}

.radar-pending__title {
  font-size: 15px;
  font-weight: 900;
  color: var(--ai-text);
}

.radar-pending__count {
  padding: 3px 10px;
  font-size: 12px;
  font-weight: 900;
  color: #8b5a00;
  background: #fff2c2;
  border: 1.5px solid #e2b857;
  border-radius: 999px;
}

.radar-pending__hint {
  margin-left: auto;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.radar-pending__collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.radar-pending__collapse--open {
  grid-template-rows: 1fr;
}

.radar-pending__collapse-inner {
  overflow: hidden;
}

.radar-pending__table-wrap {
  max-height: 380px;
  overflow: auto;
  border-top: 2px dashed var(--ai-border);
}

.radar-pending__table {
  width: 100%;
  min-width: 720px;
  border-collapse: collapse;
  font-size: 13px;

  th {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: 10px 14px;
    font-size: 12px;
    font-weight: 900;
    text-align: left;
    color: var(--ai-text-2);
    background: var(--radar-surface-soft);
    border-bottom: 2px solid var(--ai-border);
    white-space: nowrap;
  }

  td {
    padding: 10px 14px;
    font-weight: 600;
    color: var(--ai-text);
    border-bottom: 1.5px dashed var(--ai-border);
    vertical-align: top;
  }
}

.radar-pending__subid {
  font-family: Nunito, sans-serif;
  font-weight: 900;
  color: var(--ai-text-2);
  white-space: nowrap;
}

.radar-pending__link {
  font-weight: 800;
  color: var(--radar-accent-teal);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
}

.radar-pending__reason {
  max-width: 360px;
  line-height: 1.5;
  color: var(--ai-text-2);
}

.radar-pending__checked-urls {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 5px;
}

.radar-pending__checked-link {
  font-size: 11.5px;
  font-weight: 800;
  color: var(--radar-accent-teal);
  text-decoration: underline;
}

.radar-pending__dates {
  font-size: 12px;
  color: var(--ai-text-2);
  white-space: nowrap;
}

.radar-page--night .radar-pending__count {
  background: rgba(245, 195, 28, 0.2);
  border-color: rgba(245, 195, 28, 0.45);
  color: #fde68a;
}

@media (max-width: 720px) {
  .radar-pending__hint {
    margin-left: 0;
    width: 100%;
  }
}
</style>
