<template>
  <view class="house-lottie" data-cmp="HouseLottie">
    <canvas type="2d" id="houseCanvas" class="house-canvas" />
  </view>
</template>

<script setup>
import { loadAnimation, setup } from "lottie-miniprogram";
import { getCurrentInstance, onMounted, onUnmounted } from "vue";
import { cdn } from "@/utils/cdn.js";

// 动画资源（远程 CDN，循环专用：ip=0 / op=97）
const CDN_LOTTIE_URL = cdn("/app_static/lotties/lottie_btn_loop.json");

// 直接整段循环：由 loop:true 按资源自身 ip~op 播放，不写死帧号
const PLAY_SPEED = 0.75; // 1 = 原速，按需要调

const instance = getCurrentInstance();
let anim = null;
let loadPromise = null;

function setSpeed(v) {
  if (!anim) return;
  if (anim.setSpeed) anim.setSpeed(v);
  else anim.speed = v;
}

async function initLottie() {
  if (anim || loadPromise) return;

  loadPromise = new Promise((resolve) => {
    uni
      .createSelectorQuery()
      .in(instance.proxy || instance)
      .select("#houseCanvas")
      .fields({ node: true, size: true })
      .exec(async (res) => {
        if (!res || !res[0] || !res[0].node) {
          resolve(false);
          return;
        }
        const canvas = res[0].node;
        const ctx = canvas.getContext("2d");
        const info =
          (uni.getWindowInfo && uni.getWindowInfo()) || uni.getSystemInfoSync();
        const dpr = info.pixelRatio || 1;
        canvas.width = res[0].width * dpr;
        canvas.height = res[0].height * dpr;

        // 必须先 setup 注入小程序 canvas 适配环境
        setup(canvas);

        let animationData = null;
        try {
          const req = await new Promise((resolve, reject) => {
            uni.request({
              url: CDN_LOTTIE_URL,
              method: "GET",
              success: resolve,
              fail: reject,
            });
          });
          animationData = req.data;
        } catch (e) {
          console.error("[HouseLottie] 远程 Lottie 加载失败:", e);
          resolve(false);
          return;
        }
        if (!animationData) {
          console.error("[HouseLottie] 远程 Lottie 返回为空");
          resolve(false);
          return;
        }

        anim = loadAnimation({
          loop: true,
          autoplay: true,
          animationData,
          rendererSettings: { context: ctx },
        });

        anim.addEventListener("DOMLoaded", () => {
          setSpeed(PLAY_SPEED);
        });

        resolve(true);
      });
  });

  return loadPromise;
}

function destroyLottie() {
  if (anim) {
    anim.destroy();
    anim = null;
  }
  loadPromise = null;
}

onMounted(() => {
  initLottie();
});
onUnmounted(() => {
  destroyLottie();
});
</script>

<style scoped>
/* 尺寸完全由父容器决定（BudgetGaugeCard 的 .jar-anim 提供正方形边长），
   这里不要再写死 rpx，否则父组件怎么改都不会变小 */
.house-lottie {
  width: 100%;
  height: 100%;
}
.house-canvas {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
