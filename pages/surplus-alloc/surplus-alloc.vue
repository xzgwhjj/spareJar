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
        class="glass-hero card-in-1"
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
        class="glass-mid"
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
              :src="cdn('/app_static/images/icon_select_wish.png')"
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
              :src="cdn('/app_static/images/icon_save_to_account.png')"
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
                <text class="combo-unit">%</text>
                <picker
                  class="combo-picker"
                  mode="selector"
                  :range="percentRange"
                  :value="percentPickerValue"
                  @change="onPercentChange"
                >
                  <view class="combo-caret-wrap">
                    <text class="combo-caret">▼</text>
                  </view>
                </picker>
              </view>
            </view>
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
            activeColor="#25cc5d"
            backgroundColor="rgba(194,242,200,0.3)"
            blockColor="#25cc5d"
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
              :src="cdn('/app_static/images/icon_save_to_account.png')"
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
        class="glass-thin"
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
            :src="cdn('/app_static/images/icon_allocate_history.png')"
            mode="aspectFit"
          />
          <text>查看分配历史</text>
        </view>
        <text class="history-arrow">›</text>
      </view>

      <!-- 底部留白，避免最后一项贴在固定按钮栏上 -->
      <view style="height: 32rpx" />
    </scroll-view>

    <!-- 确认按钮：固定底部，不随内容滚动 -->
    <view v-if="hasSurplus" class="confirm-bar">
      <view
        class="confirm-btn"
        :class="{ loading: allocating, disabled: !canConfirm }"
        @tap="confirmAlloc"
      >
        <text>{{ allocating ? "处理中…" : "确认分配" }}</text>
      </view>
    </view>

    <!-- 心愿/账户/资金来源选择弹窗 -->
    <view v-if="activePicker" class="picker-mask" @tap="closePicker">
      <view class="picker-sheet" @tap.stop>
        <view class="picker-sheet-head">
          <text class="picker-sheet-title">{{
            activePicker === "wish"
              ? "选择存入的心愿"
              : activePicker === "fund"
              ? "选择资金来源"
              : "选择存入的账户"
          }}</text>
          <text class="picker-sheet-close" @tap="closePicker">✕</text>
        </view>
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
              <text class="picker-opt-sub"
                >已存 ¥{{ formatFen(w.saved_amount || 0) }}</text
              >
              <image
                v-if="pickerWishId === w._id"
                class="picker-opt-check"
                :src="cdn('/app_static/images/icon_selected.png')"
                mode="aspectFit"
              />
            </view>
            <view v-if="!wishes.length" class="picker-empty"
              >暂无心愿，请先到心愿页创建</view
            >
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
      </view>
    </view>

    <!-- 全局数字键盘（单例）：由 main.js 全局注册 -->
    <amount-keyboard />
  </view>
<Toast />
</template>

<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useUserStore } from "@/stores/user.js";
import { formatFen } from "@/utils/money.js";
import { cdn } from "@/utils/cdn.js";
import NumInput from "@/components/NumInput.vue";
import PageHeader from '@/components/PageHeader.vue';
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
      icon: cdn("/app_static/images/icon_save_to_wish.png"),
      name: "存入心愿",
    },
    {
      key: "savings_pool",
      icon: cdn("/app_static/images/icon_save_to_pool.png"),
      name: "存入存款池",
    },
    {
      key: "account",
      icon: cdn("/app_static/images/icon_save_to_account.png"),
      name: "存入账户",
    },
  ];
  if (isDayDim.value)
    list.push({
      key: "roll_over",
      icon: cdn("/app_static/images/con_rollover_quota.png"),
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
  percentIndex.value = -1;
  percentInput.value = "";
  amountYuan.value = v;
  amountInput.value = v ? String(v) : "";
};
// 拖动中：只更新显示数字，不动 :value
// （小程序 slider 在拖动时频繁 setData value 会与原生手势竞争，导致滑块 thumb 停在旧位置）
const onSliderChanging = (e) => {
  let v = Math.floor(Number(e.detail.value) || 0);
  if (v < 0) v = 0;
  if (v > maxYuan.value) v = maxYuan.value;
  percentIndex.value = -1;
  percentInput.value = "";
  amountInput.value = v ? String(v) : "";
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
};
const setAmountMax = () => setAmountYuan(maxYuan.value);

const percentRange = Array.from({ length: 100 }, (_, i) => `${i}%`);
const percentPickerValue = computed(() =>
  percentIndex.value < 0 ? 0 : percentIndex.value
);
const applyPercent = (i) => {
  setAmountYuan(Math.floor((maxYuan.value * i) / 100));
  percentIndex.value = i;
  percentInput.value = String(i);
};
// 下拉选择
const onPercentChange = (e) => applyPercent(Number(e.detail.value) || 0);
// 手动输入 0~99，超出范围自动收敛到边界值
const onPercentInput = (e) => {
  const digits = String(e.detail.value || "").replace(/[^\d]/g, "");
  if (!digits) {
    percentIndex.value = -1;
    percentInput.value = "";
    return;
  }
  const n = Math.min(99, parseInt(digits, 10));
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
  // 本地补充色板（主题变量未覆盖的中间色/半透明，统一走 CSS 自定义属性）
  --sa-bg: #f2fcf2;
  --sa-white: #fff;
  --sa-white-72: rgba(255, 255, 255, 0.72);
  --sa-white-85: rgba(255, 255, 255, 0.85);
  --sa-green: #4fd974;
  --sa-green-soft: rgba(242, 252, 242, 0.8);
  --sa-green-border: rgba(194, 242, 200, 0.4);
  --sa-green-tint: rgba(37, 204, 93, 0.1);
  --sa-green-shadow: rgba(37, 204, 93, 0.3);
  --sa-caret: #c2f2c8;
  --sa-muted: #c2d6c8;
  --sa-divider: rgba(15, 28, 20, 0.06);
  --sa-mask: rgba(15, 28, 20, 0.4);
  --sa-blue-light: #7cc4fa;
  --sa-blue: #3b9de8;
  --sa-blue-shadow: rgba(59, 157, 232, 0.3);

  width: 750rpx;
  height: 100vh;
  margin: 0 auto;
  background: var(--sa-bg);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

// 滚动区：占满剩余高度；min-height:0 让 flex 子项可被压缩，给固定按钮栏让位
.page-scroll {
  flex: 1;
  min-height: 0;
}

// 确认按钮栏：固定底部，不随内容滚动
.confirm-bar {
  flex-shrink: 0; // 不被 scroll-view 的 flex:1 挤出屏幕
  padding: 20rpx 32rpx;
  // 底部安全区：iPhone 小黑条/手势条（旧 iOS 用 constant 兜底）
  padding-bottom: calc(20rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
  background: var(--sa-white-85);
  border-top: 2rpx solid var(--sa-divider);
}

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
    background: linear-gradient(135deg, var(--sa-green), var(--g5));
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
  gap: 16rpx;
}
.quick-btn {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--g5);
  padding: 8rpx 24rpx;
  border-radius: 999rpx;
  background: var(--sa-green-tint);
  cursor: pointer;
}
.quick-combo {
  display: flex;
  align-items: center;
  gap: 4rpx;
  padding: 8rpx 20rpx;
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
  display: block;
}
.combo-caret-wrap {
  width: 36rpx;
  height: 36rpx;
  margin-right: -8rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.combo-caret {
  font-size: 18rpx;
  line-height: 1;
  color: var(--g5);
  opacity: 0.65;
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

// —— 底部选择弹窗 ——
.picker-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: var(--sa-mask);
  z-index: 999;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.picker-sheet {
  width: 750rpx;
  max-height: 72vh;
  background: var(--sa-white);
  border-radius: 48rpx 48rpx 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  &-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 32rpx 36rpx 24rpx;
    border-bottom: 2rpx solid var(--sa-divider);
  }
  &-title {
    font-size: 30rpx;
    font-weight: 800;
    color: var(--ink);
  }
  &-close {
    font-size: 32rpx;
    color: var(--ink4);
    padding: 8rpx 16rpx;
    cursor: pointer;
  }
  &-list {
    max-height: 56vh;
    padding: 16rpx 24rpx 32rpx;
    // 底部安全区：iPhone 小黑条/手势条（旧 iOS 用 constant 兜底）
    padding-bottom: calc(32rpx + constant(safe-area-inset-bottom));
    padding-bottom: calc(32rpx + env(safe-area-inset-bottom));
  }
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
  text-align: center;
  padding: 60rpx 0;
  font-size: 26rpx;
  color: var(--ink4);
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
.confirm-btn {
  width: 100%;
  padding: 28rpx;
  border-radius: 32rpx;
  background: linear-gradient(135deg, var(--sa-green), var(--g5));
  text-align: center;
  color: var(--sa-white);
  font-size: 28rpx;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 8rpx 40rpx var(--sa-green-shadow);
}
.confirm-btn.disabled {
  opacity: 0.45;
  filter: grayscale(0.6);
  pointer-events: none;
}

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
</style>
