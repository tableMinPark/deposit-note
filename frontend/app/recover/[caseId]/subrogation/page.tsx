'use client';
import { useCase } from '@/components/case';
import { LoanForm } from '@/components/case-form';
import { Btn, Card, Empty, KV, Legal, Money, Notice } from '@/components/ui';
import { subrogate } from '@/lib/engine';
import { won } from '@/lib/format';

export default function Subrogation() {
  const { c, me } = useCase();
  if (!me) return <Card><Empty title="내 호수를 먼저 고르세요" sub="내가 돌려받을 금액으로 대출이 얼마나 정리되는지 계산합니다"><Btn v="pri" href={`/recover/${c.id}`}>고르기</Btn></Empty></Card>;
  const s = subrogate(me.deposit, me.total, c.subrogation);
  return (
    <>
      <div className="wide col">
        <div className="col">
          <Card title="대출을 정리하면"><KV rows={[['예상 총변제', won(me.total)], ['은행에 낼 돈', `− ${won(s.bank)}`, `대출금 ${won(s.loan)} 중`], ['보증사에 이미 갚은 돈', `− ${won(c.subrogation.earlyRepayment)}`]]} sum={['남는 돈', <Money key="m" v={s.left} size="lg" />]} /></Card>
          <div className="two col">{[s.cut25, s.cut35].map((x) => <Card key={x.rate}><p className="t3">{x.rate * 100}% 감면받으면</p><p className="s" style={{ marginBottom: 10 }}>갚을 돈 {won(x.due)}</p>{x.short ? <p><Money v={x.short} size="lg" /> <b style={{ color: 'var(--bad)' }}>부족</b></p> : <p className="money lg" style={{ color: 'var(--pri)' }}>모두 갚습니다</p>}</Card>)}</div>
        </div>
        <Card title="대출 조건"><LoanForm /><div style={{ marginTop: 14 }}><KV rows={[['보증사 약정금액', won(s.agreed)], ['월 납입금', won(s.monthly)], ['먼저 갚을 수 있는 최소 금액', won(s.prepay)]]} /></div></Card>
      </div>
      <Notice act={<Btn size="sm" href="https://www.khug.or.kr/jeonse/web/s01/s010002.jsp">안내</Btn>}>최소보장제 비교는 공식 산식을 확인한 뒤 열립니다.</Notice>
      <Legal />
    </>
  );
}
