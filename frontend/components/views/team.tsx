'use client';
import { useState } from 'react';
import { FilePick } from '@/components/file-pick';
import { Badge, Btn, Card, Check, confirmThen, Empty, Field, KV, Notice, Row, Seg, Select, Sheet } from '@/components/ui';
import { date } from '@/lib/format';
import { unitName } from '@/lib/explain';
import { DOC_KINDS, NOTE_KINDS, type Change, type Doc, type Invite, type Member, type Note, type NotePrefs } from '@/lib/remote/types';

const ROLE = { owner: '만든 사람', edit: '고칠 수 있음', view: '보기만' } as const;
const when = (s: string) => new Date(s).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const who = (m: Member) => (m.unit ? unitName(m.unit) : '호수를 고르지 않은 사람');

export function MembersCard({ members, invites, owner, onInvite, onRevoke, onRole, onRemove, onLeave }: { members: Member[]; invites: Invite[]; owner: boolean; onInvite: (role: 'edit' | 'view') => void; onRevoke: (id: string) => void; onRole: (id: string, r: 'edit' | 'view') => void; onRemove: (id: string) => void; onLeave: () => void }) {
  const [open, setOpen] = useState(false), [role, setRole] = useState<'edit' | 'view'>('edit'), [pick, setPick] = useState<Member | null>(null);
  return (
    <Card title={`함께 고치는 사람 ${members.length}명`} act={owner && <Btn v="text" size="sm" icon="plus" onClick={() => setOpen(true)}>초대</Btn>}>
      {members.map((m) => <Row key={m.id} title={<>{who(m)} {m.me && <Badge tone="me">나</Badge>}</>} sub={ROLE[m.role]} onClick={owner && !m.me ? () => setPick(m) : undefined} />)}
      {invites.map((i) => <Row key={i.id} title="초대 링크" sub={`${ROLE[i.role]}, ${date(i.expiresAt.slice(0, 10))}까지, ${i.used}명 참여`} end={<Btn size="sm" v="bad" onClick={() => onRevoke(i.id)}>취소</Btn>} />)}
      {!owner && <Btn v="text" onClick={() => confirmThen({ title: '이 사건에서 나갈까요?', body: '서버의 사건을 더 볼 수 없고, 이 사건에 내가 올린 문서는 지워집니다. 이 기기에 있는 기록은 남습니다.', ok: '나가기', bad: true, run: onLeave })}>나가기</Btn>}
      {open && <Sheet title="초대 링크 만들기" onClose={() => setOpen(false)} acts={<Btn v="pri" block onClick={() => { setOpen(false); onInvite(role); }}>링크 만들기</Btn>}>
        <Seg label="권한" value={role} options={[['edit', '고칠 수 있음'], ['view', '보기만']] as const} onChange={setRole} />
        <p>링크를 받은 사람은 모든 세대의 호수, 보증금, 날짜를 볼 수 있습니다. 7일 뒤에 저절로 끝나고, 언제든 취소할 수 있습니다.</p>
      </Sheet>}
      {pick && <Sheet title={who(pick)} onClose={() => setPick(null)} acts={<Btn v="bad" block onClick={() => { setPick(null); onRemove(pick.id); }}>내보내기</Btn>}>
        <Seg label="권한" value={pick.role as 'edit' | 'view'} options={[['edit', '고칠 수 있음'], ['view', '보기만']] as const} onChange={(r) => { onRole(pick.id, r); setPick(null); }} />
      </Sheet>}
    </Card>
  );
}
export function HistoryCard({ list, canEdit, onRestore }: { list: Change[]; canEdit: boolean; onRestore: (x: Change) => void }) {
  const [all, setAll] = useState(false);
  return (
    <Card title="바뀐 내용">
      {!list.length ? <p className="s">아직 바뀐 내용이 없습니다.</p> : <div className="time">{list.slice(0, all ? 99 : 5).map((x) => <div key={x.id}><b>{x.by}</b> <span className="s">{when(x.at)}</span>{x.lines.map((l, i) => <p key={i}>{l}</p>)}
        {canEdit && x.canRestore && <button type="button" className="btn text sm" style={{ margin: '0 0 0 -8px' }} onClick={() => confirmThen({ title: '이때로 되돌릴까요?', body: `${when(x.at)}에 저장된 조건, 임차인, 일정으로 모두에게 바뀝니다. 되돌린 기록도 남습니다.`, ok: '되돌리기', run: () => onRestore(x) })}>이때로 되돌리기</button>}</div>)}</div>}
      {list.length > 5 && <Btn size="sm" onClick={() => setAll(!all)}>{all ? '접기' : '더 보기'}</Btn>}
    </Card>
  );
}
export interface Clash { key: string; label: string; mine: string; theirs: string }
/** 두 사람이 같은 칸을 고쳤을 때. 겹친 것만 묻는다 */
export function ClashSheet({ list, onDone, onClose }: { list: Clash[]; onDone: (mine: string[]) => void; onClose: () => void }) {
  const [mine, setMine] = useState<string[]>([]);
  return (
    <Sheet title="같은 곳을 함께 고쳤습니다" onClose={onClose} acts={<Btn v="pri" block onClick={() => onDone(mine)}>이대로 저장</Btn>}>
      <p>겹치지 않은 내용은 모두 합쳤습니다. 아래 항목만 어느 쪽을 쓸지 고르세요.</p>
      {list.map((c) => <div key={c.key}><p className="t3">{c.label}</p><KV rows={[['다른 사람', c.theirs], ['나', c.mine]]} /><Seg label={c.label} value={mine.includes(c.key) ? 'me' : 'you'} options={[['you', '다른 사람 값'], ['me', '내 값']] as const} onChange={(v) => setMine(v === 'me' ? [...mine, c.key] : mine.filter((k) => k !== c.key))} /></div>)}
    </Sheet>
  );
}
export interface AutoState { native: boolean; on: boolean; confirmed: number; at?: string; waiting: boolean }
/** 앱이 돌아가며 법원 정보를 확인한다 (P3-02) */
export function AutoCard({ s, onToggle }: { s: AutoState; onToggle: (v: boolean) => void }) {
  return (
    <Card title="자동 조회" act={s.at && <Badge tone={s.waiting ? '' : 'ok'}>{s.waiting ? '확인 중' : '확인됨'}</Badge>}>
      <p className="s">앱을 설치한 사람의 휴대폰이 돌아가며 법원 정보를 봅니다. 두 명 이상이 같은 값을 보내야 확인된 것으로 봅니다.</p>
      {s.at && <KV rows={[['마지막 조회', when(s.at)], ['같은 값을 보낸 사람', `${s.confirmed}명`]]} />}
      {s.native ? <Check title="내 휴대폰도 참여하기" sub="앱을 열어 둔 동안 30분에 한 번 이하로 조회합니다" on={s.on} onChange={onToggle} /> : <><div className="h-3" /><Notice>아직 쓸 수 없습니다. 법원 조회가 연결된 뒤 안드로이드 앱에서 켤 수 있습니다.</Notice></>}
    </Card>
  );
}
const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`);
export function DocsCard({ list, busy, onAdd, onOpen, onRemove }: { list: Doc[]; busy?: boolean; onAdd: (f: File, kind: string) => void; onOpen: (d: Doc) => void; onRemove: (d: Doc) => void }) {
  const [kind, setKind] = useState<string>('계약서');
  return (
    <>
      <Card title="문서 올리기"><div className="form"><Select label="종류" value={kind} options={DOC_KINDS.map((k) => [k, k] as const)} onChange={setKind} /><div style={{ alignSelf: 'end' }}><FilePick accept="application/pdf,image/jpeg,image/png,image/webp" v="pri" busy={busy} onPick={(f) => onAdd(f, kind)}>파일 고르기</FilePick></div></div><p className="s" style={{ marginTop: 12 }}>PDF와 사진, 하나에 10MB까지. 나만 볼 수 있고 함께 고치는 사람에게도 보이지 않습니다.</p></Card>
      {!list.length ? <Card><Empty title="올린 문서가 없습니다" sub="계약서, 등기부, 법원에서 온 서류를 모아 두세요" /></Card> : DOC_KINDS.filter((k) => list.some((d) => d.kind === k)).map((k) => <Card key={k} title={k}>{list.filter((d) => d.kind === k).map((d) => <Row key={d.id} title={d.name} sub={`${date(d.at.slice(0, 10))}, ${size(d.size)}`} end={<span className="act"><Btn size="sm" onClick={() => onOpen(d)}>열기</Btn><Btn size="sm" v="bad" label={`${d.name} 지우기`} onClick={() => confirmThen({ title: '이 문서를 지울까요?', body: '서버에서 사라지며 되돌릴 수 없습니다.', ok: '지우기', bad: true, run: () => onRemove(d) })}>지우기</Btn></span>} />)}</Card>)}
    </>
  );
}
export function NotesView({ list, prefs, push, onPrefs, onPush, onRead }: { list: Note[]; prefs: NotePrefs; push: 'on' | 'off' | 'blocked' | 'none'; onPrefs: (p: NotePrefs) => void; onPush: (v: boolean) => void; onRead: () => void }) {
  return (
    <div className="wide col">
      <Card title="받은 알림" act={list.some((n) => !n.read) && <Btn v="text" size="sm" onClick={onRead}>모두 읽음</Btn>}>
        {!list.length ? <Empty title="받은 알림이 없습니다" /> : list.map((n) => <Row key={n.id} title={<>{n.text} {!n.read && <Badge tone="ok">새 알림</Badge>}</>} sub={when(n.at)} href={n.caseId ? `/recover/${n.caseId}` : undefined} />)}
      </Card>
      <div className="col">
        <Card title="받을 알림">{NOTE_KINDS.map(([k, t, s]) => <Check key={k} title={t} sub={s} on={prefs[k]} onChange={(v) => onPrefs({ ...prefs, [k]: v })} />)}</Card>
        <Card title="이 기기로 받기">
          {push === 'none' ? <Notice>이 서버에는 기기 알림이 아직 연결되지 않았습니다. 알림은 이 화면에서 볼 수 있습니다.</Notice> : push === 'blocked' ? <Notice tone="bad">브라우저에서 알림을 막아 두었습니다. 브라우저의 사이트 설정에서 알림을 허용해 주세요.</Notice>
            : <Check title="앱을 닫아도 알림 받기" sub="잠금 화면에는 금액과 호수가 나오지 않습니다" on={push === 'on'} onChange={onPush} />}
        </Card>
      </div>
    </div>
  );
}
export type Logins = { google: boolean; kakao: boolean; test: boolean };
const G = <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>;
const K = <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#000" d="M12 3.5c-5.2 0-9.3 3.2-9.3 7.2 0 2.6 1.7 4.8 4.3 6.1l-1.1 3.9c-.1.4.3.7.6.5l4.6-3c.3 0 .6.1.9.1 5.2 0 9.3-3.2 9.3-7.2S17.2 3.5 12 3.5z" /></svg>;
/** 구글·카카오 로그인. 버튼 모양은 각 회사의 안내를 따른다 */
export function AuthCard({ login, err, onGo }: { login?: Logins; err?: string; onGo: (p: keyof Logins) => void }) {
  const none = login && !login.google && !login.kakao && !login.test;
  return (
    <Card title="로그인">
      <div className="col">
        {login?.kakao && <button type="button" className="btn full sso kakao" onClick={() => onGo('kakao')}>{K}카카오 로그인</button>}
        {login?.google && <button type="button" className="btn full sso google" onClick={() => onGo('google')}>{G}Google 계정으로 로그인</button>}
        {login?.test && <button type="button" className="btn full line" onClick={() => onGo('test')}>시험 로그인 (이 PC에서만)</button>}
        {none && <Notice>로그인이 아직 연결되지 않았습니다. 서버에 구글이나 카카오 로그인 키를 넣어야 합니다.</Notice>}
        {err && <Notice tone="bad">{err}</Notice>}
        <KV rows={[['서버에 올라가는 것', '내가 고른 사건, 호수, 할 일, 올린 문서'], ['받지 않는 것', '이름, 이메일, 전화번호, 프로필 사진']]} />
        <p className="s">처음 로그인하면 계정이 만들어지고, 위 내용을 서버에 저장하는 데 동의한 것으로 봅니다.</p>
      </div>
    </Card>
  );
}
