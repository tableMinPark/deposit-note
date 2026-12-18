import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { applyCourt, diffCourt } from '@/lib/remote/court';
import { courtSchema } from '@/lib/remote/court-text';
import { describe } from '@/lib/remote/merge';
import { Fail, type Change, type CourtData, type Invite, type Member, type NoteKind, type NotePrefs } from '@/lib/remote/types';
import { caseSchema, commonSchema } from '@/lib/schema';
import { unitName } from '@/lib/explain';
import type { CaseCommon } from '@/lib/types';
import { sha, type User } from './auth';
import { all, one, run, tx } from './db';
import { push } from './push';

const now = () => new Date().toISOString(), later = (ms: number) => new Date(Date.now() + ms).toISOString();
type Role = 'owner' | 'edit' | 'view';
interface MemberRow { id: string; user: string; role: Role; unit: string | null; personal: string | null; auto: number }
interface CaseRow { id: string; common: string; rev: number; at: string }
export function access(u: User, id: string, edit = false): MemberRow {
  const m = one<MemberRow>('select * from members where "case"=? and user=?', id, u.id);
  if (!m) throw new Fail('missing'); if (edit && m.role === 'view') throw new Fail('denied'); return m;
}
const own = (u: User, id: string) => { if (access(u, id).role !== 'owner') throw new Fail('denied', '사건을 만든 사람만 할 수 있습니다.'); };
const common = (x: unknown): CaseCommon => { const p = commonSchema.safeParse(x); if (!p.success) throw new Fail('input'); return p.data; };
const personalSchema = (caseSchema as unknown as z.ZodObject).pick({ myTenantId: true, subrogation: true, todos: true });
const personal = (x: unknown) => { const p = personalSchema.safeParse(x); if (!p.success) throw new Fail('input'); return JSON.stringify(p.data); };
const unitOf = (c: CaseCommon, p: string | null) => (p ? c.tenants.find((t) => t.id === JSON.parse(p).myTenantId)?.unit ?? null : null);

export const mine = (u: User) => all<CaseRow & { role: Role }>('select c.*, m.role from cases c join members m on m."case"=c.id where m.user=? order by c.at desc', u.id).map((c) => ({ id: c.id, title: (JSON.parse(c.common) as CaseCommon).title, rev: c.rev, at: c.at, role: c.role }));
export function create(u: User, b: { common?: unknown; personal?: unknown }) {
  const c = common(b.common), p = personal(b.personal), id = randomUUID();
  if ((one<{ n: number }>('select count(*) n from members where user=? and role=?', u.id, 'owner')?.n ?? 0) >= 30) throw new Fail('limit', '서버에는 사건을 30개까지 올릴 수 있습니다.');
  tx(() => { run('insert into cases values(?,?,1,?)', id, JSON.stringify(c), now()); run('insert into members values(?,?,?,?,?,?,0,?)', randomUUID(), id, u.id, 'owner', unitOf(c, p), p, now()); log(id, 1, unitOf(c, p), ['서버에 올림'], c); });
  return { id, rev: 1 };
}
function log(id: string, rev: number, unit: string | null, lines: string[], c: CaseCommon, by?: string) {
  run('insert into changes("case", rev, by, at, lines, common) values(?,?,?,?,?,?)', id, rev, by ?? (unit ? unitName(unit) : '참여한 사람'), now(), JSON.stringify(lines.slice(0, 60)), JSON.stringify(c));
  run('delete from changes where "case"=? and id not in (select id from changes where "case"=? order by id desc limit 100)', id, id);
}
export function read(u: User, id: string, since = 0) {
  const m = access(u, id), c = one<CaseRow>('select * from cases where id=?', id)!;
  return { id, rev: c.rev, role: m.role, ...(c.rev > since ? { common: JSON.parse(c.common) as CaseCommon } : {}), ...(since ? {} : { personal: m.personal ? JSON.parse(m.personal) : null }) };
}
/** 내가 본 버전이 최신일 때만 저장한다. 아니면 최신 내용을 돌려주고 기기에서 합친다 */
export function save(u: User, id: string, b: { rev?: unknown; common?: unknown }) {
  const m = access(u, id, true), c = common(b.common);
  return write(id, Number(b.rev), c, m.unit, u.id);
}
function write(id: string, rev: number, c: CaseCommon, unit: string | null, user: string | null, by?: string, extra: string[] = []) {
  const r = tx(() => {
    const old = one<CaseRow>('select * from cases where id=?', id); if (!old) throw new Fail('missing');
    const before = JSON.parse(old.common) as CaseCommon;
    if (old.rev !== rev) throw new Fail('conflict', undefined, { rev: old.rev, common: before });
    const lines = describe(before, c); if (!lines.length) return { rev, kinds: [] as NoteKind[], title: c.title };
    run('update cases set common=?, rev=?, at=? where id=?', JSON.stringify(c), rev + 1, now(), id); log(id, rev + 1, unit, [...extra, ...lines], c, by);
    return { rev: rev + 1, kinds: kindsOf(before, c), title: c.title };
  });
  for (const k of r.kinds) tell(id, user, k, r.title);
  return { rev: r.rev };
}
function kindsOf(a: CaseCommon, b: CaseCommon): NoteKind[] {
  const pick = (c: CaseCommon, paper: boolean) => c.events.filter((e) => /^(문건|송달)$/.test(e.kind) === paper).map((e) => `${e.date}${e.kind}${paper ? e.title : ''}`).sort().join('|');
  const K: NoteKind[] = []; if (pick(a, false) !== pick(b, false)) K.push('date'); if (pick(a, true) !== pick(b, true)) K.push('paper');
  if (describe({ ...a, events: [] }, { ...b, events: [] }).length) K.push('edit'); return K;
}
const TEXT: Record<NoteKind, (t: string) => string> = { edit: (t) => `${t}의 내용을 다른 사람이 고쳤습니다`, date: (t) => `${t}의 기일이 바뀌었습니다`, soon: (t) => `내일은 ${t}의 기일입니다`, paper: (t) => `${t}에 새 문건이 있습니다` };
/** 알림에는 금액과 호수를 넣지 않는다. 안 읽은 같은 알림이 있으면 새로 쌓지 않는다 */
function tell(id: string, except: string | null, kind: NoteKind, title: string, uniq?: (user: string) => string) {
  for (const m of all<{ user: string; prefs: string }>('select m.user, u.prefs from members m join users u on u.id=m.user where m."case"=?', id)) {
    if (m.user === except || !(JSON.parse(m.prefs) as NotePrefs)[kind]) continue;
    const text = TEXT[kind](title || '이름 없는 사건');
    if (!uniq && one('select 1 from notes where user=? and "case"=? and kind=? and read=0', m.user, id, kind)) { run('update notes set at=? where user=? and "case"=? and kind=? and read=0', now(), m.user, id, kind); continue; }
    const r = run('insert or ignore into notes(user, "case", kind, text, at, uniq) values(?,?,?,?,?,?)', m.user, id, kind, text, now(), uniq?.(m.user) ?? null);
    if (r.changes) void push(m.user, text);
  }
}
/** 내일이 기일인 사건을 알린다. 한 번만 간다 */
export function remind(today = new Date()) {
  const t = new Date(today.getTime() + 33 * 3600_000).toISOString().slice(0, 10); // 한국 시간으로 내일
  for (const c of all<CaseRow>('select * from cases')) { const x = JSON.parse(c.common) as CaseCommon; if (x.events.some((e) => e.date === t && !/^(문건|송달|기타)$/.test(e.kind))) tell(c.id, null, 'soon', x.title, (user) => `soon:${user}:${c.id}:${t}`); }
}
export function savePersonal(u: User, id: string, b: unknown) { access(u, id); const c = JSON.parse(one<CaseRow>('select * from cases where id=?', id)!.common) as CaseCommon, p = personal(b); run('update members set personal=?, unit=? where "case"=? and user=?', p, unitOf(c, p), id, u.id); }
export function team(u: User, id: string) {
  const me = access(u, id);
  const members: Member[] = all<MemberRow>('select * from members where "case"=? order by at', id).map((m) => ({ id: m.id, unit: m.unit ?? undefined, role: m.role, me: m.user === u.id }));
  const invites: Invite[] = me.role === 'owner' ? all<{ id: string; role: 'edit' | 'view'; expires: string; used: number }>('select * from invites where "case"=? and expires>?', id, now()).map((i) => ({ id: i.id, role: i.role, expiresAt: i.expires, used: i.used })) : [];
  const rows = all<{ id: number; rev: number; by: string; at: string; lines: string }>('select id, rev, by, at, lines from changes where "case"=? order by id desc limit 30', id), top = rows[0]?.rev;
  const history: Change[] = rows.map((x) => ({ ...x, lines: JSON.parse(x.lines), canRestore: x.rev !== top }));
  return { members, invites, history, role: me.role, auto: autoState(u, id) };
}
export function restore(u: User, id: string, change: number) {
  const m = access(u, id, true), x = one<{ common: string; at: string }>('select * from changes where id=? and "case"=?', change, id); if (!x) throw new Fail('missing');
  return write(id, one<CaseRow>('select * from cases where id=?', id)!.rev, common(JSON.parse(x.common)), m.unit, u.id, undefined, ['이전 내용으로 되돌림']);
}
export function invite(u: User, id: string, role: unknown) {
  own(u, id); if (role !== 'edit' && role !== 'view') throw new Fail('input');
  if ((one<{ n: number }>('select count(*) n from invites where "case"=? and expires>?', id, now())?.n ?? 0) >= 10) throw new Fail('limit', '초대 링크는 한 번에 10개까지 만들 수 있습니다.');
  const code = randomBytes(24).toString('base64url'); run('insert into invites values(?,?,?,?,?,0)', randomUUID(), id, sha(code), role, later(7 * 86400_000)); return { code };
}
export const revoke = (u: User, id: string, inv: string) => { own(u, id); run('delete from invites where id=? and "case"=?', inv, id); };
export function join(u: User, code: unknown) {
  const i = one<{ id: string; case: string; role: Role }>('select * from invites where hash=? and expires>?', sha(String(code)), now()); if (!i) throw new Fail('missing', '더 쓸 수 없는 초대입니다. 보낸 사람에게 새 링크를 받아 주세요.');
  tx(() => { if (one('select 1 from members where "case"=? and user=?', i.case, u.id)) return; if (one<{ n: number }>('select count(*) n from members where "case"=?', i.case)!.n >= 100) throw new Fail('limit', '참여할 수 있는 사람 수를 넘었습니다.'); run('insert into members values(?,?,?,?,null,null,0,?)', randomUUID(), i.case, u.id, i.role, now()); run('update invites set used=used+1 where id=?', i.id); });
  return { id: i.case };
}
export function setRole(u: User, id: string, member: string, role: unknown) { own(u, id); if (role !== 'edit' && role !== 'view') throw new Fail('input'); run("update members set role=? where id=? and \"case\"=? and role<>'owner'", role, member, id); }
export function kick(u: User, id: string, member: string) { own(u, id); const m = one<MemberRow>('select * from members where id=? and "case"=?', member, id); if (!m || m.role === 'owner') throw new Fail('input'); run('delete from members where id=?', member); run('delete from reports where "case"=? and user=?', id, m.user); }
export function leave(u: User, id: string) { if (access(u, id).role === 'owner') throw new Fail('input', '만든 사람은 나갈 수 없습니다. 서버에서 지우기를 쓰세요.'); run('delete from members where "case"=? and user=?', id, u.id); run('delete from reports where "case"=? and user=?', id, u.id); }
export const drop = (u: User, id: string) => { own(u, id); run('delete from cases where id=?', id); };

/* ---------- 자동 조회 (P3-02, P3-03) ---------- */
export interface AutoConfig { enabled: boolean; url?: string; minMinutes: number; note?: string }
/** 법원 사이트가 바뀌어도 앱을 다시 내지 않도록 조회 방법을 서버에서 내려 준다. 주소를 받기 전까지는 꺼져 있다 */
export function autoConfig(): AutoConfig {
  const off = { enabled: false, minMinutes: 30 }; if (!process.env.APP_COURT_CONFIG) return off;
  const p = z.object({ enabled: z.boolean(), url: z.url({ protocol: /^https$/ }), minMinutes: z.number().min(30).max(1440) }).safeParse(safe(process.env.APP_COURT_CONFIG)); return p.success ? p.data : off;
}
const safe = (s: string) => { try { return JSON.parse(s); } catch { return null; } };
interface Rep { user: string; hash: string; data: string; at: string }
const FRESH = 24 * 3600_000;
function latest(id: string) {
  const list = all<Rep>('select * from reports where "case"=? and at>? order by at desc', id, new Date(Date.now() - FRESH).toISOString()), top = list[0];
  return { list, top, same: top ? list.filter((r) => r.hash === top.hash).length : 0 };
}
export function autoState(u: User, id: string) { const { top, same } = latest(id); return { on: !!access(u, id).auto, enabled: autoConfig().enabled, confirmed: same, at: top?.at, waiting: same < 2 }; }
export const setAuto = (u: User, id: string, on: unknown) => { access(u, id, true); run('update members set auto=? where "case"=? and user=?', on === true ? 1 : 0, id, u.id); };
/** 조회할 사건을 한 기기에만 맡긴다. 값이 아직 확인되지 않았으면 다른 사람에게 한 번 더 맡긴다 */
export function lease(u: User) {
  const cfg = autoConfig(); if (!cfg.enabled) return { config: cfg, job: null };
  return tx(() => {
    for (const m of all<{ case: string }>('select "case" from members where user=? and auto=1', u.id)) {
      const { list, top, same } = latest(m.case), old = top && Date.now() - Date.parse(top.at) > cfg.minMinutes * 60_000, mineToo = list.some((r) => r.user === u.id && r.hash === top?.hash);
      if (top && !old && (same >= 2 || mineToo)) continue;
      const held = one<{ user: string; until: string }>('select * from leases where "case"=?', m.case); if (held && held.until > now() && held.user !== u.id) continue;
      const c = JSON.parse(one<CaseRow>('select * from cases where id=?', m.case)!.common) as CaseCommon; if (!c.court || !c.courtCaseNo) continue;
      run('insert or replace into leases values(?,?,?)', m.case, u.id, later(5 * 60_000)); return { config: cfg, job: { id: m.case, court: c.court, caseNo: c.courtCaseNo } };
    }
    return { config: cfg, job: null };
  });
}
/** 두 사람 이상이 같은 값을 보냈을 때만 사건에 넣는다 */
export function report(u: User, id: string, raw: unknown) {
  const m = access(u, id, true); if (!m.auto) throw new Fail('denied');
  const held = one<{ user: string; until: string }>('select * from leases where "case"=?', id); if (!held || held.user !== u.id || held.until < now()) throw new Fail('denied', '맡긴 조회가 아니거나 시간이 지났습니다.');
  const p = courtSchema.safeParse(raw); if (!p.success) throw new Fail('changed'); const { at: _at, ...v } = p.data, d = p.data as CourtData;
  const key = JSON.stringify([v.appraisal ?? 0, v.round ?? 0, v.minPrice ?? 0, v.commencementDate ?? '', v.events.map((e) => `${e.date}|${e.kind}|${e.title}`).sort(), v.parties.map((x) => `${x.kind}|${x.count}`).sort()]), hash = createHash('sha256').update(key).digest('hex');
  const n = tx(() => { run('insert or replace into reports values(?,?,?,?,?)', id, u.id, hash, JSON.stringify(d), now()); run('delete from leases where "case"=?', id); return latest(id).same; });
  if (n < 2) return { confirmed: false };
  const c = one<CaseRow>('select * from cases where id=?', id)!, x = JSON.parse(c.common) as CaseCommon, lines = diffCourt(x, d);
  if (lines.length) write(id, c.rev, applyCourt(x, lines, lines.map((l) => l.key)), null, null, '자동 조회');
  return { confirmed: true };
}
