import type { RegisteredRight } from '@/lib/types';

export interface Candidate { date: string; amount: number; cancelled: boolean; rank?: string }
export interface RegistryText { kind?: RegisteredRight['target']; preservedAt?: string; rights: Candidate[] }
const DAY = '(\\d{4})년(\\d{1,2})월(\\d{1,2})일';
const iso = (y: string, m: string, d: string) => { const s = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`; return +y > 1950 && !isNaN(Date.parse(s)) ? s : ''; };

/** 등기부 글자에서 근저당의 설정일(접수일)과 채권최고액 후보를 찾는다 (C-12). 이름과 주소는 꺼내지 않는다 */
export function parseRegistry(text: string): RegistryText {
  const t = text.replace(/\s+/g, '').replace(/[，.](?=\d{3})/g, ',');
  // 순위번호 '2'와 '1번'이 붙지 않도록 원문의 띄어쓰기를 본다
  const cancelled = new Set([...text.matchAll(/(?:^|[^\d])(\d{1,3})\s*번\s*근\s*저\s*당\s*권\s*설\s*정\s*(?:등\s*기\s*)?말\s*소/g)].map((m) => m[1]));
  const found: Candidate[] = [];
  for (const m of t.matchAll(/(\d{1,3})?(?:\(전\d+\))?근저당권설정(?!등기)/g)) {
    const next = t.slice(m.index + m[0].length).search(/근저당권설정/), part = t.slice(m.index + m[0].length, m.index + m[0].length + Math.min(400, next < 0 ? 400 : next));
    const d = new RegExp(DAY).exec(part), a = /금([\d,]{7,})원/.exec(part) ?? /최고액[^\d]{0,4}([\d,]{7,})/.exec(part);
    if (!d && !a) continue;
    const c = { date: d ? iso(d[1], d[2], d[3]) : '', amount: a ? Number(a[1].replaceAll(',', '')) : 0, cancelled: !!m[1] && cancelled.has(m[1]), rank: m[1] };
    if (!found.some((x) => x.date === c.date && x.amount === c.amount)) found.push(c);
  }
  const p = new RegExp(`소유권보존${DAY}`).exec(t), head = /증명서[^가-힣]{0,12}(?:말소사항포함|현재유효사항)?[^가-힣]{0,6}(토지|건물)/.exec(t) ?? /\[(토지|건물)\]/.exec(t);
  return { kind: head ? (head[1] === '토지' ? 'land' : 'building') : undefined, preservedAt: p ? iso(p[1], p[2], p[3]) || undefined : undefined, rights: found };
}
