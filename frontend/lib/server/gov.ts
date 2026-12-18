import { Fail, type Deal, type Defaulter, type HouseKind, type Ledger, type RegionCode } from '@/lib/remote/types';

const BASE = 'https://apis.data.go.kr';
const decode = (s: string) => s.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
type Item = Record<string, string>;
/** 공공데이터 응답은 요청에 따라 XML과 JSON이 섞여 온다. 둘 다 같은 모양으로 바꾼다 */
export function parseItems(text: string): { items: Item[]; total: number } {
  const t = text.trim();
  if (t.startsWith('{')) {
    let j; try { j = JSON.parse(t); } catch { throw new Fail('changed'); }
    const r = j.response ?? j; check(r.header?.resultCode, r.header?.resultMsg);
    const list = r.body?.items?.item ?? r.body?.items ?? [], arr = Array.isArray(list) ? list : list ? [list] : [];
    if (!r.body) throw new Fail('changed');
    return { items: arr.map((x: object) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v === null ? '' : String(v).trim()]))), total: Number(r.body.totalCount ?? arr.length) };
  }
  const tag = (n: string) => new RegExp(`<${n}>([\\s\\S]*?)</${n}>`).exec(t)?.[1];
  check(tag('returnReasonCode') ?? tag('resultCode'), tag('returnAuthMsg') ?? tag('resultMsg'));
  if (!/<(body|items)[\s>/]/.test(t)) throw new Fail('changed');
  return { items: [...t.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => Object.fromEntries([...m[1].matchAll(/<([\w가-힣]+)>([\s\S]*?)<\/\1>/g)].map((x) => [x[1], decode(x[2])]))), total: Number(tag('totalCount') ?? 0) };
}
function check(code?: string, msg = '') {
  const c = String(code ?? '').trim();
  if (!c || /^0+$/.test(c) || c === 'INFO-0') return;
  if (c === '22' || /LIMITED|한도/.test(msg)) throw new Fail('limit');
  if (['20', '30', '31', '32'].includes(c) || /KEY/.test(msg)) throw new Fail('nokey', '서버의 조회 키가 거절되었습니다. 관리자가 키를 확인해야 합니다.');
  if (c === '03' || /NODATA/.test(msg)) return;
  throw new Fail('busy');
}
const key = () => { const k = process.env.DATA_GO_KR_KEY; if (!k) throw new Fail('nokey'); return k.includes('%') ? decodeURIComponent(k) : k; };
async function get(path: string, q: Record<string, string>, ms = 10_000) {
  const u = new URL(path.startsWith('http') ? path : BASE + path);
  for (const [k, v] of Object.entries({ serviceKey: key(), ...q })) u.searchParams.set(k, v);
  let r: Response;
  try { r = await fetch(u, { signal: AbortSignal.timeout(ms), cache: 'no-store' }); } catch { throw new Fail('busy'); }
  if (r.status === 429) throw new Fail('limit');
  if (r.status === 401 || r.status === 403) throw new Fail('nokey', '서버의 조회 키가 거절되었습니다. 관리자가 키를 확인해야 합니다.');
  if (!r.ok) throw new Fail('busy');
  return r.text();
}
const num = (s?: string) => { const n = Number((s ?? '').replace(/[,\s]/g, '')); return Number.isFinite(n) ? n : 0; };
const pad = (s?: string) => (s ?? '').padStart(2, '0');

/** 법정동 이름 → 코드 */
export async function findRegion(name: string): Promise<RegionCode[]> {
  const t = await get('/1741000/StanReginCd/getStanReginCdList', { type: 'json', numOfRows: '50', pageNo: '1', locatadd_nm: name });
  let j; try { j = JSON.parse(t); } catch { return parseItems(t).items.map(toRegion).filter((x) => x.code); }
  const rows = j.StanReginCd?.[1]?.row;
  if (!rows) { if (/INFO-3|NODATA|no data/i.test(t)) return []; throw new Fail('changed'); }
  return rows.map(toRegion).filter((x: RegionCode) => /^\d{10}$/.test(x.code) && !x.code.endsWith('00000000'));
}
const toRegion = (x: Item): RegionCode => ({ code: x.region_cd ?? '', name: x.locatadd_nm ?? '' });

export function toDeal(x: Item, rent: boolean): Deal | null {
  const price = num(rent ? x.deposit : x.dealAmount) * 10000, area = num(x.excluUseAr) || num(x.totalFloorAr) || num(x.totalFloorArea);
  if (!x.dealYear || !x.dealMonth || !x.dealDay) return null;
  if (x.cdealType === 'O' || x.cdealDay) return null; // 취소된 거래
  return { date: `${x.dealYear}-${pad(x.dealMonth)}-${pad(x.dealDay)}`, dong: x.umdNm ?? '', name: x.mhouseNm || x.offiNm || x.aptNm || undefined, area: Math.round(area * 10) / 10, price, monthly: rent ? num(x.monthlyRent) * 10000 || undefined : undefined, floor: num(x.floor) || undefined, built: num(x.buildYear) || undefined };
}
/** 한 달 치 실거래 (A-08) */
export async function dealsOf(kind: HouseKind, rent: boolean, sgg: string, ym: string): Promise<Deal[]> {
  const svc = `RTMSDataSvc${kind}${rent ? 'Rent' : 'Trade'}`, all: Item[] = [];
  for (let p = 1; p <= 10; p++) {
    const { items, total } = parseItems(await get(`/1613000/${svc}/get${svc}`, { LAWD_CD: sgg, DEAL_YMD: ym, numOfRows: '1000', pageNo: `${p}` }));
    all.push(...items); if (!items.length || all.length >= total) break;
  }
  if (all.length && !all.some((x) => x.dealYear && (rent ? 'deposit' in x : 'dealAmount' in x))) throw new Fail('changed');
  return all.map((x) => toDeal(x, rent)).filter((x) => x !== null);
}
/** 건축물대장 표제부 (A-09) */
export async function ledgerOf(code: string, bun: string, ji: string, mountain: boolean): Promise<Ledger[]> {
  const { items } = parseItems(await get('/1613000/BldRgstHubService/getBrTitleInfo', { sigunguCd: code.slice(0, 5), bjdongCd: code.slice(5), platGbCd: mountain ? '1' : '0', bun: bun.padStart(4, '0'), ji: (ji || '0').padStart(4, '0'), numOfRows: '50', pageNo: '1', _type: 'json' }));
  if (items.length && !('mainPurpsCdNm' in items[0])) throw new Fail('changed');
  return items.map((x, i) => ({ id: x.mgmBldrgstPk || String(i), address: x.newPlatPlc || x.platPlc || '', name: [x.bldNm, x.dongNm].filter(Boolean).join(' ') || undefined, use: x.mainPurpsCdNm || '적혀 있지 않음', detail: x.etcPurps || undefined, families: num(x.fmlyCnt), units: num(x.hhldCnt), floors: num(x.grndFlrCnt), basement: num(x.ugrndFlrCnt), area: num(x.totArea), approvedAt: /^\d{8}$/.test(x.useAprDay ?? '') ? `${x.useAprDay.slice(0, 4)}-${x.useAprDay.slice(4, 6)}-${x.useAprDay.slice(6)}` : undefined }));
}
/** HUG 공개 명단 (A-10). 주소와 항목 이름은 명세를 받은 뒤 환경변수로 정한다 */
export async function defaulters(name: string): Promise<Defaulter[]> {
  const url = process.env.HUG_API_URL, k = process.env.HUG_API_KEY, map = process.env.HUG_FIELDS;
  if (!url || !k || !map) throw new Fail('nokey');
  let f: Record<'name' | 'age' | 'address' | 'debt' | 'baseDate' | 'nameParam' | 'keyParam', string>; try { f = JSON.parse(map); } catch { throw new Fail('nokey'); }
  const u = new URL(url); u.searchParams.set(f.keyParam || 'serviceKey', k); if (f.nameParam) u.searchParams.set(f.nameParam, name);
  let r: Response; try { r = await fetch(u, { signal: AbortSignal.timeout(10_000), cache: 'no-store' }); } catch { throw new Fail('busy'); }
  if (!r.ok) throw new Fail('busy');
  const { items } = parseItems(await r.text());
  if (items.length && !(f.name in items[0])) throw new Fail('changed');
  return items.filter((x) => x[f.name].replace(/\s/g, '') === name).map((x) => ({ name, age: x[f.age] || undefined, address: coarse(x[f.address]), debt: num(x[f.debt]) || undefined, baseDate: /^\d{4}-?\d{2}-?\d{2}/.test(x[f.baseDate] ?? '') ? x[f.baseDate].replace(/\D/g, '').slice(0, 8).replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3') : undefined }));
}
/** 공개 명단이라도 화면에는 시·군·구까지만 보인다 */
const coarse = (s?: string) => s?.split(/\s+/).slice(0, 2).join(' ') || undefined;
