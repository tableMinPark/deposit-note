'use client';
import { useEffect, useState } from 'react';
import { call } from '@/lib/remote/client';
export interface Features { gov: boolean; hug: boolean; court: boolean }
/** 서버에 연결된 기능. 확인하기 전에는 undefined, 서버에 닿지 않으면 모두 꺼진 것으로 본다 */
export function useFeatures() {
  const [f, setF] = useState<Features>();
  useEffect(() => { let on = true; call<Features>('features').catch(() => ({ gov: false, hug: false, court: false })).then((x) => { if (on) setF(x); }); return () => { on = false; }; }, []);
  return f;
}
