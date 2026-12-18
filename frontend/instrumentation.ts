/** 한 시간마다 내일 기일을 확인한다. 서버가 하나일 때의 방식이다 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { remind } = await import('@/lib/server/cases');
  // 밤에는 보내지 않는다. 한국 시간 9시부터 20시까지만 확인한다
  const day = () => { const h = (new Date().getUTCHours() + 9) % 24; return h >= 9 && h < 21; };
  setInterval(() => { if (day()) try { remind(); } catch { console.error('[remind] failed'); } }, 3600_000).unref();
}
