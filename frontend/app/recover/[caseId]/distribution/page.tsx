'use client';
import { Flow, ResultTable, useCase } from '@/components/case';
import { Badge, Btn, Card, Empty, KV, Legal, Money, Notice } from '@/components/ui';
import { explain, unitName } from '@/lib/explain';
import { date, won } from '@/lib/format';

export default function Distribution() {
  const { c, r, me, set } = useCase(), base = `/recover/${c.id}`;
  if (!r.bid || !c.tenants.length) return <Card><Empty title="아직 배당을 계산할 수 없습니다" sub="감정가와 임차인을 입력하세요"><Btn v="pri" href={`${base}/input`}>입력하기</Btn></Empty></Card>;
  return (
    <>
      {me ? <Card title={<><Badge tone="me">{unitName(me.tenant.unit)}</Badge> 이렇게 받습니다</>}>
        <KV rows={[['최우선변제', won(me.small), r.rule ? `${r.rule.baseDate ? `${date(r.rule.baseDate)} 근저당 기준: ` : ''}보증금 ${won(r.rule.maxDeposit)} 이하면 ${won(r.rule.priorityAmount)}` : '근저당 설정일을 입력하면 계산됩니다'], ['확정일자 순위로', won(me.auction - me.small)], ['LH 매입 차익', won(me.lh)]]} sum={['합계', <Money key="m" v={me.total} size="lg" />]} />
        <div className="col" style={{ gap: 10, marginTop: 18 }}>{explain(c, r, me.tenant.id).map((x) => <p key={x}>{x}</p>)}</div>
      </Card> : <Notice act={<Btn size="sm" href={base}>고르기</Btn>}>내 호수를 고르면 받는 이유를 풀어서 보여 줍니다.</Notice>}
      <Card title="돈이 나가는 순서"><p className="s" style={{ margin: '-8px 0 8px' }}>낙찰가 {won(r.bid)}에서 위부터 차례로 나갑니다. 연한 부분이 남은 돈입니다.</p><Flow r={r} me={c.myTenantId} />{r.owner < 1 && <div style={{ marginTop: 12 }}><Notice>여기서 낙찰 대금이 모두 나갔습니다.</Notice></div>}</Card>
      <Card title="전체 배당표"><ResultTable r={r} me={c.myTenantId} onPick={(myTenantId) => set({ myTenantId })} /></Card>
      <div className="acts"><Btn v="line" onClick={() => print()}>인쇄</Btn></div>
      <Legal />
    </>
  );
}
