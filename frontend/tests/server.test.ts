// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GET as AUTH } from '@/app/api/auth/[provider]/[step]/route';
import { GET } from '@/app/api/me/[[...p]]/route';
import { merge, describe as lines } from '@/lib/remote/merge';
import { remind } from '@/lib/server/cases';
import { closeDb } from '@/lib/server/db';
import { commonOf } from '@/lib/share';
import { makeCase } from '@/lib/store';
import type { CaseCommon } from '@/lib/types';

const dir = mkdtempSync(join(tmpdir(), 'note-'));
beforeAll(() => { vi.stubEnv('DATA_DIR', dir); vi.stubEnv('DOC_KEY', Buffer.alloc(32, 7).toString('base64')); vi.stubEnv('TEST_LOGIN', '1'); });
afterAll(() => { closeDb(); vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

const jar: Record<string, string> = {};
async function go(who: string, method: string, path: string, data?: unknown, headers: Record<string, string> = {}) {
  const form = data instanceof FormData, r = await GET(new Request(`http://localhost/api/me/${path}`, { method, body: data === undefined ? undefined : form ? data : JSON.stringify(data), headers: { host: 'localhost', cookie: jar[who] ?? '', ...headers } }), { params: Promise.resolve({ p: path.split('?')[0].split('/').filter(Boolean) }) });
  const c = r.headers.get('set-cookie'); if (c) jar[who] = c.split(';')[0];
  return { s: r.status, raw: r, j: r.headers.get('content-type')?.includes('json') ? await r.json() : null };
}
const base = (): CaseCommon => ({ ...commonOf(makeCase()), auction: { ...makeCase().auction, appraisal: 2e9 }, tenants: [{ id: 'a', unit: '201', tranches: [{ amount: 1e8 }], claimed: true, lhApplied: false }, { id: 'b', unit: '302', tranches: [{ amount: 9e7 }], claimed: true, lhApplied: false }] });
const me = (t: string) => ({ myTenantId: t, subrogation: makeCase().subrogation, todos: [] });
let id = '';
/** 로그인 주소로 가서 돌아오는 길을 그대로 밟는다 */
async function auth(who: string, provider: string, query = '', cookieOverride?: string) {
  const ctx = (step: string) => ({ params: Promise.resolve({ provider, step }) }) as never;
  const s = await AUTH(new Request(`http://localhost/api/auth/${provider}/start${query}`, { headers: { host: 'localhost' } }), ctx('start')), to = new URL(s.headers.get('location')!), state = /note_login=([\w-]+)/.exec(s.headers.get('set-cookie') ?? '')?.[1];
  const back = provider === 'test' ? to : new URL(`http://localhost/api/auth/${provider}/callback?code=c-${who}&state=${to.searchParams.get('state')}`);
  const r = await AUTH(new Request(back, { headers: { host: 'localhost', cookie: cookieOverride ?? `note_login=${state}` } }), ctx('callback')), c = /note_session=([\w-]+)/.exec(r.headers.get('set-cookie') ?? '')?.[1];
  if (c) jar[who] = `note_session=${c}`; return { to, at: r.headers.get('location') };
}

describe('합치기', () => {
  it('다른 칸은 모두 합치고 같은 칸만 묻는다', () => {
    const b = base(), m = structuredClone(b), t = structuredClone(b);
    m.auction.appraisal = 1.9e9; m.tenants[0].claimed = false; t.tenants[1].moveInDate = '2024-03-20'; t.auction.round = 3; t.tenants.push({ id: 'c', unit: '101', tranches: [{ amount: 1 }], claimed: true, lhApplied: false });
    const r = merge(b, m, t); expect(r.clashes).toEqual([]); expect(r.common.auction).toMatchObject({ appraisal: 1.9e9, round: 3 }); expect(r.common.tenants.map((x) => [x.unit, x.claimed, x.moveInDate])).toEqual([['201', false, undefined], ['302', true, '2024-03-20'], ['101', true, undefined]]);
    t.auction.appraisal = 1.8e9; const q = merge(b, m, t); expect(q.clashes.map((c) => c.key)).toEqual(['auction.appraisal']); expect(q.common.auction.appraisal).toBe(1.8e9); expect(merge(b, m, t, ['auction.appraisal']).common.auction.appraisal).toBe(1.9e9);
  });
  it('지운 세대는 지우되, 다른 사람이 고친 세대는 남긴다', () => {
    const b = base(), m = { ...b, tenants: [b.tenants[1]] }, t = structuredClone(b);
    expect(merge(b, m, b).common.tenants.map((x) => x.unit)).toEqual(['302']); t.tenants[0].claimed = false; expect(merge(b, m, t).common.tenants.map((x) => x.unit)).toEqual(['201', '302']);
  });
  it('바뀐 내용을 사람이 읽는 줄로 적는다', () => { const b = base(), m = structuredClone(b); m.auction.appraisal = 1.9e9; m.tenants.pop(); expect(lines(b, m)).toEqual(['감정가: 20억 원 → 19억 원', '302호 지움']); });
});
describe('로그인', () => {
  it('시험 로그인은 이 PC에서 켰을 때만 된다', async () => {
    for (const u of ['a', 'b', 'c', 'x']) expect((await auth(u, 'test', `?as=${u}&next=/recover`)).at).toBe('http://localhost/recover');
    expect((await go('a', 'GET', '')).j).toMatchObject({ me: { provider: 'test' }, login: { google: false, kakao: false, test: true } });
    vi.stubEnv('TEST_LOGIN', ''); expect((await AUTH(new Request('http://localhost/api/auth/test/start', { headers: { host: 'localhost' } }), { params: Promise.resolve({ provider: 'test', step: 'start' }) } as never)).status).toBe(503); vi.stubEnv('TEST_LOGIN', '1');
  });
  it('구글은 번호만 받아 같은 사람을 같은 계정으로 잇는다', async () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'cid'); vi.stubEnv('GOOGLE_CLIENT_SECRET', 'sec');
    const tok = (sub: string, aud = 'cid') => `x.${Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud, sub, exp: Date.now() / 1000 + 600, email: 'who@example.com' })).toString('base64url')}.y`;
    let aud = 'cid'; const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_u, o) => Response.json({ id_token: tok(String(new URLSearchParams(String(o?.body)).get('code')), aud) }));
    const r = await auth('g1', 'google', '?next=/join'); expect(r.to.host).toBe('accounts.google.com'); expect(r.to.searchParams.get('scope')).toBe('openid'); expect(r.to.searchParams.get('code_challenge_method')).toBe('S256'); expect(r.at).toBe('http://localhost/join');
    const body = new URLSearchParams(String(f.mock.calls[0][1]?.body)); expect(body.get('code_verifier')).toBeTruthy();
    const me1 = (await go('g1', 'GET', '')).j.me.id; delete jar.g1; await auth('g1', 'google'); expect((await go('g1', 'GET', '')).j.me.id).toBe(me1);
    aud = 'other'; delete jar.g2; expect((await auth('g2', 'google')).at).toBe('http://localhost/account?login=fail'); expect(jar.g2).toBeUndefined();
    f.mockRestore();
  });
  it('다른 브라우저에서 시작한 로그인과 바깥 주소로 돌아가기를 막는다', async () => {
    expect((await auth('evil', 'test', '?as=evil', 'note_login=someone-else')).at).toBe('http://localhost/account?login=expired'); expect(jar.evil).toBeUndefined();
    for (const n of ['//evil.test', 'https://evil.test', '/\\evil.test']) expect((await auth('n', 'test', `?as=n&next=${encodeURIComponent(n)}`)).at).toBe('http://localhost/account');
  });
  it('이름, 이메일, 로그인 열쇠를 그대로 저장하지 않는다', () => { const raw = readdirSync(dir).filter((f) => f.startsWith('note.db')).map((f) => readFileSync(join(dir, f)).toString('latin1')).join(''); expect(raw).not.toContain('example.com'); expect(raw).not.toContain(jar.a.split('=')[1]); expect(raw).not.toContain('c-g1'); });
  it('다른 사이트에서 보낸 요청과 로그인 안 한 요청을 막는다', async () => { expect((await go('a', 'POST', 'notes', {}, { origin: 'https://evil.test' })).s).toBe(403); expect((await go('none', 'GET', 'cases')).s).toBe(401); });
});
describe('함께 고치기', () => {
  it('초대받은 사람만 보고, 보기만 하는 사람은 못 고친다', async () => {
    id = (await go('a', 'POST', 'cases', { common: { ...base(), owner: '아무개' }, personal: me('b') })).j.id;
    expect((await go('x', 'GET', `cases/${id}`)).s).toBe(404);
    for (const [u, role] of [['b', 'edit'], ['c', 'view']]) { const { code } = (await go('a', 'POST', `cases/${id}/invite`, { role })).j; expect((await go(u, 'POST', 'join', { code })).j.id).toBe(id); }
    expect((await go('c', 'PUT', `cases/${id}`, { rev: 1, common: base() })).s).toBe(403); expect((await go('b', 'POST', `cases/${id}/invite`, { role: 'edit' })).s).toBe(403); expect((await go('x', 'POST', 'join', { code: 'nope' })).s).toBe(404);
    const t = (await go('b', 'GET', `cases/${id}/team`)).j; expect(t.members).toHaveLength(3); expect(JSON.stringify(t)).not.toMatch(/example\.com|아무개/); expect((await go('b', 'GET', `cases/${id}`)).j.personal).toBeNull();
  });
  it('늦게 저장한 사람에게 최신 내용을 돌려준다', async () => {
    const c = base(); c.auction.round = 2; await go('b', 'PUT', `cases/${id}/personal`, me('a')); expect((await go('b', 'PUT', `cases/${id}`, { rev: 1, common: c })).j.rev).toBe(2);
    const r = await go('a', 'PUT', `cases/${id}`, { rev: 1, common: base() }); expect(r.s).toBe(409); expect(r.j.data).toMatchObject({ rev: 2, common: { auction: { round: 2 } } });
    const h = (await go('a', 'GET', `cases/${id}/team`)).j.history; expect(h[0]).toMatchObject({ by: '201호', lines: ['현재 회차: 1회차 → 2회차'] });
    expect((await go('a', 'GET', 'notes')).j.list.map((n: { kind: string }) => n.kind)).toEqual(['edit']); expect((await go('b', 'GET', 'notes')).j.list).toEqual([]);
    expect((await go('a', 'POST', `cases/${id}/restore`, { id: h[1].id })).j.rev).toBe(3); expect((await go('a', 'GET', `cases/${id}`)).j.common.auction.round).toBe(1);
  });
  it('내일 기일은 한 번만 알린다', async () => {
    const c = base(); c.events = [{ id: 'e', date: '2026-12-25', kind: '매각기일', title: '' }]; await go('a', 'PUT', `cases/${id}`, { rev: 3, common: c });
    for (let i = 0; i < 2; i++) remind(new Date('2026-12-24T01:00:00Z')); const n = (await go('b', 'GET', 'notes')).j.list as { kind: string; text: string }[]; expect(n.filter((x) => x.kind === 'soon')).toHaveLength(1); expect(n.map((x) => x.text).join()).not.toMatch(/\d{3}호|만 원/);
  });
});
describe('문서', () => {
  const form = (b: BlobPart, name: string) => { const f = new FormData(); f.set('file', new File([b], name)); f.set('kind', '계약서'); return f; };
  it('암호화해 보관하고 올린 사람만 연다', async () => {
    const up = await go('a', 'POST', `cases/${id}/docs`, form('%PDF-1.7 시험 문서', '../계약서.pdf')); expect(up.s).toBe(200);
    expect(readFileSync(join(dir, 'docs', up.j.id)).toString('latin1')).not.toContain('%PDF'); const list = (await go('a', 'GET', `cases/${id}/docs`)).j; expect(list[0].name).toBe('..계약서.pdf');
    expect(await (await go('a', 'GET', `doc/${up.j.id}`)).raw.text()).toBe('%PDF-1.7 시험 문서'); expect((await go('b', 'GET', `doc/${up.j.id}`)).s).toBe(404); expect((await go('b', 'GET', `cases/${id}/docs`)).j).toEqual([]); expect((await go('b', 'DELETE', `doc/${up.j.id}`)).s).toBe(404);
  });
  it('이름만 PDF인 파일은 받지 않는다', async () => expect((await go('a', 'POST', `cases/${id}/docs`, form('<script>', 'a.pdf'))).s).toBe(400));
});
describe('자동 조회', () => {
  const d = { events: [], parties: [], round: 4, at: '2026-12-18T00:00:00Z' };
  it('주소가 없으면 꺼져 있고, 두 사람이 같은 값을 보내야 반영한다', async () => {
    expect((await go('a', 'POST', 'lease')).j).toMatchObject({ config: { enabled: false }, job: null }); vi.stubEnv('APP_COURT_CONFIG', JSON.stringify({ enabled: true, url: 'https://court.test/', minMinutes: 30 }));
    const cur = (await go('a', 'GET', `cases/${id}`)).j; cur.common.court = '시험지방법원'; cur.common.courtCaseNo = '2025타경1'; await go('a', 'PUT', `cases/${id}`, { rev: cur.rev, common: cur.common });
    for (const u of ['a', 'b']) await go(u, 'PUT', `cases/${id}/auto`, { on: true }); expect((await go('c', 'PUT', `cases/${id}/auto`, { on: true })).s).toBe(403);
    expect((await go('a', 'POST', 'lease')).j.job.id).toBe(id); expect((await go('b', 'POST', 'lease')).j.job).toBeNull(); expect((await go('b', 'POST', `cases/${id}/report`, d)).s).toBe(403);
    expect((await go('a', 'POST', `cases/${id}/report`, d)).j).toEqual({ confirmed: false }); expect((await go('a', 'GET', `cases/${id}`)).j.common.auction.round).toBe(1); expect((await go('a', 'POST', 'lease')).j.job).toBeNull();
    expect((await go('b', 'POST', 'lease')).j.job.id).toBe(id); expect((await go('b', 'POST', `cases/${id}/report`, d)).j).toEqual({ confirmed: true }); expect((await go('a', 'GET', `cases/${id}`)).j.common.auction.round).toBe(4); expect((await go('b', 'POST', 'lease')).j.job).toBeNull();
  });
});
describe('지우기', () => {
  it('내보내면 더 볼 수 없고, 계정을 지우면 문서와 사건이 사라진다', async () => {
    const t = (await go('a', 'GET', `cases/${id}/team`)).j, c = t.members.find((m: { role: string }) => m.role === 'view'); await go('a', 'DELETE', `cases/${id}/member/${c.id}`); expect((await go('c', 'GET', `cases/${id}`)).s).toBe(404);
    expect((await go('a', 'POST', 'close', { confirm: '지우기' })).s).toBe(400); const doc = readdirSync(join(dir, 'docs'))[0]; expect((await go('a', 'POST', 'close', { confirm: '계정 지우기' })).s).toBe(200); expect(existsSync(join(dir, 'docs', doc))).toBe(false); expect((await go('b', 'GET', `cases/${id}`)).s).toBe(404);
  });
});
