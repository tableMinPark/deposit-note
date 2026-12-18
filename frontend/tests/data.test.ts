import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { bidPrice, settle } from '@/lib/engine';
import { buildExcel, parseExcel } from '@/lib/excel';
import { caseSchema, dataSchema } from '@/lib/schema';
import { comparePlan, decodePlan, encodePlan, planToCase, updateCase } from '@/lib/share';
import { makeCase } from '@/lib/store';
import type { CaseCommon } from '@/lib/types';
import { sample } from './fixtures/sample';

const result = (c: CaseCommon) => Object.fromEntries(settle(c, bidPrice(c.auction)).tenants.map((t) => [t.tenant.unit, [t.small, t.auction, t.lh]]));

describe('엑셀 (C-10)', () => {
  it('내보낸 파일을 다시 읽으면 같다', () => {
    const c = { ...makeCase(sample), tenants: sample.tenants.map((t, i) => (i ? t : { ...t, tranches: [{ amount: 8e7, fixedDate: '2018-05-10' }, { amount: 4e7, fixedDate: '2020-03-09' }] })) };
    const { data, bad } = parseExcel(XLSX, XLSX.write(buildExcel(XLSX, c, settle(c, bidPrice(c.auction))), { type: 'array', bookType: 'xlsx' }));
    expect(bad).toEqual([]); expect(data.rights[0].date).toBe('2017-03-02'); expect(data.tenants.find((t) => t.unit === '201')!.tranches).toEqual(c.tenants[0].tranches);
    expect(result({ ...data, property: c.property })).toEqual(result(c));
  });
  it('못 읽은 행을 알려 준다', () => {
    const ws = XLSX.utils.aoa_to_sheet([['호수', '임차인', '전입신고', '확정일자', '배당요구여부', '보증금'], [101, '아무개', '2020-01-02', '2020.1.3', 'O', '9,000,000'], ['', '', '', '', '', 100], [102, '', '어제', '', 'O', 100], [101, '', '', '', 'O', 100], [103, '', '', '', 'X', '모름']]);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'a');
    const r = parseExcel(XLSX, XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
    expect(r.data.tenants).toEqual([{ id: 'u101', unit: '101', moveInDate: '2020-01-02', claimed: true, lhApplied: false, tranches: [{ amount: 9000000, fixedDate: '2020-01-03' }] }]);
    expect(r.bad.map((b) => b.row)).toEqual([3, 4, 5, 6]); expect(JSON.stringify(r)).not.toContain('아무개');
  });
});

describe('공유 (B-17, B-18)', () => {
  const mine = { ...makeCase(sample), revision: 1, sharedAt: '2026-12-18T00:00:00.000Z', myTenantId: '302', subrogation: { months: 111, loanRatio: 0.7, bankPaymentRatio: 0.1, earlyRepayment: 7654321, monthsPaidBeforeReduction: 3 } };
  const plan = decodePlan(`#p=${encodePlan(mine)}`)!;
  it('같은 배당표가 나오고 개인 정보는 없다', () => {
    expect(result(plan.common)).toEqual(result(mine));
    expect(JSON.stringify(plan)).not.toMatch(/7654321|myTenantId|subrogation|todos/);
    expect(encodePlan(mine).length).toBeLessThan(6000);
  });
  it('깨진 링크는 null', () => { for (const h of ['', '#p=', '#p=abc', `#p=${encodePlan(mine).slice(0, 300)}`]) expect(decodePlan(h)).toBeNull(); });
  it('갱신해도 내 호수와 대출 조건은 남고 낮은 버전은 막는다', () => {
    const saved = { ...planToCase(plan, '302'), subrogation: mine.subrogation };
    expect(saved.tenants.find((t) => t.id === saved.myTenantId)!.unit).toBe('302'); expect(comparePlan(plan, saved)).toBe('same');
    const v2 = decodePlan(`#p=${encodePlan({ ...mine, revision: 2, tenants: mine.tenants.slice(3) })}`)!;
    expect(comparePlan(v2, saved)).toBe('newer');
    const next = updateCase(saved, v2);
    expect(next.tenants.find((t) => t.id === next.myTenantId)!.unit).toBe('302'); expect(next.subrogation).toEqual(mine.subrogation); expect(next.todos).toEqual(saved.todos); expect(next.tenants).toHaveLength(sample.tenants.length - 3);
    expect(comparePlan(plan, next)).toBe('older');
  });
});

describe('저장 형식 (C-11)', () => {
  it('새 사건은 검사를 통과하고 모르는 항목은 버린다', () => {
    const c = makeCase(sample);
    expect(caseSchema.parse(JSON.parse(JSON.stringify(c)))).toEqual(JSON.parse(JSON.stringify(c)));
    expect(JSON.stringify(caseSchema.parse({ ...c, tenants: [{ ...c.tenants[0], name: '아무개' }] }))).not.toContain('아무개');
    expect(() => dataSchema.parse({ cases: [{ ...c, auction: { ...c.auction, appraisal: 'x' } }], listings: [], checks: {} })).toThrow();
  });
});
