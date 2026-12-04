<template>
  <view
    class="topbar"
    :class="{ 'is-scrolled': scrolled }"
    :style="topbarStyle"
    data-cmp="TopBar"
  >
    <view class="topbar-left">
      <view class="topbar-greeting">
        <text class="greeting-text">第{{ currentStreak }}天</text>
        <view class="avatar-btn" :class="{ guest: isGuest }" @tap="onAvatarClick">
          <image
            :src="avatarUrl"
            class="avatar-icon"
            mode="aspectFit"
            @error="onAvatarError"
          ></image>
        </view>
      </view>
      <view class="topbar-date">
        <view class="date-bar" />
        <text class="date-text">{{ dateText }}</text>
        <text class="weekday-text">{{ weekdayText }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { useUserStore } from "@/stores/user.js";
import { cdn, createCloudImageResolver } from "@/utils/cdn.js";
import { onMounted, ref, computed, watch, nextTick, getCurrentInstance } from "vue";
import { todayDateKey, parseDateKey } from "@/utils/date.js";

const emit = defineEmits(["refresh", "height-change"]);
defineProps({
  // 页面已滚动：仅此时浮出玻璃下沿的色散亮边，静止时保持干净不分层
  scrolled: { type: Boolean, default: false },
});

const { state, isLoggedIn, isGuest, currentStreak } = useUserStore();

// 头像：直接读数据库 users.avatar_url；空值 / cloud:// 未解析 / 加载失败均固定回退这张
const DEFAULT_AVATAR = cdn("/app_static/images/icon_goal_flat.png");
const cloud = createCloudImageResolver();
const avatarFailed = ref(false);

const avatarUrl = computed(() => {
  if (avatarFailed.value) return DEFAULT_AVATAR;
  const raw = state.user && state.user.avatar_url;
  if (!raw) return DEFAULT_AVATAR;
  const src = String(raw);
  // 新用户注册时写入的是完整 CDN URL；用户自行上传后为 cloud:// fileID
  const url = src.startsWith("/") ? cdn(src) : cloud.display(src);
  return url || DEFAULT_AVATAR;
});

watch(
  () => state.user && state.user.avatar_url,
  (raw) => {
    avatarFailed.value = false;
    if (raw && String(raw).startsWith("cloud://")) cloud.resolve([raw]);
  },
  { immediate: true }
);

function onAvatarError() {
  avatarFailed.value = true;
}

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const dateText = computed(() => {
  const d = parseDateKey(todayDateKey());
  return `${d.getMonth() + 1}月${d.getDate()}日`;
});
const weekdayText = computed(() => {
  const d = parseDateKey(todayDateKey());
  return WEEKDAYS[d.getDay()];
});

// 不锁死 height：内部有两行内容（天数/头像、日期/星期），
// 固定高度会让第二行溢出到盒子外，导致背景只盖住第一行。
// 改为 padding-bottom 撑开，让整块液态玻璃包住全部内容。
function resolveTopStyle() {
  let statusBar = 20;
  let navBarH = 44;
  let capsuleH = 32;
  try {
    const sys = uni.getSystemInfoSync();
    statusBar = sys.statusBarHeight || statusBar;
    const menuButton = uni.getMenuButtonBoundingClientRect();
    if (menuButton && menuButton.height > 0) {
      navBarH = (menuButton.top - statusBar) * 2 + menuButton.height;
      capsuleH = menuButton.height;
    }
  } catch (_) {}
  const topGap = Math.max(0, (navBarH - capsuleH) / 2);
  return {
    paddingTop: `${statusBar + topGap}px`,
    // 玻璃下沿只留很窄的缓冲：过大就会与首屏内容拉开一段空白
    paddingBottom: `4px`,
  };
}

const topbarStyle = ref(resolveTopStyle());
const instance = getCurrentInstance();

onMounted(() => {
  topbarStyle.value = resolveTopStyle();
  // 测量顶栏真实高度（px）交给首页，用于精确计算内容区 padding-top
  nextTick(() => {
    const q = uni.createSelectorQuery().in(instance);
    q.select(".topbar")
      .boundingClientRect((rect) => {
        if (rect && rect.height) emit("height-change", rect.height);
      })
      .exec();
  });
});

function onAvatarClick() {
  if (isLoggedIn.value) {
    uni.navigateTo({ url: "/pages/profile/profile" });
  } else {
    uni.navigateTo({ url: "/pages/login/login" });
  }
}
</script>

<style scoped>
.topbar {
  position: relative;
  z-index: 10;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 0 var(--nav-padding, 36rpx);
  /* 主体不设任何背景 / 滤镜：玻璃全交给 ::before 独立层。
     若直接画在元素上，backdrop-filter 与亮边会在元素矩形底界突变，
     白底上就显成一道「分层」横线 */
}

/* 液态玻璃层：近全透底 + 极低散射（tabbar 同款），
   底部用 mask 柔和渐隐到全透，让滤镜边界、背景、抛光棱一起融化进内容，
   静止和滑动都不留下沿硬线；文字在 .topbar-left 独立层，不受 mask 影响 */
.topbar::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background-color: transparent;
  background-image: radial-gradient(
      circle at 8% 20%,
      rgba(255, 255, 255, 0.42),
      transparent 34%
    ),
    radial-gradient(circle at 92% 8%, rgba(116, 208, 255, 0.18), transparent 46%),
    linear-gradient(180deg, rgba(237, 247, 255, 0.14), rgba(255, 255, 255, 0) 100%);
  backdrop-filter: blur(2rpx) saturate(170%) contrast(1.06) brightness(1.02);
  -webkit-backdrop-filter: blur(2rpx) saturate(170%) contrast(1.06) brightness(1.02);
  /* 只留顶/左/右抛光棱，不放整圈亮边（整圈会在底边成线） */
  box-shadow: inset 0 2rpx 3rpx rgba(255, 255, 255, 0.55),
    inset 3rpx 0 6rpx rgba(125, 211, 252, 0.14),
    inset -3rpx 0 6rpx rgba(186, 230, 253, 0.12),
    inset 0 10rpx 18rpx -10rpx rgba(255, 255, 255, 0.26);
  /* 底部 32% 渐隐：玻璃下沿无可见边界 */
  -webkit-mask-image: linear-gradient(
    180deg,
    #000 0%,
    #000 68%,
    rgba(0, 0, 0, 0) 100%
  );
  mask-image: linear-gradient(180deg, #000 0%, #000 68%, rgba(0, 0, 0, 0) 100%);
}

/* 玻璃下沿色散亮边：静止时隐藏（避免白底上出现分层线），
   页面开始滚动、有内容经过时才柔和淡入，作为液态玻璃的折射高光 */
.topbar::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2rpx;
  z-index: 1;
  pointer-events: none;
  background: linear-gradient(
    105deg,
    rgba(255, 150, 90, 0.35),
    rgba(255, 255, 255, 0) 26%,
    rgba(90, 180, 255, 0.4) 50%,
    rgba(255, 255, 255, 0) 74%,
    rgba(255, 150, 90, 0.35)
  );
  opacity: 0;
  transition: opacity 0.25s ease;
}
.topbar.is-scrolled::after {
  opacity: 1;
}

.topbar-left {
  position: relative;
  z-index: 1;
  min-width: 0;
}

.topbar-greeting {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-bottom: 4rpx;
}

.greeting-icon {
  width: 26rpx;
  height: 26rpx;
}

.greeting-text {
  font-size: 24rpx;
  color: var(--ink3);
  font-weight: 500;
}

.topbar-date {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.date-bar {
  width: 6rpx;
  height: 32rpx;
  border-radius: 6rpx;
  background: linear-gradient(180deg, var(--g2-1), var(--g3), var(--g4));
  flex-shrink: 0;
}

.date-text {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--ink);
}

.weekday-text {
  font-size: 24rpx;
  color: var(--ink4);
  font-weight: 400;
}

.refresh-btn {
  width: 60rpx;
  height: 60rpx;
}

.refresh-icon {
  font-size: 28rpx;
  color: var(--g5);
}

.avatar-btn {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  overflow: hidden;
  border: 3rpx solid rgba(34, 169, 240, 0.4);
  /* background: linear-gradient(135deg, var(--g3), var(--g4)); */
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 20rpx rgba(34, 169, 240, 0.2);
}

.avatar-icon {
  width: 35rpx;
  height: 35rpx;
}

.avatar-btn.guest {
  /* background: rgba(255, 255, 255, 0.92); */
  border-color: rgba(155, 184, 168, 0.5);
  box-shadow: none;
}

.avatar-btn.guest .avatar-icon {
  color: var(--ink4);
}
</style>
