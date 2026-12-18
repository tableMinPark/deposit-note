const n = (x: number) => Math.round(x).toLocaleString('ko-KR');
/** 5,265만 원 / 14억 5,705만 원. 1만 원 미만은 원 단위 */
export function won(x: number): string {
  const r = Math.round(x);
  if (!r) return '0원';
  if (Math.abs(r) < 10000) return `${n(r)}원`;
  const man = Math.round(Math.abs(r) / 10000), e = Math.floor(man / 10000), m = man % 10000;
  return `${r < 0 ? '−' : ''}${e ? `${e}억${m ? ' ' : ''}` : ''}${m ? `${n(m)}만` : ''} 원`;
}
export const man = (x: number) => n(x / 10000);
export const num = n;
/** 그래프 눈금. 10억부터는 억으로 줄인다 */
export const tick = (x: number) => (x >= 1e9 ? `${n(Math.round(x / 1e7) / 10)}억` : `${n(x / 1e4)}${x ? '만' : ''}`);
export const date = (d?: string) => (d ? d.replaceAll('-', '.') : '–');
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function dday(d: string) { const k = Math.round((Date.parse(d) - Date.parse(today())) / 86400000); return k === 0 ? '오늘' : k > 0 ? `D-${k}` : `${-k}일 지남`; }
/** 받침에 맞는 조사. josa('302호', '은/는') → '302호는' */
export function josa(w: string, pair: string) { const [a, b] = pair.split('/'), k = w.charCodeAt(w.length - 1) - 0xac00; return w + (k >= 0 && k < 11172 ? (k % 28 ? a : b) : /[013678]$/.test(w) ? a : b); }
export const uid = () => crypto.randomUUID().slice(0, 8);
