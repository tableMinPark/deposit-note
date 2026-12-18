import type { CaseCommon, Tenant } from '@/lib/types';
import { ruleFor, type AppliedRule } from './smallDeposit';

export type DistInput = Pick<CaseCommon, 'property' | 'rights' | 'smallDepositOverride' | 'tenants'> & {
  auction: Pick<CaseCommon['auction'], 'commencementDate' | 'executionCost' | 'taxSenior'>;
};
export interface Step { kind: 'cost' | 'small' | 'tax' | 'right' | 'tenant'; label: string; date?: string; tenantId?: string; paid: number; remaining: number; payouts?: Record<string, number> }
export interface TenantResult { tenant: Tenant; deposit: number; order?: number; rankDate?: string; small: number; auction: number; reason?: string }
export interface DistResult { bid: number; rule: AppliedRule | null; tenants: TenantResult[]; steps: Step[]; owner: number; smallTotal: number; smallCut: boolean }

export const depositOf = (t: Tenant) => t.tranches.reduce((a, x) => a + x.amount, 0);
const latest = (...d: (string | undefined)[]) => d.filter(Boolean).sort().at(-1);
const enteredAt = (t: Tenant) => (t.moveInDate ? latest(t.moveInDate, t.occupiedAt) : undefined);
export const rankDateOf = (t: Tenant, i = 0) => (t.moveInDate && t.tranches[i]?.fixedDate ? latest(t.moveInDate, t.occupiedAt, t.tranches[i].fixedDate) : undefined);
/** 개시결정등기 전에 임차권등기를 마쳤으면 배당요구를 한 것으로 본다 */
export const hasClaimed = (t: Tenant, commencement: string) => t.claimed || (!!t.leaseRegisteredAt && !!commencement && t.leaseRegisteredAt < commencement);

/** 비율대로 나누고, 남는 원은 나머지가 큰 순서로 1원씩 붙여 합계를 지킨다 */
export function prorate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return weights.map(() => 0);
  if (total >= sum) return [...weights];
  const exact = weights.map((w) => (w / sum) * total), out = exact.map(Math.floor);
  const rest = Math.round(total - out.reduce((a, b) => a + b, 0));
  exact.map((x, i) => ({ i, r: x - out[i] })).sort((a, b) => b.r - a.r || b.i - a.i).slice(0, rest).forEach(({ i }) => out[i]++);
  return out;
}

export const RIGHT_LABEL = { mortgage: '근저당', jeonse: '전세권', provisional: '담보가등기' };

/** 경매비용 → 최우선변제(1/2 한도, 안분) → 먼저 받는 세금 → 날짜순으로 담보권과 확정일자 임차인 */
export function distribute(c: DistInput, bidRaw: number): DistResult {
  const bid = Math.max(0, Math.round(bidRaw));
  const rule = ruleFor(c);
  const start = c.auction.commencementDate;
  const steps: Step[] = [];
  let left = bid;
  const pay = (want: number) => { const p = Math.min(left, Math.max(0, Math.round(want))); left -= p; return p; };
  const push = (s: Omit<Step, 'remaining'>) => { if (s.paid > 0) steps.push({ ...s, remaining: left }); };
  const res = new Map<string, TenantResult>(c.tenants.map((t) => [t.id, { tenant: t, deposit: depositOf(t), small: 0, auction: 0 }]));

  const cost = pay(c.auction.executionCost);
  push({ kind: 'cost', label: '경매비용', paid: cost });

  const eligible = c.tenants.map((t) => {
    const r = res.get(t.id)!;
    const entered = enteredAt(t);
    if (!hasClaimed(t, start)) { r.reason = '배당요구를 하지 않았습니다'; return 0; }
    if (!rule) { r.reason = '근저당 설정일이나 지역이 없어 계산하지 못했습니다'; return 0; }
    if (!entered) { r.reason = '전입일이 없습니다'; return 0; }
    if (start && entered >= start) { r.reason = '경매개시결정 등기 뒤에 전입했습니다'; return 0; }
    if (r.deposit > rule.maxDeposit) { r.reason = '보증금이 최우선변제 상한을 넘습니다'; return 0; }
    return Math.min(rule.priorityAmount, r.deposit);
  });
  const want = eligible.reduce((a, b) => a + b, 0);
  const small = prorate(Math.min(want, Math.floor((bid - cost) / 2), left), eligible);
  const payouts: Record<string, number> = {};
  c.tenants.forEach((t, i) => { if (small[i]) { const r = res.get(t.id)!; r.small = r.auction = small[i]; payouts[t.id] = small[i]; } });
  const smallTotal = pay(small.reduce((a, b) => a + b, 0));
  push({ kind: 'small', label: `최우선변제 ${Object.keys(payouts).length}세대`, date: rule?.baseDate, paid: smallTotal, payouts });
  const tax = pay(c.auction.taxSenior);
  push({ kind: 'tax', label: '먼저 받는 세금', paid: tax });

  // 같은 날이면 담보권이 먼저다 (대항력은 전입 다음 날 생김)
  type Claim = { date: string; seq: number; right?: number; tenant?: Tenant; tranche?: number };
  const claims: Claim[] = [
    ...c.rights.map((r, right) => ({ date: r.date || '0000', seq: 0, right })),
    ...c.tenants.filter((t) => hasClaimed(t, start)).flatMap((tenant) => tenant.tranches.map((_, tranche) => ({ date: rankDateOf(tenant, tranche) ?? '', seq: 1, tenant, tranche })).filter((x) => x.date)),
  ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.seq - b.seq));

  let order = 0;
  const smallLeft = new Map(c.tenants.map((t) => [t.id, res.get(t.id)!.small]));
  for (const x of claims) {
    if (x.right !== undefined) {
      const r = c.rights[x.right], p = pay(r.amount);
      push({ kind: 'right', label: RIGHT_LABEL[r.kind], date: r.date, paid: p });
      continue;
    }
    const t = x.tenant!, r = res.get(t.id)!;
    if (!r.order) { r.order = ++order; r.rankDate = x.date; }
    const amount = t.tranches[x.tranche!].amount;
    const covered = Math.min(amount, smallLeft.get(t.id)!);
    smallLeft.set(t.id, smallLeft.get(t.id)! - covered);
    const p = pay(amount - covered);
    r.auction += p;
    push({ kind: 'tenant', label: `${t.unit}호`, date: x.date, tenantId: t.id, paid: p });
  }
  return { bid, rule, tenants: [...res.values()], steps, owner: left, smallTotal, smallCut: want > smallTotal };
}
