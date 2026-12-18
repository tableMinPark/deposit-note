import { sendNotification } from 'web-push';
import { z } from 'zod';
import { Fail } from '@/lib/remote/types';
import { all, run } from './db';
const { VAPID_PUBLIC_KEY: PUB, VAPID_PRIVATE_KEY: KEY, VAPID_SUBJECT: SUB } = process.env;
export const pushKey = () => (PUB && KEY && SUB ? PUB : null);
/* 브라우저 회사의 알림 서버로만 보낸다. 아무 주소나 받으면 서버가 엉뚱한 곳을 부르게 된다 */
const HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/;
const schema = z.object({ endpoint: z.url().max(1000).refine((u) => { const x = new URL(u); return x.protocol === 'https:' && !x.port && HOSTS.test(x.hostname); }), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) });
export function addPush(user: string, b: unknown) { if (!pushKey()) throw new Fail('nokey'); const p = schema.safeParse(b); if (!p.success) throw new Fail('input'); run('insert or replace into pushes values(?,?,?)', p.data.endpoint, user, JSON.stringify(p.data)); }
export const dropPush = (user: string, endpoint: unknown) => { run('delete from pushes where user=? and endpoint=?', user, String(endpoint)); };
export async function push(user: string, text: string) {
  if (!pushKey()) return;
  await Promise.allSettled(all<{ endpoint: string; sub: string }>('select * from pushes where user=?', user).map(async (p) => {
    try { await sendNotification(JSON.parse(p.sub), JSON.stringify({ text }), { vapidDetails: { subject: SUB!, publicKey: PUB!, privateKey: KEY! }, TTL: 86400, timeout: 8000 }); }
    catch (e) { if ([404, 410].includes((e as { statusCode?: number }).statusCode ?? 0)) run('delete from pushes where endpoint=?', p.endpoint); }
  }));
}
