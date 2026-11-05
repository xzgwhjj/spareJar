<template>
  <view v-if="state.show" class="privacy-overlay" @click.stop>
    <!-- 插画（CDN 占位：小狗双手扶卡牌向下看；待替换正式插画） -->
    <image
      class="privacy-illus"
      :src="cdn('/app_static/images/icon_privacy.png')"
      mode="aspectFit"
    />
    <view class="privacy-card">
      <!-- 标题 -->
      <view class="privacy-header">
        <text class="privacy-title">用户隐私保护提示</text>
      </view>

      <!-- 说明文案 -->
      <view class="privacy-body">
        <text class="privacy-text">
          感谢您使用本应用，您使用本应用的服务之前请仔细阅读并同意
          <text class="privacy-link" @click="openContract">{{ state.contractName }}</text>
          。当您点击同意并开始使用产品服务时，即表示你已理解并同意该条款内容，该条款将对您产生法律约束力。如您拒绝，将无法使用相应服务。
        </text>
      </view>

      <!-- 按钮区 -->
      <view class="privacy-actions">
        <view class="privacy-btn cancel" @click="disagreePrivacy">
          <text class="privacy-cancel-text">暂不同意</text>
        </view>
        <button
          id="privacy-agree-btn"
          class="privacy-btn agree"
          open-type="agreePrivacyAuthorization"
          @agreeprivacyauthorization="agreePrivacy"
        >
          同意并继续
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { usePrivacy } from "@/stores/privacy.js";
import { cdn } from "@/utils/cdn.js";
const { state, agreePrivacy, disagreePrivacy } = usePrivacy();

// 点击协议名称 → 拉起微信隐私协议页面（仅小程序端有效，H5 无此能力）
function openContract() {
  // #ifdef MP-WEIXIN
  if (typeof wx !== "undefined" && wx.openPrivacyContract) {
    wx.openPrivacyContract({
      fail: (err) => {
        console.error("[privacy] openPrivacyContract fail:", err);
      },
    });
  }
  // #endif
}
</script>

<style scoped lang="scss">
@mixin flex-center($dir: row) {
  display: flex;
  flex-direction: $dir;
  align-items: center;
  justify-content: center;
}

.privacy-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(0, 0, 0, 0.42);
  backdrop-filter: blur(8rpx);
  -webkit-backdrop-filter: blur(8rpx);
  @include flex-center(column);
}

.privacy-illus {
  width: 240rpx;
  height: 240rpx;
  margin-bottom: 20rpx;
}

.privacy-card {
  transform: translateY(-65rpx);
  width: 630rpx;
  max-width: 90vw;
  padding: 48rpx 40rpx 36rpx;
  border-radius: 32rpx;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(24rpx);
  -webkit-backdrop-filter: blur(24rpx);
  border: 2rpx solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 16rpx 64rpx rgba(0, 0, 0, 0.12), 0 4rpx 16rpx rgba(var(--brand-rgb), 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.privacy-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 28rpx;
}

.privacy-icon {
  font-size: 36rpx;
}

.privacy-title {
  font-size: 32rpx;
  font-weight: 800;
  color: var(--ink);
}

.privacy-body {
  width: 100%;
  margin-bottom: 36rpx;
}

.privacy-text {
  font-size: 26rpx;
  color: var(--ink3);
  line-height: 1.7;
  text-align: center;
  display: block;
}

.privacy-link {
  color: var(--g5);
  font-weight: 600;
  text-decoration: underline;
}

.privacy-actions {
  width: 100%;
  display: flex;
  gap: 20rpx;
}

.privacy-btn {
  flex: 1;
  height: 88rpx;
  border-radius: 44rpx;
  @include flex-center;
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1;
}

.privacy-btn.cancel {
  background: rgba(var(--g2-rgb), 0.35);
  border: 2rpx solid rgba(var(--g2-rgb), 0.45);
  --g2-rgb: 194, 242, 200;
}

.privacy-cancel-text {
  color: var(--ink3);
  font-size: 26rpx;
  font-weight: 600;
}

.privacy-btn.agree {
  /* stylelint-disable-next-line */
  background: linear-gradient(135deg, var(--g4), var(--g5)) !important;
  color: #fff;
  border: none !important;
  box-shadow: 0 8rpx 28rpx rgba(var(--brand-rgb), 0.28);
}

/* 覆盖 uni-app button 默认样式 */
.privacy-btn.agree::after {
  border: none;
}
</style>
