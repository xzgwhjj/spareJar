<template>
  <view v-if="show" class="wp-mask" @tap="onCancel">
    <view class="wp-card" :style="{ backgroundImage: 'url(' + BG_IMG + ')' }" @tap.stop>
      <!-- 右上角存钱罐 + 金币装饰：探出卡片顶部 -->
      <image class="wp-deco" :src="DECO_IMG" mode="widthFix" />
      <view class="wp-inner">
        <view class="wp-head">
          <text class="wp-cancel" @tap="onCancel">取消</text>
          <text v-if="title" class="wp-title">{{ title }}</text>
          <text class="wp-confirm" @tap="onConfirm">确定</text>
        </view>
        <!-- 滚轮：scroll-view 自研（picker-view 行高不可控，弃用）。
             上下各补 2 个占位，让首尾项也能滚到正中；CSS snap 吸附 + JS 兜底对齐 -->
        <view class="wp-wheel-wrap">
          <scroll-view
            class="wp-scroll"
            scroll-y
            :show-scrollbar="false"
            :scroll-top="scrollTop"
            :scroll-with-animation="true"
            @scroll="onScroll"
          >
            <view class="wp-pad" />
            <view class="wp-pad" />
            <view
              v-for="(item, i) in range"
              :key="i"
              class="wp-slot"
              :class="{ 'wp-slot-active': i === curIndex }"
              @tap="pickItem(i)"
            >
              {{ item }}<text v-if="!String(item).includes('%')" class="wp-unit">%</text>
            </view>
            <view class="wp-pad" />
            <view class="wp-pad" />
          </scroll-view>
          <!-- 选中行液态玻璃框 + 右下角金币 -->
          <view class="wp-indicator">
            <image class="wp-coin" :src="COIN_IMG" mode="aspectFit" />
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, watch } from "vue";
import { cdn } from "@/utils/cdn.js";

const props = defineProps({
  show: { type: Boolean, default: false },
  value: { type: Number, default: 0 }, // 当前选中项在 range 中的下标
  range: {
    type: Array,
    default: () => Array.from({ length: 100 }, (_, i) => i),
  },
  title: { type: String, default: "" },
});
const emit = defineEmits(["confirm", "cancel"]);

const BG_IMG = cdn("/app_static/images/icon_picker_bg.png?v=20261217");
const DECO_IMG = cdn("/app_static/images/icon_picker_top_decoration.png?v=20261217");
const COIN_IMG = cdn("/app_static/images/icon_picker_coin_slider.png?v=20261217");

// 行高 112rpx、可见 5 行；scroll-view 的 scroll-top 单位是 px，需换算
const ROW_RPX = 112;
const rowPx = uni.upx2px(ROW_RPX);

const curIndex = ref(props.value < 0 ? 0 : props.value);
const scrollTop = ref(0);

// 每次打开同步外部传入的选中项并定位到中间
watch(
  () => props.show,
  (v) => {
    if (v) {
      curIndex.value = props.value < 0 ? 0 : props.value;
      scrollTop.value = curIndex.value * rowPx;
    }
  }
);
watch(
  () => props.value,
  (v) => {
    curIndex.value = v;
  }
);

// 滚动停止 150ms 后：算出最近行，修正选中态；偏差大时程序对齐（snap 失效兜底）
let scrollTimer = null;
const onScroll = (e) => {
  const top = Number(e.detail.scrollTop) || 0;
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    const max = props.range.length - 1;
    const i = Math.max(0, Math.min(max, Math.round(top / rowPx)));
    curIndex.value = i;
    const target = i * rowPx;
    if (Math.abs(target - top) > 2) scrollTop.value = target;
  }, 150);
};

// 点击某行直接选中
const pickItem = (i) => {
  curIndex.value = i;
  scrollTop.value = i * rowPx;
};

const onConfirm = () => emit("confirm", curIndex.value);
const onCancel = () => emit("cancel");
</script>

<style scoped lang="scss">
.wp-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(28, 36, 54, 0.42);
  z-index: 1000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

/* 外层卡片：占满宽度、贴底；蓝色部分改用 icon_picker_bg.png 作背景（URL 在模板内联绑定），
   固定铺满整张外卡（与外卡一样大），露出 32rpx 描边；overflow 可见让装饰图探出 */
.wp-card {
  position: relative;
  width: 100%;
  // 贴死屏幕底：安全区走 padding，让底部整块显示外卡背景图，不再露灰底
  margin-bottom: 0;
  padding: 32rpx 32rpx env(safe-area-inset-bottom); // 上/左右蓝背景多露，底部托住安全区
  border-radius: 52rpx 52rpx 0 0; // 底部贴屏幕边不做圆角，避免圆角外露灰底
  background-color: var(--g1); // 图片加载前的兜底色
  background-repeat: no-repeat;
  background-position: center top;
  background-size: 100% 100%; // 固定为外卡尺寸，铺满
  box-shadow: 0 -8rpx 48rpx rgba(28, 36, 54, 0.18);
}

/* 右上角存钱罐装饰：探出卡片顶部、偏右，避免压住“确定” */
.wp-deco {
  position: absolute;
  right: 10rpx;
  top: -150rpx;
  width: 156rpx;
  z-index: 3;
  pointer-events: none;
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
  color: var(--ink3);
}
.wp-confirm {
  color: var(--g5);
  font-weight: 700;
}
.wp-title {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--ink);
}

/* 滚轮区：自研 scroll-view，行高 112rpx × 5 行，全部普通节点样式完全可控 */
.wp-wheel-wrap {
  position: relative;
  padding: 0;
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
  font-size: 32rpx; // 选中：大字号、正常色
  font-weight: 700;
  color: var(--ink2);
}
.wp-unit {
  font-size: 22rpx;
  margin-left: 2rpx;
  color: var(--ink4);
}
.wp-slot.wp-slot-active .wp-unit {
  color: var(--ink3);
}

/* 选中行液态玻璃框：绝对定位盖在滚轮中间行，压在 scroll-view 之上 */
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
    backdrop-filter: blur(16rpx) saturate(220%) contrast(1.2) brightness(1.08);
    -webkit-backdrop-filter: blur(16rpx) saturate(220%) contrast(1.2) brightness(1.08);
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
      rgba(255, 255, 255, 0.7),
      transparent 36%
    ),
    linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.28),
      rgba(255, 255, 255, 0.06) 55%,
      rgba(159, 219, 253, 0.18)
    );
  backdrop-filter: blur(3rpx) saturate(135%) contrast(1.04);
  -webkit-backdrop-filter: blur(3rpx) saturate(135%) contrast(1.04);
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
