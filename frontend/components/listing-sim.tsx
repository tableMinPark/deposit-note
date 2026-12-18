'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { breakEvenDeposit, listingRecovery, listingResult, safeBid } from '@/lib/engine';
import { num, uid, won, tick } from '@/lib/format';
import { addCase, caseFromListing, removeListing, saveListing, useStatus, useStore } from '@/lib/store';
import type { Listing } from '@/lib/types';
import { RegionFields } from './case-form';
import { Chart } from './chart';
import { useFeatures } from './use-features';
import { DealsSheet, LedgerSheet } from './lookup';
import { AdSlot, Btn, Card, confirmThen, DateField, Empty, Field, KV, Legal, Loading, ManField, Money, Notice, Slider, toast } from './ui';

const blank = (): Listing => ({ id: uid(), title: '', property: { sido: '', city: '' }, marketPrice: 0, deposit: 0, mortgageAmount: 0, seniorDeposits: 0, ratePct: 75, checks: {}, updatedAt: '' });

/** 최우선변제 대상인지, 아니라면 얼마로 낮추면 되는지 (A-11) */
export function smallText(l: Listing): { ok: boolean; text: string } {
  const r = listingResult(l, l.marketPrice).rule;
  if (!r) return { ok: false, text: !l.mortgageDate ? '근저당 설정일을 입력하면 나옵니다' : '지역을 끝까지 고르면 나옵니다' };
  return l.deposit <= r.maxDeposit ? { ok: true, text: `${won(Math.min(r.priorityAmount, l.deposit))}까지 먼저 받는 대상` } : { ok: false, text: `보증금을 ${won(r.maxDeposit)} 이하로 낮추면 대상` };
}

/** 저장한 집은 고치는 대로 저장되고, 새 집은 '이 집 저장'을 눌러야 남는다 */
export function ListingSim() {
  const id = useSearchParams().get('id'), go = useRouter(), ready = useStatus((s) => s.ready), saved = useStore((s) => s.listings.find((x) => x.id === id)), [draft, setDraft] = useState(blank), gov = useFeatures()?.gov, [find, setFind] = useState<'deals' | 'ledger' | null>(null);
  const l = saved ?? draft, put = (p: Partial<Listing>) => (saved ? saveListing({ ...saved, ...p }) : setDraft({ ...draft, ...p }));
  const bid = Math.round((l.marketPrice * l.ratePct) / 100);
  const res = useMemo(() => ({ got: listingRecovery(l, bid), safe: l.deposit ? safeBid(l) : null, be: breakEvenDeposit(l, bid), pts: Array.from({ length: 71 }, (_, i) => [30 + i, listingRecovery(l, (l.marketPrice * (30 + i)) / 100)] as [number, number]) }), [l, bid]);
  if (id && !ready) return <main className="content page"><Loading /></main>;
  if (id && !saved) return <main className="content page"><Card><Empty title="저장된 집을 찾지 못했습니다"><Btn v="pri" href="/prevent">후보 집으로</Btn></Empty></Card></main>;
  const full = l.marketPrice > 0 && l.deposit > 0, small = smallText(l);
  const save = () => { saveListing(l); go.replace(`/prevent/simulate?id=${l.id}`); toast('후보 집에 저장했습니다'); };
  return (
    <main className="content page">
      <h1 className="t1">{saved?.title || '이 집이 경매로 넘어가면'}</h1>
      <div className="wide col">
        <div className="col"><Card>{full ? <>
          <p>시세의 {l.ratePct}%에 낙찰되면</p><div style={{ margin: '6px 0 4px' }}><Money v={res.got} size="xl" /></div><p className="s" style={{ marginBottom: 12 }}>보증금 {won(l.deposit)}의 {Math.floor((res.got / l.deposit) * 100)}%를 돌려받습니다</p>
          <KV rows={[['전액 돌려받으려면', res.safe === null ? '시세대로 팔려도 부족' : `시세의 ${Math.ceil((res.safe / l.marketPrice) * 100)}% 이상에 낙찰`], ['전액 회수되는 보증금', `${won(res.be)} 이하`, `시세의 ${l.ratePct}%에 낙찰될 때`], ['최우선변제', small.text]]} />
          <div style={{ marginTop: 18 }}><Chart label="낙찰가율에 따라 돌려받는 금액 곡선" main={res.pts} xmin={30} xmax={100} ymax={l.deposit} xf={(v) => `${Math.round(v)}%`} yf={tick} marks={[[l.ratePct, `시세의 ${l.ratePct}%`]]} dot={[l.ratePct, res.got]} /></div>
        </> : <Empty title="시세와 보증금을 입력하세요" sub="낙찰가율마다 얼마나 돌려받는지 나옵니다" />}</Card></div>
        <Card title="집 정보" act={gov && <Btn v="text" size="sm" onClick={() => setFind('ledger')}>건축물대장</Btn>}><div className="form" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
          <Field label="집 이름" value={l.title} placeholder="예: 망원동 다가구 2층" onChange={(title) => put({ title: title.slice(0, 40) })} />
          <ManField label="내 보증금" value={l.deposit} onChange={(deposit) => put({ deposit })} />
          <ManField label="예상 시세" value={l.marketPrice} hint="다가구는 건물 전체의 시세" onChange={(marketPrice) => put({ marketPrice })} />
          {gov && <Btn onClick={() => setFind('deals')}>실거래가로 시세 찾기</Btn>}
          <Slider label="예상 낙찰가율" min={30} max={100} value={l.ratePct} out={`${l.ratePct}%`} hint={bid ? `낙찰가 ${won(bid)}` : undefined} onChange={(ratePct) => put({ ratePct })} />
          <ManField label="근저당 채권최고액" value={l.mortgageAmount} hint="등기부 을구에 적힌 금액의 합" onChange={(mortgageAmount) => put({ mortgageAmount })} />
          <DateField label="가장 빠른 근저당 설정일" value={l.mortgageDate} onChange={(d) => put({ mortgageDate: d || undefined })} />
          <ManField label="먼저 들어온 임차인들의 보증금" value={l.seniorDeposits} hint="다가구라면 꼭 확인하세요" onChange={(seniorDeposits) => put({ seniorDeposits })} />
          <RegionFields p={l.property} onChange={(property) => put({ property })} />
        </div></Card>
      </div>
      {full && !l.mortgageAmount && !l.seniorDeposits && <Notice>앞선 빚을 0원으로 계산했습니다. 등기부와 확정일자 부여현황으로 확인하세요.</Notice>}
      <div className="acts">{saved ? <><Btn v="pri" href={`/prevent/report/${l.id}`}>계약 판단 리포트</Btn><Btn v="line" href={`/prevent/checklist/contract?home=${l.id}`}>이 집 체크리스트</Btn></> : <Btn v="pri" disabled={!full} onClick={save}>이 집 저장</Btn>}
        <Btn v="text" disabled={!full} onClick={() => confirmThen({ title: '피해 대응 사건으로 옮길까요?', body: '시세를 감정가로, 근저당과 내 보증금을 그대로 복사합니다. 다른 임차인은 옮긴 뒤 입력하세요. 후보 집은 그대로 남습니다.', ok: '사건 만들기', run: () => go.push(`/recover/${addCase(caseFromListing(l))}/plan?step=0`) })}>피해 대응 사건으로 옮기기</Btn>
        {saved && <Btn v="text" onClick={() => confirmThen({ title: '이 집을 지울까요?', body: '입력한 내용과 체크한 항목이 사라집니다.', ok: '지우기', bad: true, run: () => { go.push('/prevent'); removeListing(l.id); } })}>지우기</Btn>}</div>
      <Legal /><AdSlot />
      {find === 'deals' && <DealsSheet onClose={() => setFind(null)} onUse={(marketPrice) => put({ marketPrice })} />}
      {find === 'ledger' && <LedgerSheet onClose={() => setFind(null)} />}
    </main>
  );
}
