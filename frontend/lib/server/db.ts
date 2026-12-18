import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** 클라우드로 동기화되는 폴더에 두면 데이터베이스가 깨질 수 있어 기본값은 프로젝트 바깥이다 */
export const dataDir = () => resolve(/* turbopackIgnore: true */ process.env.DATA_DIR || join(homedir(), '.deposit-note'));
const STEPS = [`
create table users(id text primary key, provider text not null, ident text not null unique, prefs text not null, at text not null);
create table logins(state text primary key, provider text not null, verifier text not null, next text not null, at text not null);
create table sessions(hash text primary key, id text not null unique, user text not null references users(id) on delete cascade, at text not null, seen text not null);
create table cases(id text primary key, common text not null, rev integer not null, at text not null);
create table members(id text not null unique, "case" text not null references cases(id) on delete cascade, user text not null references users(id) on delete cascade, role text not null, unit text, personal text, auto integer not null default 0, at text not null, primary key("case", user));
create table changes(id integer primary key autoincrement, "case" text not null references cases(id) on delete cascade, rev integer not null, by text not null, at text not null, lines text not null, common text not null);
create table invites(id text primary key, "case" text not null references cases(id) on delete cascade, hash text not null unique, role text not null, expires text not null, used integer not null default 0);
create table docs(id text primary key, user text not null references users(id) on delete cascade, "case" text not null, name text not null, kind text not null, type text not null, size integer not null, at text not null);
create table notes(id integer primary key autoincrement, user text not null references users(id) on delete cascade, "case" text, kind text not null, text text not null, at text not null, read integer not null default 0, uniq text unique);
create table pushes(endpoint text primary key, user text not null references users(id) on delete cascade, sub text not null);
create table reports("case" text not null references cases(id) on delete cascade, user text not null references users(id) on delete cascade, hash text not null, data text not null, at text not null, primary key("case", user));
create table leases("case" text primary key references cases(id) on delete cascade, user text not null, until text not null);
create index members_user on members(user); create index changes_case on changes("case", id); create index docs_user on docs(user, "case"); create index notes_user on notes(user, id);
`];
type Holder = { __noteDb?: DatabaseSync };
export function db(): DatabaseSync {
  const g = globalThis as Holder; if (g.__noteDb) return g.__noteDb;
  mkdirSync(dataDir(), { recursive: true });
  const d = new DatabaseSync(resolve(dataDir(), 'note.db')); d.exec('pragma journal_mode=wal; pragma foreign_keys=on; pragma busy_timeout=4000;');
  const v = (d.prepare('pragma user_version').get() as { user_version: number }).user_version;
  for (let i = v; i < STEPS.length; i++) { d.exec('begin immediate'); try { d.exec(STEPS[i]); d.exec(`pragma user_version=${i + 1}`); d.exec('commit'); } catch (e) { d.exec('rollback'); throw e; } }
  return (g.__noteDb = d);
}
export const closeDb = () => { const g = globalThis as Holder; g.__noteDb?.close(); g.__noteDb = undefined; };
type V = string | number | null;
export const one = <T>(q: string, ...a: V[]) => db().prepare(q).get(...a) as T | undefined;
export const all = <T>(q: string, ...a: V[]) => db().prepare(q).all(...a) as T[];
export const run = (q: string, ...a: V[]) => db().prepare(q).run(...a);
/** 안에서 기다리는 일(await)을 하면 안 된다 */
export function tx<T>(f: () => T): T { const d = db(); d.exec('begin immediate'); try { const r = f(); d.exec('commit'); return r; } catch (e) { d.exec('rollback'); throw e; } }
