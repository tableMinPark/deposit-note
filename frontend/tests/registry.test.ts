import { describe, expect, it } from 'vitest';
import { parseRegistry } from '@/lib/registry-parse';
describe('등기부 읽기 (C-12)', () => {
  it('설정일은 접수일로, 말소된 것은 표시하고 이름은 꺼내지 않는다', () => {
    const r = parseRegistry(`등기사항전부증명서(말소사항 포함) - 건물 -
1 소유권보존 2016년8월22일 제100호 소유자 아무개
【 을 구 】
1 근저당권설정 2015년11월9일 2015년11월9일 채권최고액 금120,000,000원
제200호 설정계약 채무자 아무개
2 1번근저당권설정등기말소 2016년8월30일
3 근저당권설정 2016 년 8 월 30 일 2016년8월26일 채권최고액 금 450,000,000 원
제300호 설정계약 채무자 아무개`);
    expect(r).toEqual({ kind: 'building', preservedAt: '2016-08-22', rights: [{ date: '2015-11-09', amount: 120000000, cancelled: true, rank: '1' }, { date: '2016-08-30', amount: 450000000, cancelled: false, rank: '3' }] });
  });
  it('없으면 빈 목록', () => expect(parseRegistry('아무 글자').rights).toEqual([]));
});
