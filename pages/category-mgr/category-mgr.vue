<template>
  <view class="cat-page" data-cmp="CategoryMgr">
    <PageHeader title="分类管理" @back="goBack" />

    <!-- 支出/收入 Tab -->
    <view class="type-tabs">
      <view
        class="type-tab"
        :class="{ active: currentType === 'expense' }"
        @click="switchType('expense')"
      >
        <text>支出</text>
      </view>
      <view
        class="type-tab"
        :class="{ active: currentType === 'income' }"
        @click="switchType('income')"
      >
        <text>收入</text>
      </view>
    </view>

    <scroll-view class="page-scroll" scroll-y enhanced :show-scrollbar="false">
      <view v-if="loading" class="empty-tip"><text>加载中…</text></view>

      <view v-else-if="!visibleCats.length" class="empty-tip"><text>暂无分类</text></view>

      <view v-else :key="currentType" class="cat-list">
      <view
        v-for="(cat, idx) in visibleCats"
        :key="cat._id"
        class="cat-row-wrap"
        :class="{ hidden: cat.is_hidden }"
      >
        <view
          class="cat-row"
          :style="{ animationDelay: Math.min(idx, 8) * 40 + 'ms' }"
        >
          <image class="cat-row-bg" :src="PICKER_BG" mode="scaleToFill" />
          <image
            v-if="cat.icon_type === 'image' && cat.icon_url"
            class="cat-icon-img"
            :src="iconDisplay(cat.icon_url)"
            mode="aspectFill"
          />
          <text v-else class="cat-icon">{{ cat.icon }}</text>
          <view class="cat-info">
            <text class="cat-name">{{ cat.name }}</text>
            <view class="cat-tags">
              <text v-if="cat.is_system" class="tag tag-sys">系统</text>
              <text v-else class="tag tag-custom">自定义</text>
              <text v-if="cat.is_hidden" class="tag tag-hidden">已隐藏</text>
              <text v-if="cat.usage_count > 0" class="tag tag-usage"
                >{{ cat.usage_count }} 笔账目</text
              >
            </view>
          </view>

          <view class="cat-actions">
            <!-- 排序：仅自定义，整 type 内上下移 -->
            <template v-if="!cat.is_system">
              <view
                class="act-btn"
                :class="{ disabled: isFirst(idx) }"
                @click="move(idx, -1)"
                ><text>↑</text></view
              >
              <view
                class="act-btn"
                :class="{ disabled: isLast(idx) }"
                @click="move(idx, 1)"
                ><text>↓</text></view
              >
            </template>
            <!-- 预置分类与自定义分类都可编辑（改名/换图标） -->
            <view class="act-btn" @click="openEdit(cat)">
              <image class="act-icon" :src="ICON_EDIT" mode="aspectFit" />
            </view>
            <!-- 预置分类不可删除 -->
            <view
              v-if="!cat.is_system"
              class="act-btn act-danger"
              @click="openDelete(cat)"
            >
              <image class="act-icon" :src="ICON_DELETE" mode="aspectFit" />
            </view>
            <view class="act-btn" @click="toggleHide(cat)">
              <image
                class="act-icon"
                :src="cat.is_hidden ? ICON_VISIBILITY_SHOW : ICON_VISIBILITY_HIDE"
                mode="aspectFit"
              />
            </view>
          </view>
        </view>
      </view>
      </view>

      <view style="height: 200rpx" />
    </scroll-view>

    <!-- 固定底部「添加分类」操作栏 -->
    <GlassActionBar text="＋ 添加分类" @tap="openCreate" />

    <!-- 新建/编辑弹窗（复用 BottomSheetModal） -->
    <BottomSheetModal
      :show="editSheetOpen"
      :title="editingCat ? '编辑分类' : '新建分类'"
      title-align="left"
      @close="editSheetOpen = false"
    >
      <text class="form-label">名称</text>
      <input
        class="sheet-input"
        v-model="form.name"
        maxlength="32"
        placeholder="如：奶茶、打车"
      />

      <text class="form-label" style="margin-top: 28rpx">简介 / 备注（可选）</text>
      <textarea
        class="sheet-input desc-input"
        v-model="form.desc"
        maxlength="100"
        placeholder="补充这个分类的说明，可在贴纸详情中查看"
        auto-height
      />

      <text class="form-label" style="margin-top: 28rpx">图标</text>
      <view class="emoji-grid">
        <view
          v-for="em in EMOJIS"
          :key="em"
          class="emoji-cell"
          :class="{ active: form.icon_type !== 'image' && form.icon === em }"
          @click="pickEmoji(em)"
          ><text>{{ em }}</text></view
        >
      </view>

      <view class="icon-upload">
        <view class="upload-cell" @click="chooseIcon">
          <image
            v-if="form.icon_type === 'image' && form.icon_url"
            class="upload-prev"
            :src="iconDisplay(form.icon_url)"
            mode="aspectFill"
          />
          <text v-else class="upload-plus">＋</text>
          <text class="upload-txt">{{
            form.icon_type === "image" ? "更换图片" : "上传图片"
          }}</text>
        </view>
        <text v-if="form.icon_type === 'image'" class="upload-clear" @click="clearIcon"
          >移除</text
        >
      </view>

      <template #footer>
        <view class="edit-footer">
          <view class="save-btn" @click="saveEdit"
            ><text>{{ editingCat ? "保存" : "创建" }}</text></view
          >
        </view>
      </template>
    </BottomSheetModal>

    <!-- 删除/合并弹窗 -->
    <view v-if="deleteSheetOpen" class="sheet-overlay" @click="deleteSheetOpen = false">
      <view class="sheet-panel" @click.stop>
        <view class="sheet-handle"><view class="handle-bar" /></view>
        <text class="sheet-title">删除分类</text>

        <view v-if="deletingCat && deletingCat.usage_count > 0" class="merge-tip">
          <text>该分类下有 {{ deletingCat.usage_count }} 笔账目，请选择处理方式：</text>
        </view>
        <view v-else class="merge-tip">
          <text>确认删除该自定义分类？此操作不可恢复。</text>
        </view>

        <template v-if="deletingCat && deletingCat.usage_count > 0">
          <view class="mode-list">
            <view
              class="mode-item"
              :class="{ active: delMode === 'keep' }"
              @click="delMode = 'keep'"
            >
              <view class="mode-main">
                <text class="mode-name">保留账单，仅删除分类</text>
                <text class="mode-desc"
                  >账目仍显示为该分类，只是分类不再出现在选择列表</text
                >
              </view>
              <text v-if="delMode === 'keep'" class="mode-check">✓</text>
            </view>
            <view
              class="mode-item"
              :class="{ active: delMode === 'merge' }"
              @click="delMode = 'merge'"
            >
              <view class="mode-main">
                <text class="mode-name">转移到其他分类</text>
                <text class="mode-desc">账目与贴纸转移到目标分类，账单保留</text>
              </view>
              <text v-if="delMode === 'merge'" class="mode-check">✓</text>
            </view>
            <view
              class="mode-item"
              :class="{ active: delMode === 'purge' }"
              @click="delMode = 'purge'"
            >
              <view class="mode-main">
                <text class="mode-name">连同账单一并删除</text>
                <text class="mode-desc"
                  >同时删除这
                  {{ deletingCat.usage_count }} 笔账目，相关金额会同步回滚</text
                >
              </view>
              <text v-if="delMode === 'purge'" class="mode-check">✓</text>
            </view>
          </view>

          <view v-if="delMode === 'merge'" class="merge-list">
            <view
              v-for="t in mergeTargets"
              :key="t._id"
              class="merge-item"
              :class="{ active: mergeTargetId === t._id }"
              @click="mergeTargetId = t._id"
            >
              <image
                v-if="t.icon_type === 'image' && t.icon_url"
                class="merge-icon-img"
                :src="iconDisplay(t.icon_url)"
                mode="aspectFill"
              />
              <text v-else class="merge-icon">{{ t.icon }}</text>
              <text class="merge-name">{{ t.name }}</text>
              <text v-if="mergeTargetId === t._id" class="merge-check">✓</text>
            </view>
            <view v-if="!mergeTargets.length" class="merge-empty"
              ><text>无其他可选分类</text></view
            >
          </view>
        </template>

        <view class="save-btn danger" @click="confirmDelete"><text>确认删除</text></view>
      </view>
    </view>
  </view>
  <Toast />
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { onShow as uniOnShow } from "@dcloudio/uni-app";
import { useUserStore } from "@/stores/user.js";
import { requireLogin } from "@/utils/guard.js";
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  reorderCategories,
} from "@/api/sparejar.js";
import { cdn, createCloudImageResolver, resolveCover } from "@/utils/cdn.js";
const PICKER_BG = cdn("/app_static/images/icon_picker_bg2.png?v=20261223");
const ICON_EDIT = cdn("/app_static/images/icon_edit.png?v=20261217");
const ICON_DELETE = cdn("/app_static/images/icon_delete.png?v=20261217");
const ICON_VISIBILITY_SHOW = cdn(
  "/app_static/images/icon_visibility_show.png?v=20261217"
);
const ICON_VISIBILITY_HIDE = cdn(
  "/app_static/images/icon_visibility_hide.png?v=20261217"
);
import PageHeader from "@/components/PageHeader.vue";
import GlassActionBar from "@/components/GlassActionBar.vue";
import BottomSheetModal from "@/components/BottomSheetModal.vue";

const userStore = useUserStore();
// cloud:// 需解析成临时 URL 才能被 <image> 渲染；onShow 重新解析以撑过切后台过期
const cloud = createCloudImageResolver();
// /app_static/... 相对路径先拼 CDN 域名，cloud:// 再换临时链，完整 URL 原样返回
function iconDisplay(v) {
  return cloud.display(resolveCover(v));
}
function resolveIcons() {
  const ids = [form.value.icon_url, ...(cats.value || []).map((c) => c.icon_url)].filter(
    Boolean
  );
  cloud.resolve(ids);
}
uniOnShow(resolveIcons);

const currentType = ref("expense");
const cats = ref([]);
const loading = ref(false);

/** 当前 type 下所有分类，按 sort_order 平铺（不再按 group 折叠） */
const visibleCats = computed(() => {
  return cats.value
    .filter((c) => c.type === currentType.value)
    .slice()
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
});

/** 删除时的合并目标：同 type、非自身、未隐藏 */
const deletingCat = ref(null);
const mergeTargetId = ref("");
const mergeTargets = computed(() => {
  if (!deletingCat.value) return [];
  return cats.value.filter((c) => c._id !== deletingCat.value._id && !c.is_hidden);
});

const editSheetOpen = ref(false);
const deleteSheetOpen = ref(false);
const editingCat = ref(null);
const form = ref({ name: "", desc: "", icon: "📦", icon_type: "emoji", icon_url: "" });

const EMOJIS = [
  "🍜",
  "🥡",
  "🧋",
  "🛒",
  "🏪",
  "🚌",
  "🚕",
  "⛽",
  "🅿️",
  "📞",
  "📦",
  "🏠",
  "🏦",
  "🚗",
  "💧",
  "💡",
  "🔥",
  "🏢",
  "🌐",
  "📱",
  "👕",
  "👟",
  "💇",
  "💄",
  "🛋️",
  "🍳",
  "📱",
  "✈️",
  "🏨",
  "🎬",
  "🎮",
  "🏋️",
  "🎨",
  "🐱",
  "📚",
  "🏥",
  "💊",
  "🩺",
  "🛡️",
  "🦷",
  "🎓",
  "📖",
  "💻",
  "📝",
  "👶",
  "🧧",
  "🍻",
  "🎁",
  "💰",
  "📈",
];

async function load() {
  if (!userStore.state.uid) return;
  loading.value = true;
  try {
    // 一次取支出+收入全量，切 Tab 时纯本地过滤，无需重新请求、也不闪「加载中」
    const res = await listCategories({ include_hidden: true });
    cats.value = res || [];
    // 同步刷新记账页可用的分类（不含隐藏）
    await userStore.loadCategories(false);
    resolveIcons(); // 解析分类图标（cloud:// → 临时 URL）
  } catch (err) {
    uni.showToast({ title: (err && err.message) || "加载失败", icon: "none" });
  } finally {
    loading.value = false;
  }
}

function switchType(t) {
  if (currentType.value === t) return;
  currentType.value = t;
  editSheetOpen.value = false;
  deleteSheetOpen.value = false;
}

function goBack() {
  uni.navigateBack({
    delta: 1,
    fail: () => uni.switchTab({ url: "/pages/profile/profile" }),
  });
}

function openCreate() {
  editingCat.value = null;
  form.value = { name: "", desc: "", icon: "📦", icon_type: "emoji", icon_url: "" };
  editSheetOpen.value = true;
}

function openEdit(cat) {
  editingCat.value = cat;
  form.value = {
    name: cat.name,
    desc: cat.desc || "",
    icon: cat.icon || "📦",
    icon_type: cat.icon_type || "emoji",
    icon_url: cat.icon_url || "",
  };
  editSheetOpen.value = true;
}

// 选 emoji 图标（切回 emoji 类型，清空自定义图标）
function pickEmoji(em) {
  form.value.icon = em;
  form.value.icon_type = "emoji";
  form.value.icon_url = "";
}
// 上传自定义图标：选图 → 传 uniCloud → 写入 icon_url
const iconUploading = ref(false);
async function chooseIcon() {
  let imgPath = "";
  try {
    const res = await uni.chooseImage({
      count: 1,
      sizeType: ["compressed"],
      sourceType: ["album", "camera"],
    });
    imgPath = (res.tempFilePaths && res.tempFilePaths[0]) || "";
  } catch (_e) {
    return; // 用户取消
  }
  if (!imgPath) return;
  iconUploading.value = true;
  uni.showLoading({ title: "上传中…", mask: true });
  try {
    const ext = (imgPath.split(".").pop() || "png").split("?")[0].toLowerCase();
    const cloudPath = `cat-icons/${
      userStore.state.uid || "anon"
    }/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const up = await uniCloud.uploadFile({ filePath: imgPath, cloudPath });
    const fileID = (up && up.fileID) || "";
    const url = fileID || (up && up.url) || "";
    if (url) {
      form.value.icon_type = "image";
      form.value.icon_url = url;
      cloud.resolve([url]); // cloud:// → 临时 URL 供 <image> 渲染
    } else {
      uni.showToast({ title: "上传失败，请重试", icon: "none" });
    }
  } catch (err) {
    uni.showToast({ title: (err && err.message) || "上传失败", icon: "none" });
  } finally {
    iconUploading.value = false;
    uni.hideLoading();
  }
}
// 移除自定义图标，回退到 emoji
function clearIcon() {
  form.value.icon_type = "emoji";
  form.value.icon_url = "";
}

async function saveEdit() {
  const name = (form.value.name || "").trim();
  if (!name) {
    uni.showToast({ title: "请输入分类名称", icon: "none" });
    return;
  }
  try {
    const isImage = form.value.icon_type === "image";
    const iconUrl = isImage ? form.value.icon_url || "" : "";
    if (editingCat.value) {
      await updateCategory(editingCat.value._id, {
        name,
        desc: (form.value.desc || "").trim(),
        icon: form.value.icon,
        icon_type: form.value.icon_type || "emoji",
        icon_url: iconUrl,
      });
    } else {
      await createCategory({
        type: currentType.value,
        name,
        desc: (form.value.desc || "").trim(),
        icon: form.value.icon,
        icon_type: form.value.icon_type || "emoji",
        icon_url: iconUrl,
      });
    }
    editSheetOpen.value = false;
    uni.showToast({ title: "已保存", icon: "success" });
    await load();
  } catch (err) {
    uni.showToast({ title: (err && err.message) || "保存失败", icon: "none" });
  }
}

async function toggleHide(cat) {
  // 乐观更新：立即切换本地状态触发过渡动画，后台异步同步，失败再回滚
  const next = !cat.is_hidden;
  cat.is_hidden = next;
  try {
    await updateCategory(cat._id, { is_hidden: next });
  } catch (err) {
    cat.is_hidden = !next;
    uni.showToast({ title: (err && err.message) || "操作失败", icon: "none" });
  }
}

function isFirst(idx) {
  return idx === 0;
}
function isLast(idx) {
  return idx === visibleCats.value.length - 1;
}

async function move(idx, dir) {
  if (dir < 0 && idx === 0) return;
  if (dir > 0 && idx === visibleCats.value.length - 1) return;
  const list = visibleCats.value.slice();
  const tmp = list[idx];
  list[idx] = list[idx + dir];
  list[idx + dir] = tmp;
  const orderedIds = list.map((c) => c._id);
  try {
    await reorderCategories(currentType.value, orderedIds);
    await load();
  } catch (err) {
    uni.showToast({ title: (err && err.message) || "排序失败", icon: "none" });
  }
}

const delMode = ref("keep"); // 'keep' 保留账单 | 'merge' 转移 | 'purge' 连同账单删除

function openDelete(cat) {
  if (cat.is_system) {
    uni.showToast({ title: "预置分类不可删除", icon: "none" });
    return;
  }
  deletingCat.value = cat;
  mergeTargetId.value = "";
  delMode.value = "keep";
  deleteSheetOpen.value = true;
}

async function confirmDelete() {
  const cat = deletingCat.value;
  if (!cat) return;
  const hasTx = (cat.usage_count || 0) > 0;
  const mode = hasTx ? delMode.value : "merge";
  if (hasTx && mode === "merge" && !mergeTargetId.value) {
    uni.showToast({ title: "请选择目标分类", icon: "none" });
    return;
  }
  try {
    await deleteCategory(cat._id, mode === "merge" ? mergeTargetId.value : null, {
      mode,
    });
    deleteSheetOpen.value = false;
    uni.showToast({ title: "已删除", icon: "success" });
    await load();
  } catch (err) {
    uni.showToast({ title: (err && err.message) || "删除失败", icon: "none" });
  }
}

onMounted(() => {
  if (!requireLogin("/pages/category-mgr/category-mgr")) return;
  load();
});
</script>

<style scoped lang="scss">
.cat-page {
  @include sj-theme-css-vars;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  position: relative; // 作底部悬浮栏 absolute 定位参照，锁视口高度才不会随内容滚到底
  background: linear-gradient(180deg, rgba(228, 245, 253, 0.2), rgba(247, 251, 253, 0.1));
  display: flex;
  flex-direction: column;
}
.type-tabs {
  display: flex;
  gap: 16rpx;
  padding: 0 32rpx 24rpx;
}
.type-tab {
  flex: 1;
  text-align: center;
  padding: 20rpx;
  border-radius: 28rpx;
  background: rgba(255, 255, 255, 0.6);
  border: 2rpx solid var(--g2);
  font-size: 28rpx;
  font-weight: 700;
  color: var(--ink3);
  cursor: pointer;
  &.active {
    background: linear-gradient(135deg, var(--g4), var(--g5));
    color: #fff;
    border-color: transparent;
  }
}

.page-scroll {
  flex: 1;
  min-height: 0;
  padding: 0 32rpx;
}
.empty-tip {
  text-align: center;
  color: var(--ink4);
  font-size: 26rpx;
  padding: 80rpx 0;
}

/* 切 Tab 时列表逐行错峰淡入上滑 */
@keyframes cat-row-in {
  from {
    opacity: 0;
    transform: translateY(24rpx) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
.cat-row-wrap {
  position: relative;
  margin-bottom: 24rpx;
  transition: opacity 0.28s ease, transform 0.28s cubic-bezier(0.25, 0.8, 0.25, 1),
    filter 0.28s ease;
  transform-origin: center center;
  &.hidden {
    opacity: 0.5;
    transform: scale(0.97);
    filter: grayscale(0.35);
  }
}
.cat-row {
  position: relative;
  z-index: 1;
  animation: cat-row-in 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 24rpx 28rpx;
  border-radius: 32rpx;
  overflow: hidden;
  border: 0;
  background: #fff;
}
/* 铺满整行的纸纹背景图：bg2 本身为暖灰白，压低透明度叠在纯白底上只留淡淡纹理 */
.cat-row-bg {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  opacity: 0.2;
  filter: brightness(1.3);
  pointer-events: none;
}
.cat-icon {
  position: relative;
  z-index: 1;
  font-size: 48rpx;
  width: 64rpx;
  text-align: center;
}
.cat-icon-img {
  position: relative;
  z-index: 1;
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
}
.cat-info {
  position: relative;
  z-index: 1;
  flex: 1;
}
.cat-name {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--ink);
  display: block;
}
.cat-tags {
  display: flex;
  gap: 12rpx;
  margin-top: 8rpx;
  flex-wrap: wrap;
}
.tag {
  font-size: 20rpx;
  padding: 2rpx 12rpx;
  border-radius: 12rpx;
  font-weight: 600;
  &.tag-sys {
    background: var(--g1);
    color: var(--g6);
  }
  &.tag-custom {
    background: var(--g1);
    color: var(--g5);
  }
  &.tag-hidden {
    background: var(--g0);
    color: var(--ink4);
  }
  &.tag-usage {
    background: var(--amber-bg);
    color: var(--amber);
  }
}

.cat-actions {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.act-btn {
  width: 60rpx;
  height: 60rpx;
  border-radius: 18rpx;
  background: transparent;
  border: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  cursor: pointer;
  &.disabled {
    opacity: 0.35;
    pointer-events: none;
  }
  &.act-danger {
    background: transparent;
  }
}
.act-icon {
  width: 40rpx;
  height: 40rpx;
}

/* Sheet */
.sheet-overlay {
  position: fixed;
  inset: 0;
  background: linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.58) 0%,
      rgba(255, 255, 255, 0.4) 45%,
      rgba(216, 236, 255, 0.5) 100%
    ),
    rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(2rpx) saturate(135%) contrast(1.02);
  -webkit-backdrop-filter: blur(2rpx) saturate(135%) contrast(1.02);
  z-index: 300;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.sheet-panel {
  width: 100%;
  max-width: 960rpx;
  max-height: 88vh;
  overflow-y: auto;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.98),
    rgba(247, 251, 253, 0.96)
  );
  border-radius: 48rpx 48rpx 0 0;
  padding: 0 40rpx 60rpx;
}
.sheet-handle {
  display: flex;
  justify-content: center;
  padding: 24rpx 0 16rpx;
}
.handle-bar {
  width: 76rpx;
  height: 8rpx;
  border-radius: 6rpx;
  background: rgba(var(--brand-rgb), 0.25);
}
.sheet-title {
  font-size: 34rpx;
  font-weight: 700;
  color: var(--ink);
  display: block;
  margin-bottom: 24rpx;
}
.form-label {
  font-size: 24rpx;
  color: var(--ink3);
  font-weight: 600;
  display: block;
  margin-bottom: 16rpx;
}
.sheet-input {
  width: 100%;
  box-sizing: border-box;
  padding: 24rpx 28rpx;
  border-radius: 28rpx;
  background: rgba(255, 255, 255, 0.6);
  border: 2rpx solid var(--g2);
  font-size: 30rpx;
  color: var(--ink);
  &.desc-input {
    min-height: 144rpx;
    line-height: 1.5;
  }
}

.emoji-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 12rpx;
}
.emoji-cell {
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  border-radius: 20rpx;
  background: rgba(255, 255, 255, 0.6);
  border: 2rpx solid var(--g1);
  cursor: pointer;
  &.active {
    border-color: var(--g5);
    background: var(--g1);
  }
}

.icon-upload {
  display: flex;
  align-items: center;
  gap: 24rpx;
  margin-top: 24rpx;
}
.upload-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 144rpx;
  height: 144rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.6);
  border: 2rpx dashed var(--g5);
  cursor: pointer;
}
.upload-prev {
  width: 100%;
  height: 100%;
  border-radius: 24rpx;
}
.upload-plus {
  font-size: 52rpx;
  color: var(--g5);
  line-height: 1;
}
.upload-txt {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--ink3);
}
.upload-clear {
  font-size: 26rpx;
  color: var(--red-soft);
  text-decoration: underline;
}

.edit-footer {
  padding: 24rpx 48rpx calc(28rpx + env(safe-area-inset-bottom));
  .save-btn {
    margin-top: 0;
  }
}
.save-btn {
  width: 100%;
  padding: 28rpx;
  border-radius: 32rpx;
  background: linear-gradient(135deg, var(--g4), var(--g5));
  text-align: center;
  color: #fff;
  font-size: 28rpx;
  font-weight: 800;
  margin-top: 40rpx;
  cursor: pointer;
  &.danger {
    background: linear-gradient(135deg, #ff8a8a, #ff6b6b);
  }
}

.merge-tip {
  font-size: 26rpx;
  color: var(--ink3);
  line-height: 1.6;
  margin-bottom: 24rpx;
}
.mode-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.mode-item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 28rpx;
  border-radius: 28rpx;
  background: rgba(255, 255, 255, 0.6);
  border: 2rpx solid var(--g1);
  cursor: pointer;
  &.active {
    border-color: var(--g5);
    background: var(--g1);
  }
}
.mode-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.mode-name {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--ink);
}
.mode-desc {
  font-size: 22rpx;
  color: var(--ink4);
}
.mode-check {
  color: var(--g5);
  font-weight: 800;
}
.merge-list {
  max-height: 40vh;
  overflow-y: auto;
}
.merge-item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 28rpx;
  border-radius: 28rpx;
  background: rgba(255, 255, 255, 0.6);
  border: 2rpx solid var(--g1);
  margin-bottom: 16rpx;
  cursor: pointer;
  &.active {
    border-color: var(--g5);
    background: var(--g1);
  }
}
.merge-icon {
  font-size: 40rpx;
}
.merge-icon-img {
  width: 48rpx;
  height: 48rpx;
  border-radius: 12rpx;
}
.merge-name {
  flex: 1;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--ink);
}
.merge-check {
  color: var(--g5);
  font-weight: 800;
}
.merge-empty {
  text-align: center;
  color: var(--ink4);
  font-size: 26rpx;
  padding: 40rpx 0;
}
</style>
