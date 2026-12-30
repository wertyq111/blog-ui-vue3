<!-- 公开开发文档顶栏导航 -->
<template>
  <header class="docs-nav">
    <div class="docs-nav__inner">
      <div class="docs-nav__left">
        <button
          type="button"
          class="docs-nav__drawer-btn docs-nav__drawer-btn--sidebar"
          aria-label="打开文档目录"
          @click="emit('open-sidebar')"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M4 6h16M4 12h16M4 18h10" />
          </svg>
          <span>目录</span>
        </button>

        <router-link class="docs-nav__brand" to="/">
          <span class="docs-nav__brand-mark" aria-hidden="true">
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
          </span>
          <span class="docs-nav__brand-text">{{ brandName }}</span>
        </router-link>

        <nav class="docs-nav__links" aria-label="主导航">
          <router-link class="docs-nav__link" to="/">
            <span class="docs-nav__link-finger"></span>
            <span class="docs-nav__link-text">首页</span>
          </router-link>
          <router-link class="docs-nav__link docs-nav__link--active" to="/docs">
            <span class="docs-nav__link-finger"></span>
            <span class="docs-nav__link-text">开发文档</span>
          </router-link>
          <router-link class="docs-nav__link" to="/stats">
            <span class="docs-nav__link-finger"></span>
            <span class="docs-nav__link-text">数据统计</span>
          </router-link>
          <router-link class="docs-nav__link" to="/radar">
            <span class="docs-nav__link-finger"></span>
            <span class="docs-nav__link-text">获客雷达</span>
          </router-link>
        </nav>
      </div>

      <div class="docs-nav__spacer"></div>

      <div class="docs-nav__right">
        <button
          v-if="showTocTrigger"
          type="button"
          class="docs-nav__drawer-btn docs-nav__drawer-btn--toc"
          aria-label="打开本页大纲"
          @click="emit('open-toc')"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M8 6h12M8 12h12M8 18h8M4 6h.01M4 12h.01M4 18h.01" />
          </svg>
          <span>大纲</span>
        </button>

        <div class="docs-nav__clock" :title="'当前时段: ' + periodName">
          <span class="docs-nav__clock-icon">{{ periodIcon }}</span>
          <span class="docs-nav__clock-text">{{ clock }}</span>
        </div>

        <button
          type="button"
          class="docs-nav__daynight"
          :class="{ 'docs-nav__daynight--on': isNight }"
          :title="dayNightTitle"
          :aria-pressed="isNight"
          aria-label="昼夜切换"
          @click="emit('toggle-day-night')"
        >
          <span class="docs-nav__daynight-knob">
            <span class="docs-nav__daynight-glyph">
              <svg v-if="isNight" class="glyph-moon" viewBox="0 0 24 24" fill="currentColor">
                <path
                  d="M14 3.5C9.86 3.5 6.5 6.86 6.5 11c0 4.14 3.36 7.5 7.5 7.5 1.7 0 3.26-.57 4.53-1.53-3.23-.48-5.71-3.23-5.71-6.62 0-3.39 2.48-6.14 5.71-6.62C17.26 4.07 15.7 3.5 14 3.5z"
                />
                <path
                  d="M19 7c0-.9.7-1.6 1.6-1.6-.9 0-1.6-.7-1.6-1.6 0 .9-.7 1.6-1.6 1.6.9 0 1.6.7 1.6 1.6z"
                />
              </svg>
              <svg v-else class="glyph-sun" viewBox="0 0 24 24" fill="currentColor">
                <g class="sun-rays">
                  <circle cx="12" cy="2.5" r="1.5" />
                  <circle cx="12" cy="21.5" r="1.5" />
                  <circle cx="2.5" cy="12" r="1.5" />
                  <circle cx="21.5" cy="12" r="1.5" />
                  <circle cx="5.28" cy="5.28" r="1.5" />
                  <circle cx="18.72" cy="18.72" r="1.5" />
                  <circle cx="5.28" cy="18.72" r="1.5" />
                  <circle cx="18.72" cy="5.28" r="1.5" />
                </g>
                <circle cx="12" cy="12" r="5" />
              </svg>
            </span>
          </span>
        </button>

        <div class="docs-nav__mobile-links">
          <router-link class="docs-nav__mobile-stats" to="/stats" aria-label="数据统计">
            统计
          </router-link>
          <router-link class="docs-nav__mobile-stats" to="/radar" aria-label="获客雷达">
            雷达
          </router-link>
        </div>

        <router-link v-if="!loggedIn" class="docs-nav__cta" to="/login">
          <span class="docs-nav__cta-full">办理登岛 ✈️</span>
          <span class="docs-nav__cta-short">登录</span>
        </router-link>
        <router-link v-else class="docs-nav__cta" to="/dashboard">
          <span class="docs-nav__cta-full">进入工作台</span>
          <span class="docs-nav__cta-short">工作台</span>
        </router-link>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
defineOptions({ name: "DocsNav" });

defineProps<{
  brandName: string;
  loggedIn: boolean;
  periodName: string;
  periodIcon: string;
  clock: string;
  isNight: boolean;
  dayNightTitle: string;
  showTocTrigger: boolean;
}>();

const emit = defineEmits<{
  "toggle-day-night": [];
  "open-sidebar": [];
  "open-toc": [];
}>();
</script>

<style scoped lang="scss">
.docs-nav {
  position: sticky;
  top: 0;
  z-index: 30;
  height: 64px;
  background: rgba(253, 253, 245, 0.96);
  border-bottom: 2px solid var(--ai-border);
  box-shadow: 0 4px 16px rgba(121, 79, 39, 0.05);
  transition:
    background 0.3s ease,
    border-color 0.3s ease;
}

.docs-nav__inner {
  display: flex;
  align-items: center;
  max-width: 1440px;
  height: 100%;
  padding: 0 24px;
  margin: 0 auto;
  gap: 12px;
}

.docs-nav__left,
.docs-nav__right {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.docs-nav__spacer {
  flex: 1;
}

.docs-nav__brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 17px;
  font-weight: 900;
  color: var(--ai-text);
  text-decoration: none;
  white-space: nowrap;
  flex-shrink: 0;
}

.docs-nav__brand-mark {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  background: linear-gradient(135deg, var(--ai-primary) 0%, #82d5bb 100%);
  border: 2px solid var(--ai-outline);
  border-radius: 50% 45% 50% 48% / 48% 50% 45% 50%;
  box-shadow: 0 3px 0 0 var(--ai-outline);
  flex-shrink: 0;

  svg {
    width: 19px;
    height: 19px;
    color: #fff;
  }
}

.docs-nav__links {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: 14px;
}

.docs-nav__link {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 7px 18px;
  font-size: 14px;
  font-weight: 800;
  color: var(--ai-text-2);
  text-decoration: none;
  border: 1.5px solid transparent;
  border-radius: 999px;
  overflow: hidden;
  transition: all 0.2s cubic-bezier(0.25, 1, 0.5, 1);

  .docs-nav__link-finger {
    position: absolute;
    left: 8px;
    width: 14px;
    height: 14px;
    background: url("/src/assets/select-cursor.svg") no-repeat center;
    background-size: contain;
    opacity: 0;
    transform: translateX(-8px);
    transition: all 0.2s cubic-bezier(0.25, 1, 0.5, 1);
  }

  .docs-nav__link-text {
    transition: transform 0.2s cubic-bezier(0.25, 1, 0.5, 1);
  }

  &:hover {
    background: var(--docs-hover-bg);
    color: var(--ai-text);

    .docs-nav__link-finger {
      opacity: 1;
      transform: translateX(0);
    }

    .docs-nav__link-text {
      transform: translateX(8px);
    }
  }
}

.docs-nav__link--active {
  background: var(--docs-surface);
  color: var(--ai-text);
  border-color: var(--ai-border);
  box-shadow: 0 2px 6px rgba(61, 52, 40, 0.06);
}

.docs-nav__clock {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  background: var(--docs-chip-bg);
  border: 2px solid var(--ai-border);
  border-radius: 14px;
  white-space: nowrap;
}

.docs-nav__clock-icon {
  font-size: 14px;
}

.docs-nav__daynight {
  position: relative;
  flex-shrink: 0;
  width: 54px;
  height: 28px;
  padding: 0;
  background: var(--docs-switch-track);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.06);
  cursor: pointer;
  transition:
    background 0.3s ease,
    border-color 0.3s ease;

  &:focus-visible {
    outline: 2px solid var(--ai-primary);
    outline-offset: 2px;
  }
}

.docs-nav__daynight-knob {
  --docs-switch-x: 0px;

  position: absolute;
  top: 50%;
  left: 2px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  margin-top: -10px;
  background: var(--docs-switch-knob);
  border: 2px solid var(--ai-outline);
  border-radius: 50%;
  box-shadow: 0 2px 0 0 var(--ai-btn-shadow);
  transform: translateX(var(--docs-switch-x));
  transition:
    transform 0.3s cubic-bezier(0.23, 1, 0.32, 1),
    background 0.3s ease;
}

.docs-nav__daynight--on .docs-nav__daynight-knob {
  --docs-switch-x: 26px;
}

.docs-nav__daynight-glyph {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;

  svg {
    width: 13px;
    height: 13px;
    display: block;
  }

  .glyph-sun {
    color: #794f27;
  }

  .glyph-moon {
    color: #ffd85e;
  }
}

.docs-nav__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 900;
  line-height: 1;
  color: #fff;
  text-decoration: none;
  white-space: nowrap;
  background: linear-gradient(180deg, #84cf4f 0%, var(--ai-success) 100%);
  border: 2px solid var(--ai-outline);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 #5a9e1e;
  flex-shrink: 0;
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;

  &:hover {
    color: #fff;
    transform: translateY(-1px);
    box-shadow: 0 4px 0 0 #5a9e1e;
  }

  &:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 0 #5a9e1e;
  }
}

.docs-nav__cta-short {
  display: none;
}

.docs-nav__mobile-links {
  display: none;
  align-items: center;
  gap: 6px;
}

.docs-nav__mobile-stats {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 10px;
  font-size: 12px;
  font-weight: 800;
  line-height: 1;
  color: var(--ai-text);
  text-decoration: none;
  white-space: nowrap;
  background: var(--docs-chip-bg);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  flex-shrink: 0;
  transition:
    border-color 0.2s ease,
    color 0.2s ease,
    background 0.2s ease;

  &:hover {
    border-color: var(--ai-primary);
    color: var(--ai-primary-active);
  }
}

.docs-nav__drawer-btn {
  display: none;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  line-height: 1;
  color: var(--ai-text);
  background: var(--docs-chip-bg);
  border: 2px solid var(--ai-border);
  border-radius: 12px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition:
    border-color 0.2s ease,
    color 0.2s ease,
    background 0.2s ease;

  &:hover {
    border-color: var(--ai-primary);
    color: var(--ai-primary-active);
  }
}

// 夜间模式覆盖（直接命中祖先 .docs-page--night，禁用 :global()）
.docs-page--night .docs-nav {
  background: rgba(21, 30, 63, 0.96);
  border-bottom-color: var(--ai-border);
  box-shadow: 0 4px 18px rgba(4, 8, 22, 0.35);
}

.docs-page--night .docs-nav__link--active {
  background: #1c274c;
  border-color: var(--ai-border);
  color: #fffdec;
}

.docs-page--night .docs-nav__cta {
  box-shadow: 0 3px 0 0 #2d5a14;
}

@media (max-width: 1199px) {
  .docs-nav__drawer-btn--toc {
    display: inline-flex;
  }
}

@media (max-width: 900px) {
  .docs-nav__clock {
    display: none;
  }
}

@media (max-width: 767px) {
  .docs-nav__inner {
    padding: 0 12px;
    gap: 8px;
  }

  .docs-nav__left,
  .docs-nav__right {
    gap: 6px;
  }

  .docs-nav__links {
    display: none;
  }

  .docs-nav__drawer-btn--sidebar {
    display: inline-flex;
  }

  .docs-nav__mobile-links {
    display: inline-flex;
  }

  .docs-nav__cta {
    padding: 7px 12px;
    font-size: 12px;
  }

  .docs-nav__cta-full {
    display: none;
  }

  .docs-nav__cta-short {
    display: inline;
  }
}

@media (max-width: 480px) {
  .docs-nav__brand-text {
    display: none;
  }

  .docs-nav__drawer-btn {
    padding: 6px 9px;
    font-size: 12px;
  }
}
</style>
