'use client';
import { call } from './client';
import { useSync } from './sync';
/** 안드로이드 앱이 열려 있을 때만 돈다. 앱을 닫은 동안의 조회는 네이티브 작업이 필요해 아직 없다 (P3-02) */
interface Native { isNativePlatform?: () => boolean; Plugins?: { CapacitorHttp?: { post(o: { url: string; headers: Record<string, string>; data: unknown; connectTimeout: number; readTimeout: number }): Promise<{ status: number; data: unknown }> } } }
const bridge = () => (window as { Capacitor?: Native }).Capacitor;
export const isApp = () => typeof window !== 'undefined' && !!bridge()?.isNativePlatform?.();
interface Lease { config: { enabled: boolean; url?: string; minMinutes: number }; job: { id: string; court: string; caseNo: string } | null }
async function once() {
  const http = bridge()?.Plugins?.CapacitorHttp; if (!http || !useSync.getState().me || document.visibilityState !== 'visible') return;
  try {
    const { config, job } = await call<Lease>('me/lease', {}); if (!config.enabled || !config.url || !job) return;
    const r = await http.post({ url: config.url, headers: { 'content-type': 'application/json' }, data: { court: job.court, caseNo: job.caseNo }, connectTimeout: 15_000, readTimeout: 15_000 });
    if (r.status === 200) await call(`me/cases/${job.id}/report`, typeof r.data === 'string' ? JSON.parse(r.data) : r.data);
  } catch { /* 다음 차례에 다시 한다 */ }
}
export function startAuto() { if (!isApp()) return () => {}; const a = setTimeout(once, 10_000), t = setInterval(once, 30 * 60_000); return () => { clearTimeout(a); clearInterval(t); }; }
