export const SIDO = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
export const METRO = ['부산', '대구', '광주', '대전', '울산', '인천'];
const GYEONGGI = '고양시 과천시 광명시 광주시 구리시 군포시 김포시 남양주시 동두천시 부천시 성남시 수원시 시흥시 안산시 안성시 안양시 양주시 여주시 오산시 용인시 의왕시 의정부시 이천시 파주시 평택시 포천시 하남시 화성시 가평군 양평군 연천군'.split(' ');
export const CITIES: Record<string, string[]> = {
  경기: GYEONGGI, 인천: ['구 지역', '강화군', '옹진군'], 부산: ['구 지역', '기장군'], 대구: ['구 지역', '달성군', '군위군'], 울산: ['구 지역', '울주군'],
};
export const OVERCROWDED = '의정부시 구리시 하남시 고양시 수원시 성남시 안양시 부천시 광명시 과천시 의왕시 군포시'.split(' ');

/** 동에 따라 과밀억제권역 여부가 갈리는 곳. yesInside = '네'가 권역 안을 뜻하는지 */
export function splitQuestion(sido: string, city: string): { ask: string; yesInside: boolean } | null {
  if (sido === '인천' && city === '구 지역') return { ask: '서구 대곡·불로·마전·금곡·오류·왕길·당하·원당동, 경제자유구역, 남동산단 안인가요?', yesInside: false };
  if (sido === '경기' && city === '남양주시') return { ask: '호평·평내·금곡·일패·이패·삼패·가운·수석·지금·도농동인가요?', yesInside: true };
  if (sido === '경기' && city === '시흥시') return { ask: '반월특수지역(해제된 곳 포함) 안인가요?', yesInside: false };
  return null;
}
