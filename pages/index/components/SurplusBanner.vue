<template>
  <!-- 待：如果结余未分配，小狗手撑在卡片上露出一个头，然后小狗右边有三个快捷按钮，或者卡片弄成有卡片头的那种，下面是一个圆角长方形，头部是有颜色或者花纹图案的，然后和小狗有重叠的卡片换成白色，然后黄色改成绿色；如果结余已经分配完成了，左上角一个小狗图趴着，然后小狗右边去掉三个快捷按钮。 -->
  <view class="surplus-banner banner-in" data-cmp="SurplusBanner">
    <view class="surplus-card">
      <view class="surplus-content-glow" />

      <!-- c / d / f + e：小圆角矩形 + 大圆角矩形 -->
      <view class="surplus-folder">
        <view class="alloc-tab-row">
          <view class="alloc-tabs">
            <view
              v-for="c in visibleAlloc"
              :key="c.id"
              class="alloc-tab"
              :class="{
                chosen: applied === c.id,
                loading: applying,
                disabled: chipDisabled(c.id),
              }"
              @tap="handleChip(c.id)"
            >
              <text class="alloc-tab-label">{{ c.label }}</text>
              <view class="surplus-tab-indicator"></view>
            </view>
          </view>
        </view>

        <!-- 液态玻璃下层背景装饰：位于玻璃层(.surplus-body)之下，右上方位，
             透过玻璃的半透明背景 + backdrop-filter 模糊显示 -->
        <image class="surplus-body-deco" :src="BODY_DECO_IMG" mode="widthFix" />

        <!-- e：底部内容区 -->
        <view class="surplus-body">
          <!-- 玻璃整圈彩色亮边：SVG 圆角矩形渐变描边（暖橙↔蓝色散，TopBar 同款色系），
               完整覆盖左右边缘与四段圆弧；右下缺口段的描边被白色卡口(z4)盖住 -->
          <view class="glass-edge" />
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
            <!-- 第二行：昨日结余（按钮已移到卡片层，避开右下角缺口） -->
            <view class="surplus-bottom-row">
              <view class="surplus-yesterday-row">
                <text class="surplus-yesterday-text">{{ yesterdayLine }}</text>
              </view>
            </view>
          </view>
          <!-- 缺口两端的玻璃凸圆角：玻璃以 1/4 圆弧朝缺口鼓出，替代直角尖角 -->
          <view class="notch-corner notch-corner--lb" />
          <view class="notch-corner notch-corner--rt" />
          <!-- 右下角缺口内嵌按钮：与 .surplus-body 共用定位基准 -->
          <view class="surplus-actions">
            <view class="alloc-btn" @click="goAlloc">
              <view class="glass-edge glass-edge--btn" />
              <text class="alloc-btn-text">分配管理</text>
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

// 液态玻璃下层背景装饰图（右上方位），与按钮图标同走 CDN
const BODY_DECO_IMG = cdn("/app_static/images/bg_balance_deco.png");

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
    color: "#74D0FF",
    glow: "rgba(116, 208, 255, 0.35)",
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
  if (firstDot >= 0)
    s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, "");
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
  border-radius: 0;
  background: transparent;
  border: 0;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  box-shadow: none;
  overflow: visible;
  position: relative;
  padding: 30rpx 0 0;

  .surplus-content-glow {
    display: none;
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
  justify-content: flex-start;
  position: relative;
  z-index: 2;

  /* tab 底座：与 .surplus-body 同一套液态玻璃 —— 近全透底色 + 极轻散射（blur 2rpx），
     叠「椭圆折射环 + 镜面高光斑」，多层 inset 内阴影做抛光棱/边缘深度/色散/散射。
     不用 border 勾边（与主体同理，硬边会显线条），全部交给 inset 阴影 */
  .alloc-tabs {
    display: inline-flex;
    align-items: center;
    gap: 8rpx;
    flex-shrink: 0;
    padding: 10rpx 12rpx;
    border-radius: 28rpx 28rpx 0 0;
    border: 0;
    /* TopBar 同款液态玻璃：近全透底 + 极轻散射 + 细抛光棱 */
    background-image: radial-gradient(
        circle at 8% 20%,
        rgba(255, 255, 255, 0.42),
        transparent 34%
      ),
      radial-gradient(circle at 92% 8%, rgba(116, 208, 255, 0.1), transparent 46%),
      linear-gradient(180deg, rgba(237, 247, 255, 0.14), rgba(255, 255, 255, 0) 100%);
    backdrop-filter: blur(2rpx) saturate(125%) brightness(1.02);
    -webkit-backdrop-filter: blur(2rpx) saturate(125%) brightness(1.02);
    /* TopBar 同款细抛光棱：顶/左右细亮边 + 顶部大亮斑，无整圈粗白线 */
    box-shadow: inset 0 2rpx 3rpx rgba(255, 255, 255, 0.55),
      inset 3rpx 0 6rpx rgba(125, 211, 252, 0.14),
      inset -3rpx 0 6rpx rgba(186, 230, 253, 0.12),
      inset 0 10rpx 18rpx -10rpx rgba(255, 255, 255, 0.26);
  }
}

/* 未选中：透明无边框背景；选中：白色玻璃边框 + 背景 */
.alloc-tab {
  width: 144rpx;
  height: 68rpx;
  border-radius: 20rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2rpx;
  padding: 8rpx 12rpx;
  background: transparent;
  border: 2rpx solid transparent;
  box-sizing: border-box;
  transition: background 0.18s, border-color 0.18s;
  will-change: border-color, box-shadow;

  &.chosen {
    background: rgba(255, 255, 255, 0.92);
    border-color: rgba(255, 255, 255, 0.95);
    box-shadow: inset 0 2rpx 2rpx rgba(255, 255, 255, 0.98),
      0 4rpx 14rpx rgba(17, 83, 160, 0.24);
    z-index: 3;

    .alloc-tab-label {
      font-weight: 700;
      /* 选中态用最深 ink，比未选中深一档，靠明度区分而非彩色 */
      color: var(--ink, #1c2436);
    }
  }

  &.disabled {
    opacity: 0.4;
    filter: grayscale(0.5);
  }

  &-label {
    font-size: 24rpx;
    font-weight: 600;
    /* ink 系列：未选中用 ink2 次级正文，选中态用 ink 最深，靠明度区分不靠彩色；
       fallback 用硬编码色值，保证全局 CSS 变量未注入时也有颜色 */
    color: var(--ink2, #3d4c6e);
    white-space: nowrap;
    position: relative;
    z-index: 1;
    transition: color 0.18s;
  }

  /* 选中指示条：短渐变胶囊在 label 下方展开，选中态一眼可辨 */
  .surplus-tab-indicator {
    width: 0;
    height: 6rpx;
    border-radius: 3rpx;
    background: transparent;
    transition: width 0.22s cubic-bezier(0.4, 0, 0.2, 1),
      background 0.22s;
  }
  &.chosen .surplus-tab-indicator {
    width: 32rpx;
    background: linear-gradient(90deg, #22a9f0, #75b8fa);
    box-shadow: 0 2rpx 8rpx rgba(34, 169, 240, 0.45);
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

/* 高光扫过：作为 background 首层渐变移动，永远画在 border 之下，不会提亮边框 */
/* 只让第 1 层（扫光）移动，其余 4 层位置固定；层数与 .surplus-body 的
   background-image 一一对应，列表不重复才不会带着折射环一起跑 */
@keyframes body-glass-sweep {
  0%,
  15% {
    background-position: 220% 0, 0 0, 0 0, 0 0, 0 0;
  }
  85%,
  100% {
    background-position: -160% 0, 0 0, 0 0, 0 0, 0 0;
  }
}

/* 液态玻璃下层背景装饰：z-index 1 低于玻璃层 .surplus-body(z-index 3)。
   图片已去色压淡，透过玻璃只显出极淡的灰白水波轮廓，不再有蓝色色块；
   边缘再被内阴影亮带轻微「折」一下，保留透镜能看清底层的效果。
   top ≈ tab 行高(88rpx) - 玻璃上移(24rpx)，即玻璃顶边位置 */
.surplus-body-deco {
  position: absolute;
  top: 100rpx;
  right: 20rpx;
  width: 220rpx;
  z-index: 1;
  pointer-events: none;
  /* 清透清新：保留蓝色色相（不再降饱和洗成灰白）、大幅提亮、压低不透明度，
     透出「淡而鲜亮」的天蓝水波——既不灰白也不浓暗 */
  filter: saturate(0.9) brightness(1.2);
  opacity: 0.4;
}

/* 玻璃整圈彩色亮边：SVG 圆角矩形 + 105° 线性渐变描边（暖橙↔蓝，
   TopBar ::after 色散条同款色系）。SVG rect 描边天然贴合 40rpx 圆弧，
   background-size 100% 100% 随卡片尺寸拉伸不脱边；
   右下缺口段的描边由白色卡口(z4)盖住，保持缺口无边界 */
.glass-edge {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 750 480' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='e' x1='0' y1='0' x2='1' y2='0'%3E%3Cstop offset='0' stop-color='%23FF965A' stop-opacity='.25'/%3E%3Cstop offset='.14' stop-color='%23FF965A' stop-opacity='.08'/%3E%3Cstop offset='.24' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.5' stop-color='%2345BEFF' stop-opacity='.5'/%3E%3Cstop offset='.76' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.86' stop-color='%23FF965A' stop-opacity='.08'/%3E%3Cstop offset='1' stop-color='%23FF965A' stop-opacity='.25'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x='1' y='1' width='748' height='478' rx='40' fill='none' stroke='url(%23e)' stroke-width='2'/%3E%3C/svg%3E");
  background-size: 100% 100%;
  background-repeat: no-repeat;
}

/* 按钮专用彩边：viewBox 232×80 与按钮固定尺寸等比，rx 39 完美贴合胶囊圆弧，
   渐变色标与卡片彩边同款 */
.glass-edge--btn {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 232 80'%3E%3Cdefs%3E%3ClinearGradient id='b' x1='0' y1='0' x2='1' y2='0'%3E%3Cstop offset='0' stop-color='%23FF965A' stop-opacity='.25'/%3E%3Cstop offset='.14' stop-color='%23FF965A' stop-opacity='.08'/%3E%3Cstop offset='.24' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.5' stop-color='%2345BEFF' stop-opacity='.5'/%3E%3Cstop offset='.76' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.86' stop-color='%23FF965A' stop-opacity='.08'/%3E%3Cstop offset='1' stop-color='%23FF965A' stop-opacity='.25'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x='1' y='1' width='230' height='78' rx='39' fill='none' stroke='url(%23b)' stroke-width='2'/%3E%3C/svg%3E");
}

/* e：大圆角矩形 */
.surplus-body {
  position: relative;
  margin-top: -24rpx;
  z-index: 3;
  /* 卡片基础大圆角 */
  border-radius: 32rpx;
  /* 右下角内凹缺口由 ::after 圆形伪元素盖出（见下方），不使用 mask/clip-path */
  /* 底部留出按钮高度 + 内边距，避免内容被嵌入的按钮压住 */
  padding: 28rpx 28rpx 24rpx;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16rpx 20rpx;
  /* 纯液态玻璃（透镜，而非磨砂）：全链路只用中性白 + 极淡灰，不带任何彩色 tint，
     保证玻璃「纯净」不泛蓝：
     1) blur 只留 4rpx 轻散射，且不增饱和/不增对比（saturate/contrast 会把底层
        蓝色放大，是之前蓝色过重的元凶）；
     2) 玻璃底色近乎全透，只留极淡中性白 tint，不遮挡底层；
     3) 用 inset 内阴影（不是 border）叠边缘深度 + 均匀白雾散射，
        模拟透镜边缘把光聚起来的亮带，不再做暖/冷彩色色散；
     4) 底层装饰图去色压淡，只留灰白水波轮廓透过玻璃。 */
  /* 边缘折射晕带：只在外扩的环带区域对背景做轻模糊，中心用 mask 挖空，
     环带处在主体圆角之外侧，形成一圈「背景被推弯」的晕 */
  &::before {
    content: "";
    position: absolute;
    inset: -8rpx;
    border-radius: 40rpx;
    z-index: 0;
    pointer-events: none;
    backdrop-filter: blur(6rpx) brightness(1.05);
    -webkit-backdrop-filter: blur(6rpx) brightness(1.05);
    /* 中心挖空：外圈约 14rpx 的环带显示滤镜结果，宽度过大边缘会发闷 */
    -webkit-mask: radial-gradient(
      ellipse at 50% 50%,
      transparent calc(100% - 20rpx),
      #000 calc(100% - 10rpx)
    );
    mask: radial-gradient(
      ellipse at 50% 50%,
      transparent calc(100% - 20rpx),
      #000 calc(100% - 10rpx)
    );
  }
  background-image:
    /* 1 扫光（唯一会动的一层） */ linear-gradient(
      105deg,
      transparent 42%,
      rgba(255, 255, 255, 0.22) 50%,
      transparent 58%
    ),
    /* 2 透镜边缘折射环：中心全透 → 边缘亮带，模拟越靠边像素被「推」得越远。
       矩形用椭圆渐变会沿圆角自然收边，中间保持清晰不遮挡底层 */
      radial-gradient(
        ellipse at 50% 50%,
        transparent 55%,
        rgba(255, 255, 255, 0.08) 72%,
        rgba(255, 255, 255, 0.4) 87%,
        rgba(255, 255, 255, 0.45) 93%,
        rgba(255, 255, 255, 0.5) 97%,
        rgba(255, 255, 255, 0.55) 100%
      ),
    /* 3 左上镜面高光斑：TopBar 同款参数 */
      radial-gradient(circle at 8% 20%, rgba(255, 255, 255, 0.42), transparent 34%),
    /* 4 右上淡蓝 tint 斑：TopBar 同款，与底层柔蓝水波呼应 */
      radial-gradient(circle at 92% 8%, rgba(116, 208, 255, 0.1), transparent 46%),
    /* 5 玻璃底色：TopBar 同款，极淡奶油顶光向下渐隐到全透 */
      linear-gradient(180deg, rgba(237, 247, 255, 0.14), rgba(255, 255, 255, 0) 100%);
  background-size: 320% 100%, 100% 100%, 100% 100%, 100% 100%, 100% 100%;
  background-position: 220% 0, 0 0, 0 0, 0 0, 0 0;
  background-repeat: no-repeat, no-repeat, no-repeat, no-repeat, no-repeat;
  animation: body-glass-sweep 8s ease-in-out infinite;
  /* TopBar 同款：blur 2rpx 极轻散射 + 轻增饱和（saturate 收敛到 125%，
     避免把底层柔蓝水波放大回浓蓝）+ 微提亮 */
  backdrop-filter: blur(2rpx) saturate(125%) brightness(1.02);
  -webkit-backdrop-filter: blur(2rpx) saturate(125%) brightness(1.02);
  /* 不用整圈 border + 外发光：它们沿整个矩形绘制，缺口处白块盖不到外侧，
     会在右下角勾出「矩形线条」；全部改用 inset 内阴影表现玻璃边缘 */
  border: 0;
  /* TopBar 同款细抛光棱：顶/左右细亮边 + 顶部大亮斑，无整圈粗白线 */
  box-shadow: inset 0 2rpx 3rpx rgba(255, 255, 255, 0.55),
    inset 3rpx 0 6rpx rgba(125, 211, 252, 0.14),
    inset -3rpx 0 6rpx rgba(186, 230, 253, 0.12),
    inset 0 10rpx 18rpx -10rpx rgba(255, 255, 255, 0.26);

  /* 右下角卡口主体：白色块贴齐卡片右边与底边；左上、左下都给大圆弧。
     左下角的玻璃凸弧由 .notch-corner--lb 负责（与白块同步 skew，见其注释） */
  &::after {
    content: "";
    position: absolute;
    right: -2rpx;
    bottom: -2rpx;
    width: 292rpx;
    height: 88rpx;
    border-radius: 48rpx 0 0 0;
    background: #ffffff;
    z-index: 4;
    pointer-events: none;
    /* 左壁斜切：以右下角为原点 skewX，顶部向右推、底边和右下角纹丝不动，
       左壁变成向右上倾斜的斜线（20° × 高100rpx ≈ 顶部右收 36rpx）。
       右缘随之超出卡片的部分落在页面白底上，不可见，所以只需处理左壁 */
    transform: skewX(-20deg);
    transform-origin: 100% 100%;
  }

  /* 缺口两端的玻璃凸圆角：圆心落在玻璃一侧的角点（方块左上角），
     圆内透明露出卡片玻璃、圆外补白 —— 玻璃以 1/4 圆弧磨圆自己的直角，
     弧朝缺口鼓出。方块 (半径+2)rpx 且与白块重叠 2rpx：边贴边相切时
     抗锯齿会露细缝，弧会断开「缺一块」。
     半径想加大：width/height 同步改成 半径+2，色标同步改 半径-0.5/半径 */
  .notch-corner {
    position: absolute;
    z-index: 5;
    width: 24rpx;
    height: 24rpx;
    pointer-events: none;
    /* 圆内透明(露玻璃) → 圆外白；用 rgba(255,255,255,0) 避免 transparent 的灰边 */
    background: radial-gradient(
      circle at 0 0,
      rgba(255, 255, 255, 0) 21.5rpx,
      #ffffff 22rpx
    );

    /* 左下：圆心 = 方块左上角(距右 312rpx、距底 22rpx)，半径 22rpx。
       关键：方块与白块施加同一个 skewX —— 两者 bottom 都是 -2rpx，
       而 skewX 只取 origin 的纵向分量，所以两次变换完全一致：
       方块里的圆被同步变成「斜椭圆弧」，与斜壁、底边同时严密相切，
       不再像垂直壁时代那样末端与斜壁差出一个台阶 */
    &--lb {
      right: 288rpx;
      bottom: -2rpx;
      transform: skewX(-20deg);
      transform-origin: 100% 100%;
    }

    /* 右上：圆心 = 方块左上角(距右 24rpx、距底 122rpx)，与右缘、缺口顶边相切。
       这两处边都是横平竖直，不需要 skew */
    &--rt {
      right: -2rpx;
      bottom: 84rpx;
    }
  }

  .surplus-body-content {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 14rpx;
    padding: 28rpx 20rpx 22rpx 20rpx;
    position: relative;
    box-sizing: border-box;
    background: transparent; /* 不要半透明白矩形，否则右下角会显出矩形轮廓线 */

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
          box-shadow: 0 0 12rpx rgba(34, 169, 240, 0.55);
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
          /* 带硬编码 fallback：全局 CSS 变量未注入时也有颜色 */
          color: var(--ink2, #3d4c6e);
          font-weight: 800;
          flex-shrink: 0;
        }
        .surplus-num {
          font-size: 76rpx;
          font-weight: 900;
          letter-spacing: -3rpx;
          line-height: 1.05;
          /* 渐变字 g5→g9→g10（左亮→更亮→主题蓝收尾），色值硬编码不依赖 CSS 变量注入 */
          background: linear-gradient(90deg, #22a9f0, #75b8fa, #5297eb);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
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
      color: var(--g6);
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

/* 卡口内嵌按钮：贴卡片底边，四周留 8rpx 背景色缝隙，同参考图 */
.surplus-actions {
  position: absolute;
  right: 4rpx; /* 与卡口右端(-6rpx)+10rpx 缝对位 */
  bottom: 0;
  z-index: 5;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  .alloc-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10rpx;
    /* 固定尺寸与卡口配合：232×80 胶囊，卡口 252×120，四周露 10rpx 缝 */
    width: 232rpx;
    height: 80rpx;
    border-radius: 40rpx;
    border: none;
    outline: none;
    cursor: pointer;
    /* TopBar 同款液态玻璃：近全透底 + 极轻散射 + 细抛光棱 */
    background-image: radial-gradient(
        circle at 8% 20%,
        rgba(255, 255, 255, 0.42),
        transparent 34%
      ),
      radial-gradient(circle at 92% 8%, rgba(116, 208, 255, 0.1), transparent 46%),
      linear-gradient(180deg, rgba(237, 247, 255, 0.14), rgba(255, 255, 255, 0) 100%);
    -webkit-backdrop-filter: blur(2rpx) saturate(125%) brightness(1.02);
    backdrop-filter: blur(2rpx) saturate(125%) brightness(1.02);
    box-shadow: inset 0 2rpx 3rpx rgba(255, 255, 255, 0.55),
      inset 3rpx 0 6rpx rgba(125, 211, 252, 0.14),
      inset -3rpx 0 6rpx rgba(186, 230, 253, 0.12),
      inset 0 10rpx 18rpx -10rpx rgba(255, 255, 255, 0.26);
    transition: transform 0.15s, box-shadow 0.15s;

    &:active {
      transform: scale(0.96);
      box-shadow: inset 0 2rpx 4rpx rgba(255, 255, 255, 0.7),
        inset 3rpx 0 6rpx rgba(125, 211, 252, 0.14),
        inset -3rpx 0 6rpx rgba(186, 230, 253, 0.12),
        inset 0 8rpx 14rpx -8rpx rgba(255, 255, 255, 0.3);
    }

    &-text {
      font-size: 28rpx;
      font-weight: 800;
      letter-spacing: 0.4rpx;
      /* 渐变字：左端鲜亮青蓝（g4 #45BEFF）→ 右端主题深青蓝（g6 #1C90D6），明亮不沉闷 */
      background: linear-gradient(90deg, #45beff, #1c90d6);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      /* 渐变字不能配 text-shadow（透明字会露出阴影字形），改 drop-shadow 贴字形 */
      filter: drop-shadow(0 1rpx 0 rgba(255, 255, 255, 0.75));
    }
  }
}
</style>
