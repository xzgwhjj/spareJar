<template>
  <view class="house-lottie" data-cmp="HouseLottie">
    <image
      class="house-gif"
      :src="cdn('/app_static/images/btn_recycle_sync_right_loop.gif?v=20261221')"
      mode="aspectFit"
    />
  </view>
</template>

<script setup>
import { cdn } from "@/utils/cdn.js";
</script>

<style scoped>
/* 尺寸完全由父容器决定（BudgetGaugeCard 的 .jar-anim 提供正方形边长），
   这里不要再写死 rpx，否则父组件怎么改都不会变小 */
.house-lottie {
  width: 100%;
  height: 100%;
}
.house-gif {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
