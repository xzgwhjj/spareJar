/**
 * createPager 冒烟测试（零依赖，直接 node 运行）
 *   node utils/pager.smoke.mjs
 *
 * 说明：项目 package.json 未声明 "type":"module"，Node 会把 .js 当 CJS，
 * 因此这里把 pager.js 复制成临时 .mjs 再动态 import，不影响仓库文件。
 */
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "pager.js"), "utf8");
const tmpDir = mkdtempSync(join(tmpdir(), "pager-smoke-"));
const modPath = join(tmpDir, "pager.mjs");
writeFileSync(modPath, src, "utf8");

let passed = 0;
let failed = 0;
const ok = (cond, name) => {
  if (cond) {
    passed++;
    console.log("  ✓ " + name);
  } else {
    failed++;
    console.error("  ✗ " + name);
  }
};
const eq = (a, b, name) =>
  ok(Object.is(a, b), `${name}｜期望 ${JSON.stringify(b)}，实际 ${JSON.stringify(a)}`);
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const { createPager } = await import(pathToFileURL(modPath).href);

  /** 共 total 条数据的假接口 */
  const fetcherOf = (total, pageSize) => {
    const calls = { n: 0 };
    const fn = async (page, size) => {
      calls.n++;
      await delay(3);
      const start = (page - 1) * size;
      const len = Math.max(0, Math.min(size, total - start));
      return { list: Array.from({ length: len }, (_, i) => start + i + 1), total };
    };
    fn.calls = calls;
    return fn;
  };

  // ---------- A. 基本分页 / total 判定 / 加载完 ----------
  console.log("\n[A] 基本分页与 total 判定");
  {
    const f = fetcherOf(45, 20);
    const p = createPager({ fetcher: f, pageSize: 20, immediate: false });
    eq(p.phase, "idle", "A1 初始 idle");
    eq(p.statusText, "", "A2 idle 无文案");
    const r = await p.loadFirst();
    ok(r.ok, "A3 loadFirst 成功");
    eq(p.list.length, 20, "A4 首屏 20 条");
    eq(p.hasMore, true, "A5 还有更多");
    eq(p.phase, "ready", "A6 阶段 ready");
    eq(p.canLoadMore, true, "A7 可加载更多");
    eq(p.total, 45, "A8 total=45");
    eq(p.statusText, "", "A9 ready 无文案");
    await p.loadMore();
    eq(p.list.length, 40, "A10 第二页累计 40");
    eq(p.page, 2, "A11 page=2");
    await p.loadMore();
    eq(p.list.length, 45, "A12 第三页累计 45");
    eq(p.hasMore, false, "A13 没有更多");
    eq(p.phase, "noMore", "A14 阶段 noMore");
    eq(p.statusText, "已全部加载完", "A15 noMore 文案");
    eq(p.isNoMore, true, "A16 isNoMore");
    const extra = await p.loadMore();
    ok(!extra.ok, "A17 无更多时 loadMore 安全跳过");
    eq(p.list.length, 45, "A18 列表未被破坏");
    eq(f.calls.n, 3, "A19 共请求 3 次");
  }

  // ---------- B. 空列表 ----------
  console.log("\n[B] 首屏为空");
  {
    const p = createPager({
      fetcher: async () => ({ list: [], total: 0 }),
      immediate: false,
    });
    await p.loadFirst();
    eq(p.phase, "empty", "B1 空阶段");
    eq(p.isEmpty, true, "B2 isEmpty");
    eq(p.statusText, "暂无数据", "B3 空文案");
    eq(p.canLoadMore, false, "B4 不可加载更多");
    const r = await p.loadMore();
    ok(!r.ok, "B5 空列表 loadMore 跳过");
  }

  // ---------- C. 显式 hasMore=false ----------
  console.log("\n[C] 显式 hasMore=false（满页也停止）");
  {
    const p = createPager({
      fetcher: async () => ({ list: [1, 2, 3], hasMore: false }),
      pageSize: 3,
      immediate: false,
    });
    await p.loadFirst();
    eq(p.hasMore, false, "C1 hasMore=false 生效");
    eq(p.phase, "noMore", "C2 满页但无更多");
  }

  // ---------- D. 纯数组响应 ----------
  console.log("\n[D] 数组响应归一化 + 不足一页即无更多");
  {
    const p = createPager({
      fetcher: async () => [1, 2, 3, 4, 5],
      pageSize: 10,
      immediate: false,
    });
    await p.loadFirst();
    eq(p.list.length, 5, "D1 数组响应归一化");
    eq(p.hasMore, false, "D2 不足一页判定无更多");
  }

  // ---------- E. 追加页失败 + 重试 ----------
  console.log("\n[E] 失败保留现场 + retry");
  {
    let n = 0;
    const f = async (page) => {
      n++;
      await delay(2);
      if (page === 2 && n === 2) throw new Error("boom");
      return { list: Array.from({ length: 10 }, (_, i) => i), total: 30 };
    };
    const p = createPager({ fetcher: f, pageSize: 10, immediate: false });
    await p.loadFirst();
    eq(p.list.length, 10, "E1 首屏 10");
    const r = await p.loadMore();
    ok(!r.ok && r.reason === "error", "E2 第二页失败");
    eq(p.phase, "error", "E3 错误阶段");
    eq(p.statusText, "加载失败，点击重试", "E4 错误文案");
    eq(p.list.length, 10, "E5 失败保留现场");
    eq(p.loading, false, "E6 失败后 loading 复位");
    eq(p.canLoadMore, true, "E7 错误后仍可重试");
    const r2 = await p.retry();
    ok(r2.ok, "E8 retry 成功");
    eq(p.list.length, 20, "E9 重试后累计 20");
    eq(p.phase, "ready", "E10 重试后 ready");
  }

  // ---------- F. 首屏失败 + retry ----------
  console.log("\n[F] 首屏失败 + retry");
  {
    let n = 0;
    const f = async () => {
      n++;
      await delay(2);
      if (n === 1) throw new Error("x");
      return { list: [1, 2], total: 2 };
    };
    const p = createPager({ fetcher: f, immediate: false });
    await p.loadFirst();
    eq(p.phase, "error", "F1 首屏错误");
    eq(p.list.length, 0, "F2 列表为空");
    await p.retry();
    eq(p.list.length, 2, "F3 重试成功");
    eq(p.phase, "noMore", "F4 total=2 无更多");
  }

  // ---------- G. 并发门闩 ----------
  console.log("\n[G] 并发门闩");
  {
    const f = fetcherOf(50, 20);
    const p = createPager({ fetcher: f, immediate: false });
    const [a, b] = await Promise.all([p.loadFirst(), p.loadFirst()]);
    ok(a.ok, "G1 第一个请求成功");
    ok(!b.ok && b.reason === "loading", "G2 第二个被门闩拦截");
    eq(f.calls.n, 1, "G3 只发一次请求");
    eq(p.list.length, 20, "G4 列表正确");
  }

  // ---------- H. reset 丢弃在途响应 ----------
  console.log("\n[H] reset 竞态丢弃");
  {
    const f = async () => {
      await delay(40);
      return { list: [1, 2, 3], total: 3 };
    };
    const p = createPager({ fetcher: f, immediate: false });
    const pending = p.loadFirst();
    p.reset();
    await pending;
    eq(p.list.length, 0, "H1 reset 丢弃过期响应");
    eq(p.phase, "idle", "H2 reset 后 idle");
  }

  // ---------- I. destroy ----------
  console.log("\n[I] destroy");
  {
    const f = async () => {
      await delay(30);
      return { list: [1], total: 1 };
    };
    const p = createPager({ fetcher: f, immediate: false });
    const pending = p.loadFirst();
    p.destroy();
    await pending;
    eq(p.list.length, 0, "I1 destroy 丢弃在途响应");
    const r = await p.loadFirst();
    ok(!r.ok && r.reason === "destroyed", "I2 destroy 后拒绝新请求");
  }

  // ---------- J. 订阅 / 退订 / 无变化不通知 ----------
  console.log("\n[J] subscribe");
  {
    const f = fetcherOf(30, 20);
    const p = createPager({ fetcher: f, immediate: false });
    const seen = [];
    const unsub = p.subscribe((s) => seen.push(s.phase));
    await p.loadFirst();
    ok(seen.length >= 2, "J1 订阅收到状态变化");
    ok(seen.includes("loading") && seen.includes("ready"), "J2 含 loading/ready");
    unsub();
    const before = seen.length;
    await p.loadMore();
    eq(seen.length, before, "J3 退订后不再通知");

    const p3 = createPager({ fetcher: async () => [], immediate: false });
    let cnt = 0;
    p3.subscribe(() => cnt++);
    p3.reset(); // 已处于 idle 且无变化
    eq(cnt, 0, "J4 状态无变化不通知");
  }

  // ---------- K. immediate ----------
  console.log("\n[K] immediate 自动加载");
  {
    const p = createPager({ fetcher: fetcherOf(20, 20), pageSize: 20, immediate: true });
    await delay(30);
    eq(p.list.length, 20, "K1 immediate 生效");
  }

  // ---------- L. 文案覆盖 ----------
  console.log("\n[L] textMap 覆盖");
  {
    const p = createPager({
      fetcher: async () => ({ list: [1], total: 1 }),
      immediate: false,
      textMap: { noMore: "到底了" },
    });
    await p.loadFirst();
    eq(p.statusText, "到底了", "L1 文案可覆盖");
  }

  // ---------- M. 参数校验 ----------
  console.log("\n[M] 参数校验");
  {
    let threw = false;
    try {
      createPager({});
    } catch (e) {
      threw = true;
    }
    ok(threw, "M1 缺少 fetcher 抛错");
  }

  // ---------- N. 回调 ----------
  console.log("\n[N] onSuccess / onError");
  {
    let okPage = null;
    let errPage = null;
    const f = async (page) => {
      if (page === 2) throw new Error("e");
      return { list: [1], total: 5 };
    };
    const p = createPager({
      fetcher: f,
      pageSize: 1,
      immediate: false,
      onSuccess: (_s, pg) => {
        okPage = pg;
      },
      onError: (_e, pg) => {
        errPage = pg;
      },
    });
    await p.loadFirst();
    await p.loadMore();
    eq(okPage, 1, "N1 onSuccess 回传页码");
    eq(errPage, 2, "N2 onError 回传页码");
  }

  console.log(`\n========== 结果：${passed} 通过 / ${failed} 失败 ==========`);
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}

if (failed > 0) process.exit(1);
