'use client';
import { useState } from 'react';
import { CITIES, SIDO, splitQuestion } from '@/lib/data/regions';
import { minPrice } from '@/lib/engine';
import { baseDateOf, lookupRule, needsSplitAnswer, ruleFor, TIER_NAME } from '@/lib/engine/smallDeposit';
import { unitName } from '@/lib/explain';
import { date, josa, uid, won } from '@/lib/format';
import type { CaseState, Property, RegisteredRight, SubrogationInput, Tenant } from '@/lib/types';
import { Building, TenantTable, useCase } from './case';
import { CourtSheet } from './lookup';
import { RegistryImport } from './registry-import';
import { Badge, Btn, Card, Check, confirmThen, DateField, Empty, Field, ManField, Notice, NumField, Seg, Select, Sheet, Slider } from './ui';

/* ---------- 지역: 인천·남양주·시흥은 동까지 묻는다 (C-14) ---------- */
export function RegionFields({ p, onChange }: { p: Property; onChange: (p: Property) => void }) {
  const cities = CITIES[p.sido], q = splitQuestion(p.sido, p.city);
  return (
    <>
      <Select label="건물 위치" value={p.sido || undefined} options={SIDO.map((s) => [s, s] as const)} onChange={(sido) => onChange({ ...p, sido, city: '', inOvercrowded: undefined })} />
      {cities && <Select label="시·군·구" value={p.city || undefined} options={cities.map((s) => [s, s] as const)} onChange={(city) => onChange({ ...p, city, inOvercrowded: undefined })} />}
      {q && <div className="field"><span>{q.ask}</span><Seg label={q.ask} value={p.inOvercrowded === undefined ? undefined : p.inOvercrowded === q.yesInside ? 'y' : 'n'} options={[['y', '네'], ['n', '아니요']] as const} onChange={(v) => onChange({ ...p, inOvercrowded: (v === 'y') === q.yesInside })} /><small>이 답에 따라 최우선변제 기준이 달라집니다</small></div>}
    </>
  );
}

/* ---------- 법원 사건 ---------- */
export function CondCard() {
  const { c, set } = useCase(), a = c.auction, [find, setFind] = useState(false);
  const put = (p: Partial<CaseState['auction']>) => set((s) => ({ auction: { ...s.auction, ...p } }));
  return (
    <Card title="법원 사건" act={<Btn v="text" size="sm" onClick={() => setFind(true)}>법원 정보 가져오기</Btn>}><div className="form f3">
      <Field label="사건 이름" value={c.title} onChange={(title) => set({ title: title.slice(0, 60) })} />
      <Field label="법원" value={c.court} placeholder="예: 서울중앙지방법원" onChange={(court) => set({ court: court.slice(0, 60) })} />
      <Field label="사건번호" value={c.courtCaseNo} placeholder="예: 2025타경12345" onChange={(courtCaseNo) => set({ courtCaseNo: courtCaseNo.slice(0, 60) })} />
      <RegionFields p={c.property} onChange={(property) => set({ property })} />
      <DateField label="경매개시결정 등기일" value={a.commencementDate} onChange={(commencementDate) => put({ commencementDate })} />
      <NumField label="감정가" unit="원" value={a.appraisal} hint={a.appraisal ? won(a.appraisal) : undefined} onChange={(v) => put({ appraisal: Math.round(v) })} />
      <Select label="현재 회차" value={a.round} options={Array.from({ length: 10 }, (_, i) => [i + 1, `${i + 1}회차`] as const)} onChange={(round) => put({ round, manualMinPrice: undefined })} />
      <Select label="유찰되면 내려가는 비율" value={a.reductionRate} options={[[0.8, '20% (서울 등)'], [0.7, '30%']] as const} onChange={(reductionRate) => put({ reductionRate })} />
      <NumField label="이번 회차 최저가" unit="원" value={a.manualMinPrice ?? 0} placeholder={a.appraisal ? minPrice({ ...a, manualMinPrice: undefined }).toLocaleString('ko-KR') : ''} hint="공고와 다를 때만 입력하세요" onChange={(v) => put({ manualMinPrice: Math.round(v) || undefined })} />
    </div>{find && <CourtSheet c={c} onClose={() => setFind(false)} onApply={set} />}</Card>
  );
}

/* ---------- 근저당과 세금: 설정일로 최우선변제 기준이 정해진다 ---------- */
const KINDS = [['mortgage', '근저당'], ['jeonse', '전세권'], ['provisional', '담보가등기']] as const;
const TARGETS = [['both', '토지와 건물'], ['land', '토지만'], ['building', '건물만']] as const;
function RuleNotice() {
  const { c, set } = useCase(), rule = ruleFor(c), base = baseDateOf(c.rights), o = c.smallDepositOverride;
  const landFirst = c.property.buildingRegisteredAt && c.rights.some((r) => r.target !== 'building' && r.date && r.date < c.property.buildingRegisteredAt!);
  const noTable = !base || (!!c.property.sido && !needsSplitAnswer(c.property) && (c.property.sido !== '경기' || !!c.property.city) && !lookupRule(c.property, base));
  return (
    <div className="col" style={{ margin: '18px 0', gap: 12 }}>
      {rule?.source === 'table' ? <Notice>이 근저당에는 <b>보증금 {won(rule.maxDeposit)} 이하면 {won(rule.priorityAmount)}</b> 기준이 적용됩니다. {TIER_NAME[rule.tier!]}, {date(rule.from)} 시행{c.rights.length > 1 && `. 가장 빠른 ${date(rule.baseDate)} 설정일을 씁니다`}</Notice>
        : rule ? <Notice>입력한 기준을 씁니다. 보증금 {won(rule.maxDeposit)} 이하면 {won(rule.priorityAmount)}.{!base && ' 근저당 설정일을 입력하면 그 날짜 기준으로 자동으로 바뀝니다.'}</Notice>
        : <Notice tone="bad">{!base ? '근저당 설정일을 입력하면 최우선변제가 계산됩니다.' : !c.property.sido || needsSplitAnswer(c.property) || !noTable ? '건물 위치를 끝까지 고르면 최우선변제가 계산됩니다.' : '이 날짜는 기준표에 없습니다. 기준을 직접 입력하세요.'}</Notice>}
      {rule?.uncertain && <Notice tone="bad">2017년 6월 이전의 과밀억제권역 범위는 원문을 확인하지 못했습니다. 법원 기록으로 다시 확인하세요.</Notice>}
      {landFirst && <Notice tone="bad">토지 근저당이 건물 보존등기보다 빠릅니다. 이런 건물은 토지 낙찰 대금에서 최우선변제를 받지 못할 수 있습니다. 이 계산에는 반영되지 않습니다.</Notice>}
      {rule?.source !== 'table' && noTable && <div className="form"><ManField label="최우선변제 보증금 상한" value={o?.maxDeposit ?? 0} onChange={(v) => set((s) => ({ smallDepositOverride: { maxDeposit: v, priorityAmount: s.smallDepositOverride?.priorityAmount ?? 0 } }))} /><ManField label="최우선변제금" value={o?.priorityAmount ?? 0} onChange={(v) => set((s) => ({ smallDepositOverride: { maxDeposit: s.smallDepositOverride?.maxDeposit ?? 0, priorityAmount: v } }))} /></div>}
    </div>
  );
}
export function RightsCard() {
  const { c, set } = useCase(), [pdf, setPdf] = useState(false);
  const put = (id: string, p: Partial<RegisteredRight>) => set((s) => ({ rights: s.rights.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
  const money = (p: Partial<CaseState['auction']>) => set((s) => ({ auction: { ...s.auction, ...p } }));
  return (
    <Card title="근저당과 세금" act={<Btn v="text" size="sm" onClick={() => setPdf(true)}>등기부 읽기</Btn>}>
      {c.rights.map((r, i) => (
        <div key={r.id} style={i ? { borderTop: '1px solid var(--line)', marginTop: 18, paddingTop: 14 } : undefined}>
          <div className="hd"><h3 className="t3">{KINDS.find((k) => k[0] === r.kind)![1]} {c.rights.length > 1 && i + 1}</h3><Btn v="text" size="sm" onClick={() => set((s) => ({ rights: s.rights.filter((x) => x.id !== r.id) }))}>빼기</Btn></div>
          <div className="form f3">
            <DateField label="설정일" value={r.date} onChange={(d) => put(r.id, { date: d })} />
            <ManField label={r.kind === 'jeonse' ? '전세금' : '채권최고액'} value={r.amount} onChange={(amount) => put(r.id, { amount })} />
            <Select label="종류" value={r.kind} options={KINDS} onChange={(kind) => put(r.id, { kind })} />
            <Select label="설정된 곳" value={r.target} options={TARGETS} onChange={(target) => put(r.id, { target })} />
          </div>
        </div>
      ))}
      <div style={{ marginTop: c.rights.length ? 14 : 0 }}><Btn v="line" size="sm" icon="plus" onClick={() => set((s) => ({ rights: [...s.rights, { id: uid(), kind: 'mortgage', date: '', amount: 0, target: 'both' }] }))}>근저당 추가</Btn></div>
      <RuleNotice />
      <div className="form f3">
        <ManField label="먼저 받는 세금" value={c.auction.taxSenior} placeholder="아직 모름" hint="건물에 매겨진 세금 등 근저당보다 앞서는 금액" onChange={(taxSenior) => money({ taxSenior })} />
        <ManField label="경매비용" value={c.auction.executionCost} placeholder="아직 모름" onChange={(executionCost) => money({ executionCost })} />
        <DateField label="건물 보존등기일" value={c.property.buildingRegisteredAt} hint="건물 등기부 갑구의 첫 줄" onChange={(d) => set((s) => ({ property: { ...s.property, buildingRegisteredAt: d || undefined } }))} />
      </div>
      {pdf && <RegistryImport onClose={() => setPdf(false)} />}
    </Card>
  );
}

/* ---------- 임차인 대장 (B-02, B-21) ---------- */
const SORTS = [['rank', '배당 순서'], ['unit', '호수'], ['deposit', '보증금']] as const;
export function TenantsCard() {
  const { c, r, set } = useCase(), [open, setOpen] = useState<string | null>(null), [sort, setSort] = useState<'rank' | 'unit' | 'deposit'>('rank');
  const list = [...r.tenants].sort((a, b) => (sort === 'unit' ? a.tenant.unit.localeCompare(b.tenant.unit, 'ko', { numeric: true }) : sort === 'deposit' ? b.deposit - a.deposit : (a.order ?? 1e9) - (b.order ?? 1e9)));
  const t = open === 'new' ? { id: 'new', unit: '', claimed: true, lhApplied: true, tranches: [{ amount: 0 }] } : c.tenants.find((x) => x.id === open);
  const save = (x: Tenant) => set((s) => ({ tenants: x.id === 'new' ? [...s.tenants, { ...x, id: uid() }] : s.tenants.map((y) => (y.id === x.id ? x : y)) }));
  const drop = (id: string) => set((s) => ({ tenants: s.tenants.filter((x) => x.id !== id), myTenantId: s.myTenantId === id ? undefined : s.myTenantId }));
  return (
    <Card title={`임차인 ${c.tenants.length}세대`} act={<Btn v="text" size="sm" icon="plus" onClick={() => setOpen('new')}>추가</Btn>}>
      {list.length ? <><div style={{ marginBottom: 10 }}><Seg label="정렬" value={sort} options={SORTS} onChange={setSort} /></div><TenantTable list={list} me={c.myTenantId} mode="edit" onOpen={setOpen} /></> : <Empty title="아직 입력한 세대가 없습니다" sub="이름은 적지 않고 호수만 씁니다"><Btn v="line" onClick={() => setOpen('new')}>첫 세대 추가</Btn></Empty>}
      {t && <TenantSheet key={t.id} t={t} units={c.tenants.filter((x) => x.id !== t.id).map((x) => x.unit)} onSave={save} onDrop={drop} onClose={() => setOpen(null)} />}
    </Card>
  );
}
function TenantSheet({ t, units, onSave, onDrop, onClose }: { t: Tenant; units: string[]; onSave: (t: Tenant) => void; onDrop: (id: string) => void; onClose: () => void }) {
  const [x, setX] = useState<Tenant>(t), [err, setErr] = useState(''), put = (p: Partial<Tenant>) => setX({ ...x, ...p });
  const tr = (i: number, p: Partial<Tenant['tranches'][number]>) => put({ tranches: x.tranches.map((q, j) => (j === i ? { ...q, ...p } : q)) });
  const save = () => {
    const unit = x.unit.trim().replace(/호$/, '');
    if (!unit) return setErr('호수를 입력하세요');
    if (units.includes(unit)) return setErr('이미 있는 호수입니다');
    onSave({ ...x, unit }); onClose();
  };
  return (
    <Sheet title={t.id === 'new' ? '세대 추가' : unitName(t.unit)} onClose={onClose} acts={<><Btn v="pri" block onClick={save}>저장</Btn>{t.id !== 'new' && <Btn v="bad" block onClick={() => { onClose(); confirmThen({ title: `${josa(unitName(t.unit), '을/를')} 지울까요?`, body: '이 세대의 보증금과 날짜가 사라집니다.', ok: '지우기', bad: true, run: () => onDrop(t.id) }); }}>이 세대 지우기</Btn>}</>}>
      <div className="form" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
        <Field label="호수" value={x.unit} placeholder="예: 302" err={err} onChange={(unit) => { setErr(''); put({ unit: unit.slice(0, 12) }); }} />
        <DateField label="전입신고일" value={x.moveInDate} onChange={(d) => put({ moveInDate: d || undefined })} />
        {x.tranches.map((q, i) => <div key={i} className="form" style={{ gridTemplateColumns: 'minmax(0,1fr)', ...(i && { borderTop: '1px solid var(--line)', paddingTop: 14 }) }}>
          {i > 0 && <div className="hd" style={{ margin: 0 }}><h3 className="t3">{i}번째로 올린 보증금</h3><Btn v="text" size="sm" onClick={() => put({ tranches: x.tranches.filter((_, j) => j !== i) })}>빼기</Btn></div>}
          <ManField label={i ? '올린 금액' : x.tranches.length > 1 ? '처음 보증금' : '보증금'} value={q.amount} onChange={(amount) => tr(i, { amount })} />
          <DateField label={i ? '올린 계약의 확정일자' : '확정일자'} value={q.fixedDate} onChange={(d) => tr(i, { fixedDate: d || undefined })} />
        </div>)}
        {x.tranches.length < 10 && <div><Btn v="line" size="sm" icon="plus" onClick={() => put({ tranches: [...x.tranches, { amount: 0 }] })}>보증금을 올린 적이 있어요</Btn></div>}
        <div><Check title="배당요구를 했습니다" on={x.claimed} onChange={(claimed) => put({ claimed })} /><Check title="LH 매입을 신청했습니다" on={x.lhApplied} onChange={(lhApplied) => put({ lhApplied })} /></div>
        <DateField label="임차권등기일" value={x.leaseRegisteredAt} hint="했다면 입력하세요. 경매 전에 했으면 배당요구를 한 것으로 봅니다" onChange={(d) => put({ leaseRegisteredAt: d || undefined })} />
        <DateField label="실제로 살기 시작한 날" value={x.occupiedAt} hint="전입신고보다 늦을 때만 입력하세요" onChange={(d) => put({ occupiedAt: d || undefined })} />
      </div>
    </Sheet>
  );
}

/* ---------- 낙찰가, 내 호수, LH, 대출 ---------- */
export function BidCard() {
  const { c, r, set } = useCase(), a = c.auction, low = minPrice(a), max = a.appraisal && low ? Math.max(100, Math.ceil((a.appraisal / low) * 100)) : 156;
  return <Card><Slider label="예상 낙찰가" min={Math.min(50, Math.floor(a.bidRatePct))} max={Math.max(max, Math.ceil(a.bidRatePct))} value={a.bidRatePct} out={won(r.bid)} hint={`${a.round}회차 최저가 ${won(low)}의 ${Math.round(a.bidRatePct)}%`} onChange={(bidRatePct) => set((s) => ({ auction: { ...s.auction, bidRatePct } }))} /></Card>;
}
export function MyUnitCard() {
  const { c, r, me, set } = useCase();
  return <Card title="사는 집을 누르세요"><p className="s" style={{ margin: '-8px 0 16px' }}>내 호수는 공유 링크에 들어가지 않습니다.</p>{c.tenants.length ? <Building list={r.tenants} me={c.myTenantId} onPick={(myTenantId) => set({ myTenantId })} /> : <Empty title="임차인을 먼저 입력하세요" />}{me && <p style={{ textAlign: 'center', marginTop: 16 }}><Badge tone="me">{unitName(me.tenant.unit)}</Badge> 보증금 {won(me.deposit)}</p>}</Card>;
}
export function LhCard() {
  const { c, r, set } = useCase();
  return <Card title="LH 매입"><div className="form"><NumField label="감정가 대비 LH 매입가" unit="%" max={200} value={c.lhAppraisalRatePct} hint={c.lhAppraisalRatePct ? `감정가의 ${c.lhAppraisalRatePct}%면 ${won(r.lhPrice)}입니다` : '매입하지 않으면 비워 두세요'} onChange={(lhAppraisalRatePct) => set({ lhAppraisalRatePct })} /></div></Card>;
}
export function LoanForm() {
  const { c, me, set } = useCase(), s = c.subrogation, put = (p: Partial<SubrogationInput>) => set((x) => ({ subrogation: { ...x.subrogation, ...p } }));
  return (
    <div className="form">
      <NumField label="보증금 대비 대출 비율" unit="%" max={100} value={Math.round(s.loanRatio * 1000) / 10} hint={me ? `대출금 ${won(me.deposit * s.loanRatio)}` : undefined} onChange={(v) => put({ loanRatio: v / 100 })} />
      <NumField label="은행에 낼 비율" unit="%" max={100} value={Math.round(s.bankPaymentRatio * 1000) / 10} hint="대출금 중 보증되지 않는 부분" onChange={(v) => put({ bankPaymentRatio: v / 100 })} />
      <NumField label="보증사와 약정한 기간" unit="개월" max={1200} value={s.months} onChange={(v) => put({ months: Math.round(v) })} />
      <ManField label="보증사에 이미 갚은 돈" value={s.earlyRepayment} onChange={(earlyRepayment) => put({ earlyRepayment })} />
      <NumField label="감면 전 납부한 개월 수" unit="개월" max={1200} value={s.monthsPaidBeforeReduction} onChange={(v) => put({ monthsPaidBeforeReduction: Math.round(v) })} />
    </div>
  );
}
