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
              color="#25cc5d"
            >
              <template #center>
                <view class="arc-hub" :class="{ 'arc-hub--flat': !hasBills }">
                  <view class="arc-hub-food">
                    <text class="arc-hub-label">今日餐饮</text>
                    <text class="arc-hub-amount">¥{{ formatFen(foodSpentFen) }}</text>
                  </view>
                  <view class="track-bar">
                    <view
                      class="track-bar-fill kcal-fill"
                      :style="{ width: kcalPct * 100 + '%' }"
                    >
                      <view class="track-bar-shine" />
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

          <view class="track-header track-header-bottom">
            <view class="track-label-group">
              <text class="track-label">已摄入 / 目标</text>
            </view>
            <view class="track-values">
              <text class="track-value-main">{{ kcalIn }}</text>
              <text class="track-value-sub">/ {{ kcalTarget || "—" }} kcal</text>
            </view>
          </view>
          <view class="track-footer track-footer-bottom">
            <text
              v-if="kcalTarget > 0"
              class="track-kcal-remain"
              :style="{ color: kcalColor }"
            >
              {{
                kcalRemain >= 0
                  ? `还可摄入 +${kcalRemain}`
                  : `已超 ${Math.abs(kcalRemain)}`
              }}
              kcal
            </text>
            <text v-else class="track-kcal-empty" @click.stop="goHealthSettings"
              >设置身体数据，估算每日热量</text
            >
          </view>
          <view v-if="fatLoss && tdee > 0" class="gap-row" @click.stop="showPanel = true">
            <text class="gap-label">今日缺口</text>
            <text
              class="gap-value"
              :style="{ color: gap >= 0 ? 'var(--g5)' : 'var(--red-soft)' }"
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
      <view v-if="weekly" class="week-card glass-thin">
        <view class="week-header">
          <view class="week-title-group">
            <text class="week-title">近 7 日</text>
            <text v-if="weekRangeText" class="week-range"
              >({{ weekRangeText }})</text
            >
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
        <view class="week-bars">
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
import { ref, computed, onMounted, watch } from "vue";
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
const kcalRemain = computed(() =>
  kcalTarget.value > 0 ? kcalTarget.value - kcalIn.value : 0
);
const kcalPct = computed(() =>
  kcalTarget.value > 0 ? Math.min(kcalIn.value / kcalTarget.value, 1) : 0
);
const kcalColor = computed(() =>
  kcalRemain.value >= 0 ? "var(--g5)" : "var(--red-soft)"
);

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
const WEEK_G_GRADIENT =
  "linear-gradient(180deg,#cdf7d6 0%,#7ed390 45%,#25cc5d 100%)";
const WEEK_R_GRADIENT =
  "linear-gradient(180deg,#ffdcdc 0%,#ff9a9a 45%,#ff6b6b 100%)";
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
.health-track-container {
  position: relative;
  margin: 30rpx 32rpx 0;
  padding: 0;
}
.health-card {
  --g2-rgb: 194, 242, 200;
  cursor: pointer;
  position: relative;
  z-index: 3;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  padding: 32rpx 36rpx;
  background: rgba(255, 255, 255, 0.3);
  border: 1rpx solid rgba(255, 255, 255, 0.5);
  -webkit-backdrop-filter: blur(24rpx) saturate(1.3);
  backdrop-filter: blur(24rpx) saturate(1.3);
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
.arc-hub-food {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  margin-top: 60rpx;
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
.arc-hub--flat .arc-hub-food {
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
.track-footer.track-footer-bottom {
  justify-content: flex-start;
  margin-top: -20rpx;
}
/* 无今日账单（平铺）：同样取消负边距 */
.health-card.no-bills .track-footer.track-footer-bottom {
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
  align-items: center;
  gap: 12rpx;
}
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
.track-footer {
  display: flex;
  justify-content: space-between;
  margin-top: 8rpx;
}
.track-kcal-remain {
  font-size: 22rpx;
  font-weight: 700;
}
.track-kcal-info {
  font-size: 20rpx;
  color: var(--ink4);
}
.track-kcal-empty {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--g5);
  pointer-events: auto;
  text-align: center;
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
  border-radius: 24rpx;
  cursor: pointer;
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
  background: #eef6f0;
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
  border-radius: 24rpx;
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
  margin: 0 0 14rpx;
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
  --g0-rgb: 242, 252, 242;
  --g2-rgb: 194, 242, 200;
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
