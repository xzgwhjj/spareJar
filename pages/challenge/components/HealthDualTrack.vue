<template>
  <view data-cmp="HealthDualTrack">
    <view v-if="!mealEnabled" class="health-enable glass-mid card-in-1" @click="goEnable">
      <image class="enable-icon" :src="foodIcon" mode="aspectFit" />
      <view class="enable-info">
        <text class="enable-title">餐饮轻记录</text>
        <text class="enable-sub">开启后可记录餐次与热量，钱与热量双线追踪</text>
      </view>
      <text class="enable-arrow">›</text>
    </view>

    <block v-else>
      <view class="health-track-container">
        <view
          class="health-card glass-mid card-in-1"
          :class="{ 'no-bills': !hasBills }"
          @click="onCardClick"
        >
          <view class="ht-arc" @click.stop="noop">
            <ArcDots
              v-model="arcActive"
              :items="arcItems"
              :capacity="8"
              :flat="!hasBills"
              :radius="arcRadius"
              :dot-size="42"
              :cap-len="50"
              :span="ARC_SPAN"
              :hit="46"
              :icon-size="22"
              :pad-bottom="6"
              :deselectable="true"
              color="#0EA5E9"
            >
              <template #center>
                <view class="arc-hub" :class="{ 'arc-hub--flat': !hasBills }">
                  <!-- 左右两端对齐：左=今日餐饮金额，右=上下叠放的两个快捷按钮 -->
                  <view class="arc-hub-top">
                    <view class="arc-hub-food">
                      <text class="arc-hub-label">今日餐饮</text>
                      <text class="arc-hub-amount">¥{{ formatFen(foodSpentFen) }}</text>
                    </view>
                    <view class="arc-hub-actions">
                      <!-- 记餐饮：圆角矩形主按钮，放在上方且更大 -->
                      <view
                        class="arc-hub-action arc-hub-action--primary"
                        @click.stop="goFoodRecord"
                      >
                        <image
                          class="arc-hub-action-icon"
                          :src="cdn('/app_static/images/icon_add_dining.png')"
                          mode="aspectFit"
                        />
                        <text class="arc-hub-action-text">记一笔餐饮</text>
                      </view>
                      <text class="arc-hub-action-text-link" @click.stop="goHealthSettings"
                        >身体数据</text
                      >
                    </view>
                  </view>
                  <view class="track-bar-wrap">
                    <!-- 点击进度条：显隐胶囊提示 -->
                    <view class="track-bar" @click.stop="toggleKcalFloat">
                      <view
                        class="track-bar-fill kcal-fill"
                        :style="{ width: kcalPct * 100 + '%' }"
                      >
                        <view class="track-bar-shine" />
                      </view>
                    </view>
                    <!-- 胶囊提示：剩余 kcal + 进度百分比，渐变字（放 wrap 层避免被进度条 overflow 裁切） -->
                    <view
                      v-if="kcalTarget > 0 && kcalFloatVisible"
                      class="kcal-float-pill"
                      :style="{ left: kcalPillLeftPx + 'px' }"
                      @click.stop="toggleKcalFloat"
                    >
                      <text
                        class="track-remain-float"
                        :style="{ backgroundImage: kcalGradient }"
                        >{{ kcalRemain }} kcal&nbsp;&nbsp;{{
                          Math.round(kcalPct * 100)
                        }}%</text
                      >
                    </view>
                  </view>
                </view>
              </template>
              <template #pop>
                <text class="hdt-pop-num" @click.stop="onArcPopClick">{{
                  popLabel
                }}</text>
              </template>
            </ArcDots>
          </view>

          <view class="track-header track-header-bottom" @click.stop="noop">
            <view class="track-label-group">
              <text class="track-label">已摄入 / 目标</text>
            </view>
            <view class="track-values">
              <view class="track-values-row">
                <text class="track-value-main">{{ kcalIn }}</text>
                <text class="track-value-sub" @click.stop="toggleCompose"
                  >/ {{ kcalTarget || "—" }} kcal</text
                >
              </view>
              <!-- 目标构成等式：点 /目标kcal 显隐 -->
              <text
                v-if="tdee > 0 && baseTarget > 0 && composeVisible"
                class="target-compose"
                >目标 {{ kcalTarget }} = 消耗 {{ tdee }} − 缺口 {{ targetGap
                }}{{ exerciseKcal > 0 ? ` + 运动 ${exerciseKcal}` : "" }}</text
              >
            </view>
          </view>
          <view v-if="fatLoss && tdee > 0" class="gap-row" @click.stop="showPanel = true">
            <text class="gap-label">今日缺口</text>
            <text
              class="gap-value"
              :style="{ color: gap >= 0 ? 'var(--g5)' : 'var(--g7)' }"
            >
              {{ gap >= 0 ? "+" : "" }}{{ gap }} kcal
            </text>
            <text class="gap-sub">消耗 {{ totalBurn }} − 摄入 {{ kcalIn }}</text>
          </view>
        </view>
      </view>

      <!-- 今日餐次卡片 -->
      <view v-if="meals.length" class="meal-list">
        <view
          v-for="m in meals"
          :key="m._id"
          class="meal-card glass-thin"
          @click="openMeal(m)"
        >
          <view class="meal-collage">
            <view v-for="(f, i) in collage(m)" :key="i" class="collage-item">
              <image
                v-if="f.sticker_image_url"
                :src="cloud.display(f.sticker_image_url)"
                mode="aspectFill"
                class="collage-img"
              />
              <text v-else class="collage-emoji">{{ f.emoji || "🍴" }}</text>
            </view>
            <view v-if="m.food_items && m.food_items.length > 4" class="collage-more"
              >+{{ m.food_items.length - 4 }}</view
            >
          </view>
          <view class="meal-info">
            <text class="meal-type">{{ mealTypeLabel(m.meal_type) }}</text>
            <text class="meal-kcal">{{ m.confirmed_calories || 0 }} kcal</text>
            <text class="meal-amount"
              >¥{{ formatFen((m.transaction && m.transaction.amount) || 0) }}</text
            >
          </view>
        </view>
      </view>

      <!-- 周视图 -->
      <view v-if="weekly" class="week-card glass-thin" @click.stop="noop">
        <view class="week-header">
          <view class="week-title-group">
            <text class="week-title">近 7 日</text>
            <text v-if="weekRangeText" class="week-range">({{ weekRangeText }})</text>
          </view>
          <!-- 口径切换：热量缺口 / 每日摄入量 -->
          <view class="week-toggle">
            <view
              class="week-toggle-btn"
              :class="{ on: weekMode === 'gap' }"
              @tap.stop="weekMode = 'gap'"
              >缺口</view
            >
            <view
              class="week-toggle-btn"
              :class="{ on: weekMode === 'intake' }"
              @tap.stop="weekMode = 'intake'"
              >摄入</view
            >
          </view>
        </view>
        <text class="week-sum"
          >均摄入 {{ weekly.avg_intake }} · 均缺口 {{ weekly.avg_gap >= 0 ? "+" : ""
          }}{{ weekly.avg_gap }} · 累计 {{ weekly.cumulative_gap >= 0 ? "+" : ""
          }}{{ weekly.cumulative_gap }}</text
        >
        <view
          class="week-bars"
          @touchstart.stop="onWeekTouch"
          @touchmove.stop="onWeekTouch"
          @touchend="onWeekTouchEnd"
        >
          <view v-for="d in weekly.days" :key="d.date_key" class="week-col">
            <view class="week-bar-wrap">
              <view
                class="week-bar"
                :class="{ 'week-bar--empty': !weekHasData(d) }"
                :style="{ height: weekHeight(d) + 'rpx', background: weekBarBg(d) }"
              />
            </view>
            <text class="week-day">{{ weekDayLabel(d.date_key) }}</text>
          </view>
        </view>
        <!-- 跟随手指/点击的图例，限制在 week-card 内 -->
        <view
          v-if="weekTip.visible"
          class="week-tip"
          :style="{
            left: weekTip.left + 'px',
            top: weekTip.top + 'px',
            opacity: weekTip.opacity,
          }"
        >
          <text class="week-tip-label">{{ weekTip.label }}</text>
          <text class="week-tip-value">{{ weekTip.value }}</text>
        </view>
      </view>

      <view class="health-disclaimer">热量为自填/估算，仅供参考，非医疗或营养建议</view>
    </block>

    <!-- 身体数据编辑面板 -->
    <view v-if="showPanel" class="health-overlay" @click="showPanel = false">
      <view class="health-panel" @click.stop>
        <view class="panel-handle-wrap"><view class="panel-handle" /></view>
        <view class="panel-header">
          <view class="panel-title-group">
            <view class="panel-title-bar" />
            <text class="panel-title-text">身体数据设置</text>
          </view>
          <view class="panel-close" @click="showPanel = false"
            ><text class="panel-close-icon">✕</text></view
          >
        </view>
        <view class="panel-tip">
          <text
            >当前 BMR {{ bmr || "—" }} · TDEE
            {{ tdee || "—" }} kcal。点击前往「身体数据设置」可调整目标与运动消耗。</text
          >
        </view>
        <view class="panel-footer">
          <view class="confirm-btn" @click="goHealthSettings"
            ><text class="confirm-text">前往设置</text></view
          >
        </view>
      </view>
    </view>

    <!-- 开启餐饮轻记录面板：首页一键开启，避免误跳「我的」页 -->
    <view v-if="showEnable" class="health-overlay" @click="showEnable = false">
      <view class="health-panel" @click.stop>
        <view class="panel-handle-wrap"><view class="panel-handle" /></view>
        <view class="panel-header">
          <view class="panel-title-group">
            <view class="panel-title-bar" />
            <text class="panel-title-text">开启餐饮轻记录</text>
          </view>
          <view class="panel-close" @click="showEnable = false"
            ><text class="panel-close-icon">✕</text></view
          >
        </view>
        <view class="panel-tip">
          <text
            >开启后可记录餐次与热量，钱与热量双线追踪。开启后首页将展示今日餐饮与热量摄入。</text
          >
        </view>
        <view class="panel-footer">
          <view class="confirm-btn" @click="confirmEnable"
            ><text class="confirm-text">开启</text></view
          >
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import {
  ref,
  computed,
  onMounted,
  onUnmounted,
  watch,
  nextTick,
  getCurrentInstance,
} from "vue";
import ArcDots from "@/components/ArcDots.vue";
import { onShow as uniOnShow } from "@dcloudio/uni-app";
import { useUserStore } from "@/stores/user.js";
import { formatFen } from "@/utils/money.js";
import { todayDateKey } from "@/utils/date.js";
import { createCloudImageResolver, cdn } from "@/utils/cdn.js";

const {
  state,
  loadMealsByDate,
  loadDailyHealth,
  loadHealthProfile,
  loadWeeklyHealth,
  updateSettings,
  loadSettings,
  checkLoggedIn,
} = useUserStore();
// cloud:// 需解析成临时 URL 才能被 <image> 渲染
const cloud = createCloudImageResolver();
const foodIcon = cdn("/app_static/images/icon_food_record.png");

// 弧的角跨度（度）：<180 为浅弧，点不落在两端、切线不易竖直
const ARC_SPAN = 160;
// 半径：让浅弧两端点横向占满卡片内容宽（设计宽 750rpx − 容器边距 64 − 卡片内边距 72 = 614rpx）
let _winW = 375;
try {
  _winW = uni.getSystemInfoSync().windowWidth || 375;
} catch (e) {}
const arcRadius = Math.max(
  70,
  Math.round(
    (614 * (_winW / 750) - 46) / (2 * Math.sin(((ARC_SPAN / 2) * Math.PI) / 180))
  )
);

function resolveMealImages() {
  const ids = [];
  (meals.value || []).forEach((m) =>
    (m.food_items || []).forEach(
      (f) => f.sticker_image_url && ids.push(f.sticker_image_url)
    )
  );
  cloud.resolve(ids);
}
uniOnShow(() => {
  resolveMealImages();
  // 回到首页刷新当日快照与健康档案：设置页改过目标/运动后，首页要拿到最新值
  loadDailyHealth(todayDateKey());
  loadHealthProfile();
  // 近 7 日统计同样刷新（记完餐/改设置后回到首页要更新）
  loadWeeklyHealth();
});

const showPanel = ref(false);
const meals = ref([]);

const mealEnabled = computed(
  () => !!(state.settings && state.settings.meal_tracking_enabled)
);
const fatLoss = computed(
  () => !!(state.settings && state.settings.fat_loss_mode_enabled)
);

const foodCatId = computed(() => {
  const c = (state.categories || []).find(
    (x) => x.name === "餐饮" && x.type === "expense"
  );
  return c ? c._id : null;
});
const foodSpentFen = computed(() => {
  const cid = foodCatId.value;
  if (!cid) return 0;
  const dk = todayDateKey();
  const txs = (state.dashboard && state.dashboard.transactions) || [];
  return txs
    .filter(
      (t) =>
        t.type === "expense" &&
        t.date_key === dk &&
        t.category_id === cid &&
        !t.deleted_at
    )
    .reduce((s, t) => s + (t.amount || 0), 0);
});

const daily = computed(() => state.dailyHealth || null);
const kcalIn = computed(() => (daily.value ? daily.value.intake_total || 0 : 0));
// 基础摄入目标（不含当日运动）：
// daily_health_snapshots.intake_target 只是快照生成时对档案值的拷贝，
// 改设置不会自动刷新它（getDailyHealthSnapshot 仅在快照缺失时才重算），
// 若优先用它会读到旧值，所以以「健康档案」为准。
const baseTarget = computed(() => {
  const profileTarget =
    (state.healthProfile && state.healthProfile.daily_intake_target) || 0;
  if (profileTarget > 0) return profileTarget;
  return (daily.value && daily.value.intake_target) || 0;
});
// 今日运动消耗：运动了要能多吃，叠加进"目标 / 还可摄入"。
// 档案里的目标保持基础值不动——运动是按天的，只存在快照 exercise_calories 里。
const exerciseKcal = computed(() => (daily.value && daily.value.exercise_calories) || 0);
const kcalTarget = computed(() => baseTarget.value + exerciseKcal.value);
// 目标缺口：档案没直接存缺口，用 TDEE − 基础目标反推（非手动模式下与设置值一致）
const targetGap = computed(() =>
  tdee.value && baseTarget.value ? Math.max(0, tdee.value - baseTarget.value) : 0
);
const kcalRemain = computed(() =>
  kcalTarget.value > 0 ? kcalTarget.value - kcalIn.value : 0
);
const kcalPct = computed(() =>
  kcalTarget.value > 0 ? Math.min(kcalIn.value / kcalTarget.value, 1) : 0
);
// 剩余摄入渐变字：盈余=sky 蓝阶渐变；超出=深蓝渐变（保留深浅区分）
const kcalGradient = computed(() =>
  kcalRemain.value >= 0
    ? "linear-gradient(90deg, #38bdf8, #0ea5e9, #0369a1)"
    : "linear-gradient(90deg, #0ea5e9, #0369a1, #075985)"
);

/* 进度条上的胶囊提示：点击进度条显隐，显示后 10s 自动收起 */
const kcalFloatVisible = ref(false);
let kcalFloatTimer = null;
function toggleKcalFloat() {
  clearTimeout(kcalFloatTimer);
  if (kcalFloatVisible.value) {
    kcalFloatVisible.value = false;
    return;
  }
  kcalFloatVisible.value = true;
  measurePillPos();
  kcalFloatTimer = setTimeout(() => {
    kcalFloatVisible.value = false;
  }, 10000);
}

/* 胶囊位置：左边缘跟随进度末位，右边缘不超出进度条右端 */
const instance = getCurrentInstance();
const barWidth = ref(0);
const pillWidth = ref(0);
function measurePillPos() {
  if (!instance) return;
  nextTick(() => {
    const q = uni.createSelectorQuery().in(instance);
    q.select(".track-bar").boundingClientRect();
    q.select(".kcal-float-pill").boundingClientRect();
    q.exec(([barRect, pillRect]) => {
      if (barRect) barWidth.value = barRect.width;
      if (pillRect) pillWidth.value = pillRect.width;
    });
  });
}
const kcalPillLeftPx = computed(() => {
  const barW = barWidth.value;
  const pillW = pillWidth.value;
  if (!barW || !pillW) return 0;
  const follow = kcalPct.value * barW;
  const rightLimit = barW - pillW;
  return Math.max(0, Math.min(follow, rightLimit));
});
watch(kcalFloatVisible, (v) => {
  if (v) measurePillPos();
});
watch(kcalPct, () => {
  if (kcalFloatVisible.value) measurePillPos();
});
// 目标构成等式：点「/ 目标 kcal」显隐（常驻切换，无自动消失）
const composeVisible = ref(false);
function toggleCompose() {
  composeVisible.value = !composeVisible.value;
}
onUnmounted(() => clearTimeout(kcalFloatTimer));

const bmr = computed(() => (state.healthProfile && state.healthProfile.bmr) || 0);
const tdee = computed(() => (state.healthProfile && state.healthProfile.tdee) || 0);
const gap = computed(() =>
  daily.value && daily.value.calorie_gap != null ? daily.value.calorie_gap : 0
);
const totalBurn = computed(() =>
  daily.value ? daily.value.total_burn || 0 : tdee.value
);

const weekly = computed(() => state.weeklyHealth || null);
// 近 7 日的日期范围（days 由旧到新），如 2026年10月20日~2026年10月26日
const weekRangeText = computed(() => {
  const days = weekly.value && weekly.value.days;
  if (!days || !days.length) return "";
  const fmt = (dk) => {
    const p = String(dk || "").split("-");
    return p.length === 3
      ? `${p[0]}年${Number(p[1])}月${Number(p[2])}日`
      : String(dk || "");
  };
  return `${fmt(days[0].date_key)}~${fmt(days[days.length - 1].date_key)}`;
});

function mealTypeLabel(t) {
  return (
    { breakfast: "🌅 早餐", lunch: "☀️ 午餐", dinner: "🌙 晚餐", snack: "🍎 加餐" }[t] ||
    "餐饮"
  );
}
function weekDayLabel(dk) {
  const d = new Date(dk + "T00:00:00");
  return ["日", "一", "二", "三", "四", "五", "六"][d.getDay()];
}
// 近 7 日图表：热量缺口 / 每日摄入量 两种口径，可切换
const weekMode = ref("gap"); // gap=热量缺口, intake=每日摄入量
// 周柱：清透 sky 蓝渐变，负向仅稍深一点保留正负区分度（顶部浅、底部深）
const WEEK_G_GRADIENT = "linear-gradient(180deg,#BAE6FD 0%,#7DD3FC 45%,#38BDF8 100%)";
const WEEK_R_GRADIENT = "linear-gradient(180deg,#7DD3FC 0%,#38BDF8 45%,#0EA5E9 100%)";
// 当前口径下该天的数值
function weekValue(d) {
  return weekMode.value === "intake" ? d.intake_total || 0 : d.calorie_gap || 0;
}
// 是否有真实数据：摄入口径下没有摄入记录的日子不画柱（置灰占位）；
// 缺口口径始终有效（0 时自然没有高度）
function weekHasData(d) {
  return weekMode.value === "intake" ? (d.intake_total || 0) > 0 : true;
}
function weekHeight(d) {
  if (!weekHasData(d)) return 6; // 无数据：灰色小占位
  const days = (weekly.value && weekly.value.days) || [];
  const max = Math.max(40, ...days.map((x) => Math.abs(weekValue(x))));
  const v = Math.abs(weekValue(d));
  return Math.max(8, Math.round((v / max) * 120));
}
function weekBarBg(d) {
  if (!weekHasData(d)) return "rgba(120, 140, 160, 0.18)"; // 无数据：灰
  if (weekMode.value === "intake") return WEEK_G_GRADIENT;
  return (d.calorie_gap || 0) >= 0 ? WEEK_G_GRADIENT : WEEK_R_GRADIENT;
}

/* 周柱图例：点击/滑动柱区时显示当天数值，跟随手指且限制在周卡片内 */
const weekTip = ref({ visible: false, left: 0, top: 0, label: "", value: "", opacity: 1 });
function onWeekTouch(e) {
  const touch = e.touches && e.touches[0];
  if (!touch || !weekly.value) return;
  // rpx → px，保证边界换算与实际渲染一致
  const rpx = (n) => uni.upx2px(n);
  const tipW = rpx(174); // 150 内容宽 + 左右各 12 padding
  const tipH = rpx(76);
  const q = uni.createSelectorQuery().in(instance);
  q.select(".week-card").boundingClientRect();
  q.select(".week-bars").boundingClientRect();
  q.exec(([cardRect, barsRect]) => {
    if (!cardRect || !barsRect) return;
    const days = weekly.value.days || [];
    // 手指 X 换算成第几根柱（bars 内均分 7 列）
    const relX = Math.max(0, Math.min(touch.clientX - barsRect.left, barsRect.width));
    const idx = Math.min(days.length - 1, Math.floor((relX / barsRect.width) * days.length));
    const d = days[idx];
    if (!d) return;
    const v = weekValue(d);
    weekTip.value.label = `${weekDayLabel(d.date_key)} · ${weekMode.value === "intake" ? "摄入" : "缺口"}`;
    weekTip.value.value = weekHasData(d)
      ? `${v >= 0 && weekMode.value === "gap" ? "+" : ""}${v} kcal`
      : "无记录";
    // 图例中心对准手指 X，Y 在手指上方，整体限制在卡片内
    let left = touch.clientX - cardRect.left - tipW / 2;
    left = Math.max(2, Math.min(left, cardRect.width - tipW - 2));
    let top = touch.clientY - cardRect.top - tipH - rpx(16);
    top = Math.max(2, Math.min(top, cardRect.height - tipH - 2));
    weekTip.value.left = left;
    weekTip.value.top = top;
    weekTip.value.opacity = 1;
    weekTip.value.visible = true;
    if (weekTipHideTimer) clearTimeout(weekTipHideTimer);
  });
}
let weekTipHideTimer = null;
function onWeekTouchEnd() {
  if (!weekTip.value.visible) return;
  weekTip.value.opacity = 0;
  if (weekTipHideTimer) clearTimeout(weekTipHideTimer);
  weekTipHideTimer = setTimeout(() => {
    weekTip.value.visible = false;
  }, 180);
}
function collage(m) {
  return (m.food_items || []).slice(0, 4).map((f) => ({
    sticker_image_url: f.sticker_image_url || null,
    emoji: "🍴",
  }));
}

async function refreshMeals() {
  if (!mealEnabled.value) {
    meals.value = [];
    return;
  }
  try {
    const r = await loadMealsByDate(todayDateKey());
    meals.value = (r && r.meals) || [];
    resolveMealImages(); // 解析餐食拼图图片（cloud:// → 临时 URL）
  } catch (_e) {
    meals.value = [];
  }
  arcActive.value = -1; // 无默认激活（已移除"设置"圆）
}

// 点击「餐饮轻记录」引导卡：未登录先引导登录；已登录则首页弹面板一键开启，不跳「我的」页
const showEnable = ref(false);
const goEnable = () => {
  if (!checkLoggedIn()) {
    uni.navigateTo({
      url: "/pages/login/login?redirect=" + encodeURIComponent("/pages/index/index"),
    });
    return;
  }
  showEnable.value = true;
};
async function confirmEnable() {
  try {
    await updateSettings({ meal_tracking_enabled: true });
    await loadSettings();
    showEnable.value = false;
    uni.showToast({ title: "已开启餐饮轻记录", icon: "none" });
  } catch (err) {
    uni.showToast({ title: (err && err.message) || "开启失败", icon: "none" });
  }
}
const goHealthSettings = () =>
  uni.navigateTo({ url: "/pages/health-settings/health-settings" });
// 快速记一笔餐饮：进 add-record 自动预选餐饮分类 + 打开餐次弹窗
const goFoodRecord = () =>
  uni.navigateTo({ url: "/pages/add-record/add-record?category=food" });
const openMeal = (m) =>
  uni.navigateTo({ url: `/pages/meal-detail/meal-detail?id=${m._id}` });

// ===== 右侧半圆弧：今日账单图标 + 默认"设置身体数据"圆 =====
const MEAL_EMOJI = {
  breakfast: "🌅",
  morning_snack: "🥐",
  lunch: "☀️",
  afternoon_tea: "🍰",
  dinner: "🌙",
  evening_snack: "🍪",
  night_snack: "🍜",
  snack: "🍎",
};
const noop = () => {};
const arcActive = ref(-1);
// 每个今日账单一个圆（取首个食物贴纸图，否则用餐次表情）
const arcItems = computed(() => {
  return (meals.value || []).map((m) => {
    const fi = (m.food_items || [])[0] || {};
    const icon = fi.sticker_image_url ? cloud.display(fi.sticker_image_url) : "";
    const amt = (m.transaction && m.transaction.amount) || 0;
    return {
      icon,
      emoji: icon ? "" : MEAL_EMOJI[m.meal_type] || "🍴",
      label: "¥" + formatFen(amt), // 悬浮面板内显示该笔金额
      meal: m,
    };
  });
});
// 无今日账单：弧收起为平铺（进度条拉满容器，避免上方空一大块）
const hasBills = computed(() => arcItems.value.length > 0);

// ===== 点击圆点后弹出的悬浮面板内容（只显示金额数字）=====
const popItem = computed(() => arcItems.value[arcActive.value] || null);
const popLabel = computed(() => (popItem.value && popItem.value.label) || "");
function onArcPopClick() {
  const it = popItem.value;
  if (it) openMeal(it.meal);
}
// 点卡片其他区域：先关闭弧上悬浮面板，再打开健康面板
function onCardClick() {
  arcActive.value = -1;
  showPanel.value = true;
}

onMounted(refreshMeals);
watch(() => state.dashboard, refreshMeals, { deep: true });
watch(mealEnabled, refreshMeals);
// 进入前台/每日刷新时重载热量快照
watch(
  () => state.dailyHealth,
  () => {},
  { deep: true }
);
</script>

<style scoped lang="scss">
@mixin flex-center($dir: row) {
  display: flex;
  flex-direction: $dir;
  align-items: center;
  justify-content: center;
}
/* 本组件统一 sky 清透蓝系：与钱包薄荷绿主色区分语义，
   色值对应 uni.scss 的 sky 色阶 b0/b2/b2-0 */
[data-cmp="HealthDualTrack"] {
  --g0-rgb: 240, 249, 255;
  --g2-rgb: 186, 230, 253;
  --g3-rgb: 125, 211, 252;
}
/* tabbar 同款液态玻璃：近全透底 + 轻散射 + 椭圆折射环/镜面高光 +
   多层 inset 抛光棱，外扩晕带与彩虹色散环由伪元素承担。
   三张卡片（每日挑战/餐次/周视图）统一使用，替代原白底 glass 类 */
@mixin liquid-glass($radius: 24rpx) {
  position: relative;
  border: 0;
  /* 覆盖 glass-mid/glass-thin 的白底 */
  background-color: transparent;
  background-image: radial-gradient(
      ellipse at 50% 50%,
      transparent 52%,
      rgba(255, 255, 255, 0.12) 68%,
      rgba(255, 255, 255, 0.55) 84%,
      /* 折射环蓝/暖通道压淡，三张卡比 tabbar 中性 */ rgba(205, 224, 243, 0.28) 92%,
      rgba(255, 226, 205, 0.2) 96%,
      rgba(255, 255, 255, 0.72) 100%
    ),
    radial-gradient(circle at 8% 20%, rgba(255, 255, 255, 0.65), transparent 32%),
    radial-gradient(circle at 92% 10%, rgba(215, 228, 242, 0.24), transparent 46%),
    linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.1),
      rgba(255, 255, 255, 0.02) 55%,
      rgba(245, 249, 253, 0.12)
    );
  backdrop-filter: blur(2rpx) saturate(170%) contrast(1.06) brightness(1.02);
  -webkit-backdrop-filter: blur(2rpx) saturate(170%) contrast(1.06) brightness(1.02);
  box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.6),
    inset 0 3rpx 4rpx rgba(255, 255, 255, 0.85),
    inset 3rpx 0 5rpx rgba(255, 255, 255, 0.5),
    /* 内收暗/色散通道改中性灰蓝，去掉明显蓝边 */ inset 0 -3rpx 6rpx rgba(130, 145, 165, 0.14),
    inset -3rpx 0 6rpx rgba(130, 145, 165, 0.12),
    inset 3rpx 0 6rpx rgba(255, 205, 175, 0.18),
    inset -3rpx 0 6rpx rgba(195, 215, 238, 0.22),
    inset 0 3rpx 6rpx rgba(195, 215, 238, 0.1),
    inset 0 -3rpx 6rpx rgba(255, 205, 175, 0.08),
    inset 0 10rpx 18rpx -10rpx rgba(255, 255, 255, 0.4),
    inset 0 0 12rpx rgba(255, 255, 255, 0.32), inset 0 0 34rpx rgba(255, 255, 255, 0.14);
  border-radius: $radius;

  &::before {
    content: "";
    position: absolute;
    inset: -12rpx;
    border-radius: $radius + 12rpx;
    z-index: 0;
    pointer-events: none;
    /* 背景扭曲带降饱和，三张卡的晕带比 tabbar 温和 */
    backdrop-filter: blur(22rpx) saturate(160%) contrast(1.2) brightness(1.06);
    -webkit-backdrop-filter: blur(22rpx) saturate(160%) contrast(1.2) brightness(1.06);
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
  &::after {
    content: "";
    position: absolute;
    inset: -2rpx;
    border-radius: $radius + 2rpx;
    z-index: 0;
    pointer-events: none;
    background: linear-gradient(
      105deg,
      rgba(255, 195, 150, 0.42),
      rgba(255, 255, 255, 0) 26%,
      rgba(160, 190, 225, 0.45) 50%,
      rgba(255, 255, 255, 0) 74%,
      rgba(255, 195, 150, 0.42)
    );
    -webkit-mask: radial-gradient(
      ellipse at 50% 50%,
      transparent calc(100% - 16rpx),
      #000 calc(100% - 6rpx)
    );
    mask: radial-gradient(
      ellipse at 50% 50%,
      transparent calc(100% - 16rpx),
      #000 calc(100% - 6rpx)
    );
  }
}
/* 卡片内容抬到玻璃伪元素之上（WXSS 不支持通用选择器，显式列出） */
.ht-arc,
.track-header,
.gap-row,
.meal-collage,
.meal-info,
.week-header,
.week-sum,
.week-bars {
  position: relative;
  z-index: 1;
}
.health-track-container {
  position: relative;
  margin: 30rpx 32rpx 0;
  padding: 0;
}
.health-card {
  --g2-rgb: 214, 233, 255;
  cursor: pointer;
  z-index: 3;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  padding: 32rpx 36rpx;
  @include liquid-glass(32rpx);
}
.health-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 16rpx;
}
.health-header-icon {
  font-size: 28rpx;
  color: var(--g5);
}
.health-header-title {
  font-size: 26rpx;
  font-weight: 700;
  color: var(--ink);
}
.health-header-hint {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8rpx;
  background: rgba(var(--brand-rgb), 0.09);
  border-radius: 16rpx;
  padding: 6rpx 18rpx;
  .hint-dot {
    font-size: 24rpx;
    color: var(--g3);
  }
  .hint-text {
    font-size: 20rpx;
    color: var(--ink3);
    font-weight: 500;
  }
}
.ht-arc {
  width: 100%;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.hdt-pop-num {
  font-size: 38rpx;
  font-weight: 900;
  color: var(--ink);
  line-height: 1;
  white-space: nowrap;
}
.arc-hub {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 320rpx;
}
/* 弧中心顶部：左今日餐饮 / 右上下双按钮，左右两端对齐 */
.arc-hub-top {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  margin-top: 60rpx;
}
.arc-hub-food {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8rpx;
}
/* 右侧两个按钮上下叠放 */
.arc-hub-actions {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  flex-shrink: 0;
}
.arc-hub-action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  padding: 10rpx 16rpx;
  border-radius: 20rpx;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(2rpx) saturate(160%);
  -webkit-backdrop-filter: blur(2rpx) saturate(160%);
  box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.65),
    inset 0 -2rpx 4rpx rgba(7, 89, 133, 0.14);
  cursor: pointer;
}
.arc-hub-action--primary {
  padding: 14rpx 20rpx;
  border-radius: 24rpx;
  background: linear-gradient(
    135deg,
    rgba(255, 255, 255, 0.72),
    rgba(186, 230, 253, 0.6)
  );
  box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.7),
    inset 0 -2rpx 4rpx rgba(7, 89, 133, 0.18),
    0 2rpx 10rpx rgba(14, 165, 233, 0.18);
}
.arc-hub-action-icon {
  width: 24rpx;
  height: 24rpx;
}
.arc-hub-action--primary .arc-hub-action-icon {
  width: 30rpx;
  height: 30rpx;
}
.arc-hub-action-text {
  display: inline-block;
  font-size: 18rpx;
  font-weight: 700;
  white-space: nowrap;
  background-image: linear-gradient(90deg, #0EA5E9, #38BDF8, #7DD3FC);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.arc-hub-action-text-link {
  display: inline-block;
  align-self: center;
  font-size: 22rpx;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  background-image: linear-gradient(90deg, #0EA5E9, #38BDF8, #7DD3FC);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.arc-hub-action--primary .arc-hub-action-text {
  font-size: 26rpx;
}
.arc-hub-label {
  font-size: 24rpx;
  color: var(--ink3);
  font-weight: 600;
}
.arc-hub-amount {
  font-size: 48rpx;
  font-weight: 900;
  color: var(--ink);
  line-height: 1.05;
}
.arc-hub .track-bar {
  width: 100%;
  margin-top: 45rpx;
}
/* 无今日账单（平铺状态）：内容占满容器宽度、上方留白、进度条贴近"已摄入/目标"行 */
.arc-hub.arc-hub--flat {
  width: 100%;
}
.arc-hub--flat .arc-hub-top {
  margin-top: 28rpx;
}
/* 无今日账单（平铺）：进度条贴"已摄入/目标"上方；
   宽度取满卡片内容宽（不压卡片内边距，左右与文字对齐留 36rpx） */
.arc-hub.arc-hub--flat .track-bar {
  width: calc(686rpx - 72rpx);
  margin-top: 48rpx;
}
.track-header.track-header-bottom {
  justify-content: space-between;
  width: 100%;
  margin-top: -44rpx;
}
/* 无今日账单（平铺）：没有弧底要贴合，负边距清零，避免压到进度条 */
.health-card.no-bills .track-header.track-header-bottom {
  margin-top: 0;
}
.track-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 14rpx;
}
.track-label-group {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2rpx;
}
.track-value-sub {
  cursor: pointer;
  /* 点击提示：下划虚线，暗示可点开目标构成等式 */
  border-bottom: 1rpx dashed rgba(14, 165, 233, 0.5);
}
.target-compose {
  font-size: 17rpx;
  color: var(--ink4);
  line-height: 1.3;
  text-align: right;
  /* 紧贴上方数字行（抵消 .track-values 的 gap 与虚线占位） */
  margin-top: 4rpx;
}
/* 卡片底部快捷操作：两个半透玻璃按钮 */
.track-icon {
  font-size: 26rpx;
  color: var(--g4);
}
.track-label {
  font-size: 24rpx;
  color: var(--ink2);
  font-weight: 500;
}
.track-values {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2rpx;
}
.track-values-row {
  display: flex;
  align-items: baseline;
  gap: 6rpx;
}
.track-value-main {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--ink);
}
.track-value-sub {
  font-size: 22rpx;
  color: var(--ink4);
}
.track-bar-wrap {
  position: relative;
  width: 100%;
}
/* 胶囊提示：覆盖在进度条上，left 由 JS 按进度动态计算，左右半圆矩形液态玻璃底 */
.kcal-float-pill {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  padding: 6rpx 20rpx;
  border-radius: 999rpx;
  /* 半透白蓝玻璃底（不放外扩伪元素，小胶囊 border-radius 自然贴合） */
  background: linear-gradient(
    135deg,
    rgba(255, 255, 255, 0.9),
    rgba(214, 233, 255, 0.85)
  );
  backdrop-filter: blur(2rpx) saturate(170%);
  -webkit-backdrop-filter: blur(2rpx) saturate(170%);
  box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.7),
    inset 0 -2rpx 4rpx rgba(7, 89, 133, 0.18), 0 2rpx 10rpx rgba(14, 165, 233, 0.25);
}
.track-remain-float {
  display: inline-block;
  white-space: nowrap;
  font-size: 22rpx;
  font-weight: 800;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.track-bar {
  height: 16rpx;
  border-radius: 12rpx;
  background: rgba(var(--g2-rgb), 0.3);
  overflow: hidden;
  position: relative;
}
.track-bar-fill {
  height: 100%;
  border-radius: 12rpx;
  background: linear-gradient(90deg, var(--g3), var(--g4));
  position: relative;
  transition: width 0.8s cubic-bezier(0.34, 1.2, 0.64, 1);
}
.track-bar-fill.kcal-fill {
  background: linear-gradient(90deg, var(--g2), var(--g5));
}
.track-bar-shine {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 6rpx;
  border-radius: 6rpx;
  background: rgba(255, 255, 255, 0.55);
}
.track-kcal-remain {
  font-size: 22rpx;
  font-weight: 700;
  white-space: nowrap;
}
.track-kcal-info {
  font-size: 20rpx;
  color: var(--ink4);
}

.gap-row {
  margin-top: 20rpx;
  padding-top: 18rpx;
  border-top: 2rpx solid rgba(var(--g2-rgb), 0.4);
  display: flex;
  align-items: center;
  gap: 16rpx;
  cursor: pointer;
  .gap-label {
    font-size: 22rpx;
    color: var(--ink3);
    font-weight: 600;
  }
  .gap-value {
    font-size: 28rpx;
    font-weight: 800;
  }
  .gap-sub {
    font-size: 20rpx;
    color: var(--ink4);
    margin-left: auto;
  }
}

.meal-list {
  margin: 20rpx 32rpx 0;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.meal-card {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 20rpx 24rpx;
  cursor: pointer;
  @include liquid-glass(24rpx);
}
.meal-collage {
  display: flex;
}
.collage-item {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  margin-left: -16rpx;
  overflow: hidden;
  background: #f0f9ff;
  border: 3rpx solid #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  &:first-child {
    margin-left: 0;
  }
}
.collage-img {
  width: 100%;
  height: 100%;
}
.collage-emoji {
  font-size: 32rpx;
}
.collage-more {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  margin-left: -16rpx;
  background: rgba(var(--g2-rgb), 0.6);
  border: 3rpx solid #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  font-weight: 700;
  color: var(--g5);
}
.meal-info {
  display: flex;
  flex-direction: column;
}
.meal-type {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--ink);
}
.meal-kcal {
  font-size: 22rpx;
  color: var(--g5);
  font-weight: 600;
}
.meal-amount {
  font-size: 20rpx;
  color: var(--ink4);
}

.week-card {
  margin: 20rpx 32rpx 0;
  padding: 24rpx 28rpx;
  position: relative;
  overflow: hidden;
  @include liquid-glass(24rpx);
}
/* 周柱图例：跟随手指，模拟「预渲染玻璃纹理图」贴在透视模糊背景上 */
.week-tip {
  position: absolute;
  z-index: 5;
  width: 150rpx;
  padding: 10rpx 12rpx;
  border-radius: 16rpx;
  overflow: hidden;
  isolation: isolate;
  /* 玻璃贴图本体：半透明底 + 斜向明暗棱纹（模拟折射条纹） */
  background: repeating-linear-gradient(
      115deg,
      rgba(255, 255, 255, 0.22) 0rpx,
      rgba(255, 255, 255, 0.22) 3rpx,
      rgba(255, 255, 255, 0.04) 3rpx,
      rgba(255, 255, 255, 0.04) 9rpx
    ),
    linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.34) 0%,
      rgba(198, 226, 255, 0.16) 42%,
      rgba(255, 255, 255, 0.28) 100%
    );
  /* 背景模糊 + 增饱和 + 提对比：让背后柱体像透过玻璃一样被折射 */
  backdrop-filter: blur(12rpx) saturate(200%) contrast(112%);
  -webkit-backdrop-filter: blur(12rpx) saturate(200%) contrast(112%);
  /* 玻璃厚度：顶/左亮边 + 底/右暗边 + 外投影 */
  box-shadow: inset 0 2rpx 3rpx rgba(255, 255, 255, 0.8),
    inset 2rpx 0 3rpx rgba(255, 255, 255, 0.45),
    inset 0 -3rpx 6rpx rgba(7, 89, 133, 0.22),
    inset -2rpx 0 4rpx rgba(56, 189, 248, 0.18),
    0 6rpx 18rpx rgba(14, 165, 233, 0.2);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
  pointer-events: none;
  transition: opacity 0.18s ease;
}
/* 斜向大高光带：模拟玻璃贴图上那条最亮的反光 */
.week-tip::before {
  content: "";
  position: absolute;
  z-index: -1;
  top: -60%;
  left: -60%;
  width: 45%;
  height: 220%;
  background: linear-gradient(
    90deg,
    rgba(255, 255, 255, 0) 0%,
    rgba(255, 255, 255, 0.65) 50%,
    rgba(255, 255, 255, 0) 100%
  );
  transform: rotate(20deg);
  pointer-events: none;
}
/* 顶部弧形反光：模拟玻璃上沿聚光 */
.week-tip::after {
  content: "";
  position: absolute;
  z-index: -1;
  top: 0;
  left: 8%;
  width: 84%;
  height: 40%;
  border-radius: 0 0 999rpx 999rpx;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.55) 0%,
    rgba(255, 255, 255, 0) 100%
  );
  pointer-events: none;
}
.week-tip-label {
  font-size: 17rpx;
  color: var(--g5);
  line-height: 1.2;
}
.week-tip-value {
  display: inline-block;
  font-size: 20rpx;
  font-weight: 800;
  line-height: 1.2;
  background-image: linear-gradient(90deg, #0EA5E9, #38BDF8, #7DD3FC);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.week-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8rpx;
}
.week-title-group {
  display: flex;
  flex-direction: column;
  gap: 2rpx;
  flex-shrink: 0;
}
.week-title {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--ink);
}
.week-range {
  font-size: 18rpx;
  font-weight: 500;
  color: var(--ink4);
}
/* 口径切换（缺口 / 摄入） */
.week-toggle {
  display: flex;
  align-items: center;
  gap: 4rpx;
  padding: 4rpx;
  border-radius: 999rpx;
  background: rgba(120, 140, 160, 0.12);
  flex-shrink: 0;
}
.week-toggle-btn {
  padding: 6rpx 20rpx;
  border-radius: 999rpx;
  font-size: 20rpx;
  font-weight: 700;
  color: var(--ink4);
  line-height: 1.2;
  transition: all 0.2s ease;
}
.week-toggle-btn.on {
  background: #fff;
  color: var(--g5);
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.08);
}
.week-sum {
  display: block;
  margin: 0 0 32rpx;
  font-size: 18rpx;
  color: var(--ink4);
}
/* 无真实数据的日子：灰色小占位（不画有效柱） */
.week-bar--empty {
  border-radius: 999rpx;
}
.week-bars {
  display: flex;
  align-items: flex-end;
  gap: 10rpx;
  height: 140rpx;
}
.week-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}
.week-bar-wrap {
  flex: 1;
  display: flex;
  align-items: flex-end;
  width: 100%;
}
.week-bar {
  width: 100%;
  border-radius: 10rpx 10rpx 4rpx 4rpx;
  transition: height 0.6s ease;
}
.week-day {
  font-size: 18rpx;
  color: var(--ink4);
}

.health-disclaimer {
  margin: 16rpx 32rpx 0;
  font-size: 18rpx;
  color: var(--ink4);
  text-align: center;
  line-height: 1.4;
}

.health-enable {
  margin: 30rpx 32rpx 0;
  padding: 28rpx 32rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  gap: 20rpx;
  cursor: pointer;
  .enable-icon {
    width: 60rpx;
    height: 60rpx;
  }
  .enable-info {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  .enable-title {
    font-size: 26rpx;
    font-weight: 800;
    color: var(--ink);
  }
  .enable-sub {
    font-size: 20rpx;
    color: var(--ink4);
    margin-top: 4rpx;
  }
  .enable-arrow {
    font-size: 32rpx;
    color: var(--g5);
  }
}

.health-overlay {
  --g0-rgb: 247, 251, 255;
  --g2-rgb: 214, 233, 255;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  z-index: 300;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  .health-panel {
    width: 750rpx;
    max-height: 85vh;
    overflow-y: auto;
    background: linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.98),
      rgba(var(--g0-rgb), 0.96)
    );
    border-radius: 48rpx 48rpx 0 0;
    box-shadow: 0 -16rpx 80rpx rgba(var(--brand-rgb), 0.12);
  }
  .panel-handle-wrap {
    display: flex;
    justify-content: center;
    padding: 24rpx 0 16rpx;
  }
  .panel-handle {
    width: 76rpx;
    height: 8rpx;
    border-radius: 6rpx;
    background: rgba(var(--g2-rgb), 0.8);
  }
  .panel-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 40rpx 24rpx;
  }
  .panel-title-group {
    display: flex;
    align-items: center;
    gap: 16rpx;
  }
  .panel-title-bar {
    width: 8rpx;
    height: 40rpx;
    border-radius: 6rpx;
    background: linear-gradient(180deg, var(--g4), var(--g5));
  }
  .panel-title-text {
    font-size: 32rpx;
    font-weight: 800;
    color: var(--ink);
  }
  .panel-close {
    width: 60rpx;
    height: 60rpx;
    border-radius: 50%;
    background: rgba(var(--g0-rgb), 0.8);
    @include flex-center;
    cursor: pointer;
  }
  .panel-close-icon {
    font-size: 24rpx;
    color: var(--ink3);
  }
  .panel-tip {
    margin: 0 40rpx 16rpx;
    font-size: 22rpx;
    color: var(--ink3);
    line-height: 1.5;
  }
  .panel-footer {
    padding: 24rpx 40rpx 60rpx;
  }
  .confirm-btn {
    width: 100%;
    padding: 28rpx;
    border-radius: 32rpx;
    background: linear-gradient(135deg, var(--g4), var(--g5));
    cursor: pointer;
    box-shadow: 0 12rpx 40rpx rgba(var(--brand-rgb), 0.3),
      inset 0 2rpx 0 rgba(255, 255, 255, 0.25);
    @include flex-center;
  }
  .confirm-text {
    font-size: 28rpx;
    font-weight: 800;
    color: #fff;
  }
}
</style>
