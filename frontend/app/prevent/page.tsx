'use client';
import Link from 'next/link';
import { AdSlot, Badge, Btn, Card, Empty, Icon, Legal, Loading, Money, Row } from '@/components/ui';
import { OUTSIDE } from '@/lib/data/checklists';
import { breakEvenDeposit, listingRecovery, safeBid } from '@/lib/engine';
import { man, won } from '@/lib/format';
import { useStatus, useStore } from '@/lib/store';

export default function Prevent() {
  const ready = useStatus((s) => s.ready), list = useStore((s) => s.listings);
  const rows = list.map((l) => { const bid = (l.marketPrice * l.ratePct) / 100, got = listingRecovery(l, bid), safe = safeBid(l); return { l, bid, got, ok: l.deposit > 0 && got >= l.deposit, safe, be: breakEvenDeposit(l, bid) }; });
  return (
    <main className="content page">
      <div className="hd" style={{ margin: 0 }}><h1 className="t1">후보 집</h1><Btn v="pri" size="sm" icon="plus" href="/prevent/simulate">집 추가</Btn></div>
      {!ready ? <Loading /> : !rows.length ? <Card><Empty title="비교할 집을 추가하세요" sub="시세와 앞선 빚을 넣으면 경매로 넘어갔을 때 돌려받을 금액이 나옵니다" /></Card> : <>
        <p className="s">집마다 정한 낙찰가율로 팔렸을 때 돌려받는 돈입니다.</p>
        <div className="col">{rows.map(({ l, got, ok }) => <Link key={l.id} className="card row" href={`/prevent/simulate?id=${l.id}`} style={{ padding: 20 }}>
          <div><p className="t3">{l.title || '이름 없는 집'} <Badge tone={ok ? 'ok' : 'bad'}>{ok ? '전액 회수' : `${won(l.deposit - got)} 부족`}</Badge></p><p className="s">시세 {won(l.marketPrice)}, 앞선 빚 {won(l.mortgageAmount + l.seniorDeposits)}, 낙찰가율 {l.ratePct}%</p><div className="rate"><i style={{ width: `${l.deposit ? (got / l.deposit) * 100 : 0}%`, background: ok ? 'var(--pri)' : 'var(--bad)' }} /></div></div>
          <span className="end"><Money v={got} /><p className="s">보증금 {won(l.deposit)}</p></span><Icon n="go" />
        </Link>)}</div>
        {rows.length > 1 && <Card title="나란히 비교"><div style={{ overflowX: 'auto' }}><table className="cmp" style={{ minWidth: 76 + rows.length * 70 }}><thead><tr><th />{rows.map((r) => <th key={r.l.id}>{r.l.title || '이름 없음'}</th>)}</tr></thead><tbody>
          {([['시세', (r) => man(r.l.marketPrice)], ['앞선 빚', (r) => man(r.l.mortgageAmount + r.l.seniorDeposits)], ['내 보증금', (r) => man(r.l.deposit)], ['낙찰가율', (r) => `${r.l.ratePct}%`], ['돌려받는 돈', (r) => <b>{man(r.got)}</b>], ['전액 회수되는 낙찰가율', (r) => (r.safe === null ? '없음' : `${Math.ceil((r.safe / r.l.marketPrice) * 100)}% 이상`)], ['전액 회수되는 보증금', (r) => `${man(r.be)} 이하`]] as [string, (r: (typeof rows)[number]) => React.ReactNode][]).map(([k, f]) => <tr key={k}><td>{k}</td>{rows.map((r) => <td key={r.l.id}>{f(r)}</td>)}</tr>)}
        </tbody></table></div><p className="s" style={{ paddingTop: 10 }}>금액 단위: 만 원</p></Card>}
      </>}
      <Card title="확인할 것"><Row title="단계별 체크리스트" sub="집 구하기 전부터 만기까지" href="/prevent/checklist/before" />{OUTSIDE.map(([t, s, u]) => <Row key={t} title={t} sub={s} href={u} />)}</Card>
      <Legal /><AdSlot />
    </main>
  );
}
