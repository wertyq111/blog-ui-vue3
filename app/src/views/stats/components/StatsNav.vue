<!-- 公开数据统计顶栏导航 -->
<template>
  <header class="stats-nav">
    <div class="stats-nav__inner">
      <div class="stats-nav__left">
        <router-link class="stats-nav__brand" to="/">
          <span class="stats-nav__brand-mark" aria-hidden="true">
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
          <span class="stats-nav__brand-text">{{ brandName }}</span>
        </router-link>

        <nav class="stats-nav__links" aria-label="主导航">
          <router-link class="stats-nav__link" to="/">
            <span class="stats-nav__link-finger"></span>
            <span class="stats-nav__link-text">首页</span>
          </router-link>
          <router-link class="stats-nav__link" to="/docs">
            <span class="stats-nav__link-finger"></span>
            <span class="stats-nav__link-text">开发文档</span>
          </router-link>
          <router-link class="stats-nav__link stats-nav__link--active" to="/stats">
            <span class="stats-nav__link-finger"></span>
            <span class="stats-nav__link-text">数据统计</span>
          </router-link>
          <router-link class="stats-nav__link" to="/radar">
            <span class="stats-nav__link-finger"></span>
            <span class="stats-nav__link-text">获客雷达</span>
          </router-link>
        </nav>
      </div>

      <div class="stats-nav__spacer"></div>

      <div class="stats-nav__right">
        <div class="stats-nav__mobile-links">
          <router-link class="stats-nav__mobile-pill" to="/" aria-label="首页">首页</router-link>
          <router-link class="stats-nav__mobile-pill" to="/docs" aria-label="开发文档">
            文档
          </router-link>
          <router-link class="stats-nav__mobile-pill" to="/radar" aria-label="获客雷达">
            雷达
          </router-link>
        </div>

        <div class="stats-nav__clock" :title="'当前时段: ' + periodName">
          <span class="stats-nav__clock-icon">{{ periodIcon }}</span>
          <span class="stats-nav__clock-text">{{ clock }}</span>
        </div>

        <button
          type="button"
          class="stats-nav__daynight"
          :class="{ 'stats-nav__daynight--on': isNight }"
          :title="dayNightTitle"
          :aria-pressed="isNight"
          aria-label="昼夜切换"
          @click="emit('toggle-day-night')"
        >
          <span class="stats-nav__daynight-knob">
            <span class="stats-nav__daynight-glyph">
              <svg v-if="isNight" class="stats-glyph-moon" viewBox="0 0 24 24" fill="currentColor">
                <path
                  d="M14 3.5C9.86 3.5 6.5 6.86 6.5 11c0 4.14 3.36 7.5 7.5 7.5 1.7 0 3.26-.57 4.53-1.53-3.23-.48-5.71-3.23-5.71-6.62 0-3.39 2.48-6.14 5.71-6.62C17.26 4.07 15.7 3.5 14 3.5z"
                />
                <path
                  d="M19 7c0-.9.7-1.6 1.6-1.6-.9 0-1.6-.7-1.6-1.6 0 .9-.7 1.6-1.6 1.6.9 0 1.6.7 1.6 1.6z"
                />
              </svg>
              <svg v-else class="stats-glyph-sun" viewBox="0 0 24 24" fill="currentColor">
                <g>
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

        <router-link v-if="!loggedIn" class="stats-nav__cta" to="/login">
          <span class="stats-nav__cta-full">办理登岛 ✈️</span>
          <span class="stats-nav__cta-short">登录</span>
        </router-link>
        <router-link v-else class="stats-nav__cta" to="/dashboard">
          <span class="stats-nav__cta-full">进入工作台</span>
          <span class="stats-nav__cta-short">工作台</span>
        </router-link>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
defineOptions({ name: "StatsNav" });

defineProps<{
  brandName: string;
  loggedIn: boolean;
  periodName: string;
  periodIcon: string;
  clock: string;
  isNight: boolean;
  dayNightTitle: string;
}>();

const emit = defineEmits<{
  "toggle-day-night": [];
}>();
</script>

<style scoped lang="scss">
.stats-nav {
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

.stats-nav__inner {
  display: flex;
  align-items: center;
  max-width: 1320px;
  height: 100%;
  padding: 0 24px;
  margin: 0 auto;
  gap: 12px;
}

.stats-nav__left,
.stats-nav__right {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.stats-nav__spacer {
  flex: 1;
}

.stats-nav__brand {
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

.stats-nav__brand-mark {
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

.stats-nav__links {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: 14px;
}

.stats-nav__link {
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

  .stats-nav__link-finger {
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

  .stats-nav__link-text {
    transition: transform 0.2s cubic-bezier(0.25, 1, 0.5, 1);
  }

  &:hover {
    background: var(--stats-hover-bg);
    color: var(--ai-text);

    .stats-nav__link-finger {
      opacity: 1;
      transform: translateX(0);
    }

    .stats-nav__link-text {
      transform: translateX(8px);
    }
  }
}

.stats-nav__link--active {
  background: var(--stats-surface);
  color: var(--ai-text);
  border-color: var(--ai-border);
  box-shadow: 0 2px 6px rgba(61, 52, 40, 0.06);
}

.stats-nav__mobile-links {
  display: none;
  align-items: center;
  gap: 6px;
}

.stats-nav__mobile-pill {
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
  background: var(--stats-chip-bg);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  transition:
    border-color 0.2s ease,
    color 0.2s ease;

  &:hover {
    border-color: var(--ai-primary);
    color: var(--ai-primary-active);
  }
}

.stats-nav__clock {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  background: var(--stats-chip-bg);
  border: 2px solid var(--ai-border);
  border-radius: 14px;
  white-space: nowrap;
}

.stats-nav__clock-icon {
  font-size: 14px;
}

.stats-nav__daynight {
  position: relative;
  flex-shrink: 0;
  width: 54px;
  height: 28px;
  padding: 0;
  background: var(--stats-switch-track);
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

.stats-nav__daynight-knob {
  --stats-switch-x: 0px;

  position: absolute;
  top: 50%;
  left: 2px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  margin-top: -10px;
  background: var(--stats-switch-knob);
  border: 2px solid var(--ai-outline);
  border-radius: 50%;
  box-shadow: 0 2px 0 0 var(--ai-btn-shadow);
  transform: translateX(var(--stats-switch-x));
  transition:
    transform 0.3s cubic-bezier(0.23, 1, 0.32, 1),
    background 0.3s ease;
}

.stats-nav__daynight--on .stats-nav__daynight-knob {
  --stats-switch-x: 26px;
}

.stats-nav__daynight-glyph {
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

  .stats-glyph-sun {
    color: #794f27;
  }

  .stats-glyph-moon {
    color: #ffd85e;
  }
}

.stats-nav__cta {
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

.stats-nav__cta-short {
  display: none;
}

// 夜间模式覆盖（直接命中祖先 .stats-page--night，禁用 :global()）
.stats-page--night .stats-nav {
  background: rgba(21, 30, 63, 0.96);
  border-bottom-color: var(--ai-border);
  box-shadow: 0 4px 18px rgba(4, 8, 22, 0.35);
}

.stats-page--night .stats-nav__link--active {
  background: #1c274c;
  border-color: var(--ai-border);
  color: #fffdec;
}

.stats-page--night .stats-nav__cta {
  box-shadow: 0 3px 0 0 #2d5a14;
}

@media (max-width: 900px) {
  .stats-nav__clock {
    display: none;
  }
}

@media (max-width: 767px) {
  .stats-nav__inner {
    padding: 0 12px;
    gap: 8px;
  }

  .stats-nav__left,
  .stats-nav__right {
    gap: 6px;
  }

  .stats-nav__links {
    display: none;
  }

  .stats-nav__mobile-links {
    display: inline-flex;
  }

  .stats-nav__cta {
    padding: 7px 12px;
    font-size: 12px;
  }

  .stats-nav__cta-full {
    display: none;
  }

  .stats-nav__cta-short {
    display: inline;
  }
}

@media (max-width: 480px) {
  .stats-nav__brand-text {
    display: none;
  }
}
</style>
