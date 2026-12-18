'use client';
import { useEffect, useState } from 'react';
import { Gate, useRemote } from '@/components/account';
import { useCase } from '@/components/case';
import { otherAccount, UnitSheet } from '@/components/case-link';
import { AutoCard, HistoryCard, MembersCard } from '@/components/views/team';
import { Btn, Card, confirmThen, Empty, Loading, Notice, Sheet, toast } from '@/components/ui';
import { call, why } from '@/lib/remote/client';
import { isApp } from '@/lib/remote/auto';
import { syncCase, unlink, upload, useSync } from '@/lib/remote/sync';
import { FAIL, type Change, type Invite, type Member } from '@/lib/remote/types';

interface Team { members: Member[]; invites: Invite[]; history: Change[]; role: 'owner' | 'edit' | 'view'; auto: { on: boolean; enabled: boolean; confirmed: number; at?: string; waiting: boolean } }
export default function Page() { return <Gate><TeamPage /></Gate>; }
function TeamPage() {
  const { c } = useCase(), link = useSync((s) => s.links[c.id]), me = useSync((s) => s.me?.id), [pick, setPick] = useState(false), state = useSync((s) => s.state[c.id]), [busy, setBusy] = useState(false), [code, setCode] = useState('');
  const base = link ? `me/cases/${link.remote}` : '', r = useRemote<Team>(link?.user === me && link ? `${base}/team` : null), { load } = r, rev = link?.rev;
  useEffect(() => { if (rev) void load(); }, [rev, load]);
  if (link && link.user !== me) return otherAccount;
  if (!link) return <Card><Empty title="아직 이 기기에만 있는 사건입니다" sub="서버에 올리면 건물 사람들과 함께 고칠 수 있습니다"><Btn v="pri" busy={busy} onClick={() => confirmThen({ title: '서버에 올릴까요?', body: '이 사건의 조건, 모든 세대의 호수와 보증금, 일정, 내 호수, 대출 조건, 할 일이 서버에 저장됩니다. 초대하기 전에는 나만 볼 수 있습니다.', ok: '올리기', run: async () => { setBusy(true); try { await upload(c); } catch (e) { toast(why(e)); } setBusy(false); } })}>서버에 올리기</Btn></Empty></Card>;
  const act = async (path: string, data?: unknown, method?: string) => { try { const x = await call(`${base}/${path}`, data, method); await load(); return x; } catch (e) { toast(why(e)); } };
  if (r.err && !r.v) return <Notice tone="bad" act={<Btn size="sm" onClick={load}>다시</Btn>}>{r.err}</Notice>; if (!r.v) return <Loading />;
  const t = r.v, native = isApp() && t.auto.enabled;
  return (
    <>
      {(state === 'offline' || state === 'auth' || state === 'error') && <Notice tone="bad" act={<Btn size="sm" onClick={() => void syncCase(c.id)}>다시</Btn>}>{state === 'error' ? '서버에 저장하지 못했습니다. 고친 내용은 이 기기에 남아 있습니다.' : FAIL[state]}</Notice>}
      {!c.myTenantId && c.tenants.length > 0 && <Notice act={<Btn size="sm" onClick={() => setPick(true)}>고르기</Btn>}>내 호수를 고르면 다른 사람이 누가 고쳤는지 알 수 있습니다.</Notice>}
      {pick && <UnitSheet onClose={() => { setPick(false); void syncCase(c.id).then(load); }} />}
      {t.role === 'view' && <Notice>보기만 할 수 있습니다. 고친 내용은 이 기기에만 남고 다른 사람에게 가지 않습니다.</Notice>}
      <div className="wide col">
        <div className="col"><MembersCard members={t.members} invites={t.invites} owner={t.role === 'owner'} onInvite={async (role) => { const x = await act('invite', { role }) as { code: string } | undefined; if (x) setCode(`${location.origin}/join#${x.code}`); }} onRevoke={(id) => void act(`invite/${id}`, undefined, 'DELETE')} onRole={(id, role) => void act(`member/${id}`, { role }, 'PUT')} onRemove={(id) => void act(`member/${id}`, undefined, 'DELETE')} onLeave={async () => { try { await call(`${base}/leave`, {}); unlink(c.id); } catch (e) { toast(why(e)); } }} />
          <AutoCard s={{ ...t.auto, native }} onToggle={(on) => void act('auto', { on }, 'PUT')} /></div>
        <HistoryCard list={t.history} canEdit={t.role !== 'view'} onRestore={async (x) => { await act('restore', { id: x.id }); void syncCase(c.id); }} />
      </div>
      {t.role === 'owner' && <div className="acts"><Btn v="text" onClick={() => confirmThen({ title: '서버에서 지울까요?', body: '함께 고치던 사람도 더 볼 수 없고 되돌릴 수 없습니다. 각자의 기기에 있는 기록은 남습니다.', ok: '서버에서 지우기', bad: true, run: async () => { try { await call(base, undefined, 'DELETE'); unlink(c.id); toast('서버에서 지웠습니다'); } catch (e) { toast(why(e)); } } })}>서버에서 지우기</Btn></div>}
      {code && <Sheet title="초대 링크" onClose={() => setCode('')} acts={<Btn v="pri" block onClick={async () => { try { await navigator.clipboard.writeText(code); toast('링크를 복사했습니다'); } catch { toast('링크를 길게 눌러 복사하세요'); } }}>링크 복사</Btn>}><p>이 링크는 지금만 볼 수 있습니다. 건물 사람에게만 보내 주세요.</p><p className="s" style={{ wordBreak: 'break-all' }}>{code}</p></Sheet>}
    </>
  );
}
