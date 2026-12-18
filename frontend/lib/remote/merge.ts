import { date, won } from '@/lib/format';
import { unitName } from '@/lib/explain';
import type { CaseCommon } from '@/lib/types';

type Obj = Record<string, unknown>;
const LISTS = ['tenants', 'rights', 'events'] as const, WHOLE: Record<string, string> = { title: '사건 이름', court: '법원', courtCaseNo: '사건번호', property: '건물 위치', smallDepositOverride: '최우선변제 직접 입력', lhAppraisalRatePct: 'LH 매입 비율' };
const NAMES: Record<string, string> = { appraisal: '감정가', round: '현재 회차', manualMinPrice: '이번 회차 최저가', commencementDate: '경매개시결정일', executionCost: '경매비용', taxSenior: '먼저 받는 세금', bidRatePct: '예상 낙찰가율', reductionRate: '유찰 비율', unit: '호수', moveInDate: '전입신고일', occupiedAt: '입주일', leaseRegisteredAt: '임차권등기일', tranches: '보증금과 확정일자', claimed: '배당요구', lhApplied: 'LH 매입 신청', kind: '종류', date: '날짜', amount: '금액', target: '설정된 곳', title: '내용' };
const WORD: Record<string, string> = { mortgage: '근저당', jeonse: '전세권', provisional: '담보가등기', land: '토지', building: '건물', both: '토지와 건물' };
export const same = (a: unknown, b: unknown) => JSON.stringify(sort(a)) === JSON.stringify(sort(b));
const sort = (x: unknown): unknown => (Array.isArray(x) ? x.map(sort) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x as Obj).filter((e) => e[1] !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sort(v)])) : x);
function show(k: string, v: unknown): string {
  if (v === undefined || v === '') return '없음';
  if (k === 'tranches') return (v as { amount: number; fixedDate?: string }[]).map((t) => `${won(t.amount)}${t.fixedDate ? ` (${date(t.fixedDate)})` : ''}`).join(', ');
  if (k === 'property') { const p = v as CaseCommon['property']; return [p.sido, p.city].filter(Boolean).join(' ') || '없음'; }
  if (k === 'smallDepositOverride') { const p = v as { maxDeposit: number; priorityAmount: number }; return `${won(p.maxDeposit)} 이하면 ${won(p.priorityAmount)}`; }
  if (typeof v === 'boolean') return v ? '했음' : '안 함';
  if (typeof v === 'number') return /appraisal|Price|Cost|tax|amount/.test(k) ? won(v) : k === 'round' ? `${v}회차` : k === 'reductionRate' ? `${Math.round((1 - v) * 100)}%` : `${Math.round(v * 10) / 10}%`;
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? date(String(v)) : WORD[String(v)] ?? String(v);
}
const nameOf = (list: string, x: Obj) => (list === 'tenants' ? unitName(String(x.unit ?? '')) : list === 'rights' ? `${WORD[String(x.kind)] ?? '권리'} ${date(String(x.date || '') || undefined)}` : `${x.kind} ${date(String(x.date))}`);
const listOf = (c: CaseCommon, k: string) => (c as unknown as Record<string, Obj[]>)[k];

/** 무엇이 바뀌었는지 사람이 읽는 줄로 바꾼다 */
export function describe(a: CaseCommon, b: CaseCommon): string[] {
  const L: string[] = [], line = (n: string, k: string, x: unknown, y: unknown) => { if (!same(x, y)) L.push(`${n}: ${show(k, x)} → ${show(k, y)}`); };
  const A = a as unknown as Obj, B = b as unknown as Obj;
  for (const k in WHOLE) line(WHOLE[k], k, A[k], B[k]);
  for (const k of new Set([...Object.keys(a.auction), ...Object.keys(b.auction)])) line(NAMES[k] ?? k, k, (a.auction as unknown as Obj)[k], (b.auction as unknown as Obj)[k]);
  for (const list of LISTS) {
    const X = new Map(listOf(a, list).map((x) => [x.id, x])), Y = new Map(listOf(b, list).map((x) => [x.id, x]));
    for (const [id, y] of Y) { const x = X.get(id); if (!x) L.push(`${nameOf(list, y)} 추가`); else for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) line(`${nameOf(list, y)} ${NAMES[k] ?? k}`, k, x[k], y[k]); }
    for (const [id, x] of X) if (!Y.has(id)) L.push(`${nameOf(list, x)} 지움`);
  }
  return L;
}
export interface Conflict { key: string; label: string; mine: string; theirs: string }
/**
 * 함께 고친 내용을 칸 단위로 합친다. 같은 칸을 서로 다르게 고쳤을 때만 겹침으로 알린다.
 * keepMine에 든 칸은 내 값을, 나머지 겹친 칸은 다른 사람 값을 쓴다.
 * 한쪽이 지우고 다른 쪽이 고친 세대는 지우지 않는다. 잃는 쪽보다 남는 쪽이 안전하다.
 */
export function merge(base: CaseCommon, mine: CaseCommon, theirs: CaseCommon, keepMine: string[] = []): { common: CaseCommon; clashes: Conflict[] } {
  const clashes: Conflict[] = [];
  const pick = (key: string, label: string, k: string, b: unknown, m: unknown, t: unknown) => {
    if (same(m, t) || same(b, m)) return t; if (same(b, t)) return m;
    clashes.push({ key, label, mine: show(k, m), theirs: show(k, t) }); return keepMine.includes(key) ? m : t;
  };
  const fields = (pre: string, name: string, b: Obj = {}, m: Obj, t: Obj) => Object.fromEntries([...new Set([...Object.keys(t), ...Object.keys(m)])].map((k) => [k, pick(`${pre}.${k}`, `${name}${NAMES[k] ?? k}`, k, b[k], m[k], t[k])]).filter((e) => e[1] !== undefined));
  const B = base as unknown as Obj, M = mine as unknown as Obj, T = theirs as unknown as Obj, out: Obj = {};
  for (const k in WHOLE) { const v = pick(k, WHOLE[k], k, B[k], M[k], T[k]); if (v !== undefined) out[k] = v; }
  out.auction = fields('auction', '', B.auction as Obj, M.auction as Obj, T.auction as Obj);
  for (const list of LISTS) {
    const X = new Map(listOf(base, list).map((x) => [x.id, x])), Y = new Map(listOf(mine, list).map((x) => [x.id, x])), rows: Obj[] = [];
    for (const t of listOf(theirs, list)) { const b = X.get(t.id), m = Y.get(t.id); if (m) rows.push(fields(`${list}.${t.id}`, `${nameOf(list, t)} `, b, m, t)); else if (!b || !same(b, t)) rows.push(t); }
    const has = new Set(listOf(theirs, list).map((x) => x.id));
    for (const m of listOf(mine, list)) if (!has.has(m.id)) { const b = X.get(m.id); if (!b || !same(b, m)) rows.push(m); }
    out[list] = rows;
  }
  return { common: out as unknown as CaseCommon, clashes };
}
