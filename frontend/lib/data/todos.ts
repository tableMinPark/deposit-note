import { uid } from '@/lib/format';
import type { Todo } from '@/lib/types';

/** 사건을 만들면 자동으로 생기는 할 일 (C-06, B-10). dueEvent가 있으면 그 기일을 입력했을 때 D-day가 붙는다 */
const TEMPLATE: Omit<Todo, 'id' | 'done'>[] = [
  { title: '배당요구 신청', note: '배당요구종기 전까지 법원에 제출합니다', guideSlug: 'claim', dueEvent: '배당요구종기' },
  { title: '임차권등기', note: '이사를 가도 순위를 지키는 등기입니다', guideSlug: 'keep-right' },
  { title: '전세사기피해자 결정 신청', note: '인정되면 LH 매입과 감면을 신청할 수 있습니다', guideSlug: 'flow' },
  { title: '세금 체납액 확인', note: '압류 금액과 교부청구 여부를 법원 기록으로 확인합니다', guideSlug: 'flow' },
  { title: 'LH 매입 신청', note: '신청한 세대만 차익을 나눠 받습니다', guideSlug: 'lh' },
  { title: '매각기일 확인', note: '유찰되면 최저가와 다음 기일이 바뀝니다', guideSlug: 'flow', dueEvent: '매각기일' },
  { title: '대출과 대위변제 상담', note: '보증기관과 은행에 감면 조건을 물어봅니다', guideSlug: 'subrogation' },
  { title: '배당기일 출석', note: '배당표에 이의가 있으면 이날 말해야 합니다', guideSlug: 'objection', dueEvent: '배당기일' },
];
export const defaultTodos = (): Todo[] => TEMPLATE.map((t) => ({ ...t, id: uid(), done: false }));

/** 도움받을 곳 (B-13) */
export const SUPPORT: [string, string, string][] = [
  ['안심전세포털', '피해자 결정 신청과 지원 안내', 'https://www.khug.or.kr/jeonse/web/s01/s010002.jsp'],
  ['경·공매 원스톱 서비스', '특별법 피해자의 경매 절차 지원', 'https://www.khug.or.kr/jeonse/web/s04/s040001.jsp'],
  ['LH 청약플러스', 'LH 매입 공고와 신청', 'https://apply.lh.or.kr/'],
  ['대한법률구조공단', '무료 법률 상담', 'https://www.klac.or.kr/'],
  ['법원경매정보', '기일, 문건, 매각 결과 확인', 'https://www.courtauction.go.kr/'],
];
