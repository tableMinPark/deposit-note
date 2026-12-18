import { ledgerOf } from '@/lib/server/gov';
import { cached, ipOf, reply, throttle } from '@/lib/server/http';
import { Fail } from '@/lib/remote/types';
export const GET = (req: Request) => reply(async () => {
  const q = new URL(req.url).searchParams, code = q.get('code') ?? '', m = /^(산)?\s*(\d{1,4})(?:-(\d{1,4}))?$/.exec((q.get('lot') ?? '').trim());
  if (!/^\d{10}$/.test(code) || !m) throw new Fail('input', '번지를 "123-4"처럼 입력하세요.');
  throttle(`gov:${ipOf(req)}`, 60, 60_000);
  return { list: await cached(`led:${code}:${m[0]}`, 24 * 3600_000, () => ledgerOf(code, m[2], m[3] ?? '', !!m[1])), at: new Date().toISOString() };
});
