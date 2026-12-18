import { defaulters } from '@/lib/server/gov';
import { body, ipOf, reply, sameSite, throttle } from '@/lib/server/http';
import { Fail } from '@/lib/remote/types';
/** 이름이 주소나 기록에 남지 않게 POST로 받고, 캐시하지 않는다 */
export const POST = (req: Request) => reply(async () => {
  sameSite(req); throttle(`hug:${ipOf(req)}`, 10, 60_000);
  const name = String((await body(req, 500) as { name?: unknown }).name ?? '').replace(/\s/g, '');
  if (!/^[가-힣A-Za-z0-9()㈜.&]{2,40}$/.test(name)) throw new Fail('input', '이름을 두 글자 이상 입력하세요.');
  return { list: await defaulters(name), at: new Date().toISOString() };
});
