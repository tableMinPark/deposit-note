'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ExcelImport } from '@/components/excel-import';
import { Badge, Btn, Card, confirmThen, Empty, Legal, Loading, Money, Row, toast } from '@/components/ui';
import { bidPrice, settle } from '@/lib/engine';
import { unitName } from '@/lib/explain';
import { addCase, makeCase, removeCase, useStatus, useStore } from '@/lib/store';

export default function Cases() {
  const ready = useStatus((s) => s.ready), cases = useStore((s) => s.cases), go = useRouter(), [open, setOpen] = useState(false);
  const start = () => go.push(`/recover/${addCase(makeCase())}/plan?step=0`);
  return (
    <main className="content page">
      <h1 className="t1">내 사건</h1>
      {!ready ? <Loading /> : !cases.length ? <Card><Empty title="아직 등록한 사건이 없습니다" sub="엑셀로 정리해 둔 것이 있으면 바로 가져올 수 있습니다" /></Card> : cases.map((c) => {
        const me = settle(c, bidPrice(c.auction)).tenants.find((t) => t.tenant.id === c.myTenantId);
        return <Card key={c.id}><Row title={<>{c.title || '이름 없는 사건'} {me && <Badge tone="me">{unitName(me.tenant.unit)}</Badge>}</>} sub={[c.court, c.courtCaseNo].filter(Boolean).join(' ') || '사건번호 없음'} href={`/recover/${c.id}`} end={me && <><span className="w s">예상 총변제 </span><Money v={me.total} /></>} />
          <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end' }}><Btn v="text" size="sm" label={`${c.title} 지우기`} onClick={() => confirmThen({ title: '이 사건을 지울까요?', body: `"${c.title}"의 조건, 임차인, 할 일이 모두 사라지고 되돌릴 수 없습니다.`, ok: '지우기', bad: true, run: () => { removeCase(c.id); toast('사건을 지웠습니다'); } })}>지우기</Btn></div></Card>;
      })}
      <div className="acts"><Btn v="pri" icon="plus" onClick={start} disabled={!ready}>새 사건 만들기</Btn><Btn v="line" onClick={() => setOpen(true)} disabled={!ready}>엑셀 가져오기</Btn></div>
      <Legal />
      {open && <ExcelImport onClose={() => setOpen(false)} onDone={({ subrogation, ...x }) => { const c = makeCase(x); go.push(`/recover/${addCase({ ...c, subrogation: { ...c.subrogation, ...subrogation } })}`); toast('가져왔습니다. 사는 집을 골라 주세요'); }} />}
    </main>
  );
}
