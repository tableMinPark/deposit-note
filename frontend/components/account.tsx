'use client';
import { useCallback, useEffect, useState } from 'react';
import { call, why } from '@/lib/remote/client';
import { loadMe, useSync } from '@/lib/remote/sync';
import { AuthCard } from './views/team';
import { Loading, Notice } from './ui';
export function useRemote<T>(path: string | null) {
  const [v, setV] = useState<T>(), [err, setErr] = useState('');
  const load = useCallback(async () => { if (!path) return; try { setV(await call<T>(path)); setErr(''); } catch (e) { setErr(why(e)); } }, [path]);
  useEffect(() => { void load(); }, [load]);
  return { v, err, load };
}
const WHY: Record<string, string> = { cancel: '로그인을 취소했습니다.', expired: '로그인 시간이 지났습니다. 다시 눌러 주세요.', busy: '로그인 서버에 닿지 않았습니다. 잠시 뒤 다시 해 주세요.', fail: '로그인하지 못했습니다. 다시 해 주세요.' };
/** 로그인해야 볼 수 있는 내용. 안 했으면 로그인 버튼을 보여 준다 */
export function Gate({ children }: { children: React.ReactNode }) {
  const { ready, me, login } = useSync(), [err, setErr] = useState('');
  useEffect(() => { if (!ready) void loadMe(); }, [ready]);
  useEffect(() => {
    const q = new URLSearchParams(location.search), why = q.get('login');
    if (why) { setErr(WHY[why] ?? WHY.fail); q.delete('login'); history.replaceState(history.state, '', location.pathname + (q.size ? `?${q}` : '') + location.hash); }
    // 로그인하러 다녀오면 주소의 # 뒷부분(초대 코드)이 사라지므로 되살린다
    const h = sessionStorage.getItem('login-hash'); if (h && me) { sessionStorage.removeItem('login-hash'); if (!location.hash) { history.replaceState(history.state, '', location.pathname + location.search + h); dispatchEvent(new HashChangeEvent('hashchange')); } }
  }, [me]);
  if (!ready) return <Loading />; if (me) return <>{children}</>;
  const go = (p: string) => { try { sessionStorage.setItem('login-hash', location.hash); } catch { /* 초대 링크를 다시 열면 된다 */ } location.assign(`/api/auth/${p}/start?next=${encodeURIComponent(location.pathname + location.search)}`); };
  return <><Notice>계정이 없어도 계산과 기록은 그대로 쓸 수 있습니다. 함께 고치기, 알림, 문서 보관에만 필요합니다.</Notice><AuthCard login={login} err={err} onGo={go} /></>;
}
