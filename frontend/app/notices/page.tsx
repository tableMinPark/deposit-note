'use client';
import { useEffect, useState } from 'react';
import { Gate, useRemote } from '@/components/account';
import { NotesView } from '@/components/views/team';
import { Loading, Notice, toast } from '@/components/ui';
import { call, why } from '@/lib/remote/client';
import { useSync } from '@/lib/remote/sync';
import type { Note, NotePrefs } from '@/lib/remote/types';
export default function Page() { return <main className="content page"><h1 className="t1">알림</h1><Gate><Notes /></Gate></main>; }
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
function Notes() {
  const r = useRemote<{ list: Note[]; prefs: NotePrefs }>('me/notes'), { push: key, links } = useSync(), [prefs, setPrefs] = useState<NotePrefs>(), [on, setOn] = useState(false);
  const can = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && !!key;
  useEffect(() => { if (can) void navigator.serviceWorker.getRegistration().then((x) => x?.pushManager.getSubscription()).then((s) => setOn(!!s)); }, [can]);
  if (r.err) return <Notice tone="bad">{r.err}</Notice>; if (!r.v) return <Loading />;
  const toggle = async (v: boolean) => {
    try {
      if (!v) { const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription(); if (s) { await call('me/push', { endpoint: s.endpoint }, 'DELETE'); await s.unsubscribe(); } return setOn(false); }
      if ((await Notification.requestPermission()) !== 'granted') return toast('알림을 허용해야 받을 수 있습니다');
      await navigator.serviceWorker.register('/sw.js'); const s = await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key!) }); await call('me/push', s.toJSON()); setOn(true);
    } catch (e) { toast(why(e)); }
  };
  const local = (remote?: string) => Object.entries(links).find(([, l]) => l.remote === remote)?.[0];
  return <NotesView list={r.v.list.map((n) => ({ ...n, caseId: local(n.caseId) }))} prefs={prefs ?? r.v.prefs} push={!can ? 'none' : Notification.permission === 'denied' ? 'blocked' : on ? 'on' : 'off'} onPush={(v) => void toggle(v)} onRead={() => void call('me/notes', {}).then(() => { useSync.setState({ unread: 0 }); return r.load(); }, (e) => toast(why(e)))}
    onPrefs={(p) => { const old = prefs ?? r.v!.prefs; setPrefs(p); call('me/prefs', p, 'PUT').catch((e) => { setPrefs(old); toast(why(e)); }); }} />;
}
