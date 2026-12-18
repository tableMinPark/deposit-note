'use client';
import { useDeferredValue, useMemo } from 'react';
import { Cases, useCase } from '@/components/case';
import { BidCard } from '@/components/case-form';
import { Chart } from '@/components/chart';
import { Badge, Btn, Card, Empty, KV, Legal, Money } from '@/components/ui';
import { best, minPrice, sweep } from '@/lib/engine';
import { unitName } from '@/lib/explain';
import { num, won, tick } from '@/lib/format';

export default function Simulate() {
  const { c, r, me } = useCase(), later = useDeferredValue(c), id = c.myTenantId;
  const pts = useMemo(() => (id && later.auction.appraisal ? sweep(later, id) : []), [later, id]);
  if (!me || !r.bid) return <Card><Empty title={me ? '감정가를 입력하세요' : '내 호수를 먼저 고르세요'} sub="낙찰가에 따라 얼마나 달라지는지 보여 줍니다"><Btn v="pri" href={`/recover/${c.id}${me ? '/input' : ''}`}>{me ? '입력하기' : '고르기'}</Btn></Empty></Card>;
  const a = c.auction, top = best(pts), ymax = Math.max(3e7, Math.ceil(me.deposit / 3e7) * 3e7);
  const marks = [a.round, ...[1, 2, 3, 4, 5].filter((k) => k !== a.round)].map((k) => [minPrice({ ...a, manualMinPrice: k === a.round ? a.manualMinPrice : undefined }, k), `${k}회차`] as [number, string]);
  return (
    <>
      <div className="wide col">
        <div className="col"><Card>
          <p><Badge tone="me">{unitName(me.tenant.unit)}</Badge> 총변제</p><div style={{ margin: '6px 0 14px' }}><Money v={me.total} size="xl" /></div>
          <Chart label={`낙찰가에 따른 총변제 곡선. 가장 많을 때 ${won(top.max)}`} main={pts.map((p) => [p.bid, p.total])} sub={pts.map((p) => [p.bid, p.auction])} xmax={a.appraisal} ymax={ymax} xf={(v) => (v >= 1e8 ? `${(v / 1e8).toFixed(1)}억` : v ? `${num(v / 1e4)}만` : '0원')} yf={tick} marks={marks} dot={[r.bid, me.total]} />
          <div className="s" style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 8 }}><span><b style={{ color: 'var(--pri)' }}>━</b> 총변제</span><span><b style={{ color: '#7d9188' }}>╍</b> 경매배당만</span></div>
        </Card></div>
        <div className="col"><BidCard /><Card><KV rows={[['경매배당', won(me.auction)], ['LH 차익', won(me.lh)], ['못 받는 돈', won(me.unpaid)], ['가장 많이 받을 때', won(top.max), top.max > 0 ? top.from === top.to ? `낙찰가 ${won(top.from)}` : `낙찰가 ${won(top.from)}부터 ${won(top.to)} 사이` : undefined]]} /></Card></div>
      </div>
      <Card title="낙찰가가 다르면"><Cases c={c} id={me.tenant.id} /></Card>
      <div className="acts"><Btn v="line" onClick={() => print()}>인쇄</Btn></div>
      <Legal />
    </>
  );
}
