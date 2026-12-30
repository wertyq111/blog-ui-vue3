<!-- 已核验企业快速总览表（动森风手风琴抽屉，点击企业名平滑滚至对应道具卡） -->
<template>
  <section id="radar-roster" class="radar-roster" aria-label="已核验企业快速总览表">
    <button
      type="button"
      class="radar-roster__header"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      <span class="radar-roster__toggle-orb" :class="{ 'radar-roster__toggle-orb--open': expanded }">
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
      <span class="radar-roster__title">已核验企业快速总览表</span>
      <span class="radar-roster__count">当前筛选 {{ companies.length }} 家</span>
      <span class="radar-roster__hint">点击企业名直接跳转至对应作战卡</span>
    </button>

    <div class="radar-roster__collapse" :class="{ 'radar-roster__collapse--open': expanded }">
      <div class="radar-roster__collapse-inner">
        <div v-if="!companies.length" class="radar-roster__empty">
          当前筛选条件下暂无匹配企业
        </div>
        <div v-else class="radar-roster__table-wrap">
          <table class="radar-roster__table">
            <thead>
              <tr>
                <th>编号</th>
                <th>企业名称</th>
                <th>匹配等级</th>
                <th>会员</th>
                <th>品种 / 角色</th>
                <th>联系渠道</th>
                <th>主推产品</th>
                <th>外呼状态</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, idx) in companies" :key="item.id">
                <td class="radar-roster__code">{{ formatCardCode(item, idx) }}</td>
                <td>
                  <button
                    type="button"
                    class="radar-roster__jump-btn"
                    @click="emit('jump', item.id, idx)"
                  >
                    {{ item.company_name }}
                  </button>
                  <span v-if="item.hold_for_contact" class="radar-roster__mini-warn">暂缓</span>
                  <span v-if="item.group_siblings?.length" class="radar-roster__mini-group">
                    关联防撞
                  </span>
                </td>
                <td>
                  <span class="radar-roster__tier" :class="'radar-roster__tier--' + item.match_tier">
                    {{ getTierShortLabel(item.match_tier) }}
                  </span>
                </td>
                <td>{{ item.member_display || item.member_level }}</td>
                <td>
                  {{ item.commodity }}
                  <span v-if="item.roles_label" class="radar-roster__role">
                    · {{ item.roles_label }}
                  </span>
                </td>
                <td>
                  <span class="radar-roster__channel">{{ item.phones?.length || 0 }} 电</span>
                  <span v-if="item.emails?.length" class="radar-roster__channel radar-roster__channel--mail">
                    {{ item.emails.length }} 邮
                  </span>
                </td>
                <td>{{ item.recommend_product }}</td>
                <td>
                  <span
                    class="radar-roster__status"
                    :class="'radar-roster__status--' + resolveStatus(item)"
                  >
                    {{ getCallStatusLabel(resolveStatus(item)) }}
                  </span>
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
import type { RadarCallStatus, RadarCompanyItem } from "@/types/api/radar";
import { formatCardCode, getCallStatusLabel, getTierShortLabel } from "../utils";

defineOptions({ name: "RadarRosterDrawer" });

defineProps<{
  companies: RadarCompanyItem[];
  resolveStatus: (company: RadarCompanyItem) => RadarCallStatus;
}>();

const emit = defineEmits<{
  jump: [companyId: number, indexInFiltered: number];
}>();

const expanded = defineModel<boolean>("expanded", { default: false });
</script>

<style scoped lang="scss">
.radar-roster {
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 24px;
  box-shadow: 0 5px 0 0 var(--ai-btn-shadow);
  overflow: hidden;
  scroll-margin-top: 84px;
}

.radar-roster__header {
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

.radar-roster__toggle-orb {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: #fff;
  background: #19c8b9;
  border: 2px solid var(--ai-outline);
  border-radius: 50%;
  box-shadow: 0 2px 0 0 rgba(17, 168, 155, 0.35);
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}

.radar-roster__toggle-orb--open {
  transform: rotate(180deg);
}

.radar-roster__title {
  font-size: 15px;
  font-weight: 900;
  color: var(--ai-text);
}

.radar-roster__count {
  padding: 3px 10px;
  font-size: 12px;
  font-weight: 900;
  color: var(--radar-accent-teal);
  background: var(--radar-active-bg);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
}

.radar-roster__hint {
  margin-left: auto;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.radar-roster__collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.radar-roster__collapse--open {
  grid-template-rows: 1fr;
}

.radar-roster__collapse-inner {
  overflow: hidden;
}

.radar-roster__empty {
  padding: 20px;
  font-size: 13px;
  font-weight: 700;
  color: var(--ai-text-2);
  text-align: center;
  border-top: 2px dashed var(--ai-border);
}

.radar-roster__table-wrap {
  max-height: 400px;
  overflow: auto;
  border-top: 2px dashed var(--ai-border);
}

.radar-roster__table {
  width: 100%;
  min-width: 780px;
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
    font-weight: 700;
    color: var(--ai-text);
    border-bottom: 1.5px dashed var(--ai-border);
    vertical-align: middle;
  }

  tbody tr:hover {
    background: var(--radar-hover-bg);
  }
}

.radar-roster__code {
  font-family: Nunito, sans-serif;
  font-weight: 900;
  color: var(--ai-text-2);
  white-space: nowrap;
}

.radar-roster__jump-btn {
  padding: 0;
  font-family: inherit;
  font-size: 13px;
  font-weight: 900;
  text-align: left;
  color: var(--radar-accent-teal);
  cursor: pointer;
  background: transparent;
  border: none;
  text-decoration: underline;
  text-underline-offset: 3px;

  &:hover {
    color: var(--ai-primary-active);
  }
}

.radar-roster__mini-warn,
.radar-roster__mini-group {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 7px;
  font-size: 10px;
  font-weight: 900;
  border-radius: 999px;
}

.radar-roster__mini-warn {
  color: #b42318;
  background: #fee4e2;
  border: 1px dashed #f04438;
}

.radar-roster__mini-group {
  color: #8b5a00;
  background: #fff3c4;
  border: 1px solid #e2b857;
}

.radar-roster__tier {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  font-size: 11px;
  font-weight: 900;
  border-radius: 999px;
  border: 1.5px solid var(--ai-outline);
}

.radar-roster__tier--A {
  background: #e2f6d3;
  color: #2f7d24;
}

.radar-roster__tier--B {
  background: #fff2c2;
  color: #8b5a00;
}

.radar-roster__tier--C {
  background: #dff1fc;
  color: #1d6496;
}

.radar-roster__tier--legacy {
  background: #f2e4d5;
  color: #6f4a28;
}

.radar-roster__role {
  font-weight: 600;
  color: var(--ai-text-2);
}

.radar-roster__channel {
  display: inline-block;
  padding: 2px 8px;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--ai-text);
  background: var(--radar-chip-bg);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
  white-space: nowrap;
}

.radar-roster__channel--mail {
  margin-left: 4px;
  color: #1d6496;
  background: #e6f4fc;
  border-color: #93c9e8;
}

.radar-roster__status {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  font-size: 11.5px;
  font-weight: 900;
  border-radius: 999px;
  white-space: nowrap;
}

.radar-roster__status--new {
  color: var(--ai-text-2);
  background: var(--radar-surface-soft);
  border: 1.5px solid var(--ai-border);
}

.radar-roster__status--connected {
  color: #2f7d24;
  background: #e2f6d3;
  border: 1.5px solid #8bd06e;
}

.radar-roster__status--recheck {
  color: #8b5a00;
  background: #fff2c2;
  border: 1.5px solid #e2b857;
}

.radar-roster__status--invalid {
  color: #b42318;
  background: #fee4e2;
  border: 1.5px solid #f08982;
}

// 夜间模式适配
.radar-page--night .radar-roster__tier--A {
  background: rgba(111, 186, 44, 0.22);
  color: #b7f59c;
}

.radar-page--night .radar-roster__tier--B {
  background: rgba(245, 195, 28, 0.22);
  color: #fde68a;
}

.radar-page--night .radar-roster__tier--C {
  background: rgba(78, 165, 217, 0.24);
  color: #bae6fd;
}

.radar-page--night .radar-roster__tier--legacy {
  background: rgba(169, 116, 79, 0.28);
  color: #f2cfa8;
}

.radar-page--night .radar-roster__channel--mail {
  background: rgba(78, 165, 217, 0.2);
  border-color: rgba(147, 197, 253, 0.45);
  color: #bae6fd;
}

.radar-page--night .radar-roster__status--connected {
  background: rgba(111, 186, 44, 0.22);
  border-color: rgba(143, 227, 109, 0.45);
  color: #b7f59c;
}

.radar-page--night .radar-roster__status--recheck {
  background: rgba(245, 195, 28, 0.22);
  border-color: rgba(245, 195, 28, 0.45);
  color: #fde68a;
}

.radar-page--night .radar-roster__status--invalid {
  background: rgba(240, 68, 56, 0.22);
  border-color: rgba(252, 115, 109, 0.45);
  color: #fecaca;
}

@media (max-width: 720px) {
  .radar-roster__hint {
    margin-left: 0;
    width: 100%;
  }
}
</style>
