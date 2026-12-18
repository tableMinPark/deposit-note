'use client';
import { useState } from 'react';
import { Gate, useRemote } from '@/components/account';
import { useCase } from '@/components/case';
import { otherAccount } from '@/components/case-link';
import { DocsCard } from '@/components/views/team';
import { Btn, Card, Empty, Loading, Notice, toast } from '@/components/ui';
import { call, why } from '@/lib/remote/client';
import { useSync } from '@/lib/remote/sync';
import type { Doc } from '@/lib/remote/types';
export default function Page() { return <Gate><Docs /></Gate>; }
function Docs() {
  const { c } = useCase(), link = useSync((s) => s.links[c.id]), me = useSync((s) => s.me?.id), r = useRemote<Doc[]>(link?.user === me && link ? `me/cases/${link.remote}/docs` : null), [busy, setBusy] = useState(false);
  if (link && link.user !== me) return otherAccount;
  if (!link) return <Card><Empty title="먼저 사건을 서버에 올려 주세요" sub="문서는 이 기기가 아니라 서버에 보관합니다"><Btn v="pri" href={`/recover/${c.id}/team`}>서버에 올리러 가기</Btn></Empty></Card>;
  if (r.err) return <Notice tone="bad">{r.err}</Notice>; if (!r.v) return <Loading />;
  return <DocsCard list={r.v} busy={busy} onOpen={(d) => window.open(`/api/me/doc/${d.id}`, '_blank', 'noopener')} onRemove={(d) => void call(`me/doc/${d.id}`, undefined, 'DELETE').then(r.load, (e) => toast(why(e)))}
    onAdd={async (f, kind) => { if (f.size > 10 * 1024 * 1024) return toast('파일 하나는 10MB까지 올릴 수 있습니다'); const b = new FormData(); b.set('file', f); b.set('kind', kind); setBusy(true); try { await call(`me/cases/${link.remote}/docs`, b); await r.load(); toast('올렸습니다'); } catch (e) { toast(why(e)); } setBusy(false); }} />;
}
