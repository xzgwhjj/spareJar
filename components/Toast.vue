<template>
  <view class="gtoast-layer">
    <!-- loading 遮罩：对齐原生 showLoading 的 mask 行为，防加载期间重复操作 -->
    <view v-if="hasLoading" class="gtoast-mask" />

    <!-- 展开态全屏遮罩：点任意空白处收起堆叠（卡片 z-index 更高，点卡片/横滑仍走各自逻辑） -->
    <view v-if="open" class="gtoast-backdrop" @tap="collapseStack" />

    <view class="gtoast-stack" :class="{ 'is-open': open }">
      <view
        v-for="t in items"
        :key="t.id"
        class="gtoast"
        :class="['gtoast--' + t.type, { 'is-drag': t.drag, 'is-back': !open && t.idx > 0, 'is-pressed': pressed === t.id }]"
        :style="cardStyle(t)"
        @touchstart="onTouchStart($event, t)"
        @touchmove="onTouchMove($event, t)"
        @touchend="onTouchEnd($event, t)"
        @touchcancel="onTouchCancel($event, t)"
        @tap="onTap(t)"
      >
        <view class="gtoast-ic" :class="{ 'is-hidden': !open && t.idx > 0 }">
          <view v-if="t.type === 'loading'" class="gtoast-spin" />
          <view v-else class="gtoast-svg" :class="'gtoast-svg--' + t.type" />
        </view>
        <view class="gtoast-tx" :class="{ 'is-hidden': !open && t.idx > 0 }">
          <text class="gtoast-title">{{ t.title }}</text>
          <text v-if="t.sub" class="gtoast-sub">{{ t.sub }}</text>
        </view>
        <view
          v-if="t.duration > 0"
          class="gtoast-bar"
          :class="{ 'is-hidden': !open && t.idx > 0 }"
          :style="{ transform: 'scaleX(' + (t.left != null ? t.left : 1) + ')' }"
        />
      </view>
      <!-- 多条提示角标：独立于卡片、固定在堆叠最上方（z-index 高于所有卡片），
           不会被后面卡片遮挡；点按角标同样可展开 -->
      <view
        v-if="!open && stackCount > 1"
        class="gtoast-count"
        :style="countStyle"
        @tap="expandStack"
      >
        <text>{{ stackCount }} 条 · 点按展开</text>
      </view>
    </view>
  </view>
</template>

<script setup>
// 液态玻璃堆叠通知（参考 Lucian UX/UI #070 的底部堆叠形态，改为项目「白 + 天蓝 + 液态玻璃」风格）。
// 交互：弹簧入场 / 顶部卡片横向滑动关闭 / 多条时点按展开堆叠 / 底部进度条倒计时。
// 数据源：utils/toast.js 覆盖了 uni.showToast / uni.showLoading（含 wx.*），通过事件路由到这里。
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import { consumeLastToast } from '@/utils/toast.js'

const items = ref([])
const open = ref(false)
let seq = 0

// 布局常量（px）：卡片固定高 136rpx；收起时层叠步进 28rpx；展开间距 16rpx
const PX = {
  h: uni.upx2px(136),
  step: uni.upx2px(28),
  gap: uni.upx2px(16),
}
const MAX = 6 // 堆叠上限：超过把最旧的挤掉；6 条展开仍不超出普通手机屏

const hasLoading = computed(() => items.value.some((t) => t.type === 'loading' && !t.leaving))
// 当前存活的 toast 条数（用于多条提示角标）
const stackCount = computed(() => items.value.filter((t) => !t.leaving).length)
// 角标动态定位：收起态最多可见 4 张（i>3 透明），最顶是旧卡(idx=可见数-1)。
// 顶边 = 卡高136 + (可见数-1)×28rpx，角标底边压进 10rpx 形成叠层
const countStyle = computed(() => {
  const visible = Math.min(stackCount.value, 4)
  const cardTopPx = 136 + (visible - 1) * 28
  return { bottom: `${cardTopPx - 10}rpx` }
})

function layout() {
  items.value
    .filter((t) => !t.leaving)
    .forEach((t, i) => {
      t.idx = i
      // i=0 是最新（push 用 unshift）。最新在屏幕底部（up=0）、最大、zIndex 最高(50)，
      // 越旧的往上排（up 递增）、越小，只露顶部一截——正金字塔，新卡压在最上层
      if (open.value) {
        t.up = i * (PX.h + PX.gap)
        t.s = 1
        t.o = i < MAX ? 1 : 0
      } else {
        t.up = i * PX.step
        t.s = +(1 - i * 0.06).toFixed(2)
        t.o = i > 3 ? 0 : 1 // 收起态露 4 张，第 5 张起透明
      }
    })
}

function cardStyle(t) {
  if (t.leaving) {
    // 离场卡片 z-index 强制压到所有活卡之下（活卡最低 50-MAX），
    // 否则离场卡 idx 停在旧值可能 = 新卡 idx，DOM 顺序让它盖住刚进来的新卡，
    // 表现为「新 toast 有时不在底部最上层」
    const zLeave = { zIndex: 1 }
    if (t.sideDir) {
      return { transform: `translate(${t.sideDir * 420}px, ${-t.up}px) rotate(${t.sideDir * 8}deg)`, opacity: 0, ...zLeave }
    }
    return { transform: `translate(${t.dx || 0}px, ${-t.up + 20}px) scale(0.94)`, opacity: 0, ...zLeave }
  }
  // z-index 由 id 决定（id 递增=越新），不依赖 idx —— idx 由 layout 重排，
  // 快速连点时若新卡 idx 尚未重排到 0，旧卡可能 z 更高压住新卡。用 1000+id 保证新卡永远最上。
  // 卡片在 stack 的层叠上下文内，不影响展开遮罩(10)与 stack(20) 的外部层级关系
  const z = { zIndex: 1000 + t.id }
  return {
    transform: `translate(${t.dx || 0}px, ${-t.up || 0}px) scale(${t.s})`,
    opacity: t.dragO != null ? t.dragO : t.o,
    ...z,
  }
}

function push(o) {
  // 注意：item 必须用 reactive() 创建。后续所有状态变更（idx/up/leaving/dx…）都改在这一个引用上，
  // 若用普通对象再塞进 ref 数组，Vue3 感知不到这些变更，渲染会停在旧状态
  // （表现为先出现空玻璃卡、要点好几次才出现正确内容）。
  const t = reactive({
    id: ++seq,
    type: o.type,
    title: o.title || '',
    sub: o.sub || '',
    duration: o.duration || 0,
    left: 1, leftMs: o.duration || 0, lastTick: 0,
    idx: 0, up: 0, s: 1, o: 1,
    leaving: false, sideDir: 0,
    dx: 0, dragO: null, drag: false,
  })
  items.value.unshift(t)
  const live = items.value.filter((x) => !x.leaving)
  if (live.length > MAX) dismiss(live[live.length - 1])
  // 若展开态只剩一条（新 toast 进来时旧的已计时消失），自动收起，避免孤立单卡停留在展开态
  if (open.value && items.value.filter((x) => !x.leaving).length <= 1) open.value = false
  layout()
  // 入场动画交给 CSS（gtoast-in，插入时自动播放），无需定时器切换状态
  // 倒计时由全局 loopTime() 统一驱动（可暂停），此处不设 setTimeout
}

function dismiss(t, dir = 0) {
  if (!t || t.leaving) return
  t.leaving = true
  t.sideDir = dir
  t.drag = false
  t.dragO = null
  layout()
  setTimeout(() => {
    const i = items.value.indexOf(t)
    if (i > -1) items.value.splice(i, 1)
    // 剩 0 或 1 条时收起：空列表重置状态；展开态删到只剩一条也自动收拢（孤立单卡不需要展开态）
    const live = items.value.filter((x) => !x.leaving)
    if (live.length <= 1 && open.value) {
      open.value = false
      layout()
    }
  }, dir ? 500 : 420)
}

// ---- 倒计时（对齐参考行为：展开时全部暂停；收起时只有顶部卡片计时）----
let timeTicker = null
function loopTime() {
  // 页面被切走（仍在导航栈但不可见）时冻结计时，返回后从剩余时间继续
  if (!isTopPage()) return
  const now = Date.now()
  items.value.forEach((t) => {
    if (t.leaving || !t.duration) return
    if (!t.lastTick) t.lastTick = now
    const paused = open.value || t.idx > 0
    if (paused) {
      t.lastTick = now
      return
    }
    const dt = now - t.lastTick
    t.lastTick = now
    t.leftMs = Math.max(0, t.leftMs - dt)
    t.left = +(t.leftMs / t.duration).toFixed(3)
    if (t.leftMs <= 0) dismiss(t)
  })
}

// ---- 页面归属：只有栈顶页面的 Toast 实例才响应事件 ----
// uni-app 跳页后旧页面不销毁（onUnmounted 不触发），其 <Toast /> 仍挂着 uni.$on 监听；
// 若不做隔离，切页时发的 toast 会在新旧两个页面各渲染一份，旧页面那份成为返回后冒出来的"僵尸卡"。
let pageRoute = ''
function isTopPage() {
  try {
    const pages = getCurrentPages()
    // 页面栈为空 / 组件尚未记录到所属路由（启动早期 onMounted 时拿不到）时一律放行，
    // 避免 pageRoute 为空导致所有 toast 被 isTopPage() 拦掉（表现为「整个 toast 都不弹」）
    if (!pages.length || !pageRoute) return true
    return pages[pages.length - 1].route === pageRoute
  } catch (e) {
    return true
  }
}

// ---- 对外事件 ----
function show(opts) {
  if (!isTopPage()) return
  const o = typeof opts === 'string' ? { title: opts } : opts || {}
  const icon = o.icon || 'none'
  const type =
    icon === 'success' ? 'success' :
    icon === 'fail' || icon === 'error' || icon === 'exception' ? 'fail' :
    icon === 'loading' ? 'loading' : 'info'
  const duration = type === 'loading' ? 0 : (o.duration > 0 ? o.duration : (type === 'fail' ? 2800 : 2000))
  push({ title: o.title, sub: o.sub || o.subtitle || '', type, duration })
}
function hide() {
  if (!isTopPage()) return
  items.value.filter((t) => !t.leaving && t.type !== 'loading').forEach((t) => dismiss(t))
}
function showLoading(opts) {
  if (!isTopPage()) return
  const o = typeof opts === 'string' ? { title: opts } : opts || {}
  push({ title: o.title || '加载中…', sub: o.sub || '', type: 'loading', duration: 0 })
}
function hideLoading() {
  if (!isTopPage()) return
  items.value.filter((t) => !t.leaving && t.type === 'loading').forEach((t) => dismiss(t))
}

// ---- 手势：顶部卡片横滑关闭 / 点按展开或折叠堆叠 ----
let touch = null
let suppressTapUntil = 0 // 仅在「真正横滑关闭」后短暂吞 tap，避免滑完松手误触发折叠/展开
let moved = false        // 本次触摸是否发生了有效拖动（区分轻点与滑动）
const pressed = ref(null) // 点按视觉反馈（移动端 touchstart→touchend 之间高亮）

function onTouchStart(e, t) {
  pressed.value = t.id
  moved = false
  // 收起态只有顶部卡片可横滑；展开态每张卡都可横滑删除某一条。
  // 其余卡片的点按由 tap 独立处理（展开/折叠），不在这里拦截。
  if (!open.value && t.idx !== 0) return
  touch = { t, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, dy: 0, locked: null }
}
function onTouchMove(e, t) {
  if (!touch || touch.t !== t) return
  const dx = e.touches[0].clientX - touch.x
  const dy = e.touches[0].clientY - touch.y
  // 始终记录横向位移：即使先判为纵滑，松手时仍按最终 dx 决定能否横滑删除。
  // 修复「往左滑带点纵向偏移就被误判纵滑、始终删不掉」的问题
  touch.dx = dx
  touch.dy = dy
  if (!touch.locked) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
    // 横向优先：横向位移 ≥ 纵向的 0.8 倍就算横滑（左右对称，降低斜向触发门槛）
    touch.locked = Math.abs(dx) >= Math.abs(dy) * 0.8 ? 'x' : 'y'
    if (touch.locked === 'x') {
      moved = true
      t.drag = true
    }
  }
  if (touch.locked === 'x') {
    t.dx = dx
    t.dragO = Math.max(0.3, 1 - Math.abs(dx) / 260)
  }
}
function onTouchEnd(e, t) {
  pressed.value = null
  if (!touch || touch.t !== t) return
  const dx = touch.dx
  touch = null
  t.dragO = null
  if (Math.abs(dx) > 90) {
    // 真正横滑删除（左/右对称）：吞掉紧随其后的 tap，避免删完又触发整叠折叠
    suppressTapUntil = Date.now() + 400
    t.dx = dx
    dismiss(t, dx > 0 ? 1 : -1)
  } else {
    t.dx = 0
    // 未达删除阈值：恢复原位，不设抑制让 tap 正常折叠
    t.drag = false
    layout()
  }
}
function onTouchCancel(e, t) {
  pressed.value = null
  if (touch && touch.t === t) {
    touch = null
    t.drag = false
    t.dragO = null
    t.dx = 0
    layout()
  }
}
function expandStack() {
  if (open.value) return
  if (Date.now() < suppressTapUntil) return
  open.value = true
  layout()
}
function collapseStack() {
  if (!open.value) return
  if (Date.now() < suppressTapUntil) return
  open.value = false
  layout()
}
function onTap(t) {
  if (t.leaving) return
  // 横滑删除后 400ms 内的 tap 是 touchend 派发的误触，吞掉（避免删一条却折叠整叠）
  if (Date.now() < suppressTapUntil) return
  if (open.value) {
    // 展开态：纯点按任意卡片 = 收拢堆叠；横滑已走 dismiss 分支不会到这里
    collapseStack()
    return
  }
  const live = items.value.filter((x) => !x.leaving)
  if (live.length > 1) {
    // 收起态多条：点任意可见卡片（含堆叠露出的）都展开
    expandStack()
  } else {
    // 收起态单条：关闭该卡片
    dismiss(t)
  }
}

onMounted(() => {
  // 记录本实例所属页面，用于栈顶判定（见 isTopPage 注释）
  try {
    const pages = getCurrentPages()
    pageRoute = pages.length ? pages[pages.length - 1].route : ''
  } catch (e) {}
  uni.$on('app:toast', show)
  uni.$on('app:toast-hide', hide)
  uni.$on('app:loading', showLoading)
  uni.$on('app:loading-hide', hideLoading)
  // 倒计时心跳：驱动进度条与自动消失（展开时暂停）
  timeTicker = setInterval(loopTime, 100)
  // 兜底：若在 Toast 挂载前已有一次 showToast（如启动早期），补放一次
  const last = consumeLastToast()
  if (last) show(last)
})
onUnmounted(() => {
  uni.$off('app:toast', show)
  uni.$off('app:toast-hide', hide)
  uni.$off('app:loading', showLoading)
  uni.$off('app:loading-hide', hideLoading)
  if (timeTicker) clearInterval(timeTicker)
})
</script>

<style scoped lang="scss">
/* uni.scss 由编译器自动注入，无需 import */
.gtoast-layer {
  @include sj-theme-css-vars;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10000;
  pointer-events: none;
}

/* loading 遮罩：轻微冰蓝薄雾，不遮挡阅读 */
.gtoast-mask {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: auto;
  background: rgba(236, 246, 255, 0.35);
}

/* 展开态全屏遮罩：透明但可点，点任意空白收起。z-index 10 低于卡片(最高50)，
   卡片与横滑不受影响；仅极淡压暗让"展开聚焦"有层次 */
.gtoast-backdrop {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10;
  pointer-events: auto;
  background: rgba(16, 28, 38, 0.06);
}

.gtoast-stack {
  position: absolute;
  left: 32rpx;
  right: 32rpx;
  bottom: calc(env(safe-area-inset-bottom) + 150rpx); /* 抬高避开底部 tabbar */
  pointer-events: none;
  /* 展开态抬到遮罩(z-index 10)之上，保证卡片可点/可横滑；收起态 auto 即可 */
  &.is-open {
    z-index: 20;
  }
}

/* ---- 液态玻璃卡片 ---- */
.gtoast {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 136rpx;
  display: flex;
  align-items: center;
  padding: 0 30rpx 0 24rpx;
  border-radius: 40rpx;
  pointer-events: auto;
  /* 白 + 天蓝液态玻璃：斜向高光渐层 + 内亮边 + 柔和投影 */
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.8) 0%, rgba(255, 255, 255, 0.5) 45%, rgba(214, 239, 255, 0.55) 100%);
  -webkit-backdrop-filter: blur(36rpx) saturate(160%);
  backdrop-filter: blur(36rpx) saturate(160%);
  border: 2rpx solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 16rpx 40rpx rgba(64, 96, 160, 0.16), inset 0 2rpx 0 rgba(255, 255, 255, 0.9);
  transform-origin: 50% 100%;
  transition: transform 0.5s cubic-bezier(0.34, 1.45, 0.64, 1), opacity 0.35s ease;
  /* 入场：插入节点时自动播放（from-only 关键帧，终点即卡片自然位置） */
  animation: gtoast-in 0.5s cubic-bezier(0.34, 1.45, 0.64, 1);
}
@keyframes gtoast-in {
  from { transform: translateY(90px) scale(0.9); opacity: 0; }
}
.gtoast.is-drag {
  transition: none;
}
/* 收起态：后面的卡片仍保留 pointer-events，使其露出的顶部区域可点按展开堆叠。
   只有真正被上层完全盖住的部分才点不到（由 zIndex 自然遮挡），无需整体禁用 */
.gtoast.is-back {
  pointer-events: auto;
}

/* 移动端点按反馈：轻点时轻微压暗+缩一点，松手回弹 */
.gtoast.is-pressed {
  filter: brightness(0.97);
  transform-origin: 50% 100%;
}

/* ---- 状态色 ---- */
.gtoast--success { --c: #34c77b; --c-soft: rgba(52, 199, 123, 0.16); }
.gtoast--fail    { --c: #f56565; --c-soft: rgba(245, 101, 101, 0.16); }
.gtoast--info    { --c: #5297eb; --c-soft: rgba(82, 151, 235, 0.16); }
.gtoast--loading { --c: #5297eb; --c-soft: rgba(82, 151, 235, 0.16); }

/* ---- 图标芯片 ---- */
.gtoast-ic {
  width: 72rpx;
  height: 72rpx;
  flex-shrink: 0;
  margin-right: 24rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--c-soft);
  box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.55);
  transition: opacity 0.25s ease;
}
.gtoast-ic.is-hidden,
.gtoast-tx.is-hidden,
.gtoast-bar.is-hidden {
  opacity: 0;
}

.gtoast-svg {
  width: 36rpx;
  height: 36rpx;
  background-position: center;
  background-repeat: no-repeat;
  background-size: 100% 100%;
}
.gtoast-svg--success {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxOCAxOCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMzRjNzdiIiBzdHJva2Utd2lkdGg9IjIuNCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNNCA5LjRsMy4yIDMuMkwxNCA1LjYiLz48L3N2Zz4=");
}
.gtoast-svg--fail {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxOCAxOCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZjU2NTY1IiBzdHJva2Utd2lkdGg9IjIuNCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNNC41IDQuNWw5IDlNMTMuNSA0LjVsLTkgOSIvPjwvc3ZnPg==");
}
.gtoast-svg--info {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxOCAxOCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjNTI5N2ViIiBzdHJva2Utd2lkdGg9IjIuNCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMy41IDQuNWgxMXY3aC02bC0zIDIuNXYtMi41aC0yeiIvPjwvc3ZnPg==");
}

/* loading 旋转环 */
.gtoast-spin {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  border: 6rpx solid rgba(82, 151, 235, 0.2);
  border-top-color: #5297eb;
  animation: gtoast-spin 0.7s linear infinite;
}
@keyframes gtoast-spin {
  to { transform: rotate(360deg); }
}

/* ---- 文本 ---- */
.gtoast-tx {
  flex: 1;
  min-width: 0;
  transition: opacity 0.25s ease;
}
/* 多条数量角标：独立于卡片、绝对定位在堆叠上方（up 最大 = 最顶卡片再往上），
   z-index 高于所有卡片（卡片最高 50），绝不会被任何卡片遮挡；可点按展开 */
.gtoast-count {
  position: absolute;
  /* bottom 由 countStyle 动态计算（按可见卡数定位到最顶卡、压进 10rpx），此处不设固定值 */
  right: 8rpx;
  z-index: 60;
  pointer-events: auto;
  padding: 6rpx 18rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.92);
  border: 2rpx solid rgba(255, 255, 255, 0.95);
  box-shadow: 0 4rpx 14rpx rgba(64, 96, 160, 0.14), inset 0 1rpx 0 rgba(255, 255, 255, 0.9);
  -webkit-backdrop-filter: blur(12rpx);
  backdrop-filter: blur(12rpx);
  text {
    font-size: 20rpx;
    font-weight: 700;
    color: var(--g5);
    line-height: 1.2;
    white-space: nowrap;
  }
}

.gtoast-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: var(--ink);
  letter-spacing: -0.5rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gtoast-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--ink3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ---- 底部进度条（倒计时，JS 驱动 scaleX，可暂停） ---- */
.gtoast-bar {
  position: absolute;
  left: 32rpx;
  right: 32rpx;
  bottom: 10rpx;
  height: 4rpx;
  border-radius: 4rpx;
  background: var(--c);
  opacity: 0.5;
  transform-origin: 0 50%;
  transition: transform 0.12s linear, opacity 0.25s ease;
}
</style>

