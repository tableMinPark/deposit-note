'use client';
import { useEffect, useRef, useState } from 'react';
import { uid, won } from '@/lib/format';
import { readRegistry, type RegistryResult } from '@/lib/registry';
import type { RegisteredRight } from '@/lib/types';
import { useCase } from './case';
import { FilePick } from './file-pick';
import { Btn, Check, DateField, ManField, Notice, Select, Sheet, toast } from './ui';

type Line = { id: string; on: boolean; date: string; amount: number; cancelled: boolean };
/** 등기부 PDF에서 근저당 후보를 찾고, 사람이 확인한 것만 넣는다 (C-12) */
export function RegistryImport({ onClose }: { onClose: () => void }) {
  const { c, set } = useCase(), [res, setRes] = useState<RegistryResult | null>(null), [lines, setLines] = useState<Line[]>([]), [target, setTarget] = useState<RegisteredRight['target']>('both'), [kept, setKept] = useState(''), [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const gone = useRef(false), urls = useRef<string[]>([]);
  useEffect(() => { gone.current = false; return () => { gone.current = true; urls.current.forEach(URL.revokeObjectURL); }; }, []);
  const pick = async (f: File) => {
    setErr(''); setRes(null); setBusy('파일을 여는 중');
    try {
      const r = await readRegistry(f, (t) => { if (!gone.current) setBusy(t); }, () => gone.current);
      urls.current.push(...r.pages);
      if (gone.current) { r.pages.forEach(URL.revokeObjectURL); return; }
      setRes(r); setTarget(r.kind ?? 'both'); setKept(r.preservedAt ?? '');
      setLines(r.rights.length ? r.rights.map((x) => ({ id: uid(), on: !x.cancelled, date: x.date, amount: x.amount, cancelled: x.cancelled })) : [{ id: uid(), on: true, date: '', amount: 0, cancelled: false }]);
    } catch { if (!gone.current) setErr('PDF를 열지 못했습니다. 암호가 걸려 있거나 깨진 파일일 수 있습니다.'); }
    if (!gone.current) setBusy('');
  };
  const before = (x: Line) => c.rights.find((r) => r.date && r.date === x.date && r.amount !== x.amount);
  const put = (id: string, p: Partial<Line>) => setLines((s) => s.map((x) => (x.id === id ? { ...x, ...p } : x))), use = lines.filter((x) => x.on && (x.date || x.amount));
  const apply = () => {
    set((s) => {
      const rights = s.rights.filter((r) => r.date || r.amount);
      // 날짜가 같은 근저당이 이미 있으면 새로 더하지 않고 고친다. 토지와 건물 양쪽에 있으면 한 건(공동담보)이다
      const taken = new Set<string>();
      for (const x of use) {
        const i = rights.findIndex((r) => r.date === x.date && !taken.has(r.id)), id = i >= 0 ? rights[i].id : uid();
        taken.add(id);
        if (i >= 0) rights[i] = { ...rights[i], amount: x.amount || rights[i].amount, target: rights[i].target === target ? target : 'both' };
        else rights.push({ id, kind: 'mortgage', date: x.date, amount: x.amount, target });
      }
      return { rights, property: { ...s.property, buildingRegisteredAt: (target !== 'land' && kept) || s.property.buildingRegisteredAt } };
    });
    toast(`근저당 ${use.length}건을 넣었습니다`); onClose();
  };
  return (
    <Sheet title="등기부 읽기" onClose={onClose} acts={<>{res && <Btn v="pri" block disabled={!use.length} onClick={apply}>확인한 {use.length}건 넣기</Btn>}<FilePick accept=".pdf,application/pdf" v={res ? '' : 'pri'} busy={!!busy} onPick={pick}>{res ? '다른 파일 고르기' : 'PDF 고르기'}</FilePick></>}>
      <p className="s">등기부 PDF에서 근저당 설정일과 채권최고액을 찾습니다. 파일은 이 기기 안에서만 읽고 저장하지 않습니다.</p>
      {busy && <Notice>{busy}입니다. 스캔한 파일은 1~2분 걸릴 수 있습니다.</Notice>}
      {err && <Notice tone="bad">{err}</Notice>}
      {res && <>
        <Notice tone="bad">{res.rights.length ? `${res.ocr ? '그림에서 읽은 글자라 틀릴 수 있습니다. ' : ''}원본과 맞는지 꼭 확인하세요.` : '근저당을 찾지 못했습니다. 아래 원본을 보면서 직접 입력하세요.'}</Notice>
        {lines.map((x) => <div key={x.id} className="form" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}><Check title="이 근저당 넣기" sub={x.cancelled ? '말소된 것으로 보입니다' : undefined} on={x.on} onChange={(on) => put(x.id, { on })} />{x.on && <><DateField label="설정일 (접수일)" value={x.date} onChange={(date) => put(x.id, { date })} /><ManField label="채권최고액" value={x.amount} hint={before(x) ? `이 날짜로 ${won(before(x)!.amount)}을 이미 입력했습니다. 넣으면 이 금액으로 바뀝니다` : undefined} onChange={(amount) => put(x.id, { amount })} /></>}</div>)}
        <div className="form" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}><Select label="어느 등기부인가요?" value={target} options={[['building', '건물'], ['land', '토지'], ['both', '토지와 건물이 함께 있는 등기부']] as const} onChange={setTarget} />{target !== 'land' && <DateField label="건물 보존등기일" value={kept} onChange={setKept} />}</div>
        <div><h3 className="t3" style={{ marginBottom: 8 }}>원본</h3><div className="col" style={{ maxHeight: 420, overflow: 'auto' }}>{res.pages.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={u} alt={`등기부 ${i + 1}쪽`} style={{ width: '100%', borderRadius: 8 }} /></a>)}</div></div>
      </>}
    </Sheet>
  );
}
