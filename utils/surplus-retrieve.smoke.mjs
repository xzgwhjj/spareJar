/**
 * surplus-retrieve 冒烟测试（零依赖，直接 node 运行）
 *   node utils/surplus-retrieve.smoke.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "surplus-retrieve.js"), "utf8");
const tmpDir = mkdtempSync(join(tmpdir(), "surplus-retrieve-smoke-"));
const modPath = join(tmpDir, "surplus-retrieve.mjs");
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

/** 构造一笔转出行 */
const outRow = (over = {}) => ({
  id: "log1",
  date: "2026-10-15",
  key: "savings_pool",
  dir: "out",
  amountFen: 250000,
  expired: false,
  periodType: "month",
  periodKey: "2026-10",
  sourceId: null,
  ...over,
});

try {
  const {
    canRetrieveRow,
    computeRetrieveAmount,
    buildRetrieveParams,
  } = await import(pathToFileURL(modPath).href);

  // ---------- A. 可取回的基本情形 ----------
  console.log("\n[A] 可取回判定");
  {
    ok(canRetrieveRow(outRow(), "month"), "A1 本月转出可取回");
    ok(canRetrieveRow(outRow({ periodType: "year", periodKey: "2026" }), "year"), "A2 本年转出可取回");
    ok(!canRetrieveRow(outRow(), "day"), "A3 日维度不可取回");
    ok(!canRetrieveRow(outRow({ dir: "in" }), "month"), "A4 取回记录不能再取回");
    ok(!canRetrieveRow(outRow({ dir: "alloc" }), "month"), "A5 日分配记录不可取回");
    ok(!canRetrieveRow(outRow({ expired: true }), "month"), "A6 往期(expired)不可取回");
    ok(!canRetrieveRow(outRow({ key: "roll_over" }), "month"), "A7 未知来源不可取回");
    ok(!canRetrieveRow(outRow({ periodKey: "" }), "month"), "A8 缺 periodKey 不可取回");
    ok(!canRetrieveRow(outRow({ periodType: "" }), "month"), "A9 缺 periodType 不可取回");
    ok(!canRetrieveRow(null, "month"), "A10 空行安全");
  }

  // ---------- B. 金额计算 ----------
  console.log("\n[B] 可取回金额");
  {
    // 余额 50000、已转出 80000、该笔 2500.00 → 取整笔 2500 元
    eq(computeRetrieveAmount(outRow(), "month", 5000000, 8000000), 250000, "B1 取整笔");
    // 该笔 2500 > 已转出净额 1000 → 钳到 1000
    eq(computeRetrieveAmount(outRow(), "month", 5000000, 100000), 100000, "B2 受本期已转出限制");
    // 该笔 2500 > 来源余额 300 → 钳到 300
    eq(computeRetrieveAmount(outRow(), "month", 30000, 8000000), 30000, "B3 受来源余额限制");
    // 两者都更小 → 取最小
    eq(computeRetrieveAmount(outRow(), "month", 50000, 80000), 50000, "B4 取最小上限");
    // 余额 0 → 0
    eq(computeRetrieveAmount(outRow(), "month", 0, 8000000), 0, "B5 来源无余额");
    // 已转出 0（已全部取回）→ 0
    eq(computeRetrieveAmount(outRow(), "month", 5000000, 0), 0, "B6 已无可取回净额");
    // 负值/脏数据钳到 0
    eq(computeRetrieveAmount(outRow(), "month", -100, -100), 0, "B7 负值钳 0");
    eq(computeRetrieveAmount(outRow({ amountFen: undefined }), "month", 5000, 5000), 0, "B8 amountFen 缺失");
    // 日维度即使有余额也算 0
    eq(computeRetrieveAmount(outRow(), "day", 5000000, 8000000), 0, "B9 日维度恒 0");
  }

  // ---------- C. 参数构造 ----------
  console.log("\n[C] 取回参数");
  {
    const p = buildRetrieveParams(outRow(), "month", 5000000, 8000000);
    ok(!!p, "C1 可构造参数");
    eq(p.periodType, "month", "C2 periodType");
    eq(p.periodKey, "2026-10", "C3 periodKey");
    eq(p.sourceType, "savings_pool", "C4 sourceType");
    eq(p.sourceId, null, "C5 存款池 sourceId 为 null");
    eq(p.amountFen, 250000, "C6 amountFen");

    // 心愿：必须带上 sourceId
    const pw = buildRetrieveParams(
      outRow({ key: "wish", sourceId: "wish_1" }),
      "month",
      5000000,
      8000000
    );
    eq(pw.sourceType, "wish", "C7 心愿 sourceType");
    eq(pw.sourceId, "wish_1", "C8 心愿 sourceId 透传");

    // 账户
    const pa = buildRetrieveParams(
      outRow({ key: "account", sourceId: "acc_1", periodType: "year", periodKey: "2026" }),
      "year",
      5000000,
      8000000
    );
    eq(pa.periodType, "year", "C9 年维度 periodType");
    eq(pa.sourceId, "acc_1", "C10 账户 sourceId 透传");

    // 不可取回 → null
    ok(!buildRetrieveParams(outRow({ dir: "in" }), "month", 5000000, 8000000), "C11 取回记录返回 null");
    ok(!buildRetrieveParams(outRow({ expired: true }), "month", 5000000, 8000000), "C12 往期返回 null");
    ok(!buildRetrieveParams(outRow(), "month", 0, 8000000), "C13 无余额返回 null");
    ok(!buildRetrieveParams(outRow(), "month", 5000000, 0), "C14 无净额返回 null");
    ok(!buildRetrieveParams(outRow({ key: "roll_over" }), "month", 5000000, 8000000), "C15 未知来源返回 null");
    ok(!buildRetrieveParams(null, "month", 5000000, 8000000), "C16 空行返回 null");
  }

  // ---------- D. 幂等性/纯度 ----------
  console.log("\n[D] 纯度");
  {
    const row = outRow();
    const before = JSON.stringify(row);
    computeRetrieveAmount(row, "month", 123, 456);
    buildRetrieveParams(row, "month", 123, 456);
    eq(JSON.stringify(row), before, "D1 不修改入参");
  }

  console.log(`\n========== 结果：${passed} 通过 / ${failed} 失败 ==========`);
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}

if (failed > 0) process.exit(1);
