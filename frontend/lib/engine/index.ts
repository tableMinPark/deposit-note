import type { AuctionInput, CaseCommon, Listing, SubrogationInput } from '@/lib/types';
import { distribute, prorate, type DistInput, type DistResult, type TenantResult } from './distribution';

/* 회차별 최저가와 낙찰가 (C-02) */
export function minPrice(a: AuctionInput, round = a.round): number {
  if (a.manualMinPrice && round === a.round) return a.manualMinPrice;
  return Math.round(a.appraisal * a.reductionRate ** (round - 1));
}
export const bidPrice = (a: AuctionInput, rate = a.bidRatePct) => Math.round(Math.min(a.appraisal, (minPrice(a) * rate) / 100));

/* LH 매입 차익 (B-06): 경매 배당 뒤 못 받은 금액 비율로 나눈다 */
export interface FinalTenant extends TenantResult { lh: number; total: number; unpaid: number }
export interface FullResult extends Omit<DistResult, 'tenants'> { tenants: FinalTenant[]; lhPrice: number; lhGain: number }
export function settle(c: CaseCommon, bid: number): FullResult {
  const d = distribute(c, bid);
  const lhPrice = Math.round((c.auction.appraisal * c.lhAppraisalRatePct) / 100);
  const lhGain = Math.max(0, lhPrice - d.bid);
  const share = prorate(lhGain, d.tenants.map((t) => (t.tenant.lhApplied ? t.deposit - t.auction : 0)));
  return { ...d, lhPrice, lhGain, tenants: d.tenants.map((t, i) => ({ ...t, lh: share[i], total: t.auction + share[i], unpaid: t.deposit - t.auction - share[i] })) };
}

/* 대위변제와 감면 (B-07) */
export function subrogate(deposit: number, total: number, s: SubrogationInput) {
  const loan = Math.round(deposit * s.loanRatio), bank = Math.round(loan * s.bankPaymentRatio), agreed = Math.max(0, loan - bank);
  const monthly = s.months > 0 ? Math.round(agreed / s.months) : 0;
  const left = Math.max(0, total - s.earlyRepayment - bank);
  const cut = (rate: number) => { const due = Math.max(0, Math.round(agreed * (1 - rate)) - s.earlyRepayment - monthly * s.monthsPaidBeforeReduction); return { rate, due, short: Math.max(0, due - left) }; };
  return { loan, bank, agreed, monthly, left, cut25: cut(0.25), cut35: cut(0.35), prepay: Math.min(Math.round(loan * 0.1), total) };
}

/* 낙찰가 시뮬레이션 (C-05) */
export function sweep(c: CaseCommon, myId: string, n = 200) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const bid = Math.round((c.auction.appraisal * i) / n), r = settle(c, bid).tenants.find((t) => t.tenant.id === myId);
    return { bid, total: r?.total ?? 0, auction: r?.auction ?? 0 };
  });
}
export function best(points: { bid: number; total: number }[]) {
  const max = Math.max(...points.map((p) => p.total)), at = points.filter((p) => p.total >= max - 1);
  return { max, from: at[0]?.bid ?? 0, to: at.at(-1)?.bid ?? 0 };
}

/* 계약 전 (A-01, A-02): 나보다 앞선 빚을 모두 나보다 빠른 권리로 놓고 같은 엔진으로 계산한다 */
function listingInput(l: Listing, deposit: number): DistInput {
  const d = l.mortgageDate;
  return {
    property: l.property,
    rights: d ? [{ id: 'm', kind: 'mortgage', date: d, amount: l.mortgageAmount, target: 'both' }] : [],
    auction: { commencementDate: '', executionCost: 0, taxSenior: l.seniorDeposits + (d ? 0 : l.mortgageAmount) },
    tenants: [{ id: 'me', unit: '내 집', moveInDate: '9999-01-01', claimed: true, lhApplied: false, tranches: [{ amount: deposit, fixedDate: '9999-01-01' }] }],
  };
}
export const listingResult = (l: Listing, bid: number) => distribute(listingInput(l, l.deposit), bid);
export const listingRecovery = (l: Listing, bid: number, deposit = l.deposit) => distribute(listingInput(l, deposit), bid).tenants[0].auction;

/** 이 금액 이상이면 항상 전액 회수되는 가장 낮은 낙찰가. 시세대로 팔려도 부족하면 null */
export function safeBid(l: Listing, n = 400): number | null {
  const full = (b: number) => listingRecovery(l, b) >= l.deposit;
  if (!full(l.marketPrice)) return null;
  let hi = l.marketPrice, lo = 0;
  for (let i = n - 1; i >= 0; i--) { const b = Math.round((l.marketPrice * i) / n); if (full(b)) hi = b; else { lo = b; break; } }
  while (hi - lo > 1000) { const m = Math.round((hi + lo) / 2); if (full(m)) hi = m; else lo = m; }
  return hi;
}
/** 이 낙찰가에서 전액 회수되는 가장 큰 보증금 (10만 원 단위) */
export function breakEvenDeposit(l: Listing, bid: number): number {
  const step = 100_000;
  const ahead = l.mortgageAmount + l.seniorDeposits, top = Math.max(bid - ahead, listingResult(l, bid).rule?.priorityAmount ?? 0);
  for (let d = Math.floor(Math.min(bid, top) / step) * step; d > 0; d -= step) if (listingRecovery(l, bid, d) >= d) return d;
  return 0;
}
