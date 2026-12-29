<template>
  <view
    class="budget-gauge-card card-in-1"
    :class="{ 'is-banner': TODAY_CATEGORY_GROUPS.length > 0 }"
    data-cmp="BudgetGaugeCard"
  >
    <!-- 背景光晕 -->
    <view
      class="bg-glow"
      :class="{ 'over-glow': over && !isYearOver, 'year-glow': isYearOver }"
    />

    <!-- 标题行 -->
    <view class="gauge-header">
      <!-- 待：符合风格的余钱罐图标 -->
      <text class="gauge-header-title">今日余钱罐</text>
      <view
        class="limit-btn"
        v-if="dailyLimitFen > 0"
        @tap="goLimitSetting"
        hover-class="limit-btn--hover"
      >
        <!-- 待：符合风格的限额图标 -->
        <text class="limit-btn-text">限额 ¥{{ totalDailyLimitText }}</text>
        <text class="limit-btn-arrow">›</text>
      </view>
      <view
        class="limit-btn limit-btn--unset"
        v-else
        @tap="goLimitSetting"
        hover-class="limit-btn--hover"
      >
        <text class="limit-btn-text">未设置</text>
        <text class="limit-btn-arrow">›</text>
      </view>
      <view
        v-if="over"
        class="over-badge"
        :class="{ 'over-badge--year': isYearOver, 'over-badge--month': isMonthOver }"
      >
        <text class="over-badge-icon">{{ badgeIcon }}</text>
        <text class="over-badge-text">{{ badgeText }}</text>
      </view>
    </view>

    <!-- 罐体 + 悬浮 HUD -->
    <view class="jar-hud-area">
      <!-- 悬浮小卡片组：一排在动画上方，底部与动画顶部略叠加；游客态隐藏（无数据，显示 ¥0.00 无意义） -->
      <view class="hud-row" v-if="isLoggedIn">
        <!-- ① 金额框 -->
        <view class="mini-card mini-card--amount" :class="{ 'is-over': over }">
          <image class="amount-bg" :src="jarBalanceBg" mode="aspectFill" />
          <text class="mini-label">{{ hudLabel }}</text>
          <!-- 完整金额气泡（点击金额切换显示） -->
          <view v-if="showAmountTip" class="amount-tip" @tap.stop>
            <text class="amount-tip-value">¥{{ hudAmountFull }}</text>
          </view>
          <text
            class="mini-amount"
            :class="{ tappable: hudAmountTappable }"
            @tap="toggleAmountTip"
            >¥{{ hudAmount }}</text
          >
        </view>

        <!-- ② 今日进度框：横向填充色 + 中间 % / 已用 -->
        <view
          class="mini-card mini-card--gauge"
          :class="{ 'is-over': over }"
          :style="{ backgroundImage: `url(${todayCostBg})` }"
        >
          <view
            class="mini-fill"
            :class="{ 'loop-fill': !hasLimit }"
            :style="dayFillStyle"
          />
          <view class="mini-body">
            <text class="mini-name">今日</text>
            <text class="mini-pct">{{
              hasLimit ? Math.round(spentPct * 100) + "%" : "—"
            }}</text>
            <view class="mini-sub" v-if="hasLimit">
              <text class="mini-sub-seg">已用 ¥{{ spentText }}</text>
              <text class="mini-sub-seg">/ ¥{{ totalDailyLimitText }}</text>
            </view>
            <text class="mini-sub" v-else>已用 ¥{{ spentText }}</text>
          </view>
        </view>

        <!-- ③ 月/年池进度框（仅月/年维度显示） -->
        <view
          v-if="poolBar.show"
          class="mini-card mini-card--gauge mini-card--pool"
          :class="{ 'is-over': poolBar.breached }"
          :style="{ backgroundImage: `url(${remainBudgetBg})` }"
        >
          <view class="mini-fill" :style="poolFillStyle" />
          <view class="mini-body">
            <text class="mini-name">{{ poolBar.label }}</text>
            <text class="mini-pct">{{ Math.round(poolBar.pct * 100) + "%" }}</text>
            <view class="mini-sub">
              <text class="mini-sub-seg">已用 ¥{{ poolBar.consumedText }}</text>
              <text class="mini-sub-seg">/ ¥{{ poolBar.poolText }}</text>
            </view>
            <text class="mini-sub mini-sub--muted" v-if="poolBar.movedOutText"
              >转出 ¥{{ poolBar.movedOutText }}</text
            >
          </view>
        </view>
      </view>

      <!-- 有今日消费：按分类归并轮播，每笔账目以气泡飘在分类图标上；无记录才显示品牌文案 + Lottie -->
      <view
        class="jar-wrapper"
        :style="{
          marginTop: bannerHeightPx > 0 ? '-' + bannerHeightPx / 6 + 'px' : '-16rpx',
        }"
        @tap="goAddRecord"
        @touchstart="onJarTouchStart"
        @touchend="onJarTouchEnd"
        hover-class="jar-wrapper--hover"
      >
        <swiper
          v-if="TODAY_CATEGORY_GROUPS.length > 0"
          class="jar-today"
          :autoplay="TODAY_CATEGORY_GROUPS.length > 1"
          :circular="TODAY_CATEGORY_GROUPS.length > 1"
          :interval="180000"
          :duration="600"
          :current="activeCatIndex"
          :style="bannerHeightPx ? { height: bannerHeightPx + 'px' } : {}"
          @change="onSwiperChange"
        >
          <swiper-item v-for="group in TODAY_CATEGORY_GROUPS" :key="group.key">
            <view class="jar-today-slide">
              <!-- 成品 3D 图：单层显示，无需对齐偏移 -->
              <image
                v-if="group.src"
                class="jar-today-icon"
                :src="group.src"
                mode="widthFix"
                @load="onBannerLoad"
              />
              <view
                v-for="(b, bi) in group.bills"
                :key="b.id"
                class="jar-bubble"
                :style="bubbleStyle(bi)"
                @tap.stop
              >
                <text class="jar-bubble-amt">{{ b.amountText }}</text>
              </view>
            </view>
          </swiper-item>
        </swiper>
        <template v-else>
          <view class="jar-copy">
            <view class="jar-brand">
              <image
                class="jar-brand-logo"
                :src="cdn('/app_static/images/icon_yqp_logo_left.png')"
                mode="aspectFit"
              />
              <text class="jar-brand-cn">余钱罐</text>
            </view>
            <text class="jar-lead">开始今天的第一笔记账</text>
            <text class="jar-slogan">把省下的钱攒成惊喜</text>
          </view>
          <view class="jar-anim">
            <HouseLottie />
          </view>
        </template>
      </view>
    </view>

    <!-- 今日消费 chips -->
    <view class="stats-panel" v-if="TODAY_CATEGORY_GROUPS.length > 0">
      <scroll-view
        class="stats-cats"
        scroll-x
        enhanced
        :show-scrollbar="false"
        :scroll-left="catScrollLeft"
        @scroll="onCatsScroll"
      >
        <view
          v-for="(g, gi) in TODAY_CATEGORY_GROUPS"
          :key="g.key"
          class="stats-cat-card"
          :class="{
            'stats-cat-card--over': over,
            'stats-cat-card--active': gi === activeCatIndex,
          }"
          @tap="onCatTap(gi)"
        >
          <image
            v-if="g.listSrc"
            class="stats-cat-img"
            :src="g.listSrc"
            mode="aspectFit"
          />
          <view v-else class="stats-cat-img--ph">
            <text>{{ g.name.slice(0, 1) }}</text>
          </view>
          <view class="stats-cat-info">
            <text class="stats-cat-name">{{ g.name }}</text>
            <text class="stats-cat-amount">{{
              formatFen(g.totalFen, { withSymbol: true })
            }}</text>
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- 下拉展开：全屏大图预览（上滑或点击收起） -->
    <view
      v-if="previewVisible && activeGroup"
      class="preview-mask"
      @tap="closePreview"
      @touchstart="onPreviewTouchStart"
      @touchend="onPreviewTouchEnd"
      @touchmove.stop
    >
      <view class="preview-stage">
        <image
          v-if="activeGroup.src"
          class="preview-image"
          :src="activeGroup.src"
          mode="aspectFit"
        />
        <view
          v-for="(b, bi) in activeGroup.bills"
          :key="b.id"
          class="jar-bubble preview-bubble"
          :style="bubbleStyle(bi)"
        >
          <text class="jar-bubble-amt">{{ b.amountText }}</text>
        </view>
      </view>
      <view class="preview-caption">
        <text class="preview-caption-name">{{ activeGroup.name }}</text>
        <text class="preview-caption-amount">{{
          formatFen(activeGroup.totalFen, { withSymbol: true })
        }}</text>
        <text class="preview-caption-tip">上滑或点击收起</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from "vue";
import { onHide, onUnload } from "@dcloudio/uni-app";
import HouseLottie from "./HouseLottie.vue";
import { useUserStore } from "@/stores/user.js";
import { cdn, resolveCover } from "@/utils/cdn.js";
import { formatFen } from "@/utils/money.js";

const props = defineProps({
  isOver: { type: Boolean, default: false },
  /** 超限类型：none/day/month/year，年池突破时做更醒目的专属提示 */
  overKind: { type: String, default: "none" },
});

const store = useUserStore();
const { state, categoryMap, isOverLimit, checkLoggedIn, isLoggedIn } = store;

// 金额/池数值直接取 store 真实数据
const dailyLimitFen = store.dailyLimitFen;
const totalDailyLimitFen = store.totalDailyLimitFen;
const spentTodayFen = store.spentTodayFen;
const leftTodayFen = store.leftTodayFen;
const monthPoolFen = store.monthPoolFen;
const monthConsumedFen = store.monthConsumedFen;
const yearPoolFen = store.yearPoolFen;
const yearConsumedFen = store.yearConsumedFen;
const monthPoolMovedOutFen = store.monthPoolMovedOutFen;
const yearPoolMovedOutFen = store.yearPoolMovedOutFen;
const txList = computed(() => state.dashboard.transactions || []);

// ===== 今日有记账记录时，展示这些记录所属分类的 CDN 图标轮播 =====
// 15 个分类与 CDN 图标一一对应，资源统一放在 /app_static/images/ 下
// 换图后改这里的版本号即可强制刷新缓存（CDN 与 WebView 都会按 URL 缓存）
const ICON_VER = "20261215c";
// HUD 三卡背景插画（换图后改 ICON_VER 即可破缓存）
const jarBalanceBg = cdn(`/app_static/images/icon_jar_balance.png?v=${ICON_VER}`);
const todayCostBg = cdn(`/app_static/images/icon_today_cost.png?v=${ICON_VER}`);
const remainBudgetBg = cdn(`/app_static/images/icon_remain_budget.png?v=${ICON_VER}`);
const catIcon = (name) => cdn(`/app_static/images/${name}.png?v=${ICON_VER}`);
// 统一给图标 URL 加版本参数，破缓存（兼容已有的 ? 查询串）
const withIconVer = (url) => {
  if (!url) return "";
  return `${url}${url.includes("?") ? "&" : "?"}v=${ICON_VER}`;
};
// 成品 3D 图：文件名加 _3d 后缀（icon_transport.png → icon_transport_3d.png）
// 设计已把底图+凸出主体+投影合成一张，前端单层显示，无需对齐偏移
const FINAL_ICON_SUFFIX = "_3d";
const finalSrcOf = (url) => {
  if (!url) return "";
  return url.replace(/\.png(\?|$)/, `${FINAL_ICON_SUFFIX}.png$1`);
};
// 分类列表图标：用 _center 结尾的小图
const LIST_ICON_SUFFIX = "_center";
const listSrcOf = (url) => {
  if (!url) return "";
  return url.replace(/\.png(\?|$)/, `${LIST_ICON_SUFFIX}.png$1`);
};
const CATEGORY_CDN_ICONS = {
  餐饮: catIcon("icon_dining"),
  交通: catIcon("icon_transport"),
  购物: catIcon("icon_shopping"),
  居家: catIcon("icon_home"),
  通讯: catIcon("icon_communication"),
  娱乐: catIcon("icon_entertainment"),
  医疗: catIcon("icon_medical"),
  教育: catIcon("icon_education"),
  工作: catIcon("icon_work"),
  亲子: catIcon("icon_parent_child"),
  宠物: catIcon("icon_pet"),
  人情社交: catIcon("icon_social"),
  保险: catIcon("icon_insurance"),
  运动健身: catIcon("icon_fitness"),
  其他: catIcon("icon_other"),
  工资薪金: catIcon("icon_salary"),
  副业兼职: catIcon("icon_side_income"),
  投资收益: catIcon("icon_invest_return"),
  人情收入: catIcon("icon_gift_income"),
  退款返利: catIcon("icon_refund_rebate"),
  报销收入: catIcon("icon_reimbursement"),
  经营收入: catIcon("icon_business_income"),
  房租收入: catIcon("icon_rent_income"),
  稿酬劳务: catIcon("icon_royalty_labor"),
  补贴津贴: catIcon("icon_subsidy"),
  奖金分红: catIcon("icon_bonus_dividend"),
  二手转卖: catIcon("icon_resale"),
  其他收入: catIcon("icon_other_income"),
};
// 今日消费按分类归并：每个分类一屏，分类下每笔账目各一个气泡
// 真实数据只有 category_id，需经 categoryMap 取分类名；预览数据可直接带 category_name
const TODAY_CATEGORY_GROUPS = computed(() => {
  const map = categoryMap.value;
  const all = state.allCategories || [];
  const groups = new Map();
  txList.value.forEach((tx) => {
    if (tx.type === "income" || tx.type === "refund") return;
    const cat = tx.category_id ? map[String(tx.category_id)] : null;
    const name =
      tx.category_name || (typeof cat === "string" ? cat : cat && cat.name) || "其他";
    if (!groups.has(name)) {
      const doc = all.find((c) => c && c.name === name);
      const baseSrc = withIconVer(
        doc && doc.icon_url ? resolveCover(doc.icon_url) : CATEGORY_CDN_ICONS[name] || ""
      );
      groups.set(name, {
        key: name,
        name,
        src: finalSrcOf(baseSrc),
        listSrc: listSrcOf(baseSrc),
        bills: [],
        totalFen: 0,
      });
    }
    const group = groups.get(name);
    const amountFen = Math.abs(typeof tx.amount === "number" ? tx.amount : 0);
    group.totalFen += amountFen;
    group.bills.push({
      id: String(tx._id),
      amountText: formatFen(amountFen, { withSymbol: true }),
    });
  });
  return Array.from(groups.values());
});
// 气泡错落位置（同一分类多笔时按序散开，避免叠在一起）
const BUBBLE_SPOTS = [
  { left: "12%", top: "24%" },
  { left: "56%", top: "20%" },
  { left: "30%", top: "52%" },
  { left: "68%", top: "46%" },
  { left: "8%", top: "70%" },
  { left: "48%", top: "74%" },
];
const bubbleStyle = (i) => BUBBLE_SPOTS[i % BUBBLE_SPOTS.length];

// 轮播与下方分类列表联动
const activeCatIndex = ref(0);
const catScrollLeft = ref(0);
const CAT_CARD_W = 276; // 卡片 260rpx + 间距 16rpx
// 程序驱动切换时上锁，忽略 swiper 回传的 change（circular 下常带回旧索引）与列表 scroll，
// 避免点卡片切过去又被回传事件弹回。锁定时长略大于 swiper 的 600ms 切换动画。
let linkLocked = false;
let linkTimer = null;
const lockLink = () => {
  linkLocked = true;
  clearTimeout(linkTimer);
  linkTimer = setTimeout(() => {
    linkLocked = false;
  }, 700);
};
const onSwiperChange = (e) => {
  if (linkLocked) return;
  const next = e && e.detail ? e.detail.current : 0;
  if (typeof next !== "number" || next === activeCatIndex.value) return;
  activeCatIndex.value = next;
  lockLink();
  catScrollLeft.value = Math.max(0, next * CAT_CARD_W - 80);
};
const onCatTap = (i) => {
  if (i === activeCatIndex.value) return;
  lockLink();
  activeCatIndex.value = i;
  catScrollLeft.value = Math.max(0, i * CAT_CARD_W - 80);
};
const onCatsScroll = (e) => {
  if (linkLocked) return;
  const left = e && e.detail ? e.detail.scrollLeft || 0 : 0;
  const next = Math.round(left / CAT_CARD_W);
  if (next !== activeCatIndex.value) activeCatIndex.value = next;
};

/* 轮播框高度 = 图宽(BASE_W 比例)按原图比例换算的高度，框与上层图一致 */
const BANNER_W_RATIO = 0.88; // 成品图显示宽度 = 750rpx 的 88%
const bannerHeightPx = ref(0);
function onBannerLoad(e) {
  const d = e && e.detail;
  if (!d || !d.width || !d.height) return;
  let winW = 375;
  try {
    const info = uni.getWindowInfo ? uni.getWindowInfo() : uni.getSystemInfoSync();
    winW = (info && info.windowWidth) || 375;
  } catch (err) {}
  bannerHeightPx.value = Math.round((winW * BANNER_W_RATIO * d.height) / d.width);
}

/* ===== 轮播下拉 → 全屏大图预览；上滑或点击 → 收起 ===== */
const activeGroup = computed(
  () => TODAY_CATEGORY_GROUPS.value[activeCatIndex.value] || null
);
const previewVisible = ref(false);
let jarTouchStart = null;
let suppressGoAdd = false;
const OPEN_THRESHOLD = 40; // px，向下拖拽超过该距离展开
function onJarTouchStart(e) {
  const t = e && e.touches && e.touches[0];
  jarTouchStart = t ? { x: t.clientX, y: t.clientY } : null;
}
function onJarTouchEnd(e) {
  const start = jarTouchStart;
  jarTouchStart = null;
  if (!start) return;
  const t = e && e.changedTouches && e.changedTouches[0];
  if (!t) return;
  const dy = t.clientY - start.y;
  const dx = t.clientX - start.x;
  // 明显向下、且纵向主导才展开（避开横向切分类与页面滚动）
  if (dy > OPEN_THRESHOLD && dy > Math.abs(dx) * 1.2) {
    suppressGoAdd = true;
    previewVisible.value = true;
    setTimeout(() => {
      suppressGoAdd = false;
    }, 350);
  }
}
let previewTouchStartY = 0;
function onPreviewTouchStart(e) {
  const t = e && e.touches && e.touches[0];
  previewTouchStartY = t ? t.clientY : 0;
}
function onPreviewTouchEnd(e) {
  const t = e && e.changedTouches && e.changedTouches[0];
  if (!t) return;
  if (previewTouchStartY - t.clientY > OPEN_THRESHOLD) closePreview();
}
function closePreview() {
  previewVisible.value = false;
}

const over = computed(() => props.isOver || isOverLimit.value);
const isYearOver = computed(() => props.overKind === "year");
const isMonthOver = computed(() => props.overKind === "month");
const badgeIcon = computed(() => (isYearOver.value ? "🚨" : "⚠️"));
const badgeText = computed(() => {
  if (isYearOver.value) return "年度预算已超";
  if (isMonthOver.value) return "月池已超";
  return "已超支";
});

const totalDailyLimitText = computed(() => formatFen(totalDailyLimitFen.value));
const spentText = computed(() => formatFen(spentTodayFen.value));
const leftText = computed(() => formatFen(leftTodayFen.value));
// 未设限额时，悬浮面板展示"已用"金额；已设限额时展示"还可花"金额
const hasLimit = computed(() => totalDailyLimitFen.value > 0);
const hudLabel = computed(() => (hasLimit.value ? "还可花" : "已用"));
// 主显示：已设限额（还可花）用紧凑格式避免过长；未设限额（已用）用标准两位小数格式
// 完整金额用于点击气泡（hudAmountFull 始终为标准格式）
const hudAmount = computed(() =>
  hasLimit.value ? formatFen(leftTodayFen.value) : formatFen(spentTodayFen.value)
);
const hudAmountFull = computed(() => (hasLimit.value ? leftText.value : spentText.value));
// 仅当显示值被缩写（≠完整值）时才允许点击查看完整金额
const hudAmountTappable = computed(() => hudAmount.value !== hudAmountFull.value);

// 完整金额气泡
const showAmountTip = ref(false);
const toggleAmountTip = () => {
  if (hudAmountTappable.value) showAmountTip.value = !showAmountTip.value;
};

// 页面隐藏/卸载时自动收起金额气泡（用户离开当前页面）
onHide(() => {
  showAmountTip.value = false;
});
onUnload(() => {
  showAmountTip.value = false;
  clearTimeout(linkTimer);
});

const spentPct = computed(() => {
  const limit = totalDailyLimitFen.value;
  if (!limit || limit <= 0) return 0;
  return Math.min(spentTodayFen.value / limit, 1);
});
// 月/年维度次级池进度条：日维度不显示；月维度展示本月池，年维度展示本年池
const poolBar = computed(() => {
  const dim = (state.settings && state.settings.limit_dim) || "day";
  let poolFen = 0;
  let consumedFen = 0;
  let movedOutFen = 0;
  let label = "";
  // 优先用云函数回传的池（含 override/预算感知重平）；缺失时兜底用前端已有的 settings.limit_amount_fen，
  // 避免本地云函数未重新部署时池子一直显示 0（consumed 仍依赖云函数回传，部署后才会增长）。
  const settingsPoolFen = (state.settings && state.settings.limit_amount_fen) || 0;
  if (dim === "month") {
    poolFen = monthPoolFen.value || settingsPoolFen;
    consumedFen = monthConsumedFen.value;
    movedOutFen = monthPoolMovedOutFen.value;
    label = "本月";
  } else if (dim === "year") {
    poolFen = yearPoolFen.value || settingsPoolFen;
    consumedFen = yearConsumedFen.value;
    movedOutFen = yearPoolMovedOutFen.value;
    label = "本年";
  } else {
    return { show: false };
  }
  // 离开池的总额 = 已花 + 已转出（与 surplus-alloc 转出上限同源，保证“池剩余”一致）
  const goneFen = consumedFen + movedOutFen;
  const pct = poolFen > 0 ? Math.min(goneFen / poolFen, 1) : 0;
  const breached = poolFen > 0 && goneFen > poolFen;
  return {
    show: true,
    label,
    pct,
    breached,
    poolText: formatFen(poolFen),
    consumedText: formatFen(consumedFen),
    movedOutText: movedOutFen > 0 ? formatFen(movedOutFen) : "",
  };
});
// —— 进度条填充样式 ——
// 进度极低时也要有最小可见长度，否则 1% 只剩一丝几乎看不见；
// 0% 不给最小长度（保持空轨，表示还没开始花）。
// 最小长度兜底：小卡片填充层在进度极低时仍可见一丝颜色。
const BAR_MIN_WIDTH = "16rpx";
// 纸雕风格：进度条是叠在纸卡上的一条彩色纸带，用不透明清新纸色（不再半透玻璃渐变）；超支仍走红色语义档
const OVER_GRADIENT = "linear-gradient(90deg,#ffb3b8,#ff7a85)";
// 今日纸带：清透天蓝→薄荷绿的手工染色纸（右上 45°），明快不灰
const TODAY_GRADIENT =
  "linear-gradient(to right top, #d8f0ff, #c7e9fb, #b8e4f6, #a9e2ef, #a6e6dd, #a8ead2)";
// 池纸带：清新淡紫→粉蓝的手工染色纸（右上 45°），与今日纸带同为明快纸档
const POOL_GRADIENT =
  "linear-gradient(to right top, #e7d9fb, #ddcdf7, #d2c2f3, #c9bff0, #c3c9f2, #bed3f5)";
const dayFillStyle = computed(() => {
  const pct = hasLimit.value ? spentPct.value : 0;
  return {
    width: hasLimit.value ? pct * 100 + "%" : null, // 未设限额(循环模式)交给 CSS 动画
    minWidth: hasLimit.value && pct > 0 ? BAR_MIN_WIDTH : undefined,
    background: over.value ? OVER_GRADIENT : TODAY_GRADIENT,
  };
});
const poolFillStyle = computed(() => {
  const pct = poolBar.value.show ? poolBar.value.pct : 0;
  return {
    width: pct * 100 + "%",
    minWidth: pct > 0 ? BAR_MIN_WIDTH : undefined,
    background: poolBar.value.breached ? OVER_GRADIENT : POOL_GRADIENT,
  };
});

const goLogin = (redirect) =>
  uni.navigateTo({
    url:
      "/pages/login/login" +
      (redirect ? "?redirect=" + encodeURIComponent(redirect) : ""),
  });

const goLimitSetting = () => {
  if (!checkLoggedIn()) {
    goLogin("/pages/limit-setting/limit-setting");
    return;
  }
  uni.navigateTo({ url: "/pages/limit-setting/limit-setting" });
};

// 左侧文案 / 右侧动画整块点击 → 记账页（与 BillList 的记一笔保持同一门禁）
const goAddRecord = () => {
  // 下拉展开预览时抑制点击跳转
  if (suppressGoAdd || previewVisible.value) return;
  if (!checkLoggedIn()) {
    goLogin("/pages/add-record/add-record");
    return;
  }
  uni.navigateTo({ url: "/pages/add-record/add-record" });
};
</script>

<style lang="scss" scoped>
// 引入全局主题变量与 mixin（uni.scss 已在编译期自动注入）
.budget-gauge-card {
  // 注入主题 CSS 变量，使组件内可直接使用 var(--g5) 等
  @include sj-theme-css-vars;

  margin: 0;
  position: relative;
  overflow: hidden;
  // background: #ffffff;

  // 有今日记录时横幅轮播要出血到屏幕左右边缘：放开裁切，并隐藏会跟着溢出的光晕
  &.is-banner {
    overflow: visible;

    .bg-glow {
      display: none;
    }
  }

  // 局部 scss 变量：把超支色与品牌色统一定义，便于复用
  $brand: var(--g5);
  $brand-light: var(--g3);
  $over: var(--red-soft);
  $over-bg: var(--red-bg);
  $ink-title: var(--ink-deep);
  $ink-muted: var(--ink4);
  $ink-sub: var(--ink3);

  // 限额按钮箭头：覆盖全局 .limit-btn-arrow 尺寸，单独改小
  .limit-btn-arrow {
    width: 12rpx !important;
    height: 18rpx !important;
  }

  .bg-glow {
    position: absolute;
    top: -100rpx;
    right: -100rpx;
    width: 400rpx;
    height: 400rpx;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(79, 217, 116, 0.08), transparent 65%);
    pointer-events: none;

    &.over-glow {
      background: radial-gradient(circle, rgba(255, 107, 107, 0.06), transparent 65%);
    }
    &.year-glow {
      background: radial-gradient(circle, rgba(255, 59, 59, 0.16), transparent 65%);
    }
  }

  .gauge-header {
    display: flex;
    align-items: center;
    gap: 12rpx;
    margin-bottom: 28rpx;

    &-icon {
      font-size: 28rpx;
      color: $brand;
    }
    &-title {
      font-size: 26rpx;
      font-weight: 700;
      color: $ink-title;
    }
  }

  .limit-btn {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 8rpx;
    // background: $ink-muted;
    border-radius: 20rpx;
    padding: 8rpx 0 8rpx 20rpx;
    cursor: pointer;

    &-icon {
      font-size: 22rpx;
      color: $brand;
    }
    &-text {
      font-size: 22rpx;
      color: $brand;
      font-weight: 600;
    }
    &-arrow {
      font-size: 28rpx;
      color: $brand-light;
    }

    // 未设置状态：复用中性灰阶变量，保持风格统一
    &--unset {
      background: rgba(120, 140, 160, 0.1);
      border: 2rpx dashed rgba(120, 140, 160, 0.35);

      .limit-btn-text {
        color: $ink-sub;
        font-weight: 600;
      }
      .limit-btn-arrow {
        color: $ink-muted;
      }
    }

    // 点击反馈（微信小程序 hover-class）
    &--hover {
      opacity: 0.7;
      transform: scale(0.97);
    }
  }

  .over-badge {
    display: flex;
    align-items: center;
    gap: 6rpx;
    background: rgba(255, 107, 107, 0.12);
    border-radius: 20rpx;
    padding: 8rpx 18rpx;

    &-icon {
      font-size: 24rpx;
      line-height: 1;
    }
    &-text {
      font-size: 22rpx;
      color: $over;
      font-weight: 600;
    }

    // 月池突破：温和红色提示（默认样式）
    &--month {
      background: rgba(255, 107, 107, 0.12);
    }

    // 年池突破：更醒目——实心渐变 + 白字 + 脉冲缩放光晕
    &--year {
      background: linear-gradient(135deg, #ff6b6b, #ff3b3b);
      padding: 8rpx 20rpx;
      box-shadow: 0 6rpx 20rpx rgba(255, 59, 59, 0.35),
        inset 0 0 0 2rpx rgba(255, 255, 255, 0.4);
      animation: year-badge-pulse 1.4s ease-in-out infinite;

      .over-badge-text {
        color: #fff;
        font-weight: 800;
        font-size: 24rpx;
      }
      .over-badge-icon {
        filter: drop-shadow(0 0 4rpx rgba(255, 255, 255, 0.6));
      }
    }
  }

  @keyframes year-badge-pulse {
    0%,
    100% {
      box-shadow: 0 6rpx 20rpx rgba(255, 59, 59, 0.35),
        inset 0 0 0 2rpx rgba(255, 255, 255, 0.4);
      transform: scale(1);
    }
    50% {
      box-shadow: 0 8rpx 28rpx rgba(255, 59, 59, 0.55),
        inset 0 0 0 2rpx rgba(255, 255, 255, 0.5);
      transform: scale(1.04);
    }
  }

  /* 罐体 + HUD：一排小卡片在上，下方为左文案 + 右动画两列 */
  .jar-hud-area {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  /* 左文案 + 右动画：整块点击进入记账 */
  // 两列共用同一边长：左列高度 = 右侧动画边长，上下边缘严格对齐
  $jar-side: 240rpx;

  .jar-wrapper {
    position: relative;
    z-index: 1;
    // 上移让图片顶部压到 HUD 卡片下方，形成层叠覆盖
    margin-top: -32rpx;
    display: flex;
    flex-direction: row;
    align-items: center;
    width: 100%;
    gap: 8rpx;
    // 整块内边距：让左文案与右动画都不贴卡片边缘（按需调）
    padding: 8rpx 24rpx;
    box-sizing: border-box;
    cursor: pointer;

    &--hover {
      opacity: 0.86;
    }
  }
  .jar-copy {
    flex: 1;
    min-width: 0;
    height: calc($jar-side - 16rpx);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    // justify-content: center;
    margin-top: 20rpx;
  }
  .jar-brand {
    display: flex;
    align-items: center;
    gap: 10rpx;
  }
  .jar-brand-logo {
    flex: 0 0 80rpx;
    width: 80rpx;
    height: 80rpx;
  }
  .jar-brand-cn {
    font-size: 32rpx;
    font-weight: 700;
    color: $ink-title;
  }
  .jar-lead {
    font-size: 40rpx;
    font-weight: 700;
    line-height: 1.45;
    color: $ink-title;
  }
  .jar-slogan {
    max-width: 100%;
    font-size: 24rpx;
    line-height: 1.45;
    color: var(--ink3);
    margin-top: 16rpx;
  }
  .jar-anim {
    flex: 0 0 $jar-side;
    width: $jar-side;
    height: $jar-side;
  }
  // 横幅原图 800x360，按 750rpx 满屏宽等比换算约 338rpx 高
  $banner-h: 338rpx;
  /* 有今日记录时独占品牌区，分类横幅按 750rpx 满屏宽通栏轮播 */
  .jar-today {
    // 负 margin 抵消卡片外层 36rpx + jar-wrapper 内边距 24rpx，左边缘对齐屏幕 0
    flex: 0 0 750rpx;
    width: 750rpx;
    height: $banner-h;
    margin-left: -60rpx;
  }
  .jar-today-slide {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
  }
  /* 成品 3D 图：88% 宽居中显示，设计已合成底图+主体+投影 */
  .jar-today-icon {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 88%;
    height: auto;
  }
  .jar-bubble {
    position: absolute;
    z-index: 3;
    min-width: 96rpx;
    padding: 10rpx 18rpx;
    border: 2rpx solid rgba(255, 255, 255, 0.62);
    border-radius: 999rpx;
    background: linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.5),
      rgba(255, 255, 255, 0.16) 55%,
      rgba(116, 208, 255, 0.42)
    );
    backdrop-filter: blur(18rpx) saturate(180%);
    -webkit-backdrop-filter: blur(18rpx) saturate(180%);
    box-shadow: inset 0 2rpx 3rpx rgba(255, 255, 255, 0.9),
      inset 0 -3rpx 6rpx rgba(255, 255, 255, 0.22), 0 10rpx 30rpx rgba(31, 41, 55, 0.24),
      0 0 20rpx rgba(116, 208, 255, 0.45);
    text-align: center;
    animation: jar-bubble-float 2.6s ease-in-out infinite;
  }
  .jar-bubble-amt {
    position: relative;
    z-index: 1;
    color: #ffffff;
    font-size: 26rpx;
    font-weight: 700;
    line-height: 1.2;
    text-shadow: 0 2rpx 10rpx rgba(31, 41, 55, 0.55), 0 0 2rpx rgba(31, 41, 55, 0.35);
  }
  @keyframes jar-bubble-float {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-10rpx);
    }
  }

  /* 一排小卡片：整行撑满卡片内容区（左右与导航栏 36rpx 边距对齐） */
  .hud-row {
    position: relative;
    z-index: 10;
    display: flex;
    align-items: stretch;
    gap: 12rpx;
    width: 100%;
    // 与下方「左文案 + 右动画」的间距：调大则整块下移（两列始终一起动、保持对齐）
    margin-bottom: 36rpx;
  }

  /* 纸雕风格 HUD 小卡片：
     - 层叠纸张：底层纸(::before 偏移) + 面纸(本体) + 折角(::after)，三层 z 轴拉开
     - 纸张厚度：多层实心 box-shadow 累加出切面厚度，边缘阴影做层间遮挡
     - 手工纹理：极淡的对角纤维纹 + 纸张噪点，柔和纸色不刺眼 */
  .mini-card {
    position: relative;
    flex: 1;
    min-width: 0;
    // 不能用 overflow:hidden：金额/限额气泡绝对定位在卡片外下方，会被裁掉
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 18rpx 10rpx 16rpx;
    border-radius: 26rpx; // 大圆角纸片，柔和清新
    border: 0;
    background: #f4fbfd; // 纸面主色：清透冰蓝白（今日卡），池卡由 &--pool 覆盖成淡紫白

    /* 底层垫纸：向右下偏移露出一条边，做出「两张纸叠在一起」的厚度层次 */
    &::before {
      content: "";
      position: absolute;
      inset: 4rpx -6rpx -8rpx 6rpx;
      border-radius: 26rpx;
      background: #cfeaf5; // 垫纸用清透天蓝，露出部分像纸的侧切厚重影
      z-index: -1;
      pointer-events: none;
    }
    /* 右上折角：折纸翻起的一小块三角（面纸折起露出底层色 + 折痕阴影） */
    &::after {
      content: "";
      position: absolute;
      top: 0;
      right: 0;
      width: 0;
      height: 0;
      border-style: solid;
      border-width: 0 26rpx 26rpx 0;
      border-color: transparent #bfe2f2 transparent transparent; // 折角背面色：淡天蓝
      z-index: 2;
      pointer-events: none;
      filter: drop-shadow(-2rpx 2rpx 2rpx rgba(56, 132, 168, 0.16)); // 折角投影
    }

    /* 纸面纹理 + 顶面受光：斜向纤维细纹 + 极淡噪点 + 顶部高光，营造手工纸质感 */
    background-image: repeating-linear-gradient(
        45deg,
        rgba(80, 160, 190, 0.03) 0,
        rgba(80, 160, 190, 0.03) 1rpx,
        transparent 1rpx,
        transparent 5rpx
      ),
      linear-gradient(160deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0) 46%);
    /* 层间立体：底座实心色(纸厚) + 边缘阴影(层间遮挡) + 内高光(纸面受光) */
    box-shadow: inset 0 2rpx 0 rgba(255, 255, 255, 0.98),
      inset 0 0 0 1rpx rgba(130, 200, 225, 0.28),
      inset 0 -8rpx 12rpx -8rpx rgba(70, 140, 175, 0.14), 0 4rpx 0 #d6eef8,
      // 纸厚第 1 层切面
      0 8rpx 0 #c4e4f2,
      // 纸厚第 2 层切面
      0 12rpx 18rpx rgba(60, 135, 175, 0.14); // 整片纸投影

    /* 三张 HUD 卡：只显示各自的 CDN 背景图，其余装饰/文字/投影全部去掉。
       文字用 visibility:hidden（保留占位撑住卡片高度，背景图才能 cover 铺满）；
       垫纸/折角/进度条/气泡是绝对定位，用 display:none 不影响高度。 */
    &--amount,
    &--gauge {
      background-color: transparent;
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      box-shadow: none;

      &::before,
      &::after {
        display: none;
      }
      .mini-fill,
      .amount-tip {
        display: none;
      }
      // 恢复文字：深蓝 + 白描边，浮在插画背景上清晰可读
      .mini-label,
      .mini-name,
      .mini-sub,
      .mini-sub-seg {
        color: #2c6178;
        text-shadow: 0 1rpx 3rpx rgba(255, 255, 255, 0.95);
      }
      .mini-amount,
      .mini-pct {
        color: #14475e;
        text-shadow: 0 2rpx 6rpx rgba(255, 255, 255, 0.98);
      }
    }

    // 金额卡：PNG 白底改半透明，透出底下页面背景（文字不跟着透明）
    // 用原生 image 铺底并设 opacity，避免整卡 opacity 把文字也冲淡
    &--amount {
      background-image: none; // 去掉卡片自身的 PNG / 纸纹背景
      .amount-bg {
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        height: 100%;
        border-radius: 26rpx;
        opacity: 0.5; // 半透明，透出底下页面背景
        z-index: 0;
        pointer-events: none;
      }
      // 文字浮在半透明插画之上，保持清晰不透明
      .mini-label,
      .mini-amount {
        position: relative;
        z-index: 1;
      }
    }

    // 超支：金额与百分比转红（保留功能语义，仅去装饰）
    &.is-over {
      .mini-amount,
      .mini-pct {
        color: $over;
      }
    }
  }

  /* 横向填充层：一条叠在纸卡上的染色纸带，宽度 = 进度百分比。
     右侧切边 + 下方厚度阴影做出「纸带压在纸面上」的层叠感 */
  .mini-fill {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    z-index: 0;
    border-radius: 26rpx 6rpx 6rpx 26rpx; // 左端贴合卡片大圆角，右端为裁切纸边
    box-shadow: inset 0 2rpx 0 rgba(255, 255, 255, 0.5),
      inset 0 -3rpx 4rpx -2rpx rgba(40, 70, 68, 0.18), 2rpx 0 0 rgba(255, 255, 255, 0.35);
    transition: width 0.8s cubic-bezier(0.34, 1.2, 0.64, 1);
  }
  /* 未设限额：填充循环跑动 */
  .mini-fill.loop-fill {
    transition: none;
    width: 0;
    animation: bar-loop-kf 10s ease-in-out infinite;
    will-change: width;
  }

  .mini-body,
  .mini-label,
  .mini-amount,
  .mini-name,
  .mini-pct,
  .mini-sub {
    position: relative;
    z-index: 1;
  }
  .mini-body {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
  }
  .mini-label {
    font-size: 20rpx;
    color: $ink-muted;
    font-weight: 600;
    display: block;
  }
  .mini-amount {
    font-size: 38rpx;
    font-weight: 900;
    color: var(--ink2);
    letter-spacing: -1rpx;
    line-height: 1.2;
    word-break: break-all;
    display: block;
    margin: 2rpx 0 4rpx;
    &.tappable {
      cursor: pointer;
    }
  }
  .mini-name {
    font-size: 20rpx;
    color: $ink-sub;
    font-weight: 700;
    display: block;
  }
  .mini-pct {
    font-size: 34rpx;
    font-weight: 900;
    color: var(--ink2);
    line-height: 1.25;
    display: block;
  }
  .mini-sub {
    font-size: 20rpx;
    color: $ink-sub;
    font-weight: 500;
    /* 金额信息完整展示：flex 换行，两段金额各作整体居中，一行放不下自动折到下一行 */
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 0 6rpx;
    width: 100%;
    letter-spacing: 0.2rpx;
    line-height: 1.35;
    .mini-sub-seg {
      /* 一段（已用 ¥X / 额度 ¥Y）作为整体，数字不会被拆到两行 */
      white-space: nowrap;
    }
    &.tappable {
      cursor: pointer;
    }
    &--muted {
      opacity: 0.7;
    }
  }

  /* 气泡：向下弹到动画区，做成一张浅绿手工纸标签（切角 + 纸厚 + 折痕 + 投影），无玻璃模糊 */
  .amount-tip {
    position: absolute;
    left: 0;
    top: 100%;
    margin-top: 12rpx;
    z-index: 30;
    padding: 12rpx 22rpx;
    border-radius: 16rpx;
    display: inline-flex;
    align-items: center;
    background: #e8f9f2;
    background-image: repeating-linear-gradient(
      45deg,
      rgba(60, 180, 140, 0.04) 0,
      rgba(60, 180, 140, 0.04) 1rpx,
      transparent 1rpx,
      transparent 5rpx
    );
    animation: tip-pop-kf 0.3s cubic-bezier(0.22, 1, 0.36, 1);
    border: 1rpx solid rgba(120, 210, 175, 0.5);
    box-shadow: inset 0 2rpx 0 rgba(255, 255, 255, 0.95), 0 3rpx 0 #c6efe0,
      0 8rpx 14rpx rgba(50, 160, 125, 0.16);
    &::after {
      // 左上折角
      content: "";
      position: absolute;
      top: 0;
      left: 0;
      border-style: solid;
      border-width: 16rpx 16rpx 0 0;
      border-color: #cdf2e4 transparent transparent transparent;
      filter: drop-shadow(2rpx 2rpx 1rpx rgba(50, 160, 125, 0.15));
    }

    &-value {
      font-size: 30rpx;
      font-weight: 900;
      color: #2f946f;
      letter-spacing: -1rpx;
      word-break: break-all;
      white-space: nowrap;
    }
  }

  @keyframes tip-pop-kf {
    from {
      opacity: 0;
      transform: translateY(-16rpx) scale(0.92);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
  @keyframes bar-loop-kf {
    0% {
      width: 0%;
    }
    100% {
      width: 100%;
    }
  }

  /* 今日消费：外框只负责上移压住轮播，自身无背景、宽度满屏 */
  .stats-panel {
    position: relative;
    z-index: 5;
    margin: -56rpx -56rpx 0;
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  .stats-title {
    font-size: 22rpx;
    color: $ink-muted;
    font-weight: 600;
    display: block;
    margin-bottom: 16rpx;
  }
  .stats-cats {
    width: 100%;
    white-space: nowrap;
    padding: 8rpx 32rpx;
    background: transparent;
  }
  .stats-cat-card {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    gap: 20rpx;
    width: 260rpx;
    height: 92rpx;
    margin-right: 16rpx;
    padding: 14rpx 16rpx;
    border: 2rpx solid rgba(255, 255, 255, 0.62);
    border-radius: 24rpx;
    background: linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.5),
      rgba(255, 255, 255, 0.16) 55%,
      rgba(116, 208, 255, 0.3)
    );
    backdrop-filter: blur(18rpx) saturate(180%);
    -webkit-backdrop-filter: blur(18rpx) saturate(180%);
    box-shadow: inset 0 2rpx 3rpx rgba(255, 255, 255, 0.9),
      inset 0 -3rpx 6rpx rgba(255, 255, 255, 0.22);
    box-sizing: border-box;
    opacity: 0.72;
    vertical-align: middle;
    transition: opacity 0.25s ease, border-color 0.25s ease;
  }
  .stats-cat-card:last-child {
    margin-right: 0;
  }
  .stats-cat-card--active {
    opacity: 1;
    border-color: rgba(255, 255, 255, 0.98);
    background: linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.72),
      rgba(255, 255, 255, 0.4) 55%,
      rgba(184, 212, 247, 0.5)
    );
    box-shadow: inset 0 2rpx 4rpx rgba(255, 255, 255, 0.95),
      inset 0 0 14rpx rgba(255, 255, 255, 0.65);
  }
  .stats-cat-img {
    /* 图标必须 ≤ 卡片内容高（92rpx − 上下 padding 14×2 = 64rpx），否则溢出裁切 */
    flex: 0 0 64rpx;
    width: 64rpx;
    height: 64rpx;
    border-radius: 14rpx;
  }
  .stats-cat-img--ph {
    display: flex;
    align-items: center;
    justify-content: center;
    color: $sj-g7;
    flex: 0 0 64rpx;
    width: 64rpx;
    height: 64rpx;
    font-size: 30rpx;
    font-weight: 700;
  }
  .stats-cat-info {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
  }
  .stats-cat-name {
    max-width: 100%;
    color: $ink-title;
    font-size: 24rpx;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .stats-cat-amount {
    margin-top: 6rpx;
    color: $sj-g6;
    font-size: 26rpx;
    font-weight: 700;
  }
  .stats-cat-card--over .stats-cat-amount {
    color: $over;
  }

  /* 全屏大图预览：下拉展开、上滑/点击收起 */
  .preview-mask {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 9999;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: rgba(8, 20, 36, 0.86);
    backdrop-filter: blur(20rpx);
    -webkit-backdrop-filter: blur(20rpx);
  }
  .preview-stage {
    position: relative;
    width: 100%;
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .preview-image {
    width: 100%;
    height: 100%;
  }
  .preview-bubble {
    z-index: 2;
  }
  .preview-caption {
    width: 100%;
    padding: 40rpx 32rpx calc(40rpx + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8rpx;
  }
  .preview-caption-name {
    font-size: 30rpx;
    font-weight: 700;
    color: #ffffff;
  }
  .preview-caption-amount {
    font-size: 48rpx;
    font-weight: 900;
    color: #ffffff;
  }
  .preview-caption-tip {
    margin-top: 12rpx;
    font-size: 22rpx;
    color: rgba(255, 255, 255, 0.6);
  }
}
</style>
