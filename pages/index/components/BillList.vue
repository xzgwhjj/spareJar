<template>
  <view class="bill-list card-in-1" style="margin: 20rpx 32rpx 0" data-cmp="BillList">
    <view class="glass-mid" style="padding: 28rpx 32rpx">
      <view class="bill-header">
        <text class="bill-header-title">今日账单</text>
        <view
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
      <view v-if="bills.length === 0" class="bill-empty">
        <image
          :src="cdn('/app_static/images/icon_no_record.png')"
          class="bill-empty-icon"
          mode="aspectFit"
        ></image>

        <text class="bill-empty-text">今天还没有账单，去记一笔吧</text>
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
.bill-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 24rpx;
}
.bill-header-icon {
  font-size: 24rpx;
  color: var(--g5);
}
.bill-header-title {
  font-size: 26rpx;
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
  background: var(--g5);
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
  color: var(--g5);
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1;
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
  padding: 56rpx 0 36rpx;
}
.bill-empty-icon {
  width: 200rpx;
  height: 200rpx;
}
.bill-empty-text {
  font-size: 24rpx;
  color: var(--ink4);
}
</style>
