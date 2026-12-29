<template>
  <view class="wp-root">
    <!-- 触发器：默认显示 label + ▾；页面可用 #trigger 自定义外观 -->
    <view v-if="!externalShow" class="wp-trigger" @tap="open">
      <slot name="trigger">
        <text v-if="tip" class="wp-trigger-tip">{{ tip }}</text>
        <text class="wp-trigger-label"
          >{{ label }}<text class="wp-trigger-caret"> ▾</text></text
        >
      </slot>
    </view>

    <!-- 弹层：Teleport 到页面根，脱离祖先 backdrop-filter 创建的 containing block
         （嵌在 liquid-glass 卡片内时，fixed 会相对卡片定位导致浮在中间、宽度不满） -->
    <Teleport to="body">
      <view v-if="showValue" class="wp-mask" @tap="onCancel">
        <!-- 毛玻璃层独立出来：mask 自身不背 backdrop-filter，避免破坏 fixed 定位 -->
        <view class="wp-mask-blur" />
        <view class="wp-card" @tap.stop>
        <view class="wp-inner">
          <view class="wp-head">
            <text class="wp-cancel" @tap="onCancel">取消</text>
            <text v-if="title" class="wp-title">{{ title }}</text>
            <view class="wp-confirm" @tap="onConfirm">
              <text class="wp-confirm-text">确定</text>
            </view>
          </view>
          <!-- 多列滚轮：每列一个 scroll-view，上下各补 2 个占位让首尾项能滚到正中；
               CSS snap 吸附 + JS 兜底对齐；选中框横跨整行 -->
          <view class="wp-wheel-wrap">
            <view class="wp-cols">
              <view
                v-for="(col, ci) in columns"
                :key="ci"
                class="wp-col"
                :style="{ flex: 1 }"
              >
                <scroll-view
                  class="wp-scroll"
                  scroll-y
                  :show-scrollbar="false"
                  :scroll-top="scrollTops[ci] || 0"
                  :scroll-with-animation="true"
                  @scroll="onScroll(ci, $event)"
                >
                  <view class="wp-pad" />
                  <view class="wp-pad" />
                  <view
                    v-for="(item, i) in col"
                    :key="i"
                    class="wp-slot"
                    :class="{ 'wp-slot-active': i === curIndexes[ci] }"
                    @tap="pickItem(ci, i)"
                  >
                    {{ item }}
                  </view>
                  <view class="wp-pad" />
                  <view class="wp-pad" />
                </scroll-view>
              </view>
            </view>
            <!-- 选中行蓝色底图（低透明度，叠在液态玻璃下面） -->
            <image class="wp-indicator-bg" :src="BG_IMG" mode="aspectFill" />
            <!-- 选中行液态玻璃框 + 右下角金币 -->
            <view class="wp-indicator">
              <image class="wp-coin" :src="COIN_IMG" mode="aspectFit" />
            </view>
          </view>
        </view>
      </view>
    </view>
    </Teleport>
  </view>
</template>

<script setup>
import { ref, watch, computed } from "vue";
import { cdn } from "@/utils/cdn.js";

const props = defineProps({
  /** 二维选项数组：每列一个数组。传一维数组会自动包成单列 */
  columns: {
    type: Array,
    default: () => [],
  },
  /** 各列当前选中的下标数组，如 [50] / [2, 11, 20] */
  value: {
    type: Array,
    default: () => [],
  },
  /** 触发器显示文案（默认触发器 & #trigger 插槽都可用它渲染） */
  label: { type: String, default: "" },
  /** 触发器小字（如"选择日期"），默认触发器用；#trigger 插槽可忽略 */
  tip: { type: String, default: "" },
  /** 弹层标题 */
  title: { type: String, default: "" },
  /**
   * 外部控制弹层显隐。默认 false = 组件自带触发器、内部管理显隐；
   * 传 true 时隐藏内置触发器，由外部通过 `show` 控制弹层（兼容旧用法）。
   */
  externalShow: { type: Boolean, default: false },
  show: { type: Boolean, default: false },
});

const emit = defineEmits(["confirm", "columnchange", "cancel", "update:value"]);

const BG_IMG = cdn("/app_static/images/icon_picker_bg.png?v=20261217");
const COIN_IMG = cdn("/app_static/images/icon_picker_coin_slider.png?v=20261217");

// 规范化列：一维 → 包成单列
const cols = computed(() => {
  if (!props.columns.length) return [];
  return Array.isArray(props.columns[0]) ? props.columns : [props.columns];
});

// 行高 112rpx、可见 5 行；scroll-view 的 scroll-top 单位是 px
const ROW_RPX = 112;
const rowPx = uni.upx2px(ROW_RPX);

const curIndexes = ref([]);
const scrollTops = ref([]);
const innerShow = ref(false);
const showValue = computed(() => (props.externalShow ? props.show : innerShow.value));

function clampIndex(v, colLen) {
  if (colLen <= 0) return 0;
  const n = Number(v) || 0;
  return Math.max(0, Math.min(colLen - 1, n));
}

// 用当前 value 初始化各列下标与滚动位置
function syncFromValue() {
  curIndexes.value = cols.value.map((col, i) => clampIndex(props.value[i], col.length));
  scrollTops.value = curIndexes.value.map((i) => i * rowPx);
}

function open() {
  if (props.externalShow) return;
  syncFromValue();
  innerShow.value = true;
}

// 首次挂载 / 外部 value 变化：同步选中态
syncFromValue();
watch(
  () => props.value,
  () => syncFromValue(),
  { deep: true }
);

// 列数据变化（父组件联动改了某列选项，如天数 31→28）：钳制下标并重新定位
watch(
  cols,
  (list) => {
    curIndexes.value = list.map((col, i) => clampIndex(curIndexes.value[i], col.length));
    scrollTops.value = curIndexes.value.map((i) => i * rowPx);
  },
  { deep: true }
);

// 滚动停止 150ms 后：算最近行、修正选中态、偏差大时程序对齐；并通知父组件联动
const scrollTimers = {};
function onScroll(ci, e) {
  const top = Number(e.detail.scrollTop) || 0;
  clearTimeout(scrollTimers[ci]);
  scrollTimers[ci] = setTimeout(() => {
    const colLen = (cols.value[ci] || []).length;
    const max = Math.max(0, colLen - 1);
    const i = Math.max(0, Math.min(max, Math.round(top / rowPx)));
    const prev = curIndexes.value[ci];
    curIndexes.value = curIndexes.value.map((v, idx) => (idx === ci ? i : v));
    const target = i * rowPx;
    if (Math.abs(target - top) > 2) {
      scrollTops.value = scrollTops.value.map((v, idx) => (idx === ci ? target : v));
    }
    if (prev !== i) {
      emit("columnchange", { col: ci, index: i, value: cols.value[ci][i] });
    }
  }, 150);
}

// 点击某行直接选中
function pickItem(ci, i) {
  curIndexes.value = curIndexes.value.map((v, idx) => (idx === ci ? i : v));
  scrollTops.value = scrollTops.value.map((v, idx) => (idx === ci ? i * rowPx : v));
  emit("columnchange", { col: ci, index: i, value: cols.value[ci][i] });
}

function onConfirm() {
  const indexes = curIndexes.value.slice();
  const values = indexes.map((i, ci) => cols.value[ci][i]);
  emit("update:value", indexes);
  emit("confirm", { indexes, values });
  close();
}

function onCancel() {
  emit("cancel");
  close();
}

function close() {
  if (props.externalShow) return;
  innerShow.value = false;
}
</script>

<style scoped lang="scss">
.wp-trigger {
  display: flex;
  align-items: center;
  gap: 8rpx;
  cursor: pointer;
}
.wp-trigger-tip {
  font-size: 22rpx;
  color: var(--ink4);
}
.wp-trigger-label {
  font-size: 26rpx;
  font-weight: 800;
  color: var(--g5);
}
.wp-trigger-caret {
  font-size: 18rpx;
  opacity: 0.65;
}

.wp-mask {
  /* mask 自身不背 backdrop-filter：它会创建 containing block，嵌在 scroll-view 内时
     破坏 fixed 定位导致卡片浮在中间。玻璃效果交给独立的 .wp-mask-blur 层 */
  background: transparent;
  position: fixed !important;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 1000;
}
.wp-mask-blur {
  @include sj-glass-mask;
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  pointer-events: none;
}

/* 外层卡片：占满宽度、贴底，白色底 */
.wp-card {
  // 弹层被 Teleport 到 body，脱离 page 取不到主题变量，这里重新注入供内部 var() 使用
  @include sj-theme-css-vars;
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  margin-bottom: 0;
  padding: 16rpx 16rpx env(safe-area-inset-bottom);
  border-radius: 52rpx 52rpx 0 0; // 底部贴屏幕边不做圆角，避免圆角外露灰底
  background-color: #fff;
  box-shadow: 0 -8rpx 48rpx rgba(28, 36, 54, 0.18);
}

/* 内层白卡：只留上圆角（底部贴屏幕边），裁切滚轮 */
.wp-inner {
  position: relative;
  border-radius: 36rpx 36rpx 0 0;
  background: #fff;
  overflow: hidden;
}

.wp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 26rpx 32rpx 18rpx;
  border-bottom: 2rpx solid rgba(28, 36, 54, 0.06);
}
.wp-cancel,
.wp-confirm {
  font-size: 28rpx;
  padding: 8rpx 12rpx;
  cursor: pointer;
}
.wp-cancel {
  // 弹层被 Teleport 到 body，拿不到 page 上的 CSS 变量，用固定浅灰
  color: #b6bec9;
}
.wp-confirm {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
}
.wp-confirm-text {
  position: relative;
  z-index: 1;
  color: var(--g5);
}
.wp-title {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--ink);
}

/* 滚轮区：多列 flex，每列自研 scroll-view，行高 112rpx × 5 行，全部节点样式完全可控 */
.wp-wheel-wrap {
  position: relative;
  padding: 0;
}
.wp-cols {
  display: flex;
  width: 100%;
}
.wp-col {
  min-width: 0;
}
.wp-scroll {
  width: 100%;
  height: 560rpx; // 5 行 × 112rpx，正中间即选中行
  scroll-snap-type: y mandatory; // 原生吸附（渐进增强，JS 兜底）
}
.wp-pad {
  height: 112rpx; // 上下占位，让首尾项能滚到中间
}
.wp-slot {
  height: 112rpx;
  line-height: 112rpx;
  text-align: center;
  scroll-snap-align: center;
  font-size: 26rpx; // 未选中：小字、淡色
  font-weight: 500;
  color: var(--ink4);
  transition: font-size 0.15s, color 0.15s;
}
.wp-slot.wp-slot-active {
  font-size: 32rpx; // 选中：大字号、主题蓝（g3~g6 中 g6 最深，文字对比度最好）
  font-weight: 700;
  color: var(--g6);
}

/* 选中行液态玻璃框：绝对定位盖在滚轮中间行，压在 scroll-view 之上，横跨所有列 */
.wp-indicator {
  position: absolute;
  left: 32rpx;
  right: 32rpx;
  top: 50%; // wrap 上下无 padding，50% 正对中间行
  height: 112rpx;
  transform: translateY(-50%);
  z-index: 1;
  pointer-events: none; // 不拦截滚轮滚动
  border-radius: 24rpx;
  background-color: transparent;
  &::before {
    // 边缘折射晕带
    content: "";
    position: absolute;
    inset: -10rpx;
    border-radius: 32rpx;
    backdrop-filter: saturate(140%) contrast(1.05) brightness(1.04);
    -webkit-backdrop-filter: saturate(140%) contrast(1.05) brightness(1.04);
    -webkit-mask: radial-gradient(
      ellipse at 50% 50%,
      transparent calc(100% - 24rpx),
      #000 calc(100% - 8rpx)
    );
    mask: radial-gradient(
      ellipse at 50% 50%,
      transparent calc(100% - 24rpx),
      #000 calc(100% - 8rpx)
    );
  }
  &::after {
    // 彩边：白蓝描边，贴合圆角
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.9),
      inset 0 2rpx 4rpx rgba(255, 255, 255, 0.85),
      inset 0 -2rpx 6rpx rgba(105, 190, 254, 0.25);
  }
  background-image: radial-gradient(
      circle at 12% 20%,
      rgba(255, 255, 255, 0.32),
      transparent 36%
    ),
    linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.1),
      rgba(255, 255, 255, 0.02) 55%,
      rgba(159, 219, 253, 0.06)
    );
  backdrop-filter: saturate(110%) contrast(1.01);
  -webkit-backdrop-filter: saturate(110%) contrast(1.01);
}
.wp-coin {
  position: absolute;
  right: -8rpx;
  top: 50%;
  transform: translateY(-46%);
  width: 56rpx;
  height: 55rpx;
  pointer-events: none;
  z-index: 2;
}

/* 选中行蓝色底图：和液态玻璃框同位置，压在玻璃下面，低透明度 */
.wp-indicator-bg {
  position: absolute;
  left: 32rpx;
  top: 50%;
  height: 112rpx;
  transform: translateY(-50%);
  width: calc(100% - 64rpx);
  border-radius: 24rpx;
  opacity: 0.1;
  z-index: 0;
  pointer-events: none;
}
</style>

<!-- 全局非 scoped：scoped 的属性选择器命中不到 scroll-view 内部真实滚动条元素 -->
<style>
.wp-scroll::-webkit-scrollbar,
.wp-scroll ::-webkit-scrollbar,
.wp-scroll .uni-scroll-view::-webkit-scrollbar,
.wp-scroll .uni-scroll-view-content::-webkit-scrollbar {
  display: none !important;
  width: 0 !important;
  height: 0 !important;
  background: transparent !important;
}
</style>
