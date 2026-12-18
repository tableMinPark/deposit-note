import { dealsOf } from '@/lib/server/gov';
import { cached, ipOf, reply, throttle } from '@/lib/server/http';
import { Fail, HOUSE_KINDS, type DealResult, type HouseKind } from '@/lib/remote/types';
export const GET = (req: Request) => reply(async () => {
  const q = new URL(req.url).searchParams, code = q.get('code') ?? '', kind = q.get('kind') as HouseKind, rent = q.get('rent') === '1', n = Number(q.get('months'));
  if (!/^\d{10}$/.test(code) || !HOUSE_KINDS.some((k) => k[0] === kind) || ![6, 12, 24].includes(n)) throw new Fail('input');
  throttle(`deal:${ipOf(req)}`, 20, 60_000);
  const now = new Date(), yms = Array.from({ length: n }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`; });
  const res: PromiseSettledResult<Awaited<ReturnType<typeof dealsOf>>>[] = [];
  // 기관 서버에 한꺼번에 몰리지 않게 여섯 달씩 묻는다
  for (let i = 0; i < n; i += 6) { res.push(...(await Promise.allSettled(yms.slice(i, i + 6).map((ym) => cached(`deal:${kind}:${rent}:${code.slice(0, 5)}:${ym}`, 6 * 3600_000, () => dealsOf(kind, rent, code.slice(0, 5), ym)))))); if (res.every((r) => r.status === 'rejected')) break; }
  const bad = res.filter((r) => r.status === 'rejected');
  if (bad.length === res.length) throw bad[0].reason;
  const dong = q.get('dong') ?? '';
  return { deals: res.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).filter((d) => !dong || d.dong === dong || d.dong.endsWith(` ${dong}`)), at: now.toISOString(), failedMonths: bad.length } satisfies DealResult;
});
