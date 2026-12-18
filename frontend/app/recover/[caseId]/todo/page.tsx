'use client';
import Link from 'next/link';
import { useState } from 'react';
import { TodoCheck, useCase } from '@/components/case';
import { Btn, Card, DateField, Field, Row, Sheet } from '@/components/ui';
import { SUPPORT } from '@/lib/data/todos';
import { uid } from '@/lib/format';
import type { Todo } from '@/lib/types';

export default function Todos() {
  const { c, set } = useCase(), [open, setOpen] = useState<Todo | null>(null), done = c.todos.filter((t) => t.done).length;
  return (
    <div className="wide col">
      <Card title={`${c.todos.length}개 중 ${done}개 했습니다`} act={<Btn v="text" size="sm" icon="plus" onClick={() => setOpen({ id: '', title: '', done: false })}>추가</Btn>}>
        <div className="rate" style={{ margin: '0 0 10px', height: 8 }}><i style={{ width: `${c.todos.length ? (done / c.todos.length) * 100 : 0}%`, background: 'var(--pri)' }} /></div>
        {c.todos.map((t) => <div key={t.id}><TodoCheck t={t} c={c} set={set} /><p className="s" style={{ margin: '-8px 0 8px 39px', display: 'flex', flexWrap: 'wrap', gap: 4 }}>{t.guideSlug && <Link className="btn text sm" style={{ margin: '0 0 0 -8px' }} href={`/guide/${t.guideSlug}`}>가이드</Link>}<button type="button" className="btn text sm" style={{ margin: t.guideSlug ? 0 : '0 0 0 -8px' }} onClick={() => setOpen(t)}>날짜·메모</button>{t.memo && <span style={{ flex: '1 0 100%' }}>{t.memo}</span>}</p></div>)}
      </Card>
      <Card title="도움받을 곳">{SUPPORT.map(([t, s, u]) => <Row key={u} title={t} sub={s} href={u} />)}</Card>
      {open && <TodoSheet t={open} onClose={() => setOpen(null)} onSave={(t) => set((s) => ({ todos: t.id ? s.todos.map((x) => (x.id === t.id ? t : x)) : [...s.todos, { ...t, id: uid() }] }))} onDrop={(id) => set((s) => ({ todos: s.todos.filter((x) => x.id !== id) }))} />}
    </div>
  );
}
function TodoSheet({ t, onClose, onSave, onDrop }: { t: Todo; onClose: () => void; onSave: (t: Todo) => void; onDrop: (id: string) => void }) {
  const [x, setX] = useState(t), [err, setErr] = useState('');
  return (
    <Sheet title={t.id ? '할 일 고치기' : '할 일 추가'} onClose={onClose} acts={<><Btn v="pri" block onClick={() => { if (!x.title.trim()) return setErr('무엇을 할지 적으세요'); onSave(x); onClose(); }}>저장</Btn>{t.id && <Btn v="bad" block onClick={() => { onDrop(t.id); onClose(); }}>지우기</Btn>}</>}>
      <div className="form" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
        <Field label="할 일" value={x.title} err={err} onChange={(title) => { setErr(''); setX({ ...x, title: title.slice(0, 100) }); }} />
        <DateField label="날짜" value={x.dueDate} hint={x.dueEvent ? `비워 두면 진행 상황에 입력한 ${x.dueEvent}을 씁니다` : undefined} onChange={(d) => setX({ ...x, dueDate: d || undefined })} />
        <Field label="메모" value={x.memo ?? ''} onChange={(memo) => setX({ ...x, memo: memo.slice(0, 500) || undefined })} />
      </div>
    </Sheet>
  );
}
