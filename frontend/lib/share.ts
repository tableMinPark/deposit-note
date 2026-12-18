import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { z } from 'zod';
import { commonSchema } from '@/lib/schema';
import { makeCase } from '@/lib/store';
import type { CaseCommon, CaseState } from '@/lib/types';

const V = 1, MAX = 200_000;
export interface SharedPlan { v: number; planId: string; revision: number; sharedAt: string; common: CaseCommon }

/** 공유하는 것은 건물 공통 정보뿐이다. 내 호수, 대출 조건, 할 일은 여기에 없다 (B-17) */
export function commonOf(c: CaseState): CaseCommon {
  return {
    title: c.title, court: c.court, courtCaseNo: c.courtCaseNo, property: c.property, auction: c.auction, rights: c.rights, smallDepositOverride: c.smallDepositOverride,
    // 세대 id에는 기기마다 다른 값이 들어가므로 순서로 바꿔 보낸다
    tenants: c.tenants.map((t, i) => ({ ...t, id: `t${i}` })), lhAppraisalRatePct: c.lhAppraisalRatePct, events: c.events,
  };
}
export const encodePlan = (c: CaseState) => compressToEncodedURIComponent(JSON.stringify({ v: V, planId: c.planId, revision: c.revision, sharedAt: c.sharedAt, common: commonOf(c) }));

const planSchema = z.object({ v: z.literal(V), planId: z.string().min(1).max(60), revision: z.number().int().min(1), sharedAt: z.string().max(40).refine((s) => !isNaN(Date.parse(s))), common: commonSchema });
export function decodePlan(hash: string): SharedPlan | null {
  const raw = /[#&]p=([^&]+)/.exec(hash)?.[1];
  if (!raw || raw.length > MAX) return null;
  try { return planSchema.parse(JSON.parse(decompressFromEncodedURIComponent(raw) ?? '')) as SharedPlan; } catch { return null; }
}

export type Compare = 'new' | 'same' | 'newer' | 'older' | 'conflict';
/** 저장해 둔 것과 비교한다. 낮은 버전으로는 덮어쓰지 않는다 (B-18) */
export function comparePlan(p: SharedPlan, saved?: CaseState): Compare {
  if (!saved) return 'new';
  if (p.revision !== saved.revision) return p.revision > saved.revision ? 'newer' : 'older';
  return p.sharedAt === saved.sharedAt ? 'same' : 'conflict';
}
export function planToCase(p: SharedPlan, unit: string): CaseState {
  return { ...makeCase(p.common), planId: p.planId, revision: p.revision, sharedAt: p.sharedAt, imported: true, myTenantId: p.common.tenants.find((t) => t.unit === unit)?.id };
}
/** 공통 정보만 바꾸고 내 호수, 대출 조건, 할 일은 남긴다 */
export function updateCase(saved: CaseState, p: SharedPlan): CaseState {
  const unit = saved.tenants.find((t) => t.id === saved.myTenantId)?.unit;
  return { ...saved, ...p.common, smallDepositOverride: p.common.smallDepositOverride, revision: p.revision, sharedAt: p.sharedAt, myTenantId: p.common.tenants.find((t) => t.unit === unit)?.id };
}
