import { z } from 'zod';
import { EVENT_KINDS, type CaseCommon, type CaseState, type Listing } from '@/lib/types';

/* 저장소·백업 파일·공유 링크에서 들어오는 값은 모두 여기서 거른다. 모르는 항목(이름 등)은 버려진다 */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optDay = z.preprocess((v) => v || undefined, day.optional());
const won = z.number().finite().min(0).max(1e13);
const text = z.string().max(200);
const id = z.string().min(1).max(60);

const property = z.object({ sido: z.string().max(10), city: z.string().max(20), inOvercrowded: z.boolean().optional(), buildingRegisteredAt: optDay });
const auction = z.object({
  round: z.number().int().min(1).max(20), manualMinPrice: won.optional(), commencementDate: z.union([day, z.literal('')]), appraisal: won,
  executionCost: won, taxSenior: won, bidRatePct: z.number().min(0).max(1000), reductionRate: z.number().min(0.1).max(1),
});
const right = z.object({ id, kind: z.enum(['mortgage', 'jeonse', 'provisional']), date: z.union([day, z.literal('')]), amount: won, target: z.enum(['land', 'building', 'both']) });
const tenant = z.object({
  id, unit: z.string().max(12), moveInDate: optDay, occupiedAt: optDay, leaseRegisteredAt: optDay,
  tranches: z.array(z.object({ amount: won, fixedDate: optDay })).min(1).max(10), claimed: z.boolean(), lhApplied: z.boolean(),
});
const event = z.object({ id, date: day, kind: z.enum(EVENT_KINDS), title: text });
const todo = z.object({ id, title: text, note: text.optional(), dueDate: optDay, done: z.boolean(), guideSlug: z.string().max(60).optional(), memo: z.string().max(2000).optional(), dueEvent: z.enum(EVENT_KINDS).optional() });

const commonShape = {
  title: text, court: text, courtCaseNo: text, property, auction, rights: z.array(right).max(50),
  smallDepositOverride: z.object({ maxDeposit: won, priorityAmount: won }).optional(),
  tenants: z.array(tenant).max(300), lhAppraisalRatePct: z.number().min(0).max(200), events: z.array(event).max(300),
};
export const commonSchema = z.object(commonShape) as unknown as z.ZodType<CaseCommon>;
export const caseSchema = z.object({
  ...commonShape, id, planId: id, revision: z.number().int().min(0), sharedAt: z.string().max(40).optional(), imported: z.boolean().optional(),
  myTenantId: id.optional(), updatedAt: z.string().max(40), todos: z.array(todo).max(300),
  subrogation: z.object({ months: z.number().min(0).max(1200), loanRatio: z.number().min(0).max(1), bankPaymentRatio: z.number().min(0).max(1), earlyRepayment: won, monthsPaidBeforeReduction: z.number().min(0).max(1200) }),
}) as unknown as z.ZodType<CaseState>;
export const listingSchema = z.object({
  id, title: text, property, marketPrice: won, deposit: won, mortgageAmount: won, mortgageDate: optDay, seniorDeposits: won,
  ratePct: z.number().min(0).max(200), checks: z.record(z.string(), z.boolean()), updatedAt: z.string().max(40),
}) as unknown as z.ZodType<Listing>;

export interface AppData { cases: CaseState[]; listings: Listing[]; checks: Record<string, boolean>; lastBackupAt?: string }
export const dataSchema = z.object({
  cases: z.array(caseSchema), listings: z.array(listingSchema), checks: z.record(z.string(), z.boolean()), lastBackupAt: z.string().max(40).optional(),
}) as unknown as z.ZodType<AppData>;
