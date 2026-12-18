import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DOC_KINDS, Fail, type Doc } from '@/lib/remote/types';
import type { User } from './auth';
import { access } from './cases';
import { all, dataDir, one, run } from './db';
const MAX = 10 * 1024 * 1024, TOTAL = 200 * 1024 * 1024;
/** 개발할 때만 열쇠를 저장 폴더에 만들어 쓴다. 배포한 서버는 DOC_KEY를 꼭 넣어야 한다 */
function devKey() {
  if (process.env.NODE_ENV !== 'development') return ''; const f = join(dataDir(), 'dev.key');
  if (!existsSync(f)) { mkdirSync(dataDir(), { recursive: true }); writeFileSync(f, randomBytes(32).toString('base64'), { flag: 'wx' }); } return readFileSync(f, 'utf8');
}
const key = () => { const k = Buffer.from(process.env.DOC_KEY || devKey(), 'base64'); if (k.length !== 32) throw new Fail('nokey', '문서 보관은 아직 연결되지 않았습니다. 서버에 암호화 열쇠가 필요합니다.'); return k; };
const path = (id: string) => join(dataDir(), 'docs', id);
/** 확장자나 브라우저가 말한 종류가 아니라 내용의 첫머리를 본다 */
function typeOf(b: Buffer) {
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf'; if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png'; if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  throw new Fail('input', 'PDF나 사진(JPG, PNG, WEBP)만 올릴 수 있습니다.');
}
export const allDocs = (u: User) => all<Doc>('select id, name, kind, type, size, at from docs where user=? order by at desc', u.id);
export const docsOf = (u: User, c: string) => { access(u, c); return all<Doc>('select id, name, kind, type, size, at from docs where user=? and "case"=? order by at desc', u.id, c); };
export async function addDoc(u: User, c: string, req: Request) {
  access(u, c); const k = key(); if (Number(req.headers.get('content-length') ?? 0) > MAX + 20_000) throw new Fail('input', '파일 하나는 10MB까지 올릴 수 있습니다.');
  const f = await req.formData().catch(() => { throw new Fail('input'); }), file = f.get('file'), kind = String(f.get('kind')); if (!(file instanceof File) || !DOC_KINDS.includes(kind as never)) throw new Fail('input');
  if (!file.size || file.size > MAX) throw new Fail('input', '파일 하나는 10MB까지 올릴 수 있습니다.');
  if ((one<{ n: number | null }>('select sum(size) n from docs where user=?', u.id)?.n ?? 0) + file.size > TOTAL) throw new Fail('limit', '문서는 모두 합쳐 200MB까지 보관할 수 있습니다.');
  const b = Buffer.from(await file.arrayBuffer()), type = typeOf(b), id = randomUUID(), iv = randomBytes(12), x = createCipheriv('aes-256-gcm', k, iv); x.setAAD(Buffer.from(id));
  const enc = Buffer.concat([x.update(b), x.final()]); await mkdir(join(dataDir(), 'docs'), { recursive: true }); await writeFile(path(id), Buffer.concat([iv, x.getAuthTag(), enc]), { flag: 'wx' });
  try { run('insert into docs values(?,?,?,?,?,?,?,?)', id, u.id, c, file.name.replace(/[\u0000-\u001f\\/]/g, '').slice(0, 120) || '문서', kind, type, b.length, new Date().toISOString()); } catch (e) { await rm(path(id), { force: true }); throw e; }
  return { id };
}
const mineDoc = (u: User, id: string) => { const d = one<Doc>('select * from docs where id=? and user=?', id, u.id); if (!d) throw new Fail('missing'); return d; };
export async function openDoc(u: User, id: string) {
  const d = mineDoc(u, id), b = await readFile(path(d.id)), x = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12)); x.setAAD(Buffer.from(d.id)); x.setAuthTag(b.subarray(12, 28));
  return new Response(new Uint8Array(Buffer.concat([x.update(b.subarray(28)), x.final()])), { headers: { 'content-type': d.type, 'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(d.name)}`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'" } });
}
export async function dropDoc(u: User, id: string) { const d = mineDoc(u, id); run('delete from docs where id=?', d.id); await rm(path(d.id), { force: true }); }
export async function dropAllDocs(user: string, c?: string) { const L = c ? all<{ id: string }>('select id from docs where user=? and "case"=?', user, c) : all<{ id: string }>('select id from docs where user=?', user); for (const d of L) { run('delete from docs where id=?', d.id); await rm(path(d.id), { force: true }); } }
