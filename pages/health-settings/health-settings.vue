<template>
  <view class="hs-page" data-cmp="HealthSettings">
    <PageHeader title="身体数据设置" @back="goBack" />

    <scroll-view scroll-y enhanced :show-scrollbar="false" class="page-scroll">
      <view
        class="glass-mid card-in-1"
        style="padding: 24rpx 28rpx; margin: 24rpx 32rpx 0"
      >
        <text class="block-title">基本信息</text>
        <view class="seg-group">
          <view
            v-for="g in GENDERS"
            :key="g.id"
            class="seg-btn"
            :class="{ active: form.gender === g.id }"
            @click="form.gender = g.id"
          >
            <text class="seg-label">{{ g.label }}</text>
          </view>
        </view>
        <view v-for="f in BASE_FIELDS" :key="f.key" class="field-row">
          <text class="field-label">{{ f.label }}</text>
          <number-field
            class="field-input"
            :model-value="form[f.key]"
            :placeholder="f.placeholder"
            :title="f.label"
            :decimal-places="0"
            :max-integer="4"
            @update:model-value="(v) => (form[f.key] = v)"
          />
          <text class="field-unit">{{ f.unit }}</text>
        </view>
        <text class="block-title" style="margin-top: 24rpx">活动强度</text>
        <text class="field-hint"
          >按日常状态选择（不看运动），跑步/健身等请填在下方「今日运动消耗」</text
        >
        <view class="seg-group">
          <view
            v-for="a in ACTIVITY_OPTIONS"
            :key="a.id"
            class="seg-btn activity-btn"
            :class="{ active: form.activityId === a.id }"
            @click="form.activityId = a.id"
          >
            <text class="activity-label">{{ a.label }}</text>
            <text class="activity-desc">{{ a.desc }}</text>
          </view>
        </view>
      </view>

      <view
        class="glass-mid card-in-1"
        style="padding: 24rpx 28rpx; margin: 24rpx 32rpx 0"
      >
        <view class="result-header">
          <text class="result-title">自动测算（Mifflin-St Jeor）</text>
          <text class="result-hint">仅供参考，非医疗建议</text>
        </view>
        <view class="result-values">
          <view class="result-cell">
            <text class="result-subtitle">基础代谢 BMR</text>
            <text class="result-number"
              >{{ autoBmr || "—" }}<text class="result-unit">kcal</text></text
            >
          </view>
          <view class="result-cell">
            <text class="result-subtitle">日总消耗 TDEE</text>
            <text class="result-number tdee"
              >{{ autoTdee || "—" }}<text class="result-unit">kcal</text></text
            >
          </view>
        </view>

        <view class="toggle-row" @click="form.useManual = !form.useManual">
          <text class="toggle-label">手动覆盖 BMR / TDEE / 摄入目标</text>
          <view class="sw-switch" :class="{ on: form.useManual }"
            ><view class="sw-knob" :class="{ on: form.useManual }"
          /></view>
        </view>

        <block v-if="form.useManual">
          <view class="field-row">
            <text class="field-label">BMR</text>
            <number-field
              class="field-input"
              :model-value="form.manualBmr"
              placeholder="0"
              title="BMR"
              :decimal-places="0"
              :max-integer="5"
              @update:model-value="(v) => (form.manualBmr = v)"
            />
            <text class="field-unit">kcal</text>
          </view>
          <view class="field-row">
            <text class="field-label">TDEE</text>
            <number-field
              class="field-input"
              :model-value="form.manualTdee"
              placeholder="0"
              title="TDEE"
              :decimal-places="0"
              :max-integer="5"
              @update:model-value="(v) => (form.manualTdee = v)"
            />
            <text class="field-unit">kcal</text>
          </view>
        </block>
        <block v-else>
          <view class="field-row">
            <text class="field-label">目标缺口</text>
            <number-field
              class="field-input"
              :model-value="form.gap"
              placeholder="0"
              title="目标缺口"
              :decimal-places="0"
              :max-integer="5"
              @update:model-value="(v) => (form.gap = v)"
            />
            <text class="field-unit">kcal</text>
          </view>
        </block>

        <view class="field-row" style="margin-top: 16rpx">
          <text class="field-label">摄入目标</text>
          <number-field
            class="field-input"
            :model-value="form.manualTarget"
            :placeholder="String(autoTarget || 0)"
            title="摄入目标"
            :decimal-places="0"
            :max-integer="5"
            @update:model-value="(v) => (form.manualTarget = v)"
          />
          <text class="field-unit">kcal</text>
        </view>
        <!-- 始终显示目标公式：手动覆盖时也要能看到目标是怎么来的（否则首页的数字无法反推） -->
        <text class="target-formula">{{ targetFormulaText }}</text>
      </view>

      <view
        class="glass-mid card-in-1"
        style="padding: 24rpx 28rpx; margin: 24rpx 32rpx 0"
      >
        <text class="block-title">今日运动消耗</text>
        <view class="field-row">
          <text class="field-label">运动</text>
          <number-field
            class="field-input"
            :model-value="form.exercise"
            placeholder="0"
            title="运动消耗"
            :decimal-places="0"
            :max-integer="5"
            @update:model-value="(v) => (form.exercise = v)"
          />
          <text class="field-unit">kcal</text>
        </view>
        <text class="result-subtitle" style="margin-top: 6rpx"
          >今日总消耗 = TDEE + 运动 = {{ totalBurn || "—" }} kcal</text
        >
      </view>

      <view class="disclaimer">
        <image
          class="dc-icon"
          :src="cdn('/app_static/images/icon_tip.png?v=20261124')"
          mode="aspectFit"
        />
        <text class="disclaimer-text"
          >本模块数据为用户自填/公式估算，仅供生活方式参考，<text
            class="disclaimer-strong"
            >不构成任何医疗或营养建议</text
          >。如有健康问题请咨询专业医师。</text
        >
      </view>

      <!-- 滚动内容末尾留白：给固定底部按钮让位 -->
      <view class="bottom-safe" />
    </scroll-view>

    <!-- 固定底部保存按钮：tabbar 同款液态玻璃（层级低于数字键盘 999） -->
    <view class="save-btn" @click="save"><text>保存设置</text></view>

    <!-- 全局数字键盘（单例）：由 main.js 全局注册 -->
    <amount-keyboard />
    <Toast />
  </view>
</template>

<script setup>
import { reactive, computed, onMounted } from "vue";
import { useUserStore } from "@/stores/user.js";
import { requireLogin } from "@/utils/guard.js";
import { todayDateKey } from "@/utils/date.js";
import PageHeader from "@/components/PageHeader.vue";
import { cdn } from "@/utils/cdn.js";

const {
  state,
  loadHealthProfile,
  upsertHealthProfileAction,
  setExerciseCaloriesAction,
  loadDailyHealth,
} = useUserStore();

const GENDERS = [
  { id: "male", label: "男" },
  { id: "female", label: "女" },
];
// 活动强度 = 不刻意运动时的日常活动量（长期档案级，半年变一次改这里即可）；
// 刻意运动（跑步/健身/游泳）一律填到下方「今日运动消耗」，两者不重叠
const ACTIVITY_OPTIONS = [
  { id: "sedentary", label: "久坐", desc: "办公室/居家，几乎全天坐着", coef: 1.2 },
  { id: "light", label: "轻度", desc: "有通勤走动，大部分时间仍坐着", coef: 1.375 },
  { id: "moderate", label: "适中", desc: "经常站立走动，或家务较多", coef: 1.55 },
  { id: "high", label: "高度", desc: "体力劳动，全天大量走动", coef: 1.725 },
];
const BASE_FIELDS = [
  { key: "age", label: "年龄", unit: "岁", placeholder: "28" },
  { key: "height", label: "身高", unit: "cm", placeholder: "175" },
  { key: "weight", label: "体重", unit: "kg", placeholder: "68" },
];
const ACTIVITY_FACTORS = { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725 };

const form = reactive({
  gender: "male",
  age: "",
  height: "",
  weight: "",
  activityId: "moderate",
  useManual: false,
  manualBmr: "",
  manualTdee: "",
  gap: "300",
  manualTarget: "",
  exercise: "",
});

function calcBMR(gender, age, heightCm, weightKg) {
  const w = Number(weightKg) || 0,
    h = Number(heightCm) || 0,
    a = Number(age) || 0;
  if (!w || !h || !a) return 0;
  const base = 10 * w + 6.25 * h - 5 * a;
  return Math.round(gender === "female" ? base - 161 : base + 5);
}

const actOpt = computed(
  () => ACTIVITY_OPTIONS.find((a) => a.id === form.activityId) || ACTIVITY_OPTIONS[2]
);
const autoBmr = computed(() =>
  form.age && form.height && form.weight
    ? calcBMR(form.gender, Number(form.age), Number(form.height), Number(form.weight))
    : (state.healthProfile && state.healthProfile.bmr) || 0
);
const autoTdee = computed(() =>
  autoBmr.value
    ? Math.round(autoBmr.value * actOpt.value.coef)
    : (state.healthProfile && state.healthProfile.tdee) || 0
);
const autoTarget = computed(() =>
  autoTdee.value ? Math.max(0, autoTdee.value - Math.round(Number(form.gap) || 0)) : 0
);
const displayTarget = computed(() =>
  form.manualTarget !== "" ? Math.round(Number(form.manualTarget) || 0) : autoTarget.value
);
const totalBurn = computed(() =>
  autoTdee.value ? autoTdee.value + Math.round(Number(form.exercise) || 0) : 0
);
// 目标公式说明（始终可见）：手动覆盖 BMR/TDEE 时「目标缺口」输入框被隐藏，
// 没有这行用户无法反推首页显示的目标数字。手动填了摄入目标则以手动值为准
const targetFormulaText = computed(() => {
  const tdee = Number(form.manualTdee) || autoTdee.value;
  const gap = Math.round(Number(form.gap) || 0);
  const exercise = Math.round(Number(form.exercise) || 0);
  // 手动指定摄入目标时，缺口不参与计算，等式从手动值起算
  if (form.useManual && form.manualTarget !== "") {
    return `目标 = 手动指定 ${displayTarget.value} + 运动 ${exercise} = ${displayTarget.value + exercise} kcal（首页显示）`;
  }
  return `目标 = 日总消耗 ${tdee || "—"} − 缺口 ${gap} + 运动 ${exercise} = ${displayTarget.value + exercise} kcal（首页显示）`;
});

function prefill() {
  const hp = state.healthProfile;
  if (!hp) return;
  if (hp.gender) form.gender = hp.gender;
  if (hp.age) form.age = String(hp.age);
  if (hp.height_cm) form.height = String(hp.height_cm);
  if (hp.weight_kg) form.weight = String(hp.weight_kg);
  if (hp.activity_level) form.activityId = hp.activity_level;
  if (hp.bmr_is_manual && hp.bmr) {
    form.useManual = true;
    form.manualBmr = String(hp.bmr);
  }
  if (hp.tdee_is_manual && hp.tdee) form.manualTdee = String(hp.tdee);
  if (hp.daily_intake_target) form.manualTarget = String(hp.daily_intake_target);
  const snap = state.dailyHealth;
  if (snap && snap.exercise_calories) form.exercise = String(snap.exercise_calories);
}

const goBack = () => uni.navigateBack();

async function save() {
  const payload = {
    gender: form.gender,
    age: Math.round(Number(form.age) || 0),
    height_cm: Number(form.height) || 0,
    weight_kg: Number(form.weight) || 0,
    activity_level: form.activityId,
    disclaimer_accepted: true,
  };
  if (form.useManual) {
    payload.bmr = Math.round(Number(form.manualBmr) || 0);
    payload.bmr_is_manual = true;
    payload.tdee = Math.round(Number(form.manualTdee) || 0);
    payload.tdee_is_manual = true;
    payload.daily_intake_target = displayTarget.value;
    payload.intake_target_is_manual = true;
  } else {
    payload.bmr_is_manual = false;
    payload.tdee_is_manual = false;
    payload.daily_intake_target = autoTarget.value;
    payload.intake_target_is_manual = false;
  }
  try {
    await upsertHealthProfileAction(payload);
    if (Number(form.exercise) || 0) {
      const dk = (state.dailyHealth && state.dailyHealth.date_key) || todayDateKey();
      await setExerciseCaloriesAction(dk, Math.round(Number(form.exercise) || 0));
    }
    uni.showToast({ title: "已保存", icon: "success" });
    setTimeout(() => uni.navigateBack(), 600);
  } catch (err) {
    uni.showToast({ title: (err && err.message) || "保存失败", icon: "none" });
  }
}

onMounted(async () => {
  if (!requireLogin("/pages/health-settings/health-settings")) return;
  await loadHealthProfile().catch(() => {});
  await loadDailyHealth(todayDateKey()).catch(() => {});
  prefill();
});
</script>

<style scoped lang="scss">
/* 选中态液态玻璃（分段按钮 / 开关共用）：半透白蓝底 + 折射环 + 轻散射 +
   白抛光棱 + 淡蓝外发光。小控件不放外扩伪元素，border-radius 让四角自然贴合 */
@mixin selected-glass {
  background-color: transparent;
  background-image: radial-gradient(
      ellipse at 50% 50%,
      transparent 52%,
      rgba(255, 255, 255, 0.12) 68%,
      rgba(255, 255, 255, 0.55) 84%,
      rgba(186, 230, 253, 0.42) 92%,
      rgba(186, 230, 253, 0.34) 96%,
      rgba(255, 255, 255, 0.72) 100%
    ),
    radial-gradient(circle at 8% 20%, rgba(255, 255, 255, 0.65), transparent 32%),
    linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.5),
      rgba(214, 233, 255, 0.55) 55%,
      rgba(147, 197, 253, 0.5)
    );
  backdrop-filter: blur(2rpx) saturate(170%) contrast(1.06) brightness(1.02);
  -webkit-backdrop-filter: blur(2rpx) saturate(170%) contrast(1.06) brightness(1.02);
  box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.6),
    inset 0 2rpx 3rpx rgba(255, 255, 255, 0.85),
    inset 0 -2rpx 4rpx rgba(24, 120, 184, 0.2), inset 0 0 10rpx rgba(255, 255, 255, 0.32),
    0 4rpx 14rpx rgba(54, 148, 240, 0.22);
}
.hs-page {
  min-height: 100vh;
  background: linear-gradient(180deg, #f7fbff 0%, #eaf4ff 100%);
}
.topbar {
  display: flex;
  align-items: center;
  height: 74px;
  padding: 0 20rpx;
  .back-btn {
    width: 60rpx;
    height: 60rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 36rpx;
    color: var(--ink);
  }
  .topbar-title {
    font-size: 32rpx;
    font-weight: 800;
    color: var(--ink);
  }
  .topbar-spacer {
    width: 60rpx;
  }
}
.page-scroll {
  height: calc(100vh - 74px);
}
.card-in-1 {
  border-radius: 28rpx;
}
.block-title {
  font-size: 26rpx;
  font-weight: 800;
  color: var(--ink);
  display: block;
  margin-bottom: 16rpx;
}
.field-hint {
  display: block;
  font-size: 20rpx;
  color: var(--ink4);
  line-height: 1.5;
  margin: -6rpx 0 16rpx;
}
.target-formula {
  display: block;
  margin-top: 10rpx;
  font-size: 19rpx;
  color: var(--ink4);
  line-height: 1.5;
}

.seg-group {
  display: flex;
  gap: 16rpx;
  flex-wrap: wrap;
}
.seg-btn {
  position: relative;
  z-index: 0;
  padding: 14rpx 28rpx;
  border-radius: 20rpx;
  background: #eef6ff;
  border: 2rpx solid #d6e9ff;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--ink3);
  cursor: pointer;
  transition: color 0.2s ease;
  /* 玻璃层常驻元素、只淡入淡出：渐变与 backdrop-filter 本身无法过渡，
     直接切换会「瞬变」产生抖动；改成 opacity 动画就平滑了 */
  &::before {
    content: "";
    position: absolute;
    inset: -2rpx;
    border-radius: 22rpx;
    z-index: -1;
    opacity: 0;
    transition: opacity 0.25s ease;
    pointer-events: none;
    @include selected-glass;
  }
  /* 文字抬到玻璃层之上（wxss 不支持通用选择器，显式列出） */
  .seg-label,
  .activity-label,
  .activity-desc {
    position: relative;
    z-index: 1;
  }
  &.active {
    color: var(--g7);
    &::before {
      opacity: 1;
    }
  }
  &.activity-btn {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4rpx;
    padding: 14rpx 6rpx;
  }
}
.activity-label {
  font-size: 22rpx;
  font-weight: 700;
}
.activity-desc {
  width: 100%;
  text-align: center;
  font-size: 18rpx;
  opacity: 0.85;
  line-height: 1.2;
}

.field-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 14rpx 0;
}
.field-label {
  font-size: 24rpx;
  color: var(--ink3);
  font-weight: 600;
  width: 96rpx;
  flex-shrink: 0;
}
.field-input {
  flex: 1;
  height: 72rpx;
  border-radius: 20rpx;
  background: #f3f9ff;
  border: 2rpx solid #d6e9ff;
  padding: 0 24rpx;
  font-size: 26rpx;
  color: var(--ink);
  text-align: center;
}
.field-unit {
  font-size: 22rpx;
  color: var(--ink4);
  width: 64rpx;
  flex-shrink: 0;
}

.result-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 14rpx;
}
.result-title {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--ink);
}
.result-hint {
  font-size: 18rpx;
  color: var(--ink4);
}
.result-values {
  display: flex;
  gap: 24rpx;
}
.result-cell {
  flex: 1;
}
.result-subtitle {
  font-size: 20rpx;
  color: var(--ink4);
  display: block;
  margin-bottom: 4rpx;
}
.result-number {
  font-size: 40rpx;
  font-weight: 900;
  color: var(--ink);
  letter-spacing: -2rpx;
  &.tdee {
    color: var(--g5);
  }
}
.result-unit {
  font-size: 18rpx;
  color: var(--ink4);
  font-weight: 400;
  margin-left: 4rpx;
}

.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 0 8rpx;
  cursor: pointer;
}
.toggle-label {
  font-size: 24rpx;
  color: var(--ink3);
  font-weight: 600;
}

.sw-switch {
  width: 88rpx;
  height: 48rpx;
  border-radius: 28rpx;
  background: #d8e6f5;
  position: relative;
  z-index: 0;
  /* 玻璃层常驻、opacity 淡入（理由同分段按钮：渐变不可过渡） */
  &::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 28rpx;
    z-index: -1;
    opacity: 0;
    transition: opacity 0.25s ease;
    pointer-events: none;
    @include selected-glass;
  }
  &.on::before {
    opacity: 1;
  }
}
.sw-knob {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  background: #fff;
  position: absolute;
  z-index: 1;
  top: 6rpx;
  left: 6rpx;
  /* 去掉过冲曲线（1.4 会弹一下），改平滑快出慢收，选中不再抖 */
  transition: left 0.26s cubic-bezier(0.25, 0.1, 0.25, 1);
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.12);
}
.sw-knob.on {
  left: 46rpx;
}

.disclaimer {
  margin: 24rpx 32rpx 0;
  padding: 24rpx;
  border-radius: 24rpx;
  background: rgba(238, 246, 255, 0.8);
  border: 2rpx solid #d6e9ff;
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.disclaimer .dc-icon {
  width: 64rpx;
  height: 64rpx;
  flex-shrink: 0;
}
.disclaimer-text {
  flex: 1;
  font-size: 22rpx;
  color: #2579cc;
  line-height: 1.5;
}
.disclaimer-strong {
  font-weight: 800;
}

/* 固定底部按钮：tabbar 同款液态玻璃 + 蓝色玻璃底（保证白字可读） */
.save-btn {
  position: fixed;
  left: 32rpx;
  right: 32rpx;
  bottom: calc(24rpx + env(safe-area-inset-bottom));
  z-index: 10; /* 低于数字键盘的 999，弹键盘时按钮被键盘遮住而不是盖住键盘 */
  padding: 28rpx;
  border: 0;
  border-radius: 32rpx;
  cursor: pointer;
  text-align: center;
  /* 最外圈晕带：多层 box-shadow 均匀外扩，自动贴合 border-radius，
     四角与四边完全一致（原椭圆 mask + 背景滤镜在扁长按钮上会把四角拉变形） */
  &::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 32rpx;
    z-index: 0;
    pointer-events: none;
    box-shadow: 0 0 0 6rpx rgba(255, 255, 255, 0.18),
      0 0 0 12rpx rgba(214, 233, 255, 0.12), 0 0 24rpx rgba(147, 197, 253, 0.16);
  }
  /* 最外圈光环：均匀描边 + 外发光，border-radius 让四角与四边完全一致
     （原斜向渐变 + 椭圆 mask 在扁长按钮上四角会被拉变形） */
  &::after {
    content: "";
    position: absolute;
    inset: -2rpx;
    border-radius: 34rpx;
    border: 2rpx solid rgba(255, 255, 255, 0.55);
    box-shadow: 0 0 14rpx rgba(147, 197, 253, 0.4),
      inset 0 0 8rpx rgba(255, 255, 255, 0.3);
    z-index: 0;
    pointer-events: none;
  }
  background-image: radial-gradient(
      ellipse at 50% 50%,
      transparent 52%,
      rgba(255, 255, 255, 0.12) 68%,
      rgba(255, 255, 255, 0.55) 84%,
      rgba(186, 230, 253, 0.42) 92%,
      rgba(186, 230, 253, 0.34) 96%,
      rgba(255, 255, 255, 0.72) 100%
    ),
    radial-gradient(circle at 8% 20%, rgba(255, 255, 255, 0.65), transparent 32%),
    radial-gradient(circle at 92% 10%, rgba(125, 211, 252, 0.34), transparent 46%),
    /* 玻璃底：半透白蓝（不是实色渐变），让折射环/高光/背景都能透出来 */
      linear-gradient(
        135deg,
        rgba(255, 255, 255, 0.5),
        rgba(214, 233, 255, 0.55) 55%,
        rgba(147, 197, 253, 0.5)
      );
  backdrop-filter: blur(2rpx) saturate(170%) contrast(1.06) brightness(1.02);
  -webkit-backdrop-filter: blur(2rpx) saturate(170%) contrast(1.06) brightness(1.02);
  box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.6),
    inset 0 3rpx 4rpx rgba(255, 255, 255, 0.85),
    inset 3rpx 0 5rpx rgba(255, 255, 255, 0.5), inset 0 -3rpx 6rpx rgba(24, 120, 184, 0.2),
    inset -3rpx 0 6rpx rgba(24, 120, 184, 0.16),
    inset 3rpx 0 6rpx rgba(186, 230, 253, 0.26),
    inset -3rpx 0 6rpx rgba(125, 211, 252, 0.3),
    inset 0 3rpx 6rpx rgba(125, 211, 252, 0.12),
    inset 0 -3rpx 6rpx rgba(186, 230, 253, 0.1), inset 0 0 12rpx rgba(255, 255, 255, 0.32),
    inset 0 0 34rpx rgba(255, 255, 255, 0.14), 0 12rpx 40rpx rgba(54, 148, 240, 0.3);
  text {
    position: relative;
    z-index: 1;
    display: inline-block;
    font-size: 28rpx;
    font-weight: 800;
    /* 文字渐变：深蓝 → 品牌蓝（保持整页蓝色系，且在浅玻璃底上可读）。
       渐变文字需 background-clip: text + color: transparent 组合实现 */
    background: linear-gradient(90deg, #1a5da0 0%, #2579cc 45%, #3694f0 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
}
/* 滚动内容末尾留白：按钮固定后，给滚动区留出按钮高度 + 安全区，避免最后的声明被遮住 */
.bottom-safe {
  height: calc(160rpx + env(safe-area-inset-bottom));
}
</style>
