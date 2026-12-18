import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';
import { dataSchema, type AppData } from '@/lib/schema';
import { defaultTodos } from '@/lib/data/todos';
import { uid } from '@/lib/format';
import type { CaseCommon, CaseState, Listing } from '@/lib/types';

const KEY = 'deposit-note', VERSION = 1;
export const emptyData = (): AppData => ({ cases: [], listings: [], checks: {}, lastBackupAt: undefined });

/** 저장 상태. 저장소가 막혀 있으면 saveError로 화면에 알린다 */
export const useStatus = create(() => ({ ready: false, saveError: false, broken: false }));

const storage: PersistStorage<AppData> = {
  getItem: (name) => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(name); } catch { useStatus.setState({ saveError: true }); }
    if (!raw) return null;
    try {
      const j = JSON.parse(raw);
      return { version: j.version, state: dataSchema.parse(j.state) };
    } catch {
      // 읽지 못한 원본은 지우지 않고 옆에 남겨 둔다
      try { localStorage.setItem(`${KEY}-broken`, raw); } catch { /* 저장소가 막힘 */ }
      useStatus.setState({ broken: true });
      return null;
    }
  },
  setItem: (name, value) => {
    try { localStorage.setItem(name, JSON.stringify(value)); if (useStatus.getState().saveError) useStatus.setState({ saveError: false }); }
    catch { useStatus.setState({ saveError: true }); }
  },
  removeItem: (name) => { try { localStorage.removeItem(name); } catch { /* 저장소가 막힘 */ } },
};

export const useStore = create<AppData>()(persist(emptyData, { name: KEY, version: VERSION, storage, skipHydration: true, migrate: (s) => s as AppData }));

export async function loadStore() { await useStore.persist.rehydrate(); useStatus.setState({ ready: true }); }
/** 다른 탭에서 고친 내용을 받아 온다 */
export function watchOtherTabs() {
  const f = (e: StorageEvent) => { if (e.key === KEY && e.newValue) void useStore.persist.rehydrate(); };
  addEventListener('storage', f);
  return () => removeEventListener('storage', f);
}

/* ---------- 사건 ---------- */
const now = () => new Date().toISOString();
export function makeCase(p: Partial<CaseCommon> = {}): CaseState {
  return {
    id: uid(), planId: crypto.randomUUID(), revision: 0, title: '우리 건물 경매', court: '', courtCaseNo: '', property: { sido: '', city: '' },
    auction: { round: 1, commencementDate: '', appraisal: 0, executionCost: 0, taxSenior: 0, bidRatePct: 100, reductionRate: 0.8 },
    rights: [], tenants: [], lhAppraisalRatePct: 0, events: [],
    subrogation: { months: 240, loanRatio: 0.8, bankPaymentRatio: 0.1, earlyRepayment: 0, monthsPaidBeforeReduction: 0 },
    todos: defaultTodos(), updatedAt: now(), ...p,
  };
}
export function addCase(c: CaseState) { useStore.setState((s) => ({ cases: [...s.cases, c] })); return c.id; }
export function patchCase(id: string, f: Partial<CaseState> | ((c: CaseState) => Partial<CaseState>)) {
  useStore.setState((s) => ({ cases: s.cases.map((c) => (c.id === id ? { ...c, ...(typeof f === 'function' ? f(c) : f), updatedAt: now() } : c)) }));
}
export const removeCase = (id: string) => useStore.setState((s) => ({ cases: s.cases.filter((c) => c.id !== id) }));

/* ---------- 후보 집 ---------- */
export function saveListing(l: Listing) {
  const v = { ...l, updatedAt: now() };
  useStore.setState((s) => ({ listings: s.listings.some((x) => x.id === l.id) ? s.listings.map((x) => (x.id === l.id ? v : x)) : [...s.listings, v] }));
}
export const removeListing = (id: string) => useStore.setState((s) => ({ listings: s.listings.filter((x) => x.id !== id) }));

/** 매물 → 피해 대응 사건 (A-06) */
export function caseFromListing(l: Listing): CaseState {
  const me = uid();
  return {
    ...makeCase({
      title: l.title || '우리 건물 경매', property: l.property,
      auction: { round: 1, commencementDate: '', appraisal: l.marketPrice, executionCost: 0, taxSenior: 0, bidRatePct: l.ratePct, reductionRate: 0.8 },
      rights: l.mortgageAmount || l.mortgageDate ? [{ id: uid(), kind: 'mortgage', date: l.mortgageDate ?? '', amount: l.mortgageAmount, target: 'both' }] : [],
      tenants: [{ id: me, unit: '내 집', tranches: [{ amount: l.deposit }], claimed: true, lhApplied: false }],
    }),
    myTenantId: me,
  };
}
