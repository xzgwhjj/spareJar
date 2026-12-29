'use strict'

// 预置分类：不再使用二级 group 分组，所有分类平铺展示。
// sort_order 在 type 内全局连续编号（支出 1..N、收入 1..M），保证平铺顺序稳定。
// 支出分类（15 类）：icon_file 对应 CDN 的 /app_static/images/icon_*.png，
// 入库时生成 icon_type:'image' + icon_url；icon 保留 emoji 兜底（icon 字段限长 64）。
const PRESET_EXPENSE_CATEGORIES = [
  { name: '餐饮', icon: '🍜', icon_file: 'icon_dining', sort_order: 1 },
  { name: '交通', icon: '🚌', icon_file: 'icon_transport', sort_order: 2 },
  { name: '购物', icon: '🛒', icon_file: 'icon_shopping', sort_order: 3 },
  { name: '居家', icon: '🏠', icon_file: 'icon_home', sort_order: 4 },
  { name: '通讯', icon: '📱', icon_file: 'icon_communication', sort_order: 5 },
  { name: '娱乐', icon: '🎬', icon_file: 'icon_entertainment', sort_order: 6 },
  { name: '医疗', icon: '🏥', icon_file: 'icon_medical', sort_order: 7 },
  { name: '教育', icon: '🎓', icon_file: 'icon_education', sort_order: 8 },
  { name: '工作', icon: '💼', icon_file: 'icon_work', sort_order: 9 },
  { name: '亲子', icon: '👶', icon_file: 'icon_parent_child', sort_order: 10 },
  { name: '宠物', icon: '🐱', icon_file: 'icon_pet', sort_order: 11 },
  { name: '人情社交', icon: '🧧', icon_file: 'icon_social', sort_order: 12 },
  { name: '保险', icon: '🛡️', icon_file: 'icon_insurance', sort_order: 13 },
  { name: '运动健身', icon: '🏋️', icon_file: 'icon_fitness', sort_order: 14 },
  { name: '其他', icon: '📦', icon_file: 'icon_other', sort_order: 15 }
]


// 收入分类（13 类）：同支出，icon_file 生成 icon_url 入库，icon 为 emoji 兜底。
const PRESET_INCOME_CATEGORIES = [
  { name: '工资薪金', icon: '💰', icon_file: 'icon_salary', sort_order: 1 },
  { name: '副业兼职', icon: '💼', icon_file: 'icon_side_income', sort_order: 2 },
  { name: '投资收益', icon: '📈', icon_file: 'icon_invest_return', sort_order: 3 },
  { name: '人情收入', icon: '🧧', icon_file: 'icon_gift_income', sort_order: 4 },
  { name: '退款返利', icon: '↩️', icon_file: 'icon_refund_rebate', sort_order: 5 },
  { name: '报销收入', icon: '🧾', icon_file: 'icon_reimbursement', sort_order: 6 },
  { name: '经营收入', icon: '🏪', icon_file: 'icon_business_income', sort_order: 7 },
  { name: '房租收入', icon: '🏠', icon_file: 'icon_rent_income', sort_order: 8 },
  { name: '稿酬劳务', icon: '✍️', icon_file: 'icon_royalty_labor', sort_order: 9 },
  { name: '补贴津贴', icon: '🎁', icon_file: 'icon_subsidy', sort_order: 10 },
  { name: '奖金分红', icon: '🏆', icon_file: 'icon_bonus_dividend', sort_order: 11 },
  { name: '二手转卖', icon: '🔄', icon_file: 'icon_resale', sort_order: 12 },
  { name: '其他收入', icon: '📦', icon_file: 'icon_other_income', sort_order: 13 }
]


const DEFAULT_LEDGER = {
  name: '总账本',
  icon: '📒',
  is_system: true,
  is_default: false,
  is_shared: false,
  sort_order: 0
}


// 分类二级分组已废弃（group 字段已移除），前端按 type 平铺展示。

/** 自定义分类上限 */
const MAX_CUSTOM_CATEGORIES = 20

// 资产账户三大类的默认计入口径
const ACCOUNT_CLASS_DEFAULTS = {
  // 日常账户：可支配、计入日限额、计入总资产
  daily: { include_in_disposable: true, include_in_daily_limit: true, include_in_total_asset: true },
  // 专项账户（公积金/医保等）：不可支配、不计日限额、计入总资产
  special: { include_in_disposable: false, include_in_daily_limit: false, include_in_total_asset: true },
  // 投资账户：不可支配、不计日限额、计入总资产
  investment: { include_in_disposable: false, include_in_daily_limit: false, include_in_total_asset: true },
  // 负债账户（花呗/信用卡/借款等）：不可支配、不计日限额、不计入总资产（单独汇总为负债）
  liability: { include_in_disposable: false, include_in_daily_limit: false, include_in_total_asset: false },
}

// TDEE 活动系数（与前端 pages/health-settings 保持一致）
const ACTIVITY_FACTORS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
}

// OCR 配置：密钥统一走云函数环境变量，避免硬编码
const OCR_PROVIDER = process.env.OCR_PROVIDER || 'baidu'

const OCR_BAIDU = {
  apiKey: process.env.BAIDU_OCR_API_KEY || '',
  secretKey: process.env.BAIDU_OCR_SECRET_KEY || '',
  tokenUrl: 'https://aip.baidubce.com/oauth/2.0/token',
  ocrUrl: 'https://aip.baidubce.com/rest/2.0/ocr/v1/general_basic',
}

const OCR_TENCENT = {
  secretId: process.env.TENCENT_SECRET_ID || '',
  secretKey: process.env.TENCENT_SECRET_KEY || '',
}

// 前端网页托管 CDN 基址（与前端 utils/cdn.js 的 CDN_BASE 保持一致）。
// 云函数为 CommonJS，无法直接 import 前端 ESM 模块，故此处单独定义。
const CDN_BASE = 'https://env-00jy6jupik80-static.normal.cloudstatic.cn'

/**
 * 分类图标：只存相对路径，域名由前端 utils/cdn.js 的 cdn()/resolveCover() 统一拼，
 * 以后换 CDN 域名不必改数据库（完整 URL / cloud:// fileID 由 resolveCover 兼容）。
 */
function categoryIconPath(iconFile) {
  return iconFile ? `/app_static/images/${iconFile}.png` : ''
}

// 新用户注册随机分配的默认头像（icon_avatar1~16.png），存完整 CDN URL 到 users.avatar_url。
// 前端 utils/cdn.js 有同源同名单，换图/换域名时两处同步。
const DEFAULT_AVATAR_COUNT = 16
function defaultAvatarUrl(index) {
  const i = ((index % DEFAULT_AVATAR_COUNT) + DEFAULT_AVATAR_COUNT) % DEFAULT_AVATAR_COUNT + 1
  return `${CDN_BASE}/app_static/images/icon_avatar${i}.png`
}
/** 随机取一个默认头像完整 URL（新用户注册建档时落库用） */
function randomDefaultAvatarUrl() {
  return defaultAvatarUrl(Math.floor(Math.random() * DEFAULT_AVATAR_COUNT))
}

module.exports = {
  PRESET_EXPENSE_CATEGORIES,
  PRESET_INCOME_CATEGORIES,
  DEFAULT_LEDGER,
  MAX_CUSTOM_CATEGORIES,
  ACCOUNT_CLASS_DEFAULTS,
  ACTIVITY_FACTORS,
  OCR_PROVIDER,
  OCR_BAIDU,
  OCR_TENCENT,
  CDN_BASE,
  categoryIconPath,
  DEFAULT_AVATAR_COUNT,
  defaultAvatarUrl,
  randomDefaultAvatarUrl,
}
