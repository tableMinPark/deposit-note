'use client';
import { create } from 'zustand';
import { commonSchema } from '@/lib/schema';
import { addCase, makeCase, patchCase, useStatus, useStore } from '@/lib/store';
import type { CaseCommon, CaseState } from '@/lib/types';
import { call } from './client';
import { merge, same, type Conflict } from './merge';
import { Fail } from './types';

interface Link { user: string; remote: string; rev: number; base: CaseCommon; role: 'owner' | 'edit' | 'view'; sent?: string }
export interface Clashing { id: string; base: CaseCommon; theirs: CaseCommon; rev: number; list: Conflict[] }
interface S { ready: boolean; me: { id: string; provider: 'google' | 'kakao' | 'test' } | null; login?: { google: boolean; kakao: boolean; test: boolean }; push: string | null; links: Record<string, Link>; state: Record<string, 'ok' | 'busy' | 'offline' | 'auth' | 'error'>; clash: Clashing | null; unread: number; gone: string[] }
const KEY = 'deposit-note-sync';
export const useSync = create<S>(() => ({ ready: false, me: null, push: null, links: {}, state: {}, clash: null, unread: 0, gone: [] }));
const GONE = `${KEY}-gone`;
const setGone = (gone: string[]) => { useSync.setState({ gone }); try { localStorage.setItem(GONE, JSON.stringify(gone)); } catch { /* 이번에만 보인다 */ } };
export const clearGone = (id: string) => setGone(useSync.getState().gone.filter((x) => x !== id));
const keep = (links: S['links']) => { useSync.setState({ links }); try { localStorage.setItem(KEY, JSON.stringify(links)); } catch { useStatus.setState({ saveError: true }); } };
const setLink = (id: string, p: Partial<Link>) => { const l = useSync.getState().links; if (l[id]) keep({ ...l, [id]: { ...l[id], ...p } }); };
export const unlink = (id: string) => { const { [id]: _, ...rest } = useSync.getState().links; keep(rest); };
const mark = (id: string, s: S['state'][string]) => useSync.setState((x) => ({ state: { ...x.state, [id]: s } }));

/** 함께 쓰는 부분. 예상 낙찰가는 각자 움직여 보는 값이라 서버에 보내지 않는다 */
export function shared(c: CaseState): CaseCommon {
  const { title, court, courtCaseNo, property, auction, rights, smallDepositOverride, tenants, lhAppraisalRatePct, events } = c;
  return { title, court, courtCaseNo, property, auction: { ...auction, bidRatePct: 100 }, rights, smallDepositOverride, tenants, lhAppraisalRatePct, events };
}
const personal = (c: CaseState) => ({ myTenantId: c.myTenantId, subrogation: c.subrogation, todos: c.todos });
const find = (id: string) => useStore.getState().cases.find((c) => c.id === id);
function put(id: string, common: CaseCommon) { const c = find(id); if (c && !same(shared(c), common)) patchCase(id, { ...common, smallDepositOverride: common.smallDepositOverride, auction: { ...common.auction, bidRatePct: c.auction.bidRatePct } }); }

const running = new Map<string, Promise<void>>(), again = new Set<string>();
export function syncCase(id: string): Promise<void> {
  const r = running.get(id); if (r) { again.add(id); return r; }
  const p = turn(id).finally(() => { running.delete(id); if (again.delete(id)) void syncCase(id); }); running.set(id, p); return p;
}
async function turn(id: string) {
  const link = useSync.getState().links[id], c = find(id); if (!link || useSync.getState().clash?.id === id) return;
  if (!c) return unlink(id); // 다른 계정으로 로그인했을 때 앞 계정의 연결을 건드리지 않는다
  if (useSync.getState().me?.id !== link.user) return mark(id, 'auth');
  mark(id, 'busy');
  try {
    const mine = shared(c);
    if (link.role !== 'view' && !same(mine, link.base)) {
      try { const r = await call<{ rev: number }>(`me/cases/${link.remote}`, { rev: link.rev, common: mine }, 'PUT'); setLink(id, { rev: r.rev, base: mine }); }
      catch (e) { if (!(e instanceof Fail) || e.code !== 'conflict') throw e; const d = e.data as { rev: number; common: unknown }; if (take(id, link.base, commonSchema.parse(d.common), d.rev)) again.add(id); else return; }
    } else {
      const r = await call<{ rev: number; role: Link['role']; common?: unknown }>(`me/cases/${link.remote}?since=${link.rev}`);
      if (r.role !== link.role) setLink(id, { role: r.role }); if (r.common && !take(id, link.base, commonSchema.parse(r.common), r.rev)) return;
    }
    const now = find(id), p = now && JSON.stringify(personal(now)); if (p && p !== useSync.getState().links[id]?.sent) { await call(`me/cases/${link.remote}/personal`, JSON.parse(p), 'PUT'); setLink(id, { sent: p }); }
    mark(id, 'ok');
  } catch (e) {
    const code = e instanceof Fail ? e.code : 'error';
    if (code === 'missing') { unlink(id); setGone([...useSync.getState().gone.filter((x) => x !== id), id]); useSync.setState({ state: {} }); } else if (code === 'auth') { useSync.setState({ me: null }); mark(id, 'auth'); } else mark(id, code === 'offline' ? 'offline' : 'error');
  }
}
/** 서버의 최신 내용을 지금 기기의 내용과 합친다. 기다리는 동안 고친 것도 살아남게 지금 값을 다시 읽는다 */
function take(id: string, base: CaseCommon, theirs: CaseCommon, rev: number) {
  const c = find(id); if (!c) return false; const r = merge(base, shared(c), theirs);
  if (r.clashes.length) { useSync.setState({ clash: { id, base, theirs, rev, list: r.clashes } }); mark(id, 'ok'); return false; }
  put(id, r.common); setLink(id, { rev, base: theirs }); return true;
}
export function settleClash(keepMine: string[]) {
  const x = useSync.getState().clash, c = x && find(x.id); useSync.setState({ clash: null }); if (!x || !c) return;
  put(x.id, merge(x.base, shared(c), x.theirs, keepMine).common); setLink(x.id, { rev: x.rev, base: x.theirs }); void syncCase(x.id);
}
const who = () => useSync.getState().me?.id ?? '';
export async function upload(c: CaseState) { const common = shared(c), p = personal(c), r = await call<{ id: string; rev: number }>('me/cases', { common, personal: p }); keep({ ...useSync.getState().links, [c.id]: { user: who(), remote: r.id, rev: r.rev, base: common, role: 'owner', sent: JSON.stringify(p) } }); }
/** 서버의 사건을 이 기기로 가져온다. 이미 있으면 그 사건의 번호를 돌려준다 */
export async function download(remote: string) {
  const had = Object.entries(useSync.getState().links).find(([k, l]) => l.remote === remote && l.user === who() && find(k))?.[0]; if (had) return had;
  const r = await call<{ rev: number; role: Link['role']; common: unknown; personal: Pick<CaseState, 'myTenantId' | 'subrogation' | 'todos'> | null }>(`me/cases/${remote}`), common = commonSchema.parse(r.common);
  const c = { ...makeCase(common), ...(r.personal ?? {}), imported: r.role !== 'owner' }; addCase(c); keep({ ...useSync.getState().links, [c.id]: { user: who(), remote, rev: r.rev, base: common, role: r.role } }); return c.id;
}
/** 로그인한 적이 있는지만 기억한다. 로그인하지 않은 사람은 서버에 묻지 않는다 */
const remember = (on: boolean) => { try { if (on) localStorage.setItem(`${KEY}-on`, '1'); else localStorage.removeItem(`${KEY}-on`); } catch { /* 저장소가 막힘 */ } };
export async function loadMe() {
  try { const r = await call<{ me: S['me']; push: string | null; unread: number; login: S['login'] }>('me'); useSync.setState({ ready: true, me: r.me, push: r.push, unread: r.unread, login: r.login }); remember(!!r.me); } catch { useSync.setState({ ready: true }); }
  for (const id in useSync.getState().links) void syncCase(id);
}
/** 안 읽은 알림 수만 다시 본다. 로그인한 사람만 묻는다 */
const count = () => { if (useSync.getState().me && document.visibilityState === 'visible') call<{ unread: number }>('me').then((r) => useSync.setState({ unread: r.unread }), () => { /* 다음에 다시 본다 */ }); };
export function startSync() {
  try { useSync.setState({ gone: JSON.parse(localStorage.getItem(GONE) ?? '[]') }); } catch { /* 알림을 다시 보이지 않을 뿐이다 */ }
  try { useSync.setState({ links: JSON.parse(localStorage.getItem(KEY) ?? '{}') }); } catch { /* 처음부터 다시 연결하면 된다 */ }
  const all = () => { if (document.visibilityState === 'visible') for (const id in useSync.getState().links) void syncCase(id); };
  let was = false; try { was = !!localStorage.getItem(`${KEY}-on`); } catch { /* 저장소가 막힘 */ }
  // 로그인한 적도, 연결한 사건도 없으면 서버에 아무것도 묻지 않는다
  if (was || Object.keys(useSync.getState().links).length) void loadMe();
  let t: ReturnType<typeof setTimeout>; const off = useStore.subscribe((s, p) => { if (s.cases !== p.cases && Object.keys(useSync.getState().links).length) { clearTimeout(t); t = setTimeout(all, 1500); } });
  const other = (e: StorageEvent) => { if (e.key === KEY && e.newValue) try { useSync.setState({ links: JSON.parse(e.newValue) }); } catch { /* 다음 저장 때 맞춰진다 */ } };
  addEventListener('storage', other); const timer = setInterval(all, 20_000), bell = setInterval(count, 60_000); document.addEventListener('visibilitychange', count); document.addEventListener('visibilitychange', all); addEventListener('online', all);
  return () => { off(); clearTimeout(t); clearInterval(timer); clearInterval(bell); document.removeEventListener('visibilitychange', count); document.removeEventListener('visibilitychange', all); removeEventListener('online', all); removeEventListener('storage', other); };
}
