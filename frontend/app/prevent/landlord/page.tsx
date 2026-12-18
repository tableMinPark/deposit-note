'use client';
import { useState } from 'react';
import { useFeatures } from '@/components/use-features';
import { LandlordView } from '@/components/views/lookup';
import { Btn, Card, Field, Notice, Row } from '@/components/ui';
import { call, why } from '@/lib/remote/client';
import type { Defaulter } from '@/lib/remote/types';
/** 상습 채무불이행자 공개 명단 (A-10). 찾은 이름은 저장하지 않는다 */
export default function Landlord() {
  const hug = useFeatures()?.hug, [name, setName] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [got, setGot] = useState<{ name: string; list: Defaulter[]; at: string }>();
  const go = async () => { const n = name.replace(/\s/g, ''); setBusy(true); setErr(''); setGot(undefined); try { setGot({ name: n, ...(await call<{ list: Defaulter[]; at: string }>('landlord', { name: n })) }); } catch (e) { setErr(why(e)); } setBusy(false); };
  return (
    <main className="content page">
      <div><h1 className="t1">집주인 확인</h1><p className="s">보증금을 여러 번 돌려주지 않아 이름이 공개된 사람 가운데 같은 이름이 있는지 찾습니다.</p></div>
      {hug === false && <Notice>이 화면에서 바로 찾는 기능은 아직 준비 중입니다. 아래 공개 화면에서 직접 확인하세요.</Notice>}
      {hug && <form onSubmit={(e) => { e.preventDefault(); if (!busy) void go(); }}><Card title="이름으로 찾기"><div className="col"><Field label="등기부에 적힌 소유자 이름" value={name} hint="찾아본 이름은 저장하지 않습니다" onChange={setName} /><div className="acts"><button className="btn pri" disabled={busy || name.trim().length < 2}>{busy && <span className="spin" />}찾아보기</button></div>{err && <Notice tone="bad">{err}</Notice>}</div></Card></form>}
      {got && <LandlordView {...got} />}
      <Card title="직접 확인하기"><Row title="보증금 미반환 조회" sub="주택도시보증공사의 공개 화면" href="https://www.khug.or.kr/jeonse/web/s01/s010321.jsp" /><Row title="계약 판단에 쓰기" sub="집주인의 국세·지방세 완납증명서도 함께 요청하세요" href="/prevent/checklist/contract" /></Card>
      <div className="acts"><Btn v="text" href="/prevent">후보 집으로</Btn></div>
    </main>
  );
}
