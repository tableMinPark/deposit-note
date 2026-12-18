import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Fail, type NotePrefs } from '@/lib/remote/types';
import { all, one, run } from './db';

export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const COOKIE = 'note_session', DAYS = 60, now = () => new Date().toISOString();
export const PREFS: NotePrefs = { edit: true, date: true, soon: true, paper: true };
export type Provider = 'google' | 'kakao' | 'test';

export interface User { id: string; provider: Provider; prefs: string; session: string }
/** 구글·카카오가 알려 준 번호는 그대로 두지 않고 해시로만 저장한다. 이름, 이메일, 사진은 받지 않는다 */
export function userOf(provider: Provider, sub: string) {
  const ident = sha(`${provider}:${sub}`), u = one<{ id: string }>('select id from users where ident=?', ident); if (u) return u.id;
  const id = randomUUID(); run('insert into users values(?,?,?,?,?)', id, provider, ident, JSON.stringify(PREFS), now()); return id;
}
export function open(req: Request, user: string) {
  const token = randomBytes(32).toString('base64url'); run('insert into sessions values(?,?,?,?,?)', sha(token), randomUUID(), user, now(), now());
  return cookie(req, token, DAYS * 86400);
}
export const isTls = (req: Request) => new URL(req.url).protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
export const cookie = (req: Request, v: string, age: number, name = COOKIE, path = '/') => `${name}=${v}; Path=${path}; HttpOnly; SameSite=Lax; Max-Age=${age}${isTls(req) ? '; Secure' : ''}`;
export function whoIs(req: Request): User | null {
  const t = new RegExp(`(?:^|; )${COOKIE}=([\\w-]+)`).exec(req.headers.get('cookie') ?? '')?.[1]; if (!t) return null;
  const s = one<User & { seen: string }>('select u.id, u.provider, u.prefs, s.id as session, s.seen from sessions s join users u on u.id=s.user where s.hash=?', sha(t)); if (!s) return null;
  if (Date.now() - Date.parse(s.seen) > DAYS * 86400_000) { run('delete from sessions where id=?', s.session); return null; }
  if (Date.now() - Date.parse(s.seen) > 3600_000) run('update sessions set seen=? where id=?', now(), s.session);
  return s;
}
export const need = (req: Request) => { const u = whoIs(req); if (!u) throw new Fail('auth'); return u; };
export const sessionsOf = (u: User) => all<{ id: string; at: string; seen: string }>('select id, at, seen from sessions where user=? order by seen desc', u.id).map((s) => ({ ...s, me: s.id === u.session }));
