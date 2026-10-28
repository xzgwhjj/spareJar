<template>
  <view
    class="arc"
    :class="{ 'arc--flat': flat }"
    :style="
      flat
        ? { '--arc-color': color }
        : { width: W + 'px', height: H + 'px', '--arc-color': color }
    "
    @touchstart="onTouchStart"
    @touchend="onTouchEnd"
    @click="closePop"
  >
    <template v-if="!flat">
      <view
        v-for="(d, i) in visibleDots"
        :key="i"
        class="arc-hit"
        :class="{ on: active === d.slot }"
        :style="{
          left: d.x + 'px',
          top: d.y + 'px',
          width: hit + 'px',
          height: hit + 'px',
          zIndex: active === d.slot ? 30 : 1,
        }"
        hover-class="arc-hit--press"
        hover-stay-time="60"
        @click.stop="onTap(d.slot)"
      >
        <view
          class="arc-dot"
          :class="{ on: active === d.slot }"
          :style="{ width: dotSize + 'px', height: dotSize + 'px' }"
        >
          <image
            v-if="iconOf(d)"
            class="arc-ico"
            :style="{ width: iconSize + 'px', height: iconSize + 'px' }"
            :src="iconOf(d)"
            mode="aspectFill"
          />
          <text
            v-else-if="emojiOf(d)"
            class="arc-emoji"
            :style="{ fontSize: iconSize + 'px' }"
            >{{ emojiOf(d) }}</text
          >
        </view>
      </view>

      <!-- 激活点的悬浮面板：位于弧内空心、贴近该圆（内容由父组件 #pop 提供） -->
      <view
        v-if="active >= 0 && dots[active] && dots[active].item && !noPopOf(dots[active])"
        class="arc-pop"
        :style="popStyle"
      >
        <view class="arc-pop-card">
          <slot name="pop" />
        </view>
      </view>
    </template>

    <view
      class="arc-center"
      :class="{ 'arc-center--flat': flat }"
      :style="flat ? {} : { left: cx + 'px', top: hubTop + 'px' }"
    >
      <slot name="center" />
    </view>
  </view>
</template>

<script setup>
// 交互式半圆弧：由独立小圆圈沿弧线排列构成。
// 点击某圆圈 → 沿弧线切线方向拉长成胶囊（圆角弧段）并高亮；deselectable 时再点一次收回。
// items: [{ icon, emoji }] 优先于 count；桌面(:hover)与移动端(hover-class)均有反馈。
import { ref, computed, watch } from "vue";

const props = defineProps({
  items: { type: Array, default: () => [] }, // [{ icon, emoji }]
  capacity: { type: Number, default: 8 }, // 弧上固定槽位数（从左到右）
  span: { type: Number, default: 180 }, // 弧的角跨度(度)：180=半圆，越小越浅(两端切线不易竖直)
  radius: { type: Number, default: 120 }, // 半圆半径(px)
  dotSize: { type: Number, default: 16 }, // 圆圈直径(px)
  capLen: { type: Number, default: 56 }, // 激活时胶囊长度(px)
  hit: { type: Number, default: 40 }, // 点击热区(px)
  iconSize: { type: Number, default: 24 }, // 图标/表情尺寸(px)
  padBottom: { type: Number, default: 0 }, // 底部额外空间(供居中内容)
  deselectable: { type: Boolean, default: true }, // 再次点击激活项是否收回
  flat: { type: Boolean, default: false }, // 无数据：不画弧，中心内容改为平铺流式布局
  color: { type: String, default: "#25cc5d" }, // 主色
  modelValue: { type: Number, default: -1 }, // 激活索引，-1 为无
});
const emit = defineEmits(["update:modelValue", "change"]);

// ===== 固定槽位 + 翻页窗口 =====
// 弧上固定 capacity 个槽位（从左到右）：记录少时靠左排、空槽不显示；
// 记录多时只显示一页，可左右滑动沿弧翻页看后面的。
const CAP = computed(() => Math.max(1, props.capacity || 8));
const page = ref(0); // 当前页（0 起）
const itemCount = computed(() => (props.items ? props.items.length : 0));
const maxPage = computed(() =>
  Math.max(0, Math.ceil(itemCount.value / CAP.value) - 1)
);
// 当前页可见记录（不足一页时靠左，右侧留空槽）
const visibleItems = computed(() => {
  const list = props.items || [];
  const start = page.value * CAP.value;
  return list.slice(start, start + CAP.value);
});
// 内部激活"可见槽位"索引；对外(v-model)用全局记录索引
const active = ref(-1);
function syncActive() {
  const g = typeof props.modelValue === "number" ? props.modelValue : -1;
  const s = g - page.value * CAP.value;
  active.value = s >= 0 && s < CAP.value ? s : -1;
}
watch(() => props.modelValue, syncActive);
watch(page, syncActive);
watch(itemCount, () => {
  if (page.value > maxPage.value) page.value = maxPage.value;
});
syncActive();
const halfRad = computed(() => ((props.span / 2) * Math.PI) / 180);
const cx = computed(() => props.radius * Math.sin(halfRad.value) + props.hit / 2);
const cy = computed(() => props.radius + props.hit / 2);
const W = computed(() => +(cx.value * 2).toFixed(2));
// 高度容纳最低点(端点圆 + 沿切线伸出的胶囊下沿)再加边距
const H = computed(() => {
  const lowest =
    cy.value -
    props.radius * Math.cos(halfRad.value) +
    (props.capLen / 2) * Math.sin(halfRad.value) +
    (props.dotSize / 2) * Math.cos(halfRad.value);
  return +(lowest + 6 + props.padBottom).toFixed(2);
});
// 居中内容顶部位置：顶部圆点下沿再留 10px，内容自此向下排布
const hubTop = computed(() => props.hit / 2 + props.dotSize / 2 + 10);

// 沿上半圆排布；rot 使胶囊长轴对齐该点切线，从而"沿弧线方向"伸长
const dots = computed(() => {
  const { radius, span } = props;
  const total = CAP.value;
  const vis = visibleItems.value;
  const start = 90 + span / 2; // 起点角(左)
  const arr = [];
  for (let i = 0; i < total; i++) {
    const t = total > 1 ? i / (total - 1) : 0.5;
    const deg = start - t * span; // start → start-span(右)
    const rad = (deg * Math.PI) / 180;
    arr.push({
      slot: i,
      deg: +deg.toFixed(2),
      x: +(cx.value + radius * Math.cos(rad)).toFixed(2),
      y: +(cy.value - radius * Math.sin(rad)).toFixed(2),
      rot: +(90 - deg).toFixed(2), // 切线角：与半径垂直
      item: vis[i] || null, // 空槽为 null
    });
  }
  return arr;
});
// 只渲染有记录的槽位（空槽不显示，但位置保留）
const visibleDots = computed(() => dots.value.filter((d) => d.item));

function iconOf(d) {
  return d && d.item && d.item.icon ? d.item.icon : "";
}
function emojiOf(d) {
  return d && d.item && !d.item.icon && d.item.emoji ? d.item.emoji : "";
}
// 该项是否不弹面板（如"设置"项：点击直接跳转）
function noPopOf(d) {
  return !!(d && d.item && d.item.noPop);
}

// ===== 左右滑动沿弧翻页 =====
let tx = 0;
let ty = 0;
let swiped = false;
function onTouchStart(e) {
  const t = e.touches && e.touches[0];
  if (t) {
    tx = t.clientX || 0;
    ty = t.clientY || 0;
  }
  swiped = false;
}
function onTouchEnd(e) {
  const t = e.changedTouches && e.changedTouches[0];
  if (!t) return;
  const dx = (t.clientX || 0) - tx;
  const dy = (t.clientY || 0) - ty;
  if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return; // 非横向滑动
  swiped = true;
  if (dx < 0) {
    if (page.value < maxPage.value) page.value++; // 左滑 → 看后面的
  } else if (page.value > 0) {
    page.value--; // 右滑 → 看前面的
  }
}
// 面板 x 限制在弧盒内，避免超出卡片
function clampPopX(x) {
  const half = 56;
  return Math.max(half, Math.min(W.value - half, x));
}

// 悬浮面板样式：位于弧内空心、贴近激活圆（沿半径向内偏移）
const popStyle = computed(() => {
  const i = active.value;
  const d = dots.value[i];
  if (i < 0 || !d) return {};
  const rad = (d.deg * Math.PI) / 180;
  const rr = props.radius - (props.dotSize / 2 + 22); // 内移量：点半径 + 面板半高 + 间隙
  return {
    left: clampPopX(+(cx.value + rr * Math.cos(rad)).toFixed(2)) + "px",
    top: +(cy.value - rr * Math.sin(rad)).toFixed(2) + "px",
    transform: "translate(-50%, -50%)",
  };
});

function onTap(i) {
  if (swiped) {
    swiped = false; // 滑动翻页，不触发选中
    return;
  }
  const d = dots.value[i];
  if (!d || !d.item) return;
  const gi = page.value * CAP.value + i; // 全局记录索引
  const next = props.deselectable && active.value === i ? -1 : gi;
  active.value = next < 0 ? -1 : i;
  emit("update:modelValue", next);
  emit("change", next);
}
// 点击弧内空白处（非圆圈）：关闭悬浮面板
function closePop() {
  if (active.value < 0) return;
  active.value = -1;
  emit("update:modelValue", -1);
  emit("change", -1);
}
</script>

<style scoped>
.arc {
  position: relative;
  margin: 0 auto;
  user-select: none;
  -webkit-user-select: none;
}
.arc-pop {
  position: absolute;
  z-index: 40;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
  animation: arc-pop-fade 0.2s ease;
}
.arc-pop-card {
  pointer-events: auto;
  background: rgba(255, 255, 255, 0.82);
  border: 1rpx solid rgba(255, 255, 255, 0.6);
  border-radius: 20rpx;
  box-shadow: 0 8rpx 28rpx rgba(20, 45, 35, 0.12);
  padding: 14rpx 24rpx;
  -webkit-backdrop-filter: blur(18rpx) saturate(1.25);
  backdrop-filter: blur(18rpx) saturate(1.25);
}
@keyframes arc-pop-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
.arc-hit {
  position: absolute;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.arc-dot {
  border-radius: 999px;
  background: rgba(138, 233, 155, 0.3); /* = var(--g4) 半透明 */
  border: 1rpx solid rgba(255, 255, 255, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
  -webkit-backdrop-filter: blur(16rpx) saturate(1.25);
  backdrop-filter: blur(16rpx) saturate(1.25);
  transition: width 0.34s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease,
    box-shadow 0.2s ease;
}
/* 激活点：更实的玻璃高亮圆 */
.arc-dot.on {
  opacity: 1;
  background: rgba(138, 233, 155, 0.55);
  box-shadow: 0 3px 12px rgba(0, 0, 0, 0.14);
}
.arc-ico {
  border-radius: 50%;
  flex-shrink: 0;
}
.arc-emoji {
  line-height: 1;
  flex-shrink: 0;
}
.arc-center {
  position: absolute;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
}
/* 无数据(flat)：不画弧，中心内容改为正常流式、占满容器宽度 */
.arc--flat {
  width: 100%;
  height: auto;
  margin: 0;
}
.arc-center--flat {
  position: static;
  transform: none;
  width: 100%;
  pointer-events: auto;
}
/* 桌面端 hover */
@media (hover: hover) {
  .arc-hit:hover .arc-dot {
    opacity: 0.6;
  }
  .arc-hit:hover .arc-dot.on {
    opacity: 1;
  }
}
/* 移动端按压 */
.arc-hit--press .arc-dot {
  opacity: 0.6;
}
.arc-hit--press .arc-dot.on {
  opacity: 1;
}
</style>
