<template>
  <view v-if="isVisible" class="tab-bar" :data-cmp="'TabBar'">
    <!-- 主条：左右半圆的矩形（胶囊），内含 4 个 tab -->
    <view class="tab-pill">
      <view
        v-for="item in normalTabs"
        :key="item.tab.key"
        @click="handleTabClick(item)"
        class="tab-item"
        :class="{ active: current === item.index }"
      >
        <image
          :src="current === item.index ? item.tab.activeIcon : item.tab.icon"
          class="tab-icon"
          mode="aspectFit"
        />
        <text class="tab-label">{{ item.tab.label }}</text>
      </view>
    </view>

    <!-- 右侧独立的圆形「记一笔」按钮：CDN 动画 gif，点击走 handleTabClick 的 record 分支 -->
    <view v-if="centerTab" class="center-fab" @click="handleTabClick({ tab: centerTab })">
      <view class="fab-lottie-wrap">
        <image
          :src="cdn('/app_static/images/icon_add_animated.gif')"
          class="fab-gif"
          mode="aspectFit"
        />
      </view>
    </view>
  </view>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { checkLoggedIn } from "@/stores/user.js";
import { cdn } from "@/utils/cdn.js";

defineOptions({
  virtualHost: true,
  styleIsolation: "shared",
});

const props = defineProps({
  current: {
    type: Number,
    default: 0,
  },
});

const isVisible = ref(true);

// 监听隐藏 tabbar 事件
const onHideTabbar = () => {
  isVisible.value = false;
};

// 监听显示 tabbar 事件
const onShowTabbar = () => {
  isVisible.value = true;
};

onMounted(() => {
  uni.$on("hide-tabbar", onHideTabbar);
  uni.$on("show-tabbar", onShowTabbar);
});

onUnmounted(() => {
  uni.$off("hide-tabbar", onHideTabbar);
  uni.$off("show-tabbar", onShowTabbar);
});

const tabs = [
  {
    key: "home",
    label: "首页",
    path: "/pages/index/index",
    center: false,
    icon: "/static/images/icon_index.png",
    activeIcon: "/static/images/icon_index_active.png",
  },
  {
    key: "book",
    label: "账本",
    path: "/pages/ledger/ledger",
    center: false,
    icon: "/static/images/icon_book.png",
    activeIcon: "/static/images/icon_book_active.png",
  },
  {
    key: "record",
    label: "记一笔",
    center: true,
    path: "/pages/add-record/add-record",
    icon: "/static/images/icon_record.png",
    activeIcon: "/static/images/icon_record.png",
  },
  {
    key: "challenge",
    label: "挑战",
    center: false,
    path: "/pages/challenge/challenge",
    icon: "/static/images/icon_challenge.png",
    activeIcon: "/static/images/icon_challenge_active.png",
  },
  {
    key: "wish",
    label: "心愿",
    center: false,
    path: "/pages/wish/wish",
    icon: "/static/images/icon_wish.png",
    activeIcon: "/static/images/icon_wish_active.png",
  },
];

// 允许游客（未登录）直接访问的 tab（仅「首页」公开），其余 tab 均需登录
const PUBLIC_KEYS = ["home"];

// 主条内的普通 tab（保留原始 index 以便与 props.current 比较）
const normalTabs = tabs
  .map((tab, index) => ({ tab, index }))
  .filter((x) => !x.tab.center);
// 右侧独立圆形按钮
const centerTab = tabs.find((t) => t.center);

// 选中态由 tab-item 自身变形承担（选中项变白玻璃胶囊），无独立滑块、
// 无测量与动画时序问题；页面切换走原生 switchTab 整页切换
const handleTabClick = (item) => {
  const tab = item.tab;
  if (!tab?.path) return;
  // 登录鉴权拦截：访问非公开 tab 且未登录时，直接去登录页
  if (!PUBLIC_KEYS.includes(tab.key) && !checkLoggedIn()) {
    uni.navigateTo({
      url: `/pages/login/login?redirect=${encodeURIComponent(tab.path)}`,
    });
    return;
  }
  // 中间「记一笔」按钮已从 tabBar 移除，使用 navigateTo 进入（可带 ledger_id 预选账本）
  if (tab.key === "record") {
    uni.navigateTo({ url: tab.path });
    return;
  }
  uni.switchTab({ url: tab.path });
};
</script>

<style lang="scss" scoped>
.tab-bar {
  position: fixed;
  bottom: calc(env(safe-area-inset-bottom) + 16rpx);
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 0 32rpx;
  box-sizing: border-box;
  z-index: 100;
  pointer-events: none;

  /* 主条：左右半圆的矩形（胶囊），内含 4 个 tab。
     液态玻璃：与 SurplusBanner 的玻璃卡片同一套质感 —— 近全透底色 +
     极轻散射（blur 2rpx，非毛玻璃 28px），叠「椭圆折射环 + 镜面高光斑」，
     多层 inset 内阴影做抛光棱/边缘深度/色散/散射；不用 border 硬勾边 */
  .tab-pill {
    pointer-events: auto;
    flex: 1;
    min-width: 0;
    height: 112rpx;
    border-radius: 56rpx;
    border: 0;
    /* 边缘折射晕带：外扩一圈对背景做强滤镜（大 blur/高饱和/高对比），
       mask 挖空中心 —— tabbar 底下滚过的内容在边缘被「推弯」，中间清晰，
       近似 iOS 液态玻璃的边缘扭曲质感（小程序不支持 SVG 位移贴图的近似方案） */
    &::before {
      content: "";
      position: absolute;
      inset: -12rpx;
      border-radius: 68rpx;
      z-index: 0;
      pointer-events: none;
      /* 强折射：底下滚过的内容在边缘环带被放大/增艳/色相偏移，产生「光被玻璃拆开」的特效；
         玻璃本体仍纯白无蓝，这里只作用于透过的背景 */
      backdrop-filter: blur(24rpx) saturate(240%) contrast(1.3) brightness(1.1) hue-rotate(-8deg);
      -webkit-backdrop-filter: blur(24rpx) saturate(240%) contrast(1.3) brightness(1.1) hue-rotate(-8deg);
      /* 中心挖空：外圈约 16rpx 的宽环带显示强滤镜结果，扭曲带更宽更狠 */
      -webkit-mask: radial-gradient(
        ellipse at 50% 50%,
        transparent calc(100% - 26rpx),
        #000 calc(100% - 8rpx)
      );
      mask: radial-gradient(
        ellipse at 50% 50%,
        transparent calc(100% - 26rpx),
        #000 calc(100% - 8rpx)
      );
    }
    /* 整圈彩色亮边：与结余池同款 SVG 胶囊描边（暖橙 25% ↔ 蓝 50%），
       描边天然贴合胶囊圆角，2rpx 细线绕整个形状一圈 */
    &::after {
      content: "";
      position: absolute;
      inset: -2rpx;
      z-index: 0;
      pointer-events: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 750 112' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='t' x1='0' y1='0' x2='1' y2='0'%3E%3Cstop offset='0' stop-color='%23FF965A' stop-opacity='.25'/%3E%3Cstop offset='.14' stop-color='%23FF965A' stop-opacity='.08'/%3E%3Cstop offset='.24' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.5' stop-color='%2345BEFF' stop-opacity='.5'/%3E%3Cstop offset='.76' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.86' stop-color='%23FF965A' stop-opacity='.08'/%3E%3Cstop offset='1' stop-color='%23FF965A' stop-opacity='.25'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x='1' y='1' width='748' height='110' rx='55' fill='none' stroke='url(%23t)' stroke-width='2'/%3E%3C/svg%3E");
      background-size: 100% 100%;
      background-repeat: no-repeat;
    }
    background-image:
      /* 折射亮环：纯中性白，无蓝色 tint，整体「白 + 液态」不泛蓝 */ radial-gradient(
        ellipse at 50% 50%,
        transparent 52%,
        rgba(255, 255, 255, 0.12) 68%,
        rgba(255, 255, 255, 0.55) 84%,
        rgba(255, 255, 255, 0.3) 92%,
        rgba(255, 255, 255, 0.24) 96%,
        rgba(255, 255, 255, 0.72) 100%
      ),
      radial-gradient(circle at 8% 20%, rgba(255, 255, 255, 0.65), transparent 32%),
      radial-gradient(circle at 92% 10%, rgba(255, 255, 255, 0.22), transparent 46%),
      linear-gradient(
        135deg,
        rgba(255, 255, 255, 0.1),
        rgba(255, 255, 255, 0.02) 55%,
        rgba(255, 255, 255, 0.06)
      );
    /* 本体轻折射：底下内容透过玻璃时有轻微色相偏移 + 提亮，和边缘强折射呼应，
       整体「被玻璃处理过」但不额外染蓝（蓝色来源已全清） */
    backdrop-filter: blur(3rpx) saturate(135%) contrast(1.04) brightness(1.03) hue-rotate(-4deg);
    -webkit-backdrop-filter: blur(3rpx) saturate(135%) contrast(1.04) brightness(1.03) hue-rotate(-4deg);
    box-shadow:
      /* 抛光棱：一圈细亮边 */ inset 0 0 0 2rpx rgba(255, 255, 255, 0.6),
      /* 边缘深度：上/左亮、下/右略暗（中性灰，不再泛蓝） */ inset 0 3rpx 4rpx rgba(255, 255, 255, 0.85),
      inset 3rpx 0 5rpx rgba(255, 255, 255, 0.5),
      inset 0 -3rpx 6rpx rgba(28, 36, 54, 0.12),
      inset -3rpx 0 6rpx rgba(28, 36, 54, 0.1),
      /* 色散：纯白雾错开，弯折感由彩边承担 */ inset 3rpx 0 6rpx rgba(255, 255, 255, 0.26),
      inset -3rpx 0 6rpx rgba(255, 255, 255, 0.3),
      /* 顶面弧光：上内侧一条弧形反光，撑出玻璃的「鼓面」体积 */ inset 0 10rpx 18rpx -10rpx
        rgba(255, 255, 255, 0.4),
      /* 短/长散射 */ inset 0 0 12rpx rgba(255, 255, 255, 0.32),
      inset 0 0 34rpx rgba(255, 255, 255, 0.14);
    display: flex;
    align-items: center;
    justify-content: space-around;
    position: relative;
    padding: 0 10rpx;
    box-sizing: border-box;
  }

  /* tab 项：统一「图标 + 名字」上下排布，无底色、无指示条；
     选中态 = 切换 activeIcon（彩色激活图标）+ 文字变品牌色加粗。
     纯 CSS，无 JS 状态、无测量、无动画时序问题 */
  .tab-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    position: relative;
    z-index: 1;
    width: 120rpx;
    height: 96rpx;

    .tab-icon {
      width: 60rpx;
      height: 60rpx;
      transition: width 0.25s, height 0.25s;
    }

    .tab-label {
      font-size: 18rpx;
      font-weight: 400;
      color: #9aa9b8;
      white-space: nowrap;
      transition: color 0.2s ease;
    }
  }

  .tab-item.active {
    .tab-icon {
      width: 64rpx;
      height: 64rpx;
    }

    .tab-label {
      color: $sj-brand;
      font-weight: 600;
    }
  }

  /* 右侧独立的圆形「记一笔」按钮：同款液态玻璃 + 边缘折射晕带 */
  .center-fab {
    pointer-events: auto;
    flex-shrink: 0;
    width: 104rpx;
    height: 104rpx;
    border-radius: 50%;
    border: 0;
    position: relative;
    /* 边缘折射晕带：圆形版（mask 挖空中心，外圈强滤镜拉扯背景） */
    &::before {
      content: "";
      position: absolute;
      inset: -12rpx;
      border-radius: 50%;
      z-index: 0;
      pointer-events: none;
      /* 强折射：底下滚过的内容在边缘环带被放大/增艳/色相偏移，产生「光被玻璃拆开」的特效；
         玻璃本体仍纯白无蓝，这里只作用于透过的背景 */
      backdrop-filter: blur(24rpx) saturate(240%) contrast(1.3) brightness(1.1) hue-rotate(-8deg);
      -webkit-backdrop-filter: blur(24rpx) saturate(240%) contrast(1.3) brightness(1.1) hue-rotate(-8deg);
      -webkit-mask: radial-gradient(
        circle at 50% 50%,
        transparent calc(100% - 26rpx),
        #000 calc(100% - 8rpx)
      );
      mask: radial-gradient(
        circle at 50% 50%,
        transparent calc(100% - 26rpx),
        #000 calc(100% - 8rpx)
      );
    }
    /* 整圈彩色亮边：圆形 SVG 描边，与主条同款色标，贴合圆形无接缝 */
    &::after {
      content: "";
      position: absolute;
      inset: -2rpx;
      z-index: 0;
      pointer-events: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 104 104'%3E%3Cdefs%3E%3ClinearGradient id='f' x1='0' y1='0' x2='1' y2='0'%3E%3Cstop offset='0' stop-color='%23FF965A' stop-opacity='.25'/%3E%3Cstop offset='.14' stop-color='%23FF965A' stop-opacity='.08'/%3E%3Cstop offset='.24' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.5' stop-color='%2345BEFF' stop-opacity='.5'/%3E%3Cstop offset='.76' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.86' stop-color='%23FF965A' stop-opacity='.08'/%3E%3Cstop offset='1' stop-color='%23FF965A' stop-opacity='.25'/%3E%3C/linearGradient%3E%3C/defs%3E%3Ccircle cx='52' cy='52' r='51' fill='none' stroke='url(%23f)' stroke-width='2'/%3E%3C/svg%3E");
      background-size: 100% 100%;
      background-repeat: no-repeat;
    }
    background-image: radial-gradient(
        ellipse at 50% 50%,
        transparent 52%,
        rgba(255, 255, 255, 0.12) 68%,
        rgba(255, 255, 255, 0.55) 84%,
        rgba(255, 255, 255, 0.3) 92%,
        rgba(255, 255, 255, 0.24) 96%,
        rgba(255, 255, 255, 0.72) 100%
      ),
      radial-gradient(circle at 10% 12%, rgba(255, 255, 255, 0.65), transparent 32%),
      radial-gradient(circle at 90% 88%, rgba(255, 255, 255, 0.22), transparent 46%),
      linear-gradient(
        135deg,
        rgba(255, 255, 255, 0.1),
        rgba(255, 255, 255, 0.02) 55%,
        rgba(255, 255, 255, 0.06)
      );
    backdrop-filter: blur(3rpx) saturate(135%) contrast(1.04) brightness(1.03) hue-rotate(-4deg);
    -webkit-backdrop-filter: blur(3rpx) saturate(135%) contrast(1.04) brightness(1.03) hue-rotate(-4deg);
    box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.6),
      inset 0 3rpx 4rpx rgba(255, 255, 255, 0.85),
      inset 3rpx 0 5rpx rgba(255, 255, 255, 0.5),
      inset 0 -3rpx 6rpx rgba(28, 36, 54, 0.12),
      inset -3rpx 0 6rpx rgba(28, 36, 54, 0.1),
      inset 3rpx 0 6rpx rgba(255, 255, 255, 0.26),
      inset -3rpx 0 6rpx rgba(255, 255, 255, 0.3),
      inset 0 10rpx 18rpx -10rpx rgba(255, 255, 255, 0.4),
      inset 0 0 12rpx rgba(255, 255, 255, 0.32), inset 0 0 34rpx rgba(255, 255, 255, 0.14);
    display: flex;
    align-items: center;
    justify-content: center;

    /* 动画 gif 容器：正方形画布区域，抬到晕带/色散环之上 */
    .fab-lottie-wrap {
      width: 70rpx;
      height: 70rpx;
      position: relative;
      z-index: 1;

      .fab-gif {
        width: 100%;
        height: 100%;
      }
    }
  }
}
</style>
