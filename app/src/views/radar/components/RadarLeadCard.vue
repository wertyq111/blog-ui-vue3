<!-- 单家企业全动森卡通道具作战卡（1:1 保留截图全部信息 + V3.6 核实邮箱 + V3.7 用料反推） -->
<template>
  <article
    :id="`radar-lead-card-${company.id}`"
    class="radar-lead-card"
    :class="[
      `radar-lead-card--tier-${company.match_tier}`,
      { 'radar-lead-card--highlight': highlighted },
    ]"
  >
    <!-- 定位跳转顶部弹出动森胶囊徽标 -->
    <div
      v-if="highlighted"
      :key="`radar-locate-pill-${highlightTick}`"
      class="radar-locate-pill"
      role="status"
      aria-live="polite"
    >
      <span class="radar-locate-pill__pin" aria-hidden="true">📍</span>
      <span>已定位到此企业</span>
    </div>

    <!-- 定位高亮卡面柔光脉冲层 -->
    <span
      v-if="highlighted"
      :key="`radar-locate-flash-${highlightTick}`"
      class="radar-lead-card__locate-flash"
      aria-hidden="true"
    ></span>

    <!-- 左侧加粗圆角等级色带 -->
    <span class="radar-lead-card__stripe" aria-hidden="true"></span>

    <div class="radar-lead-card__inner">
      <!-- 1. 顶部标签贴纸组 + 右上角原木编号挂牌 -->
      <header class="radar-lead-card__top">
        <div class="radar-lead-card__badges">
          <span
            class="radar-sticker radar-sticker--tier"
            :class="`radar-sticker--tier-${company.match_tier}`"
          >
            {{ company.tier_label || getTierShortLabel(company.match_tier) }}
          </span>

          <span class="radar-sticker" :class="memberBadgeClass">
            会员：{{ company.member_display || company.member_level || "未知" }}
          </span>

          <span v-if="company.hold_for_contact" class="radar-sticker radar-sticker--hold">
            暂缓外呼
          </span>

          <span class="radar-sticker radar-sticker--commodity">
            <template v-if="company.sector">{{ company.sector }} · </template>
            {{ company.commodity }}
            <template v-if="company.roles_label">（{{ company.roles_label }}）</template>
          </span>

          <span v-if="company.recommend_product" class="radar-sticker radar-sticker--product">
            主推：{{ company.recommend_product }}
          </span>

          <span v-if="company.chain_label" class="radar-sticker radar-sticker--chain">
            用料：{{ company.chain_label }}
          </span>
        </div>

        <div class="radar-lead-card__wood-tag">
          <span>{{ cardCode }}</span>
          <template v-if="loggedIn && company.review_method">
            <span class="radar-lead-card__wood-dot">·</span>
            <span>{{ company.review_method }}</span>
          </template>
        </div>
      </header>

      <!-- 2. 企业中英文名、原线索店铺与地址 -->
      <div class="radar-lead-card__identity">
        <h3 class="radar-lead-card__name">{{ company.company_name }}</h3>
        <div v-if="secondaryCompanyName" class="radar-lead-card__alt-name">
          {{ secondaryCompanyName }}
        </div>
        <div v-if="company.origin_shop_en || company.address" class="radar-lead-card__origin">
          <span v-if="company.origin_shop_en">原线索店铺：{{ company.origin_shop_en }}</span>
          <span v-if="company.origin_shop_en && company.address" class="radar-lead-card__sep">
            ·
          </span>
          <span v-if="company.address">地区：{{ company.address }}</span>
        </div>
      </div>

      <!-- 3. 集团关联防撞单提醒条（暖黄大头针便签） -->
      <div v-if="company.group_siblings?.length" class="radar-warn-banner" role="note">
        <span class="radar-warn-banner__icon">
          <AnimalMenuIcon name="radar-shield-warn" :size="22" />
        </span>
        <p class="radar-warn-banner__text">
          <strong>集团关联防撞单提醒：</strong>
          同时收录
          <strong>{{ company.group_siblings.join("、") }}</strong>
          ，分配电销时请归口同一人跟进。
        </p>
      </div>

      <!-- 4. V3.7 用料反推证据标签（material_relations） -->
      <div v-if="company.material_relations?.length" class="radar-relations">
        <span class="radar-relations__label">用料反推</span>
        <div class="radar-relations__list">
          <span
            v-for="(rel, rIdx) in company.material_relations"
            :key="`${rel.evidence_grade || ''}-${rel.product_cn || ''}-${rel.material || ''}-${rIdx}`"
            class="radar-relation-pill"
          >
            <strong v-if="rel.evidence_grade" class="radar-relation-pill__grade">
              {{ rel.evidence_grade }}
            </strong>
            <span>{{ rel.product_cn || "产品" }}</span>
            <span class="radar-relation-pill__arrow">→</span>
            <span>{{ rel.material || "原料" }}</span>
            <span v-if="rel.supply_mode" class="radar-relation-pill__mode">
              （{{ rel.supply_mode }}）
            </span>
          </span>
        </div>
      </div>

      <!-- 5. 产品依据 & 跟进建议（双列虚线内框手账格） -->
      <div
        v-if="company.matched_product || company.follow_advice"
        class="radar-journal-grid"
      >
        <div class="radar-journal-cell">
          <span class="radar-journal-cell__label">产品依据</span>
          <p class="radar-journal-cell__text">{{ company.matched_product || "—" }}</p>
        </div>
        <div class="radar-journal-cell">
          <span class="radar-journal-cell__label">跟进建议</span>
          <p class="radar-journal-cell__text">{{ company.follow_advice || "—" }}</p>
        </div>
      </div>

      <!-- 6. 已核实电话 + V3.6 核实业务邮箱口袋区 -->
      <div v-if="company.phones?.length || company.emails?.length" class="radar-contacts-stack">
        <div
          v-for="(phone, pIdx) in company.phones"
          :key="`phone-${phone.number}-${pIdx}`"
          class="radar-contact-item"
        >
          <div class="radar-contact-item__row">
            <span class="radar-contact-item__kind">
              <AnimalMenuIcon name="radar-phone" :size="18" />
              <span>{{ formatPhoneKind(phone) }}</span>
            </span>

            <strong class="radar-contact-item__value">{{ phone.number }}</strong>

            <button
              type="button"
              class="radar-mini-copy-btn"
              :class="{ 'radar-mini-copy-btn--copied': copiedKey === `phone-${pIdx}` }"
              @click="handleCopy(phone.number, `phone-${pIdx}`)"
            >
              {{ copiedKey === `phone-${pIdx}` ? "已复制 ✨" : "复制号码" }}
            </button>

            <span v-if="phone.proof_keys?.length" class="radar-contact-item__proof">
              核实依据：{{ phone.proof_keys.join("、") }}
            </span>

            <a
              v-if="phone.url"
              class="radar-contact-item__source"
              :href="phone.url"
              target="_blank"
              rel="noopener noreferrer"
            >
              查看电话出处 →
            </a>
          </div>

          <div v-if="phone.snippet" class="radar-contact-item__snippet">
            原文片段：{{ phone.snippet }}
          </div>
        </div>

        <div
          v-for="(mail, mIdx) in company.emails"
          :key="`mail-${mail.email}-${mIdx}`"
          class="radar-contact-item radar-contact-item--mail"
        >
          <div class="radar-contact-item__row">
            <span class="radar-contact-item__kind radar-contact-item__kind--mail">
              <AnimalMenuIcon name="radar-mail" :size="18" />
              <span>{{ mail.usage ? `核实邮箱 · ${mail.usage}` : "核实业务邮箱" }}</span>
            </span>

            <strong class="radar-contact-item__value">{{ mail.email }}</strong>

            <button
              type="button"
              class="radar-mini-copy-btn"
              :class="{ 'radar-mini-copy-btn--copied': copiedKey === `mail-${mIdx}` }"
              @click="handleCopy(mail.email, `mail-${mIdx}`)"
            >
              {{ copiedKey === `mail-${mIdx}` ? "已复制 ✨" : "复制邮箱" }}
            </button>

            <span v-if="mail.attribution" class="radar-contact-item__proof">
              归属依据：{{ mail.attribution }}
            </span>

            <a
              v-if="mail.url"
              class="radar-contact-item__source"
              :href="mail.url"
              target="_blank"
              rel="noopener noreferrer"
            >
              查看邮箱出处 →
            </a>
          </div>

          <div v-if="mail.snippet" class="radar-contact-item__snippet">
            原文片段：{{ mail.snippet }}
          </div>
        </div>
      </div>

      <!-- 7. 底部溯源证据外链 + 混合协同外呼跟进选择器 -->
      <footer class="radar-lead-card__footer">
        <div class="radar-lead-card__trace">
          <span class="radar-lead-card__trace-label">溯源证据：</span>
          <template v-if="company.evidence_links?.length">
            <a
              v-for="(link, lIdx) in company.evidence_links"
              :key="`ev-${lIdx}-${link.url}`"
              class="radar-trace-link"
              :href="link.url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ link.label }}
            </a>
          </template>
          <span v-else class="radar-trace-empty">暂无外链</span>

          <span class="radar-lead-card__trace-sep">·</span>
          <span class="radar-lead-card__trace-id">
            {{ company.first_formal_date ? `入库日 ${company.first_formal_date}` : "历史收录" }}
          </span>

          <span class="radar-lead-card__trace-sep">·</span>
          <span class="radar-lead-card__trace-id">
            编号 {{ company.sub_id || company.lead_key }}
          </span>

          <template v-if="loggedIn && displayBatches.length">
            <span class="radar-lead-card__trace-sep">·</span>
            <span
              v-for="batchKey in displayBatches"
              :key="batchKey"
              class="radar-trace-batch"
            >
              {{ batchKey }}
            </span>
          </template>
        </div>

        <div class="radar-lead-card__status-ctrl">
          <span class="radar-lead-card__status-label">外呼跟进：</span>

          <span
            v-if="statusSaving"
            class="radar-sync-tag radar-sync-tag--saving"
          >
            ☁️ 同步中...
          </span>
          <span
            v-else-if="loggedIn"
            class="radar-sync-tag radar-sync-tag--synced"
            title="已登录岛主账号，外呼状态修改将实时保存至服务端数据库"
          >
            ☁️ 已同步
          </span>
          <span
            v-else-if="isLocalOverride"
            class="radar-sync-tag radar-sync-tag--local"
            title="未登录状态下修改仅保存在本机浏览器 localStorage"
          >
            📌 本机标记
          </span>

          <div
            class="radar-status-select"
            :class="`radar-status-select--${effectiveStatus}`"
          >
            <AnimalSelect
              :model-value="effectiveStatus"
              :options="RADAR_CALL_STATUS_OPTIONS"
              :disabled="statusSaving"
              placeholder="外呼状态"
              @update:model-value="handleStatusSelect"
            />
          </div>
        </div>
      </footer>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import AnimalMenuIcon from "@/components/AnimalMenuIcon/index.vue";
import AnimalSelect from "@/components/AnimalSelect/index.vue";
import { message } from "@/utils/feedback";
import type { RadarCallStatus, RadarCompanyItem, RadarPhoneItem } from "@/types/api/radar";
import {
  copyPlainText,
  getTierShortLabel,
  RADAR_CALL_STATUS_OPTIONS,
} from "../utils";

defineOptions({ name: "RadarLeadCard" });

const props = defineProps<{
  company: RadarCompanyItem;
  cardCode: string;
  effectiveStatus: RadarCallStatus;
  loggedIn: boolean;
  isLocalOverride: boolean;
  statusSaving: boolean;
  highlighted: boolean;
  highlightTick?: number;
}>();

const emit = defineEmits<{
  "change-status": [company: RadarCompanyItem, status: RadarCallStatus];
}>();

const copiedKey = ref<string>("");
let copyTimer: ReturnType<typeof setTimeout> | null = null;

const secondaryCompanyName = computed<string>(() => {
  const main = (props.company.company_name || "").trim();
  const cn = (props.company.cn_name || "").trim();
  const en = (props.company.en_name || "").trim();
  if (cn && cn !== main) return cn;
  if (en && en !== main && en !== (props.company.origin_shop_en || "").trim()) return en;
  return "";
});

const displayBatches = computed<string[]>(() =>
  (props.company.batch_keys ?? []).filter((key): key is string => Boolean(key))
);

const memberBadgeClass = computed<string>(() => {
  const display = props.company.member_display || props.company.member_level || "";
  if (props.company.member_filter_tag === "pending_vip" || display.includes("待核")) {
    return "radar-sticker--member-pending";
  }
  if (display.includes("钻石")) {
    return "radar-sticker--member-diamond";
  }
  if (display.includes("金牌")) {
    return "radar-sticker--member-gold";
  }
  return "radar-sticker--member-normal";
});

function formatPhoneKind(phone: RadarPhoneItem): string {
  const parts = [phone.kind_label, phone.usage].filter(Boolean);
  return parts.length ? parts.join(" · ") : phone.is_mobile ? "手机号" : "企业电话";
}

async function handleCopy(text: string, key: string): Promise<void> {
  if (!text) return;
  const ok = await copyPlainText(text);
  if (!ok) {
    message.warning("复制失败，请手动选中复制");
    return;
  }
  copiedKey.value = key;
  if (copyTimer) clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copiedKey.value = "";
  }, 1800);
}

function handleStatusSelect(value: string): void {
  if (
    value === "new" ||
    value === "connected" ||
    value === "recheck" ||
    value === "invalid"
  ) {
    if (value !== props.effectiveStatus) {
      emit("change-status", props.company, value);
    }
  }
}

onBeforeUnmount(() => {
  if (copyTimer) clearTimeout(copyTimer);
});
</script>

<style scoped lang="scss">
.radar-lead-card {
  position: relative;
  display: flex;
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 28px;
  box-shadow: 0 6px 0 0 var(--ai-btn-shadow);
  overflow: visible;
  scroll-margin-top: 96px;
  transition:
    transform 0.22s cubic-bezier(0.25, 1, 0.5, 1),
    box-shadow 0.22s ease,
    border-color 0.22s ease;

  // 极柔和斜纹手工底纸质感
  &::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background-image: repeating-linear-gradient(
      45deg,
      rgba(121, 79, 39, 0.014) 0px,
      rgba(121, 79, 39, 0.014) 4px,
      transparent 4px,
      transparent 10px
    );
    pointer-events: none;
    z-index: 0;
  }

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 0 0 var(--ai-btn-shadow);
  }
}

.radar-lead-card--highlight {
  z-index: 4;
  border-color: #ffcc00;
  box-shadow:
    0 8px 0 0 #11a89b,
    0 0 0 5px #ffcc00,
    0 0 0 12px rgba(25, 200, 185, 0.34),
    0 18px 36px rgba(255, 204, 0, 0.28);
  animation: radar-card-locate-day 2.6s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.radar-lead-card__locate-flash {
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  pointer-events: none;
  background: linear-gradient(
    135deg,
    rgba(255, 204, 0, 0.24) 0%,
    rgba(25, 200, 185, 0.16) 55%,
    rgba(255, 204, 0, 0.2) 100%
  );
  animation: radar-card-flash 2.6s ease-out forwards;
}

.radar-locate-pill {
  position: absolute;
  top: -18px;
  left: 50%;
  z-index: 6;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 16px;
  font-size: 13px;
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: 0.03em;
  color: #543d2b;
  white-space: nowrap;
  pointer-events: none;
  background: linear-gradient(180deg, #ffe566 0%, #ffcc00 100%);
  border: 3px solid #543d2b;
  border-radius: 999px;
  box-shadow:
    0 4px 0 0 #d49b00,
    0 8px 20px rgba(255, 204, 0, 0.42);
  transform: translate(-50%, 0);
  animation: radar-locate-pill-pop 2.6s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.radar-locate-pill__pin {
  display: inline-block;
  font-size: 14px;
  line-height: 1;
}

@keyframes radar-card-locate-day {
  0% {
    transform: translateY(0) scale(1);
    border-color: #ffcc00;
    box-shadow:
      0 6px 0 0 #11a89b,
      0 0 0 4px #ffcc00,
      0 0 0 8px rgba(25, 200, 185, 0.28);
  }
  12% {
    transform: translateY(-9px) scale(1.016);
    border-color: #ffcc00;
    box-shadow:
      0 14px 0 0 #11a89b,
      0 0 0 6px #ffcc00,
      0 0 0 15px rgba(25, 200, 185, 0.42),
      0 22px 42px rgba(255, 204, 0, 0.36);
  }
  24% {
    transform: translateY(1px) scale(0.998);
    border-color: #19c8b9;
    box-shadow:
      0 6px 0 0 #11a89b,
      0 0 0 5px #19c8b9,
      0 0 0 11px rgba(255, 204, 0, 0.32);
  }
  36% {
    transform: translateY(-6px) scale(1.011);
    border-color: #ffcc00;
    box-shadow:
      0 12px 0 0 #11a89b,
      0 0 0 6px #ffcc00,
      0 0 0 14px rgba(25, 200, 185, 0.38),
      0 18px 36px rgba(255, 204, 0, 0.32);
  }
  50% {
    transform: translateY(0) scale(1.003);
    border-color: #ffcc00;
    box-shadow:
      0 8px 0 0 #11a89b,
      0 0 0 5px #ffcc00,
      0 0 0 11px rgba(25, 200, 185, 0.28);
  }
  78% {
    transform: translateY(0) scale(1);
    border-color: #19c8b9;
    box-shadow:
      0 7px 0 0 #11a89b,
      0 0 0 4px rgba(255, 204, 0, 0.85),
      0 0 0 9px rgba(25, 200, 185, 0.22);
  }
  100% {
    transform: translateY(0) scale(1);
    border-color: var(--ai-outline);
    box-shadow: 0 6px 0 0 var(--ai-btn-shadow);
  }
}

@keyframes radar-card-locate-night {
  0% {
    transform: translateY(0) scale(1);
    border-color: #ffd84d;
    box-shadow:
      0 6px 0 0 #0f6e68,
      0 0 0 4px #ffd84d,
      0 0 0 9px rgba(92, 225, 214, 0.34);
  }
  12% {
    transform: translateY(-9px) scale(1.016);
    border-color: #ffd84d;
    box-shadow:
      0 14px 0 0 #0f6e68,
      0 0 0 6px #ffd84d,
      0 0 0 16px rgba(92, 225, 214, 0.48),
      0 0 44px rgba(255, 216, 77, 0.45);
  }
  24% {
    transform: translateY(1px) scale(0.998);
    border-color: #5ce1d6;
    box-shadow:
      0 6px 0 0 #0f6e68,
      0 0 0 5px #5ce1d6,
      0 0 0 12px rgba(255, 216, 77, 0.36);
  }
  36% {
    transform: translateY(-6px) scale(1.011);
    border-color: #ffd84d;
    box-shadow:
      0 12px 0 0 #0f6e68,
      0 0 0 6px #ffd84d,
      0 0 0 15px rgba(92, 225, 214, 0.42),
      0 0 38px rgba(255, 216, 77, 0.38);
  }
  50% {
    transform: translateY(0) scale(1.003);
    border-color: #ffd84d;
    box-shadow:
      0 8px 0 0 #0f6e68,
      0 0 0 5px #ffd84d,
      0 0 0 12px rgba(92, 225, 214, 0.3);
  }
  78% {
    transform: translateY(0) scale(1);
    border-color: #5ce1d6;
    box-shadow:
      0 7px 0 0 #0f6e68,
      0 0 0 4px rgba(255, 216, 77, 0.85),
      0 0 0 10px rgba(92, 225, 214, 0.24);
  }
  100% {
    transform: translateY(0) scale(1);
    border-color: var(--ai-outline);
    box-shadow: 0 6px 0 0 var(--ai-btn-shadow);
  }
}

@keyframes radar-card-flash {
  0% {
    opacity: 0;
  }
  14% {
    opacity: 1;
  }
  30% {
    opacity: 0.45;
  }
  44% {
    opacity: 0.88;
  }
  75% {
    opacity: 0.35;
  }
  100% {
    opacity: 0;
  }
}

@keyframes radar-locate-pill-pop {
  0% {
    opacity: 0;
    transform: translate(-50%, 10px) scale(0.72);
  }
  12% {
    opacity: 1;
    transform: translate(-50%, -6px) scale(1.08);
  }
  22% {
    opacity: 1;
    transform: translate(-50%, 0) scale(0.98);
  }
  32% {
    opacity: 1;
    transform: translate(-50%, -3px) scale(1.03);
  }
  42% {
    opacity: 1;
    transform: translate(-50%, 0) scale(1);
  }
  80% {
    opacity: 1;
    transform: translate(-50%, 0) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -8px) scale(0.92);
  }
}

/* 左侧等级加粗圆角色带 */
.radar-lead-card__stripe {
  flex-shrink: 0;
  width: 10px;
  margin: 12px 0 12px 10px;
  border-radius: 999px;
  z-index: 1;
}

.radar-lead-card--tier-A .radar-lead-card__stripe {
  background: #6fba2c;
}

.radar-lead-card--tier-B .radar-lead-card__stripe {
  background: #f5c31c;
}

.radar-lead-card--tier-C .radar-lead-card__stripe {
  background: #4ea5d9;
}

.radar-lead-card--tier-legacy .radar-lead-card__stripe {
  background: #a9744f;
}

.radar-lead-card__inner {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 22px 18px 16px;
}

/* 1. 顶部标签组 + 右上角编号木牌 */
.radar-lead-card__top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px 14px;
}

.radar-lead-card__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
}

.radar-sticker {
  display: inline-flex;
  align-items: center;
  padding: 4px 11px;
  font-size: 12px;
  font-weight: 900;
  line-height: 1.25;
  border-radius: 999px;
  border: 2px solid var(--ai-border);
  background: var(--radar-chip-bg);
  color: var(--ai-text);
  white-space: nowrap;
}

.radar-sticker--tier {
  border-color: var(--ai-outline);
}

.radar-sticker--tier-A {
  background: #e1f6d1;
  color: #2c7420;
}

.radar-sticker--tier-B {
  background: #fff1bf;
  color: #8a5600;
}

.radar-sticker--tier-C {
  background: #dff1fc;
  color: #195f8f;
}

.radar-sticker--tier-legacy {
  background: #f0e1d0;
  color: #6b4623;
}

.radar-sticker--member-diamond {
  background: #dff1f8;
  border-color: #7cc0df;
  color: #185e8c;
}

.radar-sticker--member-gold {
  background: #fff3c4;
  border-color: #e6bd56;
  color: #8f5c00;
}

.radar-sticker--member-pending {
  background: #fff4d8;
  border: 2px dashed #e29b2d;
  color: #8c5200;
}

.radar-sticker--member-normal {
  background: var(--radar-surface-soft);
  border-color: var(--ai-border);
  color: var(--ai-text-2);
}

.radar-sticker--hold {
  background: #ffe6e5;
  border: 2px dashed #e05a5a;
  color: #b42318;
}

.radar-sticker--commodity {
  background: var(--radar-surface-soft);
  border-color: var(--ai-border);
  color: var(--ai-text);
}

.radar-sticker--product {
  background: #e6f9f6;
  border-color: #76d4ca;
  color: #0d7a70;
}

.radar-sticker--chain {
  background: #f4efe3;
  border-color: #d6c8ad;
  color: #6f573a;
}

.radar-lead-card__wood-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 12px;
  font-family: Nunito, "M PLUS Rounded 1c", sans-serif;
  font-size: 12px;
  font-weight: 900;
  color: #6e451e;
  background: linear-gradient(180deg, #f3dec0 0%, #e7c99f 100%);
  border: 2px solid var(--ai-outline);
  border-radius: 12px;
  box-shadow: 0 2px 0 0 rgba(121, 79, 39, 0.22);
  white-space: nowrap;
  flex-shrink: 0;
}

.radar-lead-card__wood-dot {
  opacity: 0.65;
}

/* 2. 企业名称与地址 */
.radar-lead-card__identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.radar-lead-card__name {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  line-height: 1.3;
  color: var(--ai-text);
  word-break: break-word;
}

.radar-lead-card__alt-name {
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.radar-lead-card__origin {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--ai-text-2);
  word-break: break-word;
}

.radar-lead-card__sep {
  margin: 0 6px;
  opacity: 0.6;
}

/* 3. 集团关联防撞单提醒条 */
.radar-warn-banner {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 14px;
  background: #fff8dc;
  border: 2px solid #e6ba4a;
  border-radius: 16px;
  box-shadow: 0 3px 0 0 rgba(219, 169, 14, 0.22);
}

.radar-warn-banner__icon {
  flex-shrink: 0;
  display: inline-flex;
  margin-top: 1px;
}

.radar-warn-banner__text {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.55;
  color: #7c4b00;

  strong {
    font-weight: 900;
    color: #5c3400;
  }
}

/* 4. V3.7 用料反推标签 */
.radar-relations {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.radar-relations__label {
  font-size: 12px;
  font-weight: 900;
  color: var(--radar-accent-teal);
  flex-shrink: 0;
}

.radar-relations__list {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.radar-relation-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 11px;
  font-size: 12px;
  font-weight: 800;
  color: #0e6f66;
  background: #dff8f3;
  border: 1.5px solid #67cfc4;
  border-radius: 999px;
}

.radar-relation-pill__grade {
  padding: 1px 6px;
  font-family: Nunito, sans-serif;
  font-size: 11px;
  font-weight: 900;
  color: #fff;
  background: #11a89b;
  border-radius: 999px;
}

.radar-relation-pill__arrow {
  font-weight: 900;
  color: #11a89b;
}

.radar-relation-pill__mode {
  font-weight: 700;
  opacity: 0.85;
}

/* 5. 产品依据 & 跟进建议 双列虚线内框手账格 */
.radar-journal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.radar-journal-cell {
  padding: 12px 15px;
  background: var(--radar-surface-soft);
  border: 2px dashed var(--ai-border);
  border-radius: 18px;
}

.radar-journal-cell__label {
  display: inline-block;
  margin-bottom: 4px;
  font-size: 12px;
  font-weight: 900;
  color: var(--ai-text);
}

.radar-journal-cell__text {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.6;
  color: var(--ai-text-2);
  word-break: break-word;
}

/* 6. 核实电话与 V3.6 核实邮箱口袋区 */
.radar-contacts-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.radar-contact-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 15px;
  background: var(--radar-pocket-bg);
  border: 2px solid var(--ai-border);
  border-radius: 18px;
  box-shadow: 0 2px 0 0 rgba(121, 79, 39, 0.08);
}

.radar-contact-item--mail {
  background: var(--radar-mail-pocket-bg);
  border-color: #b7d7ec;
}

.radar-contact-item__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
}

.radar-contact-item__kind {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  font-size: 12px;
  font-weight: 900;
  color: #5c4328;
  background: #f5ebd6;
  border: 1.5px solid #d9c7a6;
  border-radius: 999px;
}

.radar-contact-item__kind--mail {
  color: #185e8c;
  background: #e1f1fb;
  border-color: #93c9e8;
}

.radar-contact-item__value {
  font-family: Nunito, "M PLUS Rounded 1c", sans-serif;
  font-size: 16px;
  font-weight: 900;
  letter-spacing: 0.02em;
  color: var(--ai-text);
  user-select: text;
  word-break: break-all;
}

.radar-mini-copy-btn {
  padding: 4px 11px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.2;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-outline);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
  transition:
    transform 0.14s ease,
    box-shadow 0.14s ease,
    border-color 0.15s ease,
    background 0.15s ease;

  &:hover {
    border-color: var(--ai-primary);
    color: var(--ai-primary-active);
    transform: translateY(-1px);
    box-shadow: 0 4px 0 0 var(--ai-btn-shadow);
  }

  &:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 0 var(--ai-btn-shadow);
  }
}

.radar-mini-copy-btn--copied {
  color: #2f7d24;
  background: #e2f6d3;
  border-color: #6fba2c;
  box-shadow: 0 2px 0 0 #5a9e1e;
}

.radar-contact-item__proof {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.radar-contact-item__source {
  margin-left: auto;
  font-size: 12.5px;
  font-weight: 900;
  color: var(--radar-accent-teal);
  text-decoration: none;
  white-space: nowrap;

  &:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
}

.radar-contact-item__snippet {
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.55;
  color: var(--ai-text-2);
  background: var(--radar-snippet-bg);
  border-radius: 12px;
  word-break: break-word;
  user-select: text;
}

/* 7. 底部溯源证据 + 外呼跟进选择器 */
.radar-lead-card__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  padding-top: 12px;
  border-top: 2px dashed var(--ai-border);
}

.radar-lead-card__trace {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.radar-lead-card__trace-label {
  font-weight: 800;
  color: var(--ai-text-2);
}

.radar-trace-link {
  font-weight: 900;
  color: var(--radar-accent-teal);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
}

.radar-trace-empty {
  color: var(--ai-text-3);
}

.radar-lead-card__trace-sep {
  opacity: 0.55;
}

.radar-lead-card__trace-id {
  font-family: Nunito, sans-serif;
  font-weight: 800;
  color: var(--ai-text-2);
}

.radar-trace-batch {
  padding: 2px 8px;
  font-family: Nunito, sans-serif;
  font-size: 11px;
  font-weight: 800;
  color: var(--ai-text-2);
  background: var(--radar-surface-soft);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
}

.radar-lead-card__status-ctrl {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.radar-lead-card__status-label {
  font-size: 12.5px;
  font-weight: 900;
  color: var(--ai-text-2);
  white-space: nowrap;
}

.radar-sync-tag {
  padding: 3px 9px;
  font-size: 11px;
  font-weight: 900;
  border-radius: 999px;
  white-space: nowrap;
}

.radar-sync-tag--synced {
  color: #2f7d24;
  background: #e4f7d5;
  border: 1.5px solid #8bd06e;
}

.radar-sync-tag--saving {
  color: #185e8c;
  background: #dff1fc;
  border: 1.5px solid #7cc0df;
}

.radar-sync-tag--local {
  color: #8b5a00;
  background: #fff2c2;
  border: 1.5px solid #e2b857;
}

.radar-status-select {
  width: 172px;

  :deep(.asel__trigger) {
    min-height: 36px;
    padding: 4px 10px;
    border: 2px solid var(--ai-outline);
    border-radius: 14px;
    background: var(--ai-btn-face);
    box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
  }
}

.radar-status-select--connected {
  :deep(.asel__trigger) {
    background: #ebfae0;
    border-color: #6fba2c;
  }

  :deep(.asel__value) {
    color: #2c7420;
  }
}

.radar-status-select--recheck {
  :deep(.asel__trigger) {
    background: #fff6d4;
    border-color: #e2b03b;
  }

  :deep(.asel__value) {
    color: #8b5a00;
  }
}

.radar-status-select--invalid {
  :deep(.asel__trigger) {
    background: #ffeceb;
    border-color: #e05a5a;
  }

  :deep(.asel__value) {
    color: #b42318;
  }
}

// 夜间模式覆盖（直接写 .radar-page--night .radar-*，禁用 :global()）
.radar-page--night .radar-sticker--tier-A {
  background: rgba(111, 186, 44, 0.24);
  color: #b7f59c;
}

.radar-page--night .radar-sticker--tier-B {
  background: rgba(245, 195, 28, 0.24);
  color: #fde68a;
}

.radar-page--night .radar-sticker--tier-C {
  background: rgba(78, 165, 217, 0.24);
  color: #bae6fd;
}

.radar-page--night .radar-sticker--tier-legacy {
  background: rgba(169, 116, 79, 0.3);
  color: #f3cca6;
}

.radar-page--night .radar-sticker--member-diamond {
  background: rgba(78, 165, 217, 0.22);
  border-color: rgba(124, 192, 223, 0.5);
  color: #bae6fd;
}

.radar-page--night .radar-sticker--member-gold {
  background: rgba(245, 195, 28, 0.2);
  border-color: rgba(230, 189, 86, 0.5);
  color: #fde68a;
}

.radar-page--night .radar-sticker--member-pending {
  background: rgba(245, 195, 28, 0.16);
  border-color: rgba(245, 195, 28, 0.6);
  color: #fde68a;
}

.radar-page--night .radar-sticker--hold {
  background: rgba(240, 68, 56, 0.2);
  border-color: rgba(252, 115, 109, 0.65);
  color: #fecaca;
}

.radar-page--night .radar-sticker--product {
  background: rgba(25, 200, 185, 0.2);
  border-color: rgba(92, 225, 214, 0.45);
  color: #8bf3e9;
}

.radar-page--night .radar-sticker--chain {
  background: #233056;
  border-color: #3a4a78;
  color: #d0d8f5;
}

.radar-page--night .radar-lead-card__wood-tag {
  background: linear-gradient(180deg, #62462e 0%, #4b3320 100%);
  color: #ffefd2;
  border-color: #0f1731;
}

.radar-page--night .radar-warn-banner {
  background: rgba(245, 195, 28, 0.14);
  border-color: rgba(245, 195, 28, 0.5);
}

.radar-page--night .radar-warn-banner__text {
  color: #fde68a;

  strong {
    color: #fff6cf;
  }
}

.radar-page--night .radar-relation-pill {
  background: rgba(25, 200, 185, 0.16);
  border-color: rgba(92, 225, 214, 0.45);
  color: #8bf3e9;
}

.radar-page--night .radar-contact-item--mail {
  border-color: rgba(124, 192, 223, 0.42);
}

.radar-page--night .radar-contact-item__kind {
  background: #27355d;
  border-color: #3c4d7e;
  color: #f3e9d2;
}

.radar-page--night .radar-contact-item__kind--mail {
  background: rgba(78, 165, 217, 0.22);
  border-color: rgba(124, 192, 223, 0.48);
  color: #bae6fd;
}

.radar-page--night .radar-sync-tag--synced {
  background: rgba(111, 186, 44, 0.22);
  border-color: rgba(143, 227, 109, 0.45);
  color: #b7f59c;
}

.radar-page--night .radar-sync-tag--local {
  background: rgba(245, 195, 28, 0.22);
  border-color: rgba(245, 195, 28, 0.45);
  color: #fde68a;
}

.radar-page--night .radar-status-select {
  :deep(.asel__trigger) {
    background: #223058;
    border-color: #3a4c80;
  }

  :deep(.asel__value) {
    color: #fffdec;
  }

  :deep(.asel__arrow) {
    color: #a9b3d8;
  }
}

.radar-page--night .radar-status-select--connected {
  :deep(.asel__trigger) {
    background: rgba(111, 186, 44, 0.22);
    border-color: #6fba2c;
  }

  :deep(.asel__value) {
    color: #c4f7ad;
  }
}

.radar-page--night .radar-status-select--recheck {
  :deep(.asel__trigger) {
    background: rgba(245, 195, 28, 0.2);
    border-color: #e2b03b;
  }

  :deep(.asel__value) {
    color: #fde68a;
  }
}

.radar-page--night .radar-status-select--invalid {
  :deep(.asel__trigger) {
    background: rgba(240, 68, 56, 0.22);
    border-color: #e05a5a;
  }

  :deep(.asel__value) {
    color: #fecaca;
  }
}

.radar-page--night .radar-lead-card--highlight {
  border-color: #ffd84d;
  box-shadow:
    0 8px 0 0 #0f6e68,
    0 0 0 5px #ffd84d,
    0 0 0 12px rgba(92, 225, 214, 0.36),
    0 0 36px rgba(255, 216, 77, 0.36);
  animation: radar-card-locate-night 2.6s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.radar-page--night .radar-lead-card__locate-flash {
  background: linear-gradient(
    135deg,
    rgba(255, 216, 77, 0.22) 0%,
    rgba(92, 225, 214, 0.18) 55%,
    rgba(255, 216, 77, 0.2) 100%
  );
}

.radar-page--night .radar-locate-pill {
  color: #1b1608;
  background: linear-gradient(180deg, #ffeb80 0%, #ffd84d 100%);
  border-color: #0f1731;
  box-shadow:
    0 4px 0 0 #b88400,
    0 0 22px rgba(92, 225, 214, 0.58);
}

@media (prefers-reduced-motion: reduce) {
  .radar-lead-card--highlight {
    animation: none;
    transform: none;
  }

  .radar-lead-card__locate-flash {
    animation: none;
    opacity: 0.55;
  }

  .radar-locate-pill {
    animation: none;
    opacity: 1;
    transform: translate(-50%, 0);
  }
}

@media (max-width: 900px) {
  .radar-journal-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .radar-lead-card {
    border-radius: 22px;
  }

  .radar-lead-card__stripe {
    width: 7px;
    margin: 10px 0 10px 7px;
  }

  .radar-lead-card__inner {
    padding: 14px 14px 14px 11px;
    gap: 12px;
  }

  .radar-lead-card__name {
    font-size: 17px;
  }

  .radar-contact-item__source {
    margin-left: 0;
  }

  .radar-status-select {
    width: 100%;
  }

  .radar-lead-card__status-ctrl {
    width: 100%;
  }
}
</style>
