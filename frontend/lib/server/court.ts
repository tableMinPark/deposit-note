import { courtSchema } from '@/lib/remote/court-text';
import { Fail, type CourtData } from '@/lib/remote/types';
import { cached } from './http';
/**
 * 법원경매 조회 (B-14). 공식 API가 없고 조회 주소를 아직 받지 못했다.
 * COURT_API_URL에는 {court, caseNo}를 받아 courtSchema 모양으로 돌려주는 중계 주소를 넣는다.
 * 같은 사건은 3시간 안에 다시 묻지 않는다.
 */
export function courtOf(court: string, caseNo: string): Promise<CourtData> {
  const url = process.env.COURT_API_URL; if (!url) throw new Fail('nokey', '법원 자동 조회는 아직 연결되지 않았습니다. 화면을 복사해 붙여 넣으면 읽을 수 있습니다.');
  return cached(`court:${court}:${caseNo}`, 3 * 3600_000, async () => {
    let r: Response; try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...(process.env.COURT_API_KEY ? { authorization: `Bearer ${process.env.COURT_API_KEY}` } : {}) }, body: JSON.stringify({ court, caseNo }), signal: AbortSignal.timeout(15_000), cache: 'no-store' }); } catch { throw new Fail('busy'); }
    if (r.status === 404) throw new Fail('missing', '사건을 찾지 못했습니다. 법원과 사건번호를 확인하세요.'); if (!r.ok) throw new Fail('busy');
    const p = courtSchema.safeParse(await r.json().catch(() => null)); if (!p.success) throw new Fail('changed'); return p.data as CourtData;
  });
}
