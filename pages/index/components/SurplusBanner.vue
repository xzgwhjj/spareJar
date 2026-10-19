<template>
  <!-- 待：如果结余未分配，小狗手撑在卡片上露出一个头，然后小狗右边有三个快捷按钮，或者卡片弄成有卡片头的那种，下面是一个圆角长方形，头部是有颜色或者花纹图案的，然后和小狗有重叠的卡片换成白色，然后黄色改成绿色；如果结余已经分配完成了，左上角一个小狗图趴着，然后小狗右边去掉三个快捷按钮。 -->
  <view class="surplus-banner banner-in" data-cmp="SurplusBanner">
    <view class="surplus-card">
      <view class="surplus-content-glow" />

      <!-- 左上：a 图片 + b 标签 -->
      <image
        class="surplus-avatar"
        :src="cdn('/app_static/images/icon_surplus.png')"
        mode="aspectFit"
      />

      <!-- c / d / f + e：小圆角矩形 + 大圆角矩形 -->
      <view class="surplus-folder">
        <view class="alloc-tab-row">
          <view class="alloc-tab-spacer"> </view>
          <view class="alloc-tabs">
            <view
              v-for="(c, i) in visibleAlloc"
              :key="c.id"
              class="alloc-tab"
              :class="{
                chosen: applied === c.id,
                loading: applying,
                disabled: chipDisabled(c.id),
              }"
              @tap="handleChip(c.id)"
              :style="{
                borderRadius:
                  i === 0
                    ? '20rpx 8rpx 0 20rpx'
                    : i === visibleAlloc.length - 1
                    ? '8rpx 20rpx 0 8rpx'
                    : '8rpx 8rpx 0 8rpx',
              }"
            >
              <text class="alloc-tab-label">{{ c.label }}</text>
              <view class="surplus-tab-indicator"></view>
            </view>
          </view>
        </view>

        <!-- e：底部内容区 -->
        <view class="surplus-body">
          <view class="surplus-body-content">
            <!-- 标题 / 金额 / 副信息：各自一行，竖排 -->
            <view class="surplus-main">
              <view class="surplus-title-row">
                <view class="surplus-dot" />
                <text class="surplus-title-text">{{ poolTitle }}</text>
              </view>
              <view class="surplus-amount-row">
                <text class="surplus-plus">¥</text>
                <text class="surplus-num">{{ poolMainText }}</text>
              </view>
              <view class="surplus-sub-row">
                <text class="surplus-sub-text">{{ poolSubText }}</text>
              </view>
            </view>
            <!-- 第二行：左=昨日结余，右=分配管理 -->
            <view class="surplus-bottom-row">
              <view class="surplus-yesterday-row">
                <text class="surplus-yesterday-text">{{ yesterdayLine }}</text>
              </view>
              <view class="surplus-actions">
                <view class="alloc-btn" @click="goAlloc">
                  <text class="alloc-btn-text">分配管理</text>
                  <!-- 待：微玻璃效果的右箭头 -->
                  <text class="alloc-btn-arrow">›</text>
                </view>
              </view>
            </view>
          </view>
          <view
            v-if="appliedChip"
            class="surplus-applied"
            :style="{
              background: appliedChip.color + '18',
              borderColor: appliedChip.color + '40',
              color: appliedChip.color,
            }"
          >
            <image
              v-if="appliedChip.icon"
              class="applied-icon"
              :src="appliedChip.icon"
              mode="aspectFit"
            />
            <text v-else>{{ appliedChip.emoji }}</text>
            已设为{{ appliedChip.label }} ✓
          </view>
        </view>
      </view>
    </view>
    <!-- 芯片转出弹窗 -->
    <view v-if="chipModal" class="chip-mask" @tap="closeChipModal">
      <view class="chip-sheet" @tap.stop>
        <view class="chip-sheet-head">
          <text class="chip-sheet-title">{{ chipModalTitle }}</text>
          <text class="chip-sheet-close" @tap="closeChipModal">✕</text>
        </view>

        <view v-if="chipModal === 'wish'" class="chip-wish-list">
          <view
            v-for="w in chipWishes"
            :key="w._id"
            class="chip-wish-item"
            :class="{ active: chipWishId === w._id }"
            @tap="chipWishId = w._id"
          >
            <text>{{ w.name }}</text>
            <text class="chip-wish-sub">已存 ¥{{ formatFen(w.saved_amount || 0) }}</text>
          </view>
          <view v-if="!chipWishes.length" class="chip-empty"
            >暂无心愿，请先到心愿页创建</view
          >
        </view>

        <view class="chip-amount-block">
          <view class="chip-amount-head">
            <text class="chip-amount-label">转出金额</text>
            <text class="chip-quick" @tap="setChipMax()">全部</text>
          </view>
          <view class="chip-amount-row">
            <text class="chip-cny">¥</text>
            <input
              :key="chipInputKey"
              class="chip-input"
              type="digit"
              :value="chipAmountInput"
              :focus="chipInputFocus"
              :cursor="chipInputCursor"
              @input="onChipAmountInput"
              @blur="onChipInputBlur"
              placeholder="0.00"
            />
            <text class="chip-max">/ 最多 ¥{{ formatFen(chipMaxFen) }}</text>
          </view>
          <slider
            :key="chipSliderKey"
            class="chip-slider"
            :value="chipAmountYuan"
            :min="0"
            :max="chipMaxYuan"
            :step="1"
            activeColor="#25cc5d"
            backgroundColor="rgba(194,242,200,0.3)"
            blockColor="#25cc5d"
            @changing="onChipSliderChanging"
            @change="onChipSlider"
          />
        </view>

        <view
          class="chip-confirm"
          :class="{ loading: chipTransferring }"
          @tap="confirmChipModal"
        >
          <text>{{ chipTransferring ? "处理中…" : "确认转出" }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { useUserStore } from "@/stores/user.js";
import { cdn } from "@/utils/cdn.js";
import { formatFen } from "@/utils/money.js";
import { todayDateKey } from "@/utils/date.js";
import { computed, ref, onMounted, onUnmounted, watch } from "vue";

const {
  pendingSurplusFen,
  monthPoolRemainingFen,
  yearPoolRemainingFen,
  pendingRolloverFen,
  poolDisplay,
  state,
  confirmSurplusRolloverAction,
  loadPendingAllocationAction,
  refreshTodayDashboard,
  transferBudgetOutAction,
  depositSavingsFromSurplusAction,
  depositWishFromSurplusAction,
  checkLoggedIn,
} = useUserStore();
const yesterdaySurplusText = computed(() => formatFen(pendingSurplusFen.value));

// 与盈余分配页共用同一数据源：进入首页时拉取一次待分配结余
onMounted(() => {
  if (checkLoggedIn()) loadPendingAllocationAction();
});

// 兜底：组件卸载时确保恢复 tabbar（避免弹窗未关就离开页面导致 tabbar 失踪）
onUnmounted(() => {
  uni.$emit("show-tabbar");
});

// 维度感知
const dim = computed(() => (state.settings && state.settings.limit_dim) || "day");
const isDayDim = computed(() => dim.value === "day");
const periodType = computed(() =>
  dim.value === "year" ? "year" : dim.value === "month" ? "month" : null
);
const periodKey = computed(() => {
  const dk = todayDateKey();
  return dim.value === "year"
    ? dk.slice(0, 4)
    : dim.value === "month"
    ? dk.slice(0, 7)
    : null;
});

// —— 资金池展示（按视图）：月/年=池剩余，日=滚存累积；统一用 store 的 poolDisplay（与 BudgetGaugeCard/surplus-alloc 同源）——
const poolTitle = computed(() => poolDisplay.value.title);
const poolMainText = computed(() => poolDisplay.value.main);
const poolSubText = computed(() => poolDisplay.value.sub);

// 昨日结余行：日维度有“待处理”抉择；月/年维度自动留用，提示“已归入月池/年池”
const periodPoolName = computed(() => (dim.value === "year" ? "年池" : "月池"));
const yesterdayLine = computed(() => {
  if (isDayDim.value) {
    return pendingSurplusFen.value > 0
      ? `昨日结余 ¥${yesterdaySurplusText.value} 待处理`
      : "昨日无待处理结余";
  }
  return pendingSurplusFen.value > 0
    ? `昨日结余 ¥${yesterdaySurplusText.value} 已归入${periodPoolName.value}`
    : "昨日无结余";
});

// 三个快捷操作始终展示；月/年维度“次日”不可操作（结余归入月池/年池，不滚入次日）
const visibleAlloc = computed(() => QUICK_ALLOC);

// 无昨日结余时禁用全部；月/年维度禁用“次日”滚入（保留展示，点击给提示）
const hasSurplus = computed(() => pendingSurplusFen.value > 0);
const chipDisabled = (id) => {
  if (!hasSurplus.value) return true;
  if (id === "carry" && !isDayDim.value) return true;
  return false;
};
const chipHint = (id) => {
  if (!hasSurplus.value) return "暂无昨日结余可转入";
  if (id === "carry" && !isDayDim.value)
    return "月/年维度不滚入次日，结余已归入月池/年池";
  return "";
};

/** 单个 tab 动画占全周期的 1/3，12s 一轮 */
const TAB_CYCLE_S = 12;
const TAB_SLOT_S = TAB_CYCLE_S / 3;
const QUICK_ALLOC = [
  {
    id: "pool",
    icon: cdn("/app_static/images/icon_save_to_pool.png"),
    label: "存款池",
    hint: "长期",
    color: "#93c5fd",
    glow: "rgba(147, 197, 253, 0.35)",
  },
  {
    id: "carry",
    icon: cdn("/app_static/images/con_rollover_quota.png"),
    label: "次日",
    hint: "滚入",
    color: "#89e59c",
    glow: "rgba(137, 229, 155, 0.35)",
  },
  {
    id: "wish",
    icon: cdn("/app_static/images/icon_save_to_wish.png"),
    label: "心愿",
    hint: "攒",
    color: "#fcd34d",
    glow: "rgba(252, 211, 77, 0.35)",
  },
];

const applied = ref("");
const appliedChip = computed(() => QUICK_ALLOC.find((c) => c.id === applied.value));
const applying = ref(false);

// 快捷芯片：carry=整笔滚入次日(无金额,直接确认)；pool/wish=弹出金额/须填项弹窗
const handleChip = async (id) => {
  if (!checkLoggedIn()) {
    uni.navigateTo({
      url: "/pages/login/login?redirect=" + encodeURIComponent("/pages/index/index"),
    });
    return;
  }
  if (applying.value) return;
  if (chipDisabled(id)) {
    const hint = chipHint(id);
    if (hint) uni.showToast({ title: hint, icon: "none" });
    return;
  }
  if (id === "carry") {
    // 滚入次日：无金额/须填项，直接整笔确认
    applying.value = true;
    try {
      await confirmSurplusRolloverAction("confirm");
      applied.value = id;
    } catch (e) {
      uni.showToast({ title: (e && e.message) || "操作失败", icon: "none" });
    } finally {
      applying.value = false;
    }
    return;
  }
  // pool/wish：弹出金额/须填项弹窗
  openChipModal(id);
};

// —— 芯片转出弹窗 ----
const chipModal = ref(""); // '' | 'pool' | 'wish'
const chipTransferring = ref(false);
const chipWishes = computed(() => (Array.isArray(state.wishes) ? state.wishes : []));
// 转出上限：月/年=期间池剩余（与 BudgetGaugeCard / surplus-alloc 同源），日=滚存累积 P
const chipMaxFen = computed(() => {
  if (dim.value === "month") return monthPoolRemainingFen.value;
  if (dim.value === "year") return yearPoolRemainingFen.value;
  return pendingRolloverFen.value || 0;
});
const chipMaxYuan = computed(() => Math.floor(chipMaxFen.value / 100));
const chipModalTitle = computed(() =>
  chipModal.value === "pool" ? "转入存款池" : "存入心愿"
);
const chipAmountYuan = ref(0);
const chipAmountInput = ref("");
const chipWishId = ref("");
// 输入框强制刷新相关：小程序 :value 在“清洗后值与上次相同”时不重渲染，用 key 强制刷新
const chipInputKey = ref(0);
const chipInputFocus = ref(false);
const chipInputCursor = ref(-1);
// 清洗金额：仅「数字+一位小数点」、最多两位小数、不超过上限；返回 {text, num(元)}
const sanitizeChip = (raw) => {
  let s = String(raw == null ? "" : raw).replace(/[^\d.]/g, "");
  const firstDot = s.indexOf(".");
  if (firstDot >= 0) s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, "");
  const dotIdx = s.indexOf(".");
  if (dotIdx >= 0 && s.length - dotIdx - 1 > 2) s = s.slice(0, dotIdx + 3);
  let num = parseFloat(s);
  if (!isFinite(num) || num < 0) num = 0;
  const maxYuan = chipMaxFen.value / 100;
  if (num > maxYuan) {
    num = maxYuan;
    s = formatFen(chipMaxFen.value);
  }
  return { text: s, num };
};
// 程序化设置（默认值等）：直接设值 + 同步滑条
const applyChipAmount = (raw) => {
  const { text, num } = sanitizeChip(raw);
  chipAmountInput.value = text;
  chipAmountYuan.value = Math.floor(num);
};
const openChipModal = (id) => {
  chipModal.value = id;
  // 弹窗打开时隐藏 tabbar，避免遮罩（在 scroll-view 内 fixed 覆盖不全）导致误触底部 tabbar 跳转
  uni.$emit("hide-tabbar");
  chipInputFocus.value = false; // 打开时不自动弹出键盘
  chipWishId.value = chipWishes.value.length ? chipWishes.value[0]._id : "";
  // 默认填“昨日结余”（到分，且不超过上限）
  applyChipAmount(pendingSurplusFen.value / 100);
};
const closeChipModal = () => {
  chipModal.value = "";
  uni.$emit("show-tabbar");
};
// 输入框：清洗 + 若被纠正则用 :key 强制刷新显示，并保持聚焦/光标
const onChipAmountInput = (e) => {
  const raw = String(e.detail.value == null ? "" : e.detail.value);
  const { text, num } = sanitizeChip(raw);
  chipAmountYuan.value = Math.floor(num);
  if (text !== raw) {
    chipAmountInput.value = text;
    chipInputCursor.value = text.length;
    chipInputFocus.value = true;
    chipInputKey.value += 1;
  } else {
    chipAmountInput.value = text;
  }
};
const onChipInputBlur = () => {
  chipInputFocus.value = false;
};
// 拖动中：只更新显示数字，不动 :value
// （小程序 slider 在拖动时频繁 setData value 会与原生手势竞争，导致滑块 thumb 停在旧位置）
const onChipSliderChanging = (e) => {
  let v = Math.floor(Number(e.detail.value) || 0);
  if (v < 0) v = 0;
  if (v > chipMaxYuan.value) v = chipMaxYuan.value;
  chipAmountInput.value = v ? String(v) : "";
};
// 松手：整数元粒度，同步滑块位置与数字
const onChipSlider = (e) => {
  let v = Math.floor(Number(e.detail.value) || 0);
  if (v < 0) v = 0;
  if (v > chipMaxYuan.value) v = chipMaxYuan.value;
  chipAmountYuan.value = v;
  chipAmountInput.value = v ? String(v) : "";
};
// 小程序 slider 在手势/编程设值后 thumb 可能不更新；chipAmountYuan 一变就重渲染滑块，保证滑块与数值永远一致
const chipSliderKey = ref(0);
watch(chipAmountYuan, () => {
  chipSliderKey.value += 1;
});
// 全部：取满上限（到分）
const setChipMax = () => {
  chipAmountInput.value = formatFen(chipMaxFen.value);
  chipAmountYuan.value = chipMaxYuan.value;
};

const confirmChipModal = async () => {
  if (chipTransferring.value) return;
  const amtFen = Math.round((Number(chipAmountInput.value) || 0) * 100);
  if (amtFen <= 0) {
    uni.showToast({ title: "请输入金额", icon: "none" });
    return;
  }
  if (amtFen > chipMaxFen.value) {
    uni.showToast({ title: "超过可转出金额", icon: "none" });
    return;
  }
  const yuan = amtFen / 100;
  try {
    chipTransferring.value = true;
    if (!isDayDim.value) {
      // 月/年：从期间池转出（离开预算，重算日节奏/结转）
      const targetType = chipModal.value === "pool" ? "savings_pool" : "wish";
      const tid = chipModal.value === "wish" ? chipWishId.value : null;
      if (chipModal.value === "wish" && !tid) throw new Error("请选择心愿");
      await transferBudgetOutAction(
        periodType.value,
        periodKey.value,
        targetType,
        tid,
        yuan,
        "盈余分配"
      );
      await refreshTodayDashboard(true);
    } else if (chipModal.value === "pool") {
      // 日：从结余池部分转入存款池
      await depositSavingsFromSurplusAction(yuan, "盈余分配");
      await loadPendingAllocationAction();
    } else {
      if (!chipWishId.value) throw new Error("请选择心愿");
      await depositWishFromSurplusAction(chipWishId.value, yuan, "盈余分配");
      await loadPendingAllocationAction();
    }
    applied.value = chipModal.value;
    uni.showToast({ title: "已转出", icon: "success" });
    closeChipModal();
  } catch (e) {
    uni.showToast({ title: (e && e.message) || "操作失败", icon: "none" });
  } finally {
    chipTransferring.value = false;
  }
};

const allocTabStyle = (c, index) => ({
  "--tab-color": c.color,
  "--tab-glow": c.glow,
  animationDelay: `${index * TAB_SLOT_S}s`,
});

const goAlloc = () => {
  if (!checkLoggedIn()) {
    uni.navigateTo({
      url:
        "/pages/login/login?redirect=" +
        encodeURIComponent("/pages/surplus-alloc/surplus-alloc"),
    });
    return;
  }
  uni.navigateTo({ url: "/pages/surplus-alloc/surplus-alloc" });
};
</script>

<style scoped lang="scss">
/* ===== SCSS 变量 ===== */
$radius-card: 48rpx;

.surplus-banner {
  margin: 30rpx 32rpx 0;
  position: relative;
}

.surplus-card {
  border-radius: $radius-card;
  background: linear-gradient(
    160deg,
    rgba(37, 204, 93, 0.09) 0%,
    rgba(79, 217, 116, 0.05) 35%,
    rgba(255, 255, 255, 0.95) 75%,
    #ffffff 100%
  );
  border: 3rpx solid rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(64rpx) saturate(1.5);
  -webkit-backdrop-filter: blur(64rpx) saturate(1.5);
  box-shadow: 0 10rpx 40rpx rgba(var(--g5), 0.1), 0 2rpx 10rpx rgba(0, 0, 0, 0.04),
    inset 0 1.5rpx 0 rgba(255, 255, 255, 0.96);
  overflow: visible;
  position: relative;
  padding: 30rpx 24rpx 0 24rpx;

  .surplus-content-glow {
    position: absolute;
    top: -60rpx;
    left: -40rpx;
    width: 320rpx;
    height: 200rpx;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(137, 229, 155, 0.12), transparent 70%);
    pointer-events: none;
  }
}

/* ── 左上 a + b ── */

.surplus-avatar {
  width: 150rpx;
  height: 81rpx;
  position: absolute;
  top: 30rpx;
  left: 50rpx;
  z-index: 20;
}

/* ── c / d / f + e ── */
.surplus-folder {
  position: relative;
}

.alloc-tab-row {
  display: flex;
  align-items: flex-end;
  padding: 0 4rpx;
  margin-bottom: -2rpx;
  position: relative;
  z-index: 2;

  .alloc-tab-spacer {
    flex: 1;
    min-width: 0;
  }

  .alloc-tabs {
    display: flex;
    align-items: flex-end;
    // gap: 12rpx;
    flex-shrink: 0;
  }
}

/* 小圆角矩形：初始贴在大矩形顶部，循环上浮 + 亮边框 */
.alloc-tab {
  width: 144rpx;
  height: 72rpx;
  border-radius: 20rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2rpx;
  padding: 8rpx 12rpx;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(32rpx);
  -webkit-backdrop-filter: blur(32rpx);
  border: 2rpx solid rgba(255, 255, 255, 0.7);
  border: 3rpx solid rgba(37, 204, 93, 0.15);
  border-bottom: none;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04), inset 0 2rpx 0 rgba(255, 255, 255, 0.88);
  transform: translateY(0);
  // animation: alloc-tab-pulse 12s ease-in-out infinite;
  transition: background 0.18s, border-color 0.18s;
  will-change: transform, border-color, box-shadow;

  &.chosen {
    // background: rgba(255, 255, 255, 0.88);
    background: rgba(255, 255, 255, 0.92);
    border-color: rgba(37, 204, 93, 0.3);
    border-bottom: 3rpx solid rgba(255, 255, 255, 0.92);
    z-index: 3;

    .alloc-tab-label {
      font-weight: 700;
      color: var(--ink-deep);
    }
  }

  &.disabled {
    opacity: 0.4;
    filter: grayscale(0.5);
  }

  &-label {
    font-size: 24rpx;
    font-weight: 600;
    color: var(--ink3);
    white-space: nowrap;
    position: relative;
    z-index: 1;
    transition: color 0.18s;
  }
}

/*
 * 12s 一轮，每个 tab delay 错开 4s
 * 在各自 4s 窗口内：上升(0-10%) → 停住(10-18%) → 下降(18-28%) → 静止(28-33.33%)
 */
@keyframes alloc-tab-pulse {
  0%,
  33.33%,
  100% {
    transform: translateY(0);
    border-color: rgba(255, 255, 255, 0.75);
    box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04), inset 0 2rpx 0 rgba(255, 255, 255, 0.88);
  }

  6% {
    transform: translateY(-8rpx);
    border-color: rgba(255, 255, 255, 0.88);
    box-shadow: 0 0 20rpx var(--tab-glow), inset 0 2rpx 0 rgba(255, 255, 255, 0.9);
  }

  10%,
  16% {
    transform: translateY(-16rpx);
    border-color: var(--tab-color);
    box-shadow: 0 0 32rpx var(--tab-glow), 0 8rpx 24rpx rgba(0, 0, 0, 0.06),
      inset 0 2rpx 0 rgba(255, 255, 255, 0.95);
  }

  24% {
    transform: translateY(-8rpx);
    border-color: rgba(255, 255, 255, 0.88);
    box-shadow: 0 0 20rpx var(--tab-glow), inset 0 2rpx 0 rgba(255, 255, 255, 0.9);
  }

  28% {
    transform: translateY(0);
    border-color: rgba(255, 255, 255, 0.75);
    box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04), inset 0 2rpx 0 rgba(255, 255, 255, 0.88);
  }
}

/* e：大圆角矩形 */
.surplus-body {
  position: relative;
  border-radius: 32rpx;
  padding: 28rpx;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16rpx 20rpx;
  background: rgba(255, 255, 255, 0.46);
  backdrop-filter: blur(44rpx);
  -webkit-backdrop-filter: blur(44rpx);
  border: 2rpx solid rgba(255, 255, 255, 0.7);
  border: 2rpx solid rgba(255, 255, 255, 0.68);
  box-shadow: 0 8rpx 48rpx rgba(var(--g5), 0.1), inset 0 3rpx 0 rgba(255, 255, 255, 0.88),
    inset 0 -2rpx 0 rgba(var(--g5), 0.06);

  .surplus-body-content {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 14rpx;
    padding: 28rpx 20rpx 22rpx 20rpx;
    position: relative;
    background: rgba(255, 255, 255, 0.3);

    /* 标题 / 金额 / 副信息：各自一行，竖排 */
    .surplus-main {
      display: flex;
      flex-direction: column;
      min-width: 0;

      .surplus-title-row {
        display: flex;
        align-items: center;
        gap: 10rpx;
        margin-bottom: 8rpx;

        .surplus-dot {
          width: 12rpx;
          height: 12rpx;
          border-radius: 50%;
          background: var(--g5);
          flex-shrink: 0;
          box-shadow: 0 0 12rpx rgba(37, 204, 93, 0.55);
        }
        .surplus-title-text {
          font-size: 22rpx;
          font-weight: 700;
          color: var(--ink2);
          letter-spacing: 0.6rpx;
        }
      }

      .surplus-amount-row {
        display: flex;
        align-items: baseline;
        gap: 8rpx;

        .surplus-plus {
          font-size: 36rpx;
          color: var(--g5);
          font-weight: 800;
          flex-shrink: 0;
        }
        .surplus-num {
          font-size: 76rpx;
          font-weight: 900;
          color: var(--ink-deep);
          letter-spacing: -3rpx;
          line-height: 1.05;
        }
      }

      .surplus-sub-row {
        margin-top: 10rpx;

        .surplus-sub-text {
          font-size: 20rpx;
          color: var(--ink3);
          font-weight: 600;
        }
      }
    }

    /* 第二行：左=昨日结余，右=分配管理 */
    .surplus-bottom-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16rpx;
    }
    .surplus-yesterday-row {
      flex: 1 1 auto;
      min-width: 0;
    }
    .surplus-yesterday-text {
      font-size: 22rpx;
      color: var(--g5);
      font-weight: 700;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }
}

/* 芯片转出弹窗 */
.chip-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(15, 28, 20, 0.4);
  z-index: 999;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.chip-sheet {
  width: 100%;
  max-height: 80vh;
  background: #fff;
  border-radius: 48rpx 48rpx 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.chip-sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 36rpx 48rpx 28rpx;
  border-bottom: 2rpx solid rgba(15, 28, 20, 0.06);
}
.chip-sheet-title {
  font-size: 30rpx;
  font-weight: 800;
  color: #0f1c14;
}
.chip-sheet-close {
  font-size: 32rpx;
  color: #9bb8a8;
  padding: 8rpx 16rpx;
  cursor: pointer;
}
.chip-wish-list {
  max-height: 200rpx;
  overflow-y: auto;
  padding: 20rpx 40rpx;
}
.chip-wish-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx;
  border-radius: 24rpx;
  cursor: pointer;
  font-size: 28rpx;
  font-weight: 600;
  color: #3a5244;
}
.chip-wish-item.active {
  background: rgba(37, 204, 93, 0.1);
  color: #25cc5d;
}
.chip-wish-sub {
  font-size: 22rpx;
  color: #9bb8a8;
}
.chip-empty {
  text-align: center;
  padding: 40rpx 0;
  font-size: 26rpx;
  color: #9bb8a8;
}
.chip-amount-block {
  padding: 32rpx 48rpx 0;
  border-top: 2rpx solid rgba(15, 28, 20, 0.06);
}
.chip-amount-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}
.chip-amount-label {
  font-size: 26rpx;
  font-weight: 700;
  color: #3a5244;
}
.chip-quick {
  font-size: 24rpx;
  font-weight: 700;
  color: #25cc5d;
  padding: 8rpx 28rpx;
  border-radius: 999rpx;
  background: rgba(37, 204, 93, 0.1);
  cursor: pointer;
}
.chip-amount-row {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}
.chip-cny {
  font-size: 44rpx;
  font-weight: 800;
  color: #0f1c14;
}
.chip-input {
  flex: 1;
  font-size: 56rpx;
  font-weight: 900;
  color: #0f1c14;
  border: none;
  background: transparent;
}
.chip-max {
  font-size: 24rpx;
  color: #9bb8a8;
}
.chip-slider {
  margin: 20rpx 0 8rpx;
}
.chip-confirm {
  margin: 48rpx 48rpx calc(env(safe-area-inset-bottom) + 24rpx);
  padding: 26rpx;
  border-radius: 32rpx;
  background: linear-gradient(135deg, #4fd974, #25cc5d);
  text-align: center;
  color: #fff;
  font-size: 28rpx;
  font-weight: 800;
  cursor: pointer;
}
.chip-confirm.loading {
  opacity: 0.6;
}

.surplus-applied {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  border-radius: 20rpx;
  border: 2rpx solid;
  padding: 6rpx 18rpx;
  font-size: 19rpx;
  font-weight: 700;
  width: 100%;

  .applied-icon {
    width: 26rpx;
    height: 26rpx;
    flex-shrink: 0;
  }
}

.surplus-actions {
  display: flex;
  align-items: flex-end;
  flex-direction: column;
  gap: 16rpx;
  margin-left: auto;
  flex-shrink: 0;

  .alloc-btn {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10rpx;
    padding: 18rpx 36rpx;
    border-radius: 40rpx;
    border: none;
    outline: none;
    cursor: pointer;
    background: linear-gradient(135deg, var(--g5), var(--g4));
    box-shadow: 0 10rpx 36rpx rgba(37, 204, 93, 0.35),
      inset 0 2rpx 0 rgba(255, 255, 255, 0.22);
    transition: transform 0.15s, box-shadow 0.15s;

    &:active {
      transform: scale(0.96);
      box-shadow: 0 4rpx 16rpx rgba(37, 204, 93, 0.25);
    }

    &-text {
      font-size: 24rpx;
      font-weight: 800;
      color: #fff;
      letter-spacing: 0.4rpx;
    }

    &-arrow {
      font-size: 22rpx;
      color: #fff;
    }
  }
}
</style>
