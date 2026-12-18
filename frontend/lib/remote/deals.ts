import type { Deal } from './types';
/** 중앙값과 범위. 보증금과 월세가 섞이지 않게 월세가 있는 거래는 미리 뺀다 */
export function dealStats(deals: Deal[], area?: number) {
  const list = deals.filter((d) => !d.monthly && d.price > 0 && (!area || Math.abs(d.area - area) <= area * 0.2)).sort((a, b) => b.date.localeCompare(a.date));
  const p = list.map((d) => d.price).sort((a, b) => a - b), n = p.length;
  return { list, n, mid: n ? Math.round((p[(n - 1) >> 1] + p[n >> 1]) / 2) : 0, lo: p[0] ?? 0, hi: p[n - 1] ?? 0, few: n < 5 };
}
