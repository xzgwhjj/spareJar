<template>
  <view
    class="ocr-page"
    :class="{ 'lite-motion': liteMotion, booted }"
    data-cmp="OcrPage"
  >
    <!-- ═══════════ ① 取景态：沉浸式 HUD 扫描器 ═══════════ -->
    <template v-if="phase === 'idle'">
      <!-- 相机预览（铺满全屏；权限/异常时 @error 兜底提示） -->
      <camera
        class="scan-camera"
        device-position="back"
        :flash="flashOn ? 'on' : 'off'"
        resolution="medium"
        frame-size="medium"
        @error="onCameraError"
      />

      <!-- 纸面遮罩：四块浅色"纸"围出取景孔，孔内透出相机 -->
      <view class="scan-stage">
        <view class="scan-veil">
          <view class="veil-block" />
          <view class="veil-mid">
            <view class="veil-side" />
            <view class="veil-hole" />
            <view class="veil-side" />
          </view>
          <view class="veil-block" />
        </view>

        <view class="scan-frame">
          <view class="scan-corner scan-corner--tl" />
          <view class="scan-corner scan-corner--tr" />
          <view class="scan-corner scan-corner--bl" />
          <view class="scan-corner scan-corner--br" />
          <!-- 主扫描线 + 滞后回声线（形成纵深） -->
          <view class="scan-line" />
          <view class="scan-line scan-line--echo" />
          <!-- 检测网格：极淡等距线缓慢下漂，暗示"正在采样" -->
          <view class="scan-grid" />
        </view>

        <!-- 仪器读数 -->
        <view class="scan-readout">
          <view class="readout-rec"><view class="readout-dot" /><text>REC</text></view>
          <text class="readout-sep">/</text>
          <text class="readout-state">{{ cameraError ? 'NO SIGNAL' : 'READY' }}</text>
        </view>

        <!-- 主/次提示 -->
        <view class="scan-caption">
          <text class="scan-caption-main">{{ cameraError || '将小票 / 账单放入框内' }}</text>
          <text class="scan-caption-sub">识别金额、商户与日期，智能推荐分类</text>
        </view>

        <!-- 提示轮播（淡入淡出叠放） -->
        <view class="scan-tips">
          <text
            v-for="(t, i) in SCAN_TIPS"
            :key="i"
            class="scan-tip"
            :class="{ on: i === tipIndex }"
            >{{ t }}</text
          >
        </view>
      </view>

      <!-- 顶部栏：复用项目 PageHeader（返回 + 标题 + 副标题） -->
      <PageHeader
        title="扫码识别记账"
        subtitle="RECEIPT SCANNER"
        @back="goBack"
      />

      <!-- 底部操作坞 -->
      <view class="scan-dock">
        <view class="dock-slot">
          <view class="dock-action" hover-class="dock-action--press" @click="pickAndRecognize('album')">
            <view class="album-glyph" />
            <text class="dock-action-text">相册</text>
          </view>
        </view>
        <view class="dock-shutter" hover-class="dock-shutter--press" @click="doShutter">
          <view class="shutter-ring" />
          <view class="shutter-core" />
        </view>
        <view class="dock-slot">
          <view class="dock-action dock-action--center" hover-class="dock-action--press" @click="nextTip">
            <view class="hint-dots">
              <view v-for="(t, i) in SCAN_TIPS" :key="i" class="hint-dot" :class="{ on: i === tipIndex }" />
            </view>
            <text class="dock-action-text">提示</text>
          </view>
        </view>
      </view>

      <!-- 补光开关：移到下方悬浮，位于底部操作坞上方 -->
      <view
        class="floating-flash"
        :class="{ on: flashOn }"
        hover-class="hud-btn--press"
        @click="flashOn = !flashOn"
      >
        <view class="hud-bolt" />
        <text class="hud-btn-text">{{ flashOn ? '补光开' : '补光关' }}</text>
      </view>

      <!-- 快门闪白 -->
      <view v-if="flashPulse" class="shutter-flash" />
    </template>

    <!-- ═══════════ ② 识别中：光学分析台 ═══════════ -->
    <template v-else-if="phase === 'recognizing'">
      <view class="stage stage--analy">
        <view class="analy-orb">
          <view class="analy-thumb">
            <image v-if="lastImageUrl" :src="lastImageUrl" mode="aspectFill" class="analy-thumb-img" />
            <view class="analy-sweep" />
            <view class="analy-corners">
              <view class="scan-corner scan-corner--tl" />
              <view class="scan-corner scan-corner--tr" />
              <view class="scan-corner scan-corner--bl" />
              <view class="scan-corner scan-corner--br" />
            </view>
          </view>
          <view class="analy-ring" />
        </view>

        <text class="analy-num">{{ Math.round(progress) }}<text class="analy-num-unit">%</text></text>
        <view class="analy-bar">
          <view class="analy-bar-fill" :style="{ width: progress + '%' }" />
        </view>

        <view class="analy-lines">
          <text class="analy-line" :key="stageText">{{ stageText }}</text>
          <text class="analy-sub">通常在 3 秒内完成，请勿离开页面</text>
        </view>

        <view class="analy-steps">
          <view
            v-for="(s, i) in ANALYSIS_STAGES"
            :key="i"
            class="analy-step"
            :class="{ done: progress >= s.at + 30, on: progress >= s.at }"
          >
            <view class="analy-step-dot" />
            <text>{{ s.name }}</text>
          </view>
        </view>
      </view>
    </template>

    <!-- ═══════════ ③ 识别失败：诊断卡 ═══════════ -->
    <template v-else-if="phase === 'failed'">
      <view class="stage stage--fail">
        <view class="stage-topbar">
          <view class="hud-btn" hover-class="hud-btn--press" @click="goBack">
            <text class="hud-glyph">‹</text>
          </view>
          <text class="stage-topbar-title">识别结果</text>
          <view class="stage-topbar-spacer" />
        </view>

        <view class="fail-body">
          <view class="fail-icon"><view class="fail-bang" /></view>
          <text class="fail-title">识别未成功</text>
          <text class="fail-reason">{{ errorReason }}</text>
          <view class="fail-actions">
            <view class="btn btn--primary" hover-class="btn--press" @click="retry"><text>重新识别</text></view>
            <view class="btn btn--ghost" hover-class="btn--press" @click="goManual"><text>手动记账（保留图片）</text></view>
          </view>
        </view>
      </view>
    </template>

    <!-- ═══════════ ④ 识别成功：票据校对待办卡 ═══════════ -->
    <template v-else-if="phase === 'success'">
      <view class="stage stage--ok">
        <view class="stage-topbar">
          <view class="hud-btn" hover-class="hud-btn--press" @click="goBack">
            <text class="hud-glyph">‹</text>
          </view>
          <text class="stage-topbar-title">确认入账</text>
          <view class="hud-btn hud-btn--pill hud-btn--plain" hover-class="hud-btn--press" @click="retry">
            <text class="hud-btn-text">重扫</text>
          </view>
        </view>

        <scroll-view scroll-y enhanced :show-scrollbar="false" class="ok-scroll" @scroll="onScroll">
          <!-- 票据图（滚动视差） -->
          <view class="receipt-card">
            <view class="receipt-media">
              <view class="receipt-parallax" :style="imgParallax">
                <image v-if="draft.imageUrls[0]" :src="draft.imageUrls[0]" mode="aspectFill" class="receipt-img" />
              </view>
              <view class="receipt-shade" />
              <view class="receipt-badge"><text>已识别</text></view>
            </view>
          </view>

          <!-- 数据卡 -->
          <view class="field-card">
            <view class="field-head">
              <text class="field-head-title">入账信息</text>
              <text class="field-head-sub">识别结果可手动修正</text>
            </view>

            <view class="field">
              <text class="field-label">金额（元）</text>
              <number-field
                class="field-input field-input--amount"
                :model-value="draft.amount"
                placeholder="0.00"
                title="金额"
                :decimal-places="2"
                :max-integer="9"
                @update:model-value="(v) => (draft.amount = v)"
              />
            </view>

            <view class="field">
              <text class="field-label">商户 / 备注</text>
              <input class="field-input" v-model="draft.note" placeholder="如：盒马鲜生" maxlength="60" />
            </view>

            <view class="field">
              <text class="field-label">日期</text>
              <picker mode="date" :value="draft.dateKey" @change="onDateChange">
                <view class="field-row">
                  <text class="field-row-text">{{ draft.dateKey }}</text>
                  <text class="field-row-arrow">›</text>
                </view>
              </picker>
            </view>

            <view class="field">
              <text class="field-label">分类</text>
              <view class="chip-grid">
                <view
                  v-for="c in expenseCats"
                  :key="c._id"
                  class="chip"
                  :class="{ active: draft.categoryId === c._id }"
                  hover-class="chip--press"
                  @click="draft.categoryId = c._id"
                >
                  <text class="chip-icon">{{ c.icon }}</text>
                  <text class="chip-name">{{ c.name }}</text>
                </view>
              </view>
              <text v-if="!expenseCats.length" class="field-empty">暂无分类，请先在分类管理添加</text>
            </view>

            <view class="field">
              <text class="field-label">账本</text>
              <scroll-view scroll-x enhanced :show-scrollbar="false" class="ledger-scroll">
                <view class="ledger-row">
                  <view
                    v-for="l in ledgers"
                    :key="l._id"
                    class="chip chip--ledger"
                    :class="{ active: draft.ledgerId === l._id }"
                    hover-class="chip--press"
                    @click="draft.ledgerId = l._id"
                  >
                    <text class="chip-icon">{{ l.icon || '📒' }}</text>
                    <text class="chip-name">{{ l.name }}</text>
                  </view>
                </view>
              </scroll-view>
            </view>
          </view>

          <view class="scroll-bottom-gap" />
        </scroll-view>

        <!-- 底部操作栏（固定） -->
        <view class="ok-dock">
          <view class="btn btn--ghost btn--dock" hover-class="btn--press" @click="retry"><text>重新识别</text></view>
          <view class="btn btn--primary btn--dock" :class="{ loading: saving }" hover-class="btn--press" @click="confirmSave">
            <text>{{ saving ? '保存中…' : '确认入账' }}</text>
          </view>
        </view>
      </view>
    </template>

    <!-- 全局数字键盘（单例）：由 main.js 全局注册 -->
    <amount-keyboard />
  </view>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useUserStore } from '@/stores/user.js'
import { createTransaction, listCategories, listLedgers } from '@/api/sparejar.js'
import { setOcrPrefill } from '@/stores/ocrPrefill.js'
import { yuanToFen, fenToYuanString } from '@/utils/money.js'
import { todayDateKey } from '@/utils/date.js'
import PageHeader from '@/components/PageHeader.vue'

const userStore = useUserStore()

// ══════════════ 动效降级策略 ══════════════
// 低端安卓 / 旧版微信：关闭重动画（扫描线、视差、模糊、网格漂移），
// 只保留必要的透明度过渡，保证交互流畅。其余设备全量动效。
const sysInfo = (() => {
  try {
    return uni.getSystemInfoSync() || {}
  } catch (e) {
    return {}
  }
})()
const isLowEndDevice = () => {
  const v = Number(String(sysInfo.SDKVersion || '0').replace(/\./g, ''))
  const oldWechat = sysInfo.platform === 'android' && v > 0 && v < 260
  const lowMem = sysInfo.platform === 'android' && Number(sysInfo.memory || 0) > 0 && Number(sysInfo.memory) < 3
  return oldWechat || lowMem
}
const liteMotion = ref(isLowEndDevice())

// 入场动画：下一帧后置 true，让 CSS 过渡从初始态走到终态
const booted = ref(false)

// ══════════════ 识别进度（伪进度 + 阶段） ══════════════
const ANALYSIS_STAGES = [
  { at: 0, name: '影像上传', text: '上传票据影像…' },
  { at: 32, name: '文字解析', text: '解析文字层…' },
  { at: 64, name: '字段提取', text: '提取金额与商户…' }
]
const progress = ref(0)
const stageText = ref(ANALYSIS_STAGES[0].text)
let progressTimer = null
function startProgress() {
  progress.value = 0
  stageText.value = ANALYSIS_STAGES[0].text
  clearInterval(progressTimer)
  progressTimer = setInterval(() => {
    // 渐近逼近 92%：越接近越慢，始终留余量给真实响应
    progress.value = Math.min(92, progress.value + (92 - progress.value) * 0.07 + 0.5)
    const s = [...ANALYSIS_STAGES].reverse().find((x) => progress.value >= x.at)
    if (s) stageText.value = s.text
  }, 90)
}
function finishProgress() {
  clearInterval(progressTimer)
  progress.value = 100
}

// ══════════════ 取景态提示轮播 ══════════════
const SCAN_TIPS = [
  '对准小票金额区域，光线充足识别更准',
  '也支持截图识别，点左下角「相册」即可',
  '识别后的金额与分类都能手动修正'
]
const tipIndex = ref(0)
let tipTimer = null
function startTips() {
  clearInterval(tipTimer)
  tipTimer = setInterval(() => {
    tipIndex.value = (tipIndex.value + 1) % SCAN_TIPS.length
  }, 3800)
}
function stopTips() {
  clearInterval(tipTimer)
}
function nextTip() {
  tipIndex.value = (tipIndex.value + 1) % SCAN_TIPS.length
  startTips() // 手动切换后重置计时，避免立刻又跳
}

// ══════════════ 快门闪白 ══════════════
const flashPulse = ref(false)
function doShutter() {
  if (uploading.value) return
  flashPulse.value = true
  setTimeout(() => {
    flashPulse.value = false
  }, 340)
  takePhoto()
}

// ══════════════ 成功态票据图视差 ══════════════
const scrollTop = ref(0)
function onScroll(e) {
  scrollTop.value = (e && e.detail && e.detail.scrollTop) || 0
}
const imgParallax = computed(() => {
  if (liteMotion.value) return {}
  const y = Math.min(48, scrollTop.value * 0.14)
  return { transform: `translateY(${y}rpx) scale(1.08)` }
})

// 阶段切换 → 重排提示轮播（放在 phase 声明之后，避免 TDZ 引用错误）

const phase = ref('idle') // idle | recognizing | success | failed
const errorReason = ref('')
const saving = ref(false)
const lastImageUrl = ref('')
const uploading = ref(false)

const draft = reactive({
  amount: '',
  note: '',
  dateKey: todayDateKey(),
  categoryId: '',
  ledgerId: '',
  imageUrls: []
})
const ocrMeta = ref(null)

// 阶段切换 → 重排提示轮播
watch(phase, (p) => {
  if (p === 'idle') startTips()
  else stopTips()
})

const expenseCats = ref([])
const ledgers = ref([])

const REASON_TEXT = {
  missing_image: '未获取到图片',
  read_image_failed: '图片读取失败',
  ocr_request_failed: 'OCR 服务调用失败',
  empty_text: '未识别到文字，请确认图片清晰',
  unknown: '识别失败'
}
function reasonText(reason) {
  return REASON_TEXT[reason] || REASON_TEXT.unknown
}

async function uploadToCloud(filePath) {
  const uid = userStore.state.uid
  const ext = (filePath.split('.').pop() || 'png').split('?')[0].toLowerCase()
  const cloudPath = `ocr/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const up = await uniCloud.uploadFile({ filePath: filePath, cloudPath })
  return (up && (up.url || up.fileID)) || ''
}

async function pickAndRecognize(sourceType) {
  if (!userStore.state.uid) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  uni.chooseImage({
    count: 1,
    sourceType: [sourceType],
    success: async (res) => {
      const p = (res.tempFilePaths || [])[0]
      if (p) await recognizeFile(p)
    },
    fail: (err) => {
      // errno 112 = 相册 API 未在隐私指引中声明（与用户取消是两回事）
      if (isPrivacyErr(err)) {
        uni.showModal({
          title: '需要完善隐私指引',
          content:
            '小程序尚未在「用户隐私保护指引」中声明相册 / 相机用途，暂时无法选择图片。可先手动记账，或前往 mp 后台补充声明后重试。',
          confirmText: '手动记账',
          cancelText: '知道了',
          success: (r) => {
            if (r.confirm) goManual()
          },
        })
      }
      // 其余视为用户取消选择，不做处理
    },
  })
}

/** 统一识别入口：上传图片 → OCR → 跳转对应态（相机快门与相册共用） */
async function recognizeFile(filePath) {
  phase.value = 'recognizing'
  errorReason.value = ''
  uploading.value = true
  startProgress()
  try {
    const url = await uploadToCloud(filePath)
    lastImageUrl.value = url
    const r = await userStore.recognizeReceiptAction(url)
    finishProgress()
    if (r && r.success) {
      draft.amount = r.recognized_amount ? fenToYuanString(r.recognized_amount) : ''
      draft.note = r.merchant || ''
      draft.dateKey = r.recognized_date || todayDateKey()
      draft.categoryId = r.suggested_category_id || ''
      draft.imageUrls = [r.image_url]
      ocrMeta.value = {
        provider: r.provider,
        raw_text: r.raw_text,
        merchant: r.merchant,
        recognized_amount: r.recognized_amount,
        recognized_date: r.recognized_date,
        confidence: r.confidence,
        image_url: r.image_url
      }
      phase.value = 'success'
    } else {
      errorReason.value = reasonText(r && r.reason)
      phase.value = 'failed'
    }
  } catch (err) {
    console.error('[ocr] recognize failed', err)
    errorReason.value = '识别服务异常，请手动记账'
    finishProgress()
    phase.value = 'failed'
  } finally {
    uploading.value = false
  }
}

// —— 扫码取景态 ——
const flashOn = ref(false)
const cameraError = ref('')
// 隐私指引未声明时微信返回 errno 112（api scope is not declared in the privacy agreement），
// 与"权限被拒/设备不可用"是两回事，提示必须分开，否则用户会白折腾。
const isPrivacyErr = (e) => {
  const d = (e && e.detail) || e || {}
  const code = d.errno != null ? d.errno : d.errCode
  const msg = String(d.errMsg || '')
  return code === 112 || /privacy/i.test(msg)
}
// 相机异常：分类给出可操作提示
const onCameraError = (e) => {
  cameraError.value = isPrivacyErr(e)
    ? '相机未在隐私指引中声明，请前往小程序后台补充'
    : '相机不可用，请检查权限或改用相册'
}
let cameraCtx = null
/** 快门拍照：走与相册完全相同的识别流程 */
function takePhoto() {
  if (uploading.value) return
  if (!userStore.state.uid) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  try {
    if (!cameraCtx) cameraCtx = uni.createCameraContext()
    cameraCtx.takePhoto({
      quality: 'high',
      success: (res) => {
        const p = res && res.tempImagePath
        if (p) recognizeFile(p)
      },
      fail: () => {
        uni.showToast({ title: '拍照失败，请重试或用相册', icon: 'none' })
      }
    })
  } catch (e) {
    uni.showToast({ title: '当前环境不支持相机，请用相册', icon: 'none' })
  }
}

function onDateChange(e) {
  draft.dateKey = e.detail.value
}

async function confirmSave() {
  if (saving.value) return
  if (!draft.amount || draft.amount === '.' || Number(draft.amount || 0) <= 0) {
    uni.showToast({ title: '请输入金额', icon: 'none' })
    return
  }
  let fen
  try {
    fen = yuanToFen(draft.amount)
  } catch (err) {
    uni.showToast({ title: '金额格式有误', icon: 'none' })
    return
  }
  if (!draft.categoryId) {
    uni.showToast({ title: '请选择分类', icon: 'none' })
    return
  }
  if (!draft.ledgerId) {
    uni.showToast({ title: '请选择账本', icon: 'none' })
    return
  }
  saving.value = true
  try {
    const [y, m, d] = draft.dateKey.split('-').map(Number)
    const now = new Date()
    const txAt = new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds()).getTime()
    await createTransaction({
      ledger_id: draft.ledgerId,
      type: 'expense',
      amount: fen,
      category_id: draft.categoryId,
      note: draft.note.trim(),
      date_key: draft.dateKey,
      transaction_at: txAt,
      image_urls: draft.imageUrls,
      ocr_meta: ocrMeta.value
    })
    uni.showToast({ title: '已记录', icon: 'success' })
    try {
      await userStore.refreshTodayDashboard({ force: true })
    } catch (_e) { /* 看板刷新失败不影响已保存结果 */ }
    setTimeout(() => uni.switchTab({ url: '/pages/index/index' }), 500)
  } catch (err) {
    const msg = err && err.message ? err.message : '保存失败'
    uni.showToast({ title: msg, icon: 'none' })
  } finally {
    saving.value = false
  }
}

function retry() {
  phase.value = 'idle'
  errorReason.value = ''
  draft.amount = ''
  draft.note = ''
  draft.dateKey = todayDateKey()
  draft.categoryId = ''
  draft.imageUrls = []
  ocrMeta.value = null
}

/** 识别失败兜底：保留图片跳「记一笔」手动记账 */
function goManual() {
  setOcrPrefill({
    imageUrl: lastImageUrl.value,
    amount: draft.amount,
    note: draft.note,
    dateKey: draft.dateKey,
    categoryId: draft.categoryId,
    ocrMeta: ocrMeta.value
  })
  uni.switchTab({ url: '/pages/add-record/add-record' })
}

function goBack() {
  uni.switchTab({ url: '/pages/index/index' })
}

async function loadExpenseCats() {
  const uid = userStore.state.uid
  if (!uid) return
  try {
    // 走云函数读取，禁止前端直连数据库
    const cats = await listCategories()
    expenseCats.value = (cats || [])
      .filter((c) => c.type === 'expense' && !c.is_hidden)
      .map((c) => ({ _id: c._id, name: c.name, icon: c.icon }))
  } catch (err) {
    console.error('[ocr] load categories failed', err)
  }
}

async function loadLedgerList() {
  const uid = userStore.state.uid
  if (!uid) return
  try {
    // 走云函数读取，禁止前端直连数据库
    const list = await listLedgers()
    ledgers.value = (list || [])
      .filter((l) => !l.deleted_at)
      .map((l) => ({ _id: l._id, name: l.name, icon: l.icon }))
    const def = ledgers.value.find((l) => l._id === userStore.state.defaultLedgerId)
    draft.ledgerId = (def || ledgers.value[0] || {})._id || ''
  } catch (err) {
    console.error('[ocr] load ledgers failed', err)
  }
}

onMounted(async () => {
  // 入场动画：等下一帧布局稳定后再放行，保证过渡从初始态开始
  nextTick(() => {
    booted.value = true
  })
  startTips()

  if (!userStore.state.uid) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    uni.navigateTo({
      url: '/pages/login/login?redirect=' + encodeURIComponent('/pages/ocr/ocr'),
    })
    return
  }
  await Promise.all([loadExpenseCats(), loadLedgerList()])
})

onUnmounted(() => {
  stopTips()
  clearInterval(progressTimer)
})
</script>

<style scoped lang="scss">
// ═══════════════════════════════════════════════════════════
//  设计系统：「取景器 · 纸上取景孔」(浅色)
//  概念：页面是一张纸，中央开一个取景孔透出相机；纸面承载全部 HUD
//        与玻璃卡，孔内用品牌绿做四角括号与扫描线。
//  配色/圆角/阴影/玻璃：全部消费 uni.scss 全局主题(sj-theme-css-vars)，
//        不私藏变量；后续换肤随主题走。
//  动效：只用 transform / opacity；重动画由 .lite-motion 降级。
// ═══════════════════════════════════════════════════════════
.ocr-page {
  @include sj-theme-css-vars;

  position: relative;
  min-height: 100vh;
  background:
    radial-gradient(120% 55% at 50% 0%, var(--g2) 0%, transparent 62%),
    linear-gradient(180deg, var(--g0) 0%, var(--g1) 42%, #ffffff 100%);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--ink);

  // ── 降级：低端安卓/旧微信关闭重动画，只留淡入淡出 ──
  &.lite-motion {
    .scan-line,
    .scan-line--echo,
    .scan-grid,
    .readout-dot,
    .analy-sweep,
    .shutter-flash,
    .analy-ring {
      animation: none !important;
    }
    .receipt-parallax {
      transform: none !important;
    }
    .scan-corner,
    .scan-dock,
    .scan-caption,
    .scan-readout,
    .scan-tips,
    .stage,
    .fail-body,
    .receipt-card,
    .field-card {
      transition-duration: 0.01s !important;
    }
  }
  // 未 booted：HUD 元素藏在初始态，等下一帧再放行
  &:not(.booted) {
    .scan-corner,
    .scan-dock,
    .scan-caption,
    .scan-readout,
    .scan-tips {
      opacity: 0;
    }
  }

  // ═══════════ ① 取景态 ═══════════
  .scan-camera {
    position: absolute;
    left: 0;
    top: 0;
    right: 0;
    bottom: 0;
    width: 100%;
    height: 100%;
  }
  .scan-stage {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }
  // 纸面遮罩：四块浅色"纸"围出取景孔
  .scan-veil {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;

    .veil-block {
      flex: 1;
      background: linear-gradient(
        180deg,
        rgba(245, 255, 247, 0.96),
        rgba(241, 255, 243, 0.94)
      );
    }
    .veil-mid {
      display: flex;
      height: 460rpx;
    }
    .veil-side {
      flex: 1;
      background: rgba(245, 255, 247, 0.94);
    }
    // 取景孔：完全透明，透出相机
    .veil-hole {
      width: 600rpx;
    }
  }
  // 取景框（与取景孔同尺寸，居中对齐）
  .scan-frame {
    position: relative;
    width: 600rpx;
    height: 460rpx;
    overflow: hidden;
  }
  // 四角括号：booted 时从各自角"画出"
  .scan-corner {
    position: absolute;
    width: 60rpx;
    height: 60rpx;
    border: 6rpx solid var(--g5);
    opacity: 0;
    transform: scale(0.2);
    transition: opacity 0.4s ease,
      transform 0.5s cubic-bezier(0.34, 1.3, 0.64, 1);

    &--tl {
      left: 0;
      top: 0;
      border-right: none;
      border-bottom: none;
      border-top-left-radius: 20rpx;
      transform-origin: left top;
      transition-delay: 0.05s;
    }
    &--tr {
      right: 0;
      top: 0;
      border-left: none;
      border-bottom: none;
      border-top-right-radius: 20rpx;
      transform-origin: right top;
      transition-delay: 0.13s;
    }
    &--bl {
      left: 0;
      bottom: 0;
      border-right: none;
      border-top: none;
      border-bottom-left-radius: 20rpx;
      transform-origin: left bottom;
      transition-delay: 0.21s;
    }
    &--br {
      right: 0;
      bottom: 0;
      border-left: none;
      border-top: none;
      border-bottom-right-radius: 20rpx;
      transform-origin: right bottom;
      transition-delay: 0.29s;
    }
  }
  .booted .scan-corner {
    opacity: 1;
    transform: scale(1);
  }

  // 检测网格：极淡等距线缓慢下漂（只在取景孔内）
  .scan-grid {
    position: absolute;
    left: 0;
    right: 0;
    top: -60rpx;
    height: calc(100% + 120rpx);
    background: repeating-linear-gradient(
      180deg,
      rgba(37, 204, 93, 0.1) 0 1rpx,
      transparent 1rpx 52rpx
    );
    animation: grid-drift 9s linear infinite;
  }
  @keyframes grid-drift {
    to {
      transform: translateY(52rpx);
    }
  }

  // 扫描线：主 + 回声(滞后、更淡)，形成纵深
  .scan-line {
    position: absolute;
    left: 18rpx;
    right: 18rpx;
    height: 4rpx;
    border-radius: 999rpx;
    background: linear-gradient(
      90deg,
      transparent,
      var(--g4) 30%,
      #ffffff 50%,
      var(--g4) 70%,
      transparent
    );
    box-shadow: 0 0 20rpx 3rpx rgba(37, 204, 93, 0.55);
    animation: scan-sweep 2.6s cubic-bezier(0.45, 0, 0.55, 1) infinite;

    &--echo {
      height: 2rpx;
      opacity: 0.35;
      box-shadow: none;
      animation-delay: 0.16s;
    }
  }
  @keyframes scan-sweep {
    0% {
      top: 4%;
      opacity: 0;
    }
    12% {
      opacity: 1;
    }
    88% {
      opacity: 1;
    }
    100% {
      top: 96%;
      opacity: 0;
    }
  }

  // 仪器读数
  .scan-readout {
    position: absolute;
    top: calc(50% + 258rpx);
    display: flex;
    align-items: center;
    gap: 12rpx;
    font-size: 20rpx;
    font-weight: 800;
    letter-spacing: 3rpx;
    color: var(--g5);
    transition: opacity 0.5s ease 0.42s;

    .readout-rec {
      display: flex;
      align-items: center;
      gap: 8rpx;
    }
    .readout-dot {
      width: 12rpx;
      height: 12rpx;
      border-radius: 50%;
      background: var(--red-soft);
      box-shadow: 0 0 10rpx 2rpx rgba(255, 107, 107, 0.5);
      animation: rec-pulse 1.4s ease-in-out infinite;
    }
    .readout-sep {
      color: var(--ink4);
    }
    .readout-state {
      color: var(--ink3);
    }
  }
  @keyframes rec-pulse {
    0%,
    100% {
      opacity: 1;
      transform: scale(1);
    }
    50% {
      opacity: 0.35;
      transform: scale(0.8);
    }
  }

  // 主/次提示
  .scan-caption {
    position: absolute;
    top: calc(50% + 306rpx);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8rpx;
    transition: opacity 0.5s ease 0.5s;

    .scan-caption-main {
      font-size: 30rpx;
      font-weight: 800;
      color: var(--ink);
      letter-spacing: 1rpx;
    }
    .scan-caption-sub {
      font-size: 22rpx;
      color: var(--ink3);
    }
  }

  // 提示轮播：叠放 + 交叉淡入
  .scan-tips {
    position: absolute;
    top: calc(50% + 392rpx);
    width: 600rpx;
    height: 34rpx;
    transition: opacity 0.5s ease 0.58s;

    .scan-tip {
      position: absolute;
      left: 0;
      right: 0;
      text-align: center;
      font-size: 20rpx;
      color: var(--ink4);
      opacity: 0;
      transform: translateY(8rpx);
      transition: opacity 0.45s ease, transform 0.45s ease;

      &.on {
        opacity: 1;
        transform: translateY(0);
      }
    }
  }

  // HUD 通用按钮（与项目 .back-btn 同语言）
  .hud-btn {
    min-width: 64rpx;
    height: 64rpx;
    padding: 0 20rpx;
    border-radius: 999rpx;
    background: rgba(255, 255, 255, 0.85);
    border: 2rpx solid var(--g2);
    @include sj-flex-center;
    gap: 8rpx;
    cursor: pointer;
    transition: transform 0.16s ease, background 0.2s ease;

    .hud-glyph {
      font-size: 44rpx;
      line-height: 1;
      color: var(--ink3);
      margin-top: -6rpx;
    }
    .hud-btn-text {
      font-size: 21rpx;
      font-weight: 700;
      color: var(--ink2);
      letter-spacing: 1rpx;
    }
    // 补光电图标：CSS 画的闪电
    .hud-bolt {
      width: 0;
      height: 0;
      border-left: 9rpx solid transparent;
      border-right: 9rpx solid transparent;
      border-bottom: 18rpx solid var(--ink4);
      transform: skewX(-12deg);
    }
    &.on {
      background: var(--g5);
      border-color: var(--g5);

      .hud-bolt {
        border-bottom-color: #fff;
        filter: drop-shadow(0 0 8rpx rgba(255, 255, 255, 0.9));
      }
      .hud-btn-text {
        color: #fff;
      }
    }
    &--pill {
      padding: 0 24rpx;
    }
    &--plain {
      background: rgba(255, 255, 255, 0.7);
    }
    &--press {
      transform: scale(0.92);
      background: #fff;
    }
  }

  // 底部操作坞
  .scan-dock {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 40rpx 72rpx calc(40rpx + env(safe-area-inset-bottom));
    background: linear-gradient(
      0deg,
      rgba(245, 255, 247, 0.96) 32%,
      rgba(245, 255, 247, 0)
    );
    transition: opacity 0.5s ease 0.24s, transform 0.5s ease 0.24s;
    transform: translateY(24rpx);

    .dock-slot {
      width: 160rpx;
      @include sj-flex-center;
    }
    .dock-action {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8rpx;
      cursor: pointer;
      transition: transform 0.16s ease;

      &--press {
        transform: scale(0.9);
      }
      .dock-action-text {
        font-size: 21rpx;
        font-weight: 700;
        color: var(--ink3);
        letter-spacing: 1rpx;
      }
    }
    // 相册图标：CSS 画的图库外形
    .album-glyph {
      position: relative;
      width: 54rpx;
      height: 44rpx;
      border: 3rpx solid var(--ink3);
      border-radius: 10rpx;

      &::before {
        content: '';
        position: absolute;
        left: 9rpx;
        bottom: 5rpx;
        width: 0;
        height: 0;
        border-left: 8rpx solid transparent;
        border-right: 8rpx solid transparent;
        border-bottom: 13rpx solid var(--ink3);
      }
      &::after {
        content: '';
        position: absolute;
        right: 7rpx;
        top: 7rpx;
        width: 7rpx;
        height: 7rpx;
        border-radius: 50%;
        background: var(--ink3);
      }
    }
    .hint-dots {
      display: flex;
      gap: 6rpx;
      height: 10rpx;
      align-items: center;

      .hint-dot {
        width: 10rpx;
        height: 10rpx;
        border-radius: 50%;
        background: var(--ink4);
        transition: all 0.3s ease;

        &.on {
          width: 22rpx;
          border-radius: 999rpx;
          background: var(--g5);
          box-shadow: 0 0 10rpx rgba(37, 204, 93, 0.6);
        }
      }
    }
    // 快门：白环 + 品牌绿芯 + 白点（与滑块的"白-绿-白"同语言）
    .dock-shutter {
      width: 136rpx;
      height: 136rpx;
      border-radius: 50%;
      border: 6rpx solid #fff;
      @include sj-flex-center;
      cursor: pointer;
      box-shadow: 0 10rpx 36rpx rgba(37, 204, 93, 0.28);
      transition: transform 0.14s cubic-bezier(0.34, 1.4, 0.64, 1),
        box-shadow 0.2s ease;

      .shutter-core {
        position: relative;
        width: 104rpx;
        height: 104rpx;
        border-radius: 50%;
        @include sj-brand-gradient;

        &::after {
          content: '';
          position: absolute;
          left: 50%;
          top: 50%;
          width: 34rpx;
          height: 34rpx;
          margin: -17rpx 0 0 -17rpx;
          border-radius: 50%;
          background: #fff;
          box-shadow: 0 0 12rpx rgba(255, 255, 255, 0.95);
        }
      }
      &--press {
        transform: scale(0.88);
        box-shadow: 0 10rpx 48rpx rgba(37, 204, 93, 0.45);
      }
    }
  }
  // 补光开关：悬浮于底部操作坞上方（右下角，拇指易触达）
  .floating-flash {
    position: absolute;
    right: 40rpx;
    bottom: calc(248rpx + env(safe-area-inset-bottom));
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 8rpx;
    height: 60rpx;
    padding: 0 22rpx;
    border-radius: 999rpx;
    background: rgba(255, 255, 255, 0.85);
    border: 2rpx solid var(--g2);
    cursor: pointer;
    transition: transform 0.16s ease, background 0.2s ease;

    .hud-bolt {
      width: 0;
      height: 0;
      border-left: 9rpx solid transparent;
      border-right: 9rpx solid transparent;
      border-bottom: 18rpx solid var(--ink4);
      transform: skewX(-12deg);
    }
    .hud-btn-text {
      font-size: 21rpx;
      font-weight: 700;
      color: var(--ink2);
      letter-spacing: 1rpx;
    }
    &.on {
      background: var(--g5);
      border-color: var(--g5);

      .hud-bolt {
        border-bottom-color: #fff;
        filter: drop-shadow(0 0 8rpx rgba(255, 255, 255, 0.9));
      }
      .hud-btn-text {
        color: #fff;
      }
    }
    &--press {
      transform: scale(0.92);
      background: #fff;
    }
  }

  .booted .scan-dock {
    opacity: 1;
    transform: translateY(0);
  }
  .booted .scan-caption,
  .booted .scan-readout,
  .booted .scan-tips {
    opacity: 1;
  }

  // 快门闪白
  .shutter-flash {
    position: absolute;
    inset: 0;
    background: #fff;
    pointer-events: none;
    animation: shutter-flash 0.34s ease-out forwards;
  }
  @keyframes shutter-flash {
    0% {
      opacity: 0.9;
    }
    100% {
      opacity: 0;
    }
  }

  // ═══════════ ②③④ 通用舞台 ═══════════
  .stage {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    position: relative;
    z-index: 1;
    animation: stage-in 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  @keyframes stage-in {
    from {
      opacity: 0;
      transform: translateY(28rpx) scale(0.98);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  // 通用顶栏（失败 / 成功态）
  .stage-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 88rpx 32rpx 16rpx;
    flex-shrink: 0;

    .stage-topbar-title {
      font-size: 32rpx;
      font-weight: 800;
      color: var(--ink);
      letter-spacing: 1rpx;
    }
    .stage-topbar-spacer {
      width: 64rpx;
    }
  }

  // ═══════════ ② 识别中：光学分析台 ═══════════
  .stage--analy {
    margin: 0 56rpx;
    padding: 56rpx 44rpx;
    border-radius: var(--radius-xl);
    @include sj-glass;
    align-items: center;
    justify-content: center;
  }
  .analy-orb {
    position: relative;
    width: 260rpx;
    height: 260rpx;
    @include sj-flex-center;
    margin-bottom: 36rpx;
  }
  .analy-thumb {
    position: relative;
    width: 200rpx;
    height: 260rpx;
    border-radius: var(--radius-md);
    overflow: hidden;
    background: var(--g1);
    box-shadow: 0 16rpx 48rpx rgba(31, 41, 55, 0.14);

    .analy-thumb-img {
      width: 100%;
      height: 100%;
    }
    // 采样扫光
    .analy-sweep {
      position: absolute;
      left: 0;
      right: 0;
      height: 90rpx;
      background: linear-gradient(
        180deg,
        transparent,
        rgba(37, 204, 93, 0.28) 60%,
        rgba(138, 233, 155, 0.9)
      );
      animation: analy-sweep 1.8s ease-in-out infinite;
    }
    // 缩略图内的四角
    .analy-corners .scan-corner {
      width: 34rpx;
      height: 34rpx;
      opacity: 1;
      transform: none;
      border-width: 4rpx;
      transition: none;
    }
  }
  @keyframes analy-sweep {
    0% {
      top: -90rpx;
    }
    100% {
      top: 100%;
    }
  }
  // 旋转外环：双弧,暗示"运算中"
  .analy-ring {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    border: 3rpx transparent solid;
    background:
      linear-gradient(#fff, #fff) padding-box,
      conic-gradient(
          from 0deg,
          transparent 0 62%,
          var(--g4) 78%,
          var(--g5) 92%,
          transparent 100%
        )
        border-box;
    -webkit-mask: radial-gradient(
      farthest-side,
      transparent calc(100% - 3rpx),
      #000 calc(100% - 3rpx)
    );
    mask: radial-gradient(
      farthest-side,
      transparent calc(100% - 3rpx),
      #000 calc(100% - 3rpx)
    );
    animation: ring-spin 1.6s linear infinite;
  }
  @keyframes ring-spin {
    to {
      transform: rotate(360deg);
    }
  }
  .analy-num {
    font-size: 72rpx;
    font-weight: 900;
    color: var(--ink);
    letter-spacing: -2rpx;
    line-height: 1;

    .analy-num-unit {
      font-size: 30rpx;
      font-weight: 800;
      color: var(--g5);
      margin-left: 4rpx;
    }
  }
  .analy-bar {
    width: 440rpx;
    height: 10rpx;
    border-radius: 999rpx;
    background: var(--g2);
    margin: 24rpx 0 32rpx;
    overflow: hidden;

    .analy-bar-fill {
      height: 100%;
      border-radius: 999rpx;
      @include sj-brand-gradient;
      box-shadow: 0 0 12rpx rgba(37, 204, 93, 0.5);
      transition: width 0.2s linear;
    }
  }
  .analy-lines {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10rpx;
    min-height: 96rpx;

    // 阶段文案切换：上滑淡入
    .analy-line {
      font-size: 30rpx;
      font-weight: 800;
      color: var(--ink);
      animation: line-up 0.4s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .analy-sub {
      font-size: 22rpx;
      color: var(--ink3);
    }
  }
  @keyframes line-up {
    from {
      opacity: 0;
      transform: translateY(14rpx);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  .analy-steps {
    display: flex;
    gap: 32rpx;
    margin-top: 12rpx;

    .analy-step {
      display: flex;
      align-items: center;
      gap: 8rpx;
      font-size: 20rpx;
      color: var(--ink4);
      transition: color 0.3s ease;

      .analy-step-dot {
        width: 10rpx;
        height: 10rpx;
        border-radius: 50%;
        background: var(--ink4);
        transition: all 0.3s ease;
      }
      &.on {
        color: var(--ink3);

        .analy-step-dot {
          background: var(--g4);
          box-shadow: 0 0 8rpx rgba(37, 204, 93, 0.5);
        }
      }
      &.done {
        color: var(--g5);

        .analy-step-dot {
          background: var(--g5);
        }
      }
    }
  }

  // ═══════════ ③ 识别失败 ═══════════
  .fail-body {
    margin: auto 56rpx 48rpx;
    padding: 56rpx 44rpx;
    border-radius: var(--radius-xl);
    @include sj-glass;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    animation: stage-in 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;

    .fail-icon {
      width: 132rpx;
      height: 132rpx;
      border-radius: 50%;
      background: var(--red-bg);
      border: 2rpx solid rgba(255, 107, 107, 0.35);
      @include sj-flex-center;
      margin-bottom: 32rpx;
      animation: fail-pulse 2.2s ease-in-out infinite;

      // CSS 画的警告三角
      .fail-bang {
        width: 0;
        height: 0;
        border-left: 34rpx solid transparent;
        border-right: 34rpx solid transparent;
        border-bottom: 58rpx solid var(--red-soft);
        position: relative;

        &::after {
          content: '';
          position: absolute;
          left: -4rpx;
          top: 26rpx;
          width: 8rpx;
          height: 20rpx;
          border-radius: 4rpx;
          background: #fff;
        }
      }
    }
    .fail-title {
      font-size: 34rpx;
      font-weight: 800;
      color: var(--ink);
    }
    .fail-reason {
      font-size: 24rpx;
      color: var(--ink3);
      margin-top: 14rpx;
      line-height: 1.5;
      max-width: 480rpx;
    }
    .fail-actions {
      display: flex;
      flex-direction: column;
      gap: 20rpx;
      margin-top: 48rpx;
      width: 100%;
    }
  }
  @keyframes fail-pulse {
    0%,
    100% {
      box-shadow: 0 0 0 0 rgba(255, 107, 107, 0.22);
    }
    50% {
      box-shadow: 0 0 0 22rpx rgba(255, 107, 107, 0);
    }
  }

  // ═══════════ ④ 成功态 ═══════════
  .ok-scroll {
    flex: 1;
    min-height: 0;
    padding: 8rpx 32rpx 0;
  }
  // 票据图卡(视差)
  .receipt-card {
    border-radius: var(--radius-xl);
    overflow: hidden;
    background: #fff;
    border: 2rpx solid var(--g2);
    box-shadow: 0 6rpx 24rpx rgba(31, 41, 55, 0.08);
    animation: card-in 0.6s cubic-bezier(0.22, 1, 0.36, 1) both;

    .receipt-media {
      position: relative;
      width: 100%;
      height: 340rpx;
      overflow: hidden;

      // 视差层：比容器高,向下平移时露出的仍是图
      .receipt-parallax {
        position: absolute;
        left: 0;
        right: 0;
        top: -40rpx;
        bottom: -40rpx;
        will-change: transform;
      }
      .receipt-img {
        width: 100%;
        height: 100%;
      }
      .receipt-shade {
        position: absolute;
        inset: 0;
        background: linear-gradient(180deg, transparent 55%, rgba(15, 28, 20, 0.45));
      }
      .receipt-badge {
        position: absolute;
        top: 20rpx;
        left: 20rpx;
        display: flex;
        align-items: center;
        gap: 8rpx;
        padding: 8rpx 20rpx;
        border-radius: 999rpx;
        background: var(--g5);
        box-shadow: 0 4rpx 16rpx rgba(37, 204, 93, 0.4);

        text {
          font-size: 20rpx;
          font-weight: 800;
          color: #fff;
          letter-spacing: 1rpx;
        }
        &::before {
          content: '';
          width: 10rpx;
          height: 10rpx;
          border-radius: 50%;
          background: #fff;
        }
      }
    }
  }
  @keyframes card-in {
    from {
      opacity: 0;
      transform: translateY(36rpx) scale(0.97);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  // 数据卡
  .field-card {
    margin-top: 24rpx;
    padding: 12rpx 28rpx 32rpx;
    border-radius: var(--radius-xl);
    @include sj-glass;
    animation: card-in 0.6s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both;

    .field-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      padding: 20rpx 4rpx 8rpx;

      .field-head-title {
        font-size: 28rpx;
        font-weight: 800;
        color: var(--ink);
      }
      .field-head-sub {
        font-size: 20rpx;
        color: var(--ink4);
      }
    }
    .field {
      padding-top: 8rpx;
    }
    .field-label {
      display: block;
      font-size: 22rpx;
      font-weight: 700;
      letter-spacing: 2rpx;
      color: var(--ink4);
      padding: 18rpx 4rpx 12rpx;
    }
    .field-empty {
      display: block;
      text-align: center;
      font-size: 24rpx;
      color: var(--ink4);
      padding: 20rpx 0;
    }
    // 输入类：统一浅玻璃底
    .field-input {
      width: 100%;
      height: 88rpx;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.85);
      border: 2rpx solid var(--g2);
      padding: 0 28rpx;
      font-size: 30rpx;
      font-weight: 700;
      color: var(--ink);
      transition: border-color 0.2s ease, background 0.2s ease;

      &--amount {
        font-size: 46rpx;
        font-weight: 900;
        letter-spacing: -1rpx;
        color: var(--g5);
      }
    }
    .field-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 88rpx;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.85);
      border: 2rpx solid var(--g2);
      padding: 0 28rpx;

      .field-row-text {
        font-size: 30rpx;
        font-weight: 700;
        color: var(--ink);
      }
      .field-row-arrow {
        font-size: 40rpx;
        color: var(--ink4);
        line-height: 1;
      }
    }
    .chip-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 16rpx;
    }
    // 分类/账本芯片
    .chip {
      display: flex;
      align-items: center;
      gap: 10rpx;
      padding: 16rpx 24rpx;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.75);
      border: 2rpx solid var(--g2);
      font-size: 24rpx;
      font-weight: 600;
      color: var(--ink3);
      cursor: pointer;
      transition: transform 0.18s cubic-bezier(0.34, 1.4, 0.64, 1),
        background 0.2s ease, border-color 0.2s ease, color 0.2s ease;

      .chip-icon {
        font-size: 30rpx;
      }
      &.active {
        background: rgba(37, 204, 93, 0.12);
        border-color: var(--g5);
        color: var(--ink);
        transform: scale(1.04);
        box-shadow: 0 6rpx 20rpx rgba(37, 204, 93, 0.2);
      }
      &--press {
        transform: scale(0.94);
      }
    }
    .ledger-scroll {
      white-space: nowrap;
    }
    .ledger-row {
      display: inline-flex;
      gap: 16rpx;
      padding-bottom: 6rpx;
    }
  }

  // 底部固定操作栏
  .ok-dock {
    flex-shrink: 0;
    display: flex;
    gap: 20rpx;
    padding: 20rpx 32rpx;
    padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
    background: rgba(255, 255, 255, 0.92);
    border-top: 2rpx solid var(--g2);
    backdrop-filter: blur(24rpx);
    -webkit-backdrop-filter: blur(24rpx);
  }

  // ═══════════ 通用按钮 ═══════════
  .btn {
    flex: 1;
    height: 96rpx;
    border-radius: var(--radius-lg);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 30rpx;
    font-weight: 800;
    letter-spacing: 1rpx;
    cursor: pointer;
    transition: transform 0.16s cubic-bezier(0.34, 1.4, 0.64, 1),
      opacity 0.2s ease;

    &--press {
      transform: scale(0.96);
    }
    &--primary {
      @include sj-brand-gradient;
      color: #fff;
      box-shadow: 0 8rpx 28rpx rgba(37, 204, 93, 0.3);

      &.loading {
        opacity: 0.7;
        pointer-events: none;
      }
    }
    &--ghost {
      background: rgba(255, 255, 255, 0.85);
      border: 2rpx solid var(--g2);
      color: var(--ink2);
    }
  }

  .scroll-bottom-gap {
    height: 48rpx;
  }
}
</style>
