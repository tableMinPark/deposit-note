'use client';
import { useState } from 'react';
import { useCase } from '@/components/case';
import { BidCard, CondCard, LhCard, RightsCard, TenantsCard } from '@/components/case-form';
import { ExcelImport } from '@/components/excel-import';
import { Btn, confirmThen, Legal, toast } from '@/components/ui';
import { exportCase } from '@/lib/excel';

export default function Input() {
  const { c, r, set } = useCase(), [open, setOpen] = useState(false);
  return (
    <>
      <CondCard /><RightsCard /><TenantsCard />
      <div className="two col"><BidCard /><LhCard /></div>
      <div className="acts"><Btn v="line" onClick={() => setOpen(true)}>엑셀 가져오기</Btn><Btn v="line" onClick={() => exportCase(c, r).catch(() => toast('엑셀 파일을 만들지 못했습니다'))}>엑셀로 내보내기</Btn></div>
      <Legal />
      {open && <ExcelImport onClose={() => setOpen(false)} onDone={(x) => confirmThen({ title: '이 사건의 내용을 바꿀까요?', body: '조건과 임차인이 엑셀 내용으로 바뀝니다. 할 일과 일정은 그대로 남습니다.', ok: '바꾸기', run: () => {
        const unit = c.tenants.find((t) => t.id === c.myTenantId)?.unit, { subrogation, ...common } = x;
        set((s) => ({ ...common, property: s.property.sido ? s.property : common.property, subrogation: { ...s.subrogation, ...subrogation }, myTenantId: x.tenants!.find((t) => t.unit === unit)?.id }));
        toast('엑셀 내용으로 바꿨습니다');
      } })} />}
    </>
  );
}
