'use client';
import { useState } from 'react';
import { applyCourt, diffCourt, type DiffLine } from '@/lib/remote/court';
import { readCourtText } from '@/lib/remote/court-text';
import { call, why } from '@/lib/remote/client';
import { HOUSE_KINDS, type CourtData, type DealResult, type HouseKind, type Ledger, type RegionCode } from '@/lib/remote/types';
import { commonOf } from '@/lib/share';
import type { CaseState } from '@/lib/types';
import { useFeatures } from './use-features';
import { CourtView, DealsView, LedgerView } from './views/lookup';
import { Btn, Field, Notice, Row, Seg, Select, Sheet, TextArea, toast } from './ui';

function useAsk<T>() {
  const [s, setS] = useState<{ busy?: boolean; err?: string; v?: T }>({});
  return { ...s, clear: () => setS({}), run: async (f: () => Promise<T>) => { setS({ busy: true }); try { const v = await f(); setS({ v }); return v; } catch (e) { setS({ err: why(e) }); } } };
}
/** 동 이름으로 법정동을 고른다 */
function RegionPick({ value, onChange }: { value?: RegionCode; onChange: (r?: RegionCode) => void }) {
  const [q, setQ] = useState(''), ask = useAsk<RegionCode[]>();
  if (value) return <Row title={value.name} sub="찾을 지역" end={<Btn size="sm" onClick={() => onChange(undefined)}>바꾸기</Btn>} />;
  return (
    <form className="col" onSubmit={(e) => { e.preventDefault(); if (q.trim().length > 1) void ask.run(() => call(`region?q=${encodeURIComponent(q.trim())}`)); }}>
      <Field label="동 이름" value={q} placeholder="예: 마포구 망원동" onChange={setQ} />
      <button className="btn full" disabled={ask.busy || q.trim().length < 2}>{ask.busy && <span className="spin" />}지역 찾기</button>
      {ask.err && <Notice tone="bad">{ask.err}</Notice>}
      {ask.v && (ask.v.length ? <div>{ask.v.slice(0, 12).map((r) => <Row key={r.code} title={r.name} onClick={() => onChange(r)} />)}</div> : <p className="s">찾는 동이 없습니다. 시·군·구까지 함께 적어 보세요.</p>)}
    </form>
  );
}
export function DealsSheet({ onClose, onUse }: { onClose: () => void; onUse: (v: number) => void }) {
  const [reg, setReg] = useState<RegionCode>(), [kind, setKind] = useState<HouseKind>('SH'), [rent, setRent] = useState<'0' | '1'>('0'), [months, setMonths] = useState(12), ask = useAsk<DealResult>();
  const go = () => ask.run(() => call(`deals?code=${reg!.code}&dong=${encodeURIComponent(reg!.name.split(' ').slice(3).join(' ') || reg!.name.split(' ').at(-1)!)}&kind=${kind}&rent=${rent}&months=${months}`));
  return (
    <Sheet title="시세 찾아보기" onClose={onClose}>
      <RegionPick value={reg} onChange={(r) => { setReg(r); ask.clear(); }} />
      {reg && <><div><Seg label="거래" value={rent} options={[['0', '매매'], ['1', '전세']] as const} onChange={(v) => { setRent(v); ask.clear(); }} /></div>
        <Select label="집 종류" value={kind} options={HOUSE_KINDS} onChange={(v) => { setKind(v); ask.clear(); }} /><Select label="기간" value={months} options={[[6, '최근 6개월'], [12, '최근 1년'], [24, '최근 2년']] as const} onChange={(v) => { setMonths(v); ask.clear(); }} />
        {kind === 'SH' && rent === '0' && <p className="s">다가구 매매가는 건물 전체 값이고, 단독주택과 섞여 있습니다. 면적을 넣어 비슷한 건물만 보세요.</p>}
        {!ask.v && <Btn v="pri" block busy={ask.busy} onClick={go}>거래 불러오기</Btn>}</>}
      {ask.err && <Notice tone="bad">{ask.err}</Notice>}
      {ask.v && <DealsView {...ask.v} rent={rent === '1'} onUse={(v) => { onUse(v); onClose(); toast('예상 시세에 넣었습니다'); }} />}
    </Sheet>
  );
}
export function LedgerSheet({ onClose }: { onClose: () => void }) {
  const [reg, setReg] = useState<RegionCode>(), [lot, setLot] = useState(''), [i, setI] = useState(0), ask = useAsk<{ list: Ledger[]; at: string }>(), v = ask.v;
  return (
    <Sheet title="건축물대장" onClose={onClose}>
      <RegionPick value={reg} onChange={(r) => { setReg(r); ask.clear(); }} />
      {reg && !v && <><Field label="번지" value={lot} placeholder="예: 123-4" hint="도로명이 아닌 지번. 산이면 앞에 산을 붙이세요" onChange={setLot} /><Btn v="pri" block busy={ask.busy} disabled={!lot.trim()} onClick={() => { setI(0); void ask.run(() => call(`ledger?code=${reg.code}&lot=${encodeURIComponent(lot)}`)); }}>대장 찾기</Btn></>}
      {ask.err && <Notice tone="bad">{ask.err}</Notice>}
      {v && !v.list.length && <><Notice>이 번지로 등록된 건물을 찾지 못했습니다. 번지를 확인하세요.</Notice><Btn block onClick={ask.clear}>다시 찾기</Btn></>}
      {v && v.list.length > 1 && <Select label="건물" value={i} options={v.list.map((x, k) => [k, `${k + 1}. ${x.name ?? x.address}`] as const)} onChange={setI} />}
      {v?.list[i] && <LedgerView x={v.list[i]} at={v.at} />}
    </Sheet>
  );
}
export function CourtSheet({ c, onClose, onApply }: { c: CaseState; onClose: () => void; onApply: (p: Partial<CaseState>) => void }) {
  const auto = useFeatures()?.court, [chosen, setHow] = useState<'auto' | 'text'>(), how = auto ? chosen ?? 'auto' : 'text', [text, setText] = useState(''), [got, setGot] = useState<{ d: CourtData; lines: DiffLine[] }>(), [picked, setPicked] = useState<string[]>([]), ask = useAsk<CourtData>();
  const show = (d: CourtData) => { const lines = diffCourt(c, d); setGot({ d, lines }); setPicked(lines.map((l) => l.key)); };
  const put = () => { const { tenants: _t, ...x } = applyCourt({ ...commonOf(c), tenants: c.tenants }, got!.lines, picked); onApply({ auction: x.auction, events: x.events }); onClose(); toast(`${picked.length}개 항목을 넣었습니다`); };
  return (
    <Sheet title="법원 정보 가져오기" onClose={onClose} acts={got ? <><Btn v="pri" block disabled={!picked.length} onClick={put}>{picked.length}개 항목 넣기</Btn><Btn v="text" block onClick={() => setGot(undefined)}>다시 가져오기</Btn></> : undefined}>
      {got ? <CourtView pasted={how === 'text'} {...got} picked={picked} onPick={setPicked} /> : <>
        {auto && <div><Seg label="가져오는 방법" value={how} options={[['auto', '사건번호로'], ['text', '붙여넣기']] as const} onChange={(v) => { setHow(v); ask.clear(); }} /></div>}
        {how === 'auto' ? <><Row title={c.courtCaseNo || '사건번호를 먼저 입력하세요'} sub={c.court || '법원을 먼저 입력하세요'} /><Btn v="pri" block busy={ask.busy} disabled={!c.court || !c.courtCaseNo} onClick={async () => { const d = await ask.run(() => call('court', { court: c.court, caseNo: c.courtCaseNo })); if (d) show(d); }}>조회하기</Btn></>
          : <><p className="s">법원경매정보에서 사건을 찾아 사건내역과 기일내역 화면을 전체 선택해 복사한 뒤 붙여 넣으세요. 붙여 넣은 글은 이 기기에서만 읽고 저장하지 않습니다.</p><Btn href="https://www.courtauction.go.kr" block>법원경매정보 열기</Btn><TextArea label="복사한 내용" value={text} onChange={setText} /><Btn v="pri" block disabled={text.trim().length < 10} onClick={() => void ask.run(async () => { const d = readCourtText(text); show(d); return d; })}>내용 읽기</Btn></>}
        {ask.err && <Notice tone="bad">{ask.err}</Notice>}
      </>}
    </Sheet>
  );
}
