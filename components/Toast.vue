<template>
  <view class="toast-layer" :class="{ 'is-show': visible }">
    <view class="toast" :class="`toast--${type}`">
      <image v-if="iconSrc" class="toast-ico" :src="iconSrc" mode="aspectFit" />
      <view v-else-if="type === 'loading'" class="toast-ico toast-ico--spin" />
      <text class="toast-text">{{ text }}</text>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { consumeLastToast } from '@/utils/toast.js'
import { cdn } from '@/utils/cdn.js'

const visible = ref(false)
const text = ref('')
const type = ref('none')
let timer = null

// 普通/成功/失败 用 CDN 图标；加载中无图，保留 CSS 旋转环
const iconSrc = computed(() => {
  const map = {
    none: cdn('/app_static/images/icon_normal.png'),
    success: cdn('/app_static/images/icon_success.png'),
    fail: cdn('/app_static/images/icon_fail.png'),
  }
  return map[type.value] || ''
})

function show(opts) {
  const o = typeof opts === 'string' ? { title: opts } : opts || {}
  text.value = o.title || ''
  const icon = o.icon || 'none'
  type.value =
    icon === 'success' ? 'success' :
    icon === 'fail' || icon === 'error' ? 'fail' :
    icon === 'loading' ? 'loading' : 'none'
  visible.value = true
  if (timer) clearTimeout(timer)
  const duration = o.duration || (type.value === 'loading' ? 0 : 2000)
  if (duration > 0) {
    timer = setTimeout(() => { visible.value = false }, duration)
  }
}
function hide() {
  visible.value = false
  if (timer) clearTimeout(timer)
}

onMounted(() => {
  uni.$on('app:toast', show)
  uni.$on('app:toast-hide', hide)
  // 兜底：若在 Toast 挂载前已有一次 showToast（如启动早期），补放一次
  const last = consumeLastToast()
  if (last) show(last)
})
onUnmounted(() => {
  uni.$off('app:toast', show)
  uni.$off('app:toast-hide', hide)
})
</script>

<style scoped lang="scss">
.toast-layer {
  @include sj-theme-css-vars;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 100%;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s ease;
}
.toast-layer.is-show {
  opacity: 1;
}

.toast {
  max-width: 72vw;
  min-width: 180rpx;
  padding: 64rpx 44rpx 36rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.2);
  border: 1rpx solid rgba(255, 255, 255, 0.5);
  box-shadow: 0 12rpx 36rpx rgba(0, 0, 0, 0.12);
  -webkit-backdrop-filter: blur(20rpx);
  backdrop-filter: blur(20rpx);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
}

.toast-text {
  color: #1f2d27;
  font-size: 28rpx;
  line-height: 1.5;
  text-align: center;
  letter-spacing: 0.5rpx;
  font-weight: 500;
}

.toast-ico {
  position: absolute;
  top: 0;
  left: 50%;
  margin-left: -44rpx;
  margin-top: -44rpx;
  width: 88rpx;
  height: 88rpx;
}

/* 加载中：旋转环 */
.toast-ico--spin {
  border-radius: 50%;
  border: 7rpx solid rgba(37, 204, 93, 0.22);
  border-top-color: var(--g5, #25cc5d);
  animation: toast-spin 0.8s linear infinite;
}

@keyframes toast-spin {
  to { transform: rotate(360deg); }
}
</style>
