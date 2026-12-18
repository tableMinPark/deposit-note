import { describe, expect, it } from 'vitest';
import { best, bidPrice, breakEvenDeposit, listingRecovery, minPrice, safeBid, settle, subrogate, sweep } from '@/lib/engine';
import { distribute, prorate } from '@/lib/engine/distribution';
import { lookupRule, resolveTier, ruleFor } from '@/lib/engine/smallDeposit';
import table from '@/lib/data/small-deposit-table.json';
import type { CaseCommon, Listing } from '@/lib/types';
import { sample, tenants } from '../fixtures/sample';

const near = (a: number, b: number) => expect(Math.abs(a - b), `${a} ≠ ${b}`).toBeLessThanOrEqual(1.5);
const seoul = { sido: '서울', city: '' };
const t302 = tenants.find((t) => t.unit === '302')!;

describe('대위변제', () => {
  it('대출, 은행 납부, 남는 금액', () => {
    const s = subrogate(80000000, 50000000, { months: 240, loanRatio: 0.8, bankPaymentRatio: 0.1, earlyRepayment: 5000000, monthsPaidBeforeReduction: 0 });
    expect([s.loan, s.bank, s.agreed, s.monthly]).toEqual([64000000, 6400000, 57600000, 240000]); near(s.left, 38600000);
  });
});

describe('최우선변제 기준', () => {
  it('12개 시행일의 전날과 당일', () => {
    const t = table.periods;
    expect(t).toHaveLength(12);
    t.forEach((p, i) => {
      const prev = new Date(p.from + 'T00:00Z'); prev.setUTCDate(prev.getUTCDate() - 1);
      expect(lookupRule(seoul, p.from)!.from).toBe(p.from);
      expect(lookupRule(seoul, prev.toISOString().slice(0, 10))?.from).toBe(t[i - 1]?.from);
    });
  });
  it('2017년과 2018-09-18 근저당', () => {
    expect(lookupRule(seoul, '2017-03-02')).toMatchObject({ maxDeposit: 1e8, priorityAmount: 34000000 });
    expect(ruleFor({ ...sample, rights: [{ ...sample.rights[0], date: '2018-09-18' }] })).toMatchObject({ maxDeposit: 1.1e8, priorityAmount: 37000000 });
  });
  it('시기별 지역 분류', () => {
    const t = (sido: string, city: string, d: string) => resolveTier({ sido, city }, d);
    expect(['2016-03-30', '2016-03-31', '2018-09-18'].map((d) => t('세종', '', d))).toEqual(['other', 'metro', 'overcrowded']);
    expect(['2018-09-17', '2018-09-18'].map((d) => t('경기', '용인시', d))).toEqual(['metro', 'overcrowded']);
    expect(['2018-09-17', '2018-09-18'].map((d) => t('경기', '화성시', d))).toEqual(['other', 'overcrowded']);
    expect(['2021-05-10', '2021-05-11'].map((d) => t('경기', '김포시', d))).toEqual(['metro', 'overcrowded']);
    expect([t('광주', '', '2020-01-01'), t('울산', '울주군', '2020-01-01'), t('경기', '수원시', '2020-01-01')]).toEqual(['metro', 'other', 'overcrowded']);
  });
  it('동 단위 답이 없으면 계산하지 않는다', () => expect(lookupRule({ sido: '인천', city: '구 지역' }, '2020-01-01')).toBeNull());
  it('상한을 넘으면 0원 (인천 2015-11-09)', () => {
    const small = (amount: number) => distribute({ ...sample, property: { sido: '인천', city: '구 지역', inOvercrowded: true }, rights: [{ ...sample.rights[0], date: '2015-11-09' }], tenants: [{ ...t302, tranches: [{ amount }] }] }, 1e9).tenants[0].small;
    expect(small(90000000)).toBe(0); expect(small(80000000)).toBe(27000000);
  });
  it('근저당이 여러 건이면 가장 빠른 날짜', () => expect(ruleFor({ ...sample, rights: [{ ...sample.rights[0], date: '2022-01-01' }, sample.rights[0]] })!.baseDate).toBe('2017-03-02'));
});

describe('배당 규칙', () => {
  it('불변식', () => {
    const c: CaseCommon = { ...sample, auction: { ...sample.auction, executionCost: 8000000, taxSenior: 30000000 } };
    for (let i = 0; i <= 60; i++) {
      const r = settle(c, (c.auction.appraisal * i) / 60);
      expect(r.steps.reduce((a, s) => a + s.paid, 0) + r.owner).toBe(r.bid);
      expect(r.tenants.reduce((a, t) => a + t.auction, 0)).toBeLessThanOrEqual(r.bid);
      expect(r.smallTotal).toBeLessThanOrEqual(Math.max(0, r.bid - 8000000) / 2);
      for (const t of r.tenants) { expect(t.total).toBeLessThanOrEqual(t.deposit); expect(t.auction).toBeGreaterThanOrEqual(0); }
      expect(r.tenants.reduce((a, t) => a + t.lh, 0)).toBeLessThanOrEqual(r.lhGain);
    }
    expect(distribute(sample, 0).tenants.every((t) => t.auction === 0)).toBe(true);
  });
  it('안분은 합계를 지킨다', () => { expect(prorate(100, [50, 50, 50])).toEqual([33, 33, 34]); expect(prorate(10, [0, 0])).toEqual([0, 0]); });
  it('증액분은 자기 확정일자 순위로 받는다', () => {
    const t = { ...tenants[0], moveInDate: '2018-05-14', tranches: [{ amount: 80000000, fixedDate: '2018-05-10' }, { amount: 40000000, fixedDate: '2020-03-09' }] };
    const steps = distribute({ ...sample, tenants: [t, ...tenants.slice(1)] }, 2e9).steps.filter((s) => s.tenantId === '201');
    expect(steps.map((s) => [s.date, s.paid])).toEqual([['2018-05-14', 80000000], ['2020-03-09', 40000000]]);
  });
  it('세금은 최우선변제 다음, 근저당보다 먼저 빠진다', () => {
    const sum = (tax: number) => distribute({ ...sample, auction: { ...sample.auction, taxSenior: tax } }, 1e9);
    expect(sum(1e8).steps.map((s) => s.kind).slice(0, 3)).toEqual(['small', 'tax', 'right']);
    const paid = (tax: number) => sum(tax).tenants.reduce((a, t) => a + t.auction, 0);
    expect(paid(1e8)).toBeLessThan(paid(0));
  });
  it('확정일자가 없으면 최우선변제만 받는다', () => expect(distribute({ ...sample, tenants: [{ ...t302, tranches: [{ amount: 90000000 }] }] }, 2e9).tenants[0].auction).toBe(34000000));
  it('임차권등기를 먼저 했으면 배당요구로 본다', () => expect(distribute({ ...sample, tenants: [{ ...t302, claimed: false, leaseRegisteredAt: '2025-01-01' }] }, 1e9).tenants[0].auction).toBe(90000000));
});

describe('시뮬레이션', () => {
  it('곡선', () => {
    const p = sweep(sample, '302'), b = best(p);
    expect(p).toHaveLength(201); expect(p[0].auction).toBe(0); expect(b.max).toBeLessThanOrEqual(90000000); expect(b.from).toBeLessThanOrEqual(b.to);
  });
  const l: Listing = { id: 'x', title: '', property: seoul, marketPrice: 3e8, deposit: 9e7, mortgageAmount: 1.2e8, mortgageDate: '2022-05-10', seniorDeposits: 0, ratePct: 75, checks: {}, updatedAt: '' };
  it('안전 낙찰가와 손익분기 보증금', () => {
    expect(Math.round(safeBid(l)! / 1e6)).toBe(210);
    expect(listingRecovery(l, 2.25e8)).toBe(9e7);
    expect(breakEvenDeposit(l, 2.25e8)).toBe(1.05e8);
    expect(listingRecovery(l, 2.25e8, 1.06e8)).toBeLessThan(1.06e8);
    expect(safeBid({ ...l, mortgageAmount: 2.9e8 })).toBeNull();
  });
});
