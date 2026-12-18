'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { UnitSheet } from '@/components/case-link';
import { Building, missing, MyAmount, openTodos, ShareBar, TodoCheck, useCase } from '@/components/case';
import { Timeline } from '@/components/timeline';
import { Btn, Card, Empty, Legal, Notice } from '@/components/ui';
import { explain, unitName } from '@/lib/explain';
import { won } from '@/lib/format';

export default function Overview() {
  const { c, r, me, set } = useCase(), base = `/recover/${c.id}`, gaps = missing(c), todos = openTodos(c), go = useRouter(), ask = useSearchParams().get('unit') === '1' && !me;
  if (!c.tenants.length) return <Card><Empty title="조건과 임차인을 입력하면 결과가 나옵니다" sub="다섯 단계로 나눠 묻습니다"><Btn v="pri" href={`${base}/plan?step=0`}>이어서 입력하기</Btn></Empty></Card>;
  return (
    <>
      <Card hero><div className="in">{me ? <MyAmount t={me} title="돌려받을 예상 금액" /> : <p className="t2" style={{ marginBottom: 18 }}>사는 집 창문을 누르면 그 집 결과가 나옵니다.</p>}</div><Building list={r.tenants} me={c.myTenantId} onPick={(myTenantId) => set({ myTenantId })} /></Card>
      {gaps.length > 0 && <Notice tone="bad" act={<Btn size="sm" href={`${base}/input`}>입력</Btn>}>{gaps[0]}{gaps.length > 1 && ` 그 밖에 ${gaps.length - 1}가지가 비어 있습니다.`}</Notice>}
      <div className="wide col">
        <div className="col">
          <Card title={`낙찰가 ${won(r.bid)}의 쓰임`} act={<Btn v="text" size="sm" href={`${base}/distribution`}>배당 결과</Btn>}><ShareBar r={r} me={me} /></Card>
          {me && <Card title={`${unitName(me.tenant.unit)} 금액이 이렇게 나온 이유`}><div className="col" style={{ gap: 10 }}>{explain(c, r, me.tenant.id).map((x) => <p key={x}>{x}</p>)}</div></Card>}
        </div>
        <div className="col">
          <Card title="다음 할 일" act={<Btn v="text" size="sm" href={`${base}/todo`}>전체</Btn>}>{todos.length ? todos.slice(0, 3).map((t) => <TodoCheck key={t.id} t={t} c={c} set={set} />) : <p className="s">남은 할 일이 없습니다.</p>}</Card>
          <Timeline />
        </div>
      </div>
      <Legal />
      {ask && <UnitSheet onClose={() => go.replace(base, { scroll: false })} />}
    </>
  );
}
