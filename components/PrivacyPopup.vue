<template>
  <view v-if="state.show" class="privacy-overlay" @click.stop>
    <view class="privacy-card">
      <!-- 顶部插画：居中叠加在卡片上边缘 -->
      <image
        class="privacy-illus"
        :src="cdn('/app_static/images/icon_privacy_protection.png')"
        mode="aspectFit"
      />
      <!-- 标题 -->
      <view class="privacy-header">
        <text class="privacy-title">用户隐私保护提示</text>
      </view>

      <!-- 说明文案 -->
      <view class="privacy-body">
        <text class="privacy-text">
          感谢您使用本应用，您使用本应用的服务之前请仔细阅读并同意
          <text class="privacy-link" @click="openContract">{{ state.contractName }}</text>
          。当您点击同意并开始使用产品服务时，即表示你已理解并同意该条款内容，该条款将对您产生法律约束力。
        </text>
        <text class="privacy-note">如您拒绝，将无法使用相应服务</text>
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
  position: absolute;
  top: -96rpx; // 露出卡片顶边约 96rpx，其余压在卡片内
  left: 50%;
  transform: translateX(-50%);
  width: 200rpx;
  height: 166rpx; // 按图 300x249 比例
  z-index: 2;
}

.privacy-card {
  position: relative; // 插画绝对定位的参照
  transform: translateY(-65rpx);
  width: 580rpx;
  max-width: 86vw;
  padding: 88rpx 40rpx 32rpx; // 顶部留白给叠加的插画（标题再上移）
  border-radius: 32rpx;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(24rpx);
  -webkit-backdrop-filter: blur(24rpx);
  border: 2rpx solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 16rpx 64rpx rgba(0, 0, 0, 0.12), 0 4rpx 16rpx rgba(105, 190, 254, 0.12);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.privacy-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 36rpx; // 标题上移后，拉开标题与正文距离（正文下移）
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
  line-height: 1.8;
  text-align: justify; // 两端对齐：每行左右边缘齐整，避免居中造成的锯齿
  text-align-last: left; // 末行左对齐（末行不拉伸，避免最后一行被拉开）
  display: block;
}

.privacy-note {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: var(--ink4);
  text-align: left;
  line-height: 1.6;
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
  background: var(--g0);
  border: 2rpx solid var(--g1);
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
  box-shadow: 0 8rpx 28rpx rgba(105, 190, 254, 0.32);
}

/* 覆盖 uni-app button 默认样式 */
.privacy-btn.agree::after {
  border: none;
}
</style>
