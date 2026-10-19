/**
 * 结余历史页「单项取回」的纯逻辑（零依赖、框架无关，可单测）。
 *
 * 输入为 budget_transfer_logs 归一化后的行模型：
 *   { id, key(目标类型), dir('out'|'in'), amountFen, expired,
 *     periodType, periodKey, sourceId }
 *
 * 规则（与 surplus-alloc 取回面板、后端 transferBudgetIn 保持一致）：
 *   - 仅月/年维度可取回（日维度是滚存/分配，没有“取回”概念）；
 *   - 只能取回「转出(dir=out)」记录；取回记录(dir=in)本身不可再取回；
 *   - 往期(expired)转出不可取回（期间口径 movedOut 按月/年重置）；
 *   - 来源必须是已知类型 savings_pool / wish / account；
 *   - 单笔可取回金额 = min(该笔转出额, min(来源余额, 本期已转出净额))，且 ≥0。
 */

/** 已知可取回来源 */
const RETRIEVABLE_SOURCES = ["savings_pool", "wish", "account"];

/**
 * 该行是否可以取回（用于是否展示「取回」按钮）。
 * @param {object} row
 * @param {'day'|'month'|'year'} [dim]
 * @returns {boolean}
 */
export function canRetrieveRow(row, dim = "month") {
  if (!row) return false;
  if (dim !== "month" && dim !== "year") return false; // 仅月/年
  if (row.dir !== "out") return false; // 只能取回转出记录
  if (row.expired) return false; // 往期不可取回
  if (!row.periodType || !row.periodKey) return false;
  if (!RETRIEVABLE_SOURCES.includes(row.key)) return false; // 未知来源无 sourceId
  return true;
}

/**
 * 该笔可取回金额（分）：min(该笔转出额, min(来源余额, 本期已转出净额))，钳到 ≥0。
 * @param {object} row
 * @param {'day'|'month'|'year'} dim
 * @param {number} sourceBalanceFen 来源余额（存款池余额/心愿已存/账户余额）
 * @param {number} periodMovedOutFen 本期已转出净额
 * @returns {number}
 */
export function computeRetrieveAmount(row, dim, sourceBalanceFen, periodMovedOutFen) {
  if (!canRetrieveRow(row, dim)) return 0;
  const balance = Math.max(0, Number(sourceBalanceFen) || 0);
  const movedOut = Math.max(0, Number(periodMovedOutFen) || 0);
  const cap = Math.min(balance, movedOut);
  return Math.max(0, Math.min(Number(row.amountFen) || 0, cap));
}

/**
 * 由该行构造取回参数；不可取回或金额为 0 时返回 null。
 * @param {object} row
 * @param {'day'|'month'|'year'} dim
 * @param {number} sourceBalanceFen
 * @param {number} periodMovedOutFen
 * @returns {{ periodType: string, periodKey: string, sourceType: string, sourceId: string|null, amountFen: number }|null}
 */
export function buildRetrieveParams(row, dim, sourceBalanceFen, periodMovedOutFen) {
  const amountFen = computeRetrieveAmount(row, dim, sourceBalanceFen, periodMovedOutFen);
  if (amountFen <= 0) return null;
  return {
    periodType: row.periodType,
    periodKey: row.periodKey,
    sourceType: row.key,
    sourceId: row.sourceId || null,
    amountFen,
  };
}
