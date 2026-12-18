import { date, uid, won } from '@/lib/format';
import type { CaseCommon } from '@/lib/types';
import type { CourtData } from './types';

export interface DiffLine { key: string; label: string; now: string; next: string; apply: (c: CaseCommon) => CaseCommon }
/** 법원에서 읽은 값과 지금 값이 다른 것만 고른다. 청구금액은 근저당이 아니므로 다루지 않는다 (B-15) */
export function diffCourt(c: CaseCommon, d: CourtData): DiffLine[] {
  const L: DiffLine[] = [], a = c.auction;
  const auction = (key: string, label: string, now: string, next: string, p: Partial<CaseCommon['auction']>) => L.push({ key, label, now, next, apply: (x) => ({ ...x, auction: { ...x.auction, ...p } }) });
  if (d.appraisal && d.appraisal !== a.appraisal) auction('appraisal', '감정가', a.appraisal ? won(a.appraisal) : '없음', won(d.appraisal), { appraisal: d.appraisal });
  if (d.round && d.round !== a.round) auction('round', '회차', `${a.round}회차`, `${d.round}회차`, { round: d.round, manualMinPrice: undefined });
  if (d.minPrice && d.minPrice !== a.manualMinPrice) auction('min', '최저가', a.manualMinPrice ? won(a.manualMinPrice) : '직접 입력 안 함', won(d.minPrice), { manualMinPrice: d.minPrice });
  if (d.commencementDate && d.commencementDate !== a.commencementDate) auction('start', '경매개시결정', date(a.commencementDate || undefined), date(d.commencementDate), { commencementDate: d.commencementDate });
  for (const e of d.events) {
    if (c.events.some((x) => x.date === e.date && x.kind === e.kind && (x.title === e.title || !['문건', '송달', '기타'].includes(e.kind)))) continue;
    L.push({ key: `e-${e.date}-${e.kind}-${e.title}`, label: e.kind, now: '없음', next: `${date(e.date)}${e.title ? `, ${e.title}` : ''}`, apply: (x) => ({ ...x, events: [...x.events, { id: uid(), ...e }] }) });
  }
  return L;
}
export const applyCourt = (c: CaseCommon, lines: DiffLine[], keys: string[]) => lines.filter((l) => keys.includes(l.key)).reduce((x, l) => l.apply(x), c);
