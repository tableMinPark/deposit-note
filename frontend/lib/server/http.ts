import { Fail, FAIL, type FailCode } from '@/lib/remote/types';

const STATUS: Record<FailCode, number> = { nokey: 503, busy: 502, limit: 429, changed: 502, input: 400, auth: 401, denied: 403, conflict: 409, missing: 404, offline: 503 };
/** 모든 API의 바깥 껍데기. 안쪽 오류 내용은 밖으로 내보내지 않는다 */
export async function reply(run: () => Promise<unknown>): Promise<Response> {
  try { const r = await run(); return r instanceof Response ? r : Response.json(r ?? { ok: true }, { headers: { 'cache-control': 'no-store' } }); }
  catch (e) {
    if (e instanceof Fail) return Response.json({ code: e.code, message: e.message, data: e.data }, { status: STATUS[e.code] });
    console.error('[api]', e instanceof Error ? e.message : 'unknown');
    return Response.json({ code: 'busy', message: FAIL.busy }, { status: 500 });
  }
}
/** 로그인 쿠키를 쓰는 요청은 같은 사이트에서 온 것만 받는다 */
export function sameSite(req: Request) {
  const o = req.headers.get('origin'), h = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (req.headers.get('sec-fetch-site') === 'cross-site' || (o && new URL(o).host !== h)) throw new Fail('denied', '허용되지 않은 요청입니다.');
}
export async function body(req: Request, max = 2_000_000): Promise<unknown> {
  if (Number(req.headers.get('content-length') ?? 0) > max) throw new Fail('input', '보낸 내용이 너무 큽니다.');
  const t = await req.text(); if (t.length > max) throw new Fail('input', '보낸 내용이 너무 큽니다.');
  try { return JSON.parse(t); } catch { throw new Fail('input'); }
}

/* 서버가 하나일 때만 정확하다. 여러 대로 늘리면 공용 저장소로 옮겨야 한다 */
const hits = new Map<string, { n: number; until: number }>();
export function throttle(key: string, max: number, ms: number) {
  const now = Date.now(), h = hits.get(key);
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  if (!h || h.until < now) { hits.set(key, { n: 1, until: now + ms }); return; }
  if (++h.n > max) throw new Fail('limit');
}
export const ipOf = (req: Request) => (process.env.TRUST_PROXY === '1' && req.headers.get('x-forwarded-for')?.split(',')[0].trim()) || 'local';

const kept = new Map<string, { at: number; v: Promise<unknown> }>();
/** 같은 조회가 겹치면 한 번만 보낸다. 실패한 값은 남기지 않는다 */
export function cached<T>(key: string, ms: number, run: () => Promise<T>): Promise<T> {
  const now = Date.now(), k = kept.get(key);
  if (k && now - k.at < ms) return k.v as Promise<T>;
  if (kept.size > 500) for (const [x, v] of kept) if (now - v.at > 3 * 3600_000 || kept.size > 800) kept.delete(x);
  const v = run(); kept.set(key, { at: now, v }); v.catch(() => kept.delete(key));
  return v;
}
