<template>
  <view class="history-page" data-cmp="SurplusHistory">
    <PageHeader title="结余与分配" @back="goBack" />

    <!-- 池状态（按维度：日=滚存累积，月/年=月池/年池剩余，与仪表盘/分配页同源） -->
    <view class="pool-card glass-mid">
      <text class="pool-label">{{ poolDisplay.title }}</text>
      <view class="pool-amount-row">
        <text class="pool-cny">¥</text>
        <text class="pool-amount">{{ poolDisplay.main }}</text>
      </view>
      <text class="pool-note">{{ poolDisplay.sub }}</text>
    </view>

    <!-- 统计（随筛选联动） -->
    <view class="glass-mid stats-card">
      <view class="stats-row">
        <view v-for="s in stats" :key="s.label" class="stat-block">
          <text class="stat-val" :style="{ color: s.color }">¥{{ s.value }}</text>
          <text class="stat-lbl">{{ s.label }}</text>
        </view>
      </view>
    </view>

    <!-- 资金来源流向（随筛选联动）：按账户统计预算转出/取回/净回流 -->
    <view v-if="fundFlows.length" class="glass-mid fund-flow-card">
      <view class="fund-flow-head">
        <text class="fund-flow-title">资金来源流向</text>
        <text class="fund-flow-sub">净回流 = 取回 − 转出</text>
      </view>
      <view v-for="f in fundFlows" :key="f.accountId" class="fund-flow-row">
        <text class="fund-flow-name">{{ f.name }}</text>
        <text class="fund-flow-detail"
          >转出 ¥{{ formatFen(f.outFen) }} · 取回 ¥{{ formatFen(f.inFen) }}</text
        >
        <text
          class="fund-flow-net"
          :style="{ color: f.netFen >= 0 ? 'var(--g5)' : 'var(--ink3)' }"
          >{{ f.netFen >= 0 ? "+" : "" }}¥{{ formatFen(f.netFen) }}</text
        >
      </view>
    </view>

    <!-- 日期筛选 + 列表（同一卡片：筛选固定可见，列表在卡内滚动） -->
    <view class="glass-mid filter-card">
      <view class="filter-modes">
        <view
          v-for="f in filterOptions"
          :key="f.key"
          class="filter-chip"
          :class="{ active: filterMode === f.key }"
          @tap="filterMode = f.key"
        >
          <text>{{ f.label }}</text>
        </view>
      </view>
      <!-- 仅看可取回 + 日期选择框：同一行，左右两端对齐 -->
      <view class="filter-row">
        <!-- 仅看可取回（与日期筛选叠加） -->
        <view class="filter-extra">
          <view
            class="filter-toggle"
            :class="{ active: onlyRetrievable }"
            @tap="onlyRetrievable = !onlyRetrievable"
          >
            <text>仅看可取回</text>
          </view>
        </view>

        <WheelPicker
          v-if="filterMode !== 'all'"
          class="filter-picker"
          :columns="dateColumns"
          :value="pickerIndexes"
          title="选择日期"
          @columnchange="onDateColumnChange"
          @confirm="onDateConfirm"
        >
          <template #trigger>
            <view class="filter-picker-inner">
              <text class="filter-picker-tip">{{ datePickerTip }}</text>
              <text class="filter-picker-value">{{ filterLabel }} ▾</text>
            </view>
          </template>
        </WheelPicker>
      </view>
      <text v-if="onlyRetrievable" class="filter-extra-tip"
        >已过滤出 {{ filteredRows.length }} 条可取回</text
      >

      <scroll-view class="page-scroll" scroll-y enhanced :show-scrollbar="false">
        <template v-if="groupedHistory.length">
          <block v-for="(group, gi) in groupedHistory" :key="gi">
            <text class="date-sticky">{{ group.date }}</text>
            <view
              v-for="(item, ii) in group.items"
              :key="ii"
              class="history-card glass-thin card-item"
            >
              <view class="history-row">
                <view class="history-head">
                  <image
                    v-if="item.icon"
                    class="history-icon"
                    :src="item.icon"
                    mode="aspectFit"
                  />
                  <text v-else class="history-emoji">💰</text>
                  <view>
                    <text class="history-name">{{ item.name }}</text>
                    <text class="history-desc">{{ item.desc }}</text>
                  </view>
                </view>
                <view class="history-side">
                  <text class="history-amount" :style="{ color: item.color }">{{
                    item.sign
                  }}¥{{ item.amount }}</text
                  >
                  <view
                    v-if="retrieveInfo(item)"
                    class="history-retrieve"
                    :class="{ loading: retrievingId === item.id }"
                    @tap.stop="retrieveRow(item)"
                  >
                    <text>{{ retrievingId === item.id ? "取回中…" : "取回" }}</text>
                  </view>
                </view>
              </view>
            </view>
          </block>
        </template>
        <view v-else class="empty-wrap">
          <image class="empty-icon" :src="emptyIcon" mode="aspectFit" />
          <text class="empty-text">{{ emptyText }}</text>
          <text class="empty-sub">{{ emptySub }}</text>
        </view>

        <!-- 分页：加载更多（通用分页器状态） -->
        <view v-if="pagerState.canLoadMore" class="load-more-wrap">
          <view class="load-more-btn" @tap="pager.loadMore">
            <text
              >加载更多（还有
              {{ filteredRows.length - pagerState.list.length }} 条）</text
            >
          </view>
        </view>
        <view v-else-if="pagerState.isNoMore" class="load-more-wrap">
          <text class="load-more-end">— 已加载全部 —</text>
        </view>
        <view style="height: 48rpx" />
      </scroll-view>
    </view>

    <!-- 取回规则说明（默认一行摘要，可展开查看完整规则） -->
    <view class="filter-note glass-thin">
      <view class="filter-note-head" @tap="noteOpen = !noteOpen">
        <text class="filter-note-summary"
          >取回规则：仅可取回{{ periodWord }}的转出记录</text
        >
        <text class="filter-note-toggle">{{ noteOpen ? "收起 ▴" : "详情 ▾" }}</text>
      </view>
      <view v-if="noteOpen" class="filter-note-body">
        <text class="filter-note-line"
          >· 时间范围：仅{{
            periodWord
          }}（当前期间）的转出记录可取回；往期记录已过期，不可再操作。</text
        >
        <text class="filter-note-line"
          >· 单笔上限：该笔转出金额、来源余额（存款池 / 心愿 / 账户）、{{
            periodWord
          }}已转出净额，三者取较小值。</text
        >
        <text class="filter-note-line"
          >· 取回后：钱从来源回到{{
            poolName
          }}，池剩余增加，剩余天数的每日可花参考值也随之提高。</text
        >
        <text class="filter-note-line"
          >· 每笔转出受本期已转出净额限制，重复取回会被上限拦住，不会超额。</text
        >
        <text class="filter-note-line"
          >· 列表中没有「取回」按钮的行：往期已过期，或本期但可提份额已为 0。</text
        >
      </view>
    </view>

    <!-- 单项取回二次确认：统一 BaseModal -->
    <BaseModal
      :show="!!retrieveTarget"
      title="确认取回"
      cancel-text="取消"
      confirm-text="确认取回"
      :show-close="false"
      :close-on-overlay="false"
      @confirm="confirmRetrieveRow"
      @update:show="onRetrieveModalShow"
    >
      <view class="retrieve-confirm-body">
        <text class="retrieve-confirm-amount">¥{{ retrieveTargetAmount }}</text>
        <text class="retrieve-confirm-line"
          >从{{ retrieveTargetShort }}取回{{ retrieveTargetAmount }}到{{
            poolName
          }}？取回后{{ poolName }}剩余会增加。</text
        >
      </view>
    </BaseModal>

    <!-- 全局数字键盘（单例）：由 main.js 全局注册 -->
    <amount-keyboard />
  </view>
  <Toast />
</template>

<script setup>
import { ref, computed, reactive, onMounted, onUnmounted, watch } from "vue";
import { createPager } from "@/utils/pager.js";
import BaseModal from "@/components/BaseModal.vue";
import PageHeader from "@/components/PageHeader.vue";
import WheelPicker from "@/components/WheelPicker.vue";
import { useUserStore } from "@/stores/user.js";
import { formatFen } from "@/utils/money.js";
import { cdn } from "@/utils/cdn.js";
import { todayDateKey } from "@/utils/date.js";
import { buildRetrieveParams } from "@/utils/surplus-retrieve.js";

const {
  state,
  poolDisplay,
  refreshTodayDashboard,
  loadSurplusAllocationsAction,
  loadBudgetTransfersAction,
  transferBudgetInAction,
  loadWishes,
  loadSurplusPool,
  loadAssetAccounts,
} = useUserStore();

// 维度感知：日=滚存/分配；月/年=月池/年池 + 转出/取回
const dim = computed(() => (state.settings && state.settings.limit_dim) || "day");
const isDayDim = computed(() => dim.value === "day");
// 池名称（按维度）：日=结余池、月=月池、年=年池
const poolName = computed(() =>
  dim.value === "year" ? "年池" : dim.value === "month" ? "月池" : "结余池"
);
// 空态副文案：按维度动态说明
const emptySubText = computed(() =>
  isDayDim.value
    ? "每日有结余时，来这里分配去向"
    : `还没有${poolName.value}的转出记录，可转出至存款池/心愿/账户，或取回`
);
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

const dayAllocations = ref([]);
const budgetTransfers = ref([]);

// 资金来源账户显示名：优先用当前账户名（可能被改名），回退流水冗余名称，再回退"已删除的账户"
const fundDisplayName = (id, storedName) => {
  if (!id) return "";
  const a = (state.assets || []).find((x) => x._id === id);
  if (a) return a.name;
  return storedName || "已删除的账户";
};

// 金额颜色优先级：取回(最高) > 已取回的存入 > 类型默认色(TYPE_META)
const AMOUNT_COLOR_RETRIEVE = "var(--y3)"; // 取回记录：与顶部统计「取回」同色（金桔黄，区别于存款池绿）
const AMOUNT_COLOR_RETRIEVED = "var(--ink4)"; // 已取回的存入：中性色，表示已完成

const TYPE_META = {
  roll_over: {
    icon: cdn("/app_static/images/icon_deposit_rollover.png"),
    name: "滚存次日额度",
    short: "滚存",
    color: "var(--g5)",
  },
  wish: {
    icon: cdn("/app_static/images/icon_deposit_wish.png?v=20261219"),
    name: "存入心愿",
    short: "心愿",
    color: "var(--y5)",
  },
  savings_pool: {
    icon: cdn("/app_static/images/icon_deposit_pool.png?v=20261219"),
    name: "存入存款池",
    short: "存款池",
    color: "var(--mint)",
  },
  account: {
    icon: cdn("/app_static/images/icon_deposit_account.png?v=20261219"),
    name: "存入账户",
    short: "账户",
    color: "var(--pu5)",
  },
};

// 统一行模型：日=分配记录；月/年=预算转出/取回流水
// 符号统一以「池/预算」为主体：流出（转出、存入别处）记 −，回流（取回、滚存次日）记 +
const flatRows = computed(() => {
  const rows = [];
  if (isDayDim.value) {
    dayAllocations.value.forEach((a) => {
      const items = Array.isArray(a.items) ? a.items : [];
      items.forEach((it) => {
        const meta = TYPE_META[it.target_type] || {
          icon: "",
          name: it.target_type,
          short: it.target_type,
          color: "var(--ink3)",
        };
        // 符号以「结余池/预算」为主体：滚存次日=钱仍在预算内(次日额度+)记 +
        // 存入心愿/存款池/账户=钱离开预算记 -
        const staysInBudget = it.target_type === "roll_over";
        rows.push({
          date: a.date_key,
          icon: meta.icon,
          name: meta.name,
          short: meta.short,
          desc: `${a.is_auto ? "日结自动" : "手动"}${
            staysInBudget ? "滚入次日额度" : `流出至${meta.short}`
          }`,
          color: meta.color,
          sign: staysInBudget ? "+" : "-",
          amount: formatFen(it.amount || 0),
          amountFen: it.amount || 0,
          key: it.target_type,
          dir: "alloc",
        });
      });
    });
  } else {
    // retrieved 由后端 listBudgetTransfers 聚合返回（取回记录 ref_out_id → 原转出），前端只做展示
    budgetTransfers.value.forEach((l) => {
      const meta = TYPE_META[l.target_type] || {
        icon: "",
        name: l.target_type,
        short: l.target_type,
        color: "var(--ink3)",
      };
      const isOut = l.direction === "out";
      // 是否属于当前期间（月/年）：只有本期的转出还能取回
      const isCurrentPeriod = !!l.period_key && l.period_key === periodKey.value;
      // 该笔转出是否已被取回（后端聚合字段）
      const retrieved = isOut && !!l.retrieved;
      // 往期转出且未被取回：已过可取回期（只读，不再开放取回）
      const expired = isOut && !isCurrentPeriod && !retrieved;
      // 资金来源账户（转出时从哪个账户扣；取回时退回哪个账户）
      const fundName = fundDisplayName(l.fund_account_id, l.fund_account_name);
      let desc;
      if (isOut) {
        desc = fundName ? `${fundName} 转出至${meta.short}` : `转出至${meta.short}`;
        if (retrieved) desc += " · 已取回";
      } else if (l.fund_refund_skipped) {
        desc = `从${meta.short}取回（未能退回资金来源）`;
      } else if (fundName) {
        desc = l.fund_refund_fallback
          ? `从${meta.short}取回，退回${fundName}（原账户已删）`
          : `从${meta.short}取回，退回${fundName}`;
      } else {
        desc = `从${meta.short}取回`;
      }
      // 金额颜色优先级：取回 > 已取回的存入 > 类型默认色
      const amountColor = !isOut
        ? AMOUNT_COLOR_RETRIEVE
        : retrieved
        ? AMOUNT_COLOR_RETRIEVED
        : meta.color;
      rows.push({
        date: (l.created_at || "").slice(0, 10),
        id: l._id || "",
        icon: meta.icon,
        name: meta.name,
        short: meta.short,
        desc,
        color: amountColor,
        // 符号以「月池/年池」为主体：转出=流出记 -，取回=回流记 +
        sign: isOut ? "-" : "+",
        amount: formatFen(l.amount || 0),
        amountFen: l.amount || 0,
        key: l.target_type,
        dir: l.direction,
        isCurrentPeriod,
        expired,
        periodType: l.period_type || "",
        periodKey: l.period_key || "",
        sourceId: l.target_id || null,
        // 资金来源（供按账户统计预算流向）
        fundAccountId: l.fund_account_id || "",
        fundAccountName: l.fund_account_name || "",
      });
    });
  }
  return rows.sort((a, b) => (a.date < b.date ? 1 : -1));
});

// —— 日期筛选：日 / 月 / 年 / 全部 ——
const filterOptions = [
  { key: "all", label: "全部" },
  { key: "day", label: "日" },
  { key: "month", label: "月" },
  { key: "year", label: "年" },
];
const filterMode = ref("all"); // all | day | month | year
const filterDay = ref(todayDateKey());
const filterMonth = ref(todayDateKey().slice(0, 7));
const filterYear = ref(todayDateKey().slice(0, 4));
// 仅看可取回：与日期筛选叠加，快速过滤出当前能操作取回的条目
const onlyRetrievable = ref(false);
// 期间用语：本月 / 本年
const periodWord = computed(() =>
  dim.value === "year" ? "本年" : dim.value === "month" ? "本月" : "本期"
);
// 取回规则说明是否展开
const noteOpen = ref(false);
const filterLabel = computed(() => {
  if (filterMode.value === "day") return filterDay.value;
  if (filterMode.value === "month") return filterMonth.value;
  if (filterMode.value === "year") return `${filterYear.value} 年`;
  return "全部";
});
// —— 日期滚轮（通用 WheelPicker，多列联动）——
// 年份范围：当前年往前 10 年到往后 1 年（覆盖历史记录筛选）
const YEAR_SPAN_BEFORE = 10;
const curYear = Number(todayDateKey().slice(0, 4));
const yearOptions = Array.from(
  { length: YEAR_SPAN_BEFORE + 2 },
  (_, i) => String(curYear - YEAR_SPAN_BEFORE + i)
);
const monthOptions = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
function daysInMonth(y, m) {
  return new Date(Number(y), Number(m), 0).getDate();
}
const dayOptions = (y, m) =>
  Array.from({ length: daysInMonth(y, m) }, (_, i) => String(i + 1).padStart(2, "0"));

const datePickerTip = computed(() =>
  filterMode.value === "day"
    ? "选择日期"
    : filterMode.value === "month"
    ? "选择月份"
    : "选择年份"
);

// 滚轮临时下标：[年, 月, 日]，按当前筛选值初始化；滚动时联动，确认时才写回筛选
const draftIdx = ref([0, 0, 0]);
function syncDraftFromFilter() {
  const y = Math.max(0, yearOptions.indexOf(filterYear.value));
  const m = Math.max(0, Number(filterMonth.value.slice(5, 7) || 1) - 1);
  const maxD = daysInMonth(yearOptions[y], monthOptions[m]);
  const d = Math.max(0, Math.min(maxD - 1, Number(filterDay.value.slice(8, 10) || 1) - 1));
  draftIdx.value = [y, m, d];
}
syncDraftFromFilter();

// 列数据：日=3列、月=2列、年=1列；天数随年月联动
const dateColumns = computed(() => {
  const [y, m] = draftIdx.value;
  const cols = [yearOptions];
  if (filterMode.value === "day" || filterMode.value === "month") cols.push(monthOptions);
  if (filterMode.value === "day") cols.push(dayOptions(yearOptions[y], monthOptions[m]));
  return cols;
});
// 传给组件的 value：按当前模式截取对应列的下标
const pickerIndexes = computed(() => {
  if (filterMode.value === "year") return [draftIdx.value[0]];
  if (filterMode.value === "month") return [draftIdx.value[0], draftIdx.value[1]];
  return draftIdx.value.slice();
});

// 某列滚动变化：更新临时下标；年/月变化时钳制天数，重建日期列
const onDateColumnChange = ({ col, index }) => {
  const next = draftIdx.value.slice();
  next[col] = index;
  if (col === 0 || col === 1) {
    const maxD = daysInMonth(yearOptions[next[0]], monthOptions[next[1]]);
    if (next[2] >= maxD) next[2] = maxD - 1;
  }
  draftIdx.value = next;
};

// 确认：把临时下标写回筛选值
const onDateConfirm = () => {
  const [y, m, d] = draftIdx.value;
  const ys = yearOptions[y];
  const ms = monthOptions[m];
  if (filterMode.value === "day") filterDay.value = `${ys}-${ms}-${dayOptions(ys, ms)[d]}`;
  else if (filterMode.value === "month") filterMonth.value = `${ys}-${ms}`;
  else filterYear.value = ys;
};

// 模式切换 / 筛选值外部变化时，同步临时下标
watch([filterMode, filterDay, filterMonth, filterYear], syncDraftFromFilter);

// 筛选后的行：统计与列表都以它为准，保证联动
// 先按“可取回”过滤（与日期筛选叠加），再按日期过滤
const filteredRows = computed(() => {
  let rows = flatRows.value;
  if (onlyRetrievable.value) rows = rows.filter((r) => retrieveInfo(r));
  if (filterMode.value === "day") return rows.filter((r) => r.date === filterDay.value);
  if (filterMode.value === "month")
    return rows.filter((r) => r.date.startsWith(filterMonth.value));
  if (filterMode.value === "year")
    return rows.filter((r) => r.date.startsWith(filterYear.value));
  return rows;
});

// 空态文案（区分：完全无数据 / 有数据但无可取回 / 日期筛选无匹配）
const emptyText = computed(() => {
  if (!flatRows.value.length) return "还没有分配记录";
  if (onlyRetrievable.value) return "没有可取回的条目";
  return "没有符合条件的记录";
});
const emptySub = computed(() => {
  if (!flatRows.value.length) return emptySubText.value;
  if (onlyRetrievable.value) return "只有本期的转出记录可以取回，往期已过期";
  return "换个日期 / 月份 / 年份看看";
});
// 空态图片：按空态文案匹配对应插画（取回/筛选/通用）
const emptyIcon = computed(() => {
  if (emptyText.value === "没有可取回的条目")
    return cdn("/app_static/images/icon_withdraw_empty.png?v=20261219");
  if (emptyText.value === "没有符合条件的记录")
    return cdn("/app_static/images/icon_filter_empty.png?v=20261219");
  return cdn("/app_static/images/icon_allocate_no_history.png");
});

// 分页：复用通用分页器 utils/pager.js（数据已全量加载，fetcher 按页切片并给出精确 hasMore）
const PAGE_SIZE = 20;
const pager = createPager({
  fetcher: async (page, size) => {
    const all = filteredRows.value;
    const start = (page - 1) * size;
    const items = all.slice(start, start + size);
    return { list: items, hasMore: start + items.length < all.length };
  },
  pageSize: PAGE_SIZE,
  immediate: false,
});
// 响应式适配：分页器状态 → reactive 对象，供模板直接渲染
const pagerState = reactive(pager.getState());
pager.subscribe((s) => Object.assign(pagerState, s));
onUnmounted(() => pager.destroy());
// 重新加载第一页（数据就绪 / 筛选变化时调用）
const reloadPager = () => {
  pager.reset();
  pager.loadFirst();
};
// 筛选条件变化 → 重置分页并重载
watch([filterMode, filterDay, filterMonth, filterYear, onlyRetrievable], () => {
  reloadPager();
});

// 统计：随筛选联动；日按目标(滚存/心愿/存款池/账户)，月/年按方向(转出/取回)
const stats = computed(() => {
  if (isDayDim.value) {
    const sum = (k) =>
      filteredRows.value.filter((r) => r.key === k).reduce((s, r) => s + r.amountFen, 0);
    return [
      { label: "总计滚存", value: formatFen(sum("roll_over")), color: "var(--g5)" },
      { label: "总计心愿", value: formatFen(sum("wish")), color: "var(--y5)" },
      { label: "总计存款池", value: formatFen(sum("savings_pool")), color: "var(--b5)" },
      { label: "总计账户", value: formatFen(sum("account")), color: "var(--pu5)" },
    ];
  }
  const outSum = filteredRows.value
    .filter((r) => r.dir === "out")
    .reduce((s, r) => s + r.amountFen, 0);
  const inSum = filteredRows.value
    .filter((r) => r.dir === "in")
    .reduce((s, r) => s + r.amountFen, 0);
  // 本期转出 − 本期取回 = 还可取回净额；往期转出 = 已过期不可取回
  const curOut = filteredRows.value
    .filter((r) => r.dir === "out" && r.isCurrentPeriod)
    .reduce((s, r) => s + r.amountFen, 0);
  const curIn = filteredRows.value
    .filter((r) => r.dir === "in" && r.isCurrentPeriod)
    .reduce((s, r) => s + r.amountFen, 0);
  const expiredSum = filteredRows.value
    .filter((r) => r.dir === "out" && r.expired)
    .reduce((s, r) => s + r.amountFen, 0);
  return [
    { label: "转出", value: formatFen(outSum), color: "var(--g5)" },
    { label: "取回", value: formatFen(inSum), color: AMOUNT_COLOR_RETRIEVE },
    {
      label: "可取回",
      value: formatFen(Math.max(0, curOut - curIn)),
      color: "var(--g5)",
    },
    { label: "已过期", value: formatFen(expiredSum), color: "var(--ink4)" },
  ];
});

// 按「资金来源账户」统计预算流向（随筛选联动；仅月/年、仅记了来源的流水）
// outFen = 作为资金来源被扣；inFen = 取回时退回；netFen = 净回流（正=账户收回钱）
const fundFlows = computed(() => {
  if (isDayDim.value) return [];
  const map = new Map();
  filteredRows.value.forEach((r) => {
    if (!r.fundAccountId) return;
    let f = map.get(r.fundAccountId);
    if (!f) {
      f = {
        accountId: r.fundAccountId,
        name: fundDisplayName(r.fundAccountId, r.fundAccountName),
        outFen: 0,
        inFen: 0,
      };
      map.set(r.fundAccountId, f);
    }
    if (r.dir === "out") f.outFen += r.amountFen;
    else if (r.dir === "in") f.inFen += r.amountFen;
  });
  return [...map.values()]
    .map((f) => ({ ...f, netFen: f.inFen - f.outFen }))
    .sort((a, b) => Math.abs(b.netFen) - Math.abs(a.netFen));
});

// 列表按“分页器当前累积的行”分组展示
const groupedHistory = computed(() => {
  const groups = {};
  pagerState.list.forEach((h) => {
    if (!groups[h.date]) groups[h.date] = [];
    groups[h.date].push(h);
  });
  return Object.entries(groups).map(([date, items]) => ({ date, items }));
});

// —— 单项取回：列表每一项直接取回该笔转出（仅月/年、仅本期、仅转出记录） ——
// 来源余额：存款池余额 / 心愿已存 / 账户余额
const sourceBalanceFen = (targetType, targetId) => {
  if (targetType === "savings_pool")
    return (state.savingsPool && state.savingsPool.balance) || 0;
  if (targetType === "wish") {
    const w = (state.wishes || []).find((x) => x._id === targetId);
    return w ? w.saved_amount || 0 : 0;
  }
  if (targetType === "account") {
    const a = (state.assets || []).find((x) => x._id === targetId);
    return a ? a.current_balance || 0 : 0;
  }
  return 0;
};
// 本期已转出净额（往期已标 expired，不会到这里）
const periodMovedOutFen = computed(() => {
  const s = state.dashboard && state.dashboard.settlement;
  if (!s) return 0;
  return dim.value === "year" ? s.year_moved_out_fen || 0 : s.month_moved_out_fen || 0;
});
// 该行可取回参数（金额 = min(该笔, 来源余额, 本期已转出)）；不可取回返回 null
const retrieveInfo = (item) =>
  buildRetrieveParams(
    item,
    dim.value,
    sourceBalanceFen(item.key, item.sourceId),
    periodMovedOutFen.value
  );

// 正在取回的行 id（null 表示无；不可用 ""，否则会与缺 _id 的行误判）
const retrievingId = ref(null);
const retrieveIdemKey = ref("");
// 幂等键：同一笔重试复用，成功即清除（避免超时重试导致重复入账）
const ensureRetrieveIdemKey = () => {
  if (!retrieveIdemKey.value) {
    retrieveIdemKey.value = `${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }
  return retrieveIdemKey.value;
};
// 数据加载（首屏与取回后刷新共用）
const loadData = async () => {
  if (isDayDim.value) {
    dayAllocations.value = await loadSurplusAllocationsAction();
  } else {
    // 优先全量流水（跨期筛选）；旧版后端要求期间参数时回退本期
    let all = await loadBudgetTransfersAction();
    if (!all.length) {
      all = await loadBudgetTransfersAction(periodType.value, periodKey.value);
    }
    budgetTransfers.value = all;
  }
};
// 待确认取回的行（驱动 BaseModal 显隐）
const retrieveTarget = ref(null);
const retrieveTargetShort = computed(() =>
  retrieveTarget.value ? retrieveTarget.value.short || retrieveTarget.value.name : ""
);
const retrieveTargetAmount = computed(() => {
  const item = retrieveTarget.value;
  if (!item) return "0";
  const info = retrieveInfo(item);
  return info ? formatFen(info.amountFen) : "0";
});
const onRetrieveModalShow = (v) => {
  if (!v) retrieveTarget.value = null;
};
// 点击「取回」：校验后打开统一 BaseModal 二次确认
const retrieveRow = (item) => {
  const info = retrieveInfo(item);
  if (!info) {
    uni.showToast({ title: "该笔暂无可取回金额", icon: "none" });
    return;
  }
  if (retrievingId.value) return; // 同时只允许一笔
  retrieveTarget.value = item;
};
// BaseModal 确认：仅执行该笔 → 刷新列表与统计
const confirmRetrieveRow = async () => {
  const item = retrieveTarget.value;
  if (!item || retrievingId.value) return;
  const info = retrieveInfo(item);
  if (!info) {
    uni.showToast({ title: "该笔暂无可取回金额", icon: "none" });
    return;
  }
  retrievingId.value = item.id;
  try {
    await transferBudgetInAction(
      info.periodType,
      info.periodKey,
      info.sourceType,
      info.sourceId,
      info.amountFen / 100,
      "历史页取回",
      ensureRetrieveIdemKey(),
      item.id // ref_out_id：精确取回该笔，后端据此原路退回资金来源
    );
    retrieveIdemKey.value = "";
    // 刷新池状态 / 流水 / 来源余额，列表与统计即时更新
    await Promise.all([
      refreshTodayDashboard(true),
      loadData(),
      loadWishes(),
      loadSurplusPool(),
      loadAssetAccounts(),
    ]);
    reloadPager();
    uni.showToast({ title: "已取回", icon: "success" });
  } catch (e) {
    uni.showToast({ title: (e && e.message) || "取回失败", icon: "none" });
  } finally {
    retrievingId.value = "";
  }
};

const goBack = () => uni.navigateBack();

onMounted(async () => {
  if (!state.uid) return;
  try {
    // 保证池状态最新（poolDisplay 与取回上限都依赖日结）
    await refreshTodayDashboard(true);
    // 来源余额（存款池/心愿/账户）用于计算单笔可取回金额
    await Promise.all([loadData(), loadWishes(), loadSurplusPool(), loadAssetAccounts()]);
    reloadPager();
  } catch (err) {
    console.error("[surplus-history] 加载失败", err);
    dayAllocations.value = [];
    budgetTransfers.value = [];
    reloadPager();
  }
});
</script>

<style scoped lang="scss">
.history-page {
  width: 750rpx;
  height: 100vh;
  margin: 0 auto;
  background: var(--g0);
  display: flex;
  flex-direction: column;
  overflow: hidden;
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

// —— 池状态卡（按维度） ——
.pool-card {
  margin: 24rpx 32rpx;
  padding: 32rpx;
  border-radius: 32rpx;

  .pool-label {
    font-size: 24rpx;
    color: var(--ink4);
    display: block;
  }
  .pool-amount-row {
    display: flex;
    align-items: baseline;
    margin: 12rpx 0;

    .pool-cny {
      font-size: 40rpx;
      font-weight: 800;
      color: var(--g5);
      margin-right: 10rpx;
    }
    .pool-amount {
      font-size: 64rpx;
      font-weight: 900;
      color: var(--ink);
      letter-spacing: -2rpx;
    }
  }
  .pool-note {
    font-size: 22rpx;
    color: var(--ink3);
    display: block;
  }
  .pool-warn {
    font-size: 20rpx;
    color: var(--y6);
    margin-top: 12rpx;
    display: block;
  }
}

// —— 日期筛选 + 列表（同一卡片：筛选固定，列表卡内滚动） ——
.filter-card {
  --sa-white: #fff;

  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  margin: 0 32rpx 24rpx;
  padding: 24rpx 0 0;

  .filter-modes {
    display: flex;
    gap: 16rpx;
    margin: 0 28rpx;
  }
  .filter-chip {
    flex: 1;
    padding: 12rpx 0;
    border-radius: 999rpx;
    text-align: center;
    font-size: 24rpx;
    font-weight: 700;
    color: var(--ink2);
    background: var(--g0);
    border: 2rpx solid var(--g2);
    cursor: pointer;
    transition: all 0.18s;

    &.active {
      color: var(--sa-white);
      background: linear-gradient(135deg, var(--g4), var(--g5));
      border-color: transparent;
    }
  }
  .filter-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
    margin: 20rpx 28rpx 0;
  }
  .filter-picker {
    min-width: 0;

    .filter-picker-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24rpx;
      padding: 10rpx 18rpx;
      border-radius: 14rpx;
      background: var(--g0);
      border: 2rpx solid var(--g2);
    }
    .filter-picker-tip {
      font-size: 20rpx;
      line-height: 32rpx;
      color: var(--ink4);
    }
    .filter-picker-value {
      font-size: 24rpx;
      line-height: 32rpx;
      font-weight: 800;
      color: var(--g5);
    }
  }
  .filter-extra {
    display: flex;
    align-items: center;
    gap: 16rpx;
    flex-shrink: 0;
  }
  .filter-toggle {
    padding: 8rpx 24rpx;
    border-radius: 999rpx;
    background: var(--g0);
    border: 2rpx solid var(--g2);
    font-size: 22rpx;
    font-weight: 700;
    color: var(--ink2);
    cursor: pointer;
    transition: all 0.18s;

    &.active {
      color: var(--sa-white);
      background: linear-gradient(135deg, var(--g4), var(--g5));
      border-color: transparent;
    }
  }
  .filter-extra-tip {
    display: block;
    margin: 12rpx 28rpx 0;
    font-size: 20rpx;
    color: var(--ink4);
  }
}

// —— 资金来源流向（统计卡下方） ——
.fund-flow-card {
  flex-shrink: 0; // 不被上方 flex:1 的筛选卡挤出屏幕
  margin: 0 32rpx 24rpx;
  padding: 24rpx 28rpx;

  .fund-flow-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 16rpx;
    margin-bottom: 12rpx;
  }
  .fund-flow-title {
    font-size: 24rpx;
    font-weight: 800;
    color: var(--ink2);
  }
  .fund-flow-sub {
    font-size: 20rpx;
    color: var(--ink4);
  }
  .fund-flow-row {
    display: flex;
    align-items: center;
    gap: 12rpx;
    padding: 10rpx 0;

    & + .fund-flow-row {
      border-top: 2rpx solid var(--g1);
    }
  }
  .fund-flow-name {
    flex-shrink: 0;
    max-width: 160rpx;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 24rpx;
    font-weight: 700;
    color: var(--ink2);
  }
  .fund-flow-detail {
    flex: 1;
    min-width: 0;
    font-size: 20rpx;
    color: var(--ink4);
  }
  .fund-flow-net {
    flex-shrink: 0;
    font-size: 24rpx;
    font-weight: 800;
  }
}

// —— 取回规则说明（筛选卡下方，常驻可展开） ——
.filter-note {
  flex-shrink: 0; // 不被上方 flex:1 的筛选卡挤出屏幕
  margin: 0 32rpx 24rpx;
  // 底部安全区（iPhone 小黑条/手势条）
  margin-bottom: calc(24rpx + constant(safe-area-inset-bottom));
  margin-bottom: calc(24rpx + env(safe-area-inset-bottom));
  padding: 16rpx 24rpx;
  font-size: 20rpx;
  color: var(--ink4);
  line-height: 1.5;

  .filter-note-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
    cursor: pointer;
  }
  .filter-note-summary {
    flex: 1;
    min-width: 0;
  }
  .filter-note-toggle {
    flex-shrink: 0;
    font-weight: 700;
    color: var(--g5);
  }
  .filter-note-body {
    margin-top: 12rpx;
    padding: 16rpx 20rpx;
    border-radius: 16rpx;
    background: var(--g0);
    display: flex;
    flex-direction: column;
    gap: 8rpx;
  }
  .filter-note-line {
    display: block;
    line-height: 1.5;
  }
}

// 列表滚动区（在筛选卡内，占满剩余空间）
.page-scroll {
  flex: 1;
  min-height: 0;
}

// —— 取回确认弹窗内容（BaseModal 插槽） ——
.retrieve-confirm-body {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}
.retrieve-confirm-line {
  font-size: 26rpx;
  color: var(--ink2);
  line-height: 1.6;
  text-align: center;
}
.retrieve-confirm-amount {
  font-size: 56rpx;
  font-weight: 900;
  color: var(--g5);
  letter-spacing: -2rpx;
  line-height: 1.2;
  margin-bottom: 8rpx;
}

// —— 分页：加载更多 ——
.load-more-wrap {
  padding: 24rpx 20rpx 8rpx;
  text-align: center;
}
.load-more-btn {
  display: inline-block;
  padding: 16rpx 40rpx;
  border-radius: 999rpx;
  background: var(--g0);
  border: 2rpx solid var(--g2);
  font-size: 24rpx;
  font-weight: 700;
  color: var(--g5);
  cursor: pointer;
}
.load-more-end {
  font-size: 22rpx;
  color: var(--ink4);
}

// —— 统计 ——
.stats-card {
  margin: 0 32rpx 24rpx;
  padding: 28rpx;

  .stats-row {
    display: flex;
  }
  .stat-block {
    flex: 1;
    text-align: center;
  }
  .stat-val {
    font-size: 32rpx;
    font-weight: 800;
    display: block;
  }
  .stat-lbl {
    font-size: 20rpx;
    color: var(--ink4);
    margin-top: 6rpx;
    display: block;
  }
}

// —— 列表 ——
.date-sticky {
  font-size: 24rpx;
  color: var(--ink3);
  font-weight: 700;
  padding: 20rpx 28rpx 12rpx;
  display: block;
}
.card-item {
  animation: cardFadeIn 0.5s cubic-bezier(0.22, 0.61, 0.36, 1) backwards;
}
.history-card {
  // 取回按钮配色：跟随主题的 g 系列（品牌蓝 rgb）
  --h-retrieve-bg: rgba(var(--brand-rgb), 0.1);
  --h-retrieve-border: rgba(var(--brand-rgb), 0.28);

  margin: 0 20rpx 16rpx;
  padding: 24rpx 28rpx;

  .history-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .history-head {
    display: flex;
    align-items: center;
    gap: 16rpx;
  }
  .history-icon {
    width: 60rpx;
    height: 60rpx;
    flex-shrink: 0;
  }
  .history-emoji {
    font-size: 36rpx;
  }
  .history-name {
    font-size: 26rpx;
    font-weight: 600;
    color: var(--ink);
    display: block;
  }
  .history-desc {
    font-size: 20rpx;
    color: var(--ink4);
  }
  .history-amount {
    font-size: 28rpx;
    font-weight: 700;
    color: var(--g5);

    &.expired {
      opacity: 0.45;
    }
  }
  .history-side {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 10rpx;
    flex-shrink: 0;
    margin-left: 16rpx;
  }
  .history-retrieve {
    padding: 6rpx 22rpx;
    border-radius: 999rpx;
    background: var(--h-retrieve-bg);
    border: 2rpx solid var(--h-retrieve-border);
    font-size: 22rpx;
    font-weight: 700;
    color: var(--g5);
    cursor: pointer;

    &.loading {
      opacity: 0.6;
      pointer-events: none;
    }
  }
}

.empty-wrap {
  padding: 80rpx 32rpx;
  text-align: center;

  .empty-icon {
    width: 300rpx;
    height: 300rpx;
    margin-bottom: 24rpx;
    opacity: 0.85;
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
}
</style>
