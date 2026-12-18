import table from '@/lib/data/small-deposit-table.json';
import { METRO, OVERCROWDED, splitQuestion } from '@/lib/data/regions';
import type { CaseCommon, Property, RegisteredRight, SmallDepositRule } from '@/lib/types';

export type Tier = 'seoul' | 'overcrowded' | 'metro' | 'other';
type Period = { from: string; kind: string; excludeCounty?: boolean; limits: Partial<Record<Tier, number[]>>; extra?: { overcrowded: string[]; metro: string[] } };
const periods = table.periods as Period[];
export const TABLE_VERIFIED_AT = table.verifiedAt;
export const TIER_NAME: Record<Tier, string> = { seoul: '서울', overcrowded: '과밀억제권역 등', metro: '광역시 등', other: '그 밖의 지역' };

const periodOf = (date: string) => periods.filter((p) => p.from <= date).at(-1);

/** 지역 판정에 사용자 답이 더 필요한가 */
export const needsSplitAnswer = (p: Property) => !!splitQuestion(p.sido, p.city) && p.inOvercrowded === undefined;

export function resolveTier(p: Property, date: string): Tier | null {
  const period = periodOf(date);
  if (!period || !p.sido) return null;
  const county = p.city.endsWith('군');
  const metroCity = METRO.includes(p.sido);
  const over = p.sido === '서울' || OVERCROWDED.includes(p.city) || (!!splitQuestion(p.sido, p.city) && !!p.inOvercrowded);
  if (period.kind === 'two') return (p.sido === '서울' || metroCity) && !(period.excludeCounty && county) ? 'metro' : 'other';
  if (period.kind === 'three') return over ? 'overcrowded' : metroCity && !county && p.sido !== '인천' ? 'metro' : 'other';
  if (p.sido === '서울') return 'seoul';
  const name = p.sido === '세종' ? '세종' : p.sido === '경기' ? p.city : '';
  if (over || period.extra!.overcrowded.includes(name)) return 'overcrowded';
  if ((metroCity && !county) || period.extra!.metro.includes(name)) return 'metro';
  return 'other';
}

export interface AppliedRule extends SmallDepositRule { source: 'table' | 'manual'; baseDate?: string; from?: string; tier?: Tier; uncertain?: boolean }

export function lookupRule(p: Property, date: string): AppliedRule | null {
  if (!date || needsSplitAnswer(p) || (p.sido === '경기' && !p.city)) return null;
  const period = periodOf(date);
  const tier = resolveTier(p, date);
  if (!period || !tier) return null;
  const [max, amount] = period.limits[tier]!;
  // 2017-06-20 이전의 과밀억제권역 범위는 원문을 확인하지 못했다
  const uncertain = date < '2017-06-20' && p.sido !== '서울' && tier === 'overcrowded';
  return { maxDeposit: max * 10000, priorityAmount: amount * 10000, source: 'table', baseDate: date, from: period.from, tier, uncertain };
}

/** 기준일을 고르는 유일한 곳: 가장 빠른 근저당(담보권)의 설정일 */
export const baseDateOf = (rights: RegisteredRight[]): string | undefined => rights.map((r) => r.date).filter(Boolean).sort()[0];

export function ruleFor(c: Pick<CaseCommon, 'property' | 'rights' | 'smallDepositOverride'>): AppliedRule | null {
  // 설정일로 기준표를 찾을 수 있으면 언제나 그 값을 쓴다. 직접 입력한 값은 찾을 수 없을 때만 쓴다
  const date = baseDateOf(c.rights), o = c.smallDepositOverride;
  return (date && lookupRule(c.property, date)) || (o?.maxDeposit && o.priorityAmount ? { ...o, source: 'manual' } : null);
}
