// 全局提示中心：覆盖 uni.showToast / uni.hideToast / uni.showLoading / uni.hideLoading（含 wx.* 同名 API），
// 使全项目调用自动走页面里的 <Toast />（液态玻璃堆叠通知）组件。
// 调用方式保持不变：uni.showToast({ title, icon, duration })、uni.showLoading({ title, mask })、uni.hideLoading()。

let lastOptions = null

export function showToast(options) {
  lastOptions = options
  uni.$emit('app:toast', options)
  return options
}

export function hideToast() {
  lastOptions = null
  uni.$emit('app:toast-hide')
}

export function showLoading(options) {
  uni.$emit('app:loading', options)
  return options
}

export function hideLoading() {
  uni.$emit('app:loading-hide')
}

// 便捷写法：toast('已保存') / toast('请先登录', 'none')
export function toast(title, icon = 'none') {
  return showToast({ title, icon })
}

// 供 <Toast /> 在挂载时补放启动早期的提示
export function consumeLastToast() {
  const o = lastOptions
  lastOptions = null
  return o
}

// 覆盖原生，使所有调用路由到自定义组件。
// 直接赋值失败（个别运行环境为只读属性）时，用 defineProperty 强制覆盖。
function override(target, name, value) {
  try {
    target[name] = value
  } catch (e) {
    try {
      Object.defineProperty(target, name, {
        value,
        writable: true,
        configurable: true,
      })
    } catch (e2) {
      console.warn('[toast] 无法覆盖 ' + name + '，回退原生', e2)
    }
  }
}

function installToastOverride() {
  override(uni, 'showToast', showToast)
  override(uni, 'hideToast', hideToast)
  override(uni, 'showLoading', showLoading)
  override(uni, 'hideLoading', hideLoading)
  // 微信端个别代码直接用 wx.*（如隐私协议授权 stores/privacy.js）
  if (typeof wx !== 'undefined' && wx) {
    override(wx, 'showToast', showToast)
    override(wx, 'hideToast', hideToast)
    override(wx, 'showLoading', showLoading)
    override(wx, 'hideLoading', hideLoading)
  }
}
installToastOverride()
