'use client';
import Link from 'next/link';
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { date as fmtDate, num, today, won } from '@/lib/format';
import { TABLE_VERIFIED_AT } from '@/lib/engine/smallDeposit';

/* ---------- 아이콘 ---------- */
const IC = {
  home: 'M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z', search: 'M17.5 11a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0zM16 16l4.5 4.5',
  shield: 'M12 3l7.5 3v5.5c0 4.5-3 7.8-7.5 9.5-4.5-1.7-7.5-5-7.5-9.5V6zM8.8 12l2.3 2.3 4.2-4.4', book: 'M5 17V6a2 2 0 012-2h12v16H8a3 3 0 010-6h11',
  set: 'M4 7h8M18 7h2M4 17h2M12 17h8M17.6 7a2.6 2.6 0 11-5.2 0 2.6 2.6 0 015.2 0zM11.6 17a2.6 2.6 0 11-5.2 0 2.6 2.6 0 015.2 0z',
  bell: 'M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15zM10 20.5h4', go: 'M9 5l7 7-7 7', down: 'M6 9.5l6 6 6-6', ok: 'M5 12.5l4.5 4.5L19 7.5', plus: 'M12 5v14M5 12h14',
  info: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0zM12 7.5v5.5M12 16.4v.1', share: 'M12 15V4M8 7.5L12 3.5l4 4M5 12v8h14v-8',
  cal: 'M7 5.5h10a3 3 0 013 3V17a3 3 0 01-3 3H7a3 3 0 01-3-3V8.5a3 3 0 013-3zM4 10.5h16M8.5 3v4M15.5 3v4', out: 'M13 5h6v6M19 5l-9 9M17 14v5H5V7h5',
};
export type IconName = keyof typeof IC;
export const Icon = ({ n }: { n: IconName }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={IC[n]} /></svg>;
export const Mark = () => (
  <svg viewBox="0 0 26 26" aria-hidden="true"><path d="M3 10a3 3 0 013-3h3V5a3 3 0 013-3h8a3 3 0 013 3v16a3 3 0 01-3 3H6a3 3 0 01-3-3z" fill="#174a3b" /><rect x="7" y="11" width="5" height="5" rx="1" fill="#63b899" /><rect x="14" y="11" width="5" height="5" rx="1" fill="#ffd23f" /></svg>
);

/* ---------- 보여 주기 ---------- */
export function Money({ v, size = 'md' }: { v: number; size?: 'md' | 'lg' | 'xl' }) {
  return <span className={`money ${size} ${won(v).length > 10 ? 'long' : ''}`}>{won(v).replace('만 원', '만원').split(/(억|만원|원)/).map((p, i) => (/^(억|만원|원)$/.test(p) ? <i key={i}>{p}</i> : p))}</span>;
}
type Tone = '' | 'me' | 'ok' | 'bad';
export const Badge = ({ tone = '', children }: { tone?: Tone; children: ReactNode }) => <span className={`badge ${tone}`}>{children}</span>;

type BtnProps = { children?: ReactNode; v?: '' | 'pri' | 'line' | 'text' | 'bad'; size?: '' | 'sm' | 'lg'; icon?: IconName; href?: string; onClick?: () => void; disabled?: boolean; busy?: boolean; block?: boolean; label?: string };
export function Btn({ children, v = '', size = '', icon, href, onClick, disabled, busy, block, label }: BtnProps) {
  const cls = `btn ${v} ${size} ${block ? 'full' : ''}`, inner = <>{busy ? <span className="spin" /> : icon && <Icon n={icon} />}{children}</>;
  if (href && !disabled) return href.startsWith('http') ? <a className={cls} href={href} target="_blank" rel="noreferrer">{inner}</a> : <Link className={cls} href={href} onClick={onClick}>{inner}</Link>;
  return <button type="button" className={cls} onClick={onClick} disabled={disabled || busy} aria-label={label}>{inner}</button>;
}
export function Card({ title, act, hero, children }: { title?: ReactNode; act?: ReactNode; hero?: boolean; children: ReactNode }) {
  return <section className={`card ${hero ? 'hero' : ''}`}>{title && <div className="hd"><h2 className="t2">{title}</h2>{act}</div>}{children}</section>;
}
export function KV({ rows, sum }: { rows: [ReactNode, ReactNode, ReactNode?][]; sum?: [ReactNode, ReactNode] }) {
  return <dl className="kv">{rows.map((r, i) => <div key={i}><dt>{r[0]}{r[2] && <small>{r[2]}</small>}</dt><dd>{r[1]}</dd></div>)}{sum && <div className="sum"><dt>{sum[0]}</dt><dd>{sum[1]}</dd></div>}</dl>;
}
export const Notice = ({ tone = '', act, children }: { tone?: '' | 'bad'; act?: ReactNode; children: ReactNode }) => <div className={`notice ${tone}`}><Icon n="info" /><p>{children}</p>{act}</div>;
export function Row({ title, sub, end, href, onClick, lead }: { title: ReactNode; sub?: ReactNode; end?: ReactNode; href?: string; onClick?: () => void; lead?: ReactNode }) {
  const ext = href?.startsWith('http'), inner = <>{lead}<div><p className="t3">{title}</p>{sub && <p className="s">{sub}</p>}</div>{end && <span className="end">{end}</span>}{(href || onClick) && <Icon n={ext ? 'out' : 'go'} />}</>;
  if (href) return ext ? <a className="row" href={href} target="_blank" rel="noreferrer">{inner}</a> : <Link className="row" href={href}>{inner}</Link>;
  return onClick ? <button type="button" className="row" onClick={onClick}>{inner}</button> : <div className="row">{inner}</div>;
}
export const Empty = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => <div className="empty"><Mark /><p className="t3">{title}</p>{sub && <p className="s">{sub}</p>}<div className="flex flex-wrap justify-center gap-2">{children}</div></div>;
export const Loading = () => <div className="card col" aria-label="불러오는 중"><div className="sk" style={{ width: '50%' }} /><div className="sk" /><div className="sk" style={{ width: '75%' }} /></div>;
export const Legal = () => <p className="legal">참고용 시뮬레이션이며, 실제 배당은 법원 배당표에 따릅니다. 최우선변제 기준표 확인일 {fmtDate(TABLE_VERIFIED_AT)}</p>;
/** 계약 전 화면과 가이드에만 쓴다 (C-13). 광고 승인 전에는 자리만 둔다 */
export const AdSlot = () => <div className="ad no-print" aria-hidden="true">광고 자리</div>;

/* ---------- 입력 ---------- */
type Base = { label: string; hint?: ReactNode; err?: string };
export function Field({ label, value, onChange, unit, hint, err, placeholder, numeric, type, autoComplete }: Base & { value: string; onChange: (v: string) => void; unit?: string; placeholder?: string; numeric?: boolean; type?: 'email' | 'password'; autoComplete?: string }) {
  return <label className={`field ${err ? 'err' : ''}`}><span>{label}</span><div className="box"><input type={type} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} inputMode={numeric ? 'decimal' : undefined} aria-invalid={!!err} />{unit && <em>{unit}</em>}</div>{(err || hint) && <small>{err || hint}</small>}</label>;
}
export function TextArea({ label, value, onChange, hint, placeholder }: Base & { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <label className="field"><span>{label}</span><div className="box"><textarea rows={5} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /></div>{hint && <small>{hint}</small>}</label>;
}
/** 숫자 입력. scale=10000이면 만 원 단위로 보여 주고 원 단위로 저장한다. 빈 칸은 0 */
export function NumField({ value, onChange, scale = 1, unit, max, ...p }: Base & { value: number; onChange: (v: number) => void; scale?: number; unit?: string; max?: number; placeholder?: string }) {
  const show = (v: number) => (v ? (Number.isInteger(v / scale) ? num(v / scale) : String(v / scale)) : '');
  const [text, setText] = useState<string | null>(null);
  return (
    <div onBlur={() => setText(null)}>
      <Field {...p} placeholder={p.placeholder ?? '0'} unit={unit} numeric value={text ?? show(value)} onChange={(t) => { const c = t.replace(/[^\d.]/g, ''); let v = Number(c) || 0; if (max !== undefined) v = Math.min(max, v); setText(/\.\d*$/.test(c) ? c : c === '' ? '' : num(v)); onChange(Math.round(v * scale * 1e6) / 1e6); }} />
    </div>
  );
}
export const ManField = (p: Omit<Parameters<typeof NumField>[0], 'scale' | 'unit'>) => <NumField {...p} scale={10000} unit="만 원" />;

type PopKind = 'list' | 'date';
/** Select 목록과 달력이 함께 쓰는 창. 휴대폰은 아래에서, 넓은 화면은 칸 바로 밑에 열린다 */
function Picker({ label, hint, err, text, placeholder = '선택하세요', kind, children }: Base & { text?: string; placeholder?: string; kind: PopKind; children: (close: () => void) => ReactNode }) {
  const btn = useRef<HTMLButtonElement>(null), dlg = useRef<HTMLDialogElement>(null), [open, setOpen] = useState(false);
  const place = () => {
    const d = dlg.current, b = btn.current;
    if (!d || !b) return;
    d.style.cssText = '';
    if (innerWidth < 720) { d.className = 'pop up'; return; }
    d.className = 'pop drop';
    const r = b.getBoundingClientRect(), w = Math.max(r.width, kind === 'date' ? 328 : 200);
    d.style.width = `${w}px`; d.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 12))}px`;
    const h = d.offsetHeight, below = r.bottom + 6, above = r.top - 6 - h;
    d.style.top = `${below + h <= innerHeight - 8 ? below : above >= 8 ? above : Math.max(8, innerHeight - h - 8)}px`;
  };
  const close = () => { dlg.current?.close(); };
  useLayoutEffect(() => {
    if (!open) return;
    const d = dlg.current!;
    if (!d.open) d.showModal();
    place();
    const on = d.querySelector<HTMLElement>('[aria-selected=true],.days [aria-pressed=true]') ?? d.querySelector<HTMLElement>('.opt,.days button:not(:disabled)');
    on?.focus({ preventScroll: true });
    const list = on?.closest('.opts'); if (list && on) list.scrollTop = on.offsetTop - (list as HTMLElement).offsetTop - 90;
    const ro = new ResizeObserver(place); ro.observe(d.firstElementChild!);
    const out = (e: Event) => { if (d.classList.contains('drop') && e.target instanceof Node && !d.contains(e.target)) close(); };
    addEventListener('scroll', out, true); addEventListener('resize', close);
    return () => { ro.disconnect(); removeEventListener('scroll', out, true); removeEventListener('resize', close); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const keys = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).matches('input')) return;
    const d = dlg.current!, L = [...d.querySelectorAll<HTMLElement>('.opt,.days button:not(:disabled),.yms button:not(:disabled)')], i = L.indexOf(document.activeElement as HTMLElement);
    const g = d.querySelector('.days') ? 7 : d.querySelector('.yms') ? 4 : 1, s = ({ ArrowDown: g, ArrowUp: -g, ArrowRight: 1, ArrowLeft: -1, Home: -999, End: 999 } as Record<string, number>)[e.key];
    if (i >= 0 && s) { e.preventDefault(); L[Math.max(0, Math.min(L.length - 1, i + s))].focus(); }
  };
  return (
    <div className={`field ${err ? 'err' : ''}`}>
      <span>{label}</span>
      <button ref={btn} type="button" className="box" data-pop={kind} aria-haspopup={kind === 'date' ? 'dialog' : 'listbox'} aria-expanded={open} aria-label={`${label}: ${text || placeholder}`} onClick={() => setOpen(true)}>
        <span className={`v ${text ? '' : 'ph'}`}>{text || placeholder}</span><Icon n={kind === 'date' ? 'cal' : 'down'} />
      </button>
      {(err || hint) && <small>{err || hint}</small>}
      {open && <dialog ref={dlg} className="pop" onKeyDown={keys} onClose={(e) => { e.stopPropagation(); setOpen(false); }} onCancel={(e) => e.stopPropagation()} onClick={(e) => { if (e.target === dlg.current) close(); }}><div className="popin"><h2 className="t2">{label}</h2>{children(close)}</div></dialog>}
    </div>
  );
}
export function Select<T extends string | number>({ value, options, onChange, ...p }: Base & { value?: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; placeholder?: string }) {
  return (
    <Picker {...p} kind="list" text={options.find((o) => o[0] === value)?.[1]}>
      {(close) => <div className="opts" role="listbox" aria-label={p.label}>{options.map(([v, t]) => <button type="button" key={v} className="opt" role="option" aria-selected={v === value} onClick={() => { onChange(v); close(); }}>{t}{v === value && <Icon n="ok" />}</button>)}</div>}
    </Picker>
  );
}
const pad = (x: number) => String(x).padStart(2, '0');
function Calendar({ value, onPick }: { value?: string; onPick: (v: string) => void }) {
  const now = today(), [y0, m0] = (value || now).split('-').map(Number);
  const [y, setY] = useState(y0), [m, setM] = useState(m0), [view, setView] = useState<'d' | 'm' | 'y'>('d'), [err, setErr] = useState('');
  const yearRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (view === 'y') { const on = yearRef.current?.querySelector<HTMLElement>('[aria-pressed=true]'); if (on) yearRef.current!.scrollTop = on.offsetTop - yearRef.current!.offsetTop - 90; } }, [view]);
  const move = (s: number) => { if (view === 'd') { const q = new Date(y, m - 1 + s, 1); setY(q.getFullYear()); setM(q.getMonth() + 1); } else setY(y + s); };
  const last = new Date().getFullYear() + 3;
  return (
    <div className="cal">
      <div className={`field ${err ? 'err' : ''}`}><div className="box"><input inputMode="numeric" maxLength={10} placeholder="직접 입력: 20171017" aria-label="날짜 직접 입력" onChange={(e) => {
        const q = e.target.value.replace(/\D/g, ''); setErr('');
        if (q.length !== 8) return;
        const v = `${q.slice(0, 4)}-${q.slice(4, 6)}-${q.slice(6)}`, d = new Date(`${v}T00:00`);
        if (isNaN(+d) || d.getDate() !== +q.slice(6) || +q.slice(0, 4) < 1980) setErr('없는 날짜입니다'); else onPick(v);
      }} /></div>{err && <small>{err}</small>}</div>
      <div className="nav"><button type="button" className="btn sm back" aria-label={view === 'd' ? '이전 달' : '이전 해'} onClick={() => move(-1)}><Icon n="go" /></button><button type="button" className="btn sm" onClick={() => setView(view === 'y' ? 'd' : 'y')}>{view === 'y' ? '연도 선택' : `${y}년${view === 'd' ? ` ${m}월` : ''}`}{view !== 'y' && <Icon n="down" />}</button><button type="button" className="btn sm" aria-label={view === 'd' ? '다음 달' : '다음 해'} onClick={() => move(1)}><Icon n="go" /></button></div>
      {view === 'y' ? <div className="yms" ref={yearRef}>{Array.from({ length: last - 1983 }, (_, i) => 1984 + i).map((q) => <button type="button" key={q} aria-pressed={q === y} onClick={() => { setY(q); setView('m'); }}>{q}</button>)}</div>
        : view === 'm' ? <div className="yms">{Array.from({ length: 12 }, (_, i) => i + 1).map((q) => <button type="button" key={q} aria-pressed={q === m} onClick={() => { setM(q); setView('d'); }}>{q}월</button>)}</div>
        : <div className="days">{[...'일월화수목금토'].map((d) => <span key={d}>{d}</span>)}{Array.from({ length: new Date(y, m - 1, 1).getDay() }, (_, i) => <i key={i} />)}{Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => { const d = `${y}-${pad(m)}-${pad(i + 1)}`; return <button type="button" key={d} aria-pressed={d === value} className={d === now ? 'now' : ''} aria-label={`${y}년 ${m}월 ${i + 1}일`} onClick={() => onPick(d)}>{i + 1}</button>; })}</div>}
      {value && <Btn v="text" size="sm" onClick={() => onPick('')}>날짜 지우기</Btn>}
    </div>
  );
}
export function DateField({ value, onChange, ...p }: Base & { value?: string; onChange: (v: string) => void }) {
  return <Picker {...p} kind="date" placeholder="날짜 선택" text={value ? fmtDate(value) : ''}>{(close) => <Calendar value={value} onPick={(v) => { onChange(v); close(); }} />}</Picker>;
}
export function Slider({ label, value, min, max, step = 1, onChange, out, hint }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; out: string; hint?: ReactNode }) {
  return <label className="field slider"><span className="lb">{label}<b>{out}</b></span><input type="range" min={min} max={max} step={step} value={value} aria-valuetext={out} style={{ ['--p' as string]: `${Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))}%` }} onChange={(e) => onChange(+e.target.value)} />{hint && <small style={{ margin: 0 }}>{hint}</small>}</label>;
}
export const Seg = <T extends string>({ label, value, options, onChange }: { label: string; value?: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) => <div className="seg" role="group" aria-label={label}>{options.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>;
export const Check = ({ title, sub, on, onChange, end, strike }: { title: ReactNode; sub?: ReactNode; on: boolean; onChange: (v: boolean) => void; end?: ReactNode; strike?: boolean }) => <label className={`check ${strike ? 'strike' : ''}`}><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} /><div><b>{title}</b>{sub && <p className="s">{sub}</p>}</div>{end}</label>;
export const Steps = ({ names, at, go }: { names: string[]; at: number; go: (i: number) => void }) => <div className="steps">{names.map((x, i) => <button type="button" key={x} aria-label={`${i + 1}단계 ${x}`} aria-current={i === at ? 'step' : undefined} className={i === at ? 'on' : i < at ? 'ok' : ''} onClick={() => go(i)}>{x}</button>)}</div>;

/* ---------- 겹쳐 뜨는 것 ---------- */
export function Sheet({ title, onClose, children, acts }: { title: ReactNode; onClose: () => void; children?: ReactNode; acts?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return createPortal(<dialog ref={ref} aria-labelledby={id} onClose={(e) => { if (e.target === ref.current && !e.currentTarget.open) onClose(); }} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}><div className="sheet"><h2 className="t2" id={id}>{title}</h2>{children}<div className="grid gap-2.5">{acts ?? <Btn block onClick={() => ref.current?.close()}>닫기</Btn>}</div></div></dialog>, document.body);
}
type Ask = { title: string; body?: ReactNode; ok: string; bad?: boolean; run: () => void };
const useOverlay = create<{ toast: string; ask: Ask | null }>(() => ({ toast: '', ask: null }));
let timer: ReturnType<typeof setTimeout>;
export const toast = (t: string) => { clearTimeout(timer); useOverlay.setState({ toast: t }); timer = setTimeout(() => useOverlay.setState({ toast: '' }), 2600); };
/** 되돌리기 어려운 일은 실행 전에 묻는다 */
export const confirmThen = (ask: Ask) => useOverlay.setState({ ask });
export function Overlays() {
  const { toast: t, ask } = useOverlay(), close = () => useOverlay.setState({ ask: null });
  return <>{ask && <Sheet title={ask.title} onClose={close} acts={<><Btn v={ask.bad ? 'bad' : 'pri'} block onClick={() => { close(); ask.run(); }}>{ask.ok}</Btn><Btn v="text" block onClick={close}>취소</Btn></>}>{ask.body && <div>{ask.body}</div>}</Sheet>}<div className={`toast ${t ? 'on' : ''}`} role="status">{t}</div></>;
}
