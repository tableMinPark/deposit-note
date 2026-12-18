import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyCourt, diffCourt } from '@/lib/remote/court';
import { courtSchema, readCourtText } from '@/lib/remote/court-text';
import { dealStats } from '@/lib/remote/deals';
import { parseItems, toDeal } from '@/lib/server/gov';
import { cached, throttle } from '@/lib/server/http';
import { commonOf } from '@/lib/share';
import { makeCase } from '@/lib/store';
afterEach(() => vi.unstubAllEnvs());

const NOW = '2026-12-18T00:00:00.000Z';
// 화면 모양만 흉내 낸 만든 글
const TEXT = `사건번호 2025타경99999 개시결정일자 2025.04.07 배당요구종기일 2025.09.01 청구금액 410,000,000원
감정평가액 1,600,000,000원
이해관계인 임차인 아무개
기일내역
2025.11.20(10:00) 매각기일 제101호 법정 최저매각가격 1,600,000,000원 유찰
2025.12.24(10:00) 매각기일 제101호 법정 최저매각가격 1,280,000,000원 유찰
2026.12.29(10:00) 매각기일 제101호 법정 최저매각가격 1,024,000,000원
2027.01.05(14:00) 매각결정기일`;
describe('법원 정보', () => {
  it('붙여넣은 글에서 회차와 최저가를 읽고 이름과 청구금액은 버린다', () => {
    const d = readCourtText(TEXT, NOW);
    expect(d).toMatchObject({ appraisal: 1600000000, round: 3, minPrice: 1024000000, commencementDate: '2025-04-07' });
    expect(d.events.map((e) => [e.date, e.kind, e.title])).toEqual([['2025-09-01', '배당요구종기', ''], ['2025-11-20', '매각기일', '유찰'], ['2025-12-24', '매각기일', '유찰'], ['2026-12-29', '매각기일', ''], ['2027-01-05', '매각결정기일', '']]);
    expect(JSON.stringify(d)).not.toMatch(/아무개|410000000/);
  });
  it('유찰 기록이 없으면 회차를 바꾸지 않는다', () => { const d = readCourtText('2027.01.20(10:00) 매각기일 최저매각가격 998,400,000원', NOW); expect(d.round).toBeUndefined(); expect(d.minPrice).toBe(998400000); });
  it('읽을 것이 없으면 실패로 알린다', () => expect(() => readCourtText('오늘 날씨가 좋습니다', NOW)).toThrow());
  it('고른 항목만 넣고 두 번 넣어도 늘지 않는다', () => {
    const c = commonOf(makeCase()), d = readCourtText(TEXT, NOW), lines = diffCourt(c, d), x = applyCourt(c, lines, ['appraisal']);
    expect(x.auction.appraisal).toBe(1600000000); expect(x.auction.round).toBe(1); expect(x.rights).toEqual([]);
    expect(diffCourt(applyCourt(c, lines, lines.map((l) => l.key)), d)).toEqual([]);
  });
  it('모르는 항목은 버리고 이상한 값은 막는다', () => {
    expect(courtSchema.parse({ events: [], parties: [], at: NOW, owner: '아무개' })).not.toHaveProperty('owner');
    expect(courtSchema.safeParse({ events: [], parties: [], at: NOW, round: 0 }).success).toBe(false);
  });
});
describe('공공데이터', () => {
  const xml = (x: string) => `<?xml version="1.0"?><response><header><resultCode>000</resultCode></header><body><items>${x}</items><totalCount>1</totalCount></body></response>`;
  it('XML과 JSON을 같은 모양으로 읽는다', () => {
    const { items } = parseItems(xml('<item><dealAmount> 182,000</dealAmount><dealYear>2026</dealYear><dealMonth>3</dealMonth><dealDay>7</dealDay><umdNm>시험동</umdNm><totalFloorAr>190.55</totalFloorAr></item>'));
    expect(toDeal(items[0], false)).toMatchObject({ date: '2026-03-07', price: 1820000000, area: 190.6, dong: '시험동' });
    expect(parseItems(JSON.stringify({ response: { header: { resultCode: '00' }, body: { items: { item: { a: 1 } }, totalCount: 1 } } }))).toEqual({ items: [{ a: '1' }], total: 1 });
  });
  it('한도, 키, 낯선 응답을 구분한다', () => {
    const err = (c: string) => { try { parseItems(`<OpenAPI_ServiceResponse><cmmMsgHeader><returnReasonCode>${c}</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>`); } catch (e) { return (e as { code: string }).code; } };
    expect([err('22'), err('30')]).toEqual(['limit', 'nokey']);
    expect(() => parseItems('<html>점검 중</html>')).toThrow(/바뀌어/);
  });
  it('취소된 거래와 월세를 시세에서 뺀다', () => {
    expect(toDeal({ dealYear: '2026', dealMonth: '1', dealDay: '1', dealAmount: '1', cdealDay: '26.01.02' }, false)).toBeNull();
    const d = (price: number, monthly?: number) => ({ date: '2026-01-01', dong: '', area: 100, price, monthly });
    expect(dealStats([d(10), d(20), d(30), d(1, 5)])).toMatchObject({ n: 3, mid: 20, few: true });
  });
});
describe('서버 공통', () => {
  it('같은 조회는 한 번만, 실패는 남기지 않는다', async () => {
    let n = 0; const f = async () => { if (++n === 1) throw new Error(); return n; };
    await expect(cached('t', 1000, f)).rejects.toThrow(); expect(await cached('t', 1000, f)).toBe(2); expect(await cached('t', 1000, f)).toBe(2);
  });
  it('횟수를 넘으면 막는다', () => { for (let i = 0; i < 3; i++) throttle('x', 3, 1000); expect(() => throttle('x', 3, 1000)).toThrow(); });
});
