import { CASE_NO } from '@/lib/remote/court-text';
import { courtOf } from '@/lib/server/court';
import { body, ipOf, reply, sameSite, throttle } from '@/lib/server/http';
import { Fail } from '@/lib/remote/types';
export const POST = (req: Request) => reply(async () => {
  sameSite(req); throttle(`court:${ipOf(req)}`, 5, 60_000);
  const b = await body(req, 500) as { court?: unknown; caseNo?: unknown }, court = String(b.court ?? '').trim(), m = CASE_NO.exec(String(b.caseNo ?? '').trim());
  if (!/^[가-힣 ]{2,30}$/.test(court) || !m) throw new Fail('input', '법원과 "2025타경12345" 모양의 사건번호를 먼저 입력하세요.');
  return courtOf(court, `${m[1]}타경${m[2]}`);
});
