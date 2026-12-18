import type * as XLSXType from 'xlsx';
import { bidPrice, type FullResult } from '@/lib/engine';
import { today } from '@/lib/format';
import { makeCase } from '@/lib/store';
import type { CaseCommon, CaseState, SubrogationInput, Tenant } from '@/lib/types';

type X = typeof XLSXType;
type Imported = CaseCommon & { subrogation: Partial<SubrogationInput> };
export interface ExcelResult { data: Imported; bad: { row: number; why: string }[]; notes: string[] }

const clean = (v: unknown) => String(v ?? '').replace(/\s+/g, '');
const SHEET = 'LH매입';
/** 읽을 열. 여기 없는 열(임차인 이름 등)은 건드리지 않는다 */
const COLS = { unit: ['호수'], move: ['전입신고', '전입신고일', '전입일'], fixed: ['확정일자'], claimed: ['배당요구여부', '배당요구'], lh: ['LH매입신청', 'LH신청'], deposit: ['보증금'], raised: ['증액내역'] };
const isRaised = /^(\d+)@(\d{4}-\d{2}-\d{2})?$/;

export function parseExcel(x: X, buf: ArrayBuffer | Uint8Array): ExcelResult {
  const wb = x.read(buf, { cellFormula: false, cellHTML: false, cellStyles: false });
  const find = (ws: XLSXType.WorkSheet) => {
    const R = x.utils.decode_range(ws['!ref'] ?? 'A1');
    for (let r = R.s.r; r <= Math.min(R.e.r, 200); r++) {
      const at: Partial<Record<keyof typeof COLS, number>> = {};
      for (let c = R.s.c; c <= R.e.c; c++) { const t = clean(ws[x.utils.encode_cell({ r, c })]?.v); for (const k of Object.keys(COLS) as (keyof typeof COLS)[]) if (at[k] === undefined && COLS[k].includes(t)) at[k] = c; }
      if (at.unit !== undefined && at.deposit !== undefined) return { ws, R, r, at };
    }
  };
  const names = [SHEET, ...wb.SheetNames.filter((n) => n !== SHEET)];
  const hit = names.map((n) => wb.Sheets[n] && find(wb.Sheets[n])).find(Boolean);
  if (!hit) throw new Error('호수와 보증금 열이 있는 표를 찾지 못했습니다');
  const { ws, R, r: head, at } = hit, cell = (r: number, c?: number) => (c === undefined ? undefined : ws[x.utils.encode_cell({ r, c })]?.v);

  const num = (v: unknown) => { const n = typeof v === 'number' ? v : clean(v) === '' ? NaN : Number(clean(v).replace(/[,원]/g, '')); return Number.isFinite(n) && n >= 0 ? n : undefined; };
  const day = (v: unknown): string | null | undefined => {
    if (v === undefined || v === null || clean(v) === '' || clean(v) === '-') return undefined;
    let y = 0, m = 0, d = 0;
    if (v instanceof Date) [y, m, d] = [v.getFullYear(), v.getMonth() + 1, v.getDate()];
    else if (typeof v === 'number' && v > 20000 && v < 80000) { const q = x.SSF.parse_date_code(v); [y, m, d] = [q.y, q.m, q.d]; }
    else { const q = /^(\d{4})[-./년]?(\d{1,2})[-./월]?(\d{1,2})[일.]?$/.exec(clean(v)); if (q) [y, m, d] = [+q[1], +q[2], +q[3]]; }
    const t = new Date(Date.UTC(y, m - 1, d));
    return y >= 1950 && y < 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
  };
  const yes = (v: unknown) => v === true || /^(o|ㅇ|○|예|네|y|yes|1|했음)$/i.test(clean(v));

  // 표 위쪽의 조건: 이름 칸 바로 아래에 값이 있다
  const below = (...labels: string[]) => { for (let r = R.s.r; r < head; r++) for (let c = R.s.c; c <= R.e.c; c++) if (labels.includes(clean(cell(r, c)))) return cell(r + 1, c); };
  const bad: ExcelResult['bad'] = [], notes: string[] = [], tenants: Tenant[] = [];
  for (let r = head + 1; r <= R.e.r; r++) {
    const unit = clean(cell(r, at.unit)).replace(/호$/, ''), amount = num(cell(r, at.deposit));
    if (!unit && !amount) continue;
    const move = day(cell(r, at.move)), fixed = day(cell(r, at.fixed));
    const why = !unit ? '호수가 없습니다' : unit.length > 12 ? '호수가 너무 깁니다' : tenants.some((t) => t.unit === unit) ? `${unit}호가 두 번 나옵니다` : amount === undefined ? '보증금을 읽지 못했습니다' : move === null ? '전입신고일을 읽지 못했습니다' : fixed === null ? '확정일자를 읽지 못했습니다' : '';
    if (why) { bad.push({ row: r + 1, why }); continue; }
    const more = clean(cell(r, at.raised)).split(';').map((q) => isRaised.exec(q)).filter((q) => !!q).map((q) => ({ amount: +q[1], fixedDate: q[2] })), extra = more.reduce((a, q) => a + q.amount, 0);
    const ok = extra <= amount!;
    tenants.push({ id: `u${unit}`, unit, moveInDate: move ?? undefined, claimed: yes(cell(r, at.claimed)), lhApplied: yes(cell(r, at.lh)), tranches: [{ amount: Math.round(amount! - (ok ? extra : 0)), fixedDate: fixed ?? undefined }, ...(ok ? more : [])] });
  }
  const base = makeCase(), a = base.auction, senior = num(below('근저당및경매대금', '근저당', '근저당채권최고액')), date = day(below('근저당설정일')), max = num(below('최우선변제기준')), amt = num(below('최우선변제금')), reduce = num(below('저감률'));
  if (!date) notes.push('엑셀에는 근저당 설정일이 없습니다. 가져온 뒤 설정일과 건물 위치를 입력하면 그 날짜의 기준으로 계산합니다.');
  const start = day(below('경매개시일', '경매개시결정일'));
  const put = <K extends keyof SubrogationInput>(k: K, v?: number) => (v === undefined ? {} : { [k]: v });
  return {
    bad, notes,
    data: {
      title: base.title, court: '', courtCaseNo: '', property: base.property, events: [], tenants,
      auction: { ...a, round: Math.min(20, Math.max(1, Math.round(num(below('경매회차')) ?? 1))), commencementDate: start ?? '', appraisal: num(below('감정가')) ?? 0, bidRatePct: num(below('경매낙찰가율', '낙찰가율')) ?? 100, executionCost: num(below('경매비용')) ?? 0, taxSenior: num(below('먼저받는세금')) ?? 0, ...(reduce && { reductionRate: reduce }) },
      rights: senior || date ? [{ id: 'm1', kind: 'mortgage', date: date ?? '', amount: senior ?? 0, target: 'both' }] : [],
      smallDepositOverride: max && amt ? { maxDeposit: max, priorityAmount: amt } : undefined, lhAppraisalRatePct: num(below('LH감정가율')) ?? 0,
      subrogation: { ...put('months', num(below('대위변제기간'))), ...put('earlyRepayment', num(below('보증사중도상환'))), ...put('monthsPaidBeforeReduction', num(below('감면전납부개월'))) },
    },
  };
}
export async function readExcel(f: File) { return parseExcel(await import('xlsx'), await f.arrayBuffer()); }

/** 가져오기와 같은 형식이라 다시 읽을 수 있다 */
export function buildExcel(x: X, c: CaseState, r: FullResult) {
  const a = c.auction, first = [...c.rights].sort((p, q) => p.date.localeCompare(q.date))[0];
  const serial = (d?: string) => (d ? Math.round(Date.parse(`${d}T00:00Z`) / 864e5) + 25569 : '');
  const list = [...r.tenants].sort((p, q) => (p.order ?? 1e9) - (q.order ?? 1e9));
  const top: unknown[][] = [
    ['최우선 변제 기준', '최우선 변제금', '근저당 설정일', '근저당', '경매비용', '먼저 받는 세금'],
    [r.rule?.maxDeposit ?? '', r.rule?.priorityAmount ?? '', serial(first?.date), c.rights.reduce((s, q) => s + q.amount, 0), a.executionCost, a.taxSenior], [],
    ['경매회차', '경매개시일', '감정가', '저감률', '경매 낙찰가율', '경매 낙찰가', 'LH 감정가율'],
    [a.round, serial(a.commencementDate), a.appraisal, a.reductionRate, a.bidRatePct, bidPrice(a), c.lhAppraisalRatePct], [],
    ['대위변제 기간', '보증사 중도 상환', '감면 전 납부 개월'], [c.subrogation.months, c.subrogation.earlyRepayment, c.subrogation.monthsPaidBeforeReduction], [],
    ['배당 순번', '호수', '전입신고', '확정일자', '배당요구여부', 'LH 매입 신청', '보증금', '최우선변제', '경매 배당금', '경매 차익 분배금', '총 변제 금액', '총 미수 금액', '증액 내역'],
  ];
  const rows = list.map((t) => [t.order ?? '', t.tenant.unit, serial(t.tenant.moveInDate), serial(t.tenant.tranches[0].fixedDate), t.tenant.claimed ? 'O' : 'X', t.tenant.lhApplied ? 'O' : 'X', t.deposit, t.small, t.auction, t.lh, t.total, t.unpaid, t.tenant.tranches.slice(1).map((q) => `${q.amount}@${q.fixedDate ?? ''}`).join(';')]);
  const ws = x.utils.aoa_to_sheet([...top, ...rows]);
  for (const [k, v] of Object.entries(ws)) {
    if (k[0] === '!' || v.t !== 'n') continue;
    const row = +k.replace(/\D/g, ''), col = k.replace(/\d/g, '');
    v.z = (row > 10 && (col === 'C' || col === 'D')) || k === 'C2' || k === 'B5' ? 'yyyy-mm-dd' : v.v >= 10000 ? '#,##0' : 'General';
  }
  ws['!cols'] = Array.from({ length: 13 }, () => ({ wch: 16 }));
  const wb = x.utils.book_new(); x.utils.book_append_sheet(wb, ws, SHEET);
  return wb;
}
export async function exportCase(c: CaseState, r: FullResult) { const x = await import('xlsx'); x.writeFile(buildExcel(x, c, r), `보증금노트_${today()}.xlsx`); }
