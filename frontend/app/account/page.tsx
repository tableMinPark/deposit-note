'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Gate, useRemote } from '@/components/account';
import { Badge, Btn, Card, confirmThen, Field, Notice, Row, Sheet, toast } from '@/components/ui';
import { call, why } from '@/lib/remote/client';
import { download, unlink, upload, useSync } from '@/lib/remote/sync';
import type { Doc } from '@/lib/remote/types';
import { useStore } from '@/lib/store';

const NAME = { google: '구글로', kakao: '카카오로', test: '시험 계정으로' } as const;
const when = (s: string) => new Date(s).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export default function Page() { return <main className="content page"><h1 className="t1">계정</h1><Gate><Account /></Gate></main>; }
function Account() {
  const { me, links } = useSync(), cases = useStore((s) => s.cases), go = useRouter(), [ask, setAsk] = useState(false), [busy, setBusy] = useState('');
  const remote = useRemote<{ id: string; title: string; role: string }[]>('me/cases'), dev = useRemote<{ id: string; seen: string; me: boolean }[]>('me/sessions'), docs = useRemote<Doc[]>('me/docs');
  const act = async (k: string, f: () => Promise<unknown>, ok?: string) => { setBusy(k); try { await f(); if (ok) toast(ok); } catch (e) { toast(why(e)); } setBusy(''); };
  const linked = new Set(cases.filter((c) => links[c.id]).map((c) => links[c.id].remote)), away = remote.v?.filter((r) => !linked.has(r.id)) ?? [];
  const out = () => { useSync.setState({ me: null, unread: 0 }); };
  return (
    <>
      <p className="s">{me && NAME[me.provider]} 로그인했습니다</p>
      {(remote.err || dev.err) && <Notice tone="bad">{remote.err || dev.err}</Notice>}
      <div className="wide col"><div className="col">
        <Card title="이 기기의 사건">{!cases.length ? <p className="s">이 기기에 만든 사건이 없습니다.</p> : cases.map((c) => <Row key={c.id} title={<>{c.title || '이름 없는 사건'} {links[c.id] && <Badge tone="ok">서버와 같이 씀</Badge>}</>} sub={links[c.id] ? undefined : '이 기기에만 있음'} end={links[c.id] ? <Btn size="sm" href={`/recover/${c.id}/team`}>함께 고치기</Btn>
          : <Btn size="sm" v="pri" busy={busy === c.id} onClick={() => confirmThen({ title: '서버에 올릴까요?', body: '이 사건의 조건, 모든 세대의 호수와 보증금, 일정, 내 호수, 대출 조건, 할 일이 서버에 저장됩니다. 초대하기 전에는 나만 볼 수 있습니다.', ok: '올리기', run: () => void act(c.id, async () => { await upload(c); await remote.load(); }, '서버에 올렸습니다') })}>올리기</Btn>} />)}</Card>
        {away.length > 0 && <Card title="서버에만 있는 사건">{away.map((r) => <Row key={r.id} title={r.title || '이름 없는 사건'} end={<Btn size="sm" busy={busy === r.id} onClick={() => void act(r.id, async () => go.push(`/recover/${await download(r.id)}`))}>가져오기</Btn>} />)}</Card>}
        {!!docs.v?.length && <Card title="보관한 문서">{docs.v.map((d) => <Row key={d.id} title={d.name} sub={d.kind} end={<span className="act"><Btn size="sm" href={`${location.origin}/api/me/doc/${d.id}`}>열기</Btn><Btn size="sm" v="bad" onClick={() => confirmThen({ title: '이 문서를 지울까요?', body: '서버에서 사라지며 되돌릴 수 없습니다.', ok: '지우기', bad: true, run: () => void act(d.id, async () => { await call(`me/doc/${d.id}`, undefined, 'DELETE'); await docs.load(); }, '지웠습니다') })}>지우기</Btn></span>} />)}</Card>}
      </div><div className="col">
        <Card title="로그인한 기기">{dev.v?.map((d) => <Row key={d.id} title={d.me ? '이 기기' : '다른 기기'} sub={`마지막 사용 ${when(d.seen)}`} end={!d.me && <Btn size="sm" onClick={() => void act(d.id, async () => { await call(`me/sessions/${d.id}`, undefined, 'DELETE'); await dev.load(); })}>로그아웃</Btn>} />)}</Card>
        <Card title="계정 관리"><Row title="알림" sub="받을 알림과 받은 알림" href="/notices" /><Row title="로그아웃" sub="이 기기의 기록은 남습니다" onClick={() => void act('out', async () => { await call('me/out', {}); out(); })} /><Row title="계정 지우기" sub="서버의 문서와 내가 만든 사건이 사라집니다" onClick={() => setAsk(true)} /></Card>
      </div></div>
      {ask && <CloseSheet onClose={() => setAsk(false)} onDone={() => { setAsk(false); for (const c of cases) if (links[c.id]) unlink(c.id); out(); toast('계정을 지웠습니다'); }} />}
    </>
  );
}
function CloseSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), WORD = '계정 지우기';
  const run = async () => { setBusy(true); try { await call('me/close', { confirm: text.trim() }); onDone(); } catch (e) { setErr(why(e)); setBusy(false); } };
  return <Sheet title="계정을 지울까요?" onClose={onClose} acts={<><Btn v="bad" block busy={busy} disabled={text.trim() !== WORD} onClick={run}>계정 지우기</Btn><Btn v="text" block onClick={onClose}>취소</Btn></>}>
    <p>올린 문서와 내가 만든 사건이 서버에서 바로 사라지고 되돌릴 수 없습니다. 함께 고치던 사람도 서버의 사건을 더 볼 수 없습니다. 각자의 기기에 있는 기록은 남습니다.</p>
    <p className="s">구글이나 카카오 계정은 지워지지 않습니다. 연결을 끊으려면 각 계정 설정에서 이 서비스를 지우세요.</p>
    <Field label={`확인을 위해 "${WORD}"를 입력하세요`} value={text} onChange={setText} />{err && <Notice tone="bad">{err}</Notice>}
  </Sheet>;
}
