'use client';
import { useState } from 'react';
import { date, dday, today, uid } from '@/lib/format';
import { EVENT_KINDS, type CaseEvent } from '@/lib/types';
import { unitName } from '@/lib/explain';
import { useCase } from './case';
import { Badge, Btn, Card, DateField, Field, Select, Sheet } from './ui';

/** 기일과 문건 (B-09). 개시결정과 임차권등기는 입력한 값에서 저절로 나온다 */
export function Timeline() {
  const { c, me, set } = useCase(), [open, setOpen] = useState<CaseEvent | null>(null), [all, setAll] = useState(false), now = today();
  const auto = [c.auction.commencementDate && { id: 'a1', date: c.auction.commencementDate, kind: '', title: '경매개시결정 등기' }, me?.tenant.leaseRegisteredAt && { id: 'a2', date: me.tenant.leaseRegisteredAt, kind: '', title: `${unitName(me.tenant.unit)} 임차권등기` }].filter((x) => !!x);
  const list = [...c.events, ...auto].sort((a, b) => b.date.localeCompare(a.date)), next = [...list].reverse().find((e) => e.date >= now), shown = all ? list : list.slice(0, 5);
  return (
    <Card title="진행 상황" act={<Btn v="text" size="sm" icon="plus" onClick={() => setOpen({ id: '', date: '', kind: '매각기일', title: '' })}>추가</Btn>}>
      <div className="time">
        {!next && <div className="next"><b>다음 매각기일</b><p className="s">아직 입력하지 않았습니다</p></div>}
        {shown.map((e) => <div key={e.id} className={e === next ? 'next' : ''}><b>{e.kind && e.kind !== '기타' ? e.kind : e.title}</b> {e === next && <Badge tone="bad">{dday(e.date)}</Badge>}<p className="s">{date(e.date)}{e.kind && e.kind !== '기타' && e.title && `, ${e.title}`}</p>{e.kind && <button type="button" className="btn text sm" style={{ margin: '0 0 0 -8px' }} onClick={() => setOpen(e as CaseEvent)}>고치기</button>}</div>)}
      </div>
      {list.length > 5 && <Btn size="sm" onClick={() => setAll(!all)}>{all ? '접기' : `${list.length - 5}개 더 보기`}</Btn>}
      {open && <EventSheet e={open} onClose={() => setOpen(null)} onSave={(e) => set((s) => ({ events: e.id ? s.events.map((x) => (x.id === e.id ? e : x)) : [...s.events, { ...e, id: uid() }] }))} onDrop={(id) => set((s) => ({ events: s.events.filter((x) => x.id !== id) }))} />}
    </Card>
  );
}
function EventSheet({ e, onClose, onSave, onDrop }: { e: CaseEvent; onClose: () => void; onSave: (e: CaseEvent) => void; onDrop: (id: string) => void }) {
  const [x, setX] = useState(e), [err, setErr] = useState('');
  return (
    <Sheet title={e.id ? '일정 고치기' : '일정 추가'} onClose={onClose} acts={<><Btn v="pri" block onClick={() => { if (!x.date) return setErr('날짜를 고르세요'); onSave(x); onClose(); }}>저장</Btn>{e.id && <Btn v="bad" block onClick={() => { onDrop(e.id); onClose(); }}>지우기</Btn>}</>}>
      <div className="form" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
        <Select label="종류" value={x.kind} options={EVENT_KINDS.map((k) => [k, k] as const)} onChange={(kind) => setX({ ...x, kind })} />
        <DateField label="날짜" value={x.date} err={err} onChange={(date) => { setErr(''); setX({ ...x, date }); }} />
        <Field label="내용" value={x.title} placeholder="예: 유찰" hint="공유 링크에 들어갑니다. 사람 이름은 적지 마세요" onChange={(title) => setX({ ...x, title: title.slice(0, 100) })} />
      </div>
    </Sheet>
  );
}
