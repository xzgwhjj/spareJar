<template>
  <view class="bill-list card-in-1" style="margin: 20rpx 32rpx 0" data-cmp="BillList">
    <view
      class="glass-mid bill-glass"
      :class="{ 'bill-glass--empty': bills.length === 0 }"
    >
      <!-- 整圈彩色亮边：与结余池同款色散描边（暖橙↔蓝），SVG 贴合圆角 -->
      <view class="bill-glass-edge" />
      <!-- 固定头部（不随列表滚动）：空态时隐藏右上按钮，由空态 CTA 独占添加动作，
           避免同屏「记一笔」入口重复 -->
      <view class="bill-header">
        <text class="bill-header-title">今日账单</text>
        <view
          v-if="bills.length > 0"
          class="bill-add"
          hover-class="bill-add--hover"
          hover-stay-time="60"
          @click="addRecord"
        >
          <view class="bill-add-circle">
            <view class="bill-add-plus">
              <view class="bill-add-plus-h" />
              <view class="bill-add-plus-v" />
            </view>
          </view>
          <text class="bill-add-text">记一笔</text>
        </view>
      </view>

      <!-- 列表滚动区：仅有账单时渲染（空态不需要滚动容器）；彩边层在最外层不跟着滚 -->
      <scroll-view
        v-if="bills.length > 0"
        class="bill-scroll"
        scroll-y
        enhanced
        :show-scrollbar="false"
      >
        <view
          v-for="(bill, i) in bills"
          :key="bill.id"
          class="bill-row"
          :class="{ last: i === bills.length - 1 }"
          @click="editBill(bill)"
        >
          <view class="bill-icon-box" :style="{ background: bill.bg }">
            <text class="bill-icon">{{ bill.icon }}</text>
          </view>
          <view class="bill-info">
            <text class="bill-name">{{ bill.name }}</text>
            <text class="bill-meta">{{ bill.cat }} · {{ bill.time }}</text>
          </view>
          <image
            v-if="bill.stickerImage"
            :src="bill.stickerImage"
            mode="aspectFill"
            class="bill-sticker"
          />
          <text class="bill-amount" :class="bill.income ? 'income' : 'expense'">{{
            bill.amountText
          }}</text>
          <view
            class="bill-del"
            @click.stop="confirmDelete(bill)"
            hover-class="bill-del-hover"
          >
            <text class="bill-del-icon">🗑️</text>
          </view>
        </view>
      </scroll-view>
      <!-- 空态：独立于滚动容器，无账单时直接显示 -->
      <view v-else class="bill-empty">
        <view class="bill-empty-halo">
          <image
            :src="cdn('/app_static/images/icon_empty_bill.png')"
            class="bill-empty-icon"
            mode="aspectFit"
          ></image>
        </view>

        <text class="bill-empty-text">今天还没有账单，去记一笔吧</text>
        <view
          class="bill-empty-cta"
          hover-class="bill-empty-cta--hover"
          @click="addRecord"
        >
          <text class="bill-empty-cta-plus">＋</text>
          <text class="bill-empty-cta-text">记一笔</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from "vue";
import { useUserStore } from "@/stores/user.js";
import { formatFen } from "@/utils/money.js";
import { deleteTransaction } from "@/api/sparejar.js";
import { cdn } from "@/utils/cdn.js";

const { state, categoryMap, refreshTodayDashboard, isLoggedIn } = useUserStore();

function pad2(n) {
  return n < 10 ? `0${n}` : String(n);
}

function formatTime(ts) {
  if (!ts) return "";
  const d = new Date(String(ts).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return "";
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

const bills = computed(() => {
  const map = categoryMap.value;
  const stickers = state.stickers || [];
  return (state.dashboard.transactions || []).map((tx) => {
    const cat = tx.category_id ? map[String(tx.category_id)] : null;
    const isIncome = tx.type === "income" || tx.type === "refund";
    const name =
      typeof tx.note === "string" && tx.note.trim() ? tx.note : cat ? cat.name : "记账";
    const amountFen = typeof tx.amount === "number" ? tx.amount : 0;
    const st = tx.sticker_id ? stickers.find((s) => s._id === tx.sticker_id) : null;
    const stickerImage = (st && st.image_url) || tx.sticker_image_url || "";
    return {
      id: String(tx._id),
      icon: cat ? cat.icon : isIncome ? "💰" : "📦",
      bg: isIncome ? "#E6F7EC" : "#FFEAEA",
      name,
      cat: cat ? cat.name : isIncome ? "收入" : "支出",
      time: formatTime(tx.transaction_at),
      income: isIncome,
      stickerImage,
      amountText: (isIncome ? "+" : "-") + formatFen(Math.abs(amountFen)),
    };
  });
});

const goLogin = (redirect) =>
  uni.navigateTo({
    url:
      "/pages/login/login" +
      (redirect ? "?redirect=" + encodeURIComponent(redirect) : ""),
  });

const addRecord = () => {
  if (!isLoggedIn.value) {
    goLogin("/pages/add-record/add-record");
    return;
  }
  uni.navigateTo({ url: "/pages/add-record/add-record" });
};

const editBill = (bill) => {
  if (!isLoggedIn.value) {
    goLogin(`/pages/add-record/add-record?id=${bill.id}`);
    return;
  }
  uni.navigateTo({ url: `/pages/add-record/add-record?id=${bill.id}` });
};

const confirmDelete = (bill) => {
  uni.showModal({
    title: "删除账单",
    content: `确定删除「${bill.name} ${bill.amountText}」吗？`,
    confirmText: "删除",
    confirmColor: "#ff6b6b",
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await deleteTransaction(bill.id);
        uni.showToast({ title: "已删除", icon: "success" });
        // 串联回滚：重算当日结算（限额/虚拟资金/挑战）并刷新看板
        await refreshTodayDashboard({ force: true });
      } catch (err) {
        const msg = err && err.message ? err.message : "删除失败";
        uni.showToast({ title: msg, icon: "none" });
      }
    },
  });
};
</script>

<style scoped lang="scss">
/* 注入主题 CSS 变量，使组件内可直接使用 var(--g5) / var(--ink) 等 */
.bill-list {
  @include sj-theme-css-vars;
}

/* 账单卡液态玻璃：覆盖全局 .glass-mid 的重毛玻璃，对齐结余池同款
   近全透底 + 极轻散射（blur 2rpx）+ 细抛光棱 */
.bill-glass {
  position: relative;
  border: 0;
  /* 固定高度：有账单显示多列、空态矮一档；内部列表用 scroll-view 滚动 */
  height: 560rpx;
  box-sizing: border-box;
  padding: 28rpx 32rpx;
  display: flex;
  flex-direction: column;
  &.bill-glass--empty {
    /* 空态需容纳：卡片 padding 56 + 头部(~76) + 光晕240 + gap20 + 文字~34 + CTA ~92 + 空态 padding 80 ≈ 598rpx */
    height: 600rpx;
  }
  background-image: radial-gradient(
      circle at 8% 20%,
      rgba(255, 255, 255, 0.42),
      transparent 34%
    ),
    radial-gradient(circle at 92% 8%, rgba(116, 208, 255, 0.1), transparent 46%),
    linear-gradient(180deg, rgba(237, 247, 255, 0.14), rgba(255, 255, 255, 0) 100%);
  backdrop-filter: blur(2rpx) saturate(125%) brightness(1.02);
  -webkit-backdrop-filter: blur(2rpx) saturate(125%) brightness(1.02);
  box-shadow: inset 0 2rpx 3rpx rgba(255, 255, 255, 0.55),
    inset 3rpx 0 6rpx rgba(125, 211, 252, 0.14),
    inset -3rpx 0 6rpx rgba(186, 230, 253, 0.12),
    inset 0 10rpx 18rpx -10rpx rgba(255, 255, 255, 0.26);

  /* 整圈彩色亮边：与结余池同款 SVG 色散描边，rx 按卡片圆角 32rpx */
  .bill-glass-edge {
    position: absolute;
    inset: 0;
    z-index: 3;
    pointer-events: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 750 480' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='e' x1='0' y1='0' x2='1' y2='0'%3E%3Cstop offset='0' stop-color='%23FF965A' stop-opacity='.25'/%3E%3Cstop offset='.14' stop-color='%23FF965A' stop-opacity='.08'/%3E%3Cstop offset='.24' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.5' stop-color='%2345BEFF' stop-opacity='.5'/%3E%3Cstop offset='.76' stop-color='%23FFFFFF' stop-opacity='0'/%3E%3Cstop offset='.86' stop-color='%23FF965A' stop-opacity='.08'/%3E%3Cstop offset='1' stop-color='%23FF965A' stop-opacity='.25'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x='1' y='1' width='748' height='478' rx='32' fill='none' stroke='url(%23e)' stroke-width='2'/%3E%3C/svg%3E");
    background-size: 100% 100%;
    background-repeat: no-repeat;
  }

  /* 列表滚动区：吃掉卡片扣除头部后的剩余高度，超出向下滚 */
  .bill-scroll {
    flex: 1;
    min-height: 0;
    width: 100%;
  }
}
.bill-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 24rpx;
  flex-shrink: 0;
}
.bill-header-icon {
  font-size: 24rpx;
  color: var(--g5);
}
.bill-header-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--ink);
}
/* 「记一笔」按钮：圆形加号，按下/悬停时圆形展开铺满、文字反白（参考 Uiverse learn-more） */
.bill-add {
  position: relative;
  display: inline-block;
  margin-left: auto;
  width: 168rpx;
  height: 52rpx;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.bill-add-circle {
  position: absolute;
  left: 0;
  top: 0;
  width: 52rpx;
  height: 52rpx;
  border-radius: 999rpx;
  /* g5→g9→g10 渐变底（硬编码，不依赖 CSS 变量注入） */
  background: linear-gradient(90deg, #22a9f0, #75b8fa, #5297eb);
  overflow: hidden;
  transition: width 0.45s cubic-bezier(0.65, 0, 0.076, 1);
}
/* 加号：绝对定位 + 固定偏移（不用 flex 居中），
   否则圆圈展开时会跟着滑到中间、压到文字 */
.bill-add-plus {
  position: absolute;
  left: 14rpx; /* (52 − 24) / 2：初始时正好在圆心 */
  top: 14rpx;
  width: 24rpx;
  height: 24rpx;
  transition: transform 0.45s cubic-bezier(0.65, 0, 0.076, 1);
}
.bill-add-plus-h {
  position: absolute;
  left: 0;
  top: 10rpx;
  width: 24rpx;
  height: 4rpx;
  border-radius: 2rpx;
  background: #fff;
}
.bill-add-plus-v {
  position: absolute;
  left: 10rpx;
  top: 0;
  width: 4rpx;
  height: 24rpx;
  border-radius: 2rpx;
  background: #fff;
}
.bill-add-text {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding-left: 52rpx; /* 让开左侧圆形 */
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1;
  /* g5→g9→g10 渐变字（硬编码色值，background-clip:text） */
  background: linear-gradient(90deg, #22a9f0, #75b8fa, #5297eb);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  transition: color 0.45s cubic-bezier(0.65, 0, 0.076, 1);
}
/* 展开态：hover-class 在小程序里等同这里的 :hover */
.bill-add--hover .bill-add-circle {
  width: 100%;
}
/* 加号轻微右移（幅度小，不会碰到文字） */
.bill-add--hover .bill-add-plus {
  transform: translate(10rpx, 0);
}
.bill-add--hover .bill-add-text {
  /* 圆形展开铺满时文字反白：先撤掉渐变字背景，再设白色 */
  background: none;
  color: #fff;
}

.bill-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 20rpx 0;
  border-bottom: 2rpx solid rgba(15, 28, 20, 0.05);
}
.bill-row.last {
  border-bottom: none;
}
.bill-icon-box {
  width: 72rpx;
  height: 72rpx;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.bill-icon {
  font-size: 32rpx;
}
.bill-info {
  flex: 1;
}
.bill-sticker {
  width: 48rpx;
  height: 48rpx;
  border-radius: 12rpx;
  flex-shrink: 0;
  background: rgba(0, 0, 0, 0.04);
}
.bill-name {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--ink);
  display: block;
}
.bill-meta {
  font-size: 20rpx;
  color: var(--ink4);
  margin-top: 4rpx;
  display: block;
}
.bill-amount {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--red-soft);
}
.bill-amount.income {
  color: var(--g5);
}
.bill-amount.expense {
  color: var(--red-soft);
}

.bill-del {
  width: 64rpx;
  height: 64rpx;
  margin-left: 12rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
}
.bill-del-hover {
  background: var(--red-bg);
}
.bill-del-icon {
  font-size: 30rpx;
  opacity: 0.55;
}

.bill-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
  padding: 40rpx 0 32rpx;
}
/* 空态光晕：给插画一个柔和的舞台背景，填补空态的视觉空洞 */
.bill-empty-halo {
  width: 240rpx;
  height: 240rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(
    circle at 50% 42%,
    rgba(186, 230, 253, 0.55),
    rgba(116, 208, 255, 0.14) 60%,
    transparent 74%
  );
}
.bill-empty-icon {
  width: 184rpx;
  height: 184rpx;
}
.bill-empty-text {
  font-size: 24rpx;
  color: var(--ink4);
}
/* 空态主 CTA：与「记一笔」按钮同款蓝渐变，按下有缩放反馈 */
.bill-empty-cta {
  margin-top: 4rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 16rpx 46rpx;
  border-radius: 999rpx;
  background: linear-gradient(90deg, var(--g6), var(--g5), var(--g4));
  box-shadow: 0 10rpx 28rpx rgba(34, 169, 240, 0.32);
  transition: opacity 0.2s ease, transform 0.2s ease;
  cursor: pointer;
}
.bill-empty-cta--hover {
  opacity: 0.86;
  transform: scale(0.97);
}
.bill-empty-cta-plus {
  font-size: 24rpx;
  color: #fff;
  line-height: 1;
}
.bill-empty-cta-text {
  font-size: 26rpx;
  font-weight: 700;
  color: #fff;
  line-height: 1;
}
</style>
