'use client';
import { useState } from 'react';
import { readExcel, type ExcelResult } from '@/lib/excel';
import { won } from '@/lib/format';
import { FilePick } from './file-pick';
import { Btn, KV, Notice, Sheet } from './ui';

/** 엑셀 가져오기 (C-10). 읽은 것과 못 읽은 행을 보여 준 뒤 확인을 받는다 */
export function ExcelImport({ onClose, onDone }: { onClose: () => void; onDone: (x: ExcelResult['data']) => void }) {
  const [res, setRes] = useState<ExcelResult | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const pick = async (f: File) => { setBusy(true); setErr(''); setRes(null); try { setRes(await readExcel(f)); } catch (e) { setErr(e instanceof Error && /[가-힣]/.test(e.message) ? e.message : '엑셀 파일을 열지 못했습니다'); } setBusy(false); };
  const d = res?.data;
  return (
    <Sheet title="엑셀 가져오기" onClose={onClose} acts={<>{d && d.tenants.length > 0 && <Btn v="pri" block onClick={() => { onClose(); onDone(d); }}>{res.bad.length ? `읽은 ${d.tenants.length}세대만 가져오기` : `${d.tenants.length}세대 가져오기`}</Btn>}<FilePick accept=".xlsx,.xls" v={d ? '' : 'pri'} busy={busy} onPick={pick}>{d ? '다른 파일 고르기' : '파일 고르기'}</FilePick></>}>
      <p className="s">첫 줄에 호수, 전입신고, 확정일자, 배당요구여부, LH 매입 신청, 보증금이 있는 표를 읽습니다. 이름 열은 읽지 않으며 파일은 밖으로 보내지 않습니다.</p>
      {err && <Notice tone="bad">{err}</Notice>}
      {d && <><KV rows={[['읽은 세대', `${d.tenants.length}세대`], ['보증금 합계', won(d.tenants.reduce((a, t) => a + t.tranches.reduce((b, q) => b + q.amount, 0), 0))], ['감정가', d.auction.appraisal ? won(d.auction.appraisal) : '없음'], ['근저당', d.rights[0] ? won(d.rights[0].amount) : '없음']]} />
        {res.bad.length > 0 && <Notice tone="bad">못 읽은 행이 있습니다.{res.bad.slice(0, 8).map((b) => <span key={b.row} style={{ display: 'block' }}>{b.row}행: {b.why}</span>)}{res.bad.length > 8 && <span style={{ display: 'block' }}>그 밖에 {res.bad.length - 8}행</span>}</Notice>}
        {res.notes.map((n) => <Notice key={n}>{n}</Notice>)}</>}
    </Sheet>
  );
}
