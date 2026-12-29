'use strict'

// 一次性清理云函数：categories 集合按 (user_id, type, name) 去重。
//
// 背景：预置分类清单多次升级，旧版分类只被 is_hidden 软隐藏保留、并未删除，
// 加上 initUser 并发插入，导致同一用户下出现多批同名分类（记录数从 3 页涨到 10 页）。
//
// 策略：
//   1) 按 (user_id, type, name) 分组，组内多条即为重复；
//   2) 每组保留 1 条（优先「可见」的新版分类 → 被引用多的 → 创建早的），其余为副本；
//   3) 删除副本前，把 transactions / stickers 里指向副本的 category_id 重定向到保留项，
//      避免历史账单的分类引用悬空（与 deleteCategory 的 merge 模式同款逻辑）；
//   4) 硬删除副本，真正减少记录数。
//
// 安全：默认 dryRun=true，只统计不改动。确认报告后传 { dryRun: false } 才执行。
// 幂等：重复项删完后再次运行，toDelete=0，无任何副作用。可放心多跑。
//
// 运行方式：HBuilderX 右键本云函数 -> 运行（本地调试或云端），参数示例：
//   {}                              → dry-run，统计全部用户
//   { "dryRun": false }             → 实际清理全部用户
//   { "dryRun": false, "userId": "o_xxx" } → 只清理指定用户
// 用完请删除本云函数。

const db = uniCloud.database()
const $ = db.command.aggregate

function nowTs() {
  const d = new Date()
  const p = (n) => (n < 10 ? '0' + n : '' + n)
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

// 读取集合全部文档（分页）
async function readAll(collectionName, where) {
  let all = []
  let offset = 0
  while (true) {
    const res = await db.collection(collectionName).where(where).limit(1000).skip(offset).get()
    const docs = res.data || []
    all = all.concat(docs)
    if (docs.length < 1000) break
    offset += 1000
  }
  return all
}

// 批量统计每个分类 _id 被 transactions / stickers 引用的次数
async function countUsage(ids) {
  const usage = {}
  for (let i = 0; i < ids.length; i += 500) {
    const batch = ids.slice(i, i + 500)
    if (!batch.length) continue
    const tx = await db.collection('transactions').aggregate()
      .match({ category_id: { $in: batch } })
      .group({ _id: '$category_id', count: { $sum: 1 } })
      .end()
    for (const row of (tx.data || [])) {
      const k = String(row._id)
      usage[k] = (usage[k] || 0) + row.count
    }
    const st = await db.collection('stickers').aggregate()
      .match({ category_id: { $in: batch } })
      .group({ _id: '$category_id', count: { $sum: 1 } })
      .end()
    for (const row of (st.data || [])) {
      const k = String(row._id)
      usage[k] = (usage[k] || 0) + row.count
    }
  }
  return usage
}

exports.main = async (event = {}) => {
  const dryRun = event.dryRun !== false // 默认只统计，传 false 才真删
  const onlyUserId = event.userId || ''
  const ts = nowTs()

  // 1) 读取全部 categories
  const cats = await readAll('categories', onlyUserId ? { user_id: onlyUserId } : {})

  // 2) 按 user_id|type|name 分组
  const groups = new Map()
  for (const c of cats) {
    const k = `${c.user_id}|${c.type}|${c.name}`
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(c)
  }

  // 3) 统计引用（用于选保留项：优先保留被账单引用的那条，避免历史账单改名）
  const usage = await countUsage(cats.map((c) => c._id))

  // 4) 生成清理计划：每组选 keeper，其余为副本
  const plan = []
  let dupGroups = 0
  for (const [key, list] of groups) {
    if (list.length <= 1) continue
    dupGroups++
    const sorted = list.slice().sort((a, b) => {
      // 可见(new) 优先于 隐藏(old)
      const va = a.is_hidden === true ? 0 : 1
      const vb = b.is_hidden === true ? 0 : 1
      if (va !== vb) return vb - va
      // 引用多的优先
      const ua = usage[String(a._id)] || 0
      const ub = usage[String(b._id)] || 0
      if (ua !== ub) return ub - ua
      // 创建早的优先
      return String(a.created_at || '').localeCompare(String(b.created_at || ''))
    })
    const keeper = sorted[0]
    for (const dup of sorted.slice(1)) {
      plan.push({
        userId: dup.user_id,
        type: dup.type,
        name: dup.name,
        dupId: dup._id,
        keeperId: keeper._id,
        dupHidden: dup.is_hidden === true,
        dupUsage: usage[String(dup._id)] || 0,
      })
    }
  }

  // 附加统计：被软隐藏的系统预置分类（旧版残留），供你确认是否还有「旧版数据」
  const hiddenSystem = cats.filter((c) => c.is_system === true && c.is_hidden === true).length

  // 5) 执行：重定向引用 -> 删除副本
  let redirectedTx = 0
  let redirectedSticker = 0
  let deleted = 0
  const errors = []
  if (!dryRun) {
    for (const p of plan) {
      try {
        const txRes = await db.collection('transactions')
          .where({ user_id: p.userId, category_id: p.dupId })
          .update({ category_id: p.keeperId, updated_at: ts })
        redirectedTx += txRes.updated || 0

        const stRes = await db.collection('stickers')
          .where({ user_id: p.userId, category_id: p.dupId })
          .update({ category_id: p.keeperId, updated_at: ts })
        redirectedSticker += stRes.updated || 0

        await db.collection('categories').doc(p.dupId).remove()
        deleted++
      } catch (e) {
        errors.push({ dupId: p.dupId, error: (e && e.message) || String(e) })
      }
    }
  }

  return {
    code: 0,
    dryRun,
    message: dryRun ? 'DRY RUN：仅统计，未改动任何数据' : '清理完成',
    data: {
      totalCategories: cats.length,
      duplicateGroups: dupGroups,
      toDelete: plan.length,
      hiddenSystem,
      redirectedTx,
      redirectedSticker,
      deleted,
      errors: errors.length,
    },
    planSample: plan.slice(0, 40),
    errorSample: errors.slice(0, 20),
  }
}
