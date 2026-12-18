export interface Property {
  sido: string;
  city: string; // 시·군·구. 필요 없는 지역은 빈 값
  inOvercrowded?: boolean; // 인천·남양주·시흥처럼 동마다 갈리는 곳에서 사용자가 고른 값
  buildingRegisteredAt?: string;
}
export interface SmallDepositRule { maxDeposit: number; priorityAmount: number }
export type RightKind = 'mortgage' | 'jeonse' | 'provisional';
export interface RegisteredRight { id: string; kind: RightKind; date: string; amount: number; target: 'land' | 'building' | 'both' }
export interface DepositTranche { amount: number; fixedDate?: string }
export interface Tenant {
  id: string; unit: string; moveInDate?: string; occupiedAt?: string; leaseRegisteredAt?: string;
  tranches: DepositTranche[]; claimed: boolean; lhApplied: boolean;
}
export interface AuctionInput {
  round: number; manualMinPrice?: number; commencementDate: string; appraisal: number;
  executionCost: number; taxSenior: number; bidRatePct: number; reductionRate: number;
}
export interface SubrogationInput { months: number; loanRatio: number; bankPaymentRatio: number; earlyRepayment: number; monthsPaidBeforeReduction: number }
export interface Todo { id: string; title: string; note?: string; dueDate?: string; done: boolean; guideSlug?: string; memo?: string; dueEvent?: CaseEvent["kind"] }
export const EVENT_KINDS = ['매각기일', '매각결정기일', '배당요구종기', '배당기일', '문건', '송달', '기타'] as const;
export interface CaseEvent { id: string; date: string; kind: (typeof EVENT_KINDS)[number]; title: string }
export interface CaseCommon {
  title: string; court: string; courtCaseNo: string; property: Property; auction: AuctionInput;
  rights: RegisteredRight[]; smallDepositOverride?: SmallDepositRule; tenants: Tenant[]; lhAppraisalRatePct: number; events: CaseEvent[];
}
export interface CaseState extends CaseCommon {
  id: string; planId: string; revision: number; sharedAt?: string; imported?: boolean;
  myTenantId?: string; subrogation: SubrogationInput; todos: Todo[]; updatedAt: string;
}
export interface Listing {
  id: string; title: string; property: Property; marketPrice: number; deposit: number; mortgageAmount: number; mortgageDate?: string;
  seniorDeposits: number; ratePct: number; checks: Record<string, boolean>; updatedAt: string;
}
