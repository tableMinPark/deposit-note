import { z } from 'zod';
import { cookie, need, sessionsOf, whoIs, type User } from '@/lib/server/auth';
import { providers } from '@/lib/server/oauth';
import * as C from '@/lib/server/cases';
import { all, one, run } from '@/lib/server/db';
import * as D from '@/lib/server/docs';
import { body, reply, sameSite, throttle } from '@/lib/server/http';
import { addPush, dropPush, pushKey } from '@/lib/server/push';
import { Fail, type Note, type NotePrefs } from '@/lib/remote/types';

/* 로그인이 필요한 기능을 한곳에 모았다. /api/me/<일>/<사건>/<세부> */
type B = Record<string, unknown>;
const withCookie = (c: string) => Response.json({ ok: true }, { headers: { 'set-cookie': c, 'cache-control': 'no-store' } });
const prefs = z.object({ edit: z.boolean(), date: z.boolean(), soon: z.boolean(), paper: z.boolean() });
async function handle(req: Request, ctx: { params: Promise<{ p?: string[] }> }) {
  const [what = '', id = '', sub = '', x = ''] = (await ctx.params).p ?? [], m = req.method, get = m === 'GET';
  if (!get) sameSite(req);
  if (what === '' && get) { const u = whoIs(req); return { me: u && { id: u.id, provider: u.provider }, login: providers(req), unread: u ? one<{ n: number }>('select count(*) n from notes where user=? and read=0', u.id)!.n : 0, push: pushKey() }; }
  const json = async () => { const b = await body(req); if (!b || typeof b !== 'object') throw new Fail('input'); return b as B; };
  const u: User = need(req); if (!get) throttle(`w:${u.id}`, 240, 60_000);
  switch (`${m} ${what}${id && what !== 'doc' ? '/:' : ''}${sub ? `/${sub}` : ''}`) {
    case 'POST out': run('delete from sessions where id=?', u.session); return withCookie(cookie(req, '', 0));
    case 'GET sessions': return sessionsOf(u);
    case 'DELETE sessions/:': run('delete from sessions where id=? and user=?', id, u.id); return;
    case 'POST close': if ((await json()).confirm !== '계정 지우기') throw new Fail('input', '"계정 지우기"를 그대로 입력하세요.'); await D.dropAllDocs(u.id); run("delete from cases where id in (select \"case\" from members where user=? and role='owner')", u.id); run('delete from users where id=?', u.id); return withCookie(cookie(req, '', 0));
    case 'GET notes': return { list: all<Omit<Note, 'read'> & { read: number }>('select id, kind, text, at, read, "case" as caseId from notes where user=? order by at desc limit 100', u.id).map((n) => ({ ...n, read: !!n.read })), prefs: JSON.parse(u.prefs) as NotePrefs };
    case 'POST notes': run('update notes set read=1 where user=?', u.id); return;
    case 'PUT prefs': { const p = prefs.safeParse(await json()); if (!p.success) throw new Fail('input'); run('update users set prefs=? where id=?', JSON.stringify(p.data), u.id); return; }
    case 'POST push': return void addPush(u.id, await json());
    case 'DELETE push': return void dropPush(u.id, (await json()).endpoint);
    case 'GET cases': return C.mine(u);
    case 'POST cases': return C.create(u, await json());
    case 'GET cases/:': return C.read(u, id, Number(new URL(req.url).searchParams.get('since')) || 0);
    case 'PUT cases/:': return C.save(u, id, await json());
    case 'DELETE cases/:': return void C.drop(u, id);
    case 'PUT cases/:/personal': return void C.savePersonal(u, id, await json());
    case 'GET cases/:/team': return C.team(u, id);
    case 'POST cases/:/restore': return C.restore(u, id, Number((await json()).id));
    case 'POST cases/:/invite': return C.invite(u, id, (await json()).role);
    case 'DELETE cases/:/invite': return void C.revoke(u, id, x);
    case 'PUT cases/:/member': return void C.setRole(u, id, x, (await json()).role);
    case 'DELETE cases/:/member': return void C.kick(u, id, x);
    case 'POST cases/:/leave': await D.dropAllDocs(u.id, id); return void C.leave(u, id);
    case 'PUT cases/:/auto': return void C.setAuto(u, id, (await json()).on);
    case 'POST cases/:/report': return C.report(u, id, await json());
    case 'POST join': throttle(`join:${u.id}`, 20, 600_000); return C.join(u, (await json()).code);
    case 'POST lease': return C.lease(u);
    case 'GET docs': return D.allDocs(u);
    case 'GET cases/:/docs': return D.docsOf(u, id);
    case 'POST cases/:/docs': return D.addDoc(u, id, req);
    case 'GET doc': return D.openDoc(u, id);
    case 'DELETE doc': return void (await D.dropDoc(u, id));
  }
  throw new Fail('missing');
}
const api = (req: Request, ctx: { params: Promise<{ p?: string[] }> }) => reply(() => handle(req, ctx));
export { api as GET, api as POST, api as PUT, api as DELETE };
