<template>
  <input
    :key="inputKey"
    class="num-input"
    type="digit"
    :value="displayValue"
    :style="mergedStyle"
    :focus="focused"
    :cursor="cursor"
    :placeholder="placeholder"
    :disabled="disabled"
    @input="onInput"
    @blur="onBlur"
  />
</template>

<script setup>
import { ref, computed } from 'vue';

const props = defineProps({
  // 输入文本（元），支持 v-model
  modelValue: { type: [String, Number], default: '' },
  // 上限（元），默认不限制
  max: { type: Number, default: Infinity },
  // 小数点位数，默认 2；传 0 表示仅整数
  decimals: { type: Number, default: 2 },
  placeholder: { type: String, default: '0.00' },
  disabled: { type: Boolean, default: false },
  // 透传给内部 <input> 的样式（对象）：小程序里父级 scoped class 透传到子根节点不稳定，故用 inline 保证生效
  inputStyle: { type: Object, default: () => ({}) },
});
// update:modelValue：清洗后的文本；change：{ text, yuan, fen }；clamp：被自动修正时 { reason, max }
const emit = defineEmits(['update:modelValue', 'change', 'clamp']);

// 小程序 input 在“清洗后值与上次相同”时不重渲染，用 key 强制刷新
const inputKey = ref(0);
const focused = ref(false);
const cursor = ref(-1);

const displayValue = computed(() => (props.modelValue == null ? '' : String(props.modelValue)));
const dec = computed(() => Math.max(0, Math.floor(Number(props.decimals) || 0)));

// 基础样式 + 外部定制（inline，确保在小程序里稳定生效）
const mergedStyle = computed(() => ({
  minWidth: '0',
  border: 'none',
  background: 'transparent',
  boxSizing: 'border-box',
  ...props.inputStyle,
}));

// 上限值的展示文本（按 decimals 位并去尾零）
function formatMax(max) {
  return String(Number(max.toFixed(dec.value)));
}

// 清洗：仅「数字 + 一位小数点」→ 限定位数 → 钳制上限；返回 { text, num, clamped }
function sanitize(raw) {
  let s = String(raw == null ? '' : raw).replace(/[^\d.]/g, '');
  const firstDot = s.indexOf('.');
  if (firstDot >= 0) s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, '');
  const dotIdx = s.indexOf('.');
  if (dotIdx >= 0 && s.length - dotIdx - 1 > dec.value) s = s.slice(0, dotIdx + 1 + dec.value);
  let num = parseFloat(s);
  if (!isFinite(num) || num < 0) num = 0;
  let clamped = '';
  const max = Number(props.max);
  if (isFinite(max) && num > max) {
    num = max;
    s = formatMax(max);
    clamped = 'max';
  }
  return { text: s, num, clamped };
}

function onInput(e) {
  const raw = String(e.detail.value == null ? '' : e.detail.value);
  const { text, num, clamped } = sanitize(raw);
  emit('update:modelValue', text);
  emit('change', { text, yuan: num, fen: Math.round(num * 100) });
  if (text !== raw) {
    // 被清洗/钳制 → 强制刷新显示并保持聚焦/光标
    cursor.value = text.length;
    focused.value = true;
    inputKey.value += 1;
  }
  if (clamped) emit('clamp', { reason: clamped, max: props.max });
}

function onBlur() {
  focused.value = false;
}
</script>

<style scoped lang="scss">
.num-input {
  min-width: 0;
  border: none;
  background: transparent;
}
</style>
