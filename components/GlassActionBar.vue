<template>
  <view v-if="show" class="gab-bar">
    <!-- 顶部提示文字（可选）：如 limit-setting 的放宽次数提示 -->
    <view v-if="hint" class="gab-hint">
      <text>{{ hint }}</text>
    </view>
    <!-- 按钮上方额外内容 -->
    <slot />
    <!-- 主按钮 -->
    <view
      class="gab-btn"
      :class="{ loading: loading, disabled: disabled }"
      @tap="onTap"
    >
      <text>{{ text }}</text>
    </view>
    <!-- 次按钮行（如恢复/取消）：由组件自己渲染，确保 scoped 样式生效 -->
    <view v-if="actions.length" class="gab-actions">
      <view
        v-for="(a, i) in actions"
        :key="i"
        class="gab-secondary"
        :class="{ 'gab-secondary--danger': a.danger }"
        @tap="onAction(a, i)"
      >
        <text>{{ a.text }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
// 底部悬浮液态玻璃操作栏（可复用）：absolute 覆盖在滚动内容之上，玻璃能映出下层内容。
// 结构：提示文字(hint) → 默认插槽 → 主按钮(text/loading/disabled) → 次按钮行(actions)。
// 用法：
//   <GlassActionBar :text="..." :hint="..." :loading="..." :disabled="..."
//                   :actions="[{text:'恢复',danger:false},{text:'取消',danger:true}]"
//                   @tap="..." @action="(item, index) => ..." />
// actions 每项：{ text: 按钮文字, danger?: 是否红色 }；点击次按钮触发 @action(item, index)。
const props = defineProps({
  show: { type: Boolean, default: true },
  text: { type: String, default: "确认" },
  hint: { type: String, default: "" },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  actions: { type: Array, default: () => [] },
});
const emit = defineEmits(["tap", "action"]);
const onTap = () => {
  if (props.disabled || props.loading) return;
  emit("tap");
};
const onAction = (item, index) => emit("action", item, index);
</script>

<style scoped lang="scss">
.gab-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10;
  padding: 24rpx 32rpx calc(24rpx + env(safe-area-inset-bottom));
  // 半透明浅蓝白底：透出下层内容
  background: linear-gradient(
    180deg,
    rgba(240, 249, 255, 0.32),
    rgba(255, 255, 255, 0.38)
  );
  -webkit-backdrop-filter: blur(4rpx) saturate(175%);
  backdrop-filter: blur(4rpx) saturate(175%);
  border-top: 1rpx solid rgba(255, 255, 255, 0.8);
  border-radius: 32rpx 32rpx 0 0;
  box-shadow: 0 -12rpx 48rpx rgba(124, 203, 255, 0.18);
  // 顶部玻璃折射高光条
  &::before {
    content: "";
    position: absolute;
    left: 32rpx;
    right: 32rpx;
    top: 0;
    height: 1rpx;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(124, 203, 255, 0.7) 30%,
      rgba(255, 255, 255, 0.9) 50%,
      rgba(124, 203, 255, 0.7) 70%,
      transparent
    );
  }
}

/* 顶部提示文字（与 limit-setting 的 .quota-hint 一致） */
.gab-hint {
  font-size: 22rpx;
  color: var(--ink4);
  text-align: center;
  margin-bottom: 18rpx;
}

/* 主按钮：与 limit-setting 的 .save-btn 完全一致 */
.gab-btn {
  position: relative;
  width: 100%;
  padding: 28rpx;
  border-radius: 32rpx;
  overflow: hidden;
  border: 4rpx solid rgba(255, 255, 255, 0.9);
  background: linear-gradient(
    135deg,
    rgba(159, 219, 253, 0.52),
    rgba(105, 190, 254, 0.78),
    rgba(67, 174, 246, 0.88)
  );
  -webkit-backdrop-filter: blur(16rpx) saturate(160%);
  backdrop-filter: blur(16rpx) saturate(160%);
  text-align: center;
  color: #fff;
  font-size: 28rpx;
  font-weight: 800;
  cursor: pointer;
  &::before {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 52%;
    background: linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.3),
      rgba(255, 255, 255, 0)
    );
    pointer-events: none;
  }
  text {
    position: relative;
    z-index: 1;
  }
}
.gab-btn.loading {
  opacity: 0.65;
}
.gab-btn.disabled {
  opacity: 0.45;
  filter: grayscale(0.6);
  pointer-events: none;
}

/* 次按钮行（与 limit-setting 的 .dual-btn 一致） */
.gab-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 20rpx;
}
/* 次按钮（与 limit-setting 的 .reset-btn / .cancel-btn 一致） */
.gab-secondary {
  flex: 1;
  padding: 24rpx;
  border-radius: 28rpx;
  text-align: center;
  color: var(--ink4);
  font-size: 24rpx;
  font-weight: 600;
  cursor: pointer;
}
.gab-secondary--danger {
  color: var(--r6);
}
</style>
