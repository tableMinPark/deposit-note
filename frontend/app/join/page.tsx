'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Gate } from '@/components/account';
import { Btn, Card, Notice } from '@/components/ui';
import { call, why } from '@/lib/remote/client';
import { download } from '@/lib/remote/sync';
export default function Page() { return <main className="content page"><div><h1 className="t1">초대받은 사건</h1><p className="s">건물 사람들과 임차인 정보와 일정을 함께 고칩니다.</p></div><Gate><Join /></Gate></main>; }
function Join() {
  const go = useRouter(), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const run = async () => { setBusy(true); setErr(''); try { const { id } = await call<{ id: string }>('me/join', { code: location.hash.slice(1) }); go.push(`/recover/${await download(id)}?unit=1`); } catch (e) { setErr(why(e)); setBusy(false); } };
  return <Card title="이 사건에 참여할까요?"><div className="col"><p>다른 사람에게는 내가 고른 호수만 보이고 이메일은 보이지 않습니다. 내 호수, 대출 조건, 할 일, 문서는 나만 봅니다.</p>{err && <Notice tone="bad">{err}</Notice>}<Btn v="pri" block busy={busy} onClick={run}>참여하기</Btn></div></Card>;
}
