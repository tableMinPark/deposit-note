import { date, josa, won } from '@/lib/format';
import type { FullResult } from '@/lib/engine';
import { hasClaimed } from '@/lib/engine/distribution';
import type { CaseCommon } from '@/lib/types';

/** 호수 이름. 숫자로 끝나면 '호'를 붙인다 */
export const unitName = (u: string) => (/\d$/.test(u) ? `${u}호` : u || '이름 없는 집');

/** 계산 과정을 문장으로 푼다 (B-12) */
export function explain(c: CaseCommon, r: FullResult, id: string): string[] {
  const me = r.tenants.find((t) => t.tenant.id === id);
  if (!me) return [];
  const name = unitName(me.tenant.unit), out: string[] = [];
  if (!hasClaimed(me.tenant, c.auction.commencementDate)) out.push(`${josa(name, '은/는')} 배당요구를 하지 않은 것으로 입력되어 있어 경매 배당이 0원입니다.`);
  else if (me.order && me.rankDate) out.push(`${name}의 순위일은 ${date(me.rankDate)}입니다. 전입일과 확정일자 중 늦은 날입니다. 배당요구를 한 임차인 가운데 ${me.order}번째입니다.`);
  else out.push(`${josa(name, '은/는')} ${me.tenant.moveInDate ? '확정일자가' : '전입일이'} 없어 날짜 순서로 받는 배당에서는 빠집니다.`);

  if (me.small > 0 && r.rule) {
    out.push(`보증금이 ${won(r.rule.maxDeposit)} 이하라서 순서와 관계없이 ${won(me.small)}을 먼저 받습니다.${r.rule.baseDate ? ` ${date(r.rule.baseDate)}에 설정된 근저당 기준입니다.` : ''}`);
    if (r.smallCut) out.push('최우선변제 합계가 낙찰가의 절반을 넘어, 대상 세대가 비율대로 줄여 받습니다.');
  } else if (me.reason && hasClaimed(me.tenant, c.auction.commencementDate)) out.push(`최우선변제는 없습니다. ${me.reason}.`);

  if (me.order) {
    const ranked = me.auction - me.small, rest = me.deposit - me.small;
    if (rest <= 0) out.push('최우선변제로 보증금을 모두 받습니다.');
    else if (ranked >= rest) out.push(`차례가 왔을 때 돈이 남아 있어 나머지 ${won(ranked)}도 모두 받습니다.`);
    else if (ranked > 0) out.push(`차례가 왔을 때 남은 돈이 모자라 ${won(ranked)}만 더 받습니다.`);
    else out.push('앞 순서에서 낙찰 대금이 모두 나가, 날짜 순서로는 더 받지 못합니다.');
  }
  if (me.lh > 0) out.push(`LH가 ${won(r.lhPrice)}에 매입한다고 보면 낙찰가와의 차이 ${won(r.lhGain)} 가운데 ${won(me.lh)}을 나눠 받습니다.`);
  else if (r.lhGain > 0 && !me.tenant.lhApplied) out.push('LH 매입을 신청하지 않은 것으로 입력되어 있어 차익은 나눠 받지 못합니다.');
  return out;
}
