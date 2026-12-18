'use client';
import { useState } from 'react';
import { unitName } from '@/lib/explain';
import { clearGone, useSync } from '@/lib/remote/sync';
import { useCase } from './case';
import { Btn, Notice, Select, Sheet, toast } from './ui';

/** 참여한 사람이 사는 호수를 고른다. 다른 사람에게는 이 호수로 보인다 */
export function UnitSheet({ onClose }: { onClose: () => void }) {
  const { c, set } = useCase(), [id, setId] = useState(c.myTenantId);
  return (
    <Sheet title="몇 호에 사세요?" onClose={onClose} acts={<><Btn v="pri" block disabled={!id} onClick={() => { set({ myTenantId: id }); onClose(); toast('내 호수를 정했습니다'); }}>이 호수로 정하기</Btn><Btn v="text" block onClick={onClose}>나중에</Btn></>}>
      <p>돌려받을 예상 금액을 이 호수로 계산합니다. 함께 고치는 사람에게도 이 호수로 보입니다.</p>
      <Select label="호수" value={id} options={c.tenants.map((t) => [t.id, unitName(t.unit)] as const)} onChange={setId} />
    </Sheet>
  );
}
/** 서버 연결이 끝난 사건임을 알린다 */
export function GoneNotice({ id }: { id: string }) {
  const gone = useSync((s) => s.gone.includes(id)); if (!gone) return null;
  return <Notice tone="bad" act={<Btn size="sm" onClick={() => clearGone(id)}>확인</Btn>}>이 사건은 더 이상 함께 고칠 수 없습니다. 서버에서 지워졌거나 참여가 끝났습니다. 이 기기의 기록은 그대로 있습니다.</Notice>;
}
export const otherAccount = <Notice>다른 계정으로 연결한 사건입니다. 계속 함께 고치려면 그 계정으로 로그인하세요.</Notice>;
