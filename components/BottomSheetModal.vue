<template>
  <view v-if="show" class="bsm-mask" @tap="onMaskTap">
    <view class="bsm-sheet" @tap.stop>
      <!-- 标题区背景图：铺在弹窗顶部，内容靠 z-index 浮在其上 -->
      <image
        v-if="resolvedTitleBg"
        class="bsm-sheet-title-bg"
        :src="resolvedTitleBg"
        mode="widthFix"
      />
      <view
        v-if="title || showClose"
        class="bsm-sheet-head"
        :class="{ 'bsm-sheet-head--left': titleAlign === 'left' }"
      >
        <!-- 居中标题弹窗：装饰素材（星星+金币），与标题、关闭按钮同一垂直居中基准 -->
        <image
          v-if="titleAlign === 'center'"
          class="bsm-sheet-deco"
          :src="TITLE_DECO"
          mode="widthFix"
        />
        <text v-if="title" class="bsm-sheet-title">{{ title }}</text>
        <!-- 关闭按钮：CDN 蓝色 X 图标 -->
        <view v-if="showClose" class="bsm-sheet-close" @tap="onClose">
          <image class="bsm-sheet-close-img" :src="CLOSE_IMG" mode="aspectFit" />
        </view>
      </view>

      <!-- 主体内容：业务方通过默认插槽传入，自动浮在背景图之上 -->
      <view
        class="bsm-sheet-body"
        :class="{ 'bsm-sheet-body--left': titleAlign === 'left' }"
      >
        <slot />
      </view>

      <!-- 底部操作区：按钮等，通过 footer 插槽传入 -->
      <view v-if="$slots.footer" class="bsm-sheet-footer">
        <slot name="footer" />
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from "vue";
import { cdn } from "@/utils/cdn.js";

const props = defineProps({
  /** 是否显示 */
  show: { type: Boolean, default: false },
  /** 标题（居中白字） */
  title: { type: String, default: "" },
  /** 标题区背景图 URL；不传则按 titleAlign 自动选居中图/左图 */
  titleBg: { type: String, default: "" },
  /** 标题对齐：center=居中(默认,配 icon_dialog_title_center.png)；left=左对齐(配 icon_dialog_title_left.png) */
  titleAlign: { type: String, default: "center" },
  /** 点击遮罩是否关闭 */
  closeOnMask: { type: Boolean, default: true },
  /** 是否显示右上角关闭按钮 */
  showClose: { type: Boolean, default: true },
});

const emit = defineEmits(["close", "mask-click"]);

// 标题背景图：默认不铺背景，仅当外部显式传 titleBg 时使用
// 居中标题用左上角装饰素材 icon_dialog_title_center_left.png；左对齐标题无背景
const TITLE_DECO = cdn("/app_static/images/icon_dialog_title_center_left.png?v=20261219");
const CLOSE_IMG = cdn("/app_static/images/icon_btn_close.png?v=20261219b");
const resolvedTitleBg = computed(() => props.titleBg);

function onClose() {
  emit("close");
}
function onMaskTap() {
  emit("mask-click");
  if (props.closeOnMask) emit("close");
}
</script>

<style scoped lang="scss">
.bsm-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(28, 36, 54, 0.42);
  z-index: 999;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.bsm-sheet {
  position: relative; // 作标题背景图 absolute 定位参照
  width: 100%;
  max-height: 80vh;
  background: #fff;
  border-radius: 48rpx 48rpx 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  /* 标题区背景图：宽 750rpx 时高约 245rpx（800:261），底部渐隐到白 */
  .bsm-sheet-title-bg {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    z-index: 0;
    pointer-events: none;
  }
  /* 居中标题弹窗：装饰素材（星星+金币，300:226），相对 head 垂直居中 */
  .bsm-sheet-deco {
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    width: 120rpx;
    z-index: 0;
    pointer-events: none;
  }
}

.bsm-sheet-head {
  position: relative;
  z-index: 1; // 浮在标题背景图之上
  display: flex;
  align-items: center;
  justify-content: center; // 标题居中
  padding: 36rpx 48rpx 28rpx;
  // 左对齐标题：配 icon_dialog_title_left.png，标题靠左，关闭按钮仍居右
  &.bsm-sheet-head--left {
    justify-content: flex-start;
  }
}
.bsm-sheet-title {
  position: relative;
  z-index: 0; // 形成层叠上下文，让文字浮在下划线之上
  font-size: 30rpx;
  font-weight: 800;
  color: var(--ink2); // 已去掉深色背景，统一深色字
  // 标题下划线：两条粗线错位叠加，压到文字底部，比文字短，跟随文字位置
  &::after {
    content: "";
    position: absolute;
    z-index: -1; // 沉到文字底层
    left: 0;
    bottom: -2rpx;
    width: 60%;
    height: 12rpx;
    border-radius: 6rpx;
    background: var(--g5);
    opacity: 0.45; // 调浅：g5 降透明度，避免颜色过深
  }
  &::before {
    content: "";
    position: absolute;
    z-index: -1; // 沉到文字底层
    left: 16rpx;
    bottom: -2rpx;
    width: 38%;
    height: 12rpx;
    border-radius: 6rpx;
    background: var(--g5);
    opacity: 0.25; // 叠加线更浅，保留层次
  }
}
.bsm-sheet-close {
  position: absolute; // 绝对定位到标题行右侧
  right: 24rpx;
  top: 50%;
  transform: translateY(-50%);
  width: 88rpx; // 点击热区
  height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.bsm-sheet-close-img {
  width: 44rpx;
  height: 44rpx;
}

/* 主体区：浮在背景图之上；统一内容规范——第一个内容距顶 36rpx、左右 48rpx、无边框 */
.bsm-sheet-body {
  position: relative;
  z-index: 1;
  padding: 36rpx 48rpx 0;
  // 左对齐标题：正文往上一点
  &.bsm-sheet-body--left {
    padding-top: 16rpx;
  }
}
/* 底部区：浮在背景图之上，按钮自身 margin 管间距，不额外加 padding */
.bsm-sheet-footer {
  position: relative;
  z-index: 1;
}
</style>
