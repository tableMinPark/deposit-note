'use client';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { bidPrice, minPrice, settle, type FinalTenant, type FullResult } from '@/lib/engine';
import { rankDateOf } from '@/lib/engine/distribution';
import { unitName } from '@/lib/explain';
import { date, dday, man, today, won } from '@/lib/format';
import { patchCase } from '@/lib/store';
import type { CaseCommon, CaseState, Tenant, Todo } from '@/lib/types';
import { Badge, Check, Icon, KV, Money, Sheet } from './ui';

/* ---------- 사건 하나를 여러 화면이 같이 쓴다 ---------- */
export interface CaseView { c: CaseState; r: FullResult; me?: FinalTenant; set: (f: Partial<CaseState> | ((c: CaseState) => Partial<CaseState>)) => void }
const Ctx = createContext<CaseView | null>(null);
export function CaseProvider({ c, children }: { c: CaseState; children: ReactNode }) {
  const v = useMemo<CaseView>(() => { const r = settle(c, bidPrice(c.auction)); return { c, r, me: r.tenants.find((t) => t.tenant.id === c.myTenantId), set: (f) => patchCase(c.id, f) }; }, [c]);
  return <Ctx value={v}>{children}</Ctx>;
}
export const useCase = () => useContext(Ctx)!;

const pct = (t: FinalTenant) => (t.deposit ? Math.round((t.total / t.deposit) * 100) : 0);

/* ---------- 건물 그림: 창문이 찬 만큼이 회수율 ---------- */
function floorOf(unit: string): number {
  const u = unit.trim();
  if (/^(B|b|지|비)/.test(u)) return 0;
  const n = parseInt(u.replace(/\D/g, ''), 10);
  return !n ? -1 : n < 100 ? 1 : Math.floor(n / 100);
}
export function Building({ list, me, onPick }: { list: FinalTenant[]; me?: string; onPick?: (id: string) => void }) {
  const map = new Map<number, FinalTenant[]>();
  for (const t of list) { const f = floorOf(t.tenant.unit); map.set(f, [...(map.get(f) ?? []), t]); }
  const floors = [...map].sort((a, b) => (a[0] < 0 ? 1 : b[0] < 0 ? -1 : b[0] - a[0])).map(([f, ts]) => [f, ts.sort((a, b) => a.tenant.unit.localeCompare(b.tenant.unit, 'ko', { numeric: true }))] as const);
  const narrow = floors.length > 1 && floors[0][0] > 0 && floors[0][1].length * 2 < floors[1][1].length;
  return (
    <div className="bld" {...(onPick ? { role: 'group', 'aria-label': '호수 선택' } : { 'aria-hidden': true })}>
      {floors.map(([f, ts], i) => (
        <div key={f} className={`fl ${i === 0 && narrow ? 'narrow' : ''} ${f === 0 ? 'base' : ''}`}>
          {ts.map((t) => {
            const on = t.tenant.id === me, p = pct(t), inner = <><span><i style={{ height: `${p}%` }} /></span><b>{t.tenant.unit || '–'}</b></>;
            return onPick ? <button type="button" key={t.tenant.id} className={`unit ${on ? 'on' : ''}`} aria-pressed={on} aria-label={`${unitName(t.tenant.unit)}, 보증금의 ${p}% 회수`} onClick={() => onPick(t.tenant.id)}>{inner}</button>
              : <div key={t.tenant.id} className={`unit ${on ? 'on' : ''}`}>{inner}</div>;
          })}
        </div>
      ))}
      <div className="ft" /><div className="gd" />
    </div>
  );
}

/* ---------- 낙찰가가 나뉘는 막대 ---------- */
export function ShareBar({ r, me }: { r: FullResult; me?: FinalTenant }) {
  const sum = (...k: string[]) => r.steps.filter((s) => k.includes(s.kind)).reduce((a, s) => a + s.paid, 0);
  const mine = me?.auction ?? 0, small = r.smallTotal - (me?.small ?? 0);
  const parts = ([
    ['경매비용·세금', sum('cost', 'tax'), '#7d8a84'], ['근저당', sum('right'), 'var(--c-mort)'], [me ? '다른 세대 최우선변제' : '최우선변제', small, 'var(--c-small)'],
    [me ? '다른 임차인 순위 배당' : '순위 배당', sum('tenant') - (mine - (me?.small ?? 0)), 'var(--c-front)'], [me ? unitName(me.tenant.unit) : '', mine, 'var(--me)'], ['남는 돈', r.owner, 'var(--c-rest)'],
  ] as [string, number, string][]).filter((p) => p[1] > 0);
  if (!r.bid) return <p className="s">감정가와 낙찰가를 입력하면 나타납니다.</p>;
  return <><div className="bar" role="img" aria-label="낙찰가가 나뉘는 비율">{parts.map((p) => <i key={p[0]} style={{ flex: `${p[1] / r.bid} 1 0`, background: p[2] }} />)}</div><div className="keys">{parts.map((p) => <div key={p[0]}><i style={{ background: p[2] }} /><span>{p[0]}</span><b>{won(p[1])}</b></div>)}</div></>;
}

/* ---------- 돈이 나가는 순서 ---------- */
export function Flow({ r, me }: { r: FullResult; me?: string }) {
  return (
    <div className="flow">{r.steps.map((s, i) => {
      const mineSmall = (me && s.payouts?.[me]) || 0, mine = s.tenantId === me && !!me;
      const color = mine || mineSmall ? 'var(--me)' : s.kind === 'right' ? 'var(--c-mort)' : s.kind === 'small' ? 'var(--c-small)' : s.kind === 'tenant' ? '#8fa39a' : '#7d8a84';
      const name = s.tenantId ? unitName(r.tenants.find((t) => t.tenant.id === s.tenantId)!.tenant.unit) : s.label;
      return <div key={i}><p><b>{name}</b> {s.kind === 'small' ? mineSmall > 0 && <Badge tone="me">내 몫 {won(mineSmall)}</Badge> : s.date && <span className="s">{date(s.date)}</span>}</p><span className="amt">{won(s.paid)}</span><span className="t"><i style={{ left: 0, width: `${(s.remaining / r.bid) * 100}%`, background: '#dbe6e1' }} /><i style={{ left: `${(s.remaining / r.bid) * 100}%`, width: `${(s.paid / r.bid) * 100}%`, background: color }} /></span></div>;
    })}</div>
  );
}

/* ---------- 임차인 목록·배당표: 휴대폰은 목록, 태블릿부터 표 ---------- */
const keyRow = (f: () => void) => ({ tabIndex: 0, onClick: f, onKeyDown: (e: { key: string; preventDefault: () => void }) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } } });
export function TenantTable({ list, me, mode, onOpen }: { list: FinalTenant[]; me?: string; mode: 'edit' | 'result'; onOpen: (id: string) => void }) {
  const edit = mode === 'edit', raised = (t: Tenant) => t.tranches.length > 1 && <Badge tone="ok">증액 {t.tranches.length - 1}회</Badge>;
  const head = edit ? ['호수', '보증금', '전입', '확정일자', '배당요구', 'LH 신청'] : ['순번', '호수', '순위일', '보증금', '최우선변제', '경매배당', 'LH 차익', '총변제', '못 받는 돈'];
  return (
    <>
      <div className="m">{list.map((t) => <button type="button" key={t.tenant.id} className="row" style={{ alignItems: 'flex-start' }} onClick={() => onOpen(t.tenant.id)}>
        <Badge tone={t.tenant.id === me ? 'me' : ''}>{unitName(t.tenant.unit)}</Badge>
        <div>{edit ? <><p className="t3">{won(t.deposit)} {raised(t.tenant)}</p><p className="s">전입 {date(t.tenant.moveInDate)}<br />확정일자 {t.tenant.tranches[0].fixedDate ? date(t.tenant.tranches[0].fixedDate) : '없음'}{!t.tenant.claimed && <><br />배당요구 안 함</>}</p></>
          : <><p className="t3">{won(t.total)}</p><p className="s">보증금 {won(t.deposit)}</p><div className="rate"><i style={{ width: `${pct(t)}%`, ...(t.tenant.id === me && { background: 'var(--me)' }) }} /></div></>}</div><Icon n="go" />
      </button>)}</div>
      <div className="w"><div style={{ overflowX: 'auto' }}><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{list.map((t) => {
        const x = t.tenant, cells: ReactNode[] = edit ? [<>{unitName(x.unit)} {raised(x)}</>, man(t.deposit), date(x.moveInDate), date(x.tranches[0].fixedDate), x.claimed ? '했음' : '안 함', x.lhApplied ? '했음' : '안 함']
          : [t.order ?? '–', unitName(x.unit), t.order ? date(t.rankDate) : x.claimed ? '없음' : '배당요구 안 함', man(t.deposit), man(t.small), man(t.auction), man(t.lh), <b key="b">{man(t.total)}</b>, man(t.unpaid)];
        return <tr key={x.id} data-ten="" className={x.id === me ? 'me' : ''} {...keyRow(() => onOpen(x.id))}>{cells.map((v, i) => <td key={i}>{v}</td>)}</tr>;
      })}</tbody></table></div><p className="s" style={{ padding: '10px 12px 0' }}>단위: 만 원</p></div>
    </>
  );
}
export function ResultSheet({ t, me, onClose, acts }: { t: FinalTenant; me: boolean; onClose: () => void; acts?: ReactNode }) {
  return <Sheet title={<><Badge tone={me ? 'me' : ''}>{unitName(t.tenant.unit)}</Badge> {won(t.total)}</>} onClose={onClose} acts={acts}><KV rows={[['보증금', won(t.deposit)], ['순위일', t.order ? `${date(t.rankDate)}, ${t.order}번째` : '없음'], ['최우선변제', won(t.small), t.small ? undefined : t.reason], ['확정일자 순위로', won(t.auction - t.small)], ['LH 매입 차익', won(t.lh)], ['못 받는 돈', won(t.unpaid)]]} sum={['총변제', <Money key="m" v={t.total} />]} /></Sheet>;
}
export function ResultTable({ r, me, onPick }: { r: FullResult; me?: string; onPick?: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null), list = [...r.tenants].sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9)), t = list.find((x) => x.tenant.id === open);
  return <><TenantTable list={list} me={me} mode="result" onOpen={setOpen} />{t && <ResultSheet t={t} me={t.tenant.id === me} onClose={() => setOpen(null)} acts={onPick && t.tenant.id !== me ? <button type="button" className="btn full" onClick={() => { onPick(t.tenant.id); setOpen(null); }}>이 집을 내 집으로</button> : undefined} />}</>;
}

/* ---------- 내 금액 ---------- */
export function MyAmount({ t, title }: { t: FinalTenant; title: string }) {
  return (
    <>
      <p style={{ marginBottom: 6 }}><Badge tone="me">{unitName(t.tenant.unit)}</Badge> {title}</p><Money v={t.total} size="xl" />
      <p className="s" style={{ margin: '8px 0 20px' }}>보증금 {won(t.deposit)}의 {pct(t)}%. {t.unpaid > 0 ? `${won(t.unpaid)}은 못 받습니다` : '모두 돌려받습니다'}</p>
      <div className="split"><div><p className="s">경매에서</p><Money v={t.auction} size="lg" /></div><div><p className="s">LH 매입 차익에서</p><Money v={t.lh} size="lg" /></div></div>
    </>
  );
}

/* ---------- 세 가지 경우 (B-05) ---------- */
export function Cases({ c, id }: { c: CaseCommon; id: string }) {
  const base = c.auction.bidRatePct;
  const cols = ([['낮게', Math.max(0, base - 20)], ['기준', base], ['높게', base + 20]] as const).map(([k, q]) => { const r = settle(c, bidPrice(c.auction, q)); return { k, q, r, t: r.tenants.find((t) => t.tenant.id === id)! }; });
  const rows: [string, (x: (typeof cols)[number]) => number][] = [['낙찰가', (x) => x.r.bid], ['경매배당', (x) => x.t.auction], ['LH 차익', (x) => x.t.lh], ['총변제', (x) => x.t.total], ['못 받는 돈', (x) => x.t.unpaid]];
  return <><table><thead><tr><th />{cols.map((x) => <th key={x.k}>{x.k} {Math.round(x.q)}%</th>)}</tr></thead><tbody>{rows.map(([k, f]) => <tr key={k} className={k === '총변제' ? 'me' : ''}><td>{k}</td>{cols.map((x) => <td key={x.k}>{man(f(x))}</td>)}</tr>)}</tbody></table><p className="s" style={{ paddingTop: 10 }}>단위: 만 원. {c.auction.round}회차 최저가 {won(minPrice(c.auction))} 대비 비율입니다.{c.lhAppraisalRatePct > 0 && ' LH 차익이 있으면 낙찰가가 높다고 꼭 유리하지는 않습니다.'}</p></>;
}

/* ---------- 할 일 한 줄 ---------- */
/** 직접 정한 날이 없으면 입력해 둔 기일을 쓴다 */
export function dueOf(t: Todo, c: CaseCommon): string | undefined {
  if (t.dueDate) return t.dueDate;
  const ds = c.events.filter((e) => e.kind === t.dueEvent).map((e) => e.date).sort();
  return ds.find((d) => d >= today()) ?? ds.at(-1);
}
export function TodoCheck({ t, c, set, end }: { t: Todo; c: CaseState; set: CaseView['set']; end?: ReactNode }) {
  const due = dueOf(t, c), near = due && Date.parse(due) - Date.parse(today()) <= 7 * 864e5;
  return <Check strike title={t.title} sub={t.note} on={t.done} onChange={(done) => set((s) => ({ todos: s.todos.map((x) => (x.id === t.id ? { ...x, done } : x)) }))} end={<>{due && !t.done && <Badge tone={near ? 'bad' : ''}>{dday(due)}</Badge>}{end}</>} />;
}
export const openTodos = (c: CaseState) => c.todos.filter((t) => !t.done).map((t) => ({ t, d: dueOf(t, c) ?? '9' })).sort((a, b) => a.d.localeCompare(b.d)).map((x) => x.t);

/** 결과를 바꿀 수 있는 빈 정보 */
export function missing(c: CaseState): string[] {
  const out: string[] = [];
  if (!c.auction.appraisal) out.push('감정가가 없어 계산할 수 없습니다.');
  if (c.rights.some((r) => !r.date)) out.push('근저당 설정일을 입력하면 최우선변제가 정확해집니다.');
  if (!c.property.sido) out.push('건물 위치를 고르면 최우선변제가 계산됩니다.');
  if (!c.auction.commencementDate) out.push('경매개시결정 등기일이 비어 있어, 등기 뒤에 전입한 세대를 가려내지 못합니다.');
  if (!c.auction.taxSenior && !c.auction.executionCost) out.push('세금 체납액과 경매비용이 비어 있습니다. 실제로는 더 적을 수 있습니다.');
  if (c.tenants.some((t) => t.claimed && !rankDateOf(t) && t.tranches[0].amount > 0)) out.push('전입일이나 확정일자가 빈 세대가 있습니다.');
  return out;
}
