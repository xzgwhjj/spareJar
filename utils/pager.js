/**
 * createPager —— 与框架解耦的通用分页 / 触底加载方案（零依赖，ESM）
 *
 * 设计目标：
 *  1. 框架无关：不 import 任何框架；通过 subscribe() 对接 Vue(reactive/customRef)、
 *     React(useSyncExternalStore)、小程序(setData) 等响应式体系。
 *  2. 业务无关：数据请求方法、每页数量、初始页码、状态文案全部由配置注入，不写死业务。
 *  3. 状态完备：对外暴露 list / page / pageSize / phase / loading / loadingMore /
 *     error / hasMore / total / isEmpty / isNoMore / statusText / canLoadMore。
 *  4. 底部状态区：内置「加载中 / 已全部加载完 / 暂无数据 / 加载失败点击重试」文案，
 *     可用 textMap 覆盖；失败现场保留，retry() 原样重试。
 *  5. 正确性：请求序号丢弃过期响应（防竞态）、loading 门闩防并发、reset/destroy 清理。
 *
 * 典型用法：
 *   const pager = createPager({
 *     fetcher: (page, pageSize) => api.list({ page, pageSize }),   // 返回数组或 {list,total?,hasMore?}
 *     pageSize: 20,
 *     onSuccess: (s) => console.log('loaded', s.list.length),
 *   })
 *   pager.subscribe((s) => render(s))       // 状态变化即回调
 *   await pager.loadMore()                  // 触底 / 点击“加载更多”
 *
 * @typedef {'idle'|'loading'|'ready'|'empty'|'error'|'noMore'} PagerPhase
 *
 * @typedef {Object} PagerOptions
 * @property {(page: number, pageSize: number) => Promise<any>} fetcher 数据请求方法（必填）
 * @property {number} [pageSize=20]      每页数量
 * @property {number} [initialPage=1]    初始页码
 * @property {boolean} [immediate=true]  创建后是否立即加载第一页
 * @property {Partial<Record<PagerPhase, string>>} [textMap] 覆盖各阶段底部文案
 * @property {(state: PagerState, page: number) => void} [onSuccess]
 * @property {(error: any, page: number) => void} [onError]
 * @property {(state: PagerState) => void} [onStateChange]
 *
 * @typedef {Object} PagerState
 * @property {any[]} list          已累积的数据列表
 * @property {number} page         当前已成功加载的页码
 * @property {number} pageSize     每页数量
 * @property {PagerPhase} phase    当前阶段
 * @property {boolean} loading     是否有请求在飞行中
 * @property {boolean} loadingMore 是否正在加载「非首页」
 * @property {any} error           最近一次错误对象
 * @property {boolean} hasMore     是否还有更多数据
 * @property {number|null} total   服务端返回的总数（未提供则为 null）
 * @property {boolean} isEmpty     首屏即空
 * @property {boolean} isNoMore    已全部加载完
 * @property {string} statusText   底部状态区文案（消费方直接渲染）
 * @property {boolean} canLoadMore 当前是否可触发 loadMore()
 *
 * @typedef {Object} Pager
 * @property {() => PagerState} getState      获取当前状态快照
 * @property {(fn: (s: PagerState) => void) => () => void} subscribe 订阅状态变化，返回取消订阅函数
 * @property {() => Promise<any>} loadFirst   加载 / 重新加载第一页（重置列表）
 * @property {() => Promise<any>} loadMore    加载下一页（追加）；不可加载时安全跳过
 * @property {() => Promise<any>} refresh     刷新（等价 loadFirst，语义更清晰）
 * @property {() => Promise<any>} retry       重试上一次失败的请求
 * @property {() => void} reset               清空状态与列表（丢弃在途响应）
 * @property {() => void} destroy             销毁：丢弃在途响应并清空订阅
 */

const DEFAULT_TEXT = {
  idle: "",
  loading: "加载中…",
  ready: "", // 还有更多：由消费方自行决定是否提示“上拉加载更多”
  empty: "暂无数据",
  error: "加载失败，点击重试",
  noMore: "已全部加载完",
};

/**
 * 浅比较两个状态快照（list 用引用比较，因为每次加载都会换新数组）
 * @param {Record<string, any>} a
 * @param {Record<string, any>} b
 */
function shallowEqual(a, b) {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  for (const k of keys) {
    if (k === "list") {
      if (a.list !== b.list) return false;
    } else if (a[k] !== b[k]) {
      return false;
    }
  }
  return true;
}

/**
 * 归一化服务端返回：兼容 数组 / {list} / {items} / {data}，并识别 total 与 hasMore。
 * @param {any} raw
 * @returns {{ items: any[], total: number|undefined, hasMore: boolean|undefined }}
 */
function normalize(raw) {
  if (Array.isArray(raw)) return { items: raw, total: undefined, hasMore: undefined };
  if (raw && typeof raw === "object") {
    const items = Array.isArray(raw.list)
      ? raw.list
      : Array.isArray(raw.items)
      ? raw.items
      : Array.isArray(raw.data)
      ? raw.data
      : [];
    return {
      items,
      total: typeof raw.total === "number" ? raw.total : undefined,
      hasMore: typeof raw.hasMore === "boolean" ? raw.hasMore : undefined,
    };
  }
  return { items: [], total: undefined, hasMore: undefined };
}

/**
 * 创建一个分页器实例。
 * @param {Partial<PagerOptions>} [options={}]
 * @returns {Pager}
 */
export function createPager(options = {}) {
  const {
    fetcher,
    pageSize = 20,
    initialPage = 1,
    immediate = true,
    textMap,
    onSuccess,
    onError,
    onStateChange,
  } = options;

  if (typeof fetcher !== "function") {
    throw new Error("[createPager] 必须提供 fetcher(page, pageSize) 请求方法");
  }
  /** @type {(page: number, pageSize: number) => Promise<any>} */
  const request = fetcher;
  const size = Math.max(1, Math.floor(Number(pageSize) || 20));
  const first = Math.max(1, Math.floor(Number(initialPage) || 1));
  const texts = { ...DEFAULT_TEXT, ...(textMap || {}) };

  // —— 内部状态 ----
  /** @type {any} */ let list = [];
  let page = first;
  /** @type {PagerPhase} */ let phase = "idle";
  let loading = false;
  let loadingMore = false;
  /** @type {any} */ let error = null;
  let hasMore = true;
  /** @type {number|null} */ let total = null;
  let reqSeq = 0; // 请求序号：序号不一致的响应一律丢弃（防竞态）
  let destroyed = false;
  // 上一次尝试的页码/是否追加（retry 用）
  let lastAttemptPage = first;
  let lastAttemptAppend = false;

  const listeners = new Set();

  // —— 快照 ----
  function snapshot() {
    return {
      list,
      page,
      pageSize: size,
      phase,
      loading,
      loadingMore,
      error,
      hasMore,
      total,
      isEmpty: phase === "empty",
      isNoMore: phase === "noMore",
      statusText: loading ? texts.loading : texts[phase] ?? "",
      canLoadMore: hasMore && !loading && !destroyed && phase !== "empty",
    };
  }

  let lastSnapshot = snapshot();

  function emit() {
    const next = snapshot();
    if (shallowEqual(next, lastSnapshot)) return; // 无变化不通知，避免无效渲染
    lastSnapshot = next;
    listeners.forEach((fn) => {
      try {
        fn(next);
      } catch (e) {
        console.error("[createPager] 订阅回调异常", e);
      }
    });
    if (typeof onStateChange === "function") {
      try {
        onStateChange(next);
      } catch (e) {
        console.error("[createPager] onStateChange 异常", e);
      }
    }
  }

  /**
   * 核心加载。
   * @param {number} pageToLoad
   * @param {{ append?: boolean }} [opts]
   */
  async function load(pageToLoad, opts = {}) {
    const append = !!opts.append;
    if (destroyed) return { ok: false, reason: "destroyed" };
    if (loading) return { ok: false, reason: "loading" }; // 门闩：禁止并发请求

    lastAttemptPage = pageToLoad;
    lastAttemptAppend = append;

    const seq = ++reqSeq;
    loading = true;
    loadingMore = append && pageToLoad > first;
    if (!append) phase = "loading";
    error = null;
    emit();

    try {
      const raw = await request(pageToLoad, size);
      // 过期响应丢弃：期间发生过 reset / destroy / 更新的请求
      if (destroyed || seq !== reqSeq) return { ok: false, reason: "stale" };

      const { items, total: t, hasMore: hm } = normalize(raw);
      list = append ? list.concat(items) : items.slice();
      if (typeof t === "number") total = t;

      // hasMore 判定优先级：显式 hasMore > total > 本页是否满页
      if (typeof hm === "boolean") hasMore = hm;
      else if (typeof total === "number") hasMore = list.length < total;
      else hasMore = items.length >= size;

      if (list.length === 0) phase = "empty";
      else if (!hasMore) phase = "noMore";
      else phase = "ready";

      page = pageToLoad;
      loading = false;
      loadingMore = false;
      emit();
      if (typeof onSuccess === "function") onSuccess(snapshot(), pageToLoad);
      return { ok: true, list, hasMore };
    } catch (err) {
      if (destroyed || seq !== reqSeq) return { ok: false, reason: "stale" };
      error = err;
      phase = "error"; // 保留 list 与 page，便于原样重试
      loading = false;
      loadingMore = false;
      emit();
      if (typeof onError === "function") onError(err, pageToLoad);
      return { ok: false, reason: "error", error: err };
    }
  }

  // —— 对外 API ----
  function getState() {
    return snapshot();
  }

  /**
   * 订阅状态变化。
   * @param {(s: PagerState) => void} fn
   * @returns {() => void} 取消订阅函数
   */
  function subscribe(fn) {
    if (typeof fn !== "function") return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function loadFirst() {
    return load(first, { append: false });
  }

  function loadMore() {
    if (!snapshot().canLoadMore) return Promise.resolve({ ok: false, reason: "cannot" });
    return load(page + 1, { append: true });
  }

  function refresh() {
    return loadFirst();
  }

  function retry() {
    return load(lastAttemptPage, { append: lastAttemptAppend });
  }

  function reset() {
    reqSeq++; // 丢弃在途响应
    loading = false;
    loadingMore = false;
    error = null;
    hasMore = true;
    total = null;
    // 已为空时保留原引用，避免 reset 误触发一次“有变化”通知
    if (list.length > 0) list = [];
    page = first;
    phase = "idle";
    lastAttemptPage = first;
    lastAttemptAppend = false;
    emit();
  }

  function destroy() {
    destroyed = true;
    reqSeq++;
    listeners.clear();
  }

  const pager = {
    getState,
    subscribe,
    loadFirst,
    loadMore,
    refresh,
    retry,
    reset,
    destroy,
  };

  // 便捷 getter（只读，省去 getState()）；与 snapshot() 字段一一对应
  Object.defineProperties(pager, {
    list: { get: () => list, enumerable: true },
    page: { get: () => page, enumerable: true },
    pageSize: { get: () => size, enumerable: true },
    phase: { get: () => phase, enumerable: true },
    loading: { get: () => loading, enumerable: true },
    loadingMore: { get: () => loadingMore, enumerable: true },
    error: { get: () => error, enumerable: true },
    hasMore: { get: () => hasMore, enumerable: true },
    total: { get: () => total, enumerable: true },
    isEmpty: { get: () => phase === "empty", enumerable: true },
    isNoMore: { get: () => phase === "noMore", enumerable: true },
    statusText: {
      get: () => (loading ? texts.loading : texts[phase] ?? ""),
      enumerable: true,
    },
    canLoadMore: {
      get: () => hasMore && !loading && !destroyed && phase !== "empty",
      enumerable: true,
    },
  });

  if (immediate) {
    // 立即加载首屏；失败走 onError，不向外抛（避免 unhandled rejection）
    loadFirst();
  }

  return /** @type {Pager} */ (pager);
}

export default createPager;
