'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Building, Cases, MyAmount, openTodos, useCase } from '@/components/case';
import { BidCard, CondCard, LhCard, LoanForm, MyUnitCard, RightsCard, TenantsCard } from '@/components/case-form';
import { Btn, Card, Empty, KV, Legal, Notice, Sheet, Steps, toast } from '@/components/ui';
import { subrogate } from '@/lib/engine';
import { won } from '@/lib/format';
import { encodePlan } from '@/lib/share';

const STEPS = ['사건 조건', '임차인', '내 호수', 'LH 매입', '대출 조건'];
export default function Plan() { const step = useSearchParams().get('step'); return step === null ? <Result /> : <Wizard k={Math.min(4, Math.max(0, parseInt(step, 10) || 0))} />; }

function Wizard({ k }: { k: number }) {
  const { c } = useCase(), go = useRouter(), base = `/recover/${c.id}/plan`, move = (i: number) => go.push(i > 4 ? base : `${base}?step=${i}`);
  useEffect(() => { scrollTo(0, 0); }, [k]);
  return (
    <>
      <main className="content page">
        <div><p className="s">{c.title} {k + 1} / 5</p><h1 className="t1">{STEPS[k]}</h1></div>
        <Steps names={STEPS} at={k} go={move} />
        {k === 0 && <><CondCard /><RightsCard /><BidCard /></>}{k === 1 && <TenantsCard />}{k === 2 && <MyUnitCard />}{k === 3 && <LhCard />}
        {k === 4 && <><Card title="대출 조건"><LoanForm /></Card><Notice>대출이 없으면 건너뛰어도 됩니다.</Notice></>}
      </main>
      <div className="dock page">{k ? <Btn size="lg" onClick={() => move(k - 1)}>이전</Btn> : <Btn size="lg" href="/recover">목록</Btn>}<Btn v="pri" size="lg" onClick={() => move(k + 1)}>{k === 4 ? '결과 보기' : '다음'}</Btn></div>
    </>
  );
}

function Result() {
  const { c, r, me } = useCase(), [share, setShare] = useState(false), base = `/recover/${c.id}`;
  const step = !r.bid ? 0 : !c.tenants.length ? 1 : !me ? 2 : -1;
  if (step >= 0 || !me) return <Card><Empty title={`${STEPS[Math.max(0, step)]} 단계가 남았습니다`} sub="마저 입력하면 한 장으로 정리됩니다"><Btn v="pri" href={`${base}/plan?step=${step}`}>이어서 입력하기</Btn></Empty></Card>;
  const s = subrogate(me.deposit, me.total, c.subrogation), todos = openTodos(c).slice(0, 3);
  return (
    <>
      <Card hero><div className="in"><MyAmount t={me} title="보증금 반환 플랜" /></div><Building list={r.tenants} me={c.myTenantId} /></Card>
      <div className="acts no-print"><Btn v="pri" icon="share" onClick={() => setShare(true)}>건물 사람들에게 공유</Btn><Btn v="line" onClick={() => print()}>한 장으로 인쇄</Btn><Btn v="text" href={`${base}/plan?step=0`}>입력 고치기</Btn></div>
      <div className="two col">
        <Card title="낙찰가가 다르면"><Cases c={c} id={me.tenant.id} /></Card>
        <Card title="대출과 다음 할 일"><KV rows={[['대출 정리 후 남는 돈', won(s.left)], ['25% 감면 때 부족한 돈', won(s.cut25.short)], ['35% 감면 때 부족한 돈', won(s.cut35.short)], ...todos.map((t, i) => [i ? '' : '다음 할 일', t.title] as [string, string])]} /></Card>
      </div>
      <Legal />
      {share && <ShareSheet onClose={() => setShare(false)} />}
    </>
  );
}

/** 공유 전에 무엇이 보이는지 알리고 나서 링크를 만든다 (B-17) */
function ShareSheet({ onClose }: { onClose: () => void }) {
  const { c, set } = useCase(), [link, setLink] = useState('');
  const make = () => {
    const next = { ...c, revision: c.revision + 1, sharedAt: new Date().toISOString() };
    set({ revision: next.revision, sharedAt: next.sharedAt });
    setLink(`${location.origin}/share#p=${encodePlan(next)}`);
  };
  const copy = async (t: string, done: string) => { try { await navigator.clipboard.writeText(t); toast(done); } catch { toast('복사하지 못했습니다. 링크를 길게 눌러 복사하세요'); } };
  if (!link) return <Sheet title="링크를 만들까요?" onClose={onClose} acts={<><Btn v="pri" block onClick={make}>링크 만들기</Btn><Btn v="text" block onClick={onClose}>취소</Btn></>}><p><b>링크를 받은 사람은 모든 임차인 정보를 볼 수 있습니다.</b> 세대별 호수, 보증금, 전입일, 확정일자와 사건 이름, 일정이 들어갑니다.</p><p className="s">내 호수, 대출 조건, 할 일은 들어가지 않습니다. 서버에 저장하지 않으므로 한번 보낸 링크는 거둬들일 수 없습니다.</p></Sheet>;
  return <Sheet title={`버전 ${c.revision} 링크`} onClose={onClose} acts={<><Btn v="pri" block onClick={() => copy(`[${c.title}] 세대별 예상 배당 결과예요. 링크를 열고 사는 집을 누르면 내 금액이 나와요. 건물 사람들끼리만 봐 주세요.\n${link}`, '안내 문구와 링크를 복사했습니다')}>카톡·문자용 문구와 함께 복사</Btn><Btn v="line" block onClick={() => copy(link, '링크를 복사했습니다')}>링크만 복사</Btn><Btn v="text" block onClick={onClose}>닫기</Btn></>}><p className="s">내용을 고친 뒤 다시 공유하면 버전이 올라가고, 받은 사람은 새 버전으로 바꿀 수 있습니다.</p><p className="s" style={{ maxHeight: 92, overflow: 'auto', wordBreak: 'break-all', userSelect: 'all', background: 'var(--bg)', borderRadius: 12, padding: 12 }}>{link}</p></Sheet>;
}
