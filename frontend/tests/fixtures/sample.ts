import type { CaseCommon, Tenant } from '@/lib/types';
// 지어낸 시험 건물. 실제 건물·사건과 관계없는 값이다
const rows = `201 2018-05-14 2018-05-10 O 12000|101 2018-09-03 2018-09-03 O 9000|202 2019-02-11 2019-01-28 O 11000|301 2019-07-22 2019-07-22 O 8000|102 2020-03-16 2020-03-02 O 10000|302 2021-06-07 2021-05-24 O 9000|203 2022-01-10 2022-01-10 O 13000|303 2023-04-17 2023-04-03 O 7000|401 2024-02-05 - X 10000|402 2024-09-30 2024-09-16 O 5000`;
export const tenants: Tenant[] = rows.split('|').map((r) => {
  const [unit, m, f, c, d] = r.split(' ');
  return { id: unit, unit, moveInDate: m, claimed: c === 'O', lhApplied: true, tranches: [{ amount: +d * 10000, fixedDate: f === '-' ? undefined : f }] };
});
export const sample: CaseCommon = {
  title: '시험 건물', court: '', courtCaseNo: '', property: { sido: '서울', city: '' },
  auction: { round: 3, commencementDate: '2025-04-07', appraisal: 1600000000, executionCost: 0, taxSenior: 0, bidRatePct: 110, reductionRate: 0.8 },
  rights: [{ id: 'm', kind: 'mortgage', date: '2017-03-02', amount: 450000000, target: 'both' }], tenants, lhAppraisalRatePct: 85, events: [],
};
