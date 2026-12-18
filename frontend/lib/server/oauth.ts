import { createHash, randomBytes } from 'node:crypto';
import { Fail } from '@/lib/remote/types';
import { cookie, isTls, open, userOf, type Provider } from './auth';
import { one, run } from './db';
import { ipOf, throttle } from './http';

/**
 * 구글·카카오 로그인 (OAuth 2.0 인가 코드 방식).
 * 각 개발자 콘솔에 `${주소}/api/auth/google/callback`, `${주소}/api/auth/kakao/callback`을 등록해야 한다.
 * 받는 것은 사용자 번호(sub, id) 하나뿐이다. 이메일, 이름, 프로필 동의 항목은 요청하지 않는다.
 */
const env = (k: string) => process.env[k] || '';
const testOk = (req: Request) => env('TEST_LOGIN') === '1' && !env('PUBLIC_URL') && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get('host') ?? new URL(req.url).host);
export const providers = (req?: Request) => ({ google: !!(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET')), kakao: !!env('KAKAO_REST_API_KEY'), test: !!req && testOk(req) });
/**
 * 돌아올 주소. 배포한 서버는 PUBLIC_URL을 꼭 넣는다. 없으면 브라우저가 접속한 주소(Host)를 쓴다.
 * Next가 만든 req.url은 서버가 듣는 주소라서 localhost와 127.0.0.1이 섞이면 로그인 쿠키가 따라오지 않는다.
 */
const STATE = 'note_login';
function base(req: Request) {
  if (env('PUBLIC_URL')) return env('PUBLIC_URL').replace(/\/$/, '');
  const u = new URL(req.url), host = (env('TRUST_PROXY') === '1' && req.headers.get('x-forwarded-host')) || req.headers.get('host') || u.host;
  return `${isTls(req) ? 'https' : u.protocol.replace(':', '')}://${host}`;
}
const back = (req: Request, p: Provider) => `${base(req)}/api/auth/${p}/callback`;
const go = (to: string, ...cookies: string[]) => { const h = new Headers({ location: to, 'cache-control': 'no-store' }); for (const c of cookies) h.append('set-cookie', c); return new Response(null, { status: 303, headers: h }); };
/** 로그인 뒤에는 이 사이트 안의 주소로만 돌아간다 */
const safeNext = (n: string | null) => (n && /^\/(?![/\\])[\w\-./?=&%#]*$/.test(n) ? n : '/account');
const asProvider = (p: string): Provider => { if (p !== 'google' && p !== 'kakao' && p !== 'test') throw new Fail('missing'); return p; };

export function start(req: Request, name: string) {
  const p = asProvider(name), ok = providers(req); if (!ok[p]) throw new Fail('nokey', '이 로그인은 아직 연결되지 않았습니다.');
  throttle(`login:${ipOf(req)}`, 30, 600_000);
  const state = randomBytes(24).toString('base64url'), verifier = randomBytes(48).toString('base64url'), next = safeNext(new URL(req.url).searchParams.get('next'));
  run("delete from logins where at < ?", new Date(Date.now() - 600_000).toISOString()); run('insert into logins values(?,?,?,?,?)', state, p, verifier, next, new Date().toISOString());
  const c = cookie(req, state, 600, STATE, '/api/auth');
  if (p === 'test') return go(`${back(req, p)}?code=test-${new URL(req.url).searchParams.get('as') ?? randomBytes(6).toString('hex')}&state=${state}`, c);
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const u = p === 'google'
    ? new URL('https://accounts.google.com/o/oauth2/v2/auth') : new URL('https://kauth.kakao.com/oauth/authorize');
  const q: Record<string, string> = { client_id: p === 'google' ? env('GOOGLE_CLIENT_ID') : env('KAKAO_REST_API_KEY'), redirect_uri: back(req, p), response_type: 'code', state, code_challenge: challenge, code_challenge_method: 'S256' };
  if (p === 'google') Object.assign(q, { scope: 'openid', prompt: 'select_account' });
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
  return go(u.toString(), c);
}
async function post(url: string, form: Record<string, string>) {
  let r: Response; try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded;charset=utf-8' }, body: new URLSearchParams(form), signal: AbortSignal.timeout(10_000), cache: 'no-store' }); } catch { throw new Fail('busy'); }
  const j = await r.json().catch(() => null); if (!r.ok || !j) throw new Fail('auth'); return j as Record<string, unknown>;
}
/** 토큰 주소에서 https로 직접 받은 id_token이라 서명 대신 발급자와 대상을 확인한다 (OIDC Core 3.1.3.7) */
function googleSub(idToken: unknown) {
  try {
    const c = JSON.parse(Buffer.from(String(idToken).split('.')[1], 'base64url').toString('utf8')) as { iss?: string; aud?: string; sub?: string; exp?: number };
    if (!['https://accounts.google.com', 'accounts.google.com'].includes(c.iss ?? '') || c.aud !== env('GOOGLE_CLIENT_ID') || !c.sub || (c.exp ?? 0) * 1000 < Date.now()) throw 0;
    return c.sub;
  } catch { throw new Fail('auth'); }
}
async function subOf(req: Request, p: Provider, code: string, verifier: string) {
  if (p === 'test') { if (!testOk(req)) throw new Fail('auth'); return code; }
  if (p === 'google') return googleSub((await post('https://oauth2.googleapis.com/token', { grant_type: 'authorization_code', code, client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET'), redirect_uri: back(req, p), code_verifier: verifier })).id_token);
  const t = await post('https://kauth.kakao.com/oauth/token', { grant_type: 'authorization_code', code, client_id: env('KAKAO_REST_API_KEY'), redirect_uri: back(req, p), code_verifier: verifier, ...(env('KAKAO_CLIENT_SECRET') ? { client_secret: env('KAKAO_CLIENT_SECRET') } : {}) });
  let r: Response; try { r = await fetch('https://kapi.kakao.com/v2/user/me', { headers: { authorization: `Bearer ${t.access_token}` }, signal: AbortSignal.timeout(10_000), cache: 'no-store' }); } catch { throw new Fail('busy'); }
  const j = (await r.json().catch(() => null)) as { id?: number | string } | null; if (!r.ok || !j?.id) throw new Fail('auth'); return String(j.id);
}
/** 실패하면 계정 화면으로 돌려보내고 이유만 알린다 */
export async function callback(req: Request, name: string) {
  const fail = (why: string) => go(`${base(req)}/account?login=${why}`, cookie(req, '', 0, STATE, '/api/auth'));
  try {
    const p = asProvider(name), q = new URL(req.url).searchParams, state = q.get('state') ?? '', code = q.get('code');
    if (q.get('error')) return fail('cancel');
    const mine = new RegExp(`(?:^|; )${STATE}=([\\w-]+)`).exec(req.headers.get('cookie') ?? '')?.[1];
    const s = one<{ provider: string; verifier: string; next: string; at: string }>('select * from logins where state=?', state); run('delete from logins where state=?', state);
    // 다른 사람이 만든 로그인 주소로 들어오면 그 사람 계정에 로그인되는 것을 막는다
    if (!code || !s || mine !== state || s.provider !== p || Date.now() - Date.parse(s.at) > 600_000) return fail('expired');
    const user = userOf(p, await subOf(req, p, code, s.verifier));
    return go(`${base(req)}${s.next}`, open(req, user), cookie(req, '', 0, STATE, '/api/auth'));
  } catch (e) { return fail(e instanceof Fail && e.code === 'busy' ? 'busy' : 'fail'); }
}
export { isTls };
