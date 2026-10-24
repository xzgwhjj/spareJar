import App from './App'

// #ifndef VUE3
import Vue from 'vue'
import './uni.promisify.adaptor'
import Toast from '@/components/Toast.vue'
import '@/utils/toast.js' // 副作用：覆盖 uni.showToast，使全局走自定义组件
Vue.config.productionTip = false
App.mpType = 'app'
Vue.component('Toast', Toast)
const app = new Vue({
  ...App
})
app.$mount()
// #endif

// #ifdef VUE3
import { createSSRApp } from 'vue'
import AmountKeyboard from '@/components/AmountKeyboard.vue'
import Toast from '@/components/Toast.vue'
import '@/utils/toast.js' // 副作用：覆盖 uni.showToast，使全局走自定义组件
export function createApp() {
  const app = createSSRApp(App)
  // 全局注册数字键盘，供所有页面模板直接使用 <amount-keyboard />
  app.component('AmountKeyboard', AmountKeyboard)
  // 全局注册自定义 Toast（含事件监听与渲染）
  app.component('Toast', Toast)
  return {
    app
  }
}
// #endif