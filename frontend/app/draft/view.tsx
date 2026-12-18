'use client';
import { useState } from 'react';
import { CourtView, DealsView, LandlordView, LedgerView } from '@/components/views/lookup';
import { AuthCard, AutoCard, ClashSheet, DocsCard, HistoryCard, MembersCard, NotesView } from '@/components/views/team';
import { Badge, Btn, Card, Field, Notice, Row, Seg, Select, toast } from '@/components/ui';
import { FAIL, HOUSE_KINDS, type Deal, type Doc, type NotePrefs } from '@/lib/remote/types';

/* 값은 모두 만든 예시다 */
const at = '2026-12-18T09:10:00', say = () => toast('시안이라 저장되지 않습니다');
const deals: Deal[] = [[28, 182], [30.5, 190], [26.2, 175], [31, 201], [24, 160], [29.4, 188]].map(([p, area], i) => ({ date: `2026-${String(11 - i).padStart(2, '0')}-12`, dong: '망원동', area, price: p * 1e8, built: 1994 + i }));
const TABS = [['deals', '시세'], ['ledger', '건축물대장'], ['owner', '집주인'], ['court', '법원 조회'], ['auth', '로그인'], ['account', '내 계정'], ['team', '함께 고치기'], ['clash', '겹침'], ['notes', '알림'], ['docs', '문서'], ['fail', '안 될 때']] as const;
const lines = [['appraisal', '감정가', '20억 원', '19억 원'], ['round', '회차', '2회차', '3회차'], ['d', '매각기일', '없음', '2027.01.12']].map(([key, label, now, next]) => ({ key, label, now, next, apply: <T,>(x: T) => x }));
export function Draft() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('deals'), [picked, setPicked] = useState(lines.map((l) => l.key)), [prefs, setPrefs] = useState<NotePrefs>({ edit: true, date: true, soon: true, paper: false }), [push, setPush] = useState(false), [auto, setAuto] = useState(true), [clash, setClash] = useState(false), [deal, setDeal] = useState<'sale' | 'rent'>('sale');
  const docs: Doc[] = [['계약서', '임대차계약서.pdf', 1.2], ['등기부', '건물 등기부.pdf', 0.8], ['법원 서류', '배당요구 신청서 접수증.jpg', 2.4]].map(([kind, name, m], i) => ({ id: `${i}`, kind: kind as string, name: name as string, size: (m as number) * 1048576, type: '', at }));
  return (
    <main className="content page">
      <div><h1 className="t1">남은 페이즈 시안</h1><p className="s">개발할 때만 보이는 화면입니다. 값은 모두 만든 예시입니다.</p></div>
      <nav className="pills" aria-label="시안 목록">{TABS.map(([k, t]) => <button type="button" key={k} aria-current={k === tab ? 'page' : undefined} onClick={() => setTab(k)}>{t}</button>)}</nav>
      {tab === 'deals' && <Card title="시세 찾아보기"><div className="col"><div className="form"><Field label="지역" value="서울 마포구 망원동" onChange={say} /><Select label="집 종류" value="SH" options={HOUSE_KINDS} onChange={say} /></div><div><Seg label="거래" value={deal} options={[['sale', '매매'], ['rent', '전세']] as const} onChange={setDeal} /></div><DealsView deals={deals} at={at} rent={deal === 'rent'} onUse={say} /></div></Card>}
      {tab === 'ledger' && <Card title="건축물대장"><LedgerView at={at} onUse={say} x={{ id: '1', address: '서울특별시 마포구 망원동 000-0', use: '단독주택', detail: '다가구주택(9가구)', families: 9, units: 0, floors: 4, basement: 1, area: 412.6, approvedAt: '2003-05-20' }} /></Card>}
      {tab === 'owner' && <><Card title="집주인 이름으로 찾기"><div className="form"><Field label="등기부에 적힌 소유자 이름" value="홍길동" hint="찾아본 이름은 저장하지 않습니다" onChange={say} /><div style={{ alignSelf: 'center' }}><Btn v="pri" onClick={say}>찾아보기</Btn></div></div></Card><LandlordView name="홍길동" at={at} list={[{ name: '홍길동', age: '50대', address: '경기도 ○○시', debt: 1240000000, baseDate: '2026-11-30' }]} /><LandlordView name="홍길동" at={at} list={[]} /></>}
      {tab === 'court' && <Card title="법원 정보 가져오기" act={<Badge>3시간마다</Badge>}><CourtView d={{ events: [], parties: [{ kind: '임차인', count: 20 }, { kind: '근저당권자', count: 1 }], at }} lines={lines} picked={picked} onPick={setPicked}><Btn v="pri" block disabled={!picked.length} onClick={say}>{picked.length}개 항목 넣기</Btn></CourtView></Card>}
      {tab === 'auth' && <><Notice>계정이 없어도 계산과 기록은 그대로 쓸 수 있습니다. 함께 고치기, 알림, 문서 보관에만 필요합니다.</Notice><AuthCard login={{ google: true, kakao: true, test: false }} onGo={say} /></>}
      {tab === 'account' && <><Card title="이 기기의 사건"><Row title="우리 건물 경매" sub="이 기기에만 있음" end={<Btn size="sm" v="pri" onClick={say}>서버에 올리기</Btn>} /></Card><Card title="로그인한 기기"><Row title="이 기기" sub="12월 18일 오전 9:10" /><Row title="다른 기기" sub="12월 11일 오후 8:02" end={<Btn size="sm" onClick={say}>로그아웃</Btn>} /></Card><Card title="계정"><Row title="비밀번호 바꾸기" onClick={say} /><Row title="계정 지우기" sub="서버의 사건과 문서가 사라집니다. 이 기기의 기록은 남습니다" end={<Btn size="sm" v="bad" onClick={say}>지우기</Btn>} /></Card></>}
      {tab === 'team' && <div className="wide col"><div className="col"><MembersCard owner members={[{ id: '1', unit: '302', role: 'owner', me: true }, { id: '2', unit: '201', role: 'edit', me: false }, { id: '3', role: 'view', me: false }]} invites={[{ id: 'i', role: 'edit', expiresAt: '2026-12-25T00:00:00Z', used: 2 }]} onInvite={say} onRevoke={say} onRole={say} onRemove={say} onLeave={say} /><AutoCard s={{ native: true, on: auto, confirmed: 2, at, waiting: false }} onToggle={setAuto} /><AutoCard s={{ native: false, on: false, confirmed: 1, at, waiting: true }} onToggle={say} /></div><HistoryCard canEdit list={[{ id: 2, rev: 3, by: '302호', at, lines: ['감정가: 20억 원 → 19억 원', '현재 회차: 2회차 → 3회차'], canRestore: false }, { id: 1, rev: 2, by: '201호', at: '2026-12-17T20:30:00', lines: ['203호 보증금: 1억 1,000만 원 → 1억 2,000만 원'], canRestore: true }]} onRestore={say} /></div>}
      {tab === 'clash' && <Card title="두 사람이 같은 곳을 고쳤을 때"><Btn v="pri" onClick={() => setClash(true)}>겹침 창 열기</Btn></Card>}
      {clash && <ClashSheet onClose={() => setClash(false)} onDone={() => { setClash(false); say(); }} list={[{ key: 'a', label: '감정가', mine: '19억 원', theirs: '19억 5,000만 원' }, { key: 'b', label: '203호 전입신고일', mine: '2019.11.22', theirs: '2019.11.20' }]} />}
      {tab === 'notes' && <NotesView prefs={prefs} onPrefs={setPrefs} push={push ? 'on' : 'off'} onPush={setPush} onRead={say} list={[{ id: 2, kind: 'date', text: '우리 건물 경매의 매각기일이 바뀌었습니다', at, read: false }, { id: 1, kind: 'edit', text: '우리 건물 경매의 내용을 다른 사람이 고쳤습니다', at: '2026-12-17T20:30:00', read: true }]} />}
      {tab === 'docs' && <DocsCard list={docs} onAdd={say} onOpen={say} onRemove={say} />}
      {tab === 'fail' && <>{(['nokey', 'busy', 'limit', 'changed', 'auth', 'conflict', 'offline'] as const).map((k) => <Notice key={k} tone={k === 'nokey' ? '' : 'bad'}>{FAIL[k]}</Notice>)}</>}
    </main>
  );
}
