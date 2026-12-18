'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Building, MyAmount, ResultTable, ShareBar } from '@/components/case';
import { Btn, Card, confirmThen, Empty, Legal, Loading, Notice, toast } from '@/components/ui';
import { bidPrice, settle } from '@/lib/engine';
import { unitName } from '@/lib/explain';
import { won } from '@/lib/format';
import { comparePlan, decodePlan, planToCase, updateCase, type SharedPlan } from '@/lib/share';
import { addCase, patchCase, useStatus, useStore } from '@/lib/store';

const SAYS = { new: '', same: '이미 저장한 버전입니다.', newer: '저장해 둔 것보다 새 버전입니다.', older: '저장해 둔 것보다 오래된 버전이라 바꿀 수 없습니다. 받은 링크 중 가장 최근 것을 여세요.', conflict: '저장해 둔 것과 버전 번호는 같지만 다른 때에 공유된 링크입니다.' };
export default function Share() {
  const [plan, setPlan] = useState<SharedPlan | null | undefined>(undefined), [pick, setPick] = useState<string>(), ready = useStatus((s) => s.ready), go = useRouter();
  const saved = useStore((s) => s.cases.find((c) => c.planId === plan?.planId));
  useEffect(() => { const read = () => { setPlan(decodePlan(location.hash)); setPick(undefined); }; read(); addEventListener('hashchange', read); return () => removeEventListener('hashchange', read); }, []);
  const r = useMemo(() => plan && settle(plan.common, bidPrice(plan.common.auction)), [plan]);
  if (plan === undefined || !ready) return <main className="content page nobar"><Loading /></main>;
  if (!plan || !r) return <main className="content page nobar"><Card><Empty title="링크가 잘렸을 수 있습니다" sub="보낸 사람에게 링크를 다시 받아 주세요"><Btn v="pri" href="/">홈으로</Btn></Empty></Card></main>;
  const state = comparePlan(plan, saved), me = r.tenants.find((t) => t.tenant.id === pick), at = new Date(plan.sharedAt);
  const update = () => confirmThen({ title: `버전 ${plan.revision}로 바꿀까요?`, body: '건물 공통 정보(조건, 임차인, 일정)가 링크 내용으로 바뀝니다. 직접 고친 공통 정보는 사라지고, 내 호수와 대출 조건, 할 일은 그대로 남습니다.', ok: '바꾸기', run: () => { patchCase(saved!.id, (c) => updateCase(c, plan)); go.push(`/recover/${saved!.id}`); toast('새 버전으로 바꿨습니다'); } });
  return (
    <main className="content page nobar">
      <div><h1 className="t1">{plan.common.title || '공유받은 플랜'}</h1><p className="s">{at.toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })}에 공유됨, 버전 {plan.revision}, 읽기 전용</p></div>
      {saved && <Notice tone={state === 'older' ? 'bad' : ''} act={<Btn size="sm" href={`/recover/${saved.id}`}>내 사건</Btn>}>{SAYS[state]}</Notice>}
      <Card hero><div className="in">{me ? <MyAmount t={me} title="돌려받을 예상 금액" /> : <p className="t2" style={{ marginBottom: 18 }}>사는 집 창문을 누르면 그 집 결과가 나옵니다.</p>}</div><Building list={r.tenants} me={pick} onPick={setPick} /></Card>
      <div className="acts">{!saved ? <Btn v="pri" size="lg" disabled={!me} onClick={() => { const id = addCase(planToCase(plan, me!.tenant.unit)); go.push(`/recover/${id}`); toast('내 플랜으로 저장했습니다'); }}>{me ? `${unitName(me.tenant.unit)}로 내 플랜에 저장` : '집을 고르면 저장할 수 있습니다'}</Btn> : (state === 'newer' || state === 'conflict') && <Btn v="pri" size="lg" onClick={update}>버전 {plan.revision}로 바꾸기</Btn>}</div>
      {me && <><Card title={`낙찰가 ${won(r.bid)}의 쓰임`}><ShareBar r={r} me={me} /></Card><Card title="전체 배당표"><ResultTable r={r} me={pick} /></Card></>}
      <p className="s">이 링크에는 이름이 없고 호수만 있습니다. 링크를 가진 사람은 모든 세대의 보증금과 날짜를 볼 수 있으니 건물 사람들끼리만 나눠 주세요.</p>
      <Legal />
    </main>
  );
}
