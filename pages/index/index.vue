<template>
  <view class="index-root">
    <!-- 微信隐私协议弹窗（全局覆盖） -->
    <PrivacyPopup />
    <view class="index-page" data-cmp="Index">
      <!-- 刷新指示器 -->
      <view class="refresh-indicator" :class="{ visible: refreshing }">
        <view class="refresh-pill">
          <text class="spin-anim">⟳</text>
          <text class="refresh-text">正在刷新…</text>
        </view>
      </view>

      <!-- 顶部栏：fixed 吸顶。页面级滚动下与内容同渲染树，半透明液态玻璃
           才能真正透出下方滚过的内容（scroll-view 是独立合成层，fixed/sticky
           顶栏都混不进它的内容，透出永远无效） -->
      <view class="topbar-sticky">
        <TopBar
          :scrolled="pageScrolled"
          @refresh="handleRefresh"
          @height-change="onTopbarHeight"
        />
      </view>

      <!-- 可滚动内容区：页面级滚动（普通 view，不用 scroll-view） -->
      <view class="page-scroll" :style="pageScrollStyle">
        <!-- 引导未完成提示条 -->
        <!-- 待：替换一个小狗拿着引导棒的图标 -->
        <view
          v-if="isLoggedIn && !onboardingDone"
          class="onboard-tip"
          @click="goOnboarding"
        >
          <image
            class="ot-icon"
            :src="cdn('/app_static/images/icon_newbie_setup.png')"
            mode="aspectFit"
          />
          <view class="ot-info">
            <text class="ot-title">完成新手设置，开启存钱之旅</text>
            <text class="ot-sub">设日限额，开启你的存钱循环</text>
          </view>
          <text class="ot-arrow">›</text>
        </view>

        <!-- Bento：余钱罐主视觉卡 + 心愿进度迷你卡（右格） -->
        <view class="bento bento--jar">
          <view class="bento-jar">
            <BudgetGaugeCard :is-over="isOver" :over-kind="overLimitKind" />
          </view>
        </view>

        <!-- 盈余横幅 -->
        <SurplusBanner />

        <view class="bento">
          <view class="bento-wish">
            <WishMiniCard />
          </view>
        </view>

        <!-- 账单列表 -->
        <BillList />

        <view class="page-bottom-gap" />
      </view>
    </view>

    <TabBar :current="0" />

    <!-- 全局数字键盘（单例）：由 main.js 全局注册 -->
    <amount-keyboard />
    <Toast />
  </view>
</template>

<script setup>
import TabBar from "@/components/tabbar/tabbar.vue";
import PrivacyPopup from "@/components/PrivacyPopup.vue";
import { ref, computed, onMounted } from "vue";
import { onPageScroll } from "@dcloudio/uni-app";
import BillList from "./components/BillList.vue";
import BudgetGaugeCard from "./components/BudgetGaugeCard.vue";
import SurplusBanner from "./components/SurplusBanner.vue";
import TopBar from "./components/TopBar.vue";
import WishMiniCard from "./components/WishMiniCard.vue";
import { useUserStore } from "@/stores/user.js";
import { formatFen } from "@/utils/money.js";
import { todayDateKey, addDaysToDateKey } from "@/utils/date.js";
import { cdn } from "@/utils/cdn.js";

const {
  state,
  isLoggedIn,
  dailyLimitFen,
  spentTodayFen,
  leftTodayFen,
  isOverLimit,
  overLimitKind,
  refreshTodayDashboard,
  loadCategories,
  loadWishes,
  loadAssetAccounts,
  loadSurplusPool,
  compensateDailySettlements,
  onboardingDone,
} = useUserStore();

const isOver = computed(() => isOverLimit.value);

// 阶段 10：总余额（全资产 = 可支配 + 投资 + 特殊资产）来自资产账户汇总
const totalBalanceFen = computed(() =>
  state.assetTotals ? state.assetTotals.full || 0 : 0
);
// 悬浮框总余额显示：直接显示完整金额
const balanceText = computed(() => formatFen(totalBalanceFen.value));

const goOnboarding = () => {
  uni.navigateTo({ url: "/pages/onboarding/onboarding" });
};

// 内容容器顶部间距 = 顶栏真实高度（fixed 不占流，需内容让位）+ 呼吸空间。
// 页面级滚动下 padding 属于内容流，随页面滚动，内容可滚入顶栏后面透出玻璃。
const TOP_GAP_PX = 2; // 内容距导航底边的间距，调大则往下
const pageScrollStyle = ref({ paddingTop: "var(--topbar-h)" });
function onTopbarHeight(px) {
  if (!px) return;
  pageScrollStyle.value = { paddingTop: `${Math.max(0, px + TOP_GAP_PX)}px` };
}

// 页面已滚动：静止时顶栏底沿保持干净，滚动后才浮出玻璃下沿色散亮边
const pageScrolled = ref(false);
onPageScroll((e) => {
  pageScrolled.value = (e && e.scrollTop > 4) || false;
});

const refreshing = ref(false);
const handleRefresh = async () => {
  refreshing.value = true;
  try {
    await Promise.all([
      refreshTodayDashboard({ force: true }),
      loadCategories(),
      loadWishes(),
    ]);
  } catch (err) {
    console.error("[index] 刷新看板失败", err);
  } finally {
    refreshing.value = false;
  }
};

onMounted(async () => {
  if (!isLoggedIn.value) return;

  try {
    // 先补跑“昨日”日终结算：本地无 cron，靠启动/进首页时补上，确保滚存已计入最新一天。
    // 必须在加载 surplusPool 之前 await 完成，否则看到的 roll 仍是旧的。
    const yesterdayKey = addDaysToDateKey(todayDateKey(), -1);
    await compensateDailySettlements(yesterdayKey).catch((e) =>
      console.warn("[index] 补跑昨日结算失败（已忽略）", e && e.message)
    );

    // 首页所需数据在 bootstrap 中已预加载；若缓存仍新鲜，直接复用避免重复请求
    const needDashboard =
      !state.dashboard.loadedAt || state.dashboard.dateKey !== todayDateKey();
    await Promise.all([
      needDashboard
        ? refreshTodayDashboard({ force: true })
        : Promise.resolve(state.dashboard.settlement),
      loadCategories(),
      loadWishes(),
      // 兜底：即便 bootstrap 因个别 loader 失败被中断，首页也确保把限额/余额所需数据补齐
      loadSurplusPool(),
    ]);
  } catch (err) {
    console.error("[index] 初始化看板失败", err);
  }
});

const goSurplusHistory = () => {
  uni.navigateTo({ url: "/pages/surplus-history/surplus-history" });
};

const onTotalBalancePlaceholder = () => {
  uni.navigateTo({ url: "/pages/asset-mgr/asset-mgr" });
};
</script>

<style scoped lang="scss">
.index-root {
  position: relative;
  min-height: 100vh;
  background: #ffffff;

  .index-page {
    /* 通过 CSS 自定义属性统一管理间距 / 圆角 / 字体，运行时可被外层主题覆盖 */
    --page-margin: 32rpx;
    --band-gap: 30rpx;
    --radius-pill: 40rpx;
    --radius-badge: 24rpx;
    --radius-icon: 28rpx;
    --font-family: "Inter", -apple-system, "PingFang SC", "Helvetica Neue", sans-serif;
    /* 渐变所需通道值（与主题 --g2/--g3 同源） */
    --g2-rgb: 186, 230, 253;
    --g3-rgb: 116, 208, 255;
    /* 导航左右内边距：TopBar 与首屏主卡共用，保证内容左右对齐 */
    --nav-padding: 36rpx;
    /* 顶部吸顶栏高度，用于滚动区抵消（实际值由 TopBar emit 动态覆盖） */
    --topbar-h: 190rpx;
    /* 底部自定义 TabBar 高度（含安全区），用于滚动区留出空间 */
    --tabbar-h: calc(110rpx + env(safe-area-inset-bottom));

    max-width: 750rpx;
    min-height: 100vh;
    margin: 0 auto;
    overflow: hidden;
    position: relative;
    background: #ffffff;
    font-family: var(--font-family);

    .topbar-sticky {
      /* 页面级滚动下 fixed 吸顶：与滚动内容同渲染树，半透明玻璃可透出滚过的内容 */
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 100;
      background: transparent;
    }

    /* 页面级滚动容器 .page-scroll 无需额外样式：高度由内容撑开，
       顶部间距由内联 padding-top 动态设置（随内容滚动，可滚入顶栏后面），
       末尾由 .page-bottom-gap 预留 TabBar 高度 */
    /* 隐藏滚动条 */
    .page-scroll ::-webkit-scrollbar {
      display: none;
      width: 0;
      height: 0;
      background: transparent;
    }

    /* 引导未完成提示条 */
    .onboard-tip {
      display: flex;
      align-items: center;
      gap: 16rpx;
      margin: 40rpx var(--page-margin) 20rpx;
      padding: 20rpx 24rpx;
      border-radius: var(--radius-badge);
      background: linear-gradient(
        135deg,
        rgba(34, 169, 240, 0.1),
        rgba(34, 169, 240, 0.06)
      );
      border: 2rpx solid var(--g3);

      .ot-icon {
        width: 40rpx;
        height: 40rpx;
        flex-shrink: 0;
      }
      .ot-info {
        flex: 1;
        display: flex;
        flex-direction: column;
      }
      .ot-title {
        font-size: 26rpx;
        font-weight: 700;
        color: var(--ink);
      }
      .ot-sub {
        font-size: 20rpx;
        color: var(--g6);
        margin-top: 4rpx;
      }
      .ot-arrow {
        font-size: 36rpx;
        color: var(--g5);
      }
    }

    /* 刷新指示器 */
    .refresh-indicator {
      position: absolute;
      top: 32rpx;
      left: 50%;
      transform: translateX(-50%);
      z-index: 200;
      opacity: 0;
      transition: opacity 0.25s;
      pointer-events: none;

      &.visible {
        opacity: 1;
      }

      .refresh-pill {
        background: rgba(255, 255, 255, 0.94);
        border-radius: var(--radius-pill);
        padding: 12rpx 28rpx;
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 12rpx;
        box-shadow: 0 8rpx 32rpx rgba(var(--brand-rgb), 0.14);

        .spin-anim {
          color: var(--g5);
          font-size: 26rpx;
        }
      }

      .refresh-text {
        font-size: 22rpx;
        color: var(--ink2);
      }
    }

    /* Bento：余钱罐主视觉卡（上）+ 心愿进度迷你卡（下），纵向堆叠互不干扰 */
    .bento {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 20rpx;
      margin: var(--band-gap) var(--page-margin) 0;

      // 余钱罐主卡：左右与导航同边距，顶部不留额外缝
      &.bento--jar {
        margin: 0 var(--nav-padding);
      }

      .bento-jar {
        width: 100%;
        :deep(.budget-gauge-card) {
          margin: 0;
        }
      }
      .bento-wish {
        width: 100%;
        display: block;
        :deep(.wish-mini) {
          margin: 0;
          width: 100%;
        }
      }
    }

    /* 总余额（阶段 10 资产账户） */
    .total-balance-placeholder {
      margin: var(--band-gap) var(--page-margin) 0;
      padding: 24rpx 28rpx;
      display: flex;
      align-items: center;
      justify-content: space-between;
      cursor: pointer;

      .tb-left {
        display: flex;
        align-items: center;
        gap: 18rpx;
      }
      .tb-icon {
        font-size: 36rpx;
        width: 72rpx;
        height: 72rpx;
        border-radius: 22rpx;
        background: linear-gradient(
          135deg,
          rgba(186, 230, 253, 0.45),
          rgba(116, 208, 255, 0.3)
        );
        border: 2rpx solid rgba(116, 208, 255, 0.35);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .tb-info {
        display: flex;
        flex-direction: column;
      }
      .tb-label {
        font-size: 24rpx;
        color: var(--ink4);
      }
      .tb-amount {
        font-size: 32rpx;
        font-weight: 800;
        color: var(--ink);
        margin-top: 2rpx;
      }
      .tb-arrow {
        font-size: 36rpx;
        color: var(--g5);
      }
    }

    /* 鼓励横幅 */
    .encourage-band {
      margin: var(--band-gap) var(--page-margin) 0;

      .encourage-inner {
        padding: 32rpx 36rpx;
      }

      .encourage-row {
        display: flex;
        align-items: center;
        gap: 16rpx;
      }
    }

    .encourage-title {
      font-size: 28rpx;
      font-weight: 700;
      color: var(--ink);
      display: block;
    }

    .encourage-sub {
      font-size: 22rpx;
      color: var(--ink3);
      display: block;
      margin-top: 4rpx;
    }

    .streak-badge {
      margin-left: auto;
      background: rgba(var(--brand-rgb), 0.1);
      border-radius: var(--radius-badge);
      padding: 8rpx 24rpx;

      text {
        font-size: 20rpx;
        color: var(--g5);
        font-weight: 700;
      }
    }

    .page-bottom-gap {
      /* TabBar 悬浮在内容之上（液态玻璃），末尾预留 TabBar 高度 + 余量，
         让最后一条内容能完整滚出 TabBar 区域 */
      height: calc(var(--tabbar-h) + 40rpx);
    }
  }
}
</style>
