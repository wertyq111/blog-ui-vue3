<!-- 公开获客雷达中心顶栏导航 -->
<template>
  <header class="radar-nav">
    <div class="radar-nav__inner">
      <div class="radar-nav__left">
        <router-link class="radar-nav__brand" to="/">
          <span class="radar-nav__brand-mark" aria-hidden="true">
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
          <span class="radar-nav__brand-text">{{ brandName }}</span>
        </router-link>

        <nav class="radar-nav__links" aria-label="主导航">
          <router-link class="radar-nav__link" to="/">
            <span class="radar-nav__link-finger"></span>
            <span class="radar-nav__link-text">首页</span>
          </router-link>
          <router-link class="radar-nav__link" to="/docs">
            <span class="radar-nav__link-finger"></span>
            <span class="radar-nav__link-text">开发文档</span>
          </router-link>
          <router-link class="radar-nav__link" to="/stats">
            <span class="radar-nav__link-finger"></span>
            <span class="radar-nav__link-text">数据统计</span>
          </router-link>
          <router-link class="radar-nav__link radar-nav__link--active" to="/radar">
            <span class="radar-nav__link-finger"></span>
            <span class="radar-nav__link-text">获客雷达</span>
          </router-link>
        </nav>
      </div>

      <div class="radar-nav__spacer"></div>

      <div class="radar-nav__right">
        <div class="radar-nav__mobile-links">
          <router-link class="radar-nav__mobile-pill" to="/" aria-label="首页">首页</router-link>
          <router-link class="radar-nav__mobile-pill" to="/docs" aria-label="开发文档">
            文档
          </router-link>
          <router-link class="radar-nav__mobile-pill" to="/stats" aria-label="数据统计">
            统计
          </router-link>
        </div>

        <div class="radar-nav__clock" :title="'当前时段: ' + periodName">
          <span class="radar-nav__clock-icon">{{ periodIcon }}</span>
          <span class="radar-nav__clock-text">{{ clock }}</span>
        </div>

        <button
          type="button"
          class="radar-nav__daynight"
          :class="{ 'radar-nav__daynight--on': isNight }"
          :title="dayNightTitle"
          :aria-pressed="isNight"
          aria-label="昼夜切换"
          @click="emit('toggle-day-night')"
        >
          <span class="radar-nav__daynight-knob">
            <span class="radar-nav__daynight-glyph">
              <svg v-if="isNight" class="radar-glyph-moon" viewBox="0 0 24 24" fill="currentColor">
                <path
                  d="M14 3.5C9.86 3.5 6.5 6.86 6.5 11c0 4.14 3.36 7.5 7.5 7.5 1.7 0 3.26-.57 4.53-1.53-3.23-.48-5.71-3.23-5.71-6.62 0-3.39 2.48-6.14 5.71-6.62C17.26 4.07 15.7 3.5 14 3.5z"
                />
                <path
                  d="M19 7c0-.9.7-1.6 1.6-1.6-.9 0-1.6-.7-1.6-1.6 0 .9-.7 1.6-1.6 1.6.9 0 1.6.7 1.6 1.6z"
                />
              </svg>
              <svg v-else class="radar-glyph-sun" viewBox="0 0 24 24" fill="currentColor">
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

        <router-link v-if="!loggedIn" class="radar-nav__cta" to="/login">
          <span class="radar-nav__cta-full">办理登岛 ✈️</span>
          <span class="radar-nav__cta-short">登录</span>
        </router-link>
        <router-link v-else class="radar-nav__cta" to="/dashboard">
          <span class="radar-nav__cta-full">进入工作台</span>
          <span class="radar-nav__cta-short">工作台</span>
        </router-link>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
defineOptions({ name: "RadarNav" });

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
.radar-nav {
  position: sticky;
  top: 0;
  z-index: 30;
  height: 64px;
  background: rgba(253, 253, 245, 0.97);
  border-bottom: 3px solid var(--ai-outline);
  box-shadow: 0 4px 0 0 rgba(121, 79, 39, 0.08);
  transition:
    background 0.3s ease,
    border-color 0.3s ease;
}

.radar-nav__inner {
  display: flex;
  align-items: center;
  max-width: 1360px;
  height: 100%;
  padding: 0 24px;
  margin: 0 auto;
  gap: 12px;
}

.radar-nav__left,
.radar-nav__right {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.radar-nav__spacer {
  flex: 1;
}

.radar-nav__brand {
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

.radar-nav__brand-mark {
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

.radar-nav__links {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: 14px;
}

.radar-nav__link {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 7px 18px;
  font-size: 14px;
  font-weight: 800;
  color: var(--ai-text-2);
  text-decoration: none;
  border: 2px solid transparent;
  border-radius: 999px;
  overflow: hidden;
  transition: all 0.2s cubic-bezier(0.25, 1, 0.5, 1);

  .radar-nav__link-finger {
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

  .radar-nav__link-text {
    transition: transform 0.2s cubic-bezier(0.25, 1, 0.5, 1);
  }

  &:hover {
    background: var(--radar-hover-bg);
    color: var(--ai-text);

    .radar-nav__link-finger {
      opacity: 1;
      transform: translateX(0);
    }

    .radar-nav__link-text {
      transform: translateX(8px);
    }
  }
}

.radar-nav__link--active {
  background: var(--radar-surface);
  color: var(--ai-text);
  border-color: var(--ai-outline);
  box-shadow: 0 2px 0 0 var(--ai-btn-shadow);
}

.radar-nav__mobile-links {
  display: none;
  align-items: center;
  gap: 6px;
}

.radar-nav__mobile-pill {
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
  background: var(--radar-chip-bg);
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

.radar-nav__clock {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  background: var(--radar-chip-bg);
  border: 2px solid var(--ai-border);
  border-radius: 14px;
  white-space: nowrap;
}

.radar-nav__clock-icon {
  font-size: 14px;
}

.radar-nav__daynight {
  position: relative;
  flex-shrink: 0;
  width: 54px;
  height: 28px;
  padding: 0;
  background: var(--radar-switch-track);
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

.radar-nav__daynight-knob {
  --radar-switch-x: 0px;

  position: absolute;
  top: 50%;
  left: 2px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  margin-top: -10px;
  background: var(--radar-switch-knob);
  border: 2px solid var(--ai-outline);
  border-radius: 50%;
  box-shadow: 0 2px 0 0 var(--ai-btn-shadow);
  transform: translateX(var(--radar-switch-x));
  transition:
    transform 0.3s cubic-bezier(0.23, 1, 0.32, 1),
    background 0.3s ease;
}

.radar-nav__daynight--on .radar-nav__daynight-knob {
  --radar-switch-x: 26px;
}

.radar-nav__daynight-glyph {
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

  .radar-glyph-sun {
    color: #794f27;
  }

  .radar-glyph-moon {
    color: #ffd85e;
  }
}

.radar-nav__cta {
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

.radar-nav__cta-short {
  display: none;
}

// 夜间模式覆盖（直接命中祖先 .radar-page--night，禁用 :global()）
.radar-page--night .radar-nav {
  background: rgba(21, 30, 63, 0.97);
  border-bottom-color: var(--ai-outline);
  box-shadow: 0 4px 0 0 rgba(5, 9, 24, 0.55);
}

.radar-page--night .radar-nav__link--active {
  background: #223058;
  border-color: var(--ai-primary);
  color: #fffdec;
}

.radar-page--night .radar-nav__cta {
  box-shadow: 0 3px 0 0 #2d5a14;
}

@media (max-width: 960px) {
  .radar-nav__clock {
    display: none;
  }
}

@media (max-width: 767px) {
  .radar-nav__inner {
    padding: 0 12px;
    gap: 8px;
  }

  .radar-nav__left,
  .radar-nav__right {
    gap: 6px;
  }

  .radar-nav__links {
    display: none;
  }

  .radar-nav__mobile-links {
    display: inline-flex;
  }

  .radar-nav__cta {
    padding: 7px 12px;
    font-size: 12px;
  }

  .radar-nav__cta-full {
    display: none;
  }

  .radar-nav__cta-short {
    display: inline;
  }
}

@media (max-width: 480px) {
  .radar-nav__brand-text {
    display: none;
  }
}
</style>
