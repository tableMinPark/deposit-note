'use client';
import { useParams } from 'next/navigation';
import { smallText } from '@/components/listing-sim';
import { AdSlot, Badge, Btn, Card, Empty, KV, Legal, Loading, Row } from '@/components/ui';
import { STAGES } from '@/lib/data/checklists';
import { breakEvenDeposit, listingRecovery, safeBid } from '@/lib/engine';
import { won } from '@/lib/format';
import { useStatus, useStore } from '@/lib/store';

type Item = { t: string; s?: string; level: 'bad' | 'check' | 'ok' };
export default function Report() {
  const { id } = useParams<{ id: string }>(), ready = useStatus((s) => s.ready), l = useStore((s) => s.listings.find((x) => x.id === id));
  if (!ready) return <main className="content page"><Loading /></main>;
  if (!l) return <main className="content page"><Card><Empty title="저장된 집을 찾지 못했습니다"><Btn v="pri" href="/prevent">후보 집으로</Btn></Empty></Card></main>;
  const bid = (l.marketPrice * l.ratePct) / 100, got = listingRecovery(l, bid), safe = safeBid(l), small = smallText(l), ahead = l.mortgageAmount + l.seniorDeposits, be = breakEvenDeposit(l, bid);
  const items: Item[] = [
    got >= l.deposit ? { t: `시세의 ${l.ratePct}%에 낙찰돼도 전액 회수`, s: `시세의 ${Math.ceil((safe! / l.marketPrice) * 100)}%까지는 보증금을 모두 돌려받는 계산입니다`, level: 'ok' } : { t: `시세의 ${l.ratePct}%에 낙찰되면 ${won(l.deposit - got)} 부족`, s: safe === null ? '시세대로 팔려도 보증금을 모두 돌려받지 못하는 계산입니다' : `전액 회수하려면 시세의 ${Math.ceil((safe / l.marketPrice) * 100)}% 이상에 낙찰돼야 합니다`, level: 'bad' },
    { t: `앞선 빚이 시세의 ${l.marketPrice ? Math.round((ahead / l.marketPrice) * 100) : 0}%`, s: `근저당 ${won(l.mortgageAmount)}, 먼저 들어온 보증금 ${won(l.seniorDeposits)}`, level: ahead + l.deposit > l.marketPrice ? 'bad' : ahead ? 'check' : 'ok' },
    small.ok ? { t: '최우선변제 대상', s: small.text, level: 'ok' } : { t: '최우선변제', s: small.text, level: 'check' },
    ...STAGES[1].items.map((c): Item => ({ t: c.t, s: c.s, level: l.checks[c.id] ? 'ok' : 'check' })),
  ];
  const row = (x: Item) => <Row key={x.t} title={x.t} sub={x.s} end={<Badge tone={x.level === 'ok' ? 'ok' : x.level === 'bad' ? 'bad' : ''}>{{ ok: '확인됨', bad: '위험', check: '확인 필요' }[x.level]}</Badge>} />;
  const todo = items.filter((x) => x.level !== 'ok').sort((a, b) => a.level.localeCompare(b.level)), done = items.filter((x) => x.level === 'ok');
  return (
    <main className="content page">
      <div className="hd" style={{ margin: 0 }}><h1 className="t1">{l.title || '이름 없는 집'}</h1><Btn v="line" size="sm" onClick={() => print()}>인쇄</Btn></div>
      <Card title="계산 요약"><KV rows={[['내 보증금', won(l.deposit)], ['예상 시세', won(l.marketPrice)], [`시세의 ${l.ratePct}%에 낙찰되면`, won(got), '돌려받는 금액'], ['전액 회수되는 보증금', `${won(be)} 이하`]]} /></Card>
      {todo.length > 0 && <Card title="계약 전에 풀어야 할 것">{todo.map(row)}</Card>}
      {done.length > 0 && <Card title="확인한 것">{done.map(row)}</Card>}
      <div className="acts no-print"><Btn v="line" href={`/prevent/checklist/contract?home=${l.id}`}>체크리스트 이어서 하기</Btn><Btn v="line" href="/prevent/landlord">집주인 확인</Btn><Btn v="text" href={`/prevent/simulate?id=${l.id}`}>입력 고치기</Btn></div>
      <Legal /><AdSlot />
    </main>
  );
}
