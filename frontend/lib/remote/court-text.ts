import { z } from 'zod';
import { Fail, type CourtData, type CourtEvent } from './types';

const day = (s: string) => { const m = /(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/.exec(s); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : undefined; };
const DATE = /\d{4}\s*[.\-/년]\s*\d{1,2}\s*[.\-/월]\s*\d{1,2}/g;
const money = (s: string) => { const m = /(\d{1,3}(?:,\d{3})+|\d{6,})\s*원?/.exec(s); return m ? Number(m[1].replace(/,/g, '')) : undefined; };
const after = (t: string, label: RegExp, len = 80) => { const m = label.exec(t); return m ? t.slice(m.index + m[0].length, m.index + m[0].length + len) : ''; };

/** 법원경매정보 화면을 복사해 붙여넣은 글에서 값을 찾는다. 이름이 있을 만한 줄은 건드리지 않고, 확실한 것만 고른다 */
export function readCourtText(raw: string, now = new Date().toISOString()): CourtData {
  const t = raw.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').slice(0, 200_000), events: CourtEvent[] = [];
  const add = (date: string | undefined, kind: CourtEvent['kind'], title = '') => { if (date && !events.some((e) => e.date === date && e.kind === kind)) events.push({ date, kind, title }); };
  const d: CourtData = { events, parties: [], at: now };
  d.appraisal = money(after(t, /감정\s*평가액|감정가/)); d.commencementDate = day(after(t, /개시\s*결정\s*일자?/, 40));
  add(day(after(t, /배당요구\s*종기(일)?/, 40)), '배당요구종기');
  // 기일내역: 날짜에서 다음 날짜 앞까지를 한 줄로 본다
  const at = [...t.matchAll(DATE)], today = now.slice(0, 10); let failed = 0, upcoming: { date: string; price?: number } | undefined;
  at.forEach((m, i) => {
    const seg = t.slice(m.index + m[0].length, at[i + 1]?.index ?? m.index + 160), kind = /매각\s*결정\s*기일|매각\s*기일|배당\s*기일/.exec(seg)?.[0].replace(/\s/g, '') as CourtEvent['kind'] | undefined, dt = day(m[0])!;
    if (!kind || seg.indexOf(kind[0]) > 40) return;
    const result = /유찰|(?<!최저\s?)매각(?!\s*(결정|기일|가격|물건))|변경|정지|취하|미납/.exec(seg.slice(seg.search(/기일/) + 2))?.[0] ?? '';
    add(dt, kind, result);
    if (kind !== '매각기일') return;
    if (result === '유찰') failed++;
    else if (dt >= today && (!upcoming || dt < upcoming.date)) upcoming = { date: dt, price: money(seg) };
  });
  // 유찰 기록이 안 보이면 회차를 짐작하지 않는다. 일부만 복사했을 수 있다
  if (failed) d.round = failed + 1;
  d.minPrice = upcoming?.price ?? money(after(t, /최저\s*매각\s*가격/));
  if (!d.appraisal && !d.minPrice && !events.length && !d.commencementDate) throw new Fail('changed', '읽을 수 있는 내용을 찾지 못했습니다. 사건내역이나 기일내역 화면 전체를 복사해 붙여 넣어 보세요.');
  return d;
}
const dayS = z.string().regex(/^\d{4}-\d{2}-\d{2}$/), won = z.number().int().min(1).max(1e13);
/** 조회 서버나 앱이 보낸 값. 모르는 항목(이름 등)은 버린다 */
export const courtSchema = z.object({
  appraisal: won.optional(), round: z.number().int().min(1).max(20).optional(), minPrice: won.optional(), commencementDate: dayS.optional(),
  events: z.array(z.object({ date: dayS, kind: z.enum(['매각기일', '매각결정기일', '배당요구종기', '배당기일', '문건', '송달', '기타']), title: z.string().max(100) })).max(300),
  parties: z.array(z.object({ kind: z.string().max(20), count: z.number().int().min(0).max(1000) })).max(30), at: z.string().max(40),
});
export const CASE_NO = /^(\d{4})\s*타경\s*(\d{1,7})$/;
