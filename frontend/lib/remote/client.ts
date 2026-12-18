import { Fail, FAIL, type FailCode } from './types';

export async function call<T>(path: string, data?: unknown, method = data === undefined ? 'GET' : 'POST'): Promise<T> {
  let r: Response; const raw = data instanceof FormData;
  try { r = await fetch(`/api/${path}`, { method, headers: data === undefined || raw ? {} : { 'content-type': 'application/json' }, body: data === undefined ? undefined : raw ? data : JSON.stringify(data), credentials: 'same-origin' }); } catch { throw new Fail('offline'); }
  const j = await r.json().catch(() => null);
  if (!r.ok) { const code: FailCode = j?.code in FAIL ? j.code : 'busy'; throw new Fail(code, j?.message, j?.data); }
  return j as T;
}
export const why = (e: unknown) => (e instanceof Fail ? e.message : FAIL.busy);
