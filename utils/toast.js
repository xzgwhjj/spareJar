// 自定义 Toast：覆盖原生 uni.showToast / uni.hideToast，使全项目调用自动走 <Toast /> 组件。
// 调用方式保持不变：uni.showToast({ title, icon, duration }) 或 uni.hideToast()。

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

// 覆盖原生，使所有 uni.showToast(...) 调用路由到自定义组件。
// 直接赋值失败（个别运行环境 showToast 为只读属性）时，用 defineProperty 强制覆盖。
function installToastOverride() {
  try {
    uni.showToast = showToast
  } catch (e) {
    try {
      Object.defineProperty(uni, 'showToast', {
        value: showToast,
        writable: true,
        configurable: true,
      })
    } catch (e2) {
      console.warn('[toast] 无法覆盖 uni.showToast，回退原生', e2)
    }
  }
  try {
    uni.hideToast = hideToast
  } catch (e) {
    try {
      Object.defineProperty(uni, 'hideToast', {
        value: hideToast,
        writable: true,
        configurable: true,
      })
    } catch (e2) {}
  }
}
installToastOverride()
