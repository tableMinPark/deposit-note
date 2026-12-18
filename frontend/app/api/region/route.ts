import { findRegion } from '@/lib/server/gov';
import { cached, ipOf, reply, throttle } from '@/lib/server/http';
import { Fail } from '@/lib/remote/types';
export const GET = (req: Request) => reply(async () => {
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim().replace(/\s+/g, ' ');
  if (q.length < 2 || q.length > 40) throw new Fail('input', '동 이름을 두 글자 이상 입력하세요.');
  throttle(`gov:${ipOf(req)}`, 60, 60_000);
  return cached(`region:${q}`, 24 * 3600_000, () => findRegion(q));
});
