<template>
  <view
    class="ph"
    :class="{ 'ph-fixed': fixed }"
    :style="{ paddingTop: pagePaddingTop, width: '100%', alignSelf: 'stretch' }"
    data-cmp="PageHeader"
  >
    <!-- 左侧：返回按钮（统一无圆圈 image 图标）+ 可选附加内容（如收藏、标题外的按钮） -->
    <view class="ph-left-group">
      <view v-if="back" class="ph-back" @click="onBack">
        <image
          :src="cdn('/app_static/images/icon_left.png?v=20261216a')"
          class="ph-back-icon"
          mode="aspectFit"
        ></image>
      </view>
      <slot name="back-after" />
    </view>

    <!-- 标题区：支持主标题 + 可选副标题 -->
    <view class="ph-title-wrap">
      <text v-if="subtitle" class="ph-sub">{{ subtitle }}</text>
      <text class="ph-title">{{ title }}</text>
    </view>

    <!-- 右侧：默认 72rpx 占位以保持标题居中；可自定义 -->
    <view class="ph-right">
      <slot name="right">
        <view style="width: 72rpx" />
      </slot>
    </view>
  </view>
</template>

<script setup>
import { ref } from "vue";
import { cdn } from "@/utils/cdn.js";

const props = defineProps({
  // 主标题
  title: { type: String, default: "" },
  // 副标题（可选，显示在标题上方）
  subtitle: { type: String, default: "" },
  // 是否显示左侧返回按钮，默认 true
  back: { type: Boolean, default: true },
  // 是否 fixed 固定在顶部（页面内容顶到屏幕顶端、需浮在内容之上时用，如账本详情）
  fixed: { type: Boolean, default: false },
});

const emit = defineEmits(["back"]);

// 顶部安全区：按状态栏/胶囊动态计算上内边距（与资产页/限额设置页一致）
// 顶栏整体相对胶囊略微上移（≈4px），避免返回键离顶部过远
function resolveTop() {
  try {
    const rect = uni.getMenuButtonBoundingClientRect();
    if (rect && rect.top > 0 && rect.height > 0) {
      // 由 -4px 改为 -2px：整体下移约 4rpx
      return `${rect.top - 2}px`;
    }
  } catch (e) {}
  const { statusBarHeight = 20 } = uni.getSystemInfoSync();
  return `${statusBarHeight + 42}px`;
}

const pagePaddingTop = ref(resolveTop());

function onBack() {
  emit("back");
}
</script>

<style scoped>
.ph {
  position: relative;
  /* 撑满父容器宽度：父级若为 align-items:center 的 flex 列，不设宽度会被内容撑窄并整体居中 */
  width: 100%;
  box-sizing: border-box;
  /* 抬到极光背景(z-index:0)之上，确保返回键与标题不被背景层遮挡 */
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 32rpx 20rpx;
}
/* fixed 模式：顶到屏幕顶端、浮在内容之上（账本详情等封面顶到顶部的页面） */
.ph.ph-fixed {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
}
.ph-left-group {
  display: flex;
  align-items: center;
}
.ph-back {
  width: 72rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
}
.ph-back-icon {
  width: 60rpx;
  height: 60rpx;
}
.ph-left {
  width: 72rpx;
  min-height: 60rpx;
  display: flex;
  align-items: center;
}
.ph-title-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 0;
}
.ph-title {
  font-size: 34rpx;
  font-weight: 700;
  color: var(--ink);
}
.ph-sub {
  font-size: 22rpx;
  color: var(--ink4);
  margin-bottom: 2rpx;
}
.ph-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-width: 72rpx;
}
</style>
