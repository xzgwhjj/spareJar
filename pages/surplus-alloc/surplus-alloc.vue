<template>
  <view class="alloc-page" data-cmp="SurplusAlloc">
    <PageHeader title="盈余分配" @back="goBack" />

    <scroll-view
      class="page-scroll"
      scroll-y
      enhanced
      :show-scrollbar="false"
      style="flex: 1"
    >
      <!-- 待分配结余 -->
      <view
        class="glass-hero card-in-1 liquid-glass glass-edge-1"
        style="margin: 32rpx; padding: 36rpx; text-align: center"
      >
        <text class="surplus-label">{{ surplusLabelText }}</text>
        <view v-if="hasSurplus" class="surplus-amount-row">
          <text class="surplus-cny">¥</text>
          <text class="surplus-amount">{{ surplusText }}</text>
        </view>
        <text class="surplus-amount muted" v-else>¥0</text>
        <text v-if="hasSurplus" class="surplus-date">{{ poolDisplay.sub }}</text>
      </view>

      <view
        v-if="hasSurplus"
        class="glass-mid liquid-glass glass-edge-2"
        style="margin: 0 32rpx 32rpx; padding: 36rpx"
      >
        <text class="section-title">存入目标</text>
        <!-- 目标选择：心愿 / 存款池（日维度额外提供滚存次日） -->
        <view class="target-row">
          <view
            v-for="t in targets"
            :key="t.key"
            class="target-item"
            :class="{ active: selectedTarget === t.key }"
            @tap="selectedTarget = t.key"
          >
            <image v-if="t.icon" class="target-icon" :src="t.icon" mode="aspectFit" />
            <text v-else class="target-emoji">{{ t.emoji }}</text>
            <text class="target-name">{{ t.name }}</text>
          </view>
        </view>

        <!-- 动态详情：按所选目标展示对应资产列表/信息 -->
        <view v-if="selectedTarget === 'wish'" class="target-detail">
          <view class="picker-field" @tap="openPicker('wish')">
            <image
              class="picker-icon"
              :src="cdn('/app_static/images/icon_select_wish.png?v=20261218')"
              mode="aspectFit"
            />
            <view class="picker-text">
              <text class="picker-name">{{ currentWishName }}</text>
              <text class="picker-sub">{{ currentWishSub }}</text>
            </view>
            <text class="picker-arrow">›</text>
          </view>
        </view>

        <view v-else-if="selectedTarget === 'savings_pool'" class="target-detail">
          <text class="detail-title">通用存款池</text>
          <text class="detail-sub"
            >当前余额 ¥{{ savingsPoolText }}，存入后可存入心愿或取出</text
          >
        </view>

        <view v-else-if="selectedTarget === 'account'" class="target-detail">
          <view class="picker-field" @tap="openPicker('account')">
            <image
              class="picker-icon"
              :src="cdn('/app_static/images/icon_my_wallet.png')"
              mode="aspectFit"
            />
            <view class="picker-text">
              <text class="picker-name">{{ currentAccountName }}</text>
              <text class="picker-sub">{{ currentAccountSub }}</text>
            </view>
            <text class="picker-arrow">›</text>
          </view>
        </view>

        <view v-else-if="selectedTarget === 'roll_over'" class="target-detail">
          <text class="detail-sub">将昨日结余保留为次日可用额度（整笔，不输入金额）</text>
        </view>

        <!-- 金额：心愿/存款池支持部分金额（输入或滑条）；滚存次日为整笔 -->
        <view v-if="selectedTarget !== 'roll_over'" class="amount-block">
          <view class="amount-head">
            <text class="detail-title">存入金额</text>
            <view class="amount-quick">
              <text class="quick-btn" @tap="setAmountMax()">全部</text>
              <view class="quick-combo">
                <input
                  class="combo-input"
                  type="number"
                  :value="percentInput"
                  @input="onPercentInput"
                  placeholder="比例"
                />
                <view class="combo-picker" @tap="rulerOpen = !rulerOpen">
                  <text class="combo-unit">%</text>
                  <view class="combo-caret-wrap">
                    <text
                      class="combo-caret"
                      :class="{ 'combo-caret-open': rulerOpen }"
                      >▼</text
                    >
                  </view>
                </view>
              </view>
            </view>
          </view>
          <!-- 内联比例刻度尺：点击 % 在下方展开，拖动选百分比 -->
          <view v-if="rulerOpen" class="percent-ruler">
            <TickRuler
              :model-value="rulerValue"
              :min="0"
              :max="100"
              unit="%"
              @update:model-value="onRulerChange"
            />
          </view>
          <view class="amount-input-row">
            <text class="amount-cny">¥</text>
            <num-input
              v-model="amountInput"
              :input-style="amountInputStyle"
              :max="maxYuan"
              :decimals="2"
              placeholder="0.00"
              @change="onNumChange"
            />
            <text class="amount-max">/ 可用 ¥{{ maxYuanText }}</text>
          </view>
          <slider
            :key="sliderKey"
            class="amount-slider"
            :value="amountYuan"
            :min="0"
            :max="maxYuan"
            :step="1"
            :block-size="20"
            activeColor="#43aef6"
            backgroundColor="rgba(217,245,255,0.6)"
            blockColor="#94d5fd"
            @changing="onSliderChanging"
            @change="onSliderChange"
          />
          <text class="amount-remain">本次存入后，结余池仍剩 ¥{{ remainText }}</text>
        </view>

        <!-- 资金来源（月/年）：把预算额度转成真实资金时，钱从哪个账户扣 -->
        <view v-if="!isDayDim && selectedTarget !== 'roll_over'" class="target-detail">
          <view class="picker-field" @tap="openPicker('fund')">
            <image
              class="picker-icon"
              :src="cdn('/app_static/images/icon_funding_source.png')"
              mode="aspectFit"
            />
            <view class="picker-text">
              <text class="picker-name">资金来源 · {{ fundOptionLabel }}</text>
              <text class="picker-sub">{{
                fundOptionSub || "选具体账户则转出时从该账户扣；不选则只按额度记账"
              }}</text>
            </view>
            <text class="picker-arrow">›</text>
          </view>
          <text v-if="fundLimitHint" class="fund-limit-hint">{{ fundLimitHint }}</text>
        </view>
      </view>

      <view
        v-else
        class="glass-thin"
        style="margin: 0 32rpx 32rpx; padding: 48rpx; text-align: center"
      >
        <text class="empty-text">今日暂无结余待分配</text>
        <text class="empty-sub">省下的钱已自动滚存至累计结余池</text>
      </view>

      <!-- 分配历史入口 -->
      <view
        class="glass-thin liquid-glass glass-edge-3"
        style="
          margin: 0 32rpx;
          padding: 28rpx 36rpx;
          display: flex;
          align-items: center;
          justify-content: space-between;
          cursor: pointer;
        "
        @tap="goHistory"
      >
        <view class="history-label">
          <image
            class="history-icon"
            :src="cdn('/app_static/images/icon_allocation_history.png')"
            mode="aspectFit"
          />
          <text>查看分配历史</text>
        </view>
        <text class="history-arrow">›</text>
      </view>

      <!-- 底部占位：作为滚动内容的一部分延伸到悬浮栏后，让玻璃栏能透出下层卡片
           （与 limit-setting 的 .bottom-placeholder 同款机制） -->
      <view class="bottom-placeholder" />
    </scroll-view>

    <!-- 确认按钮：底部悬浮液态玻璃操作栏（可复用组件） -->
    <GlassActionBar
      :show="hasSurplus"
      :text="allocating ? '处理中…' : '确认分配'"
      :loading="allocating"
      :disabled="!canConfirm"
      @tap="confirmAlloc"
    />

    <!-- 心愿/账户/资金来源选择弹窗：复用 BottomSheetModal（标题左对齐） -->
    <BottomSheetModal
      :show="!!activePicker"
      :title="pickerTitle"
      title-align="left"
      @close="closePicker"
      @mask-click="closePicker"
    >
      <scroll-view class="picker-sheet-list" scroll-y>
        <template v-if="activePicker === 'fund'">
          <view
            v-for="o in fundOptions"
            :key="o.key"
            class="picker-opt"
            :class="{ active: fundAccountId === o.key }"
            @tap="pickFund(o.key)"
          >
            <text class="picker-opt-name">{{ o.name }}</text>
            <text class="picker-opt-sub">{{ o.sub }}</text>
            <image
              v-if="fundAccountId === o.key"
              class="picker-opt-check"
              :src="cdn('/app_static/images/icon_selected.png')"
              mode="aspectFit"
            />
          </view>
        </template>
        <template v-else-if="activePicker === 'wish'">
          <view
            v-for="w in wishes"
            :key="w._id"
            class="picker-opt"
            :class="{ active: pickerWishId === w._id }"
            @tap="pickWish(w)"
          >
            <text class="picker-opt-name">{{ w.name }}</text>
            <text class="picker-opt-sub">已存 ¥{{ formatFen(w.saved_amount || 0) }}</text>
            <image
              v-if="pickerWishId === w._id"
              class="picker-opt-check"
              :src="cdn('/app_static/images/icon_selected.png')"
              mode="aspectFit"
            />
          </view>
          <view v-if="!wishes.length" class="picker-empty">
            <image
              class="picker-empty-img"
              :src="cdn('/app_static/images/icon_empty_wish.png?v=20261219')"
              mode="aspectFit"
            />
            <text>暂无心愿，请先到心愿页创建</text>
          </view>
        </template>
        <template v-else>
          <view
            v-for="a in accounts"
            :key="a._id"
            class="picker-opt"
            :class="{ active: pickerAccountId === a._id }"
            @tap="pickAccount(a)"
          >
            <text class="picker-opt-name">{{ a.name }}</text>
            <text class="picker-opt-sub"
              >余额 ¥{{ formatFen(a.current_balance || 0) }}</text
            >
            <image
              v-if="pickerAccountId === a._id"
              class="picker-opt-check"
              :src="cdn('/app_static/images/icon_selected.png')"
              mode="aspectFit"
            />
          </view>
          <view v-if="!accounts.length" class="picker-empty"
            >暂无资产账户，请先到资产页创建</view
          >
        </template>
      </scroll-view>
    </BottomSheetModal>

    <!-- 全局数字键盘（单例）：由 main.js 全局注册 -->
    <amount-keyboard />
    <Toast />
  </view>
</template>

<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useUserStore } from "@/stores/user.js";
import { formatFen } from "@/utils/money.js";
import { cdn } from "@/utils/cdn.js";
import NumInput from "@/components/NumInput.vue";
import PageHeader from "@/components/PageHeader.vue";
import TickRuler from "@/components/TickRuler.vue";
import GlassActionBar from "@/components/GlassActionBar.vue";
import BottomSheetModal from "@/components/BottomSheetModal.vue";
import { todayDateKey } from "@/utils/date.js";

const {
  state,
  loadWishes,
  loadSurplusPool,
  loadAssetAccounts,
  loadPendingAllocationAction,
  refreshTodayDashboard,
  confirmSurplusRolloverAction,
  depositWishFromSurplusAction,
  depositSavingsFromSurplusAction,
  depositAccountFromSurplusAction,
  transferBudgetOutAction,
  updateSettingsAction,
  monthPoolRemainingFen,
  yearPoolRemainingFen,
  pendingRolloverFen,
  poolDisplay,
  checkLoggedIn,
} = useUserStore();

const wishes = computed(() => (Array.isArray(state.wishes) ? state.wishes : []));
// 池展示（与 SurplusBanner / BudgetGaugeCard 同源）：月/年=池剩余，日=滚存累积
const hasSurplus = computed(() => poolDisplay.value.mainFen > 0);
const surplusText = computed(() => poolDisplay.value.main);
const yesterdayKey = computed(
  () =>
    (state.dashboard.yesterdaySettlement &&
      state.dashboard.yesterdaySettlement.date_key) ||
    ""
);

// 维度感知：日维度可"滚存次日额度"；月/年维度无次日滚入，结余归入月池/年池，仅可转出至存款池/心愿
const dim = computed(() => (state.settings && state.settings.limit_dim) || "day");
const isDayDim = computed(() => dim.value === "day");
const poolLabel = computed(() =>
  dim.value === "year" ? "年池" : dim.value === "month" ? "月池" : "次日限额"
);
const surplusLabelText = computed(() => poolDisplay.value.title);

// 可选目标：心愿 / 存款池；日维度额外提供"滚存次日"
const targets = computed(() => {
  const list = [
    {
      key: "wish",
      icon: cdn("/app_static/images/icon_deposit_wish.png?v=20261219"),
      name: "存入心愿",
    },
    {
      key: "savings_pool",
      icon: cdn("/app_static/images/icon_deposit_pool.png?v=20261219"),
      name: "存入存款池",
    },
    {
      key: "account",
      icon: cdn("/app_static/images/icon_deposit_account.png?v=20261219"),
      name: "存入账户",
    },
  ];
  if (isDayDim.value)
    list.push({
      key: "roll_over",
      icon: cdn("/app_static/images/icon_deposit_rollover.png"),
      name: "滚存次日",
    });
  return list;
});
const selectedTarget = ref(isDayDim.value ? "roll_over" : "savings_pool");
const selectedWishId = ref("");
const selectedAccountId = ref("");
const accounts = computed(() => (Array.isArray(state.assets) ? state.assets : []));

// —— 资金来源（仅月/年维度）——
// 把预算额度转成真实资金时，钱从哪个账户扣。一个字段表达全部，没有第二处真相：
//   选具体账户        → 真实侧内部转账（来源 −amt → 目标 +amt），全局守恒；
//   选「不使用资金来源」→ 额度语义，只让目标入账（默认，适合不记真实账户的用户）。
const FUND_NONE_KEY = "__none__";
const FUND_MEMORY_KEY = "budget_fund_default";
// 上次选择（本地存储，立即生效）；账户被删会失效，自动回退到云端默认
const fundAccountId = ref("");
const fundMemoryId = () => {
  try {
    return uni.getStorageSync(FUND_MEMORY_KEY) || "";
  } catch (e) {
    return "";
  }
};
const fundRemember = (id) => {
  try {
    if (id && id !== FUND_NONE_KEY) uni.setStorageSync(FUND_MEMORY_KEY, id);
    else uni.removeStorageSync(FUND_MEMORY_KEY);
  } catch (e) {
    /* 忽略存储失败，不影响主流程 */
  }
};
// 云端默认（跨设备）：budget_fund_account_id；为空 = 不使用资金来源
const fundBoundId = computed(
  () => (state.settings && state.settings.budget_fund_account_id) || ""
);
// 默认资金来源：云端默认（有效）→ 本地记忆 → 「不使用资金来源」
const fundDefaultId = computed(() => {
  if (!isDayDim.value && fundBoundId.value) {
    if (accounts.value.some((a) => a._id === fundBoundId.value)) return fundBoundId.value;
  }
  const mem = fundMemoryId();
  if (mem && (mem === FUND_NONE_KEY || accounts.value.some((a) => a._id === mem)))
    return mem;
  return FUND_NONE_KEY;
});
const fundAccount = computed(
  () => accounts.value.find((a) => a._id === fundAccountId.value) || null
);
// 资金来源选项：「不使用资金来源」+ 全部资产账户
const fundOptions = computed(() => [
  { key: FUND_NONE_KEY, name: "不使用资金来源", sub: "仅按额度记账，不扣任何账户" },
  ...accounts.value.map((a) => ({
    key: a._id,
    name: a.name,
    sub: "余额 ¥" + formatFen(a.current_balance || 0),
  })),
]);
const fundOptionLabel = computed(() => {
  const o = fundOptions.value.find((x) => x.key === fundAccountId.value);
  return o ? o.name : "请选择资金来源";
});
const fundOptionSub = computed(() => {
  const o = fundOptions.value.find((x) => x.key === fundAccountId.value);
  if (!o) return "";
  // 与云端默认一致时标注“默认”，让用户知道不用每次改
  if (fundAccountId.value !== FUND_NONE_KEY && fundAccountId.value === fundBoundId.value)
    return `${o.sub} · 默认来源`;
  return o.sub;
});
// 资金来源余额（分）；不使用资金来源时不构成上限
const fundBalanceFen = computed(() => {
  if (!isDayDim.value && fundAccountId.value === FUND_NONE_KEY) return Infinity;
  const a = fundAccount.value;
  return a ? Math.max(0, Number(a.current_balance) || 0) : Infinity;
});
const fundActive = computed(
  () => !isDayDim.value && fundAccountId.value !== FUND_NONE_KEY && !!fundAccount.value
);

// 心愿/账户选择弹窗
const activePicker = ref("");
const openPicker = (type) => {
  activePicker.value = type;
};
const closePicker = () => {
  activePicker.value = "";
};
// 弹窗标题（传给 BottomSheetModal）
const pickerTitle = computed(() =>
  activePicker.value === "wish"
    ? "选择存入的心愿"
    : activePicker.value === "fund"
    ? "选择资金来源"
    : "选择存入的账户"
);
const pickerWishId = computed(() => selectedWishId.value);
const pickerAccountId = computed(() => selectedAccountId.value);
const currentWish = computed(
  () => wishes.value.find((w) => w._id === selectedWishId.value) || null
);
const currentWishName = computed(() =>
  currentWish.value ? currentWish.value.name : "请选择心愿"
);
const currentWishSub = computed(() =>
  currentWish.value
    ? "已存 ¥" + formatFen(currentWish.value.saved_amount || 0)
    : "点击选择要存入的心愿"
);
const pickWish = (w) => {
  selectedWishId.value = w._id;
  closePicker();
};
const currentAccount = computed(
  () => accounts.value.find((a) => a._id === selectedAccountId.value) || null
);
const currentAccountName = computed(() =>
  currentAccount.value ? currentAccount.value.name : "请选择账户"
);
const currentAccountSub = computed(() =>
  currentAccount.value
    ? "余额 ¥" + formatFen(currentAccount.value.current_balance || 0)
    : "点击选择要存入的账户"
);
const pickAccount = (a) => {
  selectedAccountId.value = a._id;
  closePicker();
};
// 选择资金来源：记住选择（本地立即生效 + 云端持久化，跨设备一致），并按新上限重钳金额
const pickFund = (key) => {
  fundAccountId.value = key;
  fundRemember(key);
  closePicker();
  setAmountYuan(amountYuan.value);
  // 云端持久化默认值：选具体账户 → 记账户 ID；选"不使用" → 置空
  const bound = key && key !== FUND_NONE_KEY ? key : null;
  updateSettingsAction({ budget_fund_account_id: bound }).catch(() => {
    /* 云端失败不影响本次使用，本地记忆仍生效 */
  });
};
// 账户列表就绪后初始化默认资金来源（上次选择 → 我的钱包 → 第一个账户）
let fundInited = false;
watch(
  fundDefaultId,
  (id) => {
    if (fundInited || !id) return;
    fundAccountId.value = id;
    fundInited = true;
  },
  { immediate: true }
);
// 资金来源变化（切换/账户刷新）→ 金额按新上限重钳
watch([fundAccountId, fundBalanceFen], () => setAmountYuan(amountYuan.value));
// 维度后到纠正：若非日维度却停留在"滚存次日"，改回存款池
watch(isDayDim, (day) => {
  if (!day && selectedTarget.value === "roll_over") selectedTarget.value = "savings_pool";
});

// 期间（月/年转出用）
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
// 期间池剩余（=转出上限，与 BudgetGaugeCard 池剩余同源）：月/年取 monthPoolRemainingFen/yearPoolRemainingFen，日取滚存P
const poolRemainingFen = computed(() => {
  if (dim.value === "month") return monthPoolRemainingFen.value;
  if (dim.value === "year") return yearPoolRemainingFen.value;
  return pendingRolloverFen.value || 0;
});

// 可用金额：以本次会话剩余为准（初始=期间池剩余），逐笔扣减
const remainingFen = ref(0);
// 实际上限 = min(池剩余, 资金来源余额)；不使用资金来源时只受池剩余限制
const maxFen = computed(() => {
  const pool = Math.max(0, remainingFen.value);
  if (isDayDim.value) return pool;
  if (!Number.isFinite(fundBalanceFen.value)) return pool;
  return Math.min(pool, fundBalanceFen.value);
});
// 当前是哪个条件在限制上限（用于提示用户）
const fundLimitHint = computed(() => {
  if (isDayDim.value || !fundActive.value) return "";
  if (fundBalanceFen.value < Math.max(0, remainingFen.value))
    return `受「${fundAccount.value ? fundAccount.value.name : "资金来源"}」余额限制`;
  return "";
});
const maxYuan = computed(() => Math.floor(maxFen.value / 100));
const maxYuanText = computed(() => formatFen(maxFen.value));
const savingsPoolText = computed(() =>
  formatFen((state.savingsPool && state.savingsPool.balance) || 0)
);

const amountYuan = ref(0);
const amountInput = ref("");
// 比例下拉：0% ~ 99%（-1 表示未选择）
const percentIndex = ref(-1);
const percentInput = ref("");
const amountFen = computed(() => Math.round((Number(amountInput.value) || 0) * 100));
const remainText = computed(() =>
  formatFen(Math.max(0, remainingFen.value - amountFen.value))
);
// 当前金额对应的比例：基于 amountInput（拖动中也实时更新），供比例输入框和刻度尺实时展示
const percentOf = (yuan) => {
  if (maxYuan.value <= 0) return 0;
  const y = Number(yuan) || 0;
  return Math.max(0, Math.min(100, Math.round((y / maxYuan.value) * 100)));
};
const percentFromAmount = computed(() => percentOf(amountInput.value));
// 金额变化时同步比例输入框与刻度尺（实时）
const syncPercentLive = (yuan) => {
  const p = percentOf(yuan);
  percentIndex.value = p;
  percentInput.value = String(p);
};

// 金额输入框样式（透传给 NumInput 的 inline style，保证小程序里稳定生效、不被裁切）
const amountInputStyle = {
  flex: 1,
  fontSize: "60rpx",
  fontWeight: "900",
  color: "var(--ink)",
  height: "auto",
  minHeight: "110rpx",
  padding: "26rpx 0",
};
const clampAmount = (yuan) => {
  let v = Math.floor(Number(yuan) || 0);
  if (v < 0) v = 0;
  if (v > maxYuan.value) v = maxYuan.value;
  return v;
};
const setAmountYuan = (yuan) => {
  const v = clampAmount(yuan);
  amountYuan.value = v;
  amountInput.value = v ? String(v) : "";
  syncPercentLive(v);
};
// 拖动中：只更新显示数字，不动 :value
// （小程序 slider 在拖动时频繁 setData value 会与原生手势竞争，导致滑块 thumb 停在旧位置）
const onSliderChanging = (e) => {
  let v = Math.floor(Number(e.detail.value) || 0);
  if (v < 0) v = 0;
  if (v > maxYuan.value) v = maxYuan.value;
  amountInput.value = v ? String(v) : "";
  syncPercentLive(v);
};
// 松手：同步滑块位置与数字
const onSliderChange = (e) => setAmountYuan(e.detail.value);
// 小程序 slider 在手势/编程设值后 thumb 可能不更新；amountYuan 一变就重渲染滑块，保证滑块与数值永远一致
const sliderKey = ref(0);
watch(amountYuan, () => {
  sliderKey.value += 1;
});
// 用户输入（NumInput 已清洗/钳制）：同步滑条位置
const onNumChange = ({ yuan }) => {
  amountYuan.value = Math.floor(yuan);
  syncPercentLive(amountYuan.value);
};
const setAmountMax = () => setAmountYuan(maxYuan.value);

const applyPercent = (i) => {
  setAmountYuan(Math.floor((maxYuan.value * i) / 100));
  percentIndex.value = i;
  percentInput.value = String(i);
};
// 内联刻度尺：点击 % 展开/收起
const rulerOpen = ref(false);
const rulerValue = computed(() => percentFromAmount.value);
const onRulerChange = (v) => applyPercent(v);
// 手动输入 0~99，超出范围自动收敛到边界值
const onPercentInput = (e) => {
  const digits = String(e.detail.value || "").replace(/[^\d]/g, "");
  if (!digits) {
    percentIndex.value = -1;
    percentInput.value = "";
    return;
  }
  const n = Math.min(100, parseInt(digits, 10));
  applyPercent(n);
};

// 切换目标时重置金额
watch(selectedTarget, () => setAmountYuan(0));

// 确认按钮可用性：滚存整笔无需金额；其它需金额>0，且心愿/账户必须已选；
// 月/年维度还要求资金来源已选（账户余额不足时由 maxFen 钳制成 0，自然禁用）
const canConfirm = computed(() => {
  if (!hasSurplus.value) return false;
  if (selectedTarget.value === "roll_over") return true;
  if (amountFen.value <= 0) return false;
  if (selectedTarget.value === "wish" && !selectedWishId.value) return false;
  if (selectedTarget.value === "account" && !selectedAccountId.value) return false;
  // 月/年：必须已选资金来源（默认我的钱包，也可显式选"不使用资金来源"）
  if (!isDayDim.value && !fundAccountId.value) return false;
  return true;
});

const allocating = ref(false);

const confirmAlloc = async () => {
  if (!hasSurplus.value || allocating.value) return;
  try {
    allocating.value = true;
    if (selectedTarget.value === "roll_over") {
      // 滚存次日：整笔确认
      await confirmSurplusRolloverAction("confirm");
    } else {
      const amtFen = amountFen.value;
      if (amtFen <= 0) throw new Error("请输入存入金额");
      if (amtFen > maxFen.value) throw new Error("存入金额不能超过可用结余");
      const yuan = amtFen / 100;
      const note = `盈余分配 ${yesterdayKey.value}`;
      if (!isDayDim.value) {
        // 月/年：转出期间池预算（离开预算，重算日节奏/结转）
        const tid =
          selectedTarget.value === "wish"
            ? selectedWishId.value
            : selectedTarget.value === "account"
            ? selectedAccountId.value
            : null;
        if (selectedTarget.value === "wish" && !tid)
          throw new Error("请选择要存入的心愿");
        if (selectedTarget.value === "account" && !tid)
          throw new Error("请选择要存入的账户");
        await transferBudgetOutAction(
          periodType.value,
          periodKey.value,
          selectedTarget.value,
          tid,
          yuan,
          note,
          "",
          fundActive.value ? fundAccountId.value : null
        );
        await refreshTodayDashboard(true);
      } else if (selectedTarget.value === "wish") {
        if (!selectedWishId.value) throw new Error("请选择要存入的心愿");
        await depositWishFromSurplusAction(selectedWishId.value, yuan, note);
      } else if (selectedTarget.value === "account") {
        if (!selectedAccountId.value) throw new Error("请选择要存入的账户");
        await depositAccountFromSurplusAction(selectedAccountId.value, yuan, note);
      } else {
        await depositSavingsFromSurplusAction(yuan, note);
      }
      // 会话内扣减可用额度，可继续分配
      remainingFen.value = Math.max(0, remainingFen.value - amtFen);
    }
    await Promise.all([loadPendingAllocationAction(), loadWishes(), loadSurplusPool()]);
    if (selectedTarget.value === "roll_over" || remainingFen.value <= 0) {
      uni.showToast({ title: "分配成功", icon: "success" });
      setTimeout(() => uni.navigateBack(), 500);
    } else {
      setAmountYuan(0);
      uni.showToast({ title: "已存入，可继续分配剩余", icon: "success" });
    }
  } catch (err) {
    uni.showToast({ title: err.message || "分配失败", icon: "none" });
  } finally {
    allocating.value = false;
  }
};

const goHistory = () => uni.navigateTo({ url: "/pages/surplus-history/surplus-history" });
const goBack = () => uni.navigateBack();

onMounted(async () => {
  if (!checkLoggedIn()) {
    uni.showToast({ title: "请先登录", icon: "none" });
    uni.navigateTo({
      url:
        "/pages/login/login?redirect=" +
        encodeURIComponent("/pages/surplus-alloc/surplus-alloc"),
    });
    return;
  }
  try {
    await Promise.all([
      loadPendingAllocationAction(),
      loadWishes(),
      loadSurplusPool(),
      loadAssetAccounts(),
      refreshTodayDashboard(true),
    ]);
    remainingFen.value = poolRemainingFen.value;
    setAmountYuan(0);
    if (wishes.value.length) selectedWishId.value = wishes.value[0]._id;
    if (accounts.value.length) selectedAccountId.value = accounts.value[0]._id;
    // 初始化资金来源默认值（云端默认 → 本地记忆 → 不使用资金来源）
    if (!fundAccountId.value && fundDefaultId.value)
      fundAccountId.value = fundDefaultId.value;
  } catch (err) {
    console.error("[surplus-alloc] 加载失败", err);
  }
});
</script>

<style scoped lang="scss">
.alloc-page {
  // 本地补充色板：已切换为 g 系列（海盐蓝白）+ ink 系列主题色。
  // 变量名沿用历史命名以最小化改动；能引用全局主题变量的直接引用，半透明写对应色值。
  --sa-bg: var(--g0);
  --sa-white: #fff;
  --sa-white-72: rgba(255, 255, 255, 0.72);
  --sa-white-85: rgba(255, 255, 255, 0.85);
  --sa-green: var(--g5); // 历史命名，现为主蓝 g5
  --sa-green-soft: rgba(228, 245, 253, 0.8); // g1
  --sa-green-border: rgba(184, 228, 255, 0.4); // g2-1
  --sa-green-tint: rgba(105, 190, 254, 0.1); // g5
  --sa-green-shadow: rgba(105, 190, 254, 0.3); // g5
  --sa-caret: var(--g3);
  --sa-muted: var(--ink4);
  --sa-divider: rgba(28, 36, 54, 0.07); // ink 蓝灰
  --sa-mask: rgba(28, 36, 54, 0.42); // ink 蓝灰
  --sa-blue-light: var(--g9);
  --sa-blue: var(--g7);
  --sa-blue-shadow: rgba(67, 174, 246, 0.3); // g7

  position: relative; // 给 absolute 底部栏提供定位基准
  width: 750rpx;
  height: 100vh;
  margin: 0 auto;
  background: var(--sa-bg);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

// 滚动区：占满高度
.page-scroll {
  flex: 1;
  min-height: 0;
}
// 底部占位：作为滚动内容的一部分延伸到悬浮栏后，玻璃栏才有内容可透出。
// 高度需大于悬浮栏实际高度，留余量确保滚到底能看全最后一项（与 limit-setting 同款 380rpx）
.bottom-placeholder {
  height: 380rpx;
}

// 底部悬浮操作栏样式已抽到 GlassActionBar 组件，此处不再定义

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 88rpx 32rpx 20rpx;
  .back-btn {
    @include sj-flex-center;
    width: 72rpx;
    height: 72rpx;
    border-radius: 50%;
    background: var(--white-75);
    cursor: pointer;
    color: var(--ink3);
    font-size: 32rpx;
  }
  .topbar-title {
    font-size: 34rpx;
    font-weight: 700;
    color: var(--ink);
  }
}

// —— Hero：池展示 ——
.surplus-label {
  font-size: 24rpx;
  color: var(--ink4);
  display: block;
}
.surplus-amount {
  font-size: 96rpx;
  font-weight: 900;
  color: var(--ink);
  letter-spacing: -4rpx;

  &.muted {
    color: var(--sa-muted);
    display: block;
    margin-top: 16rpx;
  }
}
.surplus-amount-row {
  display: flex;
  align-items: baseline;
  justify-content: center;
  margin-top: 16rpx;

  .surplus-cny {
    font-size: 52rpx;
    font-weight: 800;
    color: var(--g5);
    margin-right: 12rpx;
  }
}
.surplus-date {
  font-size: 22rpx;
  color: var(--ink4);
  display: block;
  margin-top: 8rpx;
}

.section-title {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--ink);
  display: block;
  margin-bottom: 32rpx;
}

// —— 旧分配行（保留兼容） ——
.alloc-row {
  margin-bottom: 36rpx;

  &:last-child {
    margin-bottom: 0;
  }
}
.alloc-info {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 16rpx;
}
.alloc-emoji {
  font-size: 40rpx;
}
.alloc-name {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--ink2);
  display: block;
}
.alloc-amount {
  font-size: 22rpx;
  color: var(--g5);
  font-weight: 600;
}
.alloc-slider {
  margin: 8rpx 0;
}
.alloc-percent {
  font-size: 24rpx;
  color: var(--g5);
  font-weight: 700;
  text-align: right;
  display: block;
}

.wish-pick {
  margin-top: 16rpx;
  border-top: 2rpx solid var(--sa-divider);
  padding-top: 28rpx;

  &-title {
    font-size: 24rpx;
    font-weight: 700;
    color: var(--ink2);
    display: block;
    margin-bottom: 20rpx;
  }
  &-list {
    display: flex;
    flex-wrap: wrap;
    gap: 16rpx;
  }
  &-item {
    padding: 16rpx 24rpx;
    border-radius: 24rpx;
    background: var(--sa-green-soft);
    border: 2rpx solid var(--sa-green-border);
    display: flex;
    flex-direction: column;
    cursor: pointer;

    &.active {
      background: linear-gradient(135deg, var(--sa-green), var(--g5));
      border-color: transparent;

      text {
        color: var(--sa-white);
      }
      .wish-pick-sub {
        color: var(--sa-white-85);
      }
    }
    text:first-child {
      font-size: 24rpx;
      font-weight: 600;
      color: var(--ink2);
    }
  }
  &-sub {
    font-size: 18rpx;
    color: var(--ink4);
  }
}

// —— 目标选择 ——
.target-row {
  display: flex;
  gap: 20rpx;
  margin-bottom: 32rpx;
}
.target-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  padding: 24rpx 16rpx;
  border-radius: 28rpx;
  background: var(--sa-green-soft);
  border: 3rpx solid var(--sa-green-border);
  cursor: pointer;
  transition: all 0.18s;

  &.active {
    background: linear-gradient(135deg, var(--g2), var(--g5));
    border-color: transparent;

    .target-name {
      color: var(--sa-white);
    }
  }
}
.target-emoji {
  font-size: 44rpx;
}
.target-icon {
  width: 70rpx;
  height: 70rpx;
}
.target-name {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--ink2);
}

// —— 目标详情 ——
.target-detail {
  margin-top: 16rpx;
  margin-bottom: 32rpx;
}
.detail-title {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--ink2);
  display: block;
  margin-bottom: 20rpx;
}
.detail-sub {
  font-size: 24rpx;
  color: var(--ink3);
  display: block;
  line-height: 1.5;
}
.detail-empty {
  font-size: 24rpx;
  color: var(--ink4);
  display: block;
}

// —— 金额 ——
.amount-block {
  border-top: 2rpx solid var(--sa-divider);
  padding-top: 28rpx;
}
.amount-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;

  .detail-title {
    margin-bottom: 0;
  }
}
.amount-quick {
  display: flex;
  align-items: center; // 两个按钮垂直居中对齐到同一水平线
  gap: 16rpx;
}
.quick-btn {
  display: flex; // flex 让文字水平+垂直双向居中
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  font-weight: 700;
  color: var(--g5);
  width: 96rpx;
  box-sizing: border-box;
  height: 60rpx; // 与比例输入框等高
  padding: 0 16rpx;
  border-radius: 999rpx;
  background: var(--sa-green-tint);
  cursor: pointer;
}
.quick-combo {
  display: flex;
  align-items: center;
  gap: 4rpx;
  height: 60rpx; // 与「全部」按钮等高
  box-sizing: border-box;
  padding: 0 20rpx;
  border-radius: 999rpx;
  background: var(--sa-green-tint);
}
.combo-input {
  width: 56rpx;
  font-size: 22rpx;
  font-weight: 700;
  color: var(--g5);
  text-align: right;
}
.combo-unit {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--g5);
}
.combo-picker {
  display: flex; // % 和 ▼ 作为整体点击区，点任意处都能弹出滚轮
  align-items: center;
  gap: 4rpx;
  height: 60rpx;
  cursor: pointer;
}
.combo-caret-wrap {
  width: 36rpx;
  height: 36rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.combo-caret {
  font-size: 18rpx;
  line-height: 1;
  color: var(--g5);
  opacity: 0.65;
  transition: transform 0.2s;
}
.combo-caret-open {
  transform: rotate(180deg);
}
/* 内联比例刻度尺面板 */
.percent-ruler {
  margin: 4rpx 0 8rpx;
  padding: 20rpx 0 6rpx;
  border-radius: 28rpx;
  background: var(--sa-green-soft);
}
.amount-input-row {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}
.amount-cny {
  font-size: 44rpx;
  font-weight: 800;
  color: var(--ink);
}
.amount-max {
  font-size: 24rpx;
  color: var(--ink4);
  white-space: nowrap;
  flex-shrink: 0;
}
.amount-slider {
  margin: 20rpx 20rpx 12rpx;
}
.amount-remain {
  font-size: 22rpx;
  color: var(--ink4);
  display: block;
}

// —— 选择字段（点击弹窗） ——
.picker-field {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 28rpx;
  border-radius: 28rpx;
  background: var(--sa-green-soft);
  border: 3rpx solid var(--sa-green-border);
  cursor: pointer;
}
.picker-icon {
  width: 80rpx;
  height: 80rpx;
  flex-shrink: 0;
}
.picker-text {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.picker-name {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--ink);
}
.picker-sub {
  font-size: 22rpx;
  color: var(--ink4);
  margin-top: 4rpx;
}
.picker-arrow {
  font-size: 40rpx;
  color: var(--sa-caret);
}
// 资金来源余额成为瓶颈时的提示
.fund-limit-hint {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  color: var(--sa-muted);
}

// —— 底部选择弹窗（外壳/标题/关闭已由 BottomSheetModal 提供）——
// 列表：不设负 margin（uni-app 的 scroll-view 负 margin 会只左移导致内容偏左），
// 宽度 100% 落在组件 body 的 padding 内，自然水平居中
.picker-sheet-list {
  width: 100%;
  box-sizing: border-box;
  max-height: 56vh;
  margin: 0;
  padding: 16rpx 0 32rpx;
  // 底部安全区：iPhone 小黑条/手势条（旧 iOS 用 constant 兜底）
  padding-bottom: calc(32rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(32rpx + env(safe-area-inset-bottom));
}
.picker-opt {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 28rpx 24rpx;
  border-radius: 24rpx;
  cursor: pointer;

  &.active {
    background: var(--sa-green-tint);
  }
  &.active .picker-opt-name {
    color: var(--g5);
    font-weight: 800;
  }
}
.picker-opt-name {
  flex: 1;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--ink2);
}
.picker-opt-sub {
  font-size: 22rpx;
  color: var(--ink4);
}
.picker-opt-check {
  width: 36rpx;
  height: 36rpx;
  flex-shrink: 0;
}
.picker-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
  padding: 60rpx 0;
  font-size: 26rpx;
  color: var(--ink4);
}
.picker-empty-img {
  width: 240rpx;
  height: 180rpx; // 4:3，与 icon_empty_wish.png 同比例
}

.history-label {
  display: flex;
  align-items: center;
  gap: 12rpx;
  font-size: 26rpx;
  color: var(--ink3);
  font-weight: 600;
}
.history-icon {
  width: 50rpx;
  height: 50rpx;
  flex-shrink: 0;
}
.history-arrow {
  font-size: 36rpx;
  color: var(--sa-caret);
}
// 确认按钮样式已抽到 GlassActionBar 组件，此处不再定义

.empty-text {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--ink2);
  display: block;
  margin-bottom: 12rpx;
}
.empty-sub {
  font-size: 22rpx;
  color: var(--ink4);
  display: block;
}

/* ===== 液态玻璃卡片（与 limit-setting 同款：边缘折射晕带 + 整圈彩边 + 清透折射） =====
   覆盖全局 .glass-hero/.glass-mid/.glass-thin 的白底与阴影；no box-shadow。 */
.liquid-glass {
  position: relative;
  border: 0;
  background-color: transparent; // 覆盖全局玻璃卡的白底，保持近全透
  /* 边缘折射晕带：外扩一圈强滤镜，mask 挖空中心只留边缘环带扭曲背景 */
  &::before {
    content: "";
    position: absolute;
    inset: -12rpx;
    border-radius: 44rpx;
    z-index: 0;
    pointer-events: none;
    backdrop-filter: blur(24rpx) saturate(240%) contrast(1.3) brightness(1.1)
      hue-rotate(-8deg);
    -webkit-backdrop-filter: blur(24rpx) saturate(240%) contrast(1.3) brightness(1.1)
      hue-rotate(-8deg);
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
  /* 整圈彩边：由 glass-edge-N 变体提供 SVG 描边；这里给默认白蓝描边兜底 */
  &::after {
    content: "";
    position: absolute;
    inset: -2rpx;
    border-radius: inherit;
    z-index: 0;
    pointer-events: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 686 200' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='t' x1='0' y1='0' x2='1' y2='0'%3E%3Cstop offset='0' stop-color='%23FFFFFF' stop-opacity='.25'/%3E%3Cstop offset='.14' stop-color='%23FFFFFF' stop-opacity='.08'/%3E%3Cstop offset='.24' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.5' stop-color='%2345BEFF' stop-opacity='.5'/%3E%3Cstop offset='.76' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.86' stop-color='%23FFFFFF' stop-opacity='.08'/%3E%3Cstop offset='1' stop-color='%23FFFFFF' stop-opacity='.25'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x='1' y='1' width='684' height='198' rx='32' fill='none' stroke='url(%23t)' stroke-width='2'/%3E%3C/svg%3E");
    background-size: 100% 100%;
    background-repeat: no-repeat;
  }
  background-image:
    /* 折射亮环：纯中性白 */ radial-gradient(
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
  backdrop-filter: blur(3rpx) saturate(135%) contrast(1.04) brightness(1.03)
    hue-rotate(-4deg);
  -webkit-backdrop-filter: blur(3rpx) saturate(135%) contrast(1.04) brightness(1.03)
    hue-rotate(-4deg);
  box-shadow: none; // 去掉全局玻璃卡阴影
  /* 内容浮在玻璃伪元素之上（列具体 class，避免 wxss 不支持通配符 *） */
  .surplus-label,
  .surplus-amount-row,
  .surplus-date,
  .section-title,
  .target-row,
  .target-detail,
  .amount-block,
  .amount-quick,
  .picker-field,
  .detail-title,
  .detail-sub,
  .history-label,
  .history-arrow {
    position: relative;
    z-index: 1;
  }
}

/* 液态玻璃彩边变体：白 → 浅彩 → 蓝 → 浅彩 → 白（与 limit-setting 同款） */
@function edge-svg($x1, $y1, $x2, $y2, $blue, $c1, $c2, $vbh: 200) {
  $a: $blue - 0.22;
  $b: $blue - 0.11;
  $c: $blue + 0.11;
  $d: $blue + 0.22;
  @if $a < 0 {
    $a: 0;
  }
  @if $b < 0 {
    $b: 0;
  }
  @if $c > 1 {
    $c: 1;
  }
  @if $d > 1 {
    $d: 1;
  }
  $vh: $vbh - 2;
  @return url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 686 #{$vbh}' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='t' x1='#{$x1}' y1='#{$y1}' x2='#{$x2}' y2='#{$y2}'%3E%3Cstop offset='0' stop-color='%23FFFFFF' stop-opacity='.45'/%3E%3Cstop offset='#{$a}' stop-color='#{$c1}' stop-opacity='.32'/%3E%3Cstop offset='#{$b}' stop-color='%237CCBFF' stop-opacity='.26'/%3E%3Cstop offset='#{$blue}' stop-color='%236DBCF7' stop-opacity='.28'/%3E%3Cstop offset='#{$c}' stop-color='%237CCBFF' stop-opacity='.26'/%3E%3Cstop offset='#{$d}' stop-color='#{$c2}' stop-opacity='.32'/%3E%3Cstop offset='1' stop-color='%23FFFFFF' stop-opacity='.45'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x='1' y='1' width='684' height='#{$vh}' rx='32' fill='none' stroke='url(%23t)' stroke-width='2'/%3E%3C/svg%3E");
}
.liquid-glass.glass-edge-1::after {
  background-image: edge-svg(0, 0, 1, 0, 0.25, "%23C3B5F5", "%23C3B5F5");
} // 淡紫
.liquid-glass.glass-edge-2::after {
  background-image: edge-svg(0, 0, 1, 0, 0.75, "%23F2E2A8", "%23F2E2A8", 400);
} // 淡黄（内容较高，viewBox 400）
.liquid-glass.glass-edge-3::after {
  background-image: edge-svg(0, 0, 0, 1, 0.3, "%23F4BED4", "%23F4BED4");
} // 淡粉
</style>
