<template>
  <view class="tr-root">
    <view class="tr-bubble" :class="popCls">{{ shown }}{{ unit }}</view>
    <view
      class="tr-vp"
      @touchstart.stop="onStart"
      @touchmove.stop.prevent="onMove"
      @touchend.stop="onEnd"
      @touchcancel.stop="onEnd"
    >
      <view class="tr-track" :style="trackStyle">
        <view v-for="v in values" :key="v" class="tr-cell">
          <view
            class="tr-bar"
            :class="{ 'tr-major': v % majorEvery === 0 }"
          />
          <text v-if="v % labelEvery === 0" class="tr-num">{{ v }}</text>
        </view>
      </view>
      <view class="tr-needle" />
    </view>
  </view>
</template>

<script setup>
import { ref, computed, watch } from "vue";

const props = defineProps({
  modelValue: { type: Number, default: 0 },
  min: { type: Number, default: 0 },
  max: { type: Number, default: 100 },
  unit: { type: String, default: "" },
  majorEvery: { type: Number, default: 5 },
  labelEvery: { type: Number, default: 5 },
});
const emit = defineEmits(["update:modelValue", "change"]);

const GAP_RPX = 24;
const gapPx = uni.upx2px(GAP_RPX);

const values = computed(() => {
  const arr = [];
  for (let v = props.min; v <= props.max; v++) arr.push(v);
  return arr;
});

const clamp = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return props.min;
  return Math.max(props.min, Math.min(props.max, n));
};

const dragging = ref(false);
const pos = ref(clamp(props.modelValue));
const shown = computed(() =>
  Math.round(Math.max(props.min, Math.min(props.max, pos.value)))
);

const trackStyle = computed(() => ({
  transform: `translateX(${-(pos.value * gapPx + gapPx / 2)}px)`,
  transition: dragging.value
    ? "none"
    : "transform .28s cubic-bezier(.34,1.45,.64,1)",
}));

let startX = 0;
let startPos = 0;
let lastX = 0;
let lastT = 0;
let vel = 0;
let moved = false;

function point(e) {
  const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || {};
  return Number(t.clientX) || 0;
}

function onStart(e) {
  dragging.value = true;
  startX = point(e);
  startPos = pos.value;
  lastX = startX;
  lastT = Date.now();
  vel = 0;
  moved = false;
}

function onMove(e) {
  if (!dragging.value) return;
  const x = point(e);
  const dx = x - startX;
  if (Math.abs(dx) > 3) moved = true;
  const now = Date.now();
  const dt = Math.max(1, now - lastT);
  const instV = -(x - lastX) / gapPx / dt;
  vel = vel * 0.5 + instV * 0.5;
  lastX = x;
  lastT = now;
  const raw = startPos - dx / gapPx;
  pos.value =
    raw < props.min
      ? props.min + (raw - props.min) * 0.35
      : raw > props.max
      ? props.max + (raw - props.max) * 0.35
      : raw;
}

function onEnd() {
  if (!dragging.value) return;
  dragging.value = false;
  const idle = Date.now() - lastT > 90;
  const v = moved && !idle ? vel : 0;
  const projected = pos.value + v * 180;
  const target = Math.round(
    Math.max(props.min, Math.min(props.max, projected))
  );
  pos.value = target;
  // 松手才通知外部改值，拖动过程中只动气泡不触发页面重算，避免其他区域抖动
  const finalVal = shown.value;
  if (finalVal !== props.modelValue) {
    emit("update:modelValue", finalVal);
    emit("change", finalVal);
  }
}

// 每扫过一刻（含拖动中）就弹一下气泡：交替两个同效动画名，保证动画能重新触发
const popCls = ref("");
let popFlip = false;
function popBubble() {
  popFlip = !popFlip;
  popCls.value = popFlip ? "tr-pop-a" : "tr-pop-b";
}
watch(shown, () => {
  popBubble();
});

watch(
  () => props.modelValue,
  (v) => {
    if (dragging.value) return;
    pos.value = clamp(v);
  }
);
</script>

<style scoped lang="scss">
.tr-root {
  position: relative;
  width: 100%;
  text-align: center;
}
.tr-bubble {
  display: inline-block;
  position: relative;
  margin-bottom: 20rpx;
  padding: 6rpx 26rpx;
  border-radius: 999rpx;
  background: var(--g7);
  color: #fff;
  font-size: 24rpx;
  font-weight: 800;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 10rpx 22rpx -12rpx var(--g7);
  &::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: -10rpx;
    width: 0;
    height: 0;
    margin-left: -10rpx;
    border-left: 10rpx solid transparent;
    border-right: 10rpx solid transparent;
    border-top: 12rpx solid var(--g7);
  }
}
/* 每扫过一刻都触发一次（拖动中也触发）：两个同名同效 keyframes 交替，强制重启动画 */
.tr-pop-a {
  animation: trTockA 0.22s cubic-bezier(0.34, 1.8, 0.5, 1);
}
.tr-pop-b {
  animation: trTockB 0.22s cubic-bezier(0.34, 1.8, 0.5, 1);
}
@keyframes trTockA {
  0% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.08);
  }
  100% {
    transform: scale(1);
  }
}
@keyframes trTockB {
  0% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.08);
  }
  100% {
    transform: scale(1);
  }
}

.tr-vp {
  position: relative;
  width: 100%;
  height: 104rpx;
  overflow: hidden;
  touch-action: none;
  -webkit-mask: linear-gradient(
    90deg,
    transparent,
    #000 14%,
    #000 86%,
    transparent
  );
  mask: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent);
}
.tr-track {
  position: absolute;
  left: 50%;
  top: 0;
  display: flex;
  align-items: flex-start;
  will-change: transform;
}
.tr-cell {
  // 宽度必须与脚本里的 GAP_RPX 一致，否则指针指向的刻度与气泡数值错位
  width: 24rpx;
  flex: 0 0 24rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 12rpx;
}
.tr-bar {
  width: 3rpx;
  height: 18rpx;
  border-radius: 2rpx;
  background: rgba(28, 36, 54, 0.22);
}
.tr-major {
  height: 32rpx;
  background: rgba(28, 36, 54, 0.42);
}
.tr-num {
  margin-top: 8rpx;
  font-size: 20rpx;
  line-height: 1;
  font-weight: 600;
  color: var(--ink4);
  font-variant-numeric: tabular-nums;
}
.tr-needle {
  position: absolute;
  left: 50%;
  top: 6rpx;
  width: 5rpx;
  height: 46rpx;
  margin-left: -2.5rpx;
  border-radius: 999rpx;
  background: var(--g7);
  box-shadow: 0 0 10rpx rgba(67, 174, 246, 0.55);
  pointer-events: none;
}
</style>
